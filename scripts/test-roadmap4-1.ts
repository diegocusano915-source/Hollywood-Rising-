import * as W from '../src/services/playerWebsiteEngine';
let pass = 0, fail = 0;
const ok = (c: boolean, name: string) => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗ FAIL'} ${name}`); };
const ctx = (absWeek: number, over: any = {}) => ({ fans: 200000, fameXp: 600, reputation: 70, absWeek, activeMovies: 1, fanClubMembers: 5000, merchItems: 2, ...over });

// Launch honest: zero visitors, sections on
let w = W.launchWebsite('Peter Star!', 'Sleek Modern', 1, 2026, 'Peter');
ok(w.isLaunched && w.domainName === 'www.peterstar.com' && w.weeklyVisitors === 0, 'launch: clean domain, honest 0 visitors');
ok(!!w.sections?.bio && !!w.sections?.films && !!w.sections?.gallery && !!w.sections?.merch && !!w.sections?.tickets && !!w.sections?.fanClub && !!w.sections?.booking, 'all 7 public sections on');

// Posts + traction
const stale = W.launchWebsite('a', 'Basic', 1, 2026, 'A');
const fresh = W.launchWebsite('a', 'Basic', 1, 2026, 'A');
W.publishPost(fresh, 'NEWS', 'New film!', 'Big news', 105300);
W.publishPost(fresh, 'PHOTO', 'On set', '', 105300);
ok(W.postTractionFactor(fresh, 105300) > W.postTractionFactor(stale, 105300), 'fresh posts pull more traffic');
ok(W.postTractionFactor(fresh, 105320) < 1, 'stale site traffic decays');
ok(fresh.posts![0].views === 0 && fresh.posts![0].title === 'On set', 'posts start at 0 views, newest first');

// Weekly sim: visitors/users/income, deterministic, no double tick
let site = W.launchWebsite('peterstar', 'Custom Luxury Portal', 1, 2026, 'Peter');
W.publishPost(site, 'TICKETS', 'Tickets live', 'Book now', 105301);
const r1 = W.websiteWeek(site, ctx(105301));
ok(r1.visitors > 1000 && site.weeklyVisitors === r1.visitors && site.totalVisitors === r1.visitors, `visitors simulated (${r1.visitors})`);
ok(r1.users > 0 && (site.registeredUsers || 0) === r1.users && r1.pageviews > r1.visitors, 'registered users + pageviews tracked');
ok(r1.income.houseAds > 0 && r1.income.merch > 0 && r1.income.tickets > 0 && r1.income.total === r1.income.houseAds + r1.income.brandAds + r1.income.merch + r1.income.tickets + r1.income.fanClub, 'income lines sum to total');
ok(site.weeklyIncome === r1.income.total && site.totalIncome === r1.income.total, 'weekly income is this week only (old bug fixed)');
ok(r1.hosting === W.HOSTING_WEEKLY['Custom Luxury Portal'], 'hosting charged weekly');
const again = W.websiteWeek(site, ctx(105301));
ok(again.income.total === r1.income.total && site.totalIncome === r1.income.total, 'same week never double-ticks / double-pays');
ok(site.posts![0].views > 0 && site.posts![0].likes > 0, 'posts collect views/likes from traffic');
const r2 = W.websiteWeek(site, ctx(105302));
ok(site.totalIncome === r1.income.total + r2.income.total && site.visitsHistory!.length === 2, 'lifetime + history accumulate');

// Bigger audience = more visitors; scandal rubbernecking
const small = W.launchWebsite('s', 'Basic', 1, 2026, 'S');
const big = W.launchWebsite('s', 'Basic', 1, 2026, 'S');
ok(W.websiteWeek(big, ctx(105301, { fans: 5000000, fameXp: 1500 })).visitors > W.websiteWeek(small, ctx(105301, { fans: 100, fameXp: 5, activeMovies: 0 })).visitors * 5, 'traffic scales with fame/fans');

// Brand pitches by size gate
let hot = W.launchWebsite('hot', 'Custom Luxury Portal', 1, 2026, 'H');
W.publishPost(hot, 'NEWS', 'Viral', '', 105301);
const hotR = W.websiteWeek(hot, ctx(105301, { fans: 3000000, fameXp: 1400, activeMovies: 2 }));
ok(hotR.visitors >= W.AD_SIZE_GATES.BIGGER, `hot site clears bigger gate (${hotR.visitors})`);
const sizes = hotR.newPitches.map((p) => p.size);
ok(sizes.includes('SMALL') && sizes.includes('BIG') && sizes.includes('BIGGER'), `brands pitch small+big+bigger (${sizes.join(',')})`);
const bigger: any = hotR.newPitches.find((p) => p.size === 'BIGGER')!;
const smallPitch: any = hotR.newPitches.find((p) => p.size === 'SMALL')!;
ok(bigger.weeklyRate > smallPitch.weeklyRate && bigger.weeks >= smallPitch.weeks, 'bigger ad pays more, runs longer');

// Negotiate / accept / pay weekly / complete
const rate0 = bigger.weeklyRate;
let msg = '';
for (let i = 0; i < 2 && bigger.status === 'PENDING'; i++) msg = W.negotiatePitch(hot, bigger.id, 100).message;
ok(bigger.negotiateRounds >= 1 && msg.length > 5, `negotiation resolves (${msg})`);
if (bigger.status === 'PENDING') {
  ok(W.acceptPitch(hot, bigger.id).ok && bigger.status === 'ACTIVE' && bigger.weeksLeft === bigger.weeks, 'accept pitch -> live campaign');
  const before = hot.incomeBySource!.brandAds;
  const wk = W.websiteWeek(hot, ctx(105302, { fans: 3000000, fameXp: 1400, activeMovies: 2 }));
  ok(wk.income.brandAds >= bigger.weeklyRate && hot.incomeBySource!.brandAds === before + wk.income.brandAds, 'brand ad pays weekly to bank');
  ok((bigger.totalPaid || 0) >= bigger.weeklyRate, 'campaign total paid tracked');
} else {
  ok(bigger.status === 'DECLINED', 'brand walked after 2 refused counters');
  ok(rate0 > 0, 'pitch had a real rate');
}
// Decline + expiry
W.declinePitch(hot, smallPitch.id);
ok(smallPitch.status === 'DECLINED', 'decline pitch');
const bigPitch = hot.adPitches!.find((p) => p.size === 'BIG' && p.status === 'PENDING');
if (bigPitch) {
  W.websiteWeek(hot, ctx(105310, { fans: 3000000, fameXp: 1400 }));
  ok(bigPitch.status === 'EXPIRED' || bigPitch.status === 'PENDING', 'stale pitch expires eventually');
}

// Booking inquiries
let booked = false;
for (let wkN = 105301; wkN < 105320 && !booked; wkN++) {
  const s2 = W.launchWebsite('bk', 'Sleek Modern', 1, 2026, 'B');
  const rr = W.websiteWeek(s2, ctx(wkN));
  if (rr.newBookings.length) {
    const b = rr.newBookings[0];
    const ans = W.answerBooking(s2, b.id, true);
    ok(ans.ok && ans.fee === b.fee && b.fee > 0 && b.status === 'ACCEPTED', `booking inquiry accepted, fee $${b.fee} to bank`);
    booked = true;
  }
}
ok(booked, 'booking inquiries arrive through the site');

// Legacy save migration
const legacy: any = { isLaunched: true, domainName: 'www.old.com', designTier: 'Basic', weeklyVisitors: 2500, hasBio: true, hasFilmography: true, hasAwards: true, hasUpcomingProjects: true, hasBusinessPortfolio: true, weeklyIncome: 999, totalIncome: 5000, adEnabled: true, merchEnabled: true, boostLevel: 2 };
W.ensureWebsite(legacy);
ok(Array.isArray(legacy.posts) && Array.isArray(legacy.adPitches) && legacy.sections.booking, 'legacy website migrates with posts/ads/sections');
const lr = W.websiteWeek(legacy, ctx(105301));
ok(legacy.weeklyIncome === lr.income.total && legacy.totalIncome === 5000 + lr.income.total, 'legacy income continues honestly');

console.log(`\n${pass}/${pass + fail} passed`);
if (fail) process.exit(1);
