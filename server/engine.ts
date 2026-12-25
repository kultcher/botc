import {
  Alignment, ChatPair, EntryKind, GameSetup, GameState, Hold, HoldAnswer, Player, PlayerReply, Settings, Step,
} from '../shared/types';
import { getRoleTips } from '../shared/roleTips';
import { alignmentOf, newSetup, setupProblem, typeOf } from '../shared/setup';
import { Backend } from './backend';
import { NIGHT_CHOICES, nightDrafts, suggestDeaths, works } from './night';
import { parseReply } from './reply';

const MAX_PARALLEL = 4;
const CHAT_LENGTH = 4;

/** Stops the current step without reporting an error. */
class Paused extends Error {}

interface Ask {
  kind: 'night' | 'chat' | 'chatReply' | 'comment' | 'nominate' | 'defense' | 'vote' | 'storyteller';
  request: string;
  /** Players who may be named in `target`, and how many are needed. */
  options?: Player[];
  count?: number;
  /** The player may leave `target` empty. */
  optional?: boolean;
}

export const emptyGame = (setup: GameSetup = newSetup()): GameState => ({
  phase: 'Setup',
  dayNumber: 0,
  subPhase: '',
  settings: setup.settings,
  instructions: setup.instructions,
  players: setup.players.map((p, i) => ({
    ...p,
    name: p.name.trim(),
    id: `p${i + 1}`,
    alignment: alignmentOf(p.character),
    isAlive: true,
    hasGhostVote: true,
    poisoned: false,
    protected: false,
    redHerring: false,
    virginSpent: false,
    shotUsed: false,
    nightChoice: [],
    reminders: '',
    inbox: [],
    sessionId: '',
    thinking: false,
    costUsd: 0,
  })),
  bluffs: setup.bluffs,
  queue: [],
  hold: null,
  running: false,
  pausing: false,
  error: '',
  log: [],
  nominatedToday: [],
  nominatorsToday: [],
  block: null,
  executedToday: '',
  winner: '',
  usage: { turns: 0, inputTokens: 0, cachedTokens: 0, outputTokens: 0, apiEquivalentUsd: 0 },
});

/** The first thing a player is told. */
export function welcome(player: Player, players: Player[]) {
  const seating = players.map((p, i) => `${i + 1}. ${p.name}`).join('\n');
  return [
    `Welcome to Ravenswood Bluff. Your name is ${player.name}. Your character is the ${player.apparentCharacter}. You are ${alignmentOf(player.apparentCharacter).toLowerCase()}.`,
    `Players sit in a clockwise circle in this order. The last player sits next to the first.\n${seating}`,
    player.customInstructions && `Learnings from your past games:\n${player.customInstructions}`,
    getRoleTips(player.apparentCharacter),
  ].filter(Boolean).join('\n\n');
}

/**
 * Runs a game. Each player only ever receives what is put in their own inbox, so `tell`,
 * `announce` and `ask` are the only ways information reaches a player.
 */
export class Game {
  state: GameState;
  private active = 0;
  private waiting: (() => void)[] = [];
  private turns = new Map<string, Promise<unknown>>();

  constructor(
    saved: GameState | null,
    private backends: Record<Settings['backend'], Backend>,
    private onChange: (state: GameState) => void = () => {},
    private random: () => number = Math.random,
  ) {
    this.state = saved || emptyGame();
    this.state.running = false;
    this.state.pausing = false;
    this.state.players.forEach(p => (p.thinking = false));
  }

  // --- What the Storyteller can do ---

  start(setup: GameSetup) {
    if (this.state.phase !== 'Setup') throw new Error('A game is already in progress.');
    const problem = setupProblem(setup);
    if (problem) throw new Error(problem);
    this.state = emptyGame(setup);
    const { players, bluffs } = this.state;

    const herrings = players.filter(p => p.alignment === 'Good');
    if (players.some(p => p.apparentCharacter === 'Fortune Teller')) {
      herrings[Math.floor(this.random() * herrings.length)].redHerring = true;
    }

    players.forEach(p => p.inbox.push(welcome(p, players)));

    const evil = players.filter(p => p.alignment === 'Evil');
    evil.forEach(p => {
      const isDemon = typeOf(p.character) === 'demon';
      const team = evil.filter(other => other !== p).map(other =>
        typeOf(other.character) === 'demon' ? `${other.name} is the Demon` : `${other.name} is a Minion`);
      this.tell(p, `Your evil teammates: ${team.join('; ')}.${isDemon && bluffs.length ? ` These good characters are not in play, so they are safe bluffs: ${bluffs.join(', ')}.` : ''}`);
    });
    this.announce(`${players.length} players have gathered. There is a Demon among you.`);
    this.state.queue = [{ t: 'nightStart' }];
    this.changed();
    void this.run();
  }

  newGame(setup: GameSetup) {
    if (this.busy()) throw new Error('Pause the game and let the current player turns finish first.');
    this.state = emptyGame(setup);
    this.changed();
  }

  /** Player turns already under way still finish. */
  pause() {
    if (!this.state.running) return;
    this.state.pausing = true;
    this.changed();
  }

  resume() {
    this.state.pausing = false;
    this.changed();
    void this.run();
  }

  answer(answer: HoldAnswer) {
    const { hold } = this.state;
    if (!hold || hold.kind !== answer.kind) throw new Error('The game is not waiting for that decision.');
    const next = this.resolve(hold, answer);
    this.state.hold = null;
    this.state.queue.splice(0, 1, ...next);
    this.changed();
    void this.run();
  }

  /** Sends a private message. With `wantReply`, the player answers right away. */
  async message(playerId: string, text: string, wantReply: boolean) {
    const player = this.player(playerId);
    if (!text.trim()) throw new Error('Write a message first.');
    if (!wantReply) return this.tell(player, text.trim());
    this.record('storyteller', '', [player.id], text.trim());
    try {
      const reply = await this.ask(player, {
        kind: 'storyteller',
        request: `The Storyteller says to you privately: "${text.trim()}"\nAnswer in "message". Only the Storyteller will hear it.`,
      }, true);
      if (reply.message) this.record('storyteller', player.id, [], reply.message);
    } catch (error) {
      if (!(error instanceof Paused)) this.state.error = (error as Error).message;
    }
    this.changed();
  }

  announceFromStoryteller(text: string) {
    if (!text.trim()) throw new Error('Write a message first.');
    this.announce(text.trim());
    this.changed();
  }

  editPlayer(playerId: string, patch: Partial<Player>) {
    const player = this.player(playerId);
    const editable = ['character', 'apparentCharacter', 'isAlive', 'hasGhostVote', 'poisoned', 'protected', 'redHerring', 'reminders'] as const;
    for (const key of editable) {
      if (key in patch && typeof patch[key] === typeof player[key]) (player as any)[key] = patch[key];
    }
    if ('character' in patch) player.alignment = alignmentOf(player.character);
    this.changed();
  }

  editSettings(patch: Partial<Settings>) {
    for (const key of Object.keys(this.state.settings) as (keyof Settings)[]) {
      if (key in patch && typeof patch[key] === typeof this.state.settings[key]) (this.state.settings as any)[key] = patch[key];
    }
    this.changed();
  }

  // --- Running steps ---

  private busy() {
    return this.state.running || this.state.players.some(p => p.thinking);
  }

  private async run() {
    const { state } = this;
    if (state.running || state.hold || !state.queue.length) return;
    state.running = true;
    state.error = '';
    this.changed();
    try {
      while (state.queue.length && !state.hold) {
        if (state.pausing) throw new Paused();
        const next = await this.execute(state.queue[0]);
        if (next !== 'hold') state.queue.splice(0, 1, ...next);
        this.changed();
      }
    } catch (error) {
      if (!(error instanceof Paused)) state.error = (error as Error).message;
    }
    state.running = false;
    state.pausing = false;
    this.changed();
  }

  private hold(hold: Hold): 'hold' {
    this.state.hold = hold;
    return 'hold';
  }

  /** Runs a step and returns the steps that replace it. A step that fails partway runs again on resume. */
  private async execute(step: Step): Promise<Step[] | 'hold'> {
    const { state } = this;
    const { players, settings } = state;

    switch (step.t) {
      case 'nightStart': {
        state.phase = 'Night';
        state.subPhase = 'Night actions';
        players.forEach(p => Object.assign(p, { poisoned: false, protected: false, nightChoice: [] }));
        this.announce(`Night ${state.dayNumber} begins.`);
        return [{ t: 'nightChoices' }];
      }

      case 'nightChoices': {
        const actors = players.filter(p => {
          const choice = NIGHT_CHOICES[p.apparentCharacter];
          return p.isAlive && choice && (state.dayNumber > 0 || choice.firstNight);
        });
        await this.askAll(step, actors, p => {
          const choice = NIGHT_CHOICES[p.apparentCharacter];
          return {
            kind: 'night',
            request: `It is night, so nobody else can hear you. ${choice.ask} Put your choice in "target".`,
            options: players.filter(other => choice.self || other !== p),
            count: choice.count,
          };
        });
        actors.forEach(p => {
          p.nightChoice = this.idsOf(step.answers![p.id].target);
          this.record('night', p.id, [], `${p.apparentCharacter} chose ${p.nightChoice.map(id => this.name(id)).join(' and ') || 'nobody'}.`);
        });
        const poisoner = actors.find(p => p.character === 'Poisoner');
        if (poisoner?.nightChoice[0]) this.player(poisoner.nightChoice[0]).poisoned = true;
        const monk = actors.find(p => p.character === 'Monk');
        if (monk?.nightChoice[0] && works(monk)) this.player(monk.nightChoice[0]).protected = true;
        return state.dayNumber > 0 ? [{ t: 'deaths' }] : [{ t: 'nightInfo', dead: [] }];
      }

      case 'deaths': {
        const choices = players.filter(p => p.nightChoice.length)
          .map(p => ({ playerId: p.id, role: p.apparentCharacter, chose: p.nightChoice }));
        return this.hold({ kind: 'deaths', choices, ...suggestDeaths(state) });
      }

      case 'ravenkeeper': {
        const keeper = this.player(step.id);
        await this.askAll(step, [keeper], () => ({
          kind: 'night',
          request: 'You died tonight. As the Ravenkeeper, choose a player to learn their character. Put your choice in "target".',
          options: players,
          count: 1,
        }));
        keeper.nightChoice = this.idsOf(step.answers![keeper.id].target);
        return [{ t: 'nightInfo', dead: step.dead }];
      }

      case 'nightInfo': {
        const drafts = nightDrafts(state, step.dead, this.random);
        const keeper = players.find(p => step.dead.includes(p.id) && p.apparentCharacter === 'Ravenkeeper');
        const seen = players.find(p => p.id === keeper?.nightChoice[0]);
        if (keeper && seen) {
          drafts.push({
            playerId: keeper.id,
            role: 'Ravenkeeper',
            chose: [seen.id],
            text: `${seen.name} is the ${seen.character}.`,
            warning: works(keeper) ? '' : 'Drunk or poisoned: you may give false information.',
          });
        }
        return drafts.length ? this.hold({ kind: 'nightInfo', drafts }) : [{ t: 'dawn', dead: step.dead }];
      }

      case 'dawn': {
        state.phase = 'Day';
        state.dayNumber += 1;
        state.executedToday = '';
        state.nominatedToday = [];
        state.nominatorsToday = [];
        state.block = null;
        const names = step.dead.map(id => this.name(id));
        this.announce(`Day ${state.dayNumber} begins. ${names.length ? `${names.join(' and ')} died in the night.` : 'Nobody died in the night.'}`);
        step.dead.forEach(id => this.kill(id, true));
        return [{ t: 'winCheck' }, { t: 'chatAsk', round: 1 }];
      }

      case 'winCheck': {
        const result = this.findWinner(step.executed, step.dusk);
        return result ? this.hold({ kind: 'win', ...result }) : [];
      }

      case 'chatAsk': {
        const comments: Step[] = Array.from({ length: settings.commentRounds }, () => ({ t: 'comments', order: this.speakingOrder() }));
        if (step.round > settings.chatRounds) return [...comments, { t: 'nominations', round: 1 }];
        state.subPhase = `Private chats, round ${step.round}`;
        await this.askAll(step, players, p => ({
          kind: 'chat',
          request: `Private chats, round ${step.round} of ${settings.chatRounds}. To invite one player to a private chat, put their name in "target" and your opening message in "message". Only they will hear it. If they are already talking to someone else, the message is not delivered. Leave "target" empty to wait for an invitation.`,
          options: players.filter(other => other !== p),
          count: 1,
          optional: true,
        }));
        const pairs = this.pairUp(step.answers!);
        return [...(pairs.length ? [{ t: 'chats', pairs } as Step] : []), { t: 'chatAsk', round: step.round + 1 }];
      }

      case 'chats': {
        await this.together(step.pairs, pair => this.chat(pair));
        return [];
      }

      case 'comments': {
        state.subPhase = 'Public comments';
        while (step.order.length) {
          const p = this.player(step.order[0]);
          const reply = await this.ask(p, {
            kind: 'comment',
            request: 'Public comments. Put anything you want the whole town to hear in "message", or leave it empty to pass.',
          });
          if (reply.message) this.say(p, reply.message);
          step.order.shift();
          const shots = this.shots([[p, reply]]);
          if (shots.length) return [...shots, { t: 'comments', order: step.order }];
        }
        return [];
      }

      case 'nominations': {
        state.subPhase = 'Nominations';
        const nominators = players.filter(p => p.isAlive && !state.nominatorsToday.includes(p.id));
        const options = players.filter(p => !state.nominatedToday.includes(p.id));
        if (step.round > settings.maxNominations || !nominators.length || !options.length) return [{ t: 'execution' }];
        await this.askAll(step, nominators, () => ({
          kind: 'nominate',
          request: `Nominations, round ${step.round}. To nominate, put the player's name in "target", your case to the town in "message", and how strongly you feel in "conviction". Only the strongest nomination is read out. To pass, leave "target" and "message" empty: nobody hears a message without a nomination. ${this.blockSummary()}`,
          options,
          count: 1,
          optional: true,
        }));
        nominators.forEach(p => {
          const reply = step.answers![p.id];
          if (!reply.target.length) this.unheard(p, reply.message, 'because you did not nominate anyone');
        });
        const shots = this.shots(nominators.map(p => [p, step.answers![p.id]]));
        const [best, ...others] = nominators
          .map(p => ({ p, reply: step.answers![p.id], nominee: this.idsOf(step.answers![p.id].target)[0] }))
          .filter(entry => entry.nominee)
          .sort((a, b) => b.reply.conviction - a.reply.conviction);
        others.forEach(({ p, reply, nominee }) => this.record('unheard', p.id, [],
          `Wanted to nominate ${this.name(nominee)} (conviction ${reply.conviction}), but a stronger nomination was read out.${reply.message ? ` "${reply.message}"` : ''}`));
        if (!best) return [...shots, ...(shots.length ? [{ t: 'nominations', round: step.round + 1 } as Step] : [{ t: 'execution' } as Step])];
        return [...shots, {
          t: 'nominate', nominator: best.p.id, nominee: best.nominee, accusation: best.reply.message, round: step.round,
        }];
      }

      case 'slayer': {
        const shooter = this.player(step.shooter);
        const target = this.player(step.target);
        if (!shooter.isAlive) return [];
        const real = shooter.character === 'Slayer' && works(shooter);
        return this.hold({
          kind: 'slayer',
          shooter: shooter.id,
          target: target.id,
          suggested: real && target.character === 'Imp' && target.isAlive,
          note: real ? `${shooter.name} is the Slayer. ${target.name} is the ${target.character}.`
            : `${shooter.name} is the ${shooter.character}${shooter.poisoned ? ' and is poisoned' : ''}, so nothing should happen.`,
        });
      }

      case 'nominate': {
        const nominator = this.player(step.nominator);
        const nominee = this.player(step.nominee);
        if (!nominator.isAlive) return [{ t: 'nominations', round: step.round }];
        state.nominatorsToday.push(nominator.id);
        state.nominatedToday.push(nominee.id);
        this.announce(`${nominator.name} nominates ${nominee.name}.`);
        if (step.accusation) this.say(nominator, step.accusation);
        const next: Step[] = [{ t: 'defense', nominee: nominee.id, round: step.round }];
        if (nominee.character !== 'Virgin' || nominee.virginSpent || !nominee.isAlive) return next;
        nominee.virginSpent = true;
        // The nomination is already announced, so the rest of this step belongs to the hold.
        state.queue[0] = next[0];
        const townsfolk = typeOf(nominator.character) === 'townsfolk';
        return this.hold({
          kind: 'virgin',
          nominator: nominator.id,
          nominee: nominee.id,
          suggested: townsfolk && !nominee.poisoned,
          note: `${nominator.name} is the ${nominator.character}.${nominee.poisoned ? ` ${nominee.name} is poisoned.` : ''}${nominator.character === 'Spy' ? ' The Spy may register as a Townsfolk.' : ''}`,
        });
      }

      case 'defense': {
        const nominee = this.player(step.nominee);
        const reply = await this.ask(nominee, {
          kind: 'defense',
          request: 'You have been nominated. Make your defense to the whole town in "message".',
        });
        if (reply.message) this.say(nominee, reply.message);
        return [{ t: 'vote', nominee: nominee.id, round: step.round }];
      }

      case 'vote': {
        const nominee = this.player(step.nominee);
        const answers = (step.answers ||= {});
        const seat = players.indexOf(nominee);
        const voters = players.map((_, i) => players[(seat + 1 + i) % players.length]);
        for (const voter of voters) {
          if (answers[voter.id] || (!voter.isAlive && !voter.hasGhostVote)) continue;
          const reply = await this.ask(voter, {
            kind: 'vote',
            request: `Vote on executing ${nominee.name}. Put YES or NO in "vote" and leave "message" empty, because only your vote is heard.${voter.id === state.nominatorsToday.at(-1) ? ' You made this nomination.' : ''}${voter.isAlive ? '' : ' Voting YES spends your one ghost vote.'}${voter.apparentCharacter === 'Butler' && voter.nightChoice[0] ? ` As the Butler, you may only vote YES if your master ${this.name(voter.nightChoice[0])} votes YES too.` : ''} ${this.blockSummary()}`,
          });
          answers[voter.id] = reply;
          this.unheard(voter, reply.message, 'because only your vote is announced');
          if (reply.vote === 'YES' && !voter.isAlive) voter.hasGhostVote = false;
          this.announce(`${voter.name} votes ${reply.vote || 'NO'} on ${nominee.name}.`);
        }
        this.countVotes(nominee, Object.values(answers).filter(a => a.vote === 'YES').length);
        return [{ t: 'nominations', round: step.round + 1 }];
      }

      case 'execution': {
        state.subPhase = 'Execution';
        return this.hold({
          kind: 'execution',
          suggested: state.block && !state.block.tied ? state.block.id : '',
          note: this.blockSummary(),
        });
      }
    }
  }

  /** Applies the Storyteller's decision and returns the steps that replace the waiting one. */
  private resolve(hold: Hold, answer: HoldAnswer): Step[] {
    const { state } = this;
    if (answer.kind === 'deaths') {
      const dead = answer.ids.map(id => this.player(id)).filter(p => p.isAlive);
      const keeper = dead.find(p => p.apparentCharacter === 'Ravenkeeper');
      const ids = dead.map(p => p.id);
      return keeper ? [{ t: 'ravenkeeper', id: keeper.id, dead: ids }] : [{ t: 'nightInfo', dead: ids }];
    }
    if (answer.kind === 'nightInfo') {
      Object.entries(answer.texts).forEach(([id, text]) => {
        if (text.trim()) this.tell(this.player(id), text.trim());
      });
      const step = state.queue[0];
      return [{ t: 'dawn', dead: step.t === 'nightInfo' ? step.dead : [] }];
    }
    if (hold.kind === 'virgin' && answer.kind === 'virgin') {
      if (!answer.yes) return [state.queue[0]];
      this.announce(`${this.name(hold.nominator)} is executed immediately for nominating ${this.name(hold.nominee)}.`);
      return this.endDay(hold.nominator, false);
    }
    if (hold.kind === 'slayer' && answer.kind === 'slayer') {
      this.player(hold.shooter).shotUsed = true;
      this.announce(`${this.name(hold.shooter)} claims to be the Slayer and shoots ${this.name(hold.target)}. ${answer.yes ? `${this.name(hold.target)} dies.` : 'Nothing happens.'}`);
      if (answer.yes) this.kill(hold.target);
      return [{ t: 'winCheck' }];
    }
    if (answer.kind === 'execution') {
      const [id] = answer.ids;
      this.announce(id ? `${this.name(id)} is executed.` : 'Nobody is executed today.');
      return this.endDay(id || '', true);
    }
    if (answer.kind === 'win' && answer.winner) {
      state.winner = answer.winner;
      state.phase = 'Over';
      state.subPhase = '';
      this.announce(`The game is over. ${answer.winner} wins.`);
      state.queue = [];
    }
    return [];
  }

  /** Ends the day, with or without an execution. */
  private endDay(id: string, dusk: boolean): Step[] {
    if (id) {
      this.state.executedToday = id;
      this.kill(id);
    }
    return [{ t: 'winCheck', executed: id, dusk }, { t: 'nightStart' }];
  }

  // --- Rules ---

  private kill(id: string, byNight = false) {
    const player = this.player(id);
    if (!player.isAlive) return;
    const aliveBefore = this.alive().length;
    player.isAlive = false;
    player.hasGhostVote = true;
    if (player.character !== 'Imp') return;

    const scarlet = this.alive().find(p => p.character === 'Scarlet Woman' && !p.poisoned);
    const selfKill = byNight && player.nightChoice[0] === player.id;
    const minions = this.alive().filter(p => typeOf(p.character) === 'minion');
    const heir = scarlet && aliveBefore >= 5 ? scarlet
      : selfKill && minions.length ? minions[Math.floor(this.random() * minions.length)]
      : null;
    if (!heir) return;
    heir.character = 'Imp';
    heir.apparentCharacter = 'Imp';
    this.tell(heir, 'The Imp has died and you are now the Imp. You choose who dies each night from now on.');
  }

  private findWinner(executed = '', dusk = false): { winner: Alignment; note: string } | null {
    const alive = this.alive();
    const saint = this.state.players.find(p => p.id === executed);
    if (saint?.character === 'Saint' && !saint.poisoned) return { winner: 'Evil', note: 'The Saint was executed.' };
    if (!alive.some(p => p.character === 'Imp')) return { winner: 'Good', note: 'The Demon is dead.' };
    if (alive.length <= 2) return { winner: 'Evil', note: 'Only two players are left alive.' };
    if (dusk && !executed && alive.length === 3 && alive.some(p => p.character === 'Mayor' && works(p))) {
      return { winner: 'Good', note: 'Three players are alive, nobody was executed, and the Mayor lives.' };
    }
    return null;
  }

  private countVotes(nominee: Player, votes: number) {
    const { state } = this;
    const needed = Math.ceil(this.alive().length / 2);
    if (votes >= needed && votes > (state.block?.votes || 0)) state.block = { id: nominee.id, votes, tied: false };
    else if (state.block && votes === state.block.votes) state.block.tied = true;
    this.announce(`${nominee.name} received ${votes} ${votes === 1 ? 'vote' : 'votes'}. ${needed} were needed. ${this.blockSummary()}`);
  }

  private blockSummary() {
    const { block } = this.state;
    if (!block) return 'Nobody is due to be executed.';
    return block.tied ? `The top vote is tied at ${block.votes}, so nobody is due to be executed.`
      : `${this.name(block.id)} is due to be executed with ${block.votes} votes.`;
  }

  private shots(replies: [Player, PlayerReply][]): Step[] {
    return replies.flatMap(([p, reply]): Step[] => {
      const [target] = this.idsOf([reply.slay]);
      return target && p.isAlive && !p.shotUsed ? [{ t: 'slayer', shooter: p.id, target }] : [];
    });
  }

  /** Matches invitations into chats. Players who invited each other always get to talk. */
  private pairUp(answers: Record<string, PlayerReply>): ChatPair[] {
    const pairs: ChatPair[] = [];
    const partner = new Map<string, string>();
    const order = this.speakingOrder();
    const guestOf = (id: string) => (answers[id].message ? this.idsOf(answers[id].target)[0] || '' : '');
    const pair = (id: string, guest: string) => {
      partner.set(id, guest).set(guest, id);
      pairs.push({ a: id, b: guest, messages: [] });
      this.announce(`${this.name(id)} and ${this.name(guest)} are talking privately.`);
      this.whisper(pairs[pairs.length - 1], id, answers[id].message);
    };

    for (const id of order) {
      const guest = guestOf(id);
      if (!guest || guestOf(guest) !== id || partner.has(id)) continue;
      pair(id, guest);
      // Both invitations were written before either was read, so they are the chat's first two messages.
      this.whisper(pairs[pairs.length - 1], guest, answers[guest].message);
      [id, guest].forEach(each => this.note(this.player(each), `You and ${this.name(partner.get(each)!)} invited each other at the same moment, so both opening messages were delivered.`));
    }
    for (const id of order) {
      const guest = guestOf(id);
      if (!guest || partner.get(id) === guest) continue;
      if (!partner.has(id) && !partner.has(guest)) {
        pair(id, guest);
        continue;
      }
      this.note(this.player(id), `Your private message to ${this.name(guest)} was not delivered, because one of you was already in another chat.`);
      this.record('unheard', id, [], `Private message to ${this.name(guest)}, not delivered: "${answers[id].message}"`);
    }
    return pairs;
  }

  private whisper(pair: ChatPair, from: string, text: string) {
    const to = from === pair.a ? pair.b : pair.a;
    pair.messages.push({ from, text });
    this.record('whisper', from, [to], text);
    this.player(to).inbox.push(`(${pair.messages.length}/${CHAT_LENGTH}) Private message from ${this.name(from)}: "${text}"`);
  }

  private async chat(pair: ChatPair) {
    while (pair.messages.length < CHAT_LENGTH) {
      const speaker = this.player(pair.messages.length % 2 ? pair.b : pair.a);
      const other = pair.messages.length % 2 ? pair.a : pair.b;
      const number = pair.messages.length + 1;
      const reply = await this.ask(speaker, {
        kind: 'chatReply',
        request: `Your private chat with ${this.name(other)}. Reply in "message". Only ${this.name(other)} will hear it. This is message ${number} of ${CHAT_LENGTH}${number === CHAT_LENGTH ? ', the last one' : ''}. Leave it empty to end the chat.`,
      });
      if (!reply.message) return void (pair.messages.length = CHAT_LENGTH);
      this.whisper(pair, speaker.id, reply.message);
    }
  }

  // --- Talking to players ---

  /** Asks several players the same thing. Answers are kept on the step, so a resumed step only asks the rest. */
  private async askAll(step: Step, players: Player[], build: (p: Player) => Ask) {
    const answers = (step.answers ||= {});
    await this.together(players.filter(p => !answers[p.id]), async p => {
      answers[p.id] = await this.ask(p, build(p));
    });
  }

  /** Runs tasks side by side and lets them all finish before reporting a failure. */
  private async together<T>(items: T[], task: (item: T) => Promise<void>) {
    const results = await Promise.allSettled(items.map(task));
    const failures = results.flatMap(r => (r.status === 'rejected' ? [r.reason] : []));
    if (failures.length) throw failures.find(reason => !(reason instanceof Paused)) || failures[0];
  }

  /** Gives a player a turn. A player only has one turn at a time, because their session holds one conversation. */
  private ask(player: Player, ask: Ask, evenIfPaused = false): Promise<PlayerReply> {
    const previous = this.turns.get(player.id) || Promise.resolve();
    const turn = previous.catch(() => {}).then(async () => {
      if (this.active >= MAX_PARALLEL) await new Promise<void>(resolve => this.waiting.push(resolve));
      this.active += 1;
      try {
        return await this.takeTurn(player, ask, evenIfPaused);
      } finally {
        this.active -= 1;
        this.waiting.shift()?.();
      }
    });
    this.turns.set(player.id, turn);
    return turn;
  }

  private async takeTurn(player: Player, ask: Ask, evenIfPaused: boolean): Promise<PlayerReply> {
    const { state } = this;
    const options = ask.options || [];
    let correction = '';

    for (let attempt = 1; ; attempt++) {
      if (state.pausing && !evenIfPaused) throw new Paused();
      const { turnLimit, backend, model, effort } = state.settings;
      if (turnLimit && state.usage.turns >= turnLimit) {
        throw new Error(`Paused at your limit of ${turnLimit} player turns. Raise the limit to continue.`);
      }

      const delivered = player.inbox.length;
      const prompt = correction || [...player.inbox, this.situation(), `REQUEST: ${ask.request}\nReply with the JSON object only.`].join('\n\n');
      player.thinking = true;
      this.changed();
      try {
        const result = await this.backends[backend]({
          sessionId: player.sessionId,
          instructions: state.instructions,
          prompt,
          model,
          effort,
          hint: { kind: ask.kind, options: options.map(p => p.name), count: ask.count || 0 },
        });
        player.sessionId = result.sessionId;
        if (!correction) player.inbox.splice(0, delivered);
        state.usage.turns += 1;
        state.usage.inputTokens += result.inputTokens;
        state.usage.cachedTokens += result.cachedTokens;
        state.usage.outputTokens += result.outputTokens;
        state.usage.apiEquivalentUsd += result.sessionCostUsd - player.costUsd;
        player.costUsd = result.sessionCostUsd;

        const reply = parseReply(result.text);
        const problem = this.replyProblem(reply, ask, options);
        if (problem && attempt < 3) {
          correction = `${problem} Answer the same request again with the JSON object only.`;
          continue;
        }
        if (!reply) throw new Error(`${player.name} did not answer in the expected format.`);
        if (problem) reply.target = [];
        reply.target = reply.target.slice(0, ask.count || 0);
        if (reply.note) this.record('note', player.id, [], reply.note);
        if (reply.question) this.record('question', player.id, [], reply.question);
        return reply;
      } finally {
        player.thinking = false;
        this.changed();
      }
    }
  }

  private replyProblem(reply: PlayerReply | null, ask: Ask, options: Player[]): string {
    if (!reply) return 'That was not a valid JSON object.';
    if (ask.kind === 'vote' && !reply.vote) return '"vote" must be YES or NO.';
    if (!ask.count || (ask.optional && !reply.target.length)) return '';
    const chosen = new Set(this.idsOf(reply.target).filter(id => options.some(p => p.id === id)));
    if (chosen.size === ask.count && reply.target.length === ask.count) return '';
    return `"target" must hold exactly ${ask.count} of these names: ${options.map(p => p.name).join(', ')}.`;
  }

  private situation() {
    const { state } = this;
    const alive = this.alive().map(p => p.name).join(', ');
    const dead = state.players.filter(p => !p.isAlive).map(p => `${p.name}${p.hasGhostVote ? '' : ' (no vote left)'}`).join(', ');
    return `[${state.phase} ${state.dayNumber}: ${state.subPhase}] Alive: ${alive}. Dead: ${dead || 'nobody'}.`;
  }

  /** A private message from the Storyteller, shown in the log. */
  private tell(player: Player, text: string) {
    this.note(player, text);
    this.record('storyteller', '', [player.id], text);
    this.changed();
  }

  private note(player: Player, text: string) {
    player.inbox.push(`The Storyteller tells you privately: ${text}`);
  }

  private announce(text: string) {
    this.state.players.forEach(p => p.inbox.push(`TOWN: ${text}`));
    this.record('system', '', [], text);
  }

  /** Something a player said when nobody could hear it. */
  private unheard(player: Player, message: string, why: string) {
    if (!message) return;
    this.note(player, `Nobody heard your message, ${why}. You can say it in public comments.`);
    this.record('unheard', player.id, [], `"${message}"`);
  }

  private say(speaker: Player, text: string) {
    this.state.players.filter(p => p !== speaker).forEach(p => p.inbox.push(`${speaker.name} says publicly: "${text}"`));
    this.record('public', speaker.id, [], text);
  }

  private record(kind: EntryKind, from: string, to: string[], text: string) {
    const { state } = this;
    state.log.push({ id: state.log.length + 1, tag: state.phase === 'Setup' ? 'Setup' : `${state.phase} ${state.dayNumber}`, kind, from, to, text });
  }

  // --- Lookups ---

  private changed() {
    this.onChange(this.state);
  }

  private alive() {
    return this.state.players.filter(p => p.isAlive);
  }

  private player(id: string): Player {
    const player = this.state.players.find(p => p.id === id);
    if (!player) throw new Error('No such player.');
    return player;
  }

  private name(id: string) {
    return this.player(id).name;
  }

  private idsOf(names: string[]) {
    return names.flatMap(name => {
      const match = this.state.players.find(p => p.name.toLowerCase() === name.toLowerCase());
      return match ? [match.id] : [];
    });
  }

  /** Everyone, clockwise from a random seat, so nobody always speaks first. */
  private speakingOrder() {
    const ids = this.state.players.map(p => p.id);
    const start = Math.floor(this.random() * ids.length);
    return [...ids.slice(start), ...ids.slice(0, start)];
  }
}
