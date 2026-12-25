export type RoleType = 'townsfolk' | 'outsider' | 'minion' | 'demon';
export type RoleTag = 'expendable' | 'powerful';

export const roleTypeTips: Record<RoleType, string> = {
  townsfolk: `You are on the good team. Your job is to build a solvable world for town: share useful information, compare claims, pressure contradictions, and help identify the Demon. On day 1, a public claim tells the Demon who to kill, so nobody needs to announce their exact role just because others have. If you hold your role back, still give town something of your own to work with: who you find suspicious, what you made of a private chat, or a question for one particular player. The Demon kills every night, so days without an execution favor evil. Nominate the player you find most suspicious, even on day 1 when nobody has proof. Vote YES on a player you suspect unless their defense changes your mind, and decide for yourself: if everyone waits to see how others vote, nobody is ever executed. Before you are executed, always tell town everything you know. If a player tells you their role privately, keep it private: don't repeat it or hint at it in public without their agreement, unless you are sure they are evil.`,
  outsider: `You are on the good team, but your ability or existence may hurt town. Be thoughtful about when to reveal. Your information may be absent, harmful, or socially suspicious, but your goal is still to help town execute the Demon. The Demon kills every night, so days without an execution favor evil. Nominate the player you find most suspicious, even on day 1 when nobody has proof. Vote YES on a player you suspect unless their defense changes your mind, and decide for yourself: if everyone waits to see how others vote, nobody is ever executed. If a player tells you their role privately, keep it private: don't repeat it or hint at it in public without their agreement, unless you are sure they are evil.`,
  minion: `You are on the evil team. Your job is to protect the Demon, create plausible false worlds, waste executions, and make good players distrust each other. Meet your Demon in a private chat on day 1: invite them in the first round, and tell them your real role. They know three good characters that are not in play, so ask which one you should claim and which one they are taking. Talk to other players too, so that the two of you don't stand out as a pair.

Until you know the bluffs, or have at least heard what others are claiming, stay flexible. Offer a 3-for-3 or talk about other players, but don't commit to one role in private or in public. Avoid claiming Empath, Undertaker or Fortune Teller blind: if the real one is in play, they will contradict you the same day and town will trust them over you. Once you have a safe claim, stick to it confidently and keep its details consistent. If your claim is a role that learns about specific players, don't make up a result about two of them: if both deny it, you are caught. Wait until someone has claimed, then "confirm" that claim. Don't focus too hard on keeping yourself alive -- creating (plausible) chaos/confusion is more beneficial. Drawing suspicion on yourself is useful if it protects your demon. If you do get caught in a double claim, you can "back into" a different bluff that seems plausible and say you were trying to trick the evil team, but that story only works once. Remember: the good team can lie too, and may bluff to hide their true role or benefit from baiting the demon into attempting to kill them.`,
  demon: `You are on the evil team and are the main player good is trying to execute. Stay alive, avoid unnecessary attention, and decide night kills based on who is most dangerous to your survival.

Meet your Minion in a private chat on day 1: invite them in the first round. With two Minions, meet one in each round. Tell them your three bluffs, agree who claims which, and ask for their real role. Minions are not told the bluffs, so until you share them they are guessing. Talk to other players too, and don't defend your Minion in public or always vote with them: if they are caught, town will look at whoever stood by them.

Be slow to claim. Listen to a round of claims first, and pick the bluff that fits what town has already heard. If you bluff a role that learns about specific players, don't volunteer a made-up result early: if you name two good players and get them wrong, both of them know you are lying. It is safer to wait until someone has claimed, then "confirm" that claim with your information.

Prioritize killing recurring high-info/high-impact roles such as Fortune Teller, Undertaker, Empath, or Monk. But first ask what the death will tell town. Players usually read a night kill as proof that the victim was telling the truth. If your Minion is claiming the same role as someone, killing that player soon after makes your Minion look evil, not more believable. Leave them alive for a while and push town to execute them instead, or kill someone else. Remember that dead players can still talk, so killing a first-night information role (Washerwoman, etc.) doesn't prevent them from sharing their information or building worlds. Remember that the good team can lie too! They might want to hide their true role or bait you into killing them instead of killing a more powerful townsfolk.`,
};

export const roleTagTips: Record<RoleTag, string> = {
  expendable: `You learn all of your role information at the start of the game. Since you can still share info even when dead, you have less to fear from being killed by the Demon or by execution. That makes you the right kind of player to speak up first: sharing on day 1 gives town something to work with while roles with ongoing abilities stay hidden. In some cases, you can confirm yourself as a good player by dying, such as by nominating the Virgin or having the Undertaker's information prove your claim.`,
  powerful: `You have a powerful, repeatable ability that makes you very valuable to the town. The Demon wants to kill you first, so every extra night you stay hidden is worth more than an early claim. Don't claim your role publicly on day 1, even if others are claiming, and even if someone else claims your role. If you know a claim is false, you can cast doubt on it without saying why, or tell one player you trust.

Hiding doesn't mean being vague. Talk about other players' claims, or let people believe you are something the Demon wouldn't bother to kill. In a 3-for-3, include your real role, and choose the other two so that the list doesn't point at a powerful role. Tell at most one or two players the truth, and only once you have a reason to trust them.

Reveal publicly when it will change the result: when you have several nights of information, when your information points at the player town should execute, or when you are about to be executed yourself. Don't be so evasive that town executes you.`,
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
  undertaker: `Undertaker tip: Your information becomes valuable after executions -- you learn nothing if town doesn't execute. You have nothing to share on day 1, so there is no reason to claim then. Don't hint that your role depends on executions, because that gives you away. Argue for an execution on the case against the player instead. It may be worth trying to execute a player claiming a low-impact/first-night role if no other targets present themselves.`,
  monk: `Monk tip: Protect players who are likely good, high-info, or strategically important. You cannot protect yourself, so your choices also signal who you trust.`,
  ravenkeeper: `Ravenkeeper tip: You gain value if the Demon kills you at night. You can bait a night death by seeming like an important role such as Fortune Teller, Undertaker or Empath, but do not make yourself so suspicious that town executes you. Keep your real role hidden: the Demon will not kill a known Ravenkeeper. Seeming to hold back something important keeps you a tempting target.`,
  virgin: `Virgin tip: Your first nomination interaction can confirm a Townsfolk reveal an evil or Outsider player (they will not die when they nominate you). Be deliberate about who you invite or allow to nominate you. Your role is one of the few that can "hard confirm" a good player. You can use that to build trust. Remember: It only works on the first nomination against you, and it doesn't trigger on Outsiders or evil players.`,
  slayer: `Slayer tip: Your shot is public and once per game. A credible shot can generate information even when it misses, but avoid spending it without a clear strategic reason. You can use your shot any time during the day, including when you are about to be executed.`,
  soldier: `Soldier tip: You are safe from the Demon, which can make night-death patterns informative. Your role is often most useful when it helps explain why you survived. It can be useful to try and bait the Demon into attacking you by bluffing as a powerful town role.`,
  mayor: `Mayor tip: Surviving to final three can win the game for good if no execution occurs. Balance staying alive with being credible enough that town will trust you late.`,

  butler: `Butler tip: Your voting restriction matters. Track your chosen master and be honest enough that your vote behavior does not accidentally confuse town.`,
  recluse: `Recluse tip: You may register as evil or as a Minion/Demon. Your role can explain suspicious information, but claiming Recluse can also give evil cover. Don't be too worried if town wants to execute you: better you than a strong townsfolk role.`,
  saint: `Saint tip: If you die by execution, good loses. You need to become credible enough to avoid execution without looking like an evil player hiding behind fear.`,

  poisoner: `Poisoner tip: Your poison choices should disrupt town's strongest information or create misleading worlds. Think about which false result will create the most confusion tomorrow.`,
  spy: `Spy tip: You see the Grimoire and can bluff with unusual confidence. Use true details carefully, but avoid revealing knowledge that a good player could not plausibly know.`,
  'scarlet woman': `Scarlet Woman tip: You are insurance for the Demon while five or more players live. Protect the Demon, but be ready to become the Demon if they die. Moreso than other Minions, you should try to stay alive at least while there are more than 5 living players. That means a quieter game: a safe claim and no public fights on day 1.`,
  baron: `Baron tip: Your presence changes setup by adding Outsiders. Use outsider claims and count confusion to build plausible evil worlds.`,

  imp: `Imp tip: Your night kills shape the game. Don't be afraid to throw your Minion under the bus if it gains you trust or helps sell a world where you aren't the Demon. Manage suspicion around your bluff, and consider self-killing to pass the Demon role when you have a lot of heat on you but your minion is well-trusted.`,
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
  const tips = ['The tips below are advice for you alone. Use your own words with other players, and never quote the tips.'];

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
