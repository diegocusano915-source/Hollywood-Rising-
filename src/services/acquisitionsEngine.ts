/**
 * HOLLYWOOD RISING — STUDIOS & ACQUISITIONS (roadmap 8)
 * NPC studios / streaming / theatres / agency with real value, slate,
 * reputation, debt and share price. Player: buy shares -> board seat ->
 * negotiated or hostile takeover, due diligence, bidding wars, mergers,
 * antitrust, dividends and subsidiary profit/loss. All money real.
 * Fictional lookalike companies only.
 */
export type AcqKind = 'STUDIO' | 'STREAMING' | 'THEATRES' | 'AGENCY';
export interface AcqTarget {
  id: string; name: string; kind: AcqKind; tier: 'INDIE' | 'MINI_MAJOR' | 'MAJOR';
  ceo: string; marketSharePct: number; reputation: number; // 0-100
  cash: number; debt: number; hiddenDebt: number; // revealed by due diligence
  slate: { title: string; genre: string; strength: number; budget: number }[];
  sharesOutstanding: number; playerSharesPct: number; // 0-100
  boardSeat: boolean; owned: boolean; mergedInto?: string; brandKept?: boolean;
  dueDiligenceDone: boolean; distressWeeks: number; poisonPill: boolean;
  lastRelease?: string; weeklyProfit: number; // last computed, real
  libraryTitles: number; // back-catalogue size, valued in valuation()
  subscribersM?: number; churnPct?: number; arpuMonthly?: number; // streaming only
  divisionsLeft: number; // divestible divisions (finite - no money farm)
  synergyWeekly: number; // merger synergy added to weekly profit
}
export interface AcqState {
  targets: AcqTarget[]; log: string[]; lastTickAbsWeek: number;
  pendingBid?: { targetId: string; rivalName: string; rivalPremiumPct: number; expiresAbsWeek: number };
  hostileBidOnPlayer?: { bidder: string; offer: number; expiresAbsWeek: number };
}
const KEY = 'HR_ACQUISITIONS_V1';
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export function seededRand(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return ((h >>> 0) % 100000) / 100000;
}
const slate = (id: string, titles: [string, string][]): AcqTarget['slate'] =>
  titles.map(([title, genre], i) => ({
    title, genre,
    strength: Math.round(30 + seededRand(`${id}-slate-${i}`) * 65),
    budget: Math.round((20 + seededRand(`${id}-bud-${i}`) * 180)) * 1000000,
  }));

export function seedTargets(): AcqTarget[] {
  const base = { playerSharesPct: 0, boardSeat: false, owned: false, dueDiligenceDone: false, distressWeeks: 0, poisonPill: false, weeklyProfit: 0, libraryTitles: 0, divisionsLeft: 3, synergyWeekly: 0 };
  return ([
    { ...base, id: 'apex', name: 'Apex Pictures', kind: 'STUDIO', tier: 'MAJOR', ceo: 'Vivian Cross', marketSharePct: 21, reputation: 86, cash: 2800000000, debt: 4200000000, hiddenDebt: 600000000, sharesOutstanding: 900000000, slate: slate('apex', [['Iron Meridian', 'Action'], ['Empire of Dust', 'Political Thriller'], ['Velocity Zero', 'Action']]) },
    { ...base, id: 'novaworks', name: 'NovaWorks', kind: 'STUDIO', tier: 'MAJOR', ceo: 'Marcus Vance', marketSharePct: 17, reputation: 79, cash: 1900000000, debt: 2600000000, hiddenDebt: 250000000, sharesOutstanding: 700000000, slate: slate('novaworks', [['Starfall Requiem', 'Sci-Fi'], ['The Glass Heir', 'Drama'], ['Midnight Frequency', 'Mystery']]) },
    { ...base, id: 'emberlight', name: 'Emberlight Films', kind: 'STUDIO', tier: 'MINI_MAJOR', ceo: 'Elena Rostova', marketSharePct: 7, reputation: 68, cash: 420000000, debt: 700000000, hiddenDebt: 180000000, sharesOutstanding: 220000000, slate: slate('emberlight', [['Salt & Cinder', 'Western'], ['Paper Moon Rising', 'Romance']]) },
    { ...base, id: 'harborvine', name: 'Harbor & Vine', kind: 'STUDIO', tier: 'MINI_MAJOR', ceo: 'Julian Mercer', marketSharePct: 5, reputation: 61, cash: 260000000, debt: 900000000, hiddenDebt: 420000000, sharesOutstanding: 160000000, slate: slate('harborvine', [['Carnival of Thieves', 'Crime'], ['Winter Arithmetic', 'Drama']]) },
    { ...base, id: 'foxglove', name: 'Foxglove Indie', kind: 'STUDIO', tier: 'INDIE', ceo: 'Wren Holloway', marketSharePct: 2, reputation: 54, cash: 60000000, debt: 140000000, hiddenDebt: 30000000, sharesOutstanding: 50000000, slate: slate('foxglove', [['The Ninth Garden', 'Fantasy'], ['Laugh Track', 'Comedy']]) },
    { ...base, id: 'novastream', name: 'NovaStream', kind: 'STREAMING', tier: 'MAJOR', ceo: 'Priya Anand', marketSharePct: 26, reputation: 82, cash: 3400000000, debt: 5100000000, hiddenDebt: 400000000, sharesOutstanding: 1100000000, slate: slate('novastream', [['Shadow City S3', 'Series'], ['Neon Knights', 'Series']]) },
    { ...base, id: 'grandscreen', name: 'GrandScreen Theatres', kind: 'THEATRES', tier: 'MINI_MAJOR', ceo: 'Tomás Rivera', marketSharePct: 14, reputation: 58, cash: 300000000, debt: 1300000000, hiddenDebt: 200000000, sharesOutstanding: 240000000, slate: slate('grandscreen', [['Premium Screens', 'Exhibition'], ['Concessions', 'Exhibition']]) },
    { ...base, id: 'sterling', name: 'Sterling Talent Agency', kind: 'AGENCY', tier: 'INDIE', ceo: 'Ada Sterling', marketSharePct: 4, reputation: 73, cash: 90000000, debt: 60000000, hiddenDebt: 10000000, sharesOutstanding: 40000000, slate: slate('sterling', [['A-List Roster', 'Talent'], ['Directors Division', 'Talent']]) },
  ] as AcqTarget[]).map(t => ({ ...t, ...LIBRARY_SEED[t.id] }));
}
const LIBRARY_SEED: Record<string, Partial<AcqTarget>> = {
  apex: { libraryTitles: 1240 }, novaworks: { libraryTitles: 860 },
  emberlight: { libraryTitles: 310 }, harborvine: { libraryTitles: 240 },
  foxglove: { libraryTitles: 95 },
  novastream: { libraryTitles: 2100, subscribersM: 84, churnPct: 3.1, arpuMonthly: 11.5 },
  grandscreen: { libraryTitles: 0 }, sterling: { libraryTitles: 0 },
};
export function defaultAcqState(): AcqState { return { targets: seedTargets(), log: [], lastTickAbsWeek: 0 }; }
export function loadAcqState(): AcqState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const p = JSON.parse(raw); if (p?.targets?.length) {
      const seed = Object.fromEntries(seedTargets().map(t => [t.id, t]));
      p.targets = p.targets.map((t: AcqTarget) => ({ libraryTitles: seed[t.id]?.libraryTitles ?? 0,
        subscribersM: seed[t.id]?.subscribersM, churnPct: seed[t.id]?.churnPct, arpuMonthly: seed[t.id]?.arpuMonthly,
        divisionsLeft: 3, synergyWeekly: 0, ...t }));
      return { ...defaultAcqState(), ...p }; } }
  } catch { /* fresh */ }
  const s = defaultAcqState(); saveAcqState(s); return s;
}
export function saveAcqState(s: AcqState) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* */ } }
function log(s: AcqState, m: string) { s.log = [m, ...s.log].slice(0, 60); }

/** Value from real components: cash + slate IP + market position + reputation − all debt. */
export function libraryValue(t: AcqTarget): number {
  return Math.round((t.libraryTitles || 0) * 450000 * (0.5 + t.reputation / 100));
}
export function streamingValue(t: AcqTarget): number {
  if (t.kind !== 'STREAMING' || !t.subscribersM) return 0;
  const annualRev = t.subscribersM * 1e6 * (t.arpuMonthly || 0) * 12;
  return Math.round(annualRev * Math.max(0.3, 1.1 - (t.churnPct || 3) * 0.15));
}
export function valuation(t: AcqTarget): number {
  const slateValue = t.slate.reduce((a, x) => a + x.budget * (x.strength / 50), 0);
  const marketValue = t.marketSharePct * 180000000;
  const repValue = t.reputation * 4000000;
  return Math.max(10000000, Math.round(t.cash + slateValue + libraryValue(t) + streamingValue(t) + marketValue + repValue - t.debt - t.hiddenDebt));
}
/** What the market prices before due diligence: hidden debt is NOT in it. */
export function publicValuation(t: AcqTarget): number {
  return t.dueDiligenceDone || t.owned ? valuation(t) : valuation(t) + t.hiddenDebt;
}
export function requiredPremium(t: AcqTarget): number {
  return isDistressed(t) ? 5 : t.tier === 'MAJOR' ? 40 : t.tier === 'MINI_MAJOR' ? 28 : 18;
}
/** Board vote % for a takeover at this premium (board seat = your directors). */
export function boardVotePct(t: AcqTarget, premiumPct: number): number {
  const req = requiredPremium(t);
  return clamp(Math.round(50 + (premiumPct + (t.boardSeat ? 8 : 0) - req) * 2.2 + (t.reputation - 65) * -0.2), 2, 98);
}
export function antitrustCheck(s: AcqState, t: AcqTarget): { blocked: boolean; combined: number; limit: number } {
  const limit = t.kind === 'STUDIO' ? 35 : t.kind === 'STREAMING' ? 45 : 60;
  const mine = s.targets.filter(x => x.owned && !x.mergedInto && x.kind === t.kind && x.id !== t.id)
    .reduce((a, x) => a + x.marketSharePct, 0);
  const combined = Math.round((mine + t.marketSharePct) * 10) / 10;
  return { blocked: combined > limit, combined, limit };
}
export interface MergerPreview { synergyWeekly: number; layoffCost: number; combinedShare: number;
  antitrustBlocked: boolean; reputationAfter: number; libraryAfter: number; boardApprovalPct: number; }
export function mergerPreview(s: AcqState, fromId: string, intoId: string, keepBrand: boolean): MergerPreview | null {
  const from = s.targets.find(x => x.id === fromId); const into = s.targets.find(x => x.id === intoId);
  if (!from?.owned || !into?.owned || from.id === into.id) return null;
  const combinedShare = Math.round((into.marketSharePct + from.marketSharePct * (keepBrand ? 0.95 : 0.8)) * 10) / 10;
  const limit = into.kind === 'STUDIO' ? 35 : into.kind === 'STREAMING' ? 45 : 60;
  return {
    synergyWeekly: Math.round(Math.min(valuation(from), valuation(into)) * 0.0006 * (keepBrand ? 1 : 1.4)),
    layoffCost: Math.round(valuation(from) * 0.02),
    combinedShare, antitrustBlocked: from.kind === into.kind && combinedShare > limit,
    reputationAfter: clamp(Math.round((into.reputation + from.reputation) / 2 + (keepBrand ? 2 : -3)), 0, 100),
    libraryAfter: (into.libraryTitles || 0) + (from.libraryTitles || 0),
    boardApprovalPct: clamp(62 + (keepBrand ? 14 : -6) + (into.reputation - from.reputation) / 4, 5, 97),
  };
}
export function sharePrice(t: AcqTarget): number { return Math.round((publicValuation(t) / t.sharesOutstanding) * 100) / 100; }
export function isDistressed(t: AcqTarget): boolean {
  return t.cash < t.debt * 0.35 || t.distressWeeks >= 4 || t.reputation < 40;
}
export function playerMarketShare(s: AcqState): number {
  return Math.round(s.targets.filter(t => t.owned && !t.mergedInto).reduce((a, t) => a + t.marketSharePct, 0) * 10) / 10;
}

export function dueDiligence(s: AcqState, id: string, money: number) {
  const t = s.targets.find(x => x.id === id);
  if (!t) return { success: false, message: 'Target not found.', cost: 0 };
  if (t.dueDiligenceDone) return { success: false, message: 'Due diligence already done.', cost: 0 };
  const cost = Math.max(500000, Math.round(valuation(t) * 0.001));
  if (money < cost) return { success: false, message: `Due diligence costs $${cost.toLocaleString()}.`, cost: 0 };
  const pubBefore = publicValuation(t);
  t.dueDiligenceDone = true;
  const msg = `🔎 ${t.name}: hidden debt $${t.hiddenDebt.toLocaleString()}, slate strength ${Math.round(t.slate.reduce((a, x) => a + x.strength, 0) / Math.max(1, t.slate.length))}/100, library ${t.libraryTitles || 0} titles worth $${libraryValue(t).toLocaleString()}${t.subscribersM ? `, ${t.subscribersM}M subscribers, ${t.churnPct}% churn` : ''}, true valuation $${valuation(t).toLocaleString()} vs public $${pubBefore.toLocaleString()}, ${isDistressed(t) ? 'DISTRESSED — sellers may accept less' : 'healthy balance sheet'}.`;
  log(s, msg);
  return { success: true, message: msg, cost };
}

/** Buy a stake. Crossing 10% = board seat; crossing 51% via market = control (premium rises). */
export function buyShares(s: AcqState, id: string, pct: number, money: number) {
  const t = s.targets.find(x => x.id === id);
  if (!t || t.owned) return { success: false, message: 'Not available.', cost: 0 };
  pct = clamp(pct, 1, 100 - t.playerSharesPct);
  const controlPremium = t.playerSharesPct + pct > 50 ? 1.35 : t.playerSharesPct + pct > 25 ? 1.15 : 1.02;
  const cost = Math.round(publicValuation(t) * (pct / 100) * controlPremium);
  if (money < cost) return { success: false, message: `${pct}% of ${t.name} costs $${cost.toLocaleString()}.`, cost: 0 };
  t.playerSharesPct = Math.round((t.playerSharesPct + pct) * 10) / 10;
  if (t.playerSharesPct >= 10 && !t.boardSeat) { t.boardSeat = true; log(s, `🪑 Board seat at ${t.name} (${t.playerSharesPct}% stake).`); }
  if (t.playerSharesPct >= 51) { t.owned = true; t.ceo = 'Player Empire'; log(s, `🏢 Control taken: ${t.name} is now your subsidiary.`); }
  return { success: true, message: `Bought ${pct}% of ${t.name} for $${cost.toLocaleString()} — stake ${t.playerSharesPct}%${t.boardSeat ? ', board seat held' : ''}.`, cost };
}
export function sellShares(s: AcqState, id: string, pct: number) {
  const t = s.targets.find(x => x.id === id);
  if (!t || t.playerSharesPct <= 0 || t.owned) return { success: false, message: 'No sellable stake.', proceeds: 0 };
  pct = clamp(pct, 1, t.playerSharesPct);
  const proceeds = Math.round(publicValuation(t) * (pct / 100) * 0.98);
  t.playerSharesPct = Math.round((t.playerSharesPct - pct) * 10) / 10;
  if (t.playerSharesPct < 10) t.boardSeat = false;
  return { success: true, message: `Sold ${pct}% of ${t.name} for $${proceeds.toLocaleString()}.`, proceeds };
}

/**
 * Negotiated takeover offer at a premium over valuation for the shares you
 * don't own. Healthy majors reject lowballs (and may adopt a poison pill);
 * distressed sellers accept less. A rival may start a bidding war.
 */
export function takeoverOffer(s: AcqState, id: string, premiumPct: number, money: number, absWeek: number, rng: () => number = Math.random) {
  const t = s.targets.find(x => x.id === id);
  if (!t || t.owned) return { success: false, accepted: false, message: 'Not available.', cost: 0 };
  const remaining = 100 - t.playerSharesPct;
  const price = Math.round(publicValuation(t) * (remaining / 100) * (1 + premiumPct / 100));
  // Antitrust: combined share over 35% in same kind is blocked unless divest first
  const anti = antitrustCheck(s, t);
  if (anti.blocked) {
    return { success: false, accepted: false, antitrust: true, message: `⚖️ Antitrust: combined ${t.kind.toLowerCase()} share ${anti.combined.toFixed(1)}% > ${anti.limit}%. Divest a division first.`, cost: 0 };
  }
  const required = requiredPremium(t);
  const boardBonus = t.boardSeat ? 8 : 0;
  if (premiumPct + boardBonus < required) {
    if (t.tier === 'MAJOR' && !t.poisonPill && premiumPct < required - 12 && rng() < 0.6) {
      t.poisonPill = true;
      log(s, `💊 ${t.name} adopted a poison pill after your lowball — future takeovers cost +25%.`);
      return { success: true, accepted: false, message: `${t.name} rejected ${premiumPct}% premium and adopted a poison pill. Needs ~${required}%${t.boardSeat ? ' (board seat helps)' : ''}.`, cost: 0 };
    }
    // Bidding war chance on rejection of a serious offer
    if (premiumPct >= required - 12 && rng() < 0.5) {
      const rival = s.targets.find(x => x.id !== id && x.kind === 'STUDIO' && !x.owned);
      s.pendingBid = { targetId: id, rivalName: rival?.name || 'A rival studio', rivalPremiumPct: premiumPct + 10, expiresAbsWeek: absWeek + 3 };
      return { success: true, accepted: false, biddingWar: true, message: `⚔️ Bidding war: ${s.pendingBid.rivalName} countered at ${s.pendingBid.rivalPremiumPct}% premium for ${t.name}. Beat it within 3 weeks or lose the target.`, cost: 0 };
    }
    return { success: true, accepted: false, message: `${t.name} rejected ${premiumPct}% premium — board wants ~${required}%.`, cost: 0 };
  }
  const finalPrice = t.poisonPill ? Math.round(price * 1.25) : price;
  if (money < finalPrice) return { success: false, accepted: false, message: `Accepted in principle, but closing needs $${finalPrice.toLocaleString()}.`, cost: 0 };
  t.playerSharesPct = 100; t.owned = true; t.boardSeat = true; t.ceo = 'Player Empire'; t.poisonPill = false;
  if (s.pendingBid?.targetId === id) s.pendingBid = undefined;
  log(s, `🤝 Acquired ${t.name} for $${finalPrice.toLocaleString()} (${premiumPct}% premium)${isDistressed(t) ? ' — distressed sale' : ''}.`);
  return { success: true, accepted: true, message: `🤝 Board voted ${boardVotePct(t, premiumPct)}% yes — ${t.name} acquired for $${finalPrice.toLocaleString()}. Inherited: cash $${t.cash.toLocaleString()}, debt $${(t.debt + t.hiddenDebt).toLocaleString()}, slate ${t.slate.map(x => x.title).join(', ')}.`, cost: finalPrice };
}

/** Divest a division of an owned company: cash in, market share down — clears antitrust. */
export function divest(s: AcqState, id: string) {
  const t = s.targets.find(x => x.id === id);
  if (!t || !t.owned) return { success: false, message: 'You do not own that company.', proceeds: 0 };
  if ((t.divisionsLeft ?? 3) <= 0) return { success: false, message: `${t.name} has no divisions left to divest.`, proceeds: 0 };
  const proceeds = Math.round(valuation(t) * 0.18);
  t.divisionsLeft = (t.divisionsLeft ?? 3) - 1;
  t.marketSharePct = Math.max(0.5, Math.round(t.marketSharePct * 0.7 * 10) / 10);
  t.libraryTitles = Math.round((t.libraryTitles || 0) * 0.82); // division takes its catalogue slice
  log(s, `⚖️ Divested a ${t.name} division for $${proceeds.toLocaleString()} — share now ${t.marketSharePct}%.`);
  return { success: true, message: `Divested division of ${t.name}: +$${proceeds.toLocaleString()}, market share ${t.marketSharePct}%.`, proceeds };
}

/** Merge an owned target into another owned company (or keep brand). Synergy + layoff cost. */
export function mergeCompanies(s: AcqState, fromId: string, intoId: string, keepBrand: boolean, money: number) {
  const from = s.targets.find(x => x.id === fromId);
  const into = s.targets.find(x => x.id === intoId);
  if (!from?.owned || !into?.owned || from.id === into.id) return { success: false, message: 'Both companies must be yours.', cost: 0 };
  const preview = mergerPreview(s, fromId, intoId, keepBrand)!;
  if (preview.antitrustBlocked) return { success: false, message: `⚖️ Antitrust blocks this merger: combined share ${preview.combinedShare}% is over the limit. Divest first.`, cost: 0 };
  const layoffCost = preview.layoffCost;
  if (money < layoffCost) return { success: false, message: `Merger integration/layoffs cost $${layoffCost.toLocaleString()}.`, cost: 0 };
  into.marketSharePct = preview.combinedShare;
  into.cash += from.cash; into.debt += from.debt + from.hiddenDebt;
  into.slate = [...into.slate, ...from.slate];
  into.libraryTitles = preview.libraryAfter;
  if (from.subscribersM) { into.subscribersM = Math.round(((into.subscribersM || 0) + from.subscribersM * 0.92) * 10) / 10;
    into.churnPct = into.churnPct ?? from.churnPct; into.arpuMonthly = into.arpuMonthly ?? from.arpuMonthly; }
  into.synergyWeekly = (into.synergyWeekly || 0) + preview.synergyWeekly;
  into.reputation = preview.reputationAfter;
  from.mergedInto = into.id; from.brandKept = keepBrand; from.marketSharePct = 0;
  log(s, `🔀 Merged ${from.name} into ${into.name} (${keepBrand ? 'brand kept' : 'brand retired'}), layoff/integration $${layoffCost.toLocaleString()}.`);
  return { success: true, message: `${from.name} merged into ${into.name} (board ${Math.round(preview.boardApprovalPct)}% yes${keepBrand ? '' : ', layoff backlash hit reputation'}). Combined share ${into.marketSharePct}%, library ${into.libraryTitles} titles, synergy +$${preview.synergyWeekly.toLocaleString()}/wk.`, cost: layoffCost };
}

/**
 * Weekly tick. Slate releases are deterministic per company/week: hits lift
 * cash/reputation/share price, flops do the opposite and can distress a
 * company into a cheap hostile target. Owned subsidiaries pay real
 * profit/loss; minority stakes pay quarterly dividends only if profitable.
 * Player film hit/scandal moves owned-studio stock sentiment.
 */
export function processAcquisitionsWeek(
  s: AcqState, absWeek: number,
  ctx: { playerFilmHit?: boolean; scandal?: boolean; playerCash?: number; playerStudioValue?: number } = {},
): { moneyDelta: number; messages: string[] } {
  if (s.lastTickAbsWeek === absWeek) return { moneyDelta: 0, messages: [] };
  s.lastTickAbsWeek = absWeek;
  let moneyDelta = 0; const messages: string[] = [];

  for (const t of s.targets) {
    if (t.mergedInto) continue;
    // A slate release roughly every 6 weeks per company
    const rel = seededRand(`${t.id}-release-${Math.floor(absWeek / 6)}`);
    if (absWeek % 6 === Math.floor(seededRand(t.id) * 6) && t.slate.length) {
      const title = t.slate[Math.floor(seededRand(`${t.id}-t-${absWeek}`) * t.slate.length)];
      const perf = (title.strength / 100) * (0.5 + rel); // >0.75 hit, <0.35 flop
      const gross = Math.round(title.budget * perf * 3);
      const profit = Math.round(gross * 0.5 - title.budget);
      t.cash = Math.max(0, t.cash + profit);
      t.lastRelease = `${title.title}: $${gross.toLocaleString()} gross`;
      if (perf > 0.75) { t.reputation = clamp(t.reputation + 3, 0, 100); t.marketSharePct = Math.round(Math.min(38, t.marketSharePct + 0.4) * 10) / 10; t.distressWeeks = 0; }
      else if (perf < 0.35) { t.reputation = clamp(t.reputation - 4, 0, 100); t.marketSharePct = Math.round(Math.max(0.3, t.marketSharePct - 0.4) * 10) / 10; t.distressWeeks += 2; }
      if (t.owned || t.playerSharesPct >= 10) messages.push(`🎬 ${t.name} — ${t.lastRelease} (${profit >= 0 ? '+' : ''}$${profit.toLocaleString()} studio share).`);
    }
    // Weekly operating profit from market share + reputation, minus debt service
    if (t.kind === 'STREAMING' && t.subscribersM) {
      const drift = (seededRand(`${t.id}-subs-${absWeek}`) - 0.46) * 0.02 - ((t.churnPct || 3) - 3) * 0.002;
      t.subscribersM = Math.max(1, Math.round(t.subscribersM * (1 + drift) * 10) / 10);
    }
    const revenue = t.marketSharePct * 6000000 * (t.reputation / 70)
      + (t.subscribersM ? t.subscribersM * 1e6 * (t.arpuMonthly || 0) / 4.33 * 0.18 : 0);
    const debtService = (t.debt + t.hiddenDebt) * 0.0012;
    t.weeklyProfit = Math.round(revenue - debtService - t.slate.length * 4000000 + (t.synergyWeekly || 0));
    // Owned: profit is paid out to the player below, not also banked here.
    if (!t.owned) t.cash = Math.max(0, t.cash + t.weeklyProfit);
    else if (t.weeklyProfit < 0) t.cash = Math.max(0, t.cash + t.weeklyProfit);
    if (t.cash <= 0 || t.weeklyProfit < 0) t.distressWeeks += 1; else if (t.distressWeeks > 0) t.distressWeeks -= 1;

    if (t.owned) {
      moneyDelta += t.weeklyProfit; // subsidiary P&L lands in player cash, real both ways
    } else if (t.playerSharesPct > 0 && absWeek % 13 === 0 && t.weeklyProfit > 0) {
      const div = Math.min(t.cash, Math.round(t.weeklyProfit * 13 * 0.3 * (t.playerSharesPct / 100)));
      if (div > 0) { t.cash -= div; moneyDelta += div; messages.push(`💸 Dividend from ${t.name}: +$${div.toLocaleString()} (${t.playerSharesPct}% stake).`); }
    }
  }
  // Stock sentiment from player's own career
  if (ctx.playerFilmHit || ctx.scandal) {
    for (const t of s.targets.filter(x => x.owned)) {
      t.reputation = clamp(t.reputation + (ctx.playerFilmHit ? 1 : -2), 0, 100);
    }
    if (ctx.scandal) messages.push('📉 Your scandal dragged your studio stocks — reputation down across subsidiaries.');
  }
  // Bidding war expiry: rival wins the target, price jumps
  if (s.pendingBid && absWeek > s.pendingBid.expiresAbsWeek) {
    const t = s.targets.find(x => x.id === s.pendingBid!.targetId);
    if (t && !t.owned) {
      t.cash += Math.round(valuation(t) * 0.1); t.reputation = clamp(t.reputation + 2, 0, 100);
      messages.push(`⚔️ ${s.pendingBid.rivalName} won ${t.name} — target recapitalised, price up.`);
      log(s, messages[messages.length - 1]);
    }
    s.pendingBid = undefined;
  }
  // Hostile bid on player's studio when cash-weak and studio valuable
  if (!s.hostileBidOnPlayer && (ctx.playerStudioValue || 0) > 100000000 && (ctx.playerCash ?? Infinity) < 20000000
      && seededRand(`hostile-${absWeek}`) < 0.25) {
    const bidder = s.targets.find(x => x.tier === 'MAJOR' && !x.owned)?.name || 'Apex Pictures';
    s.hostileBidOnPlayer = { bidder, offer: Math.round((ctx.playerStudioValue || 0) * 1.3), expiresAbsWeek: absWeek + 4 };
    messages.push(`🦈 Hostile bid: ${bidder} offers $${s.hostileBidOnPlayer.offer.toLocaleString()} for your studio. Accept, reject, or poison-pill defence in Studios & Acquisitions.`);
  }
  if (s.hostileBidOnPlayer && absWeek > s.hostileBidOnPlayer.expiresAbsWeek) s.hostileBidOnPlayer = undefined;
  messages.forEach(m => log(s, m));
  return { moneyDelta, messages };
}

export function respondHostileBid(s: AcqState, action: 'ACCEPT' | 'REJECT' | 'POISON_PILL', money: number) {
  const bid = s.hostileBidOnPlayer;
  if (!bid) return { success: false, message: 'No hostile bid active.', moneyDelta: 0, soldStudio: false };
  s.hostileBidOnPlayer = undefined;
  if (action === 'ACCEPT') return { success: true, message: `Sold your studio to ${bid.bidder} for $${bid.offer.toLocaleString()}.`, moneyDelta: bid.offer, soldStudio: true };
  if (action === 'POISON_PILL') {
    const cost = Math.round(bid.offer * 0.03);
    if (money < cost) return { success: false, message: `Poison-pill defence costs $${cost.toLocaleString()}.`, moneyDelta: 0, soldStudio: false };
    log(s, `💊 Poison pill deployed against ${bid.bidder} ($${cost.toLocaleString()}).`);
    return { success: true, message: `Poison pill deployed — ${bid.bidder} walks away. Cost $${cost.toLocaleString()}.`, moneyDelta: -cost, soldStudio: false };
  }
  log(s, `🛡️ Rejected ${bid.bidder}'s hostile bid.`);
  return { success: true, message: `Rejected ${bid.bidder}. They may return if cash stays weak.`, moneyDelta: 0, soldStudio: false };
}
