import {
  ACTOR_POOL, LOCATION_CATALOG, LOCATION_POOL, STUDIO_TIERS, STUDIO_UNLOCK,
  MIN_CAST_FEE, MAX_CAST_FEE, castFeeForRating, canUnlockStudio,
  validateStudioDescription, countStudioDescriptionWords, locationInfo,
  defaultStudioState, unlockStudio, buyScript, startDevelopment,
  setBudgetAndToProduction, submitCastOffer, toggleLocation, startFilming,
  computeProjectRatings, studioTierInfo,
} from '../src/services/personalStudioEngine';
import { readFileSync, existsSync } from 'fs';

const store: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };

// Unlock: late but reachable under fame rebalance
ok(STUDIO_UNLOCK.fameXp === 1200 && STUDIO_UNLOCK.principalRoles === 20 && STUDIO_UNLOCK.moviesReleased === 15 && STUDIO_UNLOCK.cash === 50_000_000, 'unlock gate 1200/20/15/$50M');
const base: any = { principalRolesCount: 20, fameXp: 1200, moviesCompleted: 15, money: 50_000_000 };
ok(canUnlockStudio(base), 'eligible at exact gate');
ok(!canUnlockStudio({ ...base, fameXp: 1199 }), 'not eligible below fame gate');
ok(!canUnlockStudio({ principalRolesCount: 0, fameXp: 8, moviesCompleted: 0, money: 3750 }), 'fresh player locked (not early)');

// Description enforced 50-70 words
const words = (n: number) => Array.from({ length: n }, (_, i) => 'word' + i).join(' ');
ok(countStudioDescriptionWords('') === 0 && !validateStudioDescription('').valid, 'empty description rejected');
ok(!validateStudioDescription(words(49)).valid, '49 words rejected');
ok(validateStudioDescription(words(50)).valid && validateStudioDescription(words(70)).valid, '50 and 70 words accepted');
ok(!validateStudioDescription(words(71)).valid, '71 words rejected');

// Casting market: ratings 15-100, fees $5M-$120M, deterministic
ok(ACTOR_POOL.length === 52, '52 NPC actors');
ok(ACTOR_POOL.every((a) => a.rating >= 15 && a.rating <= 100), 'all ratings 15-100');
ok(Math.min(...ACTOR_POOL.map((a) => a.rating)) <= 20 && Math.max(...ACTOR_POOL.map((a) => a.rating)) >= 95, 'rating spread reaches both ends');
ok(ACTOR_POOL.every((a) => a.baseFee >= MIN_CAST_FEE && a.baseFee <= MAX_CAST_FEE), 'all fees $5M-$120M');
ok(castFeeForRating(15) === 5_000_000 && castFeeForRating(100) === 120_000_000, 'fee curve endpoints exact');
ok(castFeeForRating(90) > castFeeForRating(50) && castFeeForRating(50) > castFeeForRating(20), 'fee rises with rating');
const top = [...ACTOR_POOL].sort((a, b) => b.rating - a.rating)[0];
const bottom = [...ACTOR_POOL].sort((a, b) => a.rating - b.rating)[0];
ok(top.baseFee > bottom.baseFee * 5, 'superstar asks far more than character actor');

// Portraits: offline, gender-matched, files exist, no hotlinks
ok(ACTOR_POOL.every((a) => a.imageUrl.startsWith('/assets/relationships/')), 'portraits are local paths');
ok(ACTOR_POOL.every((a) => a.imageUrl.includes(a.gender === 'F' ? 'female-' : 'male-')), 'portrait gender matches NPC');
ok(ACTOR_POOL.every((a) => existsSync('public' + a.imageUrl)), 'portrait files bundled offline');
const engineSrc = readFileSync('src/services/personalStudioEngine.ts', 'utf8');
ok(!engineSrc.includes('unsplash') && !engineSrc.includes('images.unsplash'), 'no Unsplash hotlinks in studio engine');

// Locations: 25 rated hubs with rates
ok(LOCATION_CATALOG.length === 25 && LOCATION_POOL.length === 25, '25 filming locations');
ok(LOCATION_CATALOG.every((l) => l.rating >= 50 && l.rating <= 100 && l.weeklyRate > 0 && l.vibe.length > 5), 'every location rated with weekly rate + vibe');
ok(new Set(LOCATION_POOL).size === 25, 'location names unique');
ok(locationInfo('Los Angeles, USA')?.rating === 96 && locationInfo('Nowhere, Mars') === null, 'locationInfo lookup');

// Unified tiers
ok(STUDIO_TIERS.map((t) => t.name).join(',') === 'Indie,Rising Indie,Mini-Major,Major', 'one tier naming system');
const st = defaultStudioState();
unlockStudio(st, 'Rising Pictures', words(55), 1, 2028);
ok(studioTierInfo(st).name === 'Indie' && studioTierInfo(st).lot.lotName.includes('Culver'), 'fresh studio is Indie on rented stage');

// Pipeline: script -> development -> production -> casting/locations -> distribution
let money = 900_000_000;
const bought = buyScript(st, 'sc_3', money, 1, 2028); money = bought.newMoney;
ok(bought.success, 'script bought (bidding price if rival interested)');
const dev = startDevelopment(st, 'sc_3', 'Lena Cross');
ok(dev.success && dev.project?.stage === 'Development', 'development stage');
const proj = dev.project!;
const bud = setBudgetAndToProduction(st, proj.id, 150_000_000, { principalCast: 40, distributionMarketing: 20, postProduction: 20, locationSet: 20 }, 1, 2028);
ok(bud.success && proj.stage === 'Production', 'production stage after budget');
ok(!submitCastOffer(st, proj.id, bottom.id, 'Lead', 1_000_000, 0).success, 'offer below $5M floor rejected');
ok(!submitCastOffer(st, proj.id, top.id, 'Lead', 200_000_000, 0).success, 'offer above $120M ceiling rejected');
ok(submitCastOffer(st, proj.id, top.id, 'Lead', Math.min(MAX_CAST_FEE, top.baseFee), 2).success, 'superstar offer inside scale accepted for negotiation');
ok(toggleLocation(proj, 'Los Angeles, USA', 60).success && toggleLocation(proj, 'Prague, Czechia', 40).success, 'two rated locations chosen');
const ratings = computeProjectRatings(proj, st);
ok(ratings.locationSet > 50, 'location rating feeds project rating');
proj.cast.forEach((c) => { c.status = 'ACCEPTED'; });
ok(startFilming(st, proj.id, 2, 2028).success && proj.stage === 'Distribution', 'filming wraps into distribution');

console.log(`\nroadmap3-6: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
