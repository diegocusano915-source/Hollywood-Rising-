/**
 * HOLLYWOOD RISING — Media Center engine (Roadmap 4 #7).
 * The old Media Center was a read-only archive. This is the press room
 * on top of it: booking offers (talk shows, podcasts, magazine covers,
 * press conferences, red carpets, TV/radio, exclusives), paparazzi
 * moments the player answers, gossip/trade outlets with relationships,
 * a crisis playbook wired to real scandals, and media staff with real
 * duties. Completed appearances land in the mediaCenter archive as
 * headlines; fees go straight to the player's bank via End Week.
 * All outlets are fictional twisted names (copyright-safe).
 */
import type { MediaHubState, MediaStaffRole, MediaStaffMember, MediaBooking, MediaBookingKind, MediaCenterItem, ScandalItem } from '../types/representation';
import { generatePerson, seededRng } from './personGeneratorService';

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

export const MEDIA_ROLES: { id: MediaStaffRole; label: string; icon: string; duty: string; baseWage: number }[] = [
  { id: 'PRESS_SECRETARY', label: 'Press Secretary', icon: '🎙️', duty: 'Writes statements, fields reporters — crisis plays land harder.', baseWage: 1800 },
  { id: 'MEDIA_MANAGER', label: 'Media Manager', icon: '🗓️', duty: 'Books bigger appearances, negotiates fees up.', baseWage: 2200 },
  { id: 'PHOTOGRAPHER', label: 'Staff Photographer', icon: '📸', duty: 'Owns your image — paparazzi moments turn in your favour.', baseWage: 1400 },
  { id: 'VIDEOGRAPHER', label: 'Videographer', icon: '🎥', duty: 'Clips every appearance — fans grow faster from bookings.', baseWage: 1300 },
  { id: 'CRISIS_LEAD', label: 'Crisis PR Lead', icon: '🚨', duty: 'Scandal war-room: cuts reputation damage, can close minor scandals.', baseWage: 2800 },
  { id: 'GOSSIP_LIAISON', label: 'Gossip Liaison', icon: '🤫', duty: 'Feeds the gossip pages friendly stories, starves the nasty ones.', baseWage: 1500 },
  { id: 'RED_CARPET_STYLIST', label: 'Red Carpet Stylist', icon: '👗', duty: 'Best-dressed lists — covers & red carpets pay and shine more.', baseWage: 1600 },
];
export const roleMeta = (id: MediaStaffRole) => MEDIA_ROLES.find((r) => r.id === id)!;

export const OUTLETS: { id: string; name: string; kind: 'TRADE'|'MAGAZINE'|'TV'|'PODCAST'|'GOSSIP'|'NEWS'; reach: number }[] = [
  { id: 'daily_reel', name: 'The Daily Reel', kind: 'TRADE', reach: 82 },
  { id: 'varietea', name: 'Varietea', kind: 'TRADE', reach: 88 },
  { id: 'glamouria', name: 'Glamouria', kind: 'MAGAZINE', reach: 90 },
  { id: 'voguetta', name: 'Voguetta', kind: 'MAGAZINE', reach: 94 },
  { id: 'late_late', name: 'The Late Late Sofa', kind: 'TV', reach: 86 },
  { id: 'morning_glow', name: 'Morning Glow', kind: 'TV', reach: 78 },
  { id: 'deep_dive', name: 'Deep Dive Podcast', kind: 'PODCAST', reach: 72 },
  { id: 'mic_drop', name: 'Mic Drop Weekly', kind: 'PODCAST', reach: 68 },
  { id: 'tmzee', name: 'TMZee', kind: 'GOSSIP', reach: 92 },
  { id: 'page_sixx', name: 'Page Sixx', kind: 'GOSSIP', reach: 84 },
  { id: 'star_wire', name: 'Star Wire News', kind: 'NEWS', reach: 80 },
  { id: 'fm_glow', name: 'Glow FM', kind: 'NEWS', reach: 60 },
];

export const BOOKING_KINDS: { kind: MediaBookingKind; label: string; icon: string; minFame: number; baseFee: number; outletKinds: string[] }[] = [
  { kind: 'RADIO', label: 'Radio Interview', icon: '📻', minFame: 0, baseFee: 800, outletKinds: ['NEWS', 'PODCAST'] },
  { kind: 'PODCAST', label: 'Podcast Appearance', icon: '🎧', minFame: 20, baseFee: 2500, outletKinds: ['PODCAST'] },
  { kind: 'TV_INTERVIEW', label: 'TV Interview', icon: '📺', minFame: 60, baseFee: 6000, outletKinds: ['TV', 'NEWS'] },
  { kind: 'TALK_SHOW', label: 'Talk Show Sofa', icon: '🛋️', minFame: 150, baseFee: 15000, outletKinds: ['TV'] },
  { kind: 'RED_CARPET', label: 'Red Carpet Moment', icon: '🌹', minFame: 100, baseFee: 4000, outletKinds: ['GOSSIP', 'MAGAZINE'] },
  { kind: 'PRESS_CONFERENCE', label: 'Press Conference', icon: '🎤', minFame: 80, baseFee: 3000, outletKinds: ['TRADE', 'NEWS'] },
  { kind: 'MAGAZINE_COVER', label: 'Magazine Cover', icon: '📰', minFame: 300, baseFee: 40000, outletKinds: ['MAGAZINE'] },
  { kind: 'EXCLUSIVE', label: 'Exclusive Tell-All', icon: '🔥', minFame: 400, baseFee: 90000, outletKinds: ['MAGAZINE', 'TV', 'GOSSIP'] },
];
export const bookingMeta = (k: MediaBookingKind) => BOOKING_KINDS.find((b) => b.kind === k)!;

export function mediaCandidates(role: MediaStaffRole): MediaStaffMember[] {
  const meta = roleMeta(role);
  return [0, 1, 2].map((i) => {
    const rng = seededRng(`media:${role}:${i}`);
    const p = generatePerson({ rng });
    const quality = [45, 68, 88][i] + Math.floor(rng() * 8);
    return {
      id: `media_${role}_${i}`, name: p.name, gender: p.gender as 'Male' | 'Female',
      portrait: p.avatar, role, quality,
      weeklyWage: Math.floor(meta.baseWage * (0.7 + quality / 90)), hiredAbsWeek: 0,
    };
  });
}

export function ensureMediaHub(state: { mediaHub?: MediaHubState }): MediaHubState {
  if (!state.mediaHub) {
    state.mediaHub = {
      staff: [], bookings: [], paparazzi: [], crisisPlays: [],
      outlets: OUTLETS.map((o) => ({ ...o, relationship: 50 })),
      mediaScore: 40, totalFeesEarned: 0, totalSpend: 0,
      coversCount: 0, appearancesCount: 0, exclusiveUntilAbsWeek: 0,
    };
  }
  const h = state.mediaHub;
  h.staff ||= []; h.bookings ||= []; h.paparazzi ||= []; h.crisisPlays ||= [];
  if (!h.outlets?.length) h.outlets = OUTLETS.map((o) => ({ ...o, relationship: 50 }));
  h.mediaScore ??= 40; h.totalFeesEarned ??= 0; h.totalSpend ??= 0;
  h.coversCount ??= 0; h.appearancesCount ??= 0; h.exclusiveUntilAbsWeek ??= 0;
  return h;
}

export const staffOf = (h: MediaHubState, role: MediaStaffRole) => h.staff.find((s) => s.role === role);
export const weeklyPayroll = (h: MediaHubState) => h.staff.reduce((s, x) => s + x.weeklyWage, 0);

export function hireMediaStaff(h: MediaHubState, candidateId: string, absWeek: number) {
  ensureMediaHub({ mediaHub: h });
  for (const role of MEDIA_ROLES) {
    const c = mediaCandidates(role.id).find((x) => x.id === candidateId);
    if (!c) continue;
    if (staffOf(h, role.id)) return { ok: false, message: `You already have a ${role.label} — fire them first.` };
    h.staff.push({ ...c, hiredAbsWeek: absWeek });
    return { ok: true, message: `${role.icon} ${c.name} hired as ${role.label} ($${c.weeklyWage.toLocaleString()}/wk).` };
  }
  return { ok: false, message: 'Candidate not found.' };
}

export function fireMediaStaff(h: MediaHubState, staffId: string) {
  const m = h.staff.find((s) => s.id === staffId);
  if (!m) return { ok: false, message: 'Not on staff.', cost: 0 };
  h.staff = h.staff.filter((s) => s.id !== staffId);
  return { ok: true, message: `${m.name} let go. Severance $${(m.weeklyWage * 2).toLocaleString()}.`, cost: m.weeklyWage * 2 };
}

/* ---------------- Bookings ---------------- */
export interface MediaCtx { absWeek: number; fameXp: number; fans: number; money: number; reputation: number; scandals: ScandalItem[]; latestTitle?: string; freshRelease?: boolean; }

function makeBooking(h: MediaHubState, ctx: MediaCtx, kind: MediaBookingKind): MediaBooking {
  const meta = bookingMeta(kind);
  const rng = seededRng(`booking:${ctx.absWeek}:${kind}:${h.bookings.length}`);
  const pool = h.outlets.filter((o) => meta.outletKinds.includes(o.kind));
  const outlet = pool[Math.floor(rng() * pool.length)] || h.outlets[0];
  const manager = staffOf(h, 'MEDIA_MANAGER');
  const stylist = staffOf(h, 'RED_CARPET_STYLIST');
  let fee = meta.baseFee * (1 + ctx.fameXp / 400) * (0.7 + outlet.reach / 120) * (0.8 + outlet.relationship / 250);
  if (manager) fee *= 1 + manager.quality / 400;
  if (stylist && (kind === 'MAGAZINE_COVER' || kind === 'RED_CARPET')) fee *= 1 + stylist.quality / 300;
  const fanGain = Math.floor((200 + ctx.fans * 0.004) * (outlet.reach / 60) * (kind === 'MAGAZINE_COVER' || kind === 'EXCLUSIVE' ? 2.2 : 1));
  return {
    id: `bk_${ctx.absWeek}_${kind}_${Math.floor(rng() * 1e6)}`, kind, outlet: outlet.name,
    title: `${meta.label} — ${outlet.name}`, fee: Math.floor(fee),
    fanGain, fameGain: Math.max(1, Math.floor(outlet.reach / 18)),
    repGain: kind === 'EXCLUSIVE' ? 1 : 2,
    status: 'OFFER', createdAbsWeek: ctx.absWeek, expiresAbsWeek: ctx.absWeek + 2,
    negotiateRounds: 0, exclusiveLockWeeks: kind === 'EXCLUSIVE' ? 4 : 0,
  };
}

/** Weekly offers: earned by fame, never fake — a nobody gets radio/podcast only. */
export function generateOffers(h: MediaHubState, ctx: MediaCtx): MediaBooking[] {
  const pending = h.bookings.filter((b) => b.status === 'OFFER' || b.status === 'BOOKED').length;
  if (pending >= 4) return [];
  const rng = seededRng(`offers:${ctx.absWeek}:${ctx.fameXp}`);
  const eligible = BOOKING_KINDS.filter((b) => ctx.fameXp >= b.minFame);
  const out: MediaBooking[] = [];
  const want = ctx.freshRelease ? 3 : 2;
  for (let i = 0; i < want && pending + out.length < 4; i++) {
    if (rng() > 0.85 && !ctx.freshRelease) continue;
    const kind = eligible[Math.floor(rng() * eligible.length)].kind;
    if (kind === 'EXCLUSIVE' && ctx.absWeek < h.exclusiveUntilAbsWeek) continue;
    if (out.some((b) => b.kind === kind)) continue;
    out.push(makeBooking(h, ctx, kind));
  }
  return out;
}

export function acceptBooking(h: MediaHubState, id: string, absWeek: number) {
  const b = h.bookings.find((x) => x.id === id);
  if (!b || b.status !== 'OFFER') return { ok: false, message: 'Offer no longer available.' };
  if (b.kind === 'EXCLUSIVE' && absWeek < h.exclusiveUntilAbsWeek)
    return { ok: false, message: 'You are locked into an exclusive deal — other tell-alls must wait.' };
  b.status = 'BOOKED';
  return { ok: true, message: `🗓️ Booked: ${b.title}. Fee $${b.fee.toLocaleString()} lands after it airs (End Week).` };
}

export function declineBooking(h: MediaHubState, id: string) {
  const b = h.bookings.find((x) => x.id === id);
  if (!b || b.status !== 'OFFER') return { ok: false, message: 'Offer no longer available.' };
  b.status = 'DECLINED';
  const outlet = h.outlets.find((o) => o.name === b.outlet);
  if (outlet) outlet.relationship = clamp(outlet.relationship - 4, 0, 100);
  return { ok: true, message: `Declined ${b.outlet}. They will remember that.` };
}

export function negotiateBooking(h: MediaHubState, id: string, absWeek: number) {
  const b = h.bookings.find((x) => x.id === id);
  if (!b || b.status !== 'OFFER') return { ok: false, message: 'Offer no longer available.' };
  if (b.negotiateRounds >= 2) return { ok: false, message: 'No more rounds — accept or decline.' };
  const manager = staffOf(h, 'MEDIA_MANAGER');
  const rng = seededRng(`neg:${id}:${b.negotiateRounds}`);
  b.negotiateRounds += 1;
  const successChance = 0.55 + (manager ? manager.quality / 250 : 0) - b.negotiateRounds * 0.12;
  if (rng() < successChance) {
    const bump = b.negotiateRounds === 1 ? 0.18 : 0.12;
    b.fee = Math.floor(b.fee * (1 + bump));
    return { ok: true, message: `🤝 ${b.outlet} raised the fee to $${b.fee.toLocaleString()}.` };
  }
  if (b.negotiateRounds >= 2) {
    b.status = 'WITHDRAWN';
    return { ok: true, message: `🚪 ${b.outlet} walked away from the table.` };
  }
  return { ok: true, message: `${b.outlet} held firm at $${b.fee.toLocaleString()}. One more round, risky.` };
}

/* ---------------- Paparazzi ---------------- */
const PAPA_SCENES = [
  'leaving a Beverly Hills café, sunglasses on', 'at LAX arrivals with a mountain of luggage',
  'on a Malibu beach walk at golden hour', 'outside a West Hollywood gym at dawn',
  'slipping into a premiere after-party', 'buying flowers at a farmers market',
  'in a vintage convertible on Sunset Strip', 'leaving a recording studio at 2am',
];
export function paparazziChoice(h: MediaHubState, choice: 'POSE'|'IGNORE'|'CONFRONT'|'STAGED', ctx: MediaCtx) {
  if (h.lastPaparazziAbsWeek === ctx.absWeek) return { ok: false, message: 'The cameras already got their shot this week.', cost: 0, fanDelta: 0, repDelta: 0 };
  const photographer = staffOf(h, 'PHOTOGRAPHER');
  const liaison = staffOf(h, 'GOSSIP_LIAISON');
  const rng = seededRng(`papa:${ctx.absWeek}:${choice}`);
  const scene = PAPA_SCENES[Math.floor(rng() * PAPA_SCENES.length)];
  let cost = 0, fanDelta = 0, repDelta = 0, headline = '';
  const base = Math.floor(150 + ctx.fans * 0.002 + ctx.fameXp * 2);
  if (choice === 'POSE') {
    fanDelta = base; repDelta = 1;
    headline = `📸 Spotted ${scene} — and serving looks for the cameras.`;
  } else if (choice === 'IGNORE') {
    fanDelta = Math.floor(base * 0.3); repDelta = 0;
    headline = `📸 Spotted ${scene}, head down, no comment.`;
  } else if (choice === 'CONFRONT') {
    const bad = rng() < (photographer ? 0.25 : 0.55);
    fanDelta = bad ? -Math.floor(base * 0.8) : Math.floor(base * 0.6);
    repDelta = bad ? -4 : 1;
    headline = bad ? `😤 Camera clash ${scene} — the clip is everywhere, and not in a good way.`
      : `💪 Stood your ground ${scene} — fans call it iconic.`;
    if (liaison && bad) { repDelta = -2; headline += ' Your gossip liaison softened the story.'; }
  } else {
    cost = 5000 + ctx.fameXp * 5;
    fanDelta = Math.floor(base * (photographer ? 2.4 : 1.8)); repDelta = 2;
    headline = `✨ "Candid" shots ${scene} — perfectly lit, perfectly timed. Fans are obsessed.`;
  }
  h.lastPaparazziAbsWeek = ctx.absWeek;
  h.paparazzi.unshift({ id: `papa_${ctx.absWeek}`, scene, absWeek: ctx.absWeek, choice, headline, fanDelta, repDelta });
  h.paparazzi = h.paparazzi.slice(0, 30);
  h.mediaScore = clamp(h.mediaScore + repDelta, 0, 100);
  return { ok: true, message: headline, cost, fanDelta, repDelta };
}

/* ---------------- Crisis playbook ---------------- */
export const CRISIS_PLAYS: { id: 'STATEMENT'|'PRESS_CONFERENCE'|'SILENCE'|'TELL_ALL'; label: string; icon: string; baseCost: number; detail: string }[] = [
  { id: 'STATEMENT', label: 'Release a Statement', icon: '📝', baseCost: 2000, detail: 'Careful words via your press secretary. Steady, safe.' },
  { id: 'PRESS_CONFERENCE', label: 'Face the Press', icon: '🎤', baseCost: 8000, detail: 'Live Q&A. Big trust if it lands, risky if it does not.' },
  { id: 'SILENCE', label: 'Say Nothing', icon: '🤐', baseCost: 0, detail: 'Starve the story. Gossip pages fill the silence themselves.' },
  { id: 'TELL_ALL', label: 'Exclusive Tell-All', icon: '🔥', baseCost: 0, detail: 'Sell your side to one outlet. Money in, story controlled, lock-in.' },
];
export function crisisCost(h: MediaHubState, play: string, fameXp: number) {
  const meta = CRISIS_PLAYS.find((c) => c.id === play)!;
  return Math.floor(meta.baseCost + fameXp * 2);
}
export function runCrisisPlay(h: MediaHubState, scandal: ScandalItem, play: 'STATEMENT'|'PRESS_CONFERENCE'|'SILENCE'|'TELL_ALL', ctx: MediaCtx) {
  if (!scandal || scandal.resolved) return { ok: false, message: 'No active scandal to answer.', cost: 0, reward: 0, fanDelta: 0, repDelta: 0, trustDelta: 0, resolved: false };
  if (h.crisisPlays.some((c) => c.scandalTitle === scandal.title && c.absWeek === ctx.absWeek))
    return { ok: false, message: 'You already answered this story this week.', cost: 0, reward: 0, fanDelta: 0, repDelta: 0, trustDelta: 0, resolved: false };
  const secretary = staffOf(h, 'PRESS_SECRETARY');
  const crisis = staffOf(h, 'CRISIS_LEAD');
  const liaison = staffOf(h, 'GOSSIP_LIAISON');
  const skill = ((secretary?.quality || 30) + (crisis?.quality || 25)) / 2;
  const rng = seededRng(`crisis:${scandal.title}:${play}:${ctx.absWeek}`);
  const cost = crisisCost(h, play, ctx.fameXp);
  let reward = 0, fanDelta = 0, repDelta = 0, trustDelta = 0, resolved = false, outcome = '';
  const sev = scandal.severity === 'CRITICAL' ? 3 : scandal.severity === 'MODERATE' ? 2 : 1;
  if (play === 'STATEMENT') {
    const good = rng() < 0.45 + skill / 200;
    repDelta = good ? 2 : -1; trustDelta = good ? 3 : 0;
    resolved = good && sev === 1;
    outcome = good ? 'The statement landed — measured, human, believable.' : 'The statement read like it was written by a committee.';
  } else if (play === 'PRESS_CONFERENCE') {
    const good = rng() < 0.35 + skill / 160;
    repDelta = good ? 4 : -5; trustDelta = good ? 5 : -3;
    fanDelta = good ? Math.floor(300 + ctx.fans * 0.003) : -Math.floor(200 + ctx.fans * 0.002);
    resolved = good && sev <= 2;
    outcome = good ? 'You faced every question and won the room. Headlines flipped.' : 'A reporter cornered you live. The clip is brutal.';
  } else if (play === 'SILENCE') {
    const gossip = h.outlets.filter((o) => o.kind === 'GOSSIP');
    gossip.forEach((o) => { o.relationship = clamp(o.relationship - 3, 0, 100); });
    repDelta = liaison ? -1 : -3; trustDelta = -2;
    outcome = liaison ? 'Silence, but your liaison fed the pages a friendlier story.' : 'Silence. The gossip pages wrote their own version.';
  } else {
    reward = Math.floor(20000 + ctx.fameXp * 60);
    h.exclusiveUntilAbsWeek = ctx.absWeek + 4;
    repDelta = 1; trustDelta = 2; fanDelta = Math.floor(250 + ctx.fans * 0.002);
    resolved = sev === 1;
    outcome = `Your side, sold exclusively for $${reward.toLocaleString()}. Story controlled — locked in for 4 weeks.`;
  }
  if (crisis && repDelta < 0) repDelta = Math.ceil(repDelta / 2);
  h.crisisPlays.unshift({ id: `crisis_${ctx.absWeek}_${play}`, scandalTitle: scandal.title, strategy: play, absWeek: ctx.absWeek, cost, outcome });
  h.crisisPlays = h.crisisPlays.slice(0, 30);
  h.mediaScore = clamp(h.mediaScore + repDelta, 0, 100);
  h.totalSpend += cost;
  return { ok: true, message: outcome, cost, reward, fanDelta, repDelta, trustDelta, resolved };
}

/* ---------------- Weekly tick ---------------- */
export interface MediaTick { earnings: number; expenses: number; payroll: number; fanDelta: number; fameDelta: number; repDelta: number; notifications: string[]; headlines: MediaCenterItem[]; }
export function processMediaWeek(h: MediaHubState, ctx: MediaCtx): MediaTick {
  const tick: MediaTick = { earnings: 0, expenses: 0, payroll: 0, fanDelta: 0, fameDelta: 0, repDelta: 0, notifications: [], headlines: [] };
  if (h.lastTickAbsWeek === ctx.absWeek) return tick;
  h.lastTickAbsWeek = ctx.absWeek;

  // Payroll once; unaffordable staff resign instead of creating debt.
  const payroll = weeklyPayroll(h);
  if (payroll > 0) {
    if (ctx.money >= payroll) { tick.payroll = payroll; tick.expenses += payroll; h.totalSpend += payroll; }
    else {
      tick.notifications.push(`⚠️ Media staff unpaid ($${payroll.toLocaleString()}/wk) — the press team walked.`);
      h.staff = [];
    }
  }

  // Booked appearances air: fee to bank, fans/fame/rep, headline archived.
  const videographer = staffOf(h, 'VIDEOGRAPHER');
  for (const b of h.bookings.filter((x) => x.status === 'BOOKED')) {
    b.status = 'DONE';
    tick.earnings += b.fee;
    h.totalFeesEarned += b.fee;
    h.appearancesCount += 1;
    if (b.kind === 'MAGAZINE_COVER') h.coversCount += 1;
    if (b.kind === 'EXCLUSIVE') h.exclusiveUntilAbsWeek = ctx.absWeek + (b.exclusiveLockWeeks || 4);
    const fans = Math.floor(b.fanGain * (videographer ? 1 + videographer.quality / 250 : 1));
    tick.fanDelta += fans; tick.fameDelta += b.fameGain; tick.repDelta += b.repGain;
    const outlet = h.outlets.find((o) => o.name === b.outlet);
    if (outlet) outlet.relationship = clamp(outlet.relationship + 5, 0, 100);
    h.mediaScore = clamp(h.mediaScore + 1, 0, 100);
    tick.notifications.push(`${bookingMeta(b.kind).icon} ${b.title} aired — $${b.fee.toLocaleString()} to your bank, +${fans.toLocaleString()} fans.`);
    tick.headlines.push({
      id: `mc_${b.id}`, type: b.kind === 'MAGAZINE_COVER' ? 'Magazine Cover' : b.kind === 'PODCAST' ? 'Podcast'
        : b.kind === 'PRESS_CONFERENCE' ? 'Press Conference' : b.kind === 'RADIO' ? 'Radio Interview' : 'TV Interview',
      title: b.title, source: b.outlet, dateText: `Week ${((ctx.absWeek - 1) % 52) + 1}`,
      snippet: `Appearance fee $${b.fee.toLocaleString()} banked. The clip is doing numbers.`,
      fameGained: b.fameGain, reputationImpact: b.repGain,
    });
  }

  // Offers expire; fresh offers arrive earned by fame.
  for (const b of h.bookings.filter((x) => x.status === 'OFFER' && ctx.absWeek > x.expiresAbsWeek)) b.status = 'EXPIRED';
  const fresh = generateOffers(h, ctx);
  if (fresh.length) {
    h.bookings.unshift(...fresh);
    tick.notifications.push(`📰 Media Center: ${fresh.length} new booking offer${fresh.length > 1 ? 's' : ''} (${fresh.map((f) => bookingMeta(f.kind).label).join(', ')}).`);
  }
  h.bookings = h.bookings.slice(0, 40);

  // Gossip pressure: active scandal + no liaison = nasty headline, fans bleed.
  const activeScandal = ctx.scandals.find((s) => !s.resolved);
  const liaison = staffOf(h, 'GOSSIP_LIAISON');
  if (activeScandal && !liaison && ctx.fameXp >= 50) {
    const bleed = Math.floor(100 + ctx.fans * 0.0015);
    tick.fanDelta -= bleed; tick.repDelta -= 1;
    tick.headlines.push({
      id: `mc_gossip_${ctx.absWeek}`, type: 'News Report', title: `Gossip pages pile on: ${activeScandal.title}`,
      source: 'TMZee', dateText: `Week ${((ctx.absWeek - 1) % 52) + 1}`,
      snippet: 'No one is feeding them a friendlier story, so they are writing their own.',
      fameGained: 0, reputationImpact: -1,
    });
    tick.notifications.push(`🤫 Gossip pile-on over "${activeScandal.title}" — hire a Gossip Liaison or answer it in Media Center.`);
  } else if (ctx.freshRelease && ctx.latestTitle) {
    tick.headlines.push({
      id: `mc_release_${ctx.absWeek}`, type: 'Article', title: `"${ctx.latestTitle}" is the story of the week`,
      source: 'The Daily Reel', dateText: `Week ${((ctx.absWeek - 1) % 52) + 1}`,
      snippet: 'Trades are tracking every number. Press requests are stacking up in your Media Center.',
      fameGained: 1, reputationImpact: 1,
    });
    tick.fameDelta += 1;
  }

  // Outlet relationships drift back toward neutral; media score decays slowly.
  for (const o of h.outlets) o.relationship = clamp(o.relationship + (o.relationship > 50 ? -1 : o.relationship < 50 ? 1 : 0), 0, 100);
  if (h.appearancesCount === 0 && h.mediaScore > 40) h.mediaScore -= 1;
  return tick;
}
