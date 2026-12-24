/**
 * HOLLYWOOD RISING - PERSONAL STUDIO ENGINE V2
 * Full studio pipeline: Overview -> Content (Development/Production/Distribution/Release)
 * -> Launch Content (scripts + renewals) -> Financials -> Equipment.
 * All numbers real, derived from player choices. Persisted in localStorage.
 */

import {
  PersonalStudioState,
  StudioScript,
  StudioProject,
  StudioBudgetAlloc,
  StudioCastOffer,
  StudioLocation,
  StudioFinancialEntry,
  StudioRival,
  StudioStaffMember,
  StudioDecision,
} from '../types/game';
import { Player } from '../types/game';
import { estimateClaims, fileClaims, processRebateWeek, takeBridgeLoan, complianceCost, pendingRebateTotal } from './rebateEngine';
export { REBATE_JURISDICTIONS, jurisdictionForLocation, qualifyRebate, bridgeQuote, pendingRebateTotal, CARD_CASHBACK_PCT, planRebate, auditRisk, effectiveJurisdiction } from './rebateEngine';

const KEY = 'HR_PERSONAL_STUDIO_V2';

// Late-game gate, recalibrated for the fame rebalance (1,000 fame
// takes ~2 years of normal play): 1,200 fame lands around year 2-3,
// alongside 20 principal roles, 15 released movies and $50M cash.
// Still a mogul milestone — never an early unlock.
export const STUDIO_UNLOCK = {
  principalRoles: 20,
  fameXp: 1200,
  moviesReleased: 15,
  cash: 50000000,
};

export const STUDIO_DESCRIPTION_MIN_WORDS = 50;
export const STUDIO_DESCRIPTION_MAX_WORDS = 70;
export function countStudioDescriptionWords(text: string): number {
  const t = (text || '').trim();
  return t ? t.split(/\s+/).length : 0;
}
export function validateStudioDescription(text: string): { valid: boolean; words: number; message: string } {
  const words = countStudioDescriptionWords(text);
  if (words < STUDIO_DESCRIPTION_MIN_WORDS) return { valid: false, words, message: `Studio description needs ${STUDIO_DESCRIPTION_MIN_WORDS}-${STUDIO_DESCRIPTION_MAX_WORDS} words (${words} so far).` };
  if (words > STUDIO_DESCRIPTION_MAX_WORDS) return { valid: false, words, message: `Studio description is too long — ${STUDIO_DESCRIPTION_MIN_WORDS}-${STUDIO_DESCRIPTION_MAX_WORDS} words max (${words} now).` };
  return { valid: true, words, message: 'Studio description ready.' };
}

export const MIN_BUDGET = 2000000;
export const MAX_BUDGET = 10000000000;
// Peter's casting scale: ratings 15-100, asking fees $5M-$120M.
export const MIN_CAST_RATING = 15;
export const MAX_CAST_RATING = 100;
export const MIN_CAST_FEE = 5000000;
export const MAX_CAST_FEE = 120000000;
export const MAX_EQUIPMENT_LEVEL = 20;
export const MAX_BOOST = 40;
export const MIN_BOOST = 4;
export const DIST_MIN_WEEKS = 5;
export const DIST_MAX_WEEKS = 20;
export const REL_MIN_WEEKS = 10;
export const REL_MAX_WEEKS = 40;

// 8 equipment departments (original names)
export const EQUIPMENT_DEFS = [
  { id: 'eq_1', name: 'The Silver Screen Wing', stat: 'exhibition' },
  { id: 'eq_2', name: 'The Lens Vault', stat: 'cinematography' },
  { id: 'eq_3', name: 'The Wardrobe Atelier', stat: 'productionValue' },
  { id: 'eq_4', name: 'The Lumière Hall', stat: 'visualPolish' },
  { id: 'eq_5', name: 'The Resonance Chamber', stat: 'sound' },
  { id: 'eq_6', name: 'The Cutting Gallery', stat: 'postProduction' },
  { id: 'eq_7', name: 'The Backlot Pavilions', stat: 'efficiency' },
  { id: 'eq_8', name: 'The Atlas Fleet', stat: 'distributionReach' },
];

export const SCRIPT_POOL: StudioScript[] = [
  { id: 'sc_1', title: 'Midnight in the Badlands', type: 'Movie', genre: 'Western', qualityRating: 72, estimatedBudget: 80000000, potentialAudience: '20M', askingPrice: 1500000, owned: false },
  { id: 'sc_2', title: 'The Last Signal', type: 'Movie', genre: 'Sci-Fi Thriller', qualityRating: 81, estimatedBudget: 140000000, potentialAudience: '45M', askingPrice: 3500000, owned: false },
  { id: 'sc_3', title: 'Paper Crowns', type: 'Movie', genre: 'Drama', qualityRating: 88, estimatedBudget: 60000000, potentialAudience: '30M', askingPrice: 5000000, owned: false },
  { id: 'sc_4', title: 'Velocity Protocol', type: 'Movie', genre: 'Action', qualityRating: 69, estimatedBudget: 120000000, potentialAudience: '50M', askingPrice: 2200000, owned: false },
  { id: 'sc_5', title: 'The Quiet Storm', type: 'Movie', genre: 'Romance', qualityRating: 76, estimatedBudget: 45000000, potentialAudience: '25M', askingPrice: 1800000, owned: false },
  { id: 'sc_6', title: 'Neon Horizon', type: 'Movie', genre: 'Cyberpunk', qualityRating: 85, estimatedBudget: 150000000, potentialAudience: '60M', askingPrice: 4200000, owned: false },
  { id: 'sc_7', title: 'The Lighthouse Keeper', type: 'Movie', genre: 'Mystery', qualityRating: 74, estimatedBudget: 35000000, potentialAudience: '15M', askingPrice: 1200000, owned: false },
  { id: 'sc_8', title: 'Ember & Ash', type: 'Movie', genre: 'Fantasy', qualityRating: 79, estimatedBudget: 130000000, potentialAudience: '55M', askingPrice: 3000000, owned: false },
  { id: 'sc_9', title: 'The Understudy', type: 'Movie', genre: 'Comedy', qualityRating: 65, estimatedBudget: 40000000, potentialAudience: '22M', askingPrice: 900000, owned: false },
  { id: 'sc_10', title: 'Steel Rivers', type: 'Movie', genre: 'Crime Drama', qualityRating: 82, estimatedBudget: 90000000, potentialAudience: '35M', askingPrice: 3800000, owned: false },
  { id: 'sc_11', title: 'Hollow Empire', type: 'Series', genre: 'Political Thriller', qualityRating: 87, estimatedBudget: 180000000, potentialAudience: '70M', askingPrice: 6000000, owned: false },
  { id: 'sc_12', title: 'Starfall Academy', type: 'Series', genre: 'Teen Fantasy', qualityRating: 78, estimatedBudget: 120000000, potentialAudience: '65M', askingPrice: 3200000, owned: false },
  { id: 'sc_13', title: 'The Divide', type: 'Series', genre: 'Drama', qualityRating: 84, estimatedBudget: 150000000, potentialAudience: '50M', askingPrice: 4500000, owned: false },
  { id: 'sc_14', title: 'Ghost Protocol 2.0', type: 'Series', genre: 'Action', qualityRating: 71, estimatedBudget: 160000000, potentialAudience: '60M', askingPrice: 2500000, owned: false },
  { id: 'sc_15', title: 'The Orchard', type: 'Series', genre: 'Family Drama', qualityRating: 75, estimatedBudget: 90000000, potentialAudience: '40M', askingPrice: 2100000, owned: false },
];

// Actor pool: 52 NPC actors, ratings 15-100, asking fees $5M-$120M
export interface StudioActor {
  id: string;
  name: string;
  gender: 'M' | 'F';
  rating: number;
  baseFee: number;
  imageUrl: string;
}

// Offline Pexels portraits (see NPC-PHOTO-CREDITS.md), gender-matched
// pools bundled in public/assets/relationships/ — no hotlinks, so
// casting works fully offline and portraits always match the NPC.
const ACTOR_IMG_F = Array.from({ length: 12 }, (_, i) => `/assets/relationships/female-${String(i + 1).padStart(2, '0')}.svg`);
const ACTOR_IMG_M = Array.from({ length: 12 }, (_, i) => `/assets/relationships/male-${String(i + 1).padStart(2, '0')}.svg`);
export function castFeeForRating(rating: number): number {
  const t = Math.max(0, Math.min(1, (rating - MIN_CAST_RATING) / (MAX_CAST_RATING - MIN_CAST_RATING)));
  // Exponential star curve: $5M floor -> $120M ceiling.
  return Math.round((MIN_CAST_FEE * Math.pow(MAX_CAST_FEE / MIN_CAST_FEE, t)) / 100000) * 100000;
}

export const ACTOR_POOL: StudioActor[] = (() => {
  const names: [string, 'M' | 'F'][] = [
    ['Marcus Hayes', 'M'], ['Seraphina Sterling', 'F'], ['Damon Kincaid', 'M'], ['Chloe Laurent', 'F'],
    ['Alexander Vance', 'M'], ['Sophia Sterling', 'F'], ['Gabriel Stone', 'M'], ['Victoria Reign', 'F'],
    ['Julian Cross', 'M'], ['Isadora Vega', 'F'], ['Caspian Cole', 'M'], ['Nadia Frost', 'F'],
    ['Theo Blackwood', 'M'], ['Riley Quinn', 'F'], ['Anya Petrova', 'F'], ['Lorenzo Diaz', 'M'],
    ['Margot Vance', 'F'], ['Silas Monroe', 'M'], ['Callie Winters', 'F'], ['Devon Pierce', 'M'],
    ['Athena Cole', 'F'], ['Remington Fox', 'M'], ['Scarlett Rain', 'F'], ['Ezra Knight', 'M'],
    ['Dahlia Monroe', 'F'], ['Finn Callahan', 'M'], ['Ivy Laurent', 'F'], ['Oscar Bennett', 'M'],
    ['Petra Novak', 'F'], ['Hugo Steele', 'M'], ['Lila Fontaine', 'F'], ['Roman Ash', 'M'],
    ['Nina Vale', 'F'], ['Cyrus Dawn', 'M'], ['Freya Storm', 'F'], ['Julian Mercer', 'M'],
    ['Camille Noir', 'F'], ['Dante Rivera', 'M'], ['Elara Vance', 'F'], ['Miles Calloway', 'M'],
    ['Tessa Quinn', 'F'], ['Blaise Carter', 'M'], ['Sienna Brooks', 'F'], ['Orion Blake', 'M'],
    ['Wren Holloway', 'F'], ['Ace Morrison', 'M'], ['Luna Castellanos', 'F'], ['Kane Douglas', 'M'],
    ['Prima Solis', 'F'], ['Evan Sterling', 'M'], ['Mara Klein', 'F'], ['Rex Donovan', 'M'],
  ];
  // Deterministic ratings spread across 15-100 (no Math.random, so
  // every save sees the same market), fees on the $5M-$120M curve,
  // portraits cycled within the matching gender pool.
  const genderCount: Record<'M' | 'F', number> = { M: 0, F: 0 };
  return names.map(([name, gender], i) => {
    const rating = MIN_CAST_RATING + ((i * 37) % (MAX_CAST_RATING - MIN_CAST_RATING + 1));
    const pool = gender === 'F' ? ACTOR_IMG_F : ACTOR_IMG_M;
    const imageUrl = pool[genderCount[gender]++ % pool.length];
    return { id: `actor_${i + 1}`, name, gender, rating, baseFee: castFeeForRating(rating), imageUrl };
  });
})();

// Filming locations: 25 curated hubs, each with a production rating
// (crew/stages/look) and a weekly location rate. Tax-rebate rates come
// from rebateEngine jurisdictions on top of this. Old saves with a
// location outside this catalogue keep working (toggle by name).
export interface StudioLocationInfo { name: string; rating: number; weeklyRate: number; vibe: string }
export const LOCATION_CATALOG: StudioLocationInfo[] = [
  { name: 'Los Angeles, USA', rating: 96, weeklyRate: 2400000, vibe: 'Home of the majors — every stage, every crew' },
  { name: 'Atlanta, USA', rating: 90, weeklyRate: 1500000, vibe: 'Y\'allywood stages, deep crew base' },
  { name: 'New York, USA', rating: 93, weeklyRate: 2300000, vibe: 'Real streets, real skyline, real permits' },
  { name: 'New Orleans, USA', rating: 84, weeklyRate: 1100000, vibe: 'Gothic streets and bayou atmosphere' },
  { name: 'London, UK', rating: 95, weeklyRate: 2200000, vibe: 'Pinewood-grade stages, prestige crews' },
  { name: 'Prague, Czechia', rating: 88, weeklyRate: 950000, vibe: 'Old-Europe backlot that plays anywhere' },
  { name: 'Paris, France', rating: 91, weeklyRate: 2000000, vibe: 'Romance and fashion on every corner' },
  { name: 'Rome, Italy', rating: 87, weeklyRate: 1400000, vibe: 'Empire ruins and golden light' },
  { name: 'Madrid, Spain', rating: 86, weeklyRate: 1200000, vibe: 'Sun, desert edges, strong crews' },
  { name: 'Berlin, Germany', rating: 89, weeklyRate: 1300000, vibe: 'Babelsberg stages, gritty modern look' },
  { name: 'Toronto, Canada', rating: 90, weeklyRate: 1400000, vibe: 'Plays New York, costs less' },
  { name: 'Vancouver, Canada', rating: 92, weeklyRate: 1500000, vibe: 'Mountains, rain, Hollywood North' },
  { name: 'Dubai, UAE', rating: 85, weeklyRate: 1900000, vibe: 'Future-city skylines and desert' },
  { name: 'Marrakech, Morocco', rating: 80, weeklyRate: 800000, vibe: 'Desert epics and ancient medinas' },
  { name: 'Cape Town, South Africa', rating: 83, weeklyRate: 900000, vibe: 'Mountains, ocean, safari unit nearby' },
  { name: 'Lagos, Nigeria', rating: 76, weeklyRate: 650000, vibe: 'Nollywood energy, megacity chaos' },
  { name: 'Mumbai, India', rating: 82, weeklyRate: 850000, vibe: 'Bollywood scale, colour everywhere' },
  { name: 'Bangkok, Thailand', rating: 81, weeklyRate: 750000, vibe: 'Neon, temples, jungle an hour out' },
  { name: 'Tokyo, Japan', rating: 94, weeklyRate: 2100000, vibe: 'Precision crews, unmatched city look' },
  { name: 'Seoul, South Korea', rating: 90, weeklyRate: 1350000, vibe: 'K-drama polish, LED stages' },
  { name: 'Sydney, Australia', rating: 88, weeklyRate: 1450000, vibe: 'Harbour light, Fox-grade stages' },
  { name: 'Wellington, NZ', rating: 87, weeklyRate: 1150000, vibe: 'Middle-earth landscapes, Weta-grade post' },
  { name: 'Rio de Janeiro, Brazil', rating: 79, weeklyRate: 950000, vibe: 'Carnival colour, beach and favela contrast' },
  { name: 'Mexico City, Mexico', rating: 84, weeklyRate: 900000, vibe: 'Huge stages, every era of street' },
  { name: 'Reykjavik, Iceland', rating: 78, weeklyRate: 1250000, vibe: 'Volcanic otherworld, 20-hour summer light' },
];
export const LOCATION_POOL = LOCATION_CATALOG.map((l) => l.name);
export function locationInfo(name: string): StudioLocationInfo | null {
  return LOCATION_CATALOG.find((l) => l.name === name) || null;
}

/** Shoot length implied by budget: $10M indie ~4wks, $100M ~8wks, $300M+ 16wks. */
export function shootWeeksForBudget(budget: number): number {
  return Math.max(4, Math.min(16, Math.round(4 + budget / 25000000)));
}

/**
 * What the chosen hubs really cost: allocation-weighted weekly location
 * rate x shoot weeks. Paid from the budget's Location/Set share — if the
 * hubs cost more than that share, the shoot is underfunded and the
 * Location score takes the hit (see computeProjectRatings).
 */
export function locationShootCost(locations: Array<{ name: string; allocationPct: number }>, shootWeeks: number): number {
  const weekly = locations.reduce((a, l) => a + (locationInfo(l.name)?.weeklyRate ?? 0) * (l.allocationPct / 100), 0);
  return Math.round(weekly * shootWeeks);
}

export function locationBudgetCheck(proj: StudioProject) {
  const shootWeeks = shootWeeksForBudget(proj.totalBudget || 0);
  const cost = locationShootCost(proj.locations || [], shootWeeks);
  const locationBudget = Math.round((proj.totalBudget || 0) * ((proj.allocations?.locationSet || 0) / 100));
  const overrun = Math.max(0, cost - locationBudget);
  const penalty = locationBudget > 0 && overrun > 0 ? Math.min(15, Math.round((overrun / locationBudget) * 20)) : 0;
  return { shootWeeks, cost, locationBudget, overrun, penalty };
}

// STORAGE
export function defaultStudioState(): PersonalStudioState {
  return {
    unlocked: false,
    active: false,
    name: '',
    description: '',
    level: 1,
    studioValue: 0,
    scripts: [],
    projects: [],
    equipment: EQUIPMENT_DEFS.map((e) => ({ id: e.id, name: e.name, level: 1, stat: e.stat })),
    financials: [],
    sold: false,
    logoMark: 'star', logoColor: '#f59e0b', motto: '', prestige: 0, lotTier: 1,
    staff: [], incubator: [], rivals: [], eventLog: [], debtOwed: 0, insolventWeeks: 0, bankrupt: false, rebateClaims: [],
  };
}

export function loadStudioState(): PersonalStudioState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const def = defaultStudioState();
      return ensureStudioV3({ ...def, ...parsed, equipment: parsed.equipment?.length ? parsed.equipment : def.equipment });
    }
  } catch {}
  const def = defaultStudioState();
  saveStudioState(def);
  return def;
}

export function saveStudioState(state: PersonalStudioState) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
}

export function canUnlockStudio(player: Player): boolean {
  return (
    (player.principalRolesCount || 0) >= STUDIO_UNLOCK.principalRoles &&
    (player.fameXp || 0) >= STUDIO_UNLOCK.fameXp &&
    (player.moviesCompleted || 0) >= STUDIO_UNLOCK.moviesReleased &&
    (player.money || 0) >= STUDIO_UNLOCK.cash
  );
}

export function unlockStudio(state: PersonalStudioState, name: string, description: string, week = 1, year = 2026): PersonalStudioState {
  state.unlocked = true;
  state.active = true;
  state.name = name;
  state.description = description;
  state.level = 1;
  state.studioValue = 50000000;
  state.foundedWeek = week; state.foundedYear = year;
  ensureStudioV3(state, year);
  if (!state.rivals?.length) state.rivals = seedRivals(year);
  logEvent(state, `🏢 ${name} founded — an indie lot, a logo, and everything to prove.`);
  saveStudioState(state);
  return state;
}

// Buy a script -> moves to owned; player then opens Content -> Development
export function buyScript(state: PersonalStudioState, scriptId: string, money: number, week = 1, year = 2026): { success: boolean; message: string; newMoney: number } {
  const script = SCRIPT_POOL.find((s) => s.id === scriptId);
  if (!script) return { success: false, message: 'Script not found.', newMoney: money };
  if (state.scripts.some((s) => s.id === scriptId)) return { success: false, message: 'You already own this script.', newMoney: money };
  ensureStudioV3(state, year);
  const war = scriptRivalInterest(state, scriptId);
  const price = war ? war.effectivePrice : script.askingPrice;
  if (money < price) return { success: false, message: war ? `${war.rival} is bidding too — winning takes $${price.toLocaleString()}.` : `Insufficient funds — script costs $${price.toLocaleString()}.`, newMoney: money };
  state.scripts.push({ ...script, owned: true });
  addFin(state, { type: 'COST', category: 'Script', projectTitle: script.title, amount: price }, week, year);
  if (war) logEvent(state, `⚔️ Bidding war won: "${script.title}" taken from ${war.rival} for $${price.toLocaleString()}.`);
  saveStudioState(state);
  return { success: true, message: war ? `Outbid ${war.rival} for "${script.title}" ($${price.toLocaleString()}) — Development awaits.` : `Acquired script "${script.title}" — it's now in Content → Development.`, newMoney: money - price };
}

// Create project from owned script (enters Development)
export function startDevelopment(state: PersonalStudioState, scriptId: string, director: string): { success: boolean; message: string; project?: StudioProject } {
  const script = state.scripts.find((s) => s.id === scriptId && s.owned);
  if (!script) return { success: false, message: 'Script not found in your library.' };
  if (state.projects.some((p) => p.scriptId === scriptId && p.status === 'ACTIVE')) return { success: false, message: 'This script already has an active project.' };
  const project: StudioProject = {
    id: `proj_${Date.now()}`,
    scriptId: script.id,
    title: script.title,
    type: script.type,
    genre: script.genre,
    description: `A ${script.genre} ${script.type === 'Series' ? 'series' : 'film'} from a script rated ${script.qualityRating}/100.`,
    scriptQuality: script.qualityRating,
    director,
    stage: 'Development',
    totalBudget: 0,
    allocations: { principalCast: 25, distributionMarketing: 25, postProduction: 25, locationSet: 25 },
    cast: [],
    locations: [],
    distributionWeeks: 10,
    distributionWeeksElapsed: 0,
    boost: 4,
    releaseWeeks: 20,
    releaseWeeksElapsed: 0,
    marketingBudget: 0,
    networkPitchPcts: {},
    bids: [],
    ratings: { castCrew: 0, directing: 0, editingSoundVfx: 0, equipment: 0, locationSet: 0, screenplay: script.qualityRating },
    overallRating: script.qualityRating,
    renewalCount: 0,
    status: 'ACTIVE',
    hiddenQuality: Math.max(5, Math.min(99, Math.round(script.qualityRating + (seededRand(script.id + Date.now()) * 36 - 18)))),
    buzz: 10, awareness: 0, morale: 70, rewritePasses: 0, greenlit: false,
    franchiseKind: 'ORIGINAL', ipValue: 0, paSpend: 0, dramaLog: [],
  };
  state.projects.unshift(project);
  saveStudioState(state);
  return { success: true, message: 'Project created — set the budget in Development.', project };
}

// Set budget -> moves to Production
export function setBudgetAndToProduction(state: PersonalStudioState, projectId: string, budget: number, alloc: StudioBudgetAlloc, week = 1, year = 2026, mix?: StudioProject['finance']): { success: boolean; message: string; cashDueNow?: number } {
  const proj = state.projects.find((p) => p.id === projectId);
  if (!proj) return { success: false, message: 'Project not found.' };
  const total = (alloc.principalCast || 0) + (alloc.distributionMarketing || 0) + (alloc.postProduction || 0) + (alloc.locationSet || 0);
  if (budget < MIN_BUDGET || budget > MAX_BUDGET) return { success: false, message: `Budget must be between $2M and $10B.` };
  if (Math.abs(total - 100) > 0.01) return { success: false, message: `Allocation must total exactly 100% (currently ${total}%).` };

  // PRODUCTION CAP: max 3 projects in production at once, and only ONE series.
  // Prevents an overcrowded hub — you can run 3 movies, or 2 movies + 1 series.
  const inProduction = state.projects.filter((p) => p.stage === 'Production');
  const slots = productionSlots(state);
  if (inProduction.length >= slots) {
    return { success: false, message: `Production hub is full (${inProduction.length}/${slots}). Finish a project or expand the lot.` };
  }
  if (proj.type === 'Series' && inProduction.some((p) => p.type === 'Series')) {
    return { success: false, message: 'A series is already in production — only one series at a time.' };
  }

  proj.totalBudget = budget;
  proj.allocations = { ...alloc };
  proj.stage = 'Production';
  if (!proj.greenlit) { proj.greenlit = true; proj.greenlightRisk = 'BALANCED'; }
  const finance = mix || defaultFinanceMix(state);
  const parts = financeMixCost(budget, finance);
  proj.finance = { ...finance, debtOwed: parts.debt };
  state.debtOwed = (state.debtOwed || 0) + parts.debt;
  addFin(state, { type: 'COST', category: 'Budget', projectId, projectTitle: proj.title, amount: budget }, week, year);
  // Roadmap 9: rebates are NOT banked up front. Estimated from shoot
  // locations now, filed at wrap, audited, paid weeks later (or denied).
  state.rebateClaims = state.rebateClaims || [];
  if (proj.locations.length) {
    for (const c of estimateClaims(proj, week, year)) {
      const ex = state.rebateClaims.find((x) => x.id === c.id);
      if (!ex) state.rebateClaims.unshift(c);
      else if (ex.status === 'ESTIMATED' || ex.status === 'INELIGIBLE') Object.assign(ex, c);
    }
  }
  if (parts.presale > 0) addFin(state, { type: 'INCOME', category: 'Presale', projectId, projectTitle: proj.title, amount: parts.presale }, week, year);
  logEvent(state, `🎥 "${proj.title}" into production: $${budget.toLocaleString()} budget (${finance.equityPct}% equity, ${finance.debtPct}% debt at ${finance.interestRate}%).`);
  recomputeStudioValue(state);
  saveStudioState(state);
  return { success: true, message: `Budget set! Equity due now $${parts.cashDueNow.toLocaleString()} (debt $${parts.debt.toLocaleString()}, presale $${parts.presale.toLocaleString()}). Tax rebate is estimated from shoot locations and paid months after wrap if audit passes — bridge it in Finance if cash is tight.`, cashDueNow: parts.cashDueNow };
}

// Cast offer status color: green if within budget & >= actor fee, gray if close, red if too low
export function castOfferStatus(actorFee: number, offer: number, royaltyPct: number): 'GREEN' | 'GRAY' | 'RED' {
  const value = offer + (royaltyPct / 100) * 100000000 * 0.1;
  if (value >= actorFee * 1.1) return 'GREEN';
  if (value >= actorFee * 0.75) return 'GRAY';
  return 'RED';
}

// Submit cast offer -> pending; deducts fee only when accepted
export function submitCastOffer(state: PersonalStudioState, projectId: string, actorId: string, role: StudioCastOffer['role'], cashOffer: number, royaltyPct: number): { success: boolean; message: string } {
  const proj = state.projects.find((p) => p.id === projectId);
  if (!proj) return { success: false, message: 'Project not found.' };
  const actor = ACTOR_POOL.find((a) => a.id === actorId);
  if (!actor) return { success: false, message: 'Actor not found.' };
  if (proj.cast.some((c) => c.actorId === actorId)) return { success: false, message: 'You already sent an offer to this actor.' };
  if (cashOffer < MIN_CAST_FEE || cashOffer > MAX_CAST_FEE) return { success: false, message: `Cash offers run $${(MIN_CAST_FEE / 1000000).toFixed(0)}M-$${(MAX_CAST_FEE / 1000000).toFixed(0)}M — adjust your offer.` };
  proj.cast.push({
    actorId, name: actor.name, role, cashOffer, royaltyPct,
    status: 'PENDING', weeksRemaining: 3, fee: actor.baseFee,
  });
  saveStudioState(state);
  return { success: true, message: `Offer submitted to ${actor.name} — they respond within 3 weeks.` };
}

// Weekly processing (called from GameContext advanceWeek).
// Real state only: overhead/payroll, cast answers, set drama, incubator
// growth, poaching, distribution -> opening weekend, weekly rentals,
// debt interest, bankruptcy risk. A quiet studio produces no messages.
export function processStudioWeek(state: PersonalStudioState, player: Player, week?: number, year?: number): { messages: string[]; moneyDelta: number } {
  const messages: string[] = [];
  let moneyDelta = 0;
  if (!state.active) return { messages, moneyDelta };
  const wk = week ?? player.dateWeek ?? 1;
  const yr = year ?? player.dateYear ?? 2026;
  ensureStudioV3(state, yr);
  (state.rivals || []).forEach((r) => { if (!r.slate.some((x) => x.year === yr)) r.slate = buildRivalSlate(r.id, yr); });

  player.energy = Math.max(0, (player.energy || 0) - 25);

  // Overhead: lot + staff payroll + incubator retainers + debt interest.
  const oh = weeklyOverhead(state);
  const interest = Math.round((state.debtOwed || 0) * 0.09 / 52);
  if (oh.total + interest > 0) {
    moneyDelta -= oh.total + interest;
    addFin(state, { type: 'COST', category: 'Overhead', projectTitle: state.name, amount: oh.total + interest }, wk, yr);
  }

  // Rebate payouts / bridge interest (roadmap 9): delayed real cash.
  const reb = processRebateWeek(state, wk, yr);
  if (reb.moneyDelta !== 0) {
    moneyDelta += reb.moneyDelta;
    addFin(state, { type: 'INCOME', category: 'TaxRebate', projectTitle: state.name, amount: reb.moneyDelta }, wk, yr);
  }
  reb.messages.forEach((m) => { messages.push(m); logEvent(state, m); });

  // Incubator unknowns develop toward their ceiling; breakout on buzz.
  (state.incubator || []).forEach((t) => {
    if (t.poached || t.rating >= t.potential) return;
    if (seededRand(t.id + 'grow' + wk + yr) > 0.45) {
      t.rating = Math.min(t.potential, t.rating + 1);
      if (!t.breakout && t.rating >= 72) {
        t.breakout = true;
        state.prestige = clamp((state.prestige || 0) + 18, 0, 1000);
        messages.push(`🌱 BREAKOUT: incubator ${t.craft.toLowerCase()} ${t.name} is suddenly the name everyone wants (rating ${t.rating}). Rivals will circle.`);
        logEvent(state, `🌱 ${t.name} broke out of the incubator.`);
      }
    }
  });

  // Studio wars: a rival tries to poach your best person, sometimes.
  if (!state.pendingStudioDecision && seededRand('poach' + wk + yr + state.name) > 0.82) {
    const staffTarget = [...(state.staff || [])].sort((a, b) => b.skill - a.skill)[0];
    const talentTarget = [...(state.incubator || [])].filter((t) => !t.poached).sort((a, b) => b.rating - a.rating)[0];
    const rival = (state.rivals || [])[Math.floor(seededRand('poachr' + wk) * Math.max(1, (state.rivals || []).length))];
    const target = talentTarget && (!staffTarget || talentTarget.rating >= staffTarget.skill) ? talentTarget : staffTarget;
    if (rival && target) {
      const cost = Math.round(('weeklySalary' in target ? target.weeklySalary : target.weeklyRetainer) * 26);
      state.pendingStudioDecision = {
        id: uid('dec'), kind: 'POACH', week: wk, year: yr,
        title: `${rival.name} is poaching ${target.name}`,
        body: `${rival.name} offered ${target.name} a richer deal. Match it (retention package) or lose them this week.`,
        choices: [
          { id: 'match', label: 'Match the offer', cost, buzzDelta: 0, qualityDelta: 0, moraleDelta: 0, note: `${target.name} stays, loyalty up.` },
          { id: 'letgo', label: 'Let them walk', cost: 0, buzzDelta: 0, qualityDelta: 0, moraleDelta: 0, note: `${target.name} signs with ${rival.name}.` },
        ],
      };
      messages.push(`⚔️ Studio war: ${rival.name} is poaching ${target.name} — decision waiting on the board.`);
    }
  }

  // Cast decisions: 3-week window.
  state.projects.forEach((proj) => {
    if (proj.stage !== 'Production') return;
    proj.cast.forEach((c) => {
      if (c.status !== 'PENDING') return;
      c.weeksRemaining -= 1;
      if (c.weeksRemaining > 0) return;
      const status = castOfferStatus(c.fee, c.cashOffer, c.royaltyPct);
      if (status === 'RED') {
        c.status = 'DECLINED';
        messages.push(`❌ ${c.name} DECLINED your offer for "${proj.title}" — the deal was too low.`);
      } else {
        c.status = 'ACCEPTED';
        moneyDelta -= c.cashOffer;
        addFin(state, { type: 'COST', category: 'Cast', projectId: proj.id, projectTitle: proj.title, amount: c.cashOffer }, wk, yr);
        messages.push(`🎭 ${c.name} ACCEPTED "${proj.title}" (${c.role}) — $${c.cashOffer.toLocaleString()} + ${c.royaltyPct}% royalty paid.`);
      }
    });
    const drama = maybeGenerateDrama(state, proj, wk, yr);
    if (drama) messages.push(drama);
    // Morale drift: neglected sets sour, good sets lift the film a touch.
    if ((proj.morale ?? 70) < 35 && seededRand(proj.id + 'morale' + wk) > 0.5) {
      proj.hiddenQuality = clamp((proj.hiddenQuality ?? proj.scriptQuality) - 1, 5, 99);
    }
  });

  // Distribution -> Release (opening weekend) -> weekly rentals -> done.
  state.projects.forEach((proj) => {
    if (proj.status !== 'ACTIVE') return;
    if (proj.stage === 'Distribution') {
      proj.distributionWeeksElapsed += 1;
      proj.awareness = clamp((proj.awareness || 0) + 1, 0, 100);
      if (proj.distributionWeeksElapsed >= proj.distributionWeeks) {
        proj.stage = 'Release';
        proj.releaseWeeksElapsed = 0;
        messages.push(...computeOpening(state, proj, wk, yr));
        if (proj.winningNetwork) messages.push(`📺 ${proj.winningNetwork} is promoting "${proj.title}" across their platforms!`);
      }
    } else if (proj.stage === 'Release') {
      if (proj.openingWeekend === undefined) messages.push(...computeOpening(state, proj, wk, yr));
      proj.releaseWeeksElapsed += 1;
      const legs = proj.legsMultiplier || 2.4;
      const totalDomestic = Math.round((proj.openingWeekend || 0) * legs);
      const already = proj.domesticGross || proj.openingWeekend || 0;
      const remaining = Math.max(0, totalDomestic - already);
      const decay = Math.pow(0.62, proj.releaseWeeksElapsed - 1);
      const weekGross = proj.releaseWeeksElapsed >= proj.releaseWeeks ? remaining : Math.min(remaining, Math.round((proj.openingWeekend || 0) * 0.42 * decay * (0.8 + (proj.audienceScore || 60) / 200)));
      if (weekGross > 0) {
        proj.domesticGross = already + weekGross;
        proj.worldwideGross = Math.round((proj.domesticGross || 0) * 1.55);
        const rentals = Math.round(weekGross * 0.55); // exhibitors keep ~45%
        proj.rentalsEarned = (proj.rentalsEarned || 0) + rentals;
        moneyDelta += rentals;
        addFin(state, { type: 'INCOME', category: 'Rentals', projectId: proj.id, projectTitle: proj.title, amount: rentals }, wk, yr);
        if (proj.releaseWeeksElapsed <= 3 || weekGross > (proj.openingWeekend || 0) * 0.12) {
          messages.push(`🎟️ "${proj.title}" week ${proj.releaseWeeksElapsed}: $${weekGross.toLocaleString()} gross, $${rentals.toLocaleString()} rentals banked (WW $${(proj.worldwideGross || 0).toLocaleString()}).`);
        }
      }
      if (proj.releaseWeeksElapsed >= proj.releaseWeeks) {
        proj.status = 'COMPLETED';
        const earned = state.financials.filter((f) => f.projectId === proj.id && f.type === 'INCOME').reduce((a, f) => a + f.amount, 0);
        proj.ipValue = Math.round(Math.max(0, earned - proj.totalBudget) * 0.35 + ((proj.audienceScore || 50) >= 80 ? proj.totalBudget * 0.25 : 0));
        // Debt is repaid from the film's earnings first.
        if (proj.finance?.debtOwed) {
          const repay = Math.min(proj.finance.debtOwed, Math.max(0, earned));
          proj.finance.debtOwed -= repay;
          state.debtOwed = Math.max(0, (state.debtOwed || 0) - repay);
          if (repay > 0) { moneyDelta -= repay; addFin(state, { type: 'COST', category: 'DebtRepay', projectId: proj.id, projectTitle: proj.title, amount: repay }, wk, yr); }
        }
        const multiple = proj.totalBudget > 0 ? earned / proj.totalBudget : 0;
        messages.push(`🏁 "${proj.title}" closes its run: WW $${(proj.worldwideGross || 0).toLocaleString()}, banked $${earned.toLocaleString()} (×${multiple.toFixed(1)} budget). ${multiple >= 1.4 ? 'Franchise IP is real — sequel/spin-off/universe unlocked.' : ''}`);
        logEvent(state, `🏁 "${proj.title}" finished ×${multiple.toFixed(1)} (WW $${(proj.worldwideGross || 0).toLocaleString()}).`);
        recomputeStudioValue(state);
      }
    }
  });

  // Bankruptcy risk: insolvency with studio debt on the books.
  const projected = (player.money || 0) + moneyDelta;
  const health = studioHealth(state, projected);
  if (projected < 0 && (state.debtOwed || 0) > 0) {
    state.insolventWeeks = (state.insolventWeeks || 0) + 1;
    messages.push(`🚨 INSOLVENCY WARNING (${state.insolventWeeks}/4): cash is negative with $${(state.debtOwed || 0).toLocaleString()} studio debt. Sell, close, or find cash.`);
    if ((state.insolventWeeks || 0) >= 4 && !state.bankrupt) {
      state.bankrupt = true; state.active = false;
      messages.push(`💀 BANKRUPTCY: creditors take the lot. ${state.name} is shuttered.`);
      logEvent(state, `💀 ${state.name} went bankrupt.`);
    }
  } else {
    if ((state.insolventWeeks || 0) > 0) state.insolventWeeks = 0;
    if (health.risk === 'HIGH' && seededRand('health' + wk + yr) > 0.6) {
      messages.push(`⚠️ Studio finance watch: commitments $${health.commitments.toLocaleString()} vs cash — runway ~${health.runwayWeeks} weeks of overhead.`);
    }
  }

  recomputeStudioValue(state);
  saveStudioState(state);
  return { messages, moneyDelta };
}

// Buy equipment upgrade (cash, max level 20)
export function upgradeEquipment(state: PersonalStudioState, equipmentId: string, money: number): { success: boolean; message: string; newMoney: number } {
  const eq = state.equipment.find((e) => e.id === equipmentId);
  if (!eq) return { success: false, message: 'Equipment not found.', newMoney: money };
  if (eq.level >= MAX_EQUIPMENT_LEVEL) return { success: false, message: `${eq.name} is already max level (20).`, newMoney: money };
  const cost = Math.floor(50000 * Math.pow(1.6, eq.level - 1));
  if (money < cost) return { success: false, message: `Insufficient funds — upgrade costs $${cost.toLocaleString()}.`, newMoney: money };
  eq.level += 1;
  state.financials.unshift({ id: `fin_${Date.now()}`, type: 'COST', category: 'Equipment', projectTitle: eq.name, amount: cost, week: 1, year: 2026 });
  saveStudioState(state);
  return { success: true, message: `${eq.name} upgraded to Level ${eq.level}! (+stat boost)`, newMoney: money - cost };
}

// Sell studio
export function sellStudio(state: PersonalStudioState): number {
  const payout = Math.floor(state.studioValue * 0.8);
  state.active = false;
  state.sold = true;
  saveStudioState(state);
  return payout;
}

// Close studio (stops drain)
export function closeStudio(state: PersonalStudioState) {
  state.active = false;
  saveStudioState(state);
}

// ============================================================
// BEST-IDEAS PASS: real ratings, start filming, crew deductions,
// renewals (×2/×3 targets, part 7 / 20 seasons, legacy follow-ups)
// ============================================================

// REAL RATING MATH — everything derives from actual player choices
export function computeProjectRatings(proj: StudioProject, state: PersonalStudioState): StudioProject['ratings'] {
  const acceptedCast = proj.cast.filter((c) => c.status === 'ACCEPTED');
  // Cast & Crew: average of accepted actor ratings (no cast = weak)
  const castAvg = acceptedCast.length
    ? Math.round(acceptedCast.reduce((a, c) => a + (ACTOR_POOL.find((x) => x.id === c.actorId)?.rating || 50), 0) / acceptedCast.length)
    : 30;

  // Directing & Production: director baseline + production allocation share
  const directing = Math.min(100, Math.round(45 + (proj.allocations.principalCast || 0) * 0.3 + (proj.allocations.distributionMarketing || 0) * 0.2));

  // Editing Sound & VFX: postProduction allocation + equipment (Cutting Gallery + Resonance Chamber)
  const eqPost = state.equipment.find((e) => e.stat === 'postProduction')?.level || 1;
  const eqSound = state.equipment.find((e) => e.stat === 'sound')?.level || 1;
  const editingSoundVfx = Math.min(100, Math.round((proj.allocations.postProduction || 0) * 0.5 + (eqPost + eqSound) * 1.2));

  // Equipment: average level across all 8 departments * 5 (max 100)
  const eqAvg = Math.round(state.equipment.reduce((a, e) => a + e.level, 0) / Math.max(1, state.equipment.length));
  const equipment = Math.min(100, eqAvg * 5);

  // Location Set & Design: budget share + the real ratings of the
  // places chosen, weighted by their shoot allocation.
  const locRating = proj.locations.length
    ? proj.locations.reduce((a, l) => a + (locationInfo(l.name)?.rating ?? 60) * (l.allocationPct / 100), 0)
    : 0;
  const locationPct = Math.min(100, Math.round((proj.allocations.locationSet || 0) * 0.45 + locRating * 0.55));
  // Underfunded hubs (weekly rate x shoot weeks > Location/Set budget
  // share) shoot cheap — the Location score drops for real.
  const locationSet = Math.max(10, locationPct - locationBudgetCheck(proj).penalty);

  // Screenplay: script quality (fixed)
  const screenplay = proj.scriptQuality;

  return { castCrew: castAvg, directing, editingSoundVfx, equipment, locationSet, screenplay };
}

export function computeOverallRating(ratings: StudioProject['ratings']): number {
  return Math.min(100, Math.round(
    ratings.castCrew * 0.25 +
    ratings.directing * 0.15 +
    ratings.editingSoundVfx * 0.15 +
    ratings.equipment * 0.15 +
    ratings.locationSet * 0.1 +
    ratings.screenplay * 0.2
  ));
}

// Set a location with allocation % (locations sum their own 100% pool)
export function toggleLocation(proj: StudioProject, name: string, allocationPct: number): { success: boolean; message: string } {
  const idx = proj.locations.findIndex((l) => l.name === name);
  if (idx !== -1) {
    proj.locations.splice(idx, 1);
    return { success: true, message: `${name} removed from the shoot.` };
  }
  const currentTotal = proj.locations.reduce((a, l) => a + l.allocationPct, 0);
  if (currentTotal + allocationPct > 100) return { success: false, message: 'Location allocation would exceed 100%.' };
  proj.locations.push({ name, allocationPct });
  return { success: true, message: `${name} added (${allocationPct}%).` };
}

// START FILMING: validates cast accepted + locations set, computes ratings, moves to Distribution
export function startFilming(state: PersonalStudioState, projectId: string, week = 1, year = 2026): { success: boolean; message: string } {
  const proj = state.projects.find((p) => p.id === projectId);
  if (!proj) return { success: false, message: 'Project not found.' };
  if (proj.cast.length === 0) return { success: false, message: 'Hire at least one actor first.' };
  if (proj.cast.some((c) => c.status === 'PENDING')) return { success: false, message: 'Wait for all cast to respond (3-week window).' };
  if (!proj.cast.some((c) => c.status === 'ACCEPTED')) return { success: false, message: 'No cast accepted yet — improve your offers.' };
  if (proj.locations.length === 0) return { success: false, message: 'Choose at least one filming location.' };

  // Compute real ratings
  proj.ratings = computeProjectRatings(proj, state);
  proj.overallRating = computeOverallRating(proj.ratings);
  proj.stage = 'Distribution';
  const rebateMsgs = fileClaims(state, proj, week, year);
  rebateMsgs.forEach((m) => logEvent(state, m));
  saveStudioState(state);
  return { success: true, message: `🎬 Filming wrapped! "${proj.title}" moved to Distribution (Rating ${proj.overallRating}/100). ${rebateMsgs.join(' ')}` };
}

// RENEWAL CHECK: movie ×2 / series ×3 target on completion
export function checkRenewalEligibility(state: PersonalStudioState, player: Player): { eligible: boolean; reason: string } {
  const last = state.projects.find((p) => p.status === 'COMPLETED');
  if (!last) return { eligible: false, reason: 'No completed project yet.' };
  const earned = state.financials.filter((f) => f.projectId === last.id && f.type === 'INCOME').reduce((a, f) => a + f.amount, 0);
  const target = last.type === 'Series' ? last.totalBudget * 3 : last.totalBudget * 2;
  if (earned < target) return { eligible: false, reason: `"${last.title}" earned $${(earned / 1000000).toFixed(0)}M — needs ${last.type === 'Series' ? '×3' : '×2'} target ($${(target / 1000000).toFixed(0)}M).` };
  if (last.type === 'Movie' && last.renewalCount >= 7) return { eligible: false, reason: 'Movies renew up to Part 7 — a legacy follow-up may return in 2-3 years.' };
  if (last.type === 'Series' && last.renewalCount >= 20) return { eligible: false, reason: 'Series renew up to 20 seasons.' };
  return { eligible: true, reason: `"${last.title}" met its target — eligible for renewal!` };
}

// Accept renewal funding -> creates next part/season project back in Development
export function acceptRenewal(state: PersonalStudioState, money: number): { success: boolean; message: string; newMoney: number } {
  const last = state.projects.find((p) => p.status === 'COMPLETED');
  if (!last) return { success: false, message: 'No completed project to renew.', newMoney: money };
  const elig = checkRenewalEligibility(state, {} as Player);
  if (!elig.eligible) return { success: false, message: elig.reason, newMoney: money };
  const nextCount = last.renewalCount + 1;
  const funding = Math.floor(last.totalBudget * (last.type === 'Series' ? 0.45 : 0.4) * (1 + nextCount * 0.15));
  if (money < funding) return { success: false, message: `Renewal funding costs $${funding.toLocaleString()} — you need that cash.`, newMoney: money };

  const nextLabel = last.type === 'Series' ? `Season ${nextCount}` : nextCount === 2 ? 'Part 2: The Sequel' : nextCount === 3 ? 'Part 3: Trilogy Climax' : `Part ${nextCount}`;
  const renewed: StudioProject = {
    ...last,
    id: `proj_${Date.now()}`,
    title: last.type === 'Series' ? `${last.title.replace(/:\s*Season \d+$/, '')}: Season ${nextCount}` : `${last.title} (${nextLabel})`,
    stage: 'Development',
    totalBudget: 0,
    allocations: { principalCast: 25, distributionMarketing: 25, postProduction: 25, locationSet: 25 },
    cast: [],
    locations: [],
    distributionWeeks: 10,
    distributionWeeksElapsed: 0,
    boost: 4,
    releaseWeeks: 20,
    releaseWeeksElapsed: 0,
    marketingBudget: 0,
    networkPitchPcts: {},
    bids: [],
    renewalCount: nextCount,
    renewedFromId: last.id,
    status: 'ACTIVE',
    scriptQuality: Math.min(100, last.scriptQuality + 3), hiddenQuality: Math.max(5, Math.min(99, (last.hiddenQuality ?? last.scriptQuality) - 3)), buzz: 34, awareness: 18, morale: 72, franchiseKind: 'SEQUEL', franchiseId: last.franchiseId || last.id, openingWeekend: undefined, testScreening: undefined, streamingDeal: undefined, auctionBids: undefined,
  };
  renewed.ratings = { castCrew: 0, directing: 0, editingSoundVfx: 0, equipment: 0, locationSet: 0, screenplay: renewed.scriptQuality };
  renewed.overallRating = renewed.scriptQuality;
  state.projects.unshift(renewed);
  state.financials.unshift({ id: `fin_${Date.now()}`, projectId: renewed.id, projectTitle: renewed.title, type: 'INCOME', category: 'Renewal', amount: funding, week: 1, year: 2026 });
  saveStudioState(state);
  return { success: true, message: `${renewed.title} funded ($${funding.toLocaleString()})! It's in Development — set its budget.`, newMoney: money - funding };
}

// ============================================================
// ROADMAP 6 — PERSONAL STUDIO DEPTH
// Identity/lot/staff, hidden quality, greenlight gamble, test
// screenings, weekly set drama, trailer/poster/date strategy vs
// rivals, opening-weekend ticker + reviews + CinemaScore, weekly
// rentals, franchises, studio wars/poaching/bidding, talent
// incubator, streaming auction (money vs prestige), studio levels
// indie -> mini-major -> major, production finance / P&A /
// bankruptcy risk. Everything derives from real saved state; a
// quiet week (nothing in production/release, no staff) stays quiet.
// ============================================================

export const LOGO_MARKS = [
  { id: 'star', glyph: '★', label: 'Star' },
  { id: 'lion', glyph: '♛', label: 'Crown' },
  { id: 'mountain', glyph: '▲', label: 'Peak' },
  { id: 'globe', glyph: '◎', label: 'Globe' },
  { id: 'torch', glyph: '✦', label: 'Torch' },
  { id: 'shield', glyph: '⬢', label: 'Shield' },
  { id: 'wave', glyph: '≋', label: 'Wave' },
  { id: 'comet', glyph: '☄', label: 'Comet' },
];
export const LOGO_COLORS = ['#f59e0b', '#e50914', '#38bdf8', '#a78bfa', '#34d399', '#f472b6', '#e5e7eb'];

export const STUDIO_TIERS = [
  { tier: 1, name: 'Indie', lotName: 'Rented Stage — Culver City', productionSlots: 3, weeklyOverhead: 45000, expandCost: 0 },
  { tier: 2, name: 'Rising Indie', lotName: 'Backlot Row — 4 Stages', productionSlots: 4, weeklyOverhead: 140000, expandCost: 25000000 },
  { tier: 3, name: 'Mini-Major', lotName: 'The Lot — 8 Stages + Backlot Street', productionSlots: 5, weeklyOverhead: 420000, expandCost: 120000000 },
  { tier: 4, name: 'Major', lotName: 'Studio City — Full Major Lot', productionSlots: 6, weeklyOverhead: 1250000, expandCost: 500000000 },
];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export function seededRand(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return ((h >>> 0) % 100000) / 100000;
}
const uid = (p: string) => `${p}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;

export function addFin(state: PersonalStudioState, e: Partial<StudioFinancialEntry> & { type: 'COST' | 'INCOME'; category: string; amount: number }, week = 1, year = 2026) {
  state.financials.unshift({ id: uid('fin'), week, year, ...e } as StudioFinancialEntry);
  if (state.financials.length > 400) state.financials.length = 400;
}
function logEvent(state: PersonalStudioState, msg: string) {
  state.eventLog = [msg, ...(state.eventLog || [])].slice(0, 60);
}

const RIVAL_DEFS = [
  { id: 'rival_apex', name: 'Apex Pictures', tier: 'MAJOR' as const, prestige: 88, aggression: 72 },
  { id: 'rival_nova', name: 'NovaWorks', tier: 'MAJOR' as const, prestige: 81, aggression: 64 },
  { id: 'rival_ember', name: 'Emberlight Films', tier: 'MINI_MAJOR' as const, prestige: 63, aggression: 55 },
  { id: 'rival_harbor', name: 'Harbor & Vine', tier: 'MINI_MAJOR' as const, prestige: 57, aggression: 41 },
  { id: 'rival_foxglove', name: 'Foxglove Indie', tier: 'INDIE' as const, prestige: 34, aggression: 38 },
];
const RIVAL_TITLES: [string, string][] = [
  ['Iron Meridian', 'Action'], ['The Glass Heir', 'Drama'], ['Starfall Requiem', 'Sci-Fi Thriller'],
  ['Carnival of Thieves', 'Crime Drama'], ['Winter Arithmetic', 'Drama'], ['Velocity Zero', 'Action'],
  ['The Ninth Garden', 'Fantasy'], ['Laugh Track', 'Comedy'], ['Salt & Cinder', 'Western'],
  ['Midnight Frequency', 'Mystery'], ['Empire of Dust', 'Political Thriller'], ['Paper Moon Rising', 'Romance'],
];
export function buildRivalSlate(rivalId: string, year: number) {
  return RIVAL_TITLES.map(([title, genre], i) => ({
    title, genre, year,
    weekOfYear: 2 + Math.floor(seededRand(`${rivalId}-${year}-${i}`) * 50),
    strength: Math.round(35 + seededRand(`${rivalId}-s-${year}-${i}`) * 60),
  })).sort((a, b) => a.weekOfYear - b.weekOfYear).slice(0, 6);
}
export function seedRivals(year: number): StudioRival[] {
  return RIVAL_DEFS.map((r) => ({ ...r, slate: buildRivalSlate(r.id, year) }));
}

/** Migrate old saves in place; never invents projects, staff or events. */
export function ensureStudioV3(state: PersonalStudioState, year = 2026): PersonalStudioState {
  if (!state.logoMark) state.logoMark = 'star';
  if (!state.logoColor) state.logoColor = LOGO_COLORS[0];
  if (state.prestige === undefined) state.prestige = state.projects.filter((p) => p.status === 'COMPLETED').length * 15;
  if (!state.lotTier) state.lotTier = 1;
  if (!state.staff) state.staff = [];
  if (!state.incubator) state.incubator = [];
  if (!state.eventLog) state.eventLog = [];
  if (state.debtOwed === undefined) state.debtOwed = 0;
  if (state.unlocked && (!state.rivals || state.rivals.length === 0)) state.rivals = seedRivals(year);
  state.projects.forEach((p) => {
    if (p.hiddenQuality === undefined) p.hiddenQuality = clamp(Math.round(p.scriptQuality + (seededRand(p.id + 'hq') * 36 - 18)), 5, 99);
    if (p.buzz === undefined) p.buzz = 10;
    if (p.awareness === undefined) p.awareness = 0;
    if (p.morale === undefined) p.morale = 70;
    if (!p.franchiseKind) p.franchiseKind = p.renewalCount > 0 ? 'SEQUEL' : 'ORIGINAL';
  });
  return state;
}

export function releasedCount(state: PersonalStudioState) {
  return state.projects.filter((p) => p.status === 'COMPLETED').length;
}
/** Level is earned: releases + prestige + value. Lot tier is bought separately. */
export function computeStudioTier(state: PersonalStudioState): number {
  const rel = releasedCount(state);
  const pr = state.prestige || 0;
  if (rel >= 12 && pr >= 420) return 4;
  if (rel >= 6 && pr >= 180) return 3;
  if (rel >= 2 && pr >= 60) return 2;
  return 1;
}
export function studioTierInfo(state: PersonalStudioState) {
  const tier = computeStudioTier(state);
  return { ...STUDIO_TIERS[tier - 1], tier, lot: STUDIO_TIERS[clamp(state.lotTier || 1, 1, 4) - 1] };
}
export function productionSlots(state: PersonalStudioState) {
  return STUDIO_TIERS[clamp(state.lotTier || 1, 1, 4) - 1].productionSlots;
}
export function weeklyOverhead(state: PersonalStudioState) {
  const lot = STUDIO_TIERS[clamp(state.lotTier || 1, 1, 4) - 1].weeklyOverhead;
  const payroll = (state.staff || []).reduce((a, s) => a + s.weeklySalary, 0);
  const retainers = (state.incubator || []).filter((t) => !t.poached).reduce((a, t) => a + t.weeklyRetainer, 0);
  return { lot, payroll, retainers, total: lot + payroll + retainers };
}
export function recomputeStudioValue(state: PersonalStudioState) {
  const ip = state.projects.reduce((a, p) => a + (p.ipValue || 0), 0);
  const equip = state.equipment.reduce((a, e) => a + e.level * 400000, 0);
  state.studioValue = Math.max(0, Math.round(20000000 + ip + equip + (state.prestige || 0) * 900000 + releasedCount(state) * 6000000 - (state.debtOwed || 0)));
  state.level = computeStudioTier(state);
  return state.studioValue;
}

export function setStudioIdentity(state: PersonalStudioState, patch: { name?: string; motto?: string; logoMark?: string; logoColor?: string; description?: string }) {
  if (patch.name?.trim()) state.name = patch.name.trim().slice(0, 48);
  if (patch.motto !== undefined) state.motto = patch.motto.slice(0, 90);
  if (patch.logoMark && LOGO_MARKS.some((l) => l.id === patch.logoMark)) state.logoMark = patch.logoMark;
  if (patch.logoColor && LOGO_COLORS.includes(patch.logoColor)) state.logoColor = patch.logoColor;
  if (patch.description !== undefined) state.description = patch.description.slice(0, 600);
  saveStudioState(state);
  return { success: true, message: 'Studio identity updated.' };
}

export function expandLot(state: PersonalStudioState, money: number, week = 1, year = 2026) {
  const cur = clamp(state.lotTier || 1, 1, 4);
  if (cur >= 4) return { success: false, message: 'You already run a full major lot.', newMoney: money };
  const next = STUDIO_TIERS[cur]; // tier cur+1
  if (computeStudioTier(state) < cur + 1) return { success: false, message: `Earn ${next.name} status first (releases + prestige) before buying the bigger lot.`, newMoney: money };
  if (money < next.expandCost) return { success: false, message: `Lot expansion costs $${next.expandCost.toLocaleString()}.`, newMoney: money };
  state.lotTier = cur + 1;
  addFin(state, { type: 'COST', category: 'Lot', projectTitle: next.lotName, amount: next.expandCost }, week, year);
  logEvent(state, `🏗️ Lot expanded: ${next.lotName} (${next.productionSlots} production slots).`);
  recomputeStudioValue(state); saveStudioState(state);
  return { success: true, message: `Lot expanded — ${next.lotName}. Overhead rises to $${next.weeklyOverhead.toLocaleString()}/wk.`, newMoney: money - next.expandCost };
}

// ---------- Staff ----------
export const STAFF_ROLES: { role: StudioStaffMember['role']; label: string; effect: string }[] = [
  { role: 'HEAD_OF_PRODUCTION', label: 'Head of Production', effect: 'Calmer sets, fewer drama losses' },
  { role: 'MARKETING_CHIEF', label: 'Marketing Chief', effect: 'Trailer/poster/P&A hit harder' },
  { role: 'CFO', label: 'CFO', effect: 'Cheaper debt, bankruptcy warning earlier' },
  { role: 'TALENT_SCOUT', label: 'Talent Scout', effect: 'Better incubator unknowns' },
  { role: 'FRANCHISE_ARCHITECT', label: 'Franchise Architect', effect: 'Sequels/spin-offs keep quality' },
];
const STAFF_NAMES = ['Mara Ellison', 'Jonah Reyes', 'Priya Nair', 'Walter Boone', 'Ingrid Halvorsen', 'Desmond Cole', 'Yuki Tanaka', 'Rosa Delgado', 'Felix Moreau', 'Ada Whitlock', 'Sam Okafor', 'Lena Fischer', 'Hugo Marchetti', 'Nora Lindqvist', 'Caleb Frost'];
export function staffCandidates(state: PersonalStudioState) {
  const hired = new Set((state.staff || []).map((s) => s.name));
  return STAFF_NAMES.filter((n) => !hired.has(n)).map((name, i) => {
    const skill = Math.round(38 + seededRand(name + 'skill') * 58);
    return {
      id: `cand_${i}_${name.replace(/\W/g, '')}`, name,
      role: STAFF_ROLES[i % STAFF_ROLES.length].role, skill,
      weeklySalary: Math.round((skill * skill * 14) / 100) * 100,
      loyalty: Math.round(45 + seededRand(name + 'loy') * 50),
    };
  });
}
export function staffBonus(state: PersonalStudioState, role: StudioStaffMember['role']): number {
  const m = (state.staff || []).filter((s) => s.role === role).sort((a, b) => b.skill - a.skill)[0];
  return m ? m.skill / 100 : 0; // 0..1
}
export function hireStaff(state: PersonalStudioState, candidateId: string, week = 1, year = 2026) {
  const c = staffCandidates(state).find((x) => x.id === candidateId);
  if (!c) return { success: false, message: 'Candidate no longer available.' };
  if ((state.staff || []).length >= 4 + (state.lotTier || 1) * 3) return { success: false, message: 'Your lot has no offices left — expand the lot to hire more.' };
  state.staff = [...(state.staff || []), { ...c, id: uid('staff'), hiredWeek: week, hiredYear: year }];
  logEvent(state, `🧑‍💼 Hired ${c.name} as ${STAFF_ROLES.find((r) => r.role === c.role)?.label} ($${c.weeklySalary.toLocaleString()}/wk).`);
  saveStudioState(state);
  return { success: true, message: `${c.name} joined the studio.` };
}
export function fireStaff(state: PersonalStudioState, staffId: string) {
  const m = (state.staff || []).find((s) => s.id === staffId);
  if (!m) return { success: false, message: 'Staff member not found.' };
  state.staff = (state.staff || []).filter((s) => s.id !== staffId);
  logEvent(state, `📋 ${m.name} left the studio.`);
  saveStudioState(state);
  return { success: true, message: `${m.name} released — payroll saved.` };
}

// ---------- Script development / greenlight / test screening ----------
export function qualityBand(hidden: number): string {
  return hidden >= 85 ? 'Awards heat' : hidden >= 72 ? 'Strong' : hidden >= 58 ? 'Solid' : hidden >= 42 ? 'Shaky' : 'Trouble';
}
export function rewriteScript(state: PersonalStudioState, projectId: string, money: number, week = 1, year = 2026) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || p.stage !== 'Development') return { success: false, message: 'Rewrites happen in Development.', newMoney: money };
  const passes = p.rewritePasses || 0;
  if (passes >= 5) return { success: false, message: 'Five passes is enough — the script is what it is.', newMoney: money };
  const cost = Math.round(350000 * Math.pow(1.7, passes));
  if (money < cost) return { success: false, message: `Rewrite pass costs $${cost.toLocaleString()}.`, newMoney: money };
  const gain = Math.max(1, Math.round((seededRand(p.id + 'rw' + passes) * 5 + 2) * (1 - passes * 0.15)));
  p.hiddenQuality = clamp((p.hiddenQuality ?? p.scriptQuality) + gain, 5, 99);
  p.rewritePasses = passes + 1;
  p.buzz = clamp((p.buzz || 10) + 2, 0, 100);
  addFin(state, { type: 'COST', category: 'Rewrite', projectId: p.id, projectTitle: p.title, amount: cost }, week, year);
  saveStudioState(state);
  // Player hears the room, not the number.
  return { success: true, message: `Rewrite pass ${passes + 1} done. Readers now call "${p.title}" ${qualityBand(p.hiddenQuality).toLowerCase()} material.`, newMoney: money - cost };
}
export function greenlightProject(state: PersonalStudioState, projectId: string, risk: 'SAFE' | 'BALANCED' | 'GAMBLE') {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || p.stage !== 'Development') return { success: false, message: 'Only Development projects can be greenlit.' };
  p.greenlit = true; p.greenlightRisk = risk;
  p.buzz = clamp((p.buzz || 10) + (risk === 'GAMBLE' ? 6 : risk === 'BALANCED' ? 3 : 1), 0, 100);
  logEvent(state, `🟢 Greenlit "${p.title}" (${risk.toLowerCase()} bet).`);
  saveStudioState(state);
  return { success: true, message: `"${p.title}" greenlit as a ${risk.toLowerCase()} bet. Set the budget to start production.` };
}
export function runTestScreening(state: PersonalStudioState, projectId: string, money: number, week = 1, year = 2026) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || (p.stage !== 'Distribution' && p.stage !== 'Production')) return { success: false, message: 'Test screenings need a cut — finish filming first.', newMoney: money };
  if (p.testScreening) return { success: false, message: 'Already test-screened.', newMoney: money };
  const cost = 250000;
  if (money < cost) return { success: false, message: `Test screening costs $${cost.toLocaleString()}.`, newMoney: money };
  const score = clamp(Math.round((p.hiddenQuality ?? p.scriptQuality) * 0.65 + p.overallRating * 0.35 + (seededRand(p.id + 'test') * 14 - 7)), 5, 99);
  p.testScreening = { score, band: qualityBand(score), week, year };
  p.buzz = clamp((p.buzz || 10) + (score >= 72 ? 10 : score >= 55 ? 4 : -6), 0, 100);
  if (score < 62) {
    p.pendingDecision = {
      id: uid('dec'), kind: 'TEST_SCREENING', week, year,
      title: `Test audience balked at "${p.title}"`,
      body: `Score ${score}/100. The third act lost the room. Reshoots cost real money and two weeks of buzz — or ship it as-is.`,
      choices: [
        { id: 'reshoot', label: 'Order reshoots', cost: Math.round(p.totalBudget * 0.08), buzzDelta: 4, qualityDelta: 7, moraleDelta: -5, note: 'New ending, tested again in the edit bay.' },
        { id: 'recut', label: 'Recut only', cost: Math.round(p.totalBudget * 0.02), buzzDelta: 0, qualityDelta: 3, moraleDelta: 0, note: 'Tighter second act.' },
        { id: 'ship', label: 'Ship it as-is', cost: 0, buzzDelta: -4, qualityDelta: 0, moraleDelta: 3, note: 'Trust the director.' },
      ],
    };
  }
  addFin(state, { type: 'COST', category: 'TestScreening', projectId: p.id, projectTitle: p.title, amount: cost }, week, year);
  saveStudioState(state);
  return { success: true, message: `Test screening: ${score}/100 (${qualityBand(score)}). ${score < 62 ? 'A decision is waiting on the board.' : 'Word of mouth is building.'}`, newMoney: money - cost };
}

// ---------- Marketing: trailer / poster / P&A / release date ----------
export function launchTrailer(state: PersonalStudioState, projectId: string, cut: 'TEASER' | 'MAIN' | 'FINAL', money: number, week = 1, year = 2026) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || p.stage === 'Development') return { success: false, message: 'No footage yet — trailers come after production starts.', newMoney: money };
  const base = cut === 'TEASER' ? 400000 : cut === 'MAIN' ? 1500000 : 2500000;
  const cost = Math.round(base + p.totalBudget * (cut === 'FINAL' ? 0.02 : 0.01));
  if (money < cost) return { success: false, message: `${cut} trailer costs $${cost.toLocaleString()}.`, newMoney: money };
  const chief = 1 + staffBonus(state, 'MARKETING_CHIEF') * 0.5;
  const qualityPull = ((p.hiddenQuality ?? p.scriptQuality) - 50) / 10; // great footage cuts a great trailer
  const gain = Math.round(((cut === 'TEASER' ? 9 : cut === 'MAIN' ? 17 : 13) + qualityPull) * chief);
  p.trailerCut = cut;
  p.awareness = clamp((p.awareness || 0) + gain, 0, 100);
  p.buzz = clamp((p.buzz || 10) + Math.round(gain / 2), 0, 100);
  p.paSpend = (p.paSpend || 0) + cost;
  addFin(state, { type: 'COST', category: 'P&A', projectId: p.id, projectTitle: p.title, amount: cost }, week, year);
  logEvent(state, `🎞️ ${cut} trailer for "${p.title}" dropped — awareness ${p.awareness}/100.`);
  saveStudioState(state);
  return { success: true, message: `${cut} trailer live. Awareness now ${p.awareness}/100.`, newMoney: money - cost };
}
export function releasePoster(state: PersonalStudioState, projectId: string, style: NonNullable<StudioProject['posterStyle']>, money: number, week = 1, year = 2026) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || p.stage === 'Development') return { success: false, message: 'Posters come once production is real.', newMoney: money };
  const cost = 600000;
  if (money < cost) return { success: false, message: `Poster campaign costs $${cost.toLocaleString()}.`, newMoney: money };
  const starPower = p.cast.filter((c) => c.status === 'ACCEPTED').length;
  const fit = style === 'ENSEMBLE' ? starPower * 2 : style === 'EXPLOSIVE' ? (/Action|Sci-Fi|Fantasy/.test(p.genre) ? 8 : 2) : style === 'MINIMAL' ? (/Drama|Mystery|Romance/.test(p.genre) ? 8 : 3) : 6;
  p.posterStyle = style;
  p.awareness = clamp((p.awareness || 0) + fit, 0, 100);
  p.buzz = clamp((p.buzz || 10) + Math.round(fit / 2), 0, 100);
  p.paSpend = (p.paSpend || 0) + cost;
  addFin(state, { type: 'COST', category: 'P&A', projectId: p.id, projectTitle: p.title, amount: cost }, week, year);
  saveStudioState(state);
  return { success: true, message: `${style} one-sheet is up everywhere. Awareness ${p.awareness}/100.`, newMoney: money - cost };
}
export function spendPA(state: PersonalStudioState, projectId: string, amount: number, money: number, week = 1, year = 2026) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p) return { success: false, message: 'Project not found.', newMoney: money };
  if (amount <= 0 || money < amount) return { success: false, message: 'Not enough cash for that P&A buy.', newMoney: money };
  const chief = 1 + staffBonus(state, 'MARKETING_CHIEF') * 0.4;
  const gain = Math.round(clamp(Math.log10(amount / 100000 + 1) * 14, 2, 30) * chief * (1 - (p.awareness || 0) / 160));
  p.awareness = clamp((p.awareness || 0) + gain, 0, 100);
  p.paSpend = (p.paSpend || 0) + amount;
  p.marketingBudget = (p.marketingBudget || 0) + amount;
  addFin(state, { type: 'COST', category: 'P&A', projectId: p.id, projectTitle: p.title, amount }, week, year);
  saveStudioState(state);
  return { success: true, message: `P&A buy placed (+${gain} awareness → ${p.awareness}/100).`, newMoney: money - amount };
}
export const RELEASE_SLOTS: { id: NonNullable<StudioProject['releaseSlot']>; label: string; mult: number; note: string }[] = [
  { id: 'QUIET', label: 'Quiet corridor', mult: 0.92, note: 'Fewer eyeballs, longer legs' },
  { id: 'SUMMER', label: 'Summer tentpole', mult: 1.22, note: 'Huge opening, brutal competition' },
  { id: 'HOLIDAY', label: 'Holiday corridor', mult: 1.18, note: 'Families + repeat viewing' },
  { id: 'AWARDS', label: 'Awards season', mult: 0.98, note: 'Prestige bump if critics bite' },
  { id: 'COUNTERPROGRAM', label: 'Counterprogram', mult: 1.05, note: 'Open against a rival in another genre' },
];
export function rivalClashFor(state: PersonalStudioState, weekOfYear: number, year: number) {
  for (const r of state.rivals || []) {
    const hit = r.slate.find((s) => s.year === year && Math.abs(s.weekOfYear - weekOfYear) <= 0);
    if (hit) return { rival: r, title: hit.title, genre: hit.genre, strength: hit.strength };
  }
  return null;
}
export function chooseReleaseDate(state: PersonalStudioState, projectId: string, slot: NonNullable<StudioProject['releaseSlot']>, weekOfYear: number, year: number) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p) return { success: false, message: 'Project not found.' };
  p.releaseSlot = slot; p.releaseWeekOfYear = clamp(weekOfYear, 1, 52);
  const clash = rivalClashFor(state, p.releaseWeekOfYear, year);
  p.rivalClash = clash ? `${clash.rival.name}'s "${clash.title}"` : undefined;
  saveStudioState(state);
  return { success: true, message: clash
    ? `Dated week ${p.releaseWeekOfYear} — head-to-head with ${p.rivalClash} (${clash.genre}). ${clash.genre !== p.genre ? 'Different genre: counterprogramming can work.' : 'Same genre: expect a bloodbath.'}`
    : `Dated week ${p.releaseWeekOfYear} (${slot.toLowerCase()}) — corridor is clear of rival tentpoles.` };
}

// ---------- Opening weekend / reviews / rentals ----------
export function computeOpening(state: PersonalStudioState, p: StudioProject, week: number, year: number): string[] {
  if (p.openingWeekend !== undefined) return [];
  const hidden = p.hiddenQuality ?? p.scriptQuality;
  const awareness = p.awareness && p.awareness > 0 ? p.awareness : clamp(18 + p.boost + (p.allocations.distributionMarketing || 0) / 2, 5, 85);
  p.awareness = awareness;
  const castPull = p.cast.filter((c) => c.status === 'ACCEPTED').reduce((a, c) => a + (ACTOR_POOL.find((x) => x.id === c.actorId)?.rating || 40), 0);
  const slot = RELEASE_SLOTS.find((s) => s.id === p.releaseSlot) || RELEASE_SLOTS[0];
  let clashMult = 1;
  const clash = p.releaseWeekOfYear ? rivalClashFor(state, p.releaseWeekOfYear, year) : null;
  if (clash) clashMult = clash.genre === p.genre ? clamp(1 - clash.strength / 220, 0.55, 0.9) : 1.06;
  const riskMult = p.greenlightRisk === 'GAMBLE' ? (hidden >= 65 ? 1.18 : 0.82) : 1;
  const base = Math.max(p.totalBudget, 2000000);
  const demand = (awareness / 55) * (0.55 + (p.buzz || 10) / 90) * (0.6 + hidden / 110) * (1 + castPull / 900);
  const opening = Math.round(base * 0.34 * demand * slot.mult * clashMult * riskMult * (0.85 + seededRand(p.id + 'open') * 0.3));
  p.openingWeekend = opening;
  p.openingTicker = [
    { label: 'Thursday previews', amount: Math.round(opening * 0.09) },
    { label: 'Friday', amount: Math.round(opening * 0.34) },
    { label: 'Saturday', amount: Math.round(opening * 0.37) },
    { label: 'Sunday', amount: Math.round(opening * 0.20) },
  ];
  p.criticScore = clamp(Math.round(hidden * 0.7 + p.overallRating * 0.3 + (seededRand(p.id + 'crit') * 16 - 8) + (p.releaseSlot === 'AWARDS' && hidden >= 72 ? 5 : 0)), 4, 99);
  p.audienceScore = clamp(Math.round(hidden * 0.55 + (p.buzz || 10) * 0.3 + p.overallRating * 0.15 + (seededRand(p.id + 'aud') * 14 - 7)), 5, 99);
  p.cinemaScore = p.audienceScore >= 92 ? 'A+' : p.audienceScore >= 86 ? 'A' : p.audienceScore >= 80 ? 'A-' : p.audienceScore >= 74 ? 'B+' : p.audienceScore >= 67 ? 'B' : p.audienceScore >= 60 ? 'B-' : p.audienceScore >= 52 ? 'C+' : 'C';
  const verdict = p.criticScore >= 80 ? 'a triumph' : p.criticScore >= 65 ? 'a crowd-pleaser with craft' : p.criticScore >= 50 ? 'a mixed bag' : 'a misfire';
  p.reviewQuotes = [
    `"${p.title} is ${verdict}." — critics ${p.criticScore}/100`,
    `Audiences grade it ${p.cinemaScore} (CinemaScore-style exit polling).`,
    clash ? `Opened against ${clash.rival.name}'s "${clash.title}".` : 'Opened in a clear corridor.',
  ];
  p.legsMultiplier = clamp(Math.round((1.7 + (p.audienceScore - 50) / 28 + (p.releaseSlot === 'HOLIDAY' ? 0.5 : p.releaseSlot === 'QUIET' ? 0.4 : 0)) * 10) / 10, 1.4, 4.6);
  p.domesticGross = opening; p.worldwideGross = Math.round(opening * 1.55);
  const prestigeGain = Math.round((p.criticScore >= 80 ? 46 : p.criticScore >= 65 ? 24 : p.criticScore >= 50 ? 8 : -6) + (p.streamingDeal ? p.streamingDeal.prestige / 4 : 0));
  state.prestige = clamp((state.prestige || 0) + prestigeGain, 0, 1000);
  logEvent(state, `🎬 "${p.title}" opened to $${opening.toLocaleString()} (critics ${p.criticScore}, CinemaScore ${p.cinemaScore}).`);
  recomputeStudioValue(state);
  return [
    `🎬 OPENING WEEKEND — "${p.title}": $${opening.toLocaleString()} (Thu previews $${p.openingTicker[0].amount.toLocaleString()} → Sat $${p.openingTicker[2].amount.toLocaleString()}).`,
    `📰 Reviews: critics ${p.criticScore}/100 · audiences ${p.audienceScore}/100 · CinemaScore ${p.cinemaScore}. Legs projected ×${p.legsMultiplier}.`,
  ];
}

// ---------- Franchises ----------
export function franchiseEligibility(state: PersonalStudioState, projectId: string) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || p.status !== 'COMPLETED') return { eligible: false, reason: 'Finish and release it first.' };
  const earned = state.financials.filter((f) => f.projectId === p.id && f.type === 'INCOME').reduce((a, f) => a + f.amount, 0);
  const multiple = p.totalBudget > 0 ? earned / p.totalBudget : 0;
  if (multiple < 1.4) return { eligible: false, reason: `Earned ×${multiple.toFixed(1)} its budget — franchises need ×1.4 banked.` };
  return { eligible: true, reason: `Banked ×${multiple.toFixed(1)} — the IP is real.`, multiple };
}
export function createFranchiseProject(state: PersonalStudioState, projectId: string, kind: 'SEQUEL' | 'SPINOFF' | 'UNIVERSE', money: number, week = 1, year = 2026) {
  const src = state.projects.find((x) => x.id === projectId);
  const elig = franchiseEligibility(state, projectId);
  if (!src || !elig.eligible) return { success: false, message: elig.reason, newMoney: money };
  const architect = staffBonus(state, 'FRANCHISE_ARCHITECT');
  const fatigue = kind === 'SEQUEL' ? (src.renewalCount + 1) * 4 : kind === 'SPINOFF' ? 2 : 5;
  const devCost = Math.round(src.totalBudget * (kind === 'UNIVERSE' ? 0.12 : 0.07));
  if (money < devCost) return { success: false, message: `Franchise development costs $${devCost.toLocaleString()}.`, newMoney: money };
  const baseTitle = src.title.replace(/\s*\(Part \d+[^)]*\)$/, '').replace(/:\s*Season \d+$/, '');
  const title = kind === 'SEQUEL' ? `${baseTitle} ${src.renewalCount + 2}` : kind === 'SPINOFF' ? `${baseTitle}: Origins` : `${baseTitle} Universe`;
  const hidden = clamp(Math.round((src.hiddenQuality ?? src.scriptQuality) - fatigue + architect * 8 + (seededRand(src.id + kind + Date.now()) * 10 - 5)), 5, 99);
  const proj: StudioProject = {
    ...src, id: uid('proj'), title, stage: 'Development', status: 'ACTIVE',
    totalBudget: 0, allocations: { principalCast: 25, distributionMarketing: 25, postProduction: 25, locationSet: 25 },
    cast: [], locations: [], distributionWeeksElapsed: 0, releaseWeeksElapsed: 0, marketingBudget: 0,
    networkPitchPcts: {}, bids: [], auctionBids: undefined, streamingDeal: undefined,
    renewalCount: kind === 'SEQUEL' ? src.renewalCount + 1 : src.renewalCount,
    renewedFromId: src.id, franchiseId: src.franchiseId || src.id, franchiseKind: kind,
    hiddenQuality: hidden, scriptQuality: clamp(Math.round(hidden + (seededRand(title) * 16 - 8)), 5, 99),
    buzz: clamp(30 + Math.round((src.audienceScore || 50) / 3), 0, 100), awareness: 18, morale: 72,
    rewritePasses: 0, greenlit: false, testScreening: undefined, trailerCut: undefined, posterStyle: undefined,
    paSpend: 0, releaseSlot: undefined, releaseWeekOfYear: undefined, rivalClash: undefined,
    openingWeekend: undefined, openingTicker: undefined, criticScore: undefined, audienceScore: undefined,
    cinemaScore: undefined, reviewQuotes: undefined, domesticGross: 0, worldwideGross: 0, rentalsEarned: 0,
    pendingDecision: undefined, dramaLog: [], finance: undefined, ipValue: src.ipValue || 0,
    description: kind === 'UNIVERSE' ? `A shared-universe chapter spun out of ${baseTitle}.` : kind === 'SPINOFF' ? `A spin-off following the breakout thread of ${baseTitle}.` : `The next chapter of ${baseTitle}.`,
  };
  proj.ratings = { castCrew: 0, directing: 0, editingSoundVfx: 0, equipment: 0, locationSet: 0, screenplay: proj.scriptQuality };
  proj.overallRating = proj.scriptQuality;
  state.projects.unshift(proj);
  addFin(state, { type: 'COST', category: 'Franchise', projectId: proj.id, projectTitle: title, amount: devCost }, week, year);
  logEvent(state, `🌌 Franchise move: "${title}" (${kind.toLowerCase()}) enters Development with built-in awareness.`);
  saveStudioState(state);
  return { success: true, message: `"${title}" is in Development — fans already know the name (awareness 18).`, newMoney: money - devCost, project: proj };
}

// ---------- Talent incubator ----------
const UNKNOWN_NAMES = ['June Park', 'Silas Adeyemi', 'Marta Kowalski', 'Devon Ash', 'Ines Duarte', 'Kofi Mensah', 'Alba Ferrer', 'Ruth Callahan', 'Emil Varga', 'Tara Quinn', 'Omar Haddad', 'Liv Sorensen', 'Cruz Medina', 'Ana Petrova', 'Ben Osei', 'Mia Lindgren'];
export function incubatorCandidates(state: PersonalStudioState, week: number, year: number) {
  const scout = staffBonus(state, 'TALENT_SCOUT');
  const signed = new Set((state.incubator || []).map((t) => t.name));
  return UNKNOWN_NAMES.filter((n) => !signed.has(n)).slice(0, 9).map((name, i) => {
    const rating = Math.round(24 + seededRand(name + year + Math.floor(week / 6)) * 34 + scout * 10);
    const potential = clamp(Math.round(rating + 18 + seededRand(name + 'pot') * 38), rating, 99);
    return {
      id: `inc_${name.replace(/\W/g, '')}`, name,
      craft: (['ACTOR', 'DIRECTOR', 'WRITER'] as const)[i % 3],
      rating, potential,
      scoutGrade: potential >= 88 ? 'Generational?' : potential >= 76 ? 'Breakout upside' : potential >= 64 ? 'Real promise' : 'Long shot',
      weeklyRetainer: Math.round(4000 + rating * 220),
    };
  });
}
export function signIncubator(state: PersonalStudioState, candidateId: string, week: number, year: number) {
  const c = incubatorCandidates(state, week, year).find((x) => x.id === candidateId);
  if (!c) return { success: false, message: 'That unknown just signed elsewhere.' };
  if ((state.incubator || []).filter((t) => !t.poached).length >= 3 + (state.lotTier || 1) * 2) return { success: false, message: 'Incubator is full for your lot size.' };
  state.incubator = [...(state.incubator || []), { id: c.id, name: c.name, craft: c.craft, rating: c.rating, potential: c.potential, weeklyRetainer: c.weeklyRetainer, signedWeek: week, signedYear: year, breakout: false }];
  logEvent(state, `🌱 Incubator signed unknown ${c.craft.toLowerCase()} ${c.name} (${c.scoutGrade.toLowerCase()}, $${c.weeklyRetainer.toLocaleString()}/wk).`);
  saveStudioState(state);
  return { success: true, message: `${c.name} signed cheap. Develop them before a rival notices.` };
}
export function attachIncubator(state: PersonalStudioState, projectId: string, talentId: string) {
  const p = state.projects.find((x) => x.id === projectId);
  const t = (state.incubator || []).find((x) => x.id === talentId && !x.poached);
  if (!p || !t) return { success: false, message: 'Project or talent not found.' };
  p.incubatorCastIds = [...new Set([...(p.incubatorCastIds || []), talentId])];
  p.buzz = clamp((p.buzz || 10) + 3, 0, 100);
  saveStudioState(state);
  return { success: true, message: `${t.name} attached to "${p.title}" — a breakout here changes both careers.` };
}

// ---------- Studio wars: bidding + poaching ----------
export function scriptRivalInterest(state: PersonalStudioState, scriptId: string) {
  const script = SCRIPT_POOL.find((s) => s.id === scriptId);
  if (!script || !(state.rivals || []).length) return null;
  const rival = (state.rivals || [])[Math.floor(seededRand(scriptId + 'rival') * (state.rivals || []).length)];
  const heat = seededRand(scriptId + 'heat' + script.qualityRating);
  if (heat < 0.45) return null;
  const premium = Math.round(script.askingPrice * (0.12 + rival.aggression / 300));
  return { rival: rival.name, premium, effectivePrice: script.askingPrice + premium };
}

// ---------- Streaming auction: money vs prestige ----------
export interface AuctionPlatform { name: string; logoUrl?: string; subscriberBase?: number; reputation?: number; genrePrefs?: string[] }
export function runStreamingAuction(state: PersonalStudioState, projectId: string, platforms: AuctionPlatform[]) {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || p.stage === 'Development' || p.stage === 'Production') return { success: false, message: 'Streamers bid on a finished cut (Distribution onward).' };
  if (p.streamingDeal) return { success: false, message: `Already sold to ${p.streamingDeal.platform}.` };
  const hidden = p.hiddenQuality ?? p.scriptQuality;
  const value = Math.max(p.totalBudget, 2000000) * (0.35 + hidden / 90) * (0.7 + (p.awareness || 20) / 90);
  p.auctionBids = platforms.map((pl) => {
    const subs = pl.subscriberBase || 50000000;
    const rep = pl.reputation || 70;
    const genreFit = (pl.genrePrefs || []).some((g) => p.genre.includes(g) || g.includes(p.genre.split(' ')[0])) ? 1.18 : 0.92;
    const cashWeight = clamp(subs / 300000000, 0.25, 1); // giants pay cash
    const prestige = clamp(Math.round(rep * 0.8 + (hidden >= 75 ? 14 : 0) + seededRand(pl.name + p.id) * 10 - cashWeight * 12), 5, 99);
    const cash = Math.round(value * (0.35 + cashWeight * 0.85) * genreFit * (0.85 + seededRand(p.id + pl.name) * 0.35));
    return {
      platform: pl.name, logoUrl: pl.logoUrl, cash, prestige,
      termYears: cashWeight > 0.7 ? 7 : 4,
      marketingCommitment: Math.round(cash * (prestige >= 75 ? 0.22 : 0.12)),
      note: prestige >= 78 ? 'Awards-season home, curated push' : cashWeight > 0.7 ? 'Big cheque, homepage for a weekend' : 'Solid home, genre shelf',
    };
  }).sort((a, b) => b.cash - a.cash);
  saveStudioState(state);
  const topCash = p.auctionBids[0];
  const topPrestige = [...p.auctionBids].sort((a, b) => b.prestige - a.prestige)[0];
  return { success: true, message: `Auction live: ${topCash.platform} leads on cash ($${topCash.cash.toLocaleString()}); ${topPrestige.platform} leads on prestige (${topPrestige.prestige}). Pick your poison.` };
}
export function acceptAuctionBid(state: PersonalStudioState, projectId: string, platform: string, week = 1, year = 2026) {
  const p = state.projects.find((x) => x.id === projectId);
  const bid = p?.auctionBids?.find((b) => b.platform === platform);
  if (!p || !bid) return { success: false, message: 'Bid not found — run the auction first.', moneyDelta: 0 };
  if (p.streamingDeal) return { success: false, message: 'Already sold.', moneyDelta: 0 };
  p.streamingDeal = { platform: bid.platform, cash: bid.cash, prestige: bid.prestige, termYears: bid.termYears };
  p.winningNetwork = bid.platform;
  p.awareness = clamp((p.awareness || 0) + Math.round(bid.marketingCommitment / Math.max(1, p.totalBudget) * 60), 0, 100);
  state.prestige = clamp((state.prestige || 0) + Math.round(bid.prestige / 3), 0, 1000);
  addFin(state, { type: 'INCOME', category: 'Streaming', projectId: p.id, projectTitle: p.title, amount: bid.cash }, week, year);
  logEvent(state, `📺 "${p.title}" sold to ${bid.platform} for $${bid.cash.toLocaleString()} (${bid.termYears}-yr term, prestige ${bid.prestige}).`);
  recomputeStudioValue(state); saveStudioState(state);
  return { success: true, message: `Sold to ${bid.platform}: +$${bid.cash.toLocaleString()} and a ${bid.prestige}-prestige home.`, moneyDelta: bid.cash };
}

// ---------- Finance / bankruptcy ----------
export function financeMixCost(budget: number, mix: NonNullable<StudioProject['finance']>) {
  const equity = Math.round(budget * mix.equityPct / 100);
  const debt = Math.round(budget * mix.debtPct / 100);
  const incentive = Math.round(budget * mix.incentivePct / 100);
  const presale = Math.round(budget * mix.presalePct / 100);
  return { equity, debt, incentive, presale, cashDueNow: equity };
}
export function defaultFinanceMix(state: PersonalStudioState): NonNullable<StudioProject['finance']> {
  const cfo = staffBonus(state, 'CFO');
  return { equityPct: 55, debtPct: 25, incentivePct: 12, presalePct: 8, debtOwed: 0, interestRate: Math.round((11 - cfo * 4) * 10) / 10 };
}
export function studioHealth(state: PersonalStudioState, playerMoney: number) {
  const oh = weeklyOverhead(state);
  const commitments = (state.debtOwed || 0) + oh.total * 6 + state.projects.filter((p) => p.status === 'ACTIVE' && p.stage === 'Production').reduce((a, p) => a + p.totalBudget * 0.15, 0);
  const runwayWeeks = oh.total > 0 ? Math.floor(Math.max(0, playerMoney) / oh.total) : 999;
  const risk = playerMoney < 0 ? 'INSOLVENT' : commitments > playerMoney * 1.6 ? 'HIGH' : commitments > playerMoney * 0.9 ? 'WATCH' : 'HEALTHY';
  return { overhead: oh, commitments: Math.round(commitments), runwayWeeks, risk, debtOwed: state.debtOwed || 0 };
}

// ---------- Weekly decisions (set drama / casting / poach) ----------
const DRAMA_BEATS = [
  { title: 'Lead actor wants script changes', body: 'Your lead is rewriting scenes at 2am and the director is fuming. The trades will hear about this either way.' },
  { title: 'Weather kills the location week', body: 'Storms shut the exterior unit. Every idle day burns money; moving to stage costs more but keeps the schedule.' },
  { title: 'Co-stars are not speaking', body: 'Chemistry reads ice-cold on camera. A mediator, a rewrite separating them, or let the tension play.' },
  { title: 'Stunt went wrong (nobody hurt)', body: 'Footage leaked. It looks spectacular and terrifying. Lean in or bury it.' },
  { title: 'Director is shooting coverage nobody asked for', body: 'Beautiful, endless takes. The schedule slips a day every day.' },
  { title: 'A supporting player is stealing every scene', body: 'Dailies are electric around a name nobody knew last month. Expand the role?' },
];
export function maybeGenerateDrama(state: PersonalStudioState, p: StudioProject, week: number, year: number): string | null {
  if (p.stage !== 'Production' || p.pendingDecision) return null;
  if (seededRand(p.id + 'drama' + week + year) > 0.55) return null;
  const beat = DRAMA_BEATS[Math.floor(seededRand(p.id + 'beat' + week) * DRAMA_BEATS.length)];
  const head = staffBonus(state, 'HEAD_OF_PRODUCTION');
  const scale = Math.max(150000, Math.round(p.totalBudget * 0.015));
  p.pendingDecision = {
    id: uid('dec'), kind: beat.title.includes('supporting') || beat.title.includes('Co-stars') ? 'CASTING' : 'SET_DRAMA',
    title: `"${p.title}": ${beat.title}`, body: beat.body, week, year,
    choices: [
      { id: 'pay', label: 'Spend to fix it properly', cost: Math.round(scale * (1 - head * 0.3)), buzzDelta: 3, qualityDelta: 3, moraleDelta: 8, note: 'Crew exhales. Schedule holds.' },
      { id: 'spin', label: 'Lean into the story', cost: Math.round(scale * 0.25), buzzDelta: 9, qualityDelta: -1, moraleDelta: -4, note: 'Press eats it up; set stays tense.' },
      { id: 'ignore', label: 'Do nothing', cost: 0, buzzDelta: -3, qualityDelta: -3, moraleDelta: -9, note: 'It festers quietly.' },
    ],
  };
  return `🎭 Set drama on "${p.title}": ${beat.title} — decision waiting on the board.`;
}
export function resolveDecision(state: PersonalStudioState, projectId: string | null, choiceId: string, money: number, week = 1, year = 2026) {
  const holder: any = projectId ? state.projects.find((p) => p.id === projectId) : state;
  const dec: StudioDecision | undefined = projectId ? holder?.pendingDecision : state.pendingStudioDecision;
  if (!dec) return { success: false, message: 'No decision waiting.', newMoney: money };
  const choice = dec.choices.find((c) => c.id === choiceId);
  if (!choice) return { success: false, message: 'Choice not found.', newMoney: money };
  if (money < choice.cost) return { success: false, message: `That costs $${choice.cost.toLocaleString()} — you don't have it.`, newMoney: money };
  if (projectId && holder) {
    const p = holder as StudioProject;
    p.buzz = clamp((p.buzz || 10) + choice.buzzDelta, 0, 100);
    p.hiddenQuality = clamp((p.hiddenQuality ?? p.scriptQuality) + choice.qualityDelta, 5, 99);
    p.morale = clamp((p.morale ?? 70) + choice.moraleDelta, 0, 100);
    if (dec.kind === 'TEST_SCREENING' && choice.id === 'reshoot' && p.testScreening) p.testScreening.reshootsDone = true;
    p.dramaLog = [`${dec.title} → ${choice.label}. ${choice.note}`, ...(p.dramaLog || [])].slice(0, 20);
    p.pendingDecision = undefined;
    if (choice.cost > 0) addFin(state, { type: 'COST', category: 'Production', projectId: p.id, projectTitle: p.title, amount: choice.cost }, week, year);
  } else {
    // Studio-level: poach defence. Paying keeps them; ignoring loses the named person.
    if (choice.id === 'match') {
      logEvent(state, `🛡️ Poach blocked: ${dec.title}`);
      (state.staff || []).forEach((s) => { if (dec.body.includes(s.name)) s.loyalty = clamp(s.loyalty + 18, 0, 100); });
      if (choice.cost > 0) addFin(state, { type: 'COST', category: 'Retention', amount: choice.cost }, week, year);
    } else {
      const staffHit = (state.staff || []).find((s) => dec.body.includes(s.name));
      const talentHit = (state.incubator || []).find((t) => dec.body.includes(t.name));
      if (staffHit) state.staff = (state.staff || []).filter((s) => s.id !== staffHit.id);
      if (talentHit) talentHit.poached = true;
      logEvent(state, `💼 Poached: ${dec.body}`);
    }
    state.pendingStudioDecision = undefined;
  }
  saveStudioState(state);
  return { success: true, message: `${choice.label}. ${choice.note}`, newMoney: money - choice.cost };
}

// ---------- Roadmap 9: rebate compliance + bridge ----------
export function setRebateCompliance(state: PersonalStudioState, projectId: string, localCrewPct: number, culturalPoints: number, money: number, week = 1, year = 2026) {
  const proj = state.projects.find((p) => p.id === projectId);
  if (!proj) return { success: false, message: 'Project not found.', newMoney: money };
  if (proj.stage !== 'Production' && proj.stage !== 'Development') return { success: false, message: 'Compliance is set before wrap — this shoot already wrapped.', newMoney: money };
  const crew = Math.max(0, Math.min(100, Math.round(localCrewPct)));
  const culture = Math.max(0, Math.min(31, Math.round(culturalPoints)));
  const newCost = complianceCost(proj.totalBudget, crew, culture);
  const oldCost = complianceCost(proj.totalBudget, proj.localCrewPct ?? 50, proj.culturalPoints ?? 0);
  const delta = Math.max(0, newCost - oldCost);
  if (money < delta) return { success: false, message: `Local crew/cultural compliance costs $${delta.toLocaleString()} more — you don't have it.`, newMoney: money };
  proj.localCrewPct = crew; proj.culturalPoints = culture;
  if (delta > 0) addFin(state, { type: 'COST', category: 'RebateCompliance', projectId: proj.id, projectTitle: proj.title, amount: delta }, week, year);
  // Refresh estimates with new compliance
  state.rebateClaims = state.rebateClaims || [];
  if (proj.locations.length && proj.totalBudget > 0) {
    for (const c of estimateClaims(proj, week, year)) {
      const ex = state.rebateClaims.find((x) => x.id === c.id);
      if (!ex) state.rebateClaims.unshift(c);
      else if (ex.status === 'ESTIMATED' || ex.status === 'INELIGIBLE') Object.assign(ex, c);
    }
  }
  saveStudioState(state);
  const est = (state.rebateClaims || []).filter((c) => c.projectId === proj.id && c.status === 'ESTIMATED').reduce((a, c) => a + c.estimatedAmount, 0);
  return { success: true, message: `Compliance set: ${crew}% local crew, ${culture} cultural points${delta ? ` (-$${delta.toLocaleString()})` : ''}. Estimated rebate $${est.toLocaleString()} if locations qualify.`, newMoney: money - delta };
}

export function bridgeRebateClaim(state: PersonalStudioState, claimId: string, week = 1, year = 2026) {
  const r = takeBridgeLoan(state, claimId, week, year);
  if (r.success) {
    const claim = (state.rebateClaims || []).find((c) => c.id === claimId);
    addFin(state, { type: 'INCOME', category: 'BridgeLoan', projectId: claim?.projectId, projectTitle: claim?.projectTitle, amount: r.moneyDelta }, week, year);
    logEvent(state, r.message);
    saveStudioState(state);
  }
  return r;
}
export { pendingRebateTotal as pendingRebates };
