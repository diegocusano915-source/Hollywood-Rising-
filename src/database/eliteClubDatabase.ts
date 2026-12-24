/**
 * HOLLYWOOD RISING — BLACK CARD SOCIETY DATABASE
 * 140 fictional twisted-name contacts across 10 realms (14 each),
 * gender-matched offline Pexels portraits (NPC-PHOTO-CREDITS.md). Every contact is DM-able
 * with realm-flavored conversation pools and real-outcome deal rolls.
 */

export type EliteRealm =
  | 'Billionaires' | 'Actors' | 'Footballers' | 'Government' | 'Politicians'
  | 'Directors' | 'Musicians' | 'Entrepreneurs' | 'Athletes' | 'Media Moguls';

export interface SocietyContact {
  id: string;
  name: string;
  title: string;
  realm: EliteRealm;
  netWorth: number;
  affiliation: string;
  handle: string;
  isReal: boolean;
  gender: 'M'|'F';
  portrait: string;
  /** Emoji avatar tint */
  tint: string;
}

export const REALM_META: Record<EliteRealm, { icon: string; color: string; unlockFame: number; unlockHint: string }> = {
  Billionaires:  { icon: '💰', color: '#f5b942', unlockFame: 0,    unlockHint: 'open at membership' },
  Actors:        { icon: '🎬', color: '#ff8fa3', unlockFame: 0,    unlockHint: 'open at membership' },
  Footballers:   { icon: '⚽', color: '#5fd6a4', unlockFame: 0,    unlockHint: 'open at membership' },
  Government:    { icon: '🏛️', color: '#7ab3ec', unlockFame: -1,    unlockHint: 'host a Charity Gala' },
  Politicians:   { icon: '🗳️', color: '#cf9df0', unlockFame: 600,  unlockHint: '800 fame' },
  Directors:     { icon: '🎥', color: '#a5b4fc', unlockFame: 800,   unlockHint: '1,000 fame' },
  Musicians:     { icon: '🎤', color: '#f0abfc', unlockFame: 400,  unlockHint: '500 fame' },
  Entrepreneurs: { icon: '🚀', color: '#5eead4', unlockFame: 300,  unlockHint: '400 fame' },
  Athletes:      { icon: '🏆', color: '#fca5a5', unlockFame: 500,  unlockHint: '600 fame' },
  'Media Moguls':{ icon: '📡', color: '#fdba74', unlockFame: 1000, unlockHint: '1,200 fame' },
};

// name, title, netWorth, affiliation, handle, isReal
type Row = [string, string, number, string, string, boolean, 'M'|'F'];

const B: Row[] = [
  ['Elan Musket', 'Tech Mogul · Xeno Motors', 244000000000, 'Xeno Aero Technologies', '@elanmusket', false, 'M'],
  ['Jeff Brazos', 'Founder · Rainforest & Blue Orbit', 197000000000, 'Blue Orbit', '@jeffbrazos', false, 'M'],
  ['Bernard Arnoult', 'Chairman · LuxeVM', 183000000000, 'LuxeVM Group', '@barnoult', false, 'M'],
  ['Mark Zuckerfield', 'CEO · Metra', 166000000000, 'Metra Platforms', '@zuckerfield', false, 'M'],
  ['Lawrence Ellis', 'Database Pioneer', 13500000000, 'Ellis Systems', '@lawellis', false, 'M'],
  ['Warren Buffey', 'CEO · Berkshire Hathawayne', 128000000000, 'Hathawayne Group', '@warrenbuffey', false, 'M'],
  ['Dax Holloway', 'Sports Franchise King', 11800000000, 'Holloway Sports Group', '@daxholloway', false, 'M'],
  ['Marisol Vega', 'Cloud Computing Empress', 9500000000, 'VegaCloud', '@marisolvega', false, 'F'],
  ['Jeff Bennington', 'Silent Partner · Media Funds', 84000000000, 'Bennington Ventures', '@jbenn', false, 'M'],
  ['Roman Kirkov', 'Shipping Magnate', 61000000000, 'Kirkov Maritime', '@rkirkov', false, 'M'],
  ['Opal Winfree', 'Media Billionaire', 29000000000, 'Harpoe Inc', '@opalwinfree', false, 'F'],
  ['Silas Sterling', 'Old Money Banker', 14000000000, 'Sterling & Co', '@silass', false, 'M'],
  ['Amara Okafor', 'Fintech Founder', 8600000000, 'Okafor Capital', '@amaraok', false, 'F'],
  ['Viktor Rasmussen', 'Energy Baron', 9200000000, 'NordEnergi', '@vrasm', false, 'M'],
];
const A: Row[] = [
  ['Leonardo DiCapri', 'Oscar Winner · Environmentalist', 300000000, 'Appian Lane', '@leodicapri', false, 'M'],
  ['Merida Vale', 'Theatre Royalty', 160000000, 'Vale & Sons', '@meridavale', false, 'F'],
  ['Denzel Washburn', 'Two-Time Oscar Winner', 280000000, 'Escape Artistes', '@dwashburn', false, 'M'],
  ['Tom Cruze', 'Last Movie Star', 620000000, 'Cruze/Wagner', '@tomcruze', false, 'M'],
  ['Scarlett Johanson', 'Highest-Grossing Actress', 165000000, 'These Pictures', '@scarlettj', false, 'F'],
  ['Margot Robie', 'Producer & Star', 60000000, 'LuckyCharm', '@margotrobie', false, 'F'],
  ['Zendara', 'Emmy Winner · Style Icon', 22000000, 'Sansiba Films', '@zendara', false, 'F'],
  ['Keanu Reaves', 'Beloved Action Legend', 380000000, 'Company Films', '@keanureaves', false, 'M'],
  ['Brad Pitman', 'Producer & Star', 400000000, 'Plan Bee', '@bradpitman', false, 'M'],
  ['Dwayne Johnstone', 'Franchise King', 800000000, 'Seven Boulders', '@dwaynej', false, 'M'],
  ['Junie Hayes', 'Oscar Darling', 160000000, 'Hayes Pictures', '@juniehayes', false, 'F'],
  ['Rex Dalton', 'Comeback King', 300000000, 'Dalton House', '@rexdalton', false, 'M'],
  ['Margot Zane', 'Rising Producer-Star', 45000000, 'Zane Pictures', '@mzane', false, 'F'],
  ['Elena Vasquez', 'Indie Darling Turned Mogul', 32000000, 'Vasquez Media', '@elenav', false, 'F'],
];
const F: Row[] = [
  ['Cristiano Ronaldi', 'Global Icon · Al Nassara', 600000000, 'CR7 Brand', '@cristianor', false, 'M'],
  ['Lionel Messia', 'World Champion · Inter Miami Beach', 650000000, 'Messia Management', '@lionelm', false, 'M'],
  ['Neymaro Jr', 'Samba Superstar', 250000000, 'NR Sports', '@neymaro', false, 'M'],
  ['Kylian Mbappo', 'The Heir · Real Madrida', 180000000, 'KM Agency', '@kylianm', false, 'M'],
  ['Erling Halland', 'Goal Machine · City', 150000000, 'Halland Group', '@erlingh', false, 'M'],
  ['Mohamed Salaam', 'Egyptian King · Liverpoole', 90000000, 'Salaam Ventures', '@mohameds', false, 'M'],
  ['Enzo Marino', 'Midfield Maestro', 80000000, 'Marino Sports', '@enzomarino', false, 'M'],
  ['Vinicius Junior', 'Real Madrida Winger', 70000000, 'Vini Brand', '@vinijunior', false, 'M'],
  ['Theo Ashford', 'England Wonderkid', 40000000, 'Ashford Sports', '@theoashford', false, 'M'],
  ['Karim Benzemae', 'Ballon Winner', 75000000, 'KB9 Brand', '@benzemae', false, 'M'],
  ['Kang Min-jun', 'Korean Icon', 50000000, 'KMJ Corp', '@kangminjun', false, 'M'],
  ['Zlatan Ibrahimov', 'Lion Among Men', 120000000, 'A-Z Ventures', '@iamzlatanov', false, 'M'],
  ['Marco Reyes', 'Midfield Maestro', 35000000, 'Reyes Sports', '@mreyes', false, 'M'],
  ['Dusan Kalinic', 'Balkan Wall · Defender', 22000000, 'Kalinic Football', '@dkalinic', false, 'M'],
];
const G: Row[] = [
  ['Karen Basse', 'Mayor of Los Angeles', 5000000, 'City of LA', '@MayorBasse', false, 'F'],
  ['Grant Melvin', 'Governor of California', 20000000, 'State of California', '@GovMelvin', false, 'M'],
  ['Fiona Halloway', 'LA Film Permit Chief', 1000000, 'FilmLA Commission', '@fhalloway', false, 'F'],
  ['Marcus Chen', 'State Tax Board Director', 800000, 'CA Tax Authority', '@mchen_tax', false, 'M'],
  ['Antonio Reyes', 'City Council · District 4', 500000, 'LA City Council', '@areyes_la', false, 'M'],
  ['Diane Okafor', 'US Trade Envoy', 2000000, 'US Dept of Commerce', '@dokafor', false, 'F'],
  ['Robert Hale', 'Federal Arts Endowment Head', 900000, 'NEA', '@rhale_arts', false, 'M'],
  ['Sofia Mendes', 'Passport & Visa Bureau Chief', 400000, 'State Dept Liaison', '@smendes', false, 'F'],
  ['Elias Thorn', 'SEC Regional Director', 1500000, 'Securities & Exchange', '@ethorn_sec', false, 'M'],
  ['Grace Kim', 'Publicist of the Senate', 300000, 'Senate Media Office', '@gkim_senate', false, 'F'],
  ['Hugo Barrera', 'Customs Commissioner', 1100000, 'CBP', '@hbarrera', false, 'M'],
  ['Naomi Fischer', 'Ambassador · EU Delegation', 2500000, 'EU Commission', '@nfischer', false, 'F'],
  ['Tobias Grey', 'Federal Communications Liaison', 700000, 'FCC', '@tgrey_fcc', false, 'M'],
  ['Priya Nandan', 'H-1B Visa czar', 600000, 'USCIS', '@pnandan', false, 'F'],
];
const P: Row[] = [
  ['Valerie Joyner', 'Vice President', 8000000, 'US Government', '@vpjoyner', false, 'F'],
  ['Colton Marsh', 'Transportation Secretary', 5000000, 'US DOT', '@secmarsh', false, 'M'],
  ['Alexandra Ortiz', 'Congresswoman · NY-14', 200000, 'US House', '@repotriz', false, 'F'],
  ['Whitfield Lang', 'Senator · Utah', 250000000, 'US Senate', '@senlang', false, 'M'],
  ['Raphael Cruze', 'Senator · Texas', 4000000, 'US Senate', '@raphcruze', false, 'M'],
  ['Gretchen Whitmore', 'Governor · Michigan', 300000, 'State of Michigan', '@gwhitmore', false, 'F'],
  ['Lori Vela', 'State Senator · Film Caucus', 500000, 'CA Senate', '@lvela', false, 'F'],
  ['Damian Shore', 'Congressman · Entertainment Cmte', 2000000, 'US House', '@dshore', false, 'M'],
  ['Isabella Conte', 'EU Parliament · Culture', 1200000, 'EU Parliament', '@iconte', false, 'F'],
  ['Warren Pike', 'Governor · Nevada', 5000000, 'State of Nevada', '@wpike', false, 'M'],
  ['Talia Brenner', 'Deputy Mayor · Arts', 400000, 'City of LA', '@tbrenner', false, 'F'],
  ['Omar Haddad', 'Foreign Minister · Jordan', 3000000, 'Hashemite Court', '@ohaddad', false, 'M'],
  ['Claire Dubois', 'French Culture Minister', 1000000, 'Ministère de la Culture', '@cdubois', false, 'F'],
  ['Victor Nkemi', 'UN Culture Ambassador', 800000, 'UNESCO', '@vnkemi', false, 'M'],
];
const D: Row[] = [
  ['Christopher Noland', 'Auteur · Oppenheimer', 250000000, 'Syncopye Films', '@cnoland', false, 'M'],
  ['Steven Spielburg', 'The Father of Blockbusters', 400000000, 'Amblinn', '@sspielburg', false, 'M'],
  ['Denis Villeneuf', 'Sci-Fi Visionary', 60000000, 'Divide & Conquer', '@dvilleneuf', false, 'M'],
  ['Greta Gerwin', 'Barbie Sensation', 12000000, 'Heyday Films', '@ggerwin', false, 'F'],
  ['Sal Moretti', 'Little Italy Legend', 200000000, 'Moretti Films', '@salmoretti', false, 'M'],
  ['Quincy Sharp', 'Video-Store Auteur', 120000000, 'Sharp House', '@quincysharp', false, 'M'],
  ['Jordan Peel', 'Horror Auteur', 50000000, 'Monkeypawl', '@jordanpeel', false, 'M'],
  ['Ava DuVernai', 'Storyteller · Array', 6000000, 'ARRAY', '@avaduvernai', false, 'F'],
  ['Ryan Cooglar', 'Franchise Visionary', 25000000, 'Proximity Media', '@ryancooglar', false, 'M'],
  ['Bong Joon-ha', 'Parasite Master', 45000000, 'Barunson', '@bongjoonha', false, 'M'],
  ['Alfonso Miranda', 'Oscar Alchemist', 40000000, 'Miranda Filmoj', '@amiranda', false, 'M'],
  ['Spike Lea', 'Brooklyn Finest', 50000000, '40 Acres', '@spikelea', false, 'M'],
  ['Katrina Lorne', 'Indie-to-Studio Sensation', 8000000, 'Lorne House', '@klorne', false, 'F'],
  ['Sebastian Ashe', 'Festival Darling', 4000000, 'Ashe & Co', '@sashedirects', false, 'M'],
];
const M: Row[] = [
  ['Taylor Swifte', 'The Eras Icon', 1100000000, '13 Management', '@taylorswifte', false, 'F'],
  ['Beyonca', 'Renaissance Queen', 800000000, 'Parkwoode', '@beyonca', false, 'F'],
  ['Rihanna Vale', 'Fenty Billionaire', 1400000000, 'Fentye Beauty', '@rihannavale', false, 'F'],
  ['Aubrey Finley', 'Chart Dominator', 250000000, 'Finley Sound', '@aubreyfinley', false, 'M'],
  ['Bad Bunnie', 'Global Reggaetón King', 88000000, 'Rimas', '@badbunnie', false, 'M'],
  ['The Weekenda', 'After Hours Mogul', 300000000, 'XO', '@theweekenda', false, 'M'],
  ['Adela', 'Voice of a Generation', 220000000, 'Melted Stone', '@adela', false, 'F'],
  ['Finola Blake', 'Whisper-Pop Star', 50000000, 'Darkwave', '@finolablake', false, 'F'],
  ['Kendrick Lamarr', 'Pulitzer Winner', 75000000, 'pgLang', '@kendricklamarr', false, 'M'],
  ['Ned Shearon', 'Stadium Everyman', 200000000, 'Gingerbrand', '@nedshearon', false, 'M'],
  ['Dua Lippa', 'Pop Futurist', 35000000, 'Radical 22', '@dualippa', false, 'F'],
  ['Bruno Marz', 'Showman Supreme', 175000000, 'Cherry Saigon', '@brunomarz', false, 'M'],
  ['Lady Gagga', 'Chameleon Star', 320000000, 'Haus Labs', '@ladygagga', false, 'F'],
  ['Selena Voss', 'Viral Pop Phenom', 18000000, 'Voss Records', '@selenav', false, 'F'],
];
const E: Row[] = [
  ['Richard Bransone', 'Virginn Group Founder', 3000000000, 'Virginn Group', '@richardbransone', false, 'M'],
  ['Arianna Huffing', 'Thrivee Global', 100000000, 'Thrivee', '@ariannahuffing', false, 'F'],
  ['Raymond Hoff', 'Network Pioneer', 2600000000, 'Greyfield', '@rayhoff', false, 'M'],
  ['Pierce Thorne', 'Contrarian VC', 9700000000, 'Thorne Capital', '@piercethorne', false, 'M'],
  ['Matt Ridley', 'Fintech Founder', 4900000000, 'Ridgerail', '@mattridley', false, 'M'],
  ['Brian Cheski', 'Airbnbb CEO', 8200000000, 'Airbnbb', '@briancheski', false, 'M'],
  ['Sara Blakeli', 'Spanxx Founder', 1200000000, 'Spanxx', '@sarablakeli', false, 'F'],
  ['Whitney Wolf', 'Bumblee CEO', 1500000000, 'Bumblee', '@whitneywolf', false, 'F'],
  ['Evan Spiegal', 'Snapp CEO', 2700000000, 'Snapp Inc', '@evanspiegal', false, 'M'],
  ['Katrina Laker', 'Stitchh Fix', 900000000, 'Stitchh Fix', '@katrinalaker', false, 'F'],
  ['Nadia Farouk', 'Beauty-Tech Founder', 400000000, 'Farouk Labs', '@nadiaf', false, 'F'],
  ['Dario Tomaselli', 'AI Studio Founder', 600000000, 'Tomaselli AI', '@dariot', false, 'M'],
  ['Yuki Tanaka', 'Robotics Pioneer', 900000000, 'Tanaka Robotics', '@yukit', false, 'F'],
  ['Elliot Shaw', 'Green Energy Visionary', 300000000, 'Shaw Grid', '@eshaw', false, 'M'],
];
const T: Row[] = [
  ['LeBron Jamison', 'The King · Lakers', 1000000000, 'Springhill', '@kingjamison', false, 'M'],
  ['Steph Carr', 'Sharpshooter · Bay City', 160000000, 'SC12 Inc', '@stephcarr', false, 'M'],
  ['Serena Williamson', 'GOAT · 23 Slams', 290000000, 'Serena Ventures', '@serenaw', false, 'F'],
  ['Roger Federar', 'Maestro · 20 Slams', 550000000, 'RF Brands', '@rogerfederar', false, 'M'],
  ['Lewis Hamiltone', 'F1 Legend', 300000000, '44 Ventures', '@lewish', false, 'M'],
  ['Troy Brandt', '7 Rings', 300000000, 'TB199 Productions', '@troybrandt', false, 'M'],
  ['Novak Djokovich', '24 Slams', 240000000, 'ND Tennis', '@novakd', false, 'M'],
  ['Sasha Beal', 'Gymnastics Prodigy', 16000000, 'Beal Brand', '@sashabeal', false, 'F'],
  ['Usain Bolte', 'Fastest Ever', 90000000, 'Bolte Ventures', '@usainbolte', false, 'M'],
  ['Tiger Woodson', '15 Majors', 1100000000, 'TGR Ventures', '@tigerwoodson', false, 'M'],
  ['Rafael Nadall', 'King of Clay', 220000000, 'Nadall Academy', '@rafaelnadall', false, 'M'],
  ['Giannis Anteto', 'Greek Freak', 110000000, 'GA Ventures', '@giannisanteto', false, 'M'],
  ['Shohei Ohtano', 'Two-Way Phenom', 70000000, 'Ohtano Corp', '@shoheiohtano', false, 'M'],
  ['Maya Torres', 'Olympic Sprint Queen', 8000000, 'Torres Track', '@mayatorres', false, 'F'],
];
const MM: Row[] = [
  ['Ted Sarando', 'StreamFlix Co-CEO', 50000000, 'StreamFlix', '@tedsarando', false, 'M'],
  ['Bob Igar', 'Disnee CEO', 350000000, 'Disnee', '@bobigar', false, 'M'],
  ['Reginald Marsh', 'Press Baron', 21000000000, 'Marsh Global Media', '@reginaldmarsh', false, 'M'],
  ['Dan Zane', 'Studio Consolidator', 150000000, 'Zane Media Group', '@danzane', false, 'M'],
  ['Shari Redston', 'Paramounta Chair', 1500000000, 'Paramounta Global', '@shariredston', false, 'F'],
  ['Ari Emanuelle', 'Endeavorr CEO', 500000000, 'WME Endeavorr', '@ariemanuelle', false, 'M'],
  ['Donna Langlee', 'Universale Chair', 80000000, 'Universale Pictures', '@donnalanglee', false, 'F'],
  ['Kevin Ferris', 'Superhero Architect', 250000000, 'Ferris Studios', '@kevinferris', false, 'M'],
  ['Tim Cooke', 'Appla CEO', 2000000000, 'Appla', '@timcooke', false, 'M'],
  ['Sandeep Gokhale', 'Streaming Czar', 30000000, 'StreamNext', '@sgokhale', false, 'M'],
  ['Vivian Cho', 'Talent Agency Queen', 45000000, 'Cho & Partners', '@viviancho', false, 'F'],
  ['Marcus Dilane', 'Studio Chief · Legendary-type', 60000000, 'Dilane Pictures', '@mdilane', false, 'M'],
  ['Renata Cruz', 'Global Exhibition Queen', 25000000, 'CineCruz Theaters', '@renatacruz', false, 'F'],
  ['Harvey Slane', 'Awards Season Fixer', 10000000, 'Slane Strategy', '@hslane', false, 'M'],
];

function build(rows: Row[], realm: EliteRealm): SocietyContact[] {
  return rows.map(([name, title, netWorth, affiliation, handle, isReal, gender], i) => ({
    id: `soc_${realm.toLowerCase().replace(/[^a-z]/g, '')}_${i}`,
    name, title, realm, netWorth, affiliation, handle, isReal, gender,
    portrait: `/assets/relationships/${gender === 'F' ? 'female' : 'male'}-${String((i % 12) + 1).padStart(2, '0')}.svg`,
    tint: REALM_META[realm].color,
  }));
}

export const SOCIETY_CONTACTS: SocietyContact[] = [
  ...build(B, 'Billionaires'),
  ...build(A, 'Actors'),
  ...build(F, 'Footballers'),
  ...build(G, 'Government'),
  ...build(P, 'Politicians'),
  ...build(D, 'Directors'),
  ...build(M, 'Musicians'),
  ...build(E, 'Entrepreneurs'),
  ...build(T, 'Athletes'),
  ...build(MM, 'Media Moguls'),
];

export const SOCIETY_STATS = {
  total: SOCIETY_CONTACTS.length,
  realNames: SOCIETY_CONTACTS.filter((c) => c.isReal).length,
  realms: Object.keys(REALM_META).length,
};

// ============================================================
// DM POOLS — openers + responses per realm (endless variety with
// archetype-flavored player replies handled by the engine)
// ============================================================
export const REALM_OPENERS: Record<EliteRealm, string[]> = {
  Billionaires: [
    'Saw your numbers. I back winners early — that\'s the whole game.',
    'My people say you\'re the one to watch. My people are rarely wrong.',
    'I\'m assembling something private. Friends-only. Interested?',
    'Your last project moved markets. Let\'s talk about moving money.',
    'I don\'t DM often. Consider this an honor and an opening bid.',
  ],
  Actors: [
    'Loved your work. Let\'s find something to do together.',
    'The industry\'s small and you\'re getting big. Coffee?',
    'Saw your film twice. The second time just to study you.',
    'My production company has a slot with your name on it.',
    'Between us — the trade papers have no idea what you\'re about to do.',
  ],
  Footballers: [
    'Irmão! Saw your movie on the plane. Even I cried. Don\'t tell anyone.',
    'Hollywood needs more of us. Let\'s break in together.',
    'My manager says you\'re the real deal. My manager is expensive and correct.',
    'Come to the match Saturday. Box seats. Bring nobody boring.',
    'We should do a documentary about my last season. You produce.',
  ],
  Government: [
    'The city appreciates what you\'ve done for local production.',
    'Your permit file crossed my desk. It\'s... colorful.',
    'The film tax credit review is coming. Friends of the arts do well.',
    'I run the office you\'ll eventually need. Best we meet now.',
    'The Governor asks about you. That\'s rare. And useful.',
  ],
  Politicians: [
    'Your visibility could move public opinion. Mine moves budgets.',
    'A fundraiser needs a famous face. Yours photographs well.',
    'I\'m drafting an entertainment jobs bill. I want your voice in it.',
    'Hollywood and Washington pretend to hate each other. We both know better.',
    'Election season. I collect endorsements like you collect roles.',
  ],
  Directors: [
    'I have a script on my desk I can\'t stop thinking about you for.',
    'Your last performance had three moments I\'m still deconstructing.',
    'I don\'t audition people I DM. Read that again.',
    'There\'s a role in my next film that scares me. You should take it.',
    'Send me your favorite scene you\'ve ever done. I\'ll tell you mine.',
  ],
  Musicians: [
    'Your movie used my song perfectly. That never happens.',
    'I\'m scoring a film and thinking of you for the lead. Universe aligning?',
    'Front row at my show is empty without you in it.',
    'The crossover potential here is stupid. Let\'s be stupid.',
    'I write about people who burn bright. You\'re a whole album.',
  ],
  Entrepreneurs: [
    'Talent is a product. Let\'s scale yours.',
    'I build companies. You build characters. Same muscles, different gyms.',
    'My fund moves early on culture. You\'re culture.',
    'Ever thought about owning the thing instead of working for it?',
    'I have an idea that needs a famous co-founder. It\'s you.',
  ],
  Athletes: [
    'Same discipline, different arena. Respect.',
    'Endorsement overlap — we should coordinate instead of compete.',
    'My foundation gala needs a co-host people actually like.',
    'Champions recognize champions. That\'s just physics.',
    'Retirement comes for us all. I\'m building my next chapter. You?',
  ],
  'Media Moguls': [
    'I greenlight things. You are, professionally speaking, a thing I would greenlight.',
    'My platform needs faces. Your face prints money.',
    'The trades will write whatever I tell them to. Just saying.',
    'Awards season is a chess board. I own half the pieces.',
    'I can make you a household name in markets you can\'t spell.',
  ],
};

export const REALM_RESPONSES: Record<EliteRealm, string[]> = {
  Billionaires: [
    'Good answer. Money likes clarity.',
    'Interesting. You negotiate like someone who\'s been broke — that\'s a compliment.',
    'I\'ve heard better pitches from worse people. You\'ll do.',
    'Careful. I like boldness, not recklessness.',
    'Now THAT\'S how you talk to capital.',
  ],
  Actors: [
    'God, yes. Nobody talks craft anymore.',
    'Ha! You\'d be fun on a press tour.',
    'See, THIS is why I reached out.',
    'Keep that energy and we\'ll win something together.',
    'Okay, okay. My agent will call your agent. Obviously.',
  ],
  Footballers: [
    'HA! You get it. Most of Hollywood doesn\'t.',
    'Respect. This business has no idea what discipline looks like.',
    'You talk like a locker room guy. I mean that as the highest praise.',
    'Okay okay, we do the thing. The crossover thing. My people will shout.',
    'Irmão, you\'re alright. Better than alright.',
  ],
  Government: [
    'That\'s a refreshingly direct answer for this town.',
    'Noted. And appreciated. The city keeps score.',
    'I\'ll pretend I didn\'t hear that. But I\'ll also remember it.',
    'The file just got a little friendlier.',
    'That\'s the kind of civic spirit that gets things expedited.',
  ],
  Politicians: [
    'Spoken like someone who understands optics.',
    'You\'d survive a debate. High praise.',
    'Careful — that quote is usable both ways.',
    'Now we\'re talking strategy. I love strategy.',
    'You should run for something someday. Or fund someone who does.',
  ],
  Directors: [
    'That\'s a take. A real one. Where have you been?',
    'Interesting choice. I\'d have gone darker, but I always do.',
    'That\'s the instinct you can\'t teach.',
    'Hm. Say that again but slower. I\'m writing it down.',
    'You just auditioned without auditioning. Well done.',
  ],
  Musicians: [
    'Okay that\'s a lyric. I\'m stealing that.',
    'You get rhythm. Most actors talk in monotone.',
    'That deserves to be on the album.',
    'Vibes. Immaculate vibes.',
    'See, this is why the crossover works.',
  ],
  Entrepreneurs: [
    'Now that\'s a founder answer.',
    'You think in unit economics. I respect that.',
    'That\'s a term sheet answer if I\'ve ever heard one.',
    'Bold. Wrong, maybe. But bold. That\'s fundable.',
    'Okay, I\'m putting real money behind this conversation.',
  ],
  Athletes: [
    'Champion answer. Literally.',
    'That\'s locker room talk and I\'m here for it.',
    'You train like we train. I can tell.',
    'Okay, we\'re doing the gala together. Non-negotiable.',
    'Respect earned. That doesn\'t happen fast with me.',
  ],
  'Media Moguls': [
    'Now THAT\'s a headline. I\'ll make sure it runs.',
    'You understand the game. Most talent doesn\'t.',
    'Quotable. Very quotable. My press people will feast.',
    'I can work with this. I can work with YOU.',
    'Fine. You\'ve got the cover. Don\'t make me regret it.',
  ],
};
