/**
 * HOLLYWOOD RISING — ONE person generator.
 *
 * Root-cause fix for name/gender/avatar mismatches: identity is generated
 * ONCE, in order — gender first, then a name from that gender's pool, then
 * a portrait from that gender's portrait pool. No caller ever assigns a
 * name, gender or avatar independently again (the old code cycled 12 names
 * and 6 photos on separate counters, so e.g. Sebastian Cole got a female
 * photo, and Pass-refresh always cloned Aria Vance).
 *
 * Portraits are original fictional SVG illustrations in
 * public/assets/relationships/ (female-01..12.svg / male-01..12.svg),
 * licensing-safe and replaceable by filename. The filename itself encodes
 * the portrait gender, so consistency is machine-checkable in tests.
 */
import { Gender, NpcProfile, NpcTrait, Personality } from '../types/game';

export type Rng = () => number;

/** Deterministic seeded RNG (mulberry32) from a string/number seed. */
export function seededRng(seed: string | number): Rng {
  let h = 2166136261;
  const str = String(seed);
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const FEMALE_FIRST_NAMES = [
  'Aria', 'Sienna', 'Maya', 'Camila', 'Gemma', 'Chloe', 'Nora', 'Priya', 'Amara', 'Isabella',
  'Camille', 'Lena', 'Valentina', 'Grace', 'Helena', 'Naomi', 'Vivian', 'Alina', 'Bianca', 'Rosa',
  'Nadia', 'Simone', 'Avery', 'Isabelle', 'Tessa', 'Penelope', 'Serena', 'Olivia', 'Gabriella', 'Katherine',
  'Victoria', 'Amelia', 'Seraphina', 'Sophia', 'Isadora', 'Scarlett', 'Lila', 'Nina', 'Freya', 'Elara',
  'Zoe', 'Ruby', 'Stella', 'Harper', 'Ella', 'Lily', 'Ava', 'Mia', 'Emma', 'Charlotte',
];
export const MALE_FIRST_NAMES = [
  'Julian', 'Leo', 'Sebastian', 'Dante', 'Oliver', 'Xavier', 'Elias', 'Derek', 'Felix', 'Marcus',
  'Jordan', 'Andre', 'Gavin', 'Dominic', 'Omar', 'Tobias', 'Rafael', 'Theodore', 'David', 'Ethan',
  'Owen', 'Nathan', 'Malik', 'Victor', 'Lucas', 'Alexander', 'Jonathan', 'Daniel', 'Robert', 'Damon',
  'Gabriel', 'Caspian', 'Theo', 'Riley', 'Lorenzo', 'Silas', 'Devon', 'Remington', 'Ezra', 'Finn',
  'Oscar', 'Hugo', 'Roman', 'Cyrus', 'Miles', 'Noah', 'Liam', 'Mason', 'James', 'Benjamin',
];
export const LAST_NAMES = [
  'Vance', 'Hayes', 'Brooks', 'Sterling', 'Lin', 'Cole', 'Reyes', 'Rossi', 'Heart', 'Knight',
  'Bennett', 'Reed', 'Blake', 'Moreno', 'Raman', 'Okafor', 'Grant', 'Fontaine', 'Pierce', 'Dubois',
  'Whitfield', 'Petrova', 'Hale', 'Haddad', 'Linden', 'Marsh', 'Frost', 'Ashford', 'Cross', 'Montez',
  'Volkova', 'Mercer', 'Delgado', 'Rahman', 'Gallagher', 'Chen', 'Stone', 'Laurent', 'Nguyen', 'Johnson',
  'Park', 'Meyer', 'Romano', 'Quinn', 'Bennett', 'Foster', 'Sterling', 'Vale', 'Storm', 'Calloway',
];

/** First-name → gender registry (covers generated + legacy seed names). */
export const NAME_GENDER: Record<string, 'Male' | 'Female'> = {};
for (const n of FEMALE_FIRST_NAMES) NAME_GENDER[n] = 'Female';
for (const n of MALE_FIRST_NAMES) if (!NAME_GENDER[n]) NAME_GENDER[n] = 'Male';
// Legacy / seed names not in the pools above
Object.assign(NAME_GENDER, {
  Avery: 'Female', Jordan: 'Male', Riley: 'Male', Taylor: 'Female',
  Anya: 'Female', Margot: 'Female', Callie: 'Female', Athena: 'Female',
  Petra: 'Female', Dahlia: 'Female', Ivy: 'Female', Camille: 'Female',
  Jessica: 'Female', Tyler: 'Male', Sofia: 'Female', Emma: 'Female',
  Isabella: 'Female', Elijah: 'Male', Henry: 'Male', Leo: 'Male',
  Grace: 'Female', Daniel: 'Male', Matthew: 'Male', Caleb: 'Male',
  Maximilian: 'Male', Aurora: 'Female', Lucian: 'Male', Elena: 'Female',
  Jaxon: 'Male', Apollo: 'Male', Francesca: 'Female', Rex: 'Male',
  Cassius: 'Male', Orion: 'Male', Kai: 'Male', Bianca: 'Female',
});

export const FEMALE_PORTRAITS = Array.from({ length: 12 }, (_, i) =>
  `/assets/relationships/female-${String(i + 1).padStart(2, '0')}.svg`);
export const MALE_PORTRAITS = Array.from({ length: 12 }, (_, i) =>
  `/assets/relationships/male-${String(i + 1).padStart(2, '0')}.svg`);

export function portraitGender(url?: string): 'Male' | 'Female' | null {
  if (!url) return null;
  if (/female-\d+\.svg/.test(url)) return 'Female';
  if (/male-\d+\.svg/.test(url)) return 'Male';
  // Legacy Unsplash photos, gender-tagged from the pools they came from.
  const FEMALE_PHOTOS = ['photo-1534528741775', 'photo-1494790108377', 'photo-1544005313', 'photo-1517841905240',
    'photo-1531123897727', 'photo-1573496359142', 'photo-1580489944761', 'photo-1438761681033',
    'photo-1524504388940', 'photo-1508214751196', 'photo-1589156280159', 'photo-1573497019940'];
  const MALE_PHOTOS = ['photo-1507003211169', 'photo-1500648767791', 'photo-1472099645785', 'photo-1519085360753',
    'photo-1560250097', 'photo-1506794778202', 'photo-1519345182560', 'photo-1535713875002',
    'photo-1547425260', 'photo-1521119989659', 'photo-1519699047748', 'photo-1492562080023',
    'photo-1463453091185', 'photo-1544725176', 'photo-1529626455594'];
  if (FEMALE_PHOTOS.some((p) => url.includes(p))) return 'Female';
  if (MALE_PHOTOS.some((p) => url.includes(p))) return 'Male';
  return null;
}

export function nameGender(name?: string): 'Male' | 'Female' | null {
  if (!name) return null;
  return NAME_GENDER[name.trim().split(/\s+/)[0]] || null;
}

/** The invariant: name gender, profile gender and portrait gender all agree. */
export function isIdentityConsistent(p: { name: string; gender: Gender; avatar?: string; avatarUrl?: string }): boolean {
  const ng = nameGender(p.name);
  const pg = portraitGender(p.avatar || p.avatarUrl);
  if (p.gender !== 'Male' && p.gender !== 'Female') return true; // non-binary: no binary pool to mismatch
  if (ng && ng !== p.gender) return false;
  if (pg && pg !== p.gender) return false;
  return true;
}

/** Gender-matched portrait for a named person (agents/managers/award pool). */
export function portraitForName(name: string, seed: string | number = name): string {
  const gender = nameGender(name) || 'Female';
  const pool = gender === 'Female' ? FEMALE_PORTRAITS : MALE_PORTRAITS;
  const rng = seededRng(`portrait:${seed}:${name}`);
  return pool[Math.floor(rng() * pool.length)];
}

export const CAREERS = [
  'Film Director', 'Screenwriter', 'Celebrity Photographer', 'Fashion Designer',
  'Cinematographer', 'Stunt Coordinator', 'Indie Producer', 'Talent Agent',
  'Actor', 'Singer', 'Film Editor', 'Production Designer', 'Publicist',
  'Choreographer', 'Composer', 'Casting Director', 'Journalist', 'Model',
] as const;

export const VALUES_POOL = [
  'Family first', 'Career ambition', 'Privacy', 'Fame', 'Art over money',
  'Loyalty', 'Adventure', 'Stability', 'Faith', 'Independence', 'Generosity', 'Honesty',
] as const;

const PERSONALITIES: Personality[] = ['Confident', 'Funny', 'Calm', 'Charming', 'Mysterious'];
const TRAITS: NpcTrait[] = ['Romantic', 'Ambitious', 'Funny', 'Private', 'Family-Oriented', 'Career-Focused',
  'Introverted', 'Extroverted', 'Confident', 'Jealous', 'Kind', 'Serious', 'Independent'];
const COUNTRIES = ['United States', 'United Kingdom', 'Canada', 'Australia', 'France', 'Spain', 'Italy', 'Brazil', 'South Korea', 'Nigeria'];
const GOALS = ['Long-term partnership', 'Marriage & family', 'See where it goes', 'Career-first, love second', 'A private, grounded life'];
const LIFESTYLES = ['Active, early riser', 'Night owl, premiere circuit', 'Homebody, book club', 'Gym daily, meal prep', 'Jet-set, festival regular', 'Quiet, family Sundays'];

export type DatingPreference = 'Men' | 'Women' | 'Everyone';

export function preferenceAllows(pref: DatingPreference | undefined, gender: Gender): boolean {
  if (!pref || pref === 'Everyone') return true;
  if (pref === 'Men') return gender === 'Male';
  return gender === 'Female';
}

export interface GeneratePersonOptions {
  rng?: Rng;
  /** Player dating preference — pool only contains people who match it. */
  preference?: DatingPreference;
  gender?: 'Male' | 'Female';
  excludeNames?: Iterable<string>;
  occupation?: string;
  idPrefix?: string;
}

let personSeq = 0;

/**
 * Generate ONE person. Gender → name → portrait, in that order, from
 * gender-matched pools. Never returns an excluded name (no Aria clones).
 */
export function generatePerson(opts: GeneratePersonOptions = {}): NpcProfile {
  const rng = opts.rng || Math.random;
  const exclude = new Set([...(opts.excludeNames || [])].map((n) => n.toLowerCase()));
  let gender: 'Male' | 'Female';
  if (opts.gender) gender = opts.gender;
  else if (opts.preference === 'Men') gender = 'Male';
  else if (opts.preference === 'Women') gender = 'Female';
  else gender = rng() < 0.5 ? 'Female' : 'Male';

  const firstPool = gender === 'Female' ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES;
  let name = '';
  for (let attempt = 0; attempt < 200; attempt++) {
    const candidate = `${firstPool[Math.floor(rng() * firstPool.length)]} ${LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)]}`;
    if (!exclude.has(candidate.toLowerCase())) { name = candidate; break; }
    name = candidate;
  }
  // Extremely defensive: if every combo was excluded, suffix-free retry with
  // a different last name rather than ever duplicating an existing person.
  if (exclude.has(name.toLowerCase())) {
    const first = firstPool[Math.floor(rng() * firstPool.length)];
    name = `${first} ${LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)]}-${Math.floor(rng() * 90 + 10)}`;
  }

  const portraitPool = gender === 'Female' ? FEMALE_PORTRAITS : MALE_PORTRAITS;
  const avatar = portraitPool[Math.floor(rng() * portraitPool.length)];
  const occupation = opts.occupation || CAREERS[Math.floor(rng() * CAREERS.length)];
  const careerLevel = Math.floor(15 + rng() * 80);
  const fameXp = Math.floor(Math.pow(rng(), 2) * 6000);
  const fameTier: NpcProfile['fameTier'] = fameXp > 4000 ? 'A-List' : fameXp > 2000 ? 'Star' : fameXp > 800 ? 'Known' : fameXp > 200 ? 'Rising' : 'Unknown';
  const traits: NpcTrait[] = [];
  const traitBag = [...TRAITS];
  const traitCount = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < traitCount; i++) traits.push(traitBag.splice(Math.floor(rng() * traitBag.length), 1)[0]);
  const values: string[] = [];
  const valueBag = [...VALUES_POOL];
  for (let i = 0; i < 3; i++) values.push(valueBag.splice(Math.floor(rng() * valueBag.length), 1)[0]);
  const orientation: DatingPreference = rng() < 0.72 ? 'Everyone' : rng() < 0.5 ? 'Men' : 'Women';
  const age = 21 + Math.floor(rng() * 18);

  return {
    id: `${opts.idPrefix || 'npc'}_${Date.now().toString(36)}_${(++personSeq).toString(36)}_${Math.floor(rng() * 1e9).toString(36)}`,
    name,
    avatar,
    gender,
    age,
    country: COUNTRIES[Math.floor(rng() * COUNTRIES.length)],
    occupation,
    biography: `${occupation} based in Los Angeles. Values ${values[0].toLowerCase()} and ${values[1].toLowerCase()}; ${traits.includes('Private') ? 'keeps a low profile off set' : 'a familiar face on the premiere circuit'}.`,
    personality: PERSONALITIES[Math.floor(rng() * PERSONALITIES.length)],
    personalityTraits: traits,
    lifestyle: LIFESTYLES[Math.floor(rng() * LIFESTYLES.length)],
    relationshipGoals: GOALS[Math.floor(rng() * GOALS.length)],
    relationshipLevel: 0,
    trustLevel: 30,
    stage: 'Stranger',
    weeksInCurrentStage: 0,
    history: [],
    children: [],
    values,
    fameTier,
    fameXp,
    orientation,
    careerLevel,
    weeklyIncome: Math.round((400 + careerLevel * careerLevel * 1.6) / 10) * 10,
    publicStatus: 'private',
    jealousy: traits.includes('Jealous') ? 55 + Math.floor(rng() * 35) : Math.floor(rng() * 40),
  };
}

export function generatePeople(count: number, opts: GeneratePersonOptions = {}): NpcProfile[] {
  const exclude = new Set<string>([...(opts.excludeNames || [])]);
  const out: NpcProfile[] = [];
  for (let i = 0; i < count; i++) {
    const person = generatePerson({ ...opts, excludeNames: exclude });
    exclude.add(person.name);
    out.push(person);
  }
  return out;
}

const STAGE_REPAIR: Record<string, NpcProfile['stage']> = {
  Match: 'Acquaintance',
  Chatting: 'Acquaintance',
  'Boyfriend/Girlfriend': 'Exclusive',
  Parents: 'Married',
};

/**
 * Save migration: repair an existing NPC in place-identity — swap a
 * mismatched/unknown portrait for a gender-matched one, fix corrupted
 * stages, backfill identity fields. Name, relationship progress, children
 * and history are preserved.
 */
export function repairNpcIdentity(npc: NpcProfile): NpcProfile {
  const ng = nameGender(npc.name);
  const gender: Gender = npc.gender === 'Male' || npc.gender === 'Female' ? npc.gender : (ng || 'Female');
  const pg = portraitGender(npc.avatar);
  const avatar = pg === gender ? npc.avatar : portraitForName(npc.name, npc.id);
  const stage = STAGE_REPAIR[npc.stage as string] || npc.stage || 'Stranger';
  const seeded = generatePerson({ rng: seededRng(`repair:${npc.id}:${npc.name}`), gender, excludeNames: [] });
  return {
    ...npc,
    gender,
    avatar,
    stage,
    personalityTraits: npc.personalityTraits?.length ? npc.personalityTraits : seeded.personalityTraits,
    values: npc.values?.length ? npc.values : seeded.values,
    fameTier: npc.fameTier || seeded.fameTier,
    fameXp: npc.fameXp ?? seeded.fameXp,
    orientation: npc.orientation || seeded.orientation,
    careerLevel: npc.careerLevel ?? seeded.careerLevel,
    weeklyIncome: npc.weeklyIncome ?? seeded.weeklyIncome,
    publicStatus: npc.publicStatus || (stage === 'Married' || stage === 'Engaged' ? 'public' : 'private'),
    jealousy: npc.jealousy ?? seeded.jealousy,
    trustLevel: npc.trustLevel ?? 30,
    history: npc.history || [],
    children: npc.children || [],
    weeksInCurrentStage: npc.weeksInCurrentStage || 0,
  };
}

/** Repair a whole roster + dedupe duplicate Strangers (Aria clones). */
export function repairRoster(npcs: NpcProfile[], preference?: DatingPreference): NpcProfile[] {
  const seen = new Set<string>();
  return (npcs || []).map((raw) => {
    let npc = repairNpcIdentity(raw);
    const key = npc.name.toLowerCase();
    if (seen.has(key) && npc.stage === 'Stranger' && !npc.isEx) {
      // Duplicate candidate clone → replace identity with a fresh person,
      // keeping the slot. Non-strangers/exes are never rewritten.
      npc = generatePerson({ preference, excludeNames: seen });
    }
    seen.add(npc.name.toLowerCase());
    return npc;
  });
}
