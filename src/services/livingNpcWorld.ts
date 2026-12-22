/**
 * LIVING NPC WORLD — NPC studios, streamers, actors, critics, brands,
 * gossip, fan pages and firms have their OWN careers and post about them
 * whether or not the player has done anything yet (as the game originally
 * was). "No fake data" means PLAYER things that have not happened must not
 * sprout up — it never meant deleting NPCs or emptying the feeds.
 * Engagement always scales with the author's own audience size.
 */
export const NPC_FILMS = [
  'Neon Harbor','The Last Matinee','Velvet Empire','Midnight Reel','Golden Hour Club',
  'Shadow City','Cyberpunk 2099','Neon Knights','Ocean Avenue','Rodeo Drive Drama',
  'Tinseltown Requiem','Beverly Heist','The Glass Premiere','Starfall Avenue','Paper Moon Rising',
  'Crimson Carpet','The Director\u2019s Cut','Sunset Boulevardier','Echoes of Venice','The Final Callback',
];
export const NPC_TAGS = ['#Hollywood','#FilmTwitter','#BoxOffice','#RedCarpet','#PremiereNight','#Cinema','#SetLife','#AwardsSeason','#StreamingNow','#MovieNight'];
export const pick = <T,>(arr: T[], rng: () => number): T => arr[Math.floor(rng() * arr.length)];

/** Original-style headlines (media/studio/streaming/government flavour),
 *  with {film} {mention} {tag} slots filled from the living world. */
export const LIVING_HEADLINES: Record<string, string[]> = {
  STUDIO: [
    'OFFICIAL: {film} begins production this week. First look drops Friday. 🎬 {tag}',
    '{film} — in cinemas everywhere this weekend. Thank you to everyone who showed up opening night. 🍿 {tag}',
    'CASTING ANNOUNCEMENT: principal photography on {film} wraps — post-production begins with {mention}. {tag}',
    'The {film} trailer broke our own record in 24 hours. This is only the beginning. 🔥 {tag}',
    'Behind the scenes on {film}: 400 crew, 6 cities, one unforgettable shoot. {mention} {tag}',
  ],
  STREAMER: [
    'STREAMING SPOTLIGHT: {film} is now streaming. New episodes weekly — no spoilers in the replies. 🎬 {tag}',
    '{film} just landed in the Top 10 in 40+ countries. Your weekend plans are sorted. 🍿 {tag}',
    'Renewed. {film} returns for another season — {mention} has the first look. {tag}',
  ],
  TRADE: [
    'BREAKING: {film} tracking ahead of projections as presales climb. Full numbers inside. {tag}',
    'BOX OFFICE: {film} holds strong in week two — legs are the story of the season. {tag}',
    'RUMOR: a bidding war is heating up for the {film} sequel script. Studios circling. {tag}',
    'Casting directors are issuing callboards for fresh leads as {film} expands its universe. {tag}',
    'Award-season predictions are shifting — {film} is the surprise frontrunner nobody priced in. {tag}',
  ],
  CRITIC: [
    '{film} is the rare blockbuster with a pulse. The third act alone earns the ticket. {tag}',
    'Rewatched {film}. The craft holds up — that long take still stops me cold. {tag}',
    'Unpopular opinion: {film} will age better than half the awards slate. Fight me. {mention}',
  ],
  ACTOR: [
    'Day one on {film}. Nervous, grateful, ready. Let\u2019s work. 🎬 {tag}',
    'Premiere night for {film} ✨ Thank you to {mention} and this whole cast — family now.',
    'Between takes on {film}. This scene broke me in the best way. {tag}',
  ],
  DIRECTOR: [
    'We shot {film} on practical sets wherever we could. You can feel it on screen. {tag}',
    'Casting {film} took a year. Every name on that call sheet earned it. {mention}',
  ],
  GOSSIP: [
    '👀 Sources say the {film} after-party ran until sunrise and {mention} has receipts… {tag}',
    'The {film} press tour body language is telling a whole second story. Developing… {tag}',
  ],
  REPORTER: [
    'NEW: {film} production update — what we know, what\u2019s confirmed, what\u2019s noise. Thread below. {tag}',
    'Sources confirm the {film} story is bigger than the headline. {mention}',
  ],
  BRAND: [
    'Red carpet ready. Our {film} premiere collection just dropped ✨ {tag}',
    'Behind the glam: styling the {film} cast with {mention}. {tag}',
  ],
  MAGAZINE: [
    'COVER STORY: inside the {film} phenomenon — fashion, fame and the shoot everyone\u2019s talking about. {tag}',
    'Best dressed at the {film} premiere: the full gallery is live. {mention} {tag}',
  ],
  FANPAGE: [
    'the {film} edit just dropped and it ATE 🔥🔥 {tag}',
    'day one of asking for the {film} sequel announcement 😭 {mention}',
  ],
  STAN: [
    'the {film} era is upon us and I am NOT normal about it 😭🔥 {tag}',
    'stream {film}, buy the ticket, tell your group chat. we ride at dawn. {tag}',
  ],
  HATER: [
    '{film} discourse is going to be insufferable this week. embarrassing timeline.',
    'another {film} think-piece. nobody asked btw',
  ],
  MEME: [
    'the {film} scene is already a meme format. it\u2019s been one day. {tag}',
    '{film} walked so the timeline could run 😭 {tag}',
  ],
  AWARD_BODY: [
    'Submissions are now open. The road to awards night begins. 🏆 {tag}',
    'Congratulations to this year\u2019s honorees — full list inside. {mention}',
  ],
  FESTIVAL: [
    'Official Selection: {film} joins this year\u2019s programme. See you on the Croisette. 🎬 {tag}',
    'Standing ovation for {film} at last night\u2019s gala screening. {tag}',
  ],
  CHARITY: [
    'Our {film} benefit screening raised funds for young filmmakers tonight. Every share helps. 🙏 {tag}',
  ],
  HOMETOWN: [
    'Local pride: {film} filmed right here and the whole town is going opening weekend!! 🏠❤️ {tag}',
  ],
  FAMILY: ['Family movie night with {film} — popcorn ready, everybody home. ❤️🍿'],
  AUNTIE: ['We watched {film} as a family and I cried real tears 😭❤️ Sharing to all my groups, everybody must see this blessing!! 🙏'],
  NEWS: [
    '📊 Weekend numbers: {film} leads the chart again — full breakdown in channel. {tag}',
    'Industry brief: {film} presales, {mention} with the details. {tag}',
  ],
  MERCH: ['Limited drop: {film} collector merch is live — when it\u2019s gone, it\u2019s gone. 🛍️ {tag}'],
  EDITOR: ['{film} edit — this scene lives in my head rent free 🔥 {tag}', 'fancam: {film} era, part 12. the transitions ate. {tag}'],
  REVIEWER: ['I watched {film} twice. Here is the honest truth — full review up now. {tag}'],
  DRAMA: ['The {film} situation just got WORSE — full timeline inside. 👀 {tag}'],
  INTERVIEW: ['The {film} cast on fame, craft and that ending — uncut interview is live. {tag}'],
  FAN_EDIT: ['{film} edit — goosebumps every single time 🔥 {tag}'],
  FAKENEWS: ['SHOCKING: what they are NOT telling you about {film}?! Share before it\u2019s deleted!!'],
  GOVERNMENT: [
    'NOTICE: Applications for the CA Film & TV Tax Credit Program open next Monday. California remains the capital of cinema. 🎬',
    'TRAFFIC ADVISORY: Sunset Blvd rolling closures this weekend for permitted studio filming. Plan alternate routes.',
    'ANNOUNCEMENT: Grants awarded to 24 local indie theater groups and youth performing arts academies.',
  ],
  DEFAULT: [
    'Set visit diaries: {film} is the one everyone on the lot keeps whispering about. {mention} {tag}',
    'Hot take from the {film} screening — the crowd gasped twice. Twice. {tag}',
    'If {film} is not on your watchlist yet, fix that this weekend. {mention}',
    'The {film} press run is elite. Every stop, a moment. {tag}',
    'Craft appreciation post for the {film} team — sound, edit, score, all of it. {tag}',
    'Everyone is talking about {film} this week and honestly? Deserved. {tag}',
    '{film} with {mention} — instant watch. {tag}',
    'Behind the scenes: the industry-wide shift toward practical stunts is all over {film}. {tag}',
  ],
};

export function livingText(kind: string, mention: string, rng: () => number, history: string[] = []): string {
  const pool = LIVING_HEADLINES[kind] || LIVING_HEADLINES.DEFAULT;
  const film = pick(NPC_FILMS, rng);
  const tag = pick(NPC_TAGS, rng);
  const fill = (s: string) => s.replaceAll('{film}', film).replaceAll('{mention}', mention).replaceAll('{tag}', tag);
  const candidates = pool.map(fill);
  const fresh = candidates.filter((c) => !history.includes(c));
  return pick(fresh.length ? fresh : candidates, rng);
}

export const LIVING_COMMENTS = [
  'this era is feeding us 😭🔥','the group chat is SCREAMING','instant classic behaviour',
  'we were here first, remember that','the replay value is insane','booking my ticket rn 🎟️',
  'this is how you do a rollout','obsessed is an understatement','the comments section agrees for once',
  'straight to the saved folder','goosebumps. actual goosebumps.','this deserves every award',
  'this is the post. THIS is the post. 🔥','instant save 📌','the numbers don\u2019t lie',
  'day one energy only','we need the BTS please','icon behaviour','part 2 when??',
  'the timeline is eating today','screenshot this before it blows up','deserved. all of it.',
  'watching with my whole family this weekend 🍿','the craft is showing','ratio incoming watch',
  'here before this blows up','this made my day ❤️','long-time supporter, so proud of this journey',
];
export const livingComment = (rng: () => number) => pick(LIVING_COMMENTS, rng);

/** Shuffle-copy helper for picking distinct NPC authors. */
export function shuffled<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
