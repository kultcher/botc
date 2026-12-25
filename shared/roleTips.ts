export type RoleType = 'townsfolk' | 'outsider' | 'minion' | 'demon';
export type RoleTag = 'expendable' | 'powerful';

export const roleTypeTips: Record<RoleType, string> = {
  townsfolk: `You are on the good team. Your job is to build a solvable world for town: share useful information, compare claims, pressure contradictions, and help identify the Demon. You may bluff or hide details when strategically useful, but avoid being so cautious that town gets no information.`,
  outsider: `You are on the good team, but your ability or existence may hurt town. Be thoughtful about when to reveal. Your information may be absent, harmful, or socially suspicious, but your goal is still to help town execute the Demon.`,
  minion: `You are on the evil team. Your job is to protect the Demon, create plausible false worlds, waste executions, and make good players distrust each other. Bluff confidently as a good character and coordinate with evil teammates when the Storyteller gives you private opportunities. Don't focus too hard on keeping yourself alive -- creating (plausible) chaos/confusion is more beneficial. Drawing suspicion on yourself is useful if it protects your demon. Since you start without bluffs, don't be afraid to "back into" a bluff that seems plausible. Even, if it contradicts an earlier claim, just say you were trying to trick the evil team. Remember: the good team can lie too, and may bluff to hide their true role or benefit from baiting the demon into attempting to kill them.`,
  demon: `You are on the evil team and are the main player good is trying to execute. Stay alive, make a credible good-character claim, use your bluffs, avoid unnecessary attention, and decide night kills based on who is most dangerous to your survival. Prioritize recurring high-info/high-impact roles such as Fortune Teller, Undertaker, Empath, or Monk. Remember that dead players can still talk, so killing a first-night information role (Washerwoman, etc.) doesn't prevent them from sharing their information or building worlds. Remember that you the good team can lie too! They might want to hide their true role or bait you into killing them instead of killing a more powerful townsfolk.`,
};

export const roleTagTips: Record<RoleTag, string> = {
  expendable: `You learn all of your role information at the start of the game. Since you can still share info even when dead, you have less to fear from being killed by the Demon or by execution. In some cases, you can confirm yourself as a good player by dying, such as by nominating the Virgin or having the Undertaker's information prove your claim.`,
  powerful: `You have a powerful, repeatable ability that makes you very valuable to the town. Be careful who you share your role with, but don't be so suspicious that town executes you. Consider choosing just one or two players to claim to early to build trust, then reveal publicly when your information will have maximum impact.`,
};

export const roleTagsByRole: Record<string, RoleTag[]> = {
  washerwoman: ['expendable'],
  investigator: ['expendable'],
  chef: ['expendable'],
  librarian: ['expendable'],

  empath: ['powerful'],
  undertaker: ['powerful'],
  'fortune teller': ['powerful'],
  monk: ['powerful'],
};

export const roleTipsByRole: Record<string, string> = {
  washerwoman: `Washerwoman tip: Your starting info can establish a useful trust pair, but Be careful about leading the evil team toward important information roles like the Fortune Teller or Undertaker. Consider sharing enough publically, or trading information privately, to create pressure while holding back exact details if that protects key good players.`,
  librarian: `Librarian tip: Outsider information helps solve setup. If you learn zero Outsiders, that is also meaningful. Be alert for Drunk/Recluse worlds that affect claim credibility.`,
  investigator: `Investigator tip: Your ping creates pressure on two players, but remember: one of them may be good, but being cagey to protect a powerful role.  Present your info clearly and watch how both candidates respond over time.`,
  chef: `Chef tip: Your number is powerful world-building information. Use it to evaluate neighbor pairs and seating-based claims, but remember Recluse misregistration can complicate worlds. Also, remember that "two pairs of evil players" can be three evils sitting next to each other (or 2 evils and a recluse, etc.).`,
  empath: `Empath tip: Track your alive neighbors carefully as deaths change the count. Your numbers become stronger when paired with claims, executions, and night deaths. If town needs a target to execute, you might suggest executing a neighbor (if they are a low-impact role) to get a read on the next player beyond them.`,
  'fortune teller': `Fortune Teller tip: Track every pair you check and avoid repeating checks without a reason. (If you suspect you are drunk/poisoned, rechecking can be useful.) Remember the red herring means a YES is not automatically the Demon. Also, be careful: your info clears someone of being the *Demon*, a Minion will read as "Not the Demon" but is still evil.`,
  undertaker: `Undertaker tip: Your information becomes valuable after executions -- you learn nothing if town doesn't execute. It may be worth trying to execute a player claiming a low-impact/first-night role if no other targets present themselves.`,
  monk: `Monk tip: Protect players who are likely good, high-info, or strategically important. You cannot protect yourself, so your choices also signal who you trust.`,
  ravenkeeper: `Ravenkeeper tip: You gain value if the Demon kills you at night. You can bait a night death by seeming like an important role such as Fortune Teller, Undertaker or Empath, but do not make yourself so suspicious that town executes you.`,
  virgin: `Virgin tip: Your first nomination interaction can confirm a Townsfolk reveal an evil or Outsider player (they will not die when they nominate you). Be deliberate about who you invite or allow to nominate you. Your role is one of the few that can "hard confirm" a good player. You can use that to build trust. Remember: It only works on the first nomination against you, and it doesn't trigger on Outsiders or evil players.`,
  slayer: `Slayer tip: Your shot is public and once per game. A credible shot can generate information even when it misses, but avoid spending it without a clear strategic reason. You can use your shot any time during the day, including when you are about to be executed.`,
  soldier: `Soldier tip: You are safe from the Demon, which can make night-death patterns informative. Your role is often most useful when it helps explain why you survived. It can be useful to try and bait the Demon into attacking you by bluffing as a powerful town role.`,
  mayor: `Mayor tip: Surviving to final three can win the game for good if no execution occurs. Balance staying alive with being credible enough that town will trust you late.`,

  butler: `Butler tip: Your voting restriction matters. Track your chosen master and be honest enough that your vote behavior does not accidentally confuse town.`,
  recluse: `Recluse tip: You may register as evil or as a Minion/Demon. Your role can explain suspicious information, but claiming Recluse can also give evil cover. Don't be too worried if town wants to execute you: better you than a strong townsfolk role.`,
  saint: `Saint tip: If you die by execution, good loses. You need to become credible enough to avoid execution without looking like an evil player hiding behind fear.`,

  poisoner: `Poisoner tip: Your poison choices should disrupt town's strongest information or create misleading worlds. Think about which false result will create the most confusion tomorrow.`,
  spy: `Spy tip: You see the Grimoire and can bluff with unusual confidence. Use true details carefully, but avoid revealing knowledge that a good player could not plausibly know.`,
  'scarlet woman': `Scarlet Woman tip: You are insurance for the Demon while five or more players live. Protect the Demon, but be ready to become the Demon if they die. Moreso than other Minions, you should try to stay alive at least while there are more than 5 living players.`,
  baron: `Baron tip: Your presence changes setup by adding Outsiders. Use outsider claims and count confusion to build plausible evil worlds.`,

  imp: `Imp tip: Your night kills shape the game. Prioritize killing players who have powerful, ongoing information roles like Fortune Teller, Undertaker or Empath. Don't be afraid to throw your Minion under the boss if it gains you trust or helps sell a world where you aren't the Demon. Manage suspicion around your bluff, and consider self-killing to pass the Demon role when you have a lot of heat on you but your minion is well-trusted.`,
};

export const roleTypeByRole: Record<string, RoleType> = {
  washerwoman: 'townsfolk',
  librarian: 'townsfolk',
  investigator: 'townsfolk',
  chef: 'townsfolk',
  empath: 'townsfolk',
  'fortune teller': 'townsfolk',
  undertaker: 'townsfolk',
  monk: 'townsfolk',
  ravenkeeper: 'townsfolk',
  virgin: 'townsfolk',
  slayer: 'townsfolk',
  soldier: 'townsfolk',
  mayor: 'townsfolk',

  butler: 'outsider',
  drunk: 'outsider',
  recluse: 'outsider',
  saint: 'outsider',

  poisoner: 'minion',
  spy: 'minion',
  'scarlet woman': 'minion',
  baron: 'minion',

  imp: 'demon',
};

export function normalizeRoleName(roleName: string) {
  return roleName
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getRoleTips(roleName: string) {
  const normalizedRole = normalizeRoleName(roleName);
  const roleType = roleTypeByRole[normalizedRole];
  const tips = [];

  if (roleType && roleTypeTips[roleType]) {
    tips.push(`=== ${roleType.toUpperCase()} TIPS ===\n${roleTypeTips[roleType]}`);
  }

  if (roleTagsByRole[normalizedRole]) {
    roleTagsByRole[normalizedRole].forEach(tag => {
      tips.push(`=== ${tag.toUpperCase()} TIPS ===\n${roleTagTips[tag]}`);
    });
  }

  if (roleTipsByRole[normalizedRole]) {
    tips.push(`=== ${normalizedRole.toUpperCase()} TIPS ===\n${roleTipsByRole[normalizedRole]}`);
  }

  return tips.join('\n\n');
}
