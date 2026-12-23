/**
 * LIVING FEED WORLD (Roadmap 3 #1) — the endless NPC timeline.
 *
 * A huge fictional public world posting on every social platform whether or
 * not the player has done anything: government (gold badge), high-position
 * institutions (grey), verified stars/teams/brands (blue), and ordinary
 * fan/meme/gossip accounts (no badge). Every name, handle and logo mark is
 * a fictional lookalike — twisted on purpose, never a real person, club,
 * company or government account. Character-name pools are NOT touched;
 * these are separate public-figure accounts.
 *
 * Generation is deterministic per (platform, absolute week, page, index):
 * End Week brings a fresh timeline, scrolling pages never repeat within a
 * week, and engagement scales with the author's own audience (up to 500M).
 * Politics is a real cycle: offices campaign, debate, get elected, govern
 * with policies that affect the game (see politicsPolicyEffects, consumed
 * by the rebate engine), and face the voters again.
 */

export type BadgeKind = 'GOLD' | 'GREY' | 'BLUE' | 'NONE';
export type FeedPlatform = 'twitter' | 'instagram' | 'youtube' | 'facebook' | 'reddit' | 'telegram' | 'tiktok' | 'marquee';

export interface LivingAccount {
  id: string; name: string; handle: string; category: string;
  badge: BadgeKind; followers: number; mark: string; color: string;
}
export interface LivingPost {
  id: string; account: LivingAccount; text: string; topic: string;
  likes: number; comments: number; shares: number; views: number;
  hoursAgo: number; week: number; year: number;
}

const M = 1_000_000;
type Row = [string, string, number, BadgeKind, string]; // name, handle, followers(M), badge, mark
const rows = (category: string, color: string, list: Row[]): LivingAccount[] =>
  list.map(([name, handle, f, badge, mark], i) => ({
    id: `${category}-${i}`, name, handle, category, badge,
    followers: Math.round(f * M), mark, color,
  }));

/* ---------------- Government (gold) & politics ---------------- */
const GOVERNMENT = rows('GOVERNMENT', '#8a6d00', [
  ['The Capitol House', '@CapitolHouse', 96, 'GOLD', '🏛️'],
  ['President Elena Voss', '@PresidentVoss', 148, 'GOLD', '🇺🇸'],
  ['Office of the President', '@POTUSOffice', 112, 'GOLD', '🦅'],
  ['Sen. Maya Brooks', '@SenBrooks', 18, 'GOLD', '🗳️'],
  ['Sen. Daniel Reyes', '@SenReyes', 14, 'GOLD', '🗳️'],
  ['Sen. Grace Okafor', '@SenOkafor', 11, 'GOLD', '🗳️'],
  ['Governor of California', '@CAGovernor', 22, 'GOLD', '🐻'],
  ['Gov. Marcus Hale', '@GovHale', 9, 'GOLD', '🌴'],
  ['Mayor of Los Angeles', '@MayorLA', 7, 'GOLD', '🌆'],
  ['Mayor Priya Anand', '@MayorAnand', 5, 'GOLD', '🌆'],
  ['City of Los Angeles', '@CityOfLA', 6, 'GOLD', '🏙️'],
  ['LA City Council', '@LACityCouncil', 1.8, 'GOLD', '📜'],
  ['California Film Office', '@CAFilmOffice', 0.9, 'GOLD', '🎬'],
  ['Dept. of Commerce', '@CommerceDept', 4.2, 'GOLD', '💼'],
  ['Treasury Department', '@TreasuryDept', 8.5, 'GOLD', '🏦'],
  ['City Police Department', '@CityPD', 12, 'GOLD', '🚔'],
  ['Superior Court', '@SuperiorCourt', 2.4, 'GOLD', '⚖️'],
  ['County Registrar', '@CountyVotes', 1.1, 'GOLD', '🗳️'],
  ['Councilmember June Park', '@CMJunePark', 0.6, 'GOLD', '📍'],
  ['Assemblymember Theo Grant', '@AsmGrant', 0.8, 'GOLD', '📍'],
]);

/* ---------------- High position (grey): institutions & guilds ---------------- */
const INSTITUTIONS = rows('INSTITUTION', '#4b5563', [
  ['The Film Academy', '@FilmAcademy', 24, 'GREY', '🏆'],
  ['Actors Guild', '@ActorsGuild', 9, 'GREY', '🎭'],
  ['Directors Guild', '@DirectorsGuild', 6, 'GREY', '🎥'],
  ['Writers Guild', '@WritersGuild', 5, 'GREY', '✍️'],
  ['Producers Alliance', '@ProducersAll', 3.4, 'GREY', '🎞️'],
  ['Cannes-style Riviera Fest', '@RivieraFest', 8, 'GREY', '🌴'],
  ['Sundance-style Mountain Fest', '@MountainFest', 4.6, 'GREY', '🏔️'],
  ['Box Office Authority', '@BoxOfficeAuth', 7.2, 'GREY', '📊'],
  ['National Film Registry', '@FilmRegistry', 2.9, 'GREY', '🗂️'],
  ['Casting Society', '@CastingSociety', 1.6, 'GREY', '📋'],
]);

/* ---------------- Football: 10 + 10 + 10 fictional lookalike clubs ---------------- */
const club = (name: string, handle: string, f: number, mark: string): Row => [name, handle, f, 'BLUE', mark];
const PREMIER_LIKE = rows('FOOTBALL_CLUB', '#7c2d12', [
  club('North London Cannons', '@NLCannons', 62, '🔴'), club('West London Blues', '@WLBlues', 58, '🔵'),
  club('Merseyside Reds', '@MerseyReds', 74, '🔴'), club('Manchester Sky Blues', '@McrSkyBlues', 66, '🩵'),
  club('Manchester Red Devils FC', '@McrRedsFC', 92, '👹'), club('North London Lilywhites', '@NLLilywhites', 41, '⚪'),
  club('Tyneside Magpies', '@TynesideMagpies', 18, '⚫'), club('Birmingham Villans', '@BhamVillans', 12, '🟣'),
  club('East London Hammers', '@ELHammers', 11, '⚒️'), club('South Coast Seagulls', '@SCSeagulls', 7, '🕊️'),
]);
const LALIGA_LIKE = rows('FOOTBALL_CLUB', '#713f12', [
  club('Real Capital CF', '@RealCapitalCF', 168, '👑'), club('Catalonia Blaugrana', '@CataloniaFC', 155, '🔵'),
  club('Madrid Rojiblancos', '@MadridRojiblancos', 48, '🔴'), club('Seville Nervión', '@SevilleNervion', 9, '⚪'),
  club('Valencia Bats', '@ValenciaBats', 8, '🦇'), club('Bilbao Lions', '@BilbaoLions', 6, '🦁'),
  club('San Sebastián Royals', '@SSRoyals', 4.5, '🔵'), club('Villarreal Yellow Sub', '@YellowSubCF', 4, '🟡'),
  club('Betis Green-Whites', '@BetisVerdes', 5.5, '🟢'), club('Girona Red-Whites', '@GironaRW', 2.8, '🔴'),
]);
const BUNDESLIGA_LIKE = rows('FOOTBALL_CLUB', '#7f1d1d', [
  club('Munich Bavarians', '@MunichBavarians', 72, '🔴'), club('Dortmund Yellow Wall', '@DortmundYW', 44, '🟡'),
  club('Leipzig Red Bulls FC', '@LeipzigRBFC', 9, '🐂'), club('Leverkusen Werkself', '@LeverkusenWerk', 7, '⚫'),
  club('Stuttgart Swabians', '@StuttgartFC', 5, '⚪'), club('Frankfurt Eagles', '@FrankfurtEagles', 6.5, '🦅'),
  club('Gladbach Foals', '@GladbachFoals', 4.2, '🐴'), club('Wolfsburg Wolves', '@WolfsburgWolves', 3.6, '🐺'),
  club('Bremen Green-Whites', '@BremenGW', 3.1, '🟢'), club('Hamburg Dinosaurs', '@HamburgDinos', 4.8, '🦖'),
]);

/* ---------------- Basketball: teams + players ---------------- */
const BASKETBALL_TEAMS = rows('BASKETBALL_TEAM', '#581c87', [
  club('LA Lake City Hoops', '@LakeCityHoops', 38, '💜'), club('Boston Shamrocks', '@BostonShamrocks', 31, '☘️'),
  club('Golden Bay Warriors', '@GoldenBayHoops', 44, '🌉'), club('Miami Heatwave', '@MiamiHeatwave', 26, '🔥'),
  club('Chicago Windy City', '@WindyCityHoops', 24, '🌬️'), club('New York Empire Hoops', '@NYEmpireHoops', 22, '🗽'),
  club('Dallas Lone Stars', '@DallasLoneStars', 15, '⭐'), club('Denver Mile High', '@DenverMileHigh', 13, '⛰️'),
  club('Phoenix Desert Suns', '@PhoenixDesert', 12, '☀️'), club('Milwaukee Deer', '@MilwaukeeDeer', 11, '🦌'),
  club('Toronto North Hoops', '@TorontoNorth', 14, '🍁'), club('San Antonio Spursmen', '@SASpursmen', 16, '🤠'),
]);
const ATHLETES = rows('ATHLETE', '#0369a1', [
  ['King Jameson', '@KingJameson', 186, 'BLUE', '👑'], ['Steph Curryfield', '@StephCurryfield', 98, 'BLUE', '🎯'],
  ['Luka Dončić-style Magician', '@LukaMagic77', 24, 'BLUE', '🪄'], ['Giannis Greek Freak', '@GreekFreak34', 31, 'BLUE', '🦌'],
  ['Cristiano R7', '@CristianoR7', 500, 'BLUE', '🐐'], ['Leo Messi10', '@LeoMessi10', 486, 'BLUE', '🐐'],
  ['Kylian Mbappé-style Rocket', '@KylianRocket', 118, 'BLUE', '🚀'], ['Erling Haaland-style Viking', '@ErlingViking', 64, 'BLUE', '⚔️'],
  ['Neymar Jr-style Showman', '@NeyShowman', 172, 'BLUE', '🎩'], ['Mo Salah-style Pharaoh', '@MoPharaoh11', 58, 'BLUE', '👑'],
  ['Serena Williams-style Queen', '@SerenaQueen', 42, 'BLUE', '🎾'], ['Novak Djokovic-style Wall', '@NovakWall', 28, 'BLUE', '🎾'],
  ['Tiger Woods-style Legend', '@TigerLegend', 36, 'BLUE', '⛳'], ['Rory McIlroy-style Swing', '@RorySwing', 12, 'BLUE', '⛳'],
  ['Max Verstappen-style Champion', '@MaxChampion1', 22, 'BLUE', '🏎️'], ['Lewis Hamilton-style Knight', '@LewisKnight44', 54, 'BLUE', '🏎️'],
  ['Conor McGregor-style Notorious', '@ConorNotorious', 68, 'BLUE', '🥊'], ['Jon Jones-style Bones', '@JonBones', 18, 'BLUE', '🥊'],
  ['Canelo Alvarez-style King', '@CaneloKing', 34, 'BLUE', '🥊'], ['Anthony Joshua-style AJ', '@AJBoxing', 26, 'BLUE', '🥊'],
  ['Simone Biles-style GOAT', '@SimoneGOAT', 21, 'BLUE', '🤸'], ['Usain Bolt-style Lightning', '@UsainLightning', 46, 'BLUE', '⚡'],
]);
const F1_TEAMS = rows('F1_TEAM', '#991b1b', [
  club('Scuderia Rosso GP', '@ScuderiaRosso', 28, '🏎️'), club('Silver Arrows GP', '@SilverArrowsGP', 24, '🏎️'),
  club('Red Energy Racing', '@RedEnergyRacing', 19, '🏎️'), club('Papaya Racing', '@PapayaRacing', 14, '🏎️'),
]);

/* ---------------- Money: billionaires, owners, CEOs, tech ---------------- */
const MONEY = rows('BUSINESS', '#065f46', [
  ['Elon Musk-style Visionary', '@ElonVisionary', 214, 'BLUE', '🚀'], ['Jeff Bezos-style Founder', '@JeffFounder', 42, 'BLUE', '📦'],
  ['Mark Zuckerberg-style Builder', '@MarkBuilder', 38, 'BLUE', '🌐'], ['Bill Gates-style Philanthropist', '@BillPhilanthropy', 66, 'BLUE', '💻'],
  ['Warren Buffett-style Oracle', '@WarrenOracle', 19, 'BLUE', '📈'], ['Oprah Winfrey-style Queen', '@OprahQueen', 88, 'BLUE', '👑'],
  ['Richard Branson-style Rebel', '@RichardRebel', 24, 'BLUE', '🎈'], ['NovaStream', '@NovaStream', 18, 'BLUE', '📺'],
  ['Pear Inc.', '@PearInc', 96, 'BLUE', '🍐'], ['Searchly', '@Searchly', 84, 'BLUE', '🔍'],
  ['Amazona', '@Amazona', 72, 'BLUE', '📦'], ['Teslara Motors', '@TeslaraMotors', 64, 'BLUE', '⚡'],
  ['SpaceY', '@SpaceY', 58, 'BLUE', '🚀'], ['Microhard', '@Microhard', 46, 'BLUE', '🪟'],
  ['Apex Airlines', '@ApexAirlines', 8, 'BLUE', '✈️'], ['Skyline Airways', '@SkylineAirways', 6, 'BLUE', '✈️'],
  ['Maison Lumière', '@MaisonLumiere', 34, 'BLUE', '👗'], ['Velvet & Co.', '@VelvetAndCo', 21, 'BLUE', '💎'],
  ['Swoosh Athletics', '@SwooshAthletics', 88, 'BLUE', '✔️'], ['Three Stripes Sport', '@ThreeStripes', 52, 'BLUE', '👟'],
]);

/* ---------------- Creators: streamers, YouTubers, podcasters, chefs ---------------- */
const CREATORS = rows('CREATOR', '#9d174d', [
  ['MrBeast-style Philanthropist', '@MrBeastStyle', 342, 'BLUE', '🎁'], ['Kai Cenat-style Stream King', '@KaiStreamKing', 48, 'BLUE', '🎮'],
  ['IShowSpeed-style Wildcard', '@SpeedWildcard', 92, 'BLUE', '⚡'], ['Joe Rogan-style Podcaster', '@JoePodcaster', 58, 'BLUE', '🎙️'],
  ['Gordon Ramsay-style Chef', '@GordonChef', 44, 'BLUE', '👨‍🍳'], ['Salt Bae-style Chef', '@SaltBaeStyle', 36, 'BLUE', '🧂'],
  ['PewDiePie-style Gamer', '@PewGamer', 78, 'BLUE', '🎮'], ['Emma Chamberlain-style Creator', '@EmmaCreator', 32, 'BLUE', '☕'],
  ['The Daily Reel Podcast', '@DailyReelPod', 6, 'BLUE', '🎙️'], ['Hot Ones-style Wings Show', '@WingsShow', 14, 'BLUE', '🌶️'],
]);

/* ---------------- Society: universities, hospitals, charities, royals, judges ---------------- */
const SOCIETY = rows('SOCIETY', '#155e75', [
  ['Harvard-style Ivy University', '@IvyUniversity', 16, 'GREY', '🎓'], ['Stanford-style Valley University', '@ValleyUniversity', 12, 'GREY', '🎓'],
  ['UCLA-style Bruins University', '@BruinsUniversity', 9, 'GREY', '🎓'], ['Cedars-style Medical Center', '@CedarsMedical', 3.2, 'GREY', '🏥'],
  ['Children\'s Hope Hospital', '@ChildrensHope', 4.8, 'BLUE', '❤️'], ['Red Cross-style Relief', '@RedRelief', 18, 'GREY', '⛑️'],
  ['UNICEF-style Children Fund', '@ChildrenFund', 42, 'GREY', '🌍'], ['World Food Programme-style', '@WorldFoodProg', 15, 'GREY', '🍞'],
  ['The Royal Household', '@RoyalHousehold', 28, 'GOLD', '👑'], ['Prince Alexander', '@PrinceAlexander', 19, 'GOLD', '🤴'],
  ['Princess Isabella', '@PrincessIsabella', 23, 'GOLD', '👸'], ['Ambassador Chen Wei', '@AmbChenWei', 2.1, 'GOLD', '🤝'],
  ['Chief Justice Miriam Cole', '@ChiefJusticeCole', 3.6, 'GREY', '⚖️'], ['Judge Robert Ashford', '@JudgeAshford', 1.4, 'GREY', '⚖️'],
]);

/* ---------------- Entertainment & news ---------------- */
const ENTERTAINMENT = rows('ENTERTAINMENT', '#6d28d9', [
  ['Sofia Marlowe', '@SofiaMarlowe', 96, 'BLUE', '🎬'], ['Damon Cross', '@DamonCross', 74, 'BLUE', '🎬'],
  ['Ava Sterling', '@AvaSterling', 88, 'BLUE', '✨'], ['Marcus Vale', '@MarcusVale', 61, 'BLUE', '🎭'],
  ['Luna Reyes', '@LunaReyes', 112, 'BLUE', '🌙'], ['Kai Nakamura', '@KaiNakamura', 54, 'BLUE', '🎥'],
  ['Zara Khan', '@ZaraKhan', 79, 'BLUE', '💫'], ['Hollywood Reporter-style', '@HollywoodReport', 12, 'BLUE', '📰'],
  ['Variety-style Trade', '@VarietyTrade', 9, 'BLUE', '📰'], ['Deadline-style Scoops', '@DeadlineScoops', 8, 'BLUE', '⚡'],
  ['TMZ-style Gossip Wire', '@GossipWire', 16, 'BLUE', '👀'], ['E! Style Red Carpet', '@RedCarpetWire', 21, 'BLUE', '📸'],
  ['Nova Pictures', '@NovaPictures', 14, 'BLUE', '🎬'], ['Summit Peak Studios', '@SummitPeak', 11, 'BLUE', '🏔️'],
  ['Golden Gate Films', '@GoldenGateFilms', 9, 'BLUE', '🌉'], ['Midnight Reel Studios', '@MidnightReel', 7, 'BLUE', '🌙'],
]);

/* ---------------- Ordinary accounts: fans, meme, transfer, gossip ---------------- */
const ORDINARY = rows('FAN', '#374151', [
  ['film twitter anon', '@filmanon', 0.08, 'NONE', '🎞️'], ['Transfer News Live', '@TransferLive', 4.4, 'NONE', '🔁'],
  ['Here We Go-style Insider', '@HereWeGoStyle', 18, 'BLUE', '🚨'], ['meme account', '@memesdaily', 2.2, 'NONE', '😂'],
  ['stan account 💅', '@stanaccount', 0.04, 'NONE', '💅'], ['box office watcher', '@boxofficewatch', 0.3, 'NONE', '📊'],
  ['gossip anon 👀', '@gossipanon', 0.6, 'NONE', '👀'], ['cinephile', '@cinephile', 0.12, 'NONE', '🍿'],
  ['football banter', '@footballbanter', 1.8, 'NONE', '⚽'], ['hoops central', '@hoopscentral', 2.6, 'NONE', '🏀'],
  ['auntie grace 🙏', '@auntiegrace', 0.01, 'NONE', '🙏'], ['hater account', '@hateraccount', 0.02, 'NONE', '🙄'],
]);

export const LIVING_ACCOUNTS: LivingAccount[] = [
  ...GOVERNMENT, ...INSTITUTIONS, ...PREMIER_LIKE, ...LALIGA_LIKE, ...BUNDESLIGA_LIKE,
  ...BASKETBALL_TEAMS, ...ATHLETES, ...F1_TEAMS, ...MONEY, ...CREATORS, ...SOCIETY,
  ...ENTERTAINMENT, ...ORDINARY,
];
export const FOOTBALL_CLUBS = [...PREMIER_LIKE, ...LALIGA_LIKE, ...BUNDESLIGA_LIKE];

/* ---------------- Deterministic RNG ---------------- */
export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rngFrom(seed: string): () => number {
  let a = hashSeed(seed);
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(arr: T[], r: () => number) => arr[Math.floor(r() * arr.length)];

/* ---------------- Post templates by category ---------------- */
const FILMS = ['Neon Harbor', 'Velvet Empire', 'The Last Matinee', 'Golden Hour Club', 'Shadow City', 'Paper Moon Rising', 'Crimson Carpet', 'Starfall Avenue', 'The Glass Premiere', 'Midnight Reel'];
const CITIES = ['Los Angeles', 'New York', 'London', 'Prague', 'Atlanta', 'Toronto', 'Sydney', 'Marrakech', 'Bangkok', 'Berlin'];
const TAGS = ['#Hollywood', '#BoxOffice', '#PremiereNight', '#AwardsSeason', '#SetLife', '#FilmTwitter', '#StreamingNow', '#RedCarpet'];

const TEMPLATES: Record<string, string[]> = {
  GOVERNMENT: [
    'NOTICE: Film & TV tax credit applications open Monday. {city} remains the capital of cinema. 🎬',
    'TRAFFIC ADVISORY: rolling closures this weekend for permitted studio filming in {city}. Plan alternate routes.',
    'We signed the Film Jobs Act. Production credits rise, crews get hired, stories get told here at home.',
    'Grants awarded to {n} local indie theatres and youth performing-arts academies. Culture is infrastructure.',
    'Town hall tonight in {city}: housing, safety and the future of our studio lots. Doors 6pm.',
    'The debate is set. Voters deserve answers on jobs, taxes and the cost of living. Tune in Thursday.',
    'Polls are open. Every vote counts — make your plan and bring a neighbour. 🗳️',
    'Our campaign is powered by {n} grassroots donors. No studio money, no shortcuts.',
    'New filming permits processed in record time this quarter. {city} is open for production.',
    'We will protect local crews: minimum local-hire rules stay in the next incentive bill.',
  ],
  INSTITUTION: [
    'Submissions are now open. The road to awards night begins. 🏆 {tag}',
    'Voting opens Monday. Members: check your screeners, vote your conscience.',
    'Congratulations to this year\'s honorees — the full list is inside. {tag}',
    'Official Selection: {film} joins this year\'s programme. See you at the gala. 🎬',
    'Weekend chart: {film} leads again. Full breakdown in the report. 📊',
    'New safety bulletin for sets shooting in {city} this month. Read before call time.',
  ],
  FOOTBALL_CLUB: [
    'Matchday. {city} is ours. 🔴⚽ {tag}',
    'FULL TIME: we take the three points. Thank you to the travelling fans. 🙌',
    'Team news is in. The gaffer names an unchanged side for the derby.',
    'A moment of magic wins it late. Scenes in the away end. 🔥',
    'Contract signed. ✍️ Our number {n} stays home.',
    'European night under the lights. Nothing like it. ✨',
    'Academy graduate makes his debut at {n}. The future is bright.',
    'Tickets for the cup tie are on sale to members now. 🎟️',
  ],
  BASKETBALL_TEAM: [
    'GAME DAY in {city}. Tip-off 7:30. 🏀 {tag}',
    'Final: a {n}-point win at home. The crowd was unreal.',
    'Injury update: our star guard is day-to-day. Next man up.',
    'Trade deadline moves: we got our guy. Welcome to {city}. 🔁',
    'Throwback night jerseys drop Friday. Limited run. 👕',
  ],
  ATHLETE: [
    'Locked in. Work in silence, let the results talk. 👑',
    'Thank you {city} for the love last night. Unforgettable. 🙏',
    'Training camp day {n}. Chasing greatness, one rep at a time.',
    'New season, same hunger. See you out there. 🔥',
    'Family first. Always. ❤️',
    'That win was for the fans who never stopped believing.',
  ],
  F1_TEAM: [
    'P{n} on the grid. Race pace looks strong. 🏎️',
    'Pit stop practice: 2.{n} seconds. The crew is flying.',
    'Upgrade package arrives for {city}. Data will tell.',
  ],
  BUSINESS: [
    'Q{n} earnings beat expectations. Thank you to our teams and customers.',
    'We are hiring {n}00 roles across engineering, production and design.',
    'New flagship opens in {city} this spring. See you there. ✨',
    'AI will change filmmaking. Creators who adapt will win the decade.',
    'Our streaming slate just crossed {n}M hours watched this week. 📺',
    'Sustainability report is live: studio lots now {n}% solar powered.',
  ],
  CREATOR: [
    'NEW VIDEO just dropped. This one took {n} months. 🔥',
    'Giving away ${n}0,000 to a random subscriber this Friday. 🎁',
    'Live in 10 minutes. Bring your questions. 🎙️',
    'Tried the {city} food scene. Ranked every spot. 🍜',
    'The podcast episode everyone will be talking about is up now.',
  ],
  SOCIETY: [
    'Admissions decisions are out. Welcome to the class of tomorrow. 🎓',
    'Our researchers just published a breakthrough study. Full paper inside.',
    'Thank you to the {n} donors who funded the new children\'s wing. ❤️',
    'Emergency relief teams are on the ground in {city}. Every share helps.',
    'The Court will hear arguments next term. Opinions follow in due course. ⚖️',
    'State visit concluded with new cultural-exchange agreements. 🤝',
  ],
  ENTERTAINMENT: [
    'Wrapped night shoots in {city}. This one changed me. 🎬 {tag}',
    'Premiere night for {film} ✨ Thank you to this whole cast — family now.',
    'BREAKING: {film} tracking ahead of projections as presales climb.',
    'BOX OFFICE: {film} holds strong in week two — legs are the story.',
    'Casting announcement: principal photography on {film} begins in {city}.',
    'The {film} trailer broke our record in 24 hours. 🔥',
    'Award-season predictions are shifting — {film} is the frontrunner nobody priced in.',
    'Between takes on {film}. This scene broke me in the best way.',
  ],
  FAN: [
    'the {film} edit just dropped and it ATE 🔥🔥 {tag}',
    'day {n} of asking for the {film} sequel announcement 😭',
    'HERE WE GO: deal agreed, medical booked, announcement soon. 🚨',
    'that goal / that scene / that ending. cinema. ⚽🎬',
    'we watched {film} as a family and I cried real tears 😭❤️ everybody must see this blessing!! 🙏',
    'unpopular opinion: {film} will age better than half the awards slate. fight me.',
    'the timeline is eating today 😭🔥',
    'screenshot this before it blows up 📌',
  ],
};
const FALLBACK = TEMPLATES.ENTERTAINMENT;

function fillText(tpl: string, r: () => number): string {
  return tpl
    .replaceAll('{film}', pick(FILMS, r))
    .replaceAll('{city}', pick(CITIES, r))
    .replaceAll('{tag}', pick(TAGS, r))
    .replaceAll('{n}', String(2 + Math.floor(r() * 88)));
}

/**
 * One endless page of NPC posts. Deterministic: same platform/week/page
 * always renders the same posts; a new week is a fresh timeline; deeper
 * pages keep coming forever with no repeats inside the week.
 */
export function livingFeedPage(platform: FeedPlatform, week: number, year: number, page: number, count = 12): LivingPost[] {
  const absWeek = year * 52 + week;
  const posts: LivingPost[] = [];
  for (let i = 0; i < count; i++) {
    const idx = page * count + i;
    const r = rngFrom(`${platform}|${absWeek}|${idx}`);
    // Weighted draw: big accounts surface often, ordinary accounts fill the gaps.
    const roll = r();
    const pool = roll < 0.16 ? GOVERNMENT
      : roll < 0.24 ? INSTITUTIONS
      : roll < 0.44 ? FOOTBALL_CLUBS
      : roll < 0.52 ? BASKETBALL_TEAMS
      : roll < 0.64 ? ATHLETES
      : roll < 0.74 ? MONEY
      : roll < 0.80 ? CREATORS
      : roll < 0.86 ? SOCIETY
      : roll < 0.95 ? ENTERTAINMENT
      : ORDINARY;
    const account = pick(pool, r);
    const tpl = pick(TEMPLATES[account.category] || FALLBACK, r);
    const text = fillText(tpl, r);
    const reach = 0.004 + r() * 0.05; // 0.4%–5.4% of audience engages
    const likes = Math.round(account.followers * reach);
    posts.push({
      id: `living-${platform}-${absWeek}-${idx}`,
      account, text, topic: account.category,
      likes,
      comments: Math.round(likes * (0.02 + r() * 0.12)),
      shares: Math.round(likes * (0.05 + r() * 0.3)),
      views: Math.round(account.followers * (0.1 + r() * 1.4)),
      hoursAgo: 1 + Math.floor(r() * 140),
      week, year,
    });
  }
  return posts;
}

export const fmtFollowers = (n: number): string =>
  n >= M ? `${(n / M).toFixed(n >= 100 * M ? 0 : 1).replace(/\.0$/, '')}M`
  : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`
  : `${Math.round(n)}`;

/* ================= POLITICS =================
 * Offices run on fixed cycles. Each race: campaign (announce, rally,
 * debate) -> election week -> term governing with a policy. Candidates are
 * fictional; polls move weekly; player endorsement/donation shifts a race;
 * the player may run for local office themselves.
 */
export interface Candidate { id: string; name: string; party: string; platform: string; policy: string; }
export interface Race {
  officeId: string; office: string; level: 'NATIONAL' | 'STATE' | 'CITY' | 'LOCAL';
  phase: 'CAMPAIGN' | 'DEBATE' | 'ELECTION' | 'GOVERNING';
  weeksToElection: number; candidates: Array<Candidate & { poll: number }>;
  incumbent: Candidate; headline: string;
}
interface OfficeDef {
  id: string; office: string; level: Race['level']; cycleWeeks: number; offset: number;
  candidates: Candidate[];
}
const cand = (id: string, name: string, party: string, platform: string, policy: string): Candidate =>
  ({ id, name, party, platform, policy });

export const OFFICES: OfficeDef[] = [
  {
    id: 'president', office: 'President', level: 'NATIONAL', cycleWeeks: 208, offset: 30,
    candidates: [
      cand('voss', 'Elena Voss', 'Unity', 'Film jobs, clean energy, strong crews', 'Film Jobs Act: +5% California rebate'),
      cand('hale', 'Marcus Hale', 'Liberty', 'Lower taxes, deregulate production', 'Tax cuts: rebate audit strictness down'),
      cand('okafor', 'Grace Okafor', 'Progress', 'Arts funding, housing, healthcare', 'Arts grants: indie funding up'),
    ],
  },
  {
    id: 'senator', office: 'U.S. Senator (California)', level: 'NATIONAL', cycleWeeks: 156, offset: 70,
    candidates: [
      cand('brooks', 'Maya Brooks', 'Progress', 'Protect local crews and unions', 'Local-hire protection'),
      cand('reyes', 'Daniel Reyes', 'Unity', 'Streaming economy, tech jobs', 'Streaming tax credit'),
      cand('grant', 'Theo Grant', 'Liberty', 'Cut red tape for studios', 'Faster permits'),
    ],
  },
  {
    id: 'governor', office: 'Governor of California', level: 'STATE', cycleWeeks: 208, offset: 110,
    candidates: [
      cand('hale-gov', 'Marcus Hale', 'Liberty', 'Keep productions in California', 'CA rebate cap raised'),
      cand('anand-gov', 'Priya Anand', 'Progress', 'Housing near studio lots', 'Crew housing fund'),
      cand('park-gov', 'June Park', 'Unity', 'Green sets, solar lots', 'Green production bonus'),
    ],
  },
  {
    id: 'mayor', office: 'Mayor of Los Angeles', level: 'CITY', cycleWeeks: 208, offset: 150,
    candidates: [
      cand('anand', 'Priya Anand', 'Progress', 'Safer streets, film permits in 48h', '48-hour film permits'),
      cand('cole', 'Robert Cole', 'Liberty', 'Business-first downtown', 'Downtown filming zones'),
      cand('park', 'June Park', 'Unity', 'Neighbourhood theatres, youth arts', 'Youth arts grants'),
    ],
  },
  {
    id: 'council', office: 'LA City Council District 13', level: 'LOCAL', cycleWeeks: 104, offset: 20,
    candidates: [
      cand('park-c', 'June Park', 'Unity', 'Hollywood Blvd revival', 'Boulevard revival fund'),
      cand('grant-c', 'Theo Grant', 'Liberty', 'Small-business relief', 'Permit fee cuts'),
    ],
  },
  {
    id: 'assembly', office: 'State Assembly District 51', level: 'LOCAL', cycleWeeks: 104, offset: 55,
    candidates: [
      cand('grant-a', 'Theo Grant', 'Liberty', 'Jobs and permitting reform', 'Permit reform'),
      cand('brooks-a', 'Maya Brooks', 'Progress', 'Arts in every school', 'School arts funding'),
    ],
  },
];

export interface PoliticsPlayerState {
  endorsements?: Record<string, string>;      // officeId -> candidateId
  donations?: Record<string, number>;          // candidateId -> total $
  candidacy?: { officeId: string; startedAbsWeek: number } | null;
}

function raceFor(def: OfficeDef, absWeek: number, shifts: Record<string, number>): Race {
  const cyclePos = ((absWeek + def.offset) % def.cycleWeeks + def.cycleWeeks) % def.cycleWeeks;
  const electionAt = def.cycleWeeks - 26; // last 26 weeks of cycle: campaign season
  const weeksToElection = cyclePos < electionAt ? electionAt - cyclePos + 26 : def.cycleWeeks - cyclePos;
  const phase: Race['phase'] =
    cyclePos >= def.cycleWeeks - 1 ? 'ELECTION'
    : cyclePos >= def.cycleWeeks - 6 ? 'DEBATE'
    : cyclePos >= electionAt ? 'CAMPAIGN'
    : 'GOVERNING';
  // Polls: deterministic weekly wobble + player shifts, normalised to 100.
  const raw = def.candidates.map((c) => {
    const base = 20 + rngFrom(`poll|${def.id}|${c.id}|${Math.floor(absWeek / 4)}`)() * 30;
    return Math.max(3, base + (shifts[c.id] || 0));
  });
  const total = raw.reduce((a, b) => a + b, 0);
  const candidates = def.candidates.map((c, i) => ({ ...c, poll: Math.round((raw[i] / total) * 100) }));
  const leader = [...candidates].sort((a, b) => b.poll - a.poll)[0];
  const incumbent = def.candidates[Math.floor(rngFrom(`inc|${def.id}|${Math.floor((absWeek + def.offset) / def.cycleWeeks)}`)() * def.candidates.length)];
  const headline =
    phase === 'ELECTION' ? `🗳️ ELECTION WEEK: ${def.office} — ${leader.name} leads ${leader.poll}% in final polling.`
    : phase === 'DEBATE' ? `🎙️ DEBATE NIGHT: ${def.office} candidates clash over film jobs, taxes and housing.`
    : phase === 'CAMPAIGN' ? `📣 ${leader.name} leads the ${def.office} race at ${leader.poll}% — ${weeksToElection} weeks to election day.`
    : `🏛️ ${incumbent.name} governs as ${def.office}: ${incumbent.policy}.`;
  return { officeId: def.id, office: def.office, level: def.level, phase, weeksToElection, candidates, incumbent, headline };
}

export function politicsSnapshot(week: number, year: number, player?: PoliticsPlayerState): Race[] {
  const absWeek = year * 52 + week;
  const shifts: Record<string, number> = {};
  for (const [officeId, candidateId] of Object.entries(player?.endorsements || {})) {
    void officeId; shifts[candidateId] = (shifts[candidateId] || 0) + 2;
  }
  for (const [candidateId, amount] of Object.entries(player?.donations || {})) {
    shifts[candidateId] = (shifts[candidateId] || 0) + Math.min(6, amount / 5000);
  }
  return OFFICES.map((def) => raceFor(def, absWeek, shifts));
}

/**
 * Policies actually in force this week, consumed by game systems.
 * California rebate bonus feeds rebateEngine.qualifyRebate via estimateClaims.
 */
export function politicsPolicyEffects(week: number, year: number): {
  californiaRebateBonusPct: number; activePolicies: string[];
} {
  const races = politicsSnapshot(week, year);
  const activePolicies = races.filter((r) => r.phase === 'GOVERNING')
    .map((r) => `${r.office}: ${r.incumbent.policy}`);
  const filmJobs = races.some((r) => r.phase === 'GOVERNING' && r.incumbent.id === 'voss');
  return { californiaRebateBonusPct: filmJobs ? 5 : 0, activePolicies };
}

/** Player may run for local office once they have a public profile. */
export function canRunForOffice(fameXp: number): { ok: boolean; reason: string } {
  if (fameXp < 100) return { ok: false, reason: 'Needs 100 fame — voters must know your name first.' };
  return { ok: true, reason: 'Eligible for City Council / State Assembly.' };
}
export function playerPollShare(fameXp: number, weeksCampaigning: number, donated: number): number {
  return Math.min(62, Math.round(8 + Math.min(30, fameXp / 40) + weeksCampaigning * 1.5 + Math.min(10, donated / 2000)));
}
