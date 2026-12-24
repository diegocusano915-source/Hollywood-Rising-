/**
 * HOLLYWOOD RISING — Roadmap 4 #1 Player Website engine (pure, offline).
 * The player's own public site inside the game: bio / films / gallery /
 * merch / tickets / fan club / booking, player posts, and an offline
 * simulation of visitors & traction driven by real fame/fans/posts.
 * Admin side (player-only): users, visitors, income by source.
 * Brands pitch ad space — small / big / bigger — as traffic grows;
 * the player negotiates, accepts or declines. All money to the bank.
 */
import type { WebsiteState, WebsitePost, WebsitePostKind, WebsiteAdPitch, WebsiteAdSize, WebsiteBookingInquiry, WebsiteIncomeBreakdown } from '../types/representation';
import { seededRng } from './empireRealisticService';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const zeroIncome = (): WebsiteIncomeBreakdown => ({ houseAds: 0, brandAds: 0, merch: 0, tickets: 0, fanClub: 0, total: 0 });

export const LAUNCH_COSTS = { Basic: 2500, 'Sleek Modern': 7500, 'Custom Luxury Portal': 20000 } as const;
export const HOSTING_WEEKLY = { Basic: 40, 'Sleek Modern': 120, 'Custom Luxury Portal': 350 } as const;
export const DESIGN_MULT = { Basic: 1, 'Sleek Modern': 1.35, 'Custom Luxury Portal': 1.8 } as const;
/** Weekly visitors needed before brands of each size come pitching. */
export const AD_SIZE_GATES: Record<WebsiteAdSize, number> = { SMALL: 1000, BIG: 10000, BIGGER: 50000 };
export const AD_SLOTS: Record<WebsiteAdSize, number> = { SMALL: 3, BIG: 2, BIGGER: 1 };
export const AD_SIZE_LABEL: Record<WebsiteAdSize, string> = { SMALL: 'Small Ad', BIG: 'Big Ad', BIGGER: 'Bigger Ad — Homepage Takeover' };

const AD_BRANDS: Array<{ brand: string; category: string }> = [
  { brand: 'Velocity Kicks', category: 'Athletics' }, { brand: 'Chrono Royale', category: 'Luxury Watch' },
  { brand: 'Pear Vision', category: 'Tech' }, { brand: 'Perla Springs', category: 'Beverage' },
  { brand: 'Sephira Beauty', category: 'Beauty' }, { brand: 'Porscha', category: 'Automotive' },
  { brand: 'Gucchi Milano', category: 'Fashion' }, { brand: 'Valenciaga', category: 'Fashion' },
  { brand: 'Omegra Time', category: 'Luxury Watch' }, { brand: 'Shanel Haute', category: 'Fashion' },
  { brand: 'NovaStream', category: 'Streaming' }, { brand: 'Moonbucks', category: 'Coffee' },
];
const BOOKING_FROM = ['Cannes After-Party Committee', 'Velvet Rope Galas', 'Starlight Charity Ball', 'Apex Pictures Premiere Team', 'Golden Reel Awards', 'Sunset Yacht Week', 'Met Gala After-Party (twisted)', 'City Arts Festival'];

export function ensureWebsite(w: WebsiteState): WebsiteState {
  if (!w.sections) w.sections = { bio: true, films: true, gallery: true, merch: true, tickets: true, fanClub: true, booking: true };
  if (!w.posts) w.posts = [];
  if (!w.adPitches) w.adPitches = [];
  if (!w.bookingInquiries) w.bookingInquiries = [];
  if (w.registeredUsers == null) w.registeredUsers = 0;
  if (w.totalVisitors == null) w.totalVisitors = 0;
  if (!w.visitsHistory) w.visitsHistory = [];
  if (!w.lastIncome) w.lastIncome = zeroIncome();
  if (!w.incomeBySource) w.incomeBySource = zeroIncome();
  if (!w.tagline) w.tagline = 'Actor · Producer · Official Site';
  return w;
}

export function launchWebsite(domain: string, tier: WebsiteState['designTier'], week: number, year: number, firstName: string): WebsiteState {
  const clean = domain.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || firstName.toLowerCase();
  return ensureWebsite({
    isLaunched: true, domainName: `www.${clean}.com`, designTier: tier,
    weeklyVisitors: 0, // honest: nobody has visited yet
    hasBio: true, hasFilmography: true, hasAwards: true, hasUpcomingProjects: true, hasBusinessPortfolio: true,
    launchWeek: week, launchYear: year, weeklyIncome: 0, totalIncome: 0,
    adEnabled: true, merchEnabled: true, boostLevel: 0,
  });
}

export function publishPost(w: WebsiteState, kind: WebsitePostKind, title: string, body: string, absWeek: number): WebsitePost {
  ensureWebsite(w);
  const post: WebsitePost = {
    id: `wp_${absWeek}_${w.posts!.length}_${Math.floor(Math.random() * 1e6)}`,
    kind, title: title.trim().slice(0, 90) || 'Untitled post', body: body.trim().slice(0, 600),
    absWeek, views: 0, likes: 0, comments: 0,
  };
  w.posts!.unshift(post);
  w.posts = w.posts!.slice(0, 60);
  return post;
}

/** Fresh posts pull traffic; a stale site decays. */
export function postTractionFactor(w: WebsiteState, absWeek: number): number {
  ensureWebsite(w);
  if (!w.posts!.length) return 0.85;
  const fresh = w.posts!.filter((p) => absWeek - p.absWeek <= 1).length;
  const recent = w.posts!.filter((p) => absWeek - p.absWeek <= 3).length;
  const newestAge = absWeek - w.posts![0].absWeek;
  let f = 1 + Math.min(0.6, fresh * 0.22) + Math.min(0.25, recent * 0.06);
  if (newestAge >= 4) f *= Math.max(0.55, 1 - (newestAge - 3) * 0.07);
  return f;
}

export interface WebsiteWeekContext {
  fans: number; fameXp: number; reputation: number; absWeek: number;
  activeMovies: number; fanClubMembers: number; merchItems: number;
  scandalActive?: boolean;
}
export interface WebsiteWeekResult {
  visitors: number; users: number; pageviews: number; income: WebsiteIncomeBreakdown;
  hosting: number; notifications: string[]; newPitches: WebsiteAdPitch[]; newBookings: WebsiteBookingInquiry[];
}

function makePitch(size: WebsiteAdSize, visitors: number, absWeek: number, taken: Set<string>): WebsiteAdPitch | null {
  const rng = seededRng(`adpitch-${size}-${absWeek}`);
  const pool = AD_BRANDS.filter((b) => !taken.has(b.brand));
  if (!pool.length) return null;
  const b = pool[Math.floor(rng() * pool.length)];
  const perVisitor = size === 'SMALL' ? 0.05 : size === 'BIG' ? 0.14 : 0.32;
  const weeklyRate = Math.max(50, Math.round(visitors * perVisitor * (0.85 + rng() * 0.4)));
  return {
    id: `ad_${size}_${absWeek}_${Math.floor(rng() * 1e6)}`, brand: b.brand, category: b.category, size,
    placement: size === 'SMALL' ? 'Sidebar banner' : size === 'BIG' ? 'Homepage hero banner' : 'Full homepage takeover + pop-up',
    weeklyRate, weeks: size === 'SMALL' ? 4 : size === 'BIG' ? 6 : 8,
    status: 'PENDING', negotiateRounds: 0, createdAbsWeek: absWeek, expiresAbsWeek: absWeek + 3, totalPaid: 0,
  };
}

/** One End Week of simulated traffic, income, pitches and bookings. */
export function websiteWeek(w: WebsiteState, ctx: WebsiteWeekContext): WebsiteWeekResult {
  ensureWebsite(w);
  const notifications: string[] = [];
  const income = zeroIncome();
  if (!w.isLaunched) return { visitors: 0, users: 0, pageviews: 0, income, hosting: 0, notifications, newPitches: [], newBookings: [] };
  if (w.lastTickAbsWeek === ctx.absWeek) {
    return { visitors: w.weeklyVisitors, users: w.weeklyUsers || 0, pageviews: w.weeklyPageviews || 0, income: w.lastIncome!, hosting: 0, notifications, newPitches: [], newBookings: [] };
  }
  w.lastTickAbsWeek = ctx.absWeek;
  const rng = seededRng(`website-${w.domainName}-${ctx.absWeek}`);

  const base = ctx.fans * 0.04 + ctx.fameXp * 4 + ctx.activeMovies * 1200 + ctx.fanClubMembers * 0.08 + 25;
  const boostMult = 1 + Math.max(0, (w.boostLevel || 0)) * 0.4;
  const scandalMult = ctx.scandalActive ? 1.25 : 1; // rubbernecking traffic
  const visitors = Math.max(5, Math.floor(base * DESIGN_MULT[w.designTier] * boostMult * postTractionFactor(w, ctx.absWeek) * scandalMult * (0.87 + rng() * 0.26)));
  w.weeklyVisitors = visitors;
  w.totalVisitors = (w.totalVisitors || 0) + visitors;
  w.visitsHistory = [...(w.visitsHistory || []), visitors].slice(-12);

  // Registered users: a slice of visitors sign up (fan club / newsletter).
  const newUsers = Math.floor(visitors * (0.015 + (w.sections!.fanClub ? 0.02 : 0)) * (0.6 + rng() * 0.8));
  w.registeredUsers = (w.registeredUsers || 0) + newUsers;
  w.weeklyUsers = newUsers;
  const pagesPerVisit = 2.1 + (w.sections!.films ? 0.7 : 0) + (w.sections!.gallery ? 0.5 : 0) + (w.posts!.length ? 0.6 : 0);
  w.weeklyPageviews = Math.floor(visitors * pagesPerVisit);
  w.bounceRate = Math.round(clamp(68 - (w.posts!.length ? 12 : 0) - (DESIGN_MULT[w.designTier] - 1) * 18 + rng() * 6, 22, 82));

  // Posts collect views/likes from this week's traffic.
  w.posts!.forEach((p, i) => {
    const age = ctx.absWeek - p.absWeek;
    const share = age <= 1 ? 0.34 / (i + 1) : age <= 4 ? 0.1 / (i + 1) : 0.02 / (i + 1);
    const views = Math.floor(visitors * share);
    p.views += views;
    p.likes += Math.floor(views * (0.04 + rng() * 0.05));
    p.comments += Math.floor(views * (0.004 + rng() * 0.006));
  });

  // Income — every line real, straight to the player's bank via weekly earnings.
  if (w.adEnabled) income.houseAds = Math.floor(visitors * 0.02);
  if (w.merchEnabled && w.sections!.merch && ctx.merchItems > 0) income.merch = Math.floor(visitors * 0.03);
  if (w.sections!.tickets && ctx.activeMovies > 0) income.tickets = Math.floor(visitors * 0.015 * ctx.activeMovies);
  if (w.sections!.fanClub && ctx.fanClubMembers > 0) income.fanClub = Math.floor(newUsers * 1.5);

  // Active brand campaigns pay their negotiated weekly rate.
  w.adPitches!.forEach((p) => {
    if (p.status !== 'ACTIVE') return;
    income.brandAds += p.weeklyRate;
    p.totalPaid = (p.totalPaid || 0) + p.weeklyRate;
    p.weeksLeft = (p.weeksLeft ?? p.weeks) - 1;
    if (p.weeksLeft <= 0) {
      p.status = 'COMPLETED';
      notifications.push(`📺 ${p.brand}'s ${AD_SIZE_LABEL[p.size]} on your website finished — paid $${(p.totalPaid || 0).toLocaleString()} total.`);
    }
  });
  income.total = income.houseAds + income.brandAds + income.merch + income.tickets + income.fanClub;
  w.weeklyIncome = income.total;
  w.totalIncome = (w.totalIncome || 0) + income.total;
  w.lastIncome = income;
  const src = w.incomeBySource!;
  src.houseAds += income.houseAds; src.brandAds += income.brandAds; src.merch += income.merch;
  src.tickets += income.tickets; src.fanClub += income.fanClub; src.total += income.total;

  const hosting = HOSTING_WEEKLY[w.designTier];
  w.hostingPaidTotal = (w.hostingPaidTotal || 0) + hosting;

  // Expire stale pitches/bookings.
  w.adPitches!.forEach((p) => { if (p.status === 'PENDING' && ctx.absWeek > p.expiresAbsWeek) p.status = 'EXPIRED'; });
  w.bookingInquiries!.forEach((b) => { if (b.status === 'PENDING' && ctx.absWeek > b.expiresAbsWeek) b.status = 'EXPIRED'; });

  // Brand pitches arrive as traffic crosses each size gate.
  const newPitches: WebsiteAdPitch[] = [];
  (Object.keys(AD_SIZE_GATES) as WebsiteAdSize[]).forEach((size) => {
    if (visitors < AD_SIZE_GATES[size]) return;
    const live = w.adPitches!.filter((p) => p.size === size && (p.status === 'PENDING' || p.status === 'ACTIVE')).length;
    if (live >= AD_SLOTS[size]) return;
    const taken = new Set(w.adPitches!.filter((p) => p.status === 'PENDING' || p.status === 'ACTIVE').map((p) => p.brand));
    const pitch = makePitch(size, visitors, ctx.absWeek, taken);
    if (pitch) {
      w.adPitches!.unshift(pitch); newPitches.push(pitch);
      notifications.push(`📩 ${pitch.brand} wants a ${AD_SIZE_LABEL[size]} on ${w.domainName}: $${pitch.weeklyRate.toLocaleString()}/wk for ${pitch.weeks} weeks. Negotiate in Representation → Official Website → Ads.`);
    }
  });

  // Booking inquiries through the site's booking page.
  const newBookings: WebsiteBookingInquiry[] = [];
  if (w.sections!.booking && ctx.fameXp >= 150 && rng() < 0.45
      && w.bookingInquiries!.filter((b) => b.status === 'PENDING').length < 3) {
    const from = BOOKING_FROM[Math.floor(rng() * BOOKING_FROM.length)];
    const fee = Math.round((2000 + ctx.fameXp * 22 + ctx.fans * 0.01) * (0.8 + rng() * 0.7));
    const inquiry: WebsiteBookingInquiry = {
      id: `bk_${ctx.absWeek}_${Math.floor(rng() * 1e6)}`, from,
      kind: ['Appearance', 'Host the evening', 'Red-carpet guest', 'Keynote + photos'][Math.floor(rng() * 4)],
      fee, status: 'PENDING', createdAbsWeek: ctx.absWeek, expiresAbsWeek: ctx.absWeek + 2,
    };
    w.bookingInquiries!.unshift(inquiry); newBookings.push(inquiry);
    notifications.push(`🤝 Booking inquiry via ${w.domainName}: ${from} offers $${fee.toLocaleString()} (${inquiry.kind}).`);
  }

  if (income.total > 0) {
    notifications.push(`🌐 Website: ${visitors.toLocaleString()} visitors, +$${income.total.toLocaleString()} to your bank` +
      (income.brandAds ? ` (brand ads $${income.brandAds.toLocaleString()})` : '') +
      (income.merch ? ` (merch $${income.merch.toLocaleString()})` : '') +
      (income.tickets ? ` (tickets $${income.tickets.toLocaleString()})` : '') + '.');
  }
  w.adPitches = w.adPitches!.slice(0, 40);
  w.bookingInquiries = w.bookingInquiries!.slice(0, 30);
  return { visitors, users: newUsers, pageviews: w.weeklyPageviews, income, hosting, notifications, newPitches, newBookings };
}

/** Counter-offer: 2 rounds, +15% then +10%. Refusal #1 holds firm, #2 walks. */
export function negotiatePitch(w: WebsiteState, pitchId: string, reputation: number): { ok: boolean; message: string } {
  ensureWebsite(w);
  const p = w.adPitches!.find((x) => x.id === pitchId);
  if (!p || p.status !== 'PENDING') return { ok: false, message: 'That pitch is no longer open.' };
  if (p.negotiateRounds >= 2) return { ok: false, message: `${p.brand} already gave their final number.` };
  p.negotiateRounds += 1;
  const rng = seededRng(`neg-${p.id}-${p.negotiateRounds}`);
  const odds = 0.45 + clamp(reputation, 0, 100) / 250 - (p.negotiateRounds - 1) * 0.15;
  if (rng() < odds) {
    const bump = p.negotiateRounds === 1 ? 0.15 : 0.10;
    p.weeklyRate = Math.round(p.weeklyRate * (1 + bump));
    return { ok: true, message: `${p.brand} raised their offer to $${p.weeklyRate.toLocaleString()}/wk.` };
  }
  if (p.negotiateRounds >= 2) {
    p.status = 'DECLINED';
    return { ok: false, message: `${p.brand} walked away — the pitch is gone.` };
  }
  return { ok: false, message: `${p.brand} holds firm at $${p.weeklyRate.toLocaleString()}/wk.` };
}

export function acceptPitch(w: WebsiteState, pitchId: string): { ok: boolean; message: string } {
  ensureWebsite(w);
  const p = w.adPitches!.find((x) => x.id === pitchId);
  if (!p || p.status !== 'PENDING') return { ok: false, message: 'That pitch is no longer open.' };
  const activeSame = w.adPitches!.filter((x) => x.size === p.size && x.status === 'ACTIVE').length;
  if (activeSame >= AD_SLOTS[p.size]) return { ok: false, message: `All ${AD_SIZE_LABEL[p.size]} slots are full right now.` };
  p.status = 'ACTIVE'; p.weeksLeft = p.weeks;
  return { ok: true, message: `${p.brand} ${AD_SIZE_LABEL[p.size]} live: $${p.weeklyRate.toLocaleString()}/wk for ${p.weeks} weeks, straight to your bank.` };
}

export function declinePitch(w: WebsiteState, pitchId: string): void {
  ensureWebsite(w);
  const p = w.adPitches!.find((x) => x.id === pitchId);
  if (p && p.status === 'PENDING') p.status = 'DECLINED';
}

export function answerBooking(w: WebsiteState, id: string, accept: boolean): { ok: boolean; fee: number; message: string } {
  ensureWebsite(w);
  const b = w.bookingInquiries!.find((x) => x.id === id);
  if (!b || b.status !== 'PENDING') return { ok: false, fee: 0, message: 'That inquiry is no longer open.' };
  b.status = accept ? 'ACCEPTED' : 'DECLINED';
  return accept
    ? { ok: true, fee: b.fee, message: `Booked: ${b.from} pays $${b.fee.toLocaleString()} to your bank.` }
    : { ok: true, fee: 0, message: `Declined ${b.from}.` };
}

export const fmtCount = (n: number) => {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return `${Math.round(n)}`;
};
