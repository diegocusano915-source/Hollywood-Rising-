/**
 * HOLLYWOOD RISING - BANKROLL & FRANCHISE (Roadmap 4 #9)
 * NPC producers need funding. The player's manager sources deals and sends
 * them to the inbox. The player chooses how much to put in. There is an
 * INVISIBLE ceiling on every deal: offers above it are rejected with a
 * real financing explanation (never shown as a number or a multiplier).
 * Wait through production, then the film hits or flops and the money
 * lands in the player's bank. Franchise deals carry sequel installments,
 * merch share and audience fatigue.
 */

export type BankrollDealType = 'Movie' | 'Series' | 'Streaming Original' | 'Franchise Sequel';
export type BankrollRisk = 'Low' | 'Medium' | 'High' | 'Extreme';
export type BankrollOutcome = 'Blockbuster' | 'Hit' | 'Average' | 'Flop';
export type BankrollKind = 'STANDALONE' | 'FRANCHISE';

export const BANKROLL_MIN_INVEST = 2000000;
export const BANKROLL_MAX_ASK = 1000000000;

/** Internal only — never render this in UI or inbox copy. */
export function bankrollCeiling(ask: number): number {
  return Math.floor(ask * 1.5);
}

export interface FranchiseInfo {
  seriesTitle: string;
  installment: number; // 2 = Part II, etc.
  fatigue: number; // 0-100 audience fatigue
  merchSharePct: number;
  sequelRights: boolean;
}

export interface BankrollDeal {
  id: string;
  title: string;
  type: BankrollDealType;
  kind?: BankrollKind;
  ask: number;
  stopperLimit: number; // invisible ceiling, internal
  expectedReturnPct: number; // internal pricing only, never displayed
  risk: BankrollRisk;
  productionWeeks: number;
  producer: string;
  genre?: string;
  director?: string;
  directorHits?: number;
  directorFlops?: number;
  scriptBuzz?: number; // 0-100 signal
  presalesPct?: number; // % of budget already presold
  coInvestors?: number;
  taxRebatePct?: number;
  franchise?: FranchiseInfo;
  sourceWeek: number;
  sourceYear: number;
  weeksLeft: number;
  status: 'PENDING' | 'EXPIRED' | 'BROKEN';
}

export interface BankrollInvestment {
  id: string;
  dealId: string;
  title: string;
  type: BankrollDealType;
  kind?: BankrollKind;
  producer: string;
  genre?: string;
  ask: number;
  investedAmount: number;
  insuranceCost?: number;
  insured?: boolean;
  underfunded: boolean;
  risk: BankrollRisk;
  expectedReturnPct: number;
  scriptBuzz?: number;
  presalesPct?: number;
  franchise?: FranchiseInfo;
  productionWeeks: number;
  weeksRemaining: number;
  phase: 'PRODUCTION' | 'RELEASED' | 'PAID';
  outcome?: BankrollOutcome;
  multiplier?: number; // internal settlement only, never displayed
  payoutAmount?: number;
  merchAmount?: number;
  netProfit?: number;
  payoutInWeeks?: number;
  releasedWeek?: number;
  sequelOffered?: boolean;
}

export interface BankrollHistoryEntry {
  id: string;
  title: string;
  week: number;
  year: number;
  type: 'PAYOUT' | 'BROKEN' | 'EXPIRED' | 'RELEASED' | 'SILENCE' | 'REJECTED' | 'MERCH' | 'SEQUEL';
  amount?: number;
  outcome?: string;
  message: string;
}

export interface BankrollState {
  version: number;
  trust: number;
  deals: BankrollDeal[];
  investments: BankrollInvestment[];
  history: BankrollHistoryEntry[];
  nextSourceWeek: number;
  nextSourceYear?: number;
  lastProcessedAbsWeek?: number;
  lifetimeInvested?: number;
  lifetimeReturned?: number;
  rejections?: number;
}

const KEY = 'HR_BANKROLL_V1';

const DEAL_TITLES: Record<string, string[]> = {
  Movie: ['Neon City Heist','The Last Horizon','Crimson Tide Rising','Beneath the Static','Midnight in Marrakech','Steel Tempest','The Forgotten Coast','Echoes of Empire','Rogue Protocol','Ashes of Tomorrow','The Silent Signal','Vanishing Point','Harbor of Thieves','The Glass Alibi'],
  Series: ['Crown of Shadows','The Precinct','Glass Empire','Southern Cross','The Cartel Diaries','Terminal City','Kingdom of Sand','Blackwater Bay'],
  'Streaming Original': ['The Algorithm','Deep Field','Night Shift','Hollow Earth','The Feedback Loop','Solar Drift','Zero Day Protocol','Static Bloom'],
};
const FRANCHISE_SERIES = ['Steel Tempest','Rogue Protocol','Crown of Shadows','Neon City','Echoes of Empire','Blackwater','The Silent Signal','Glass Empire'];
const GENRES = ['Action','Drama','Thriller','Comedy','Sci-Fi','Horror','Crime','Romance','Adventure','Mystery'];
const PRODUCERS = ['Marcus Webb','Diana Okafor','Victor Hale','Renata Silva','Kenji Watanabe','Sofia Marchetti','James Calloway','Amina Diallo','Lucas Moreau','Grace Oyelaran'];
const DIRECTORS = ['Elena Voss','Darius Cole','Mira Chen','Jonas Keller','Priya Nair','Tomás Rivera','Ingrid Halvorsen','Felix Adeyemi','Clara Dubois','Ronan Pierce'];
const RISK_WEIGHTS: { risk: BankrollRisk; w: number; returnRange: [number, number] }[] = [
  { risk: 'Low', w: 20, returnRange: [25, 45] },
  { risk: 'Medium', w: 40, returnRange: [35, 65] },
  { risk: 'High', w: 30, returnRange: [55, 85] },
  { risk: 'Extreme', w: 10, returnRange: [75, 110] },
];

function pick<T>(arr: T[], rng: () => number = Math.random): T { return arr[Math.floor(rng() * arr.length)]; }
function uid(prefix: string) { return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`; }
export function fmtMoney(n: number): string {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
}

/** Reasonable producer explanations — varied, never a bare "too much". */
export function overOfferRejection(deal: BankrollDeal, amount: number): string {
  const reasons = [
    `${deal.producer} declined the ${fmtMoney(amount)} offer on "${deal.title}". The financing plan is already structured around the ${fmtMoney(deal.ask)} ask — co-investors hold signed positions, and a single cheque that size would force a renegotiation of ownership, backend points and the tax-rebate filing. They asked you to come back inside the structure they can actually close.`,
    `${deal.producer} passed on ${fmtMoney(amount)} for "${deal.title}". Overshooting the ${fmtMoney(deal.ask)} budget would inflate the production, trigger lender covenants and dilute the presales already contracted. The money has to match the movie they are making — a smaller, structured stake is welcome.`,
    `The "${deal.title}" team rejected ${fmtMoney(amount)}. Their completion bond, rebate paperwork and distributor presales are all priced off the ${fmtMoney(deal.ask)} ask; accepting far beyond it would break those agreements and hand one financier control the other partners never agreed to. They will take a stake that fits the plan.`,
    `${deal.producer} said no to ${fmtMoney(amount)} on "${deal.title}" — not to you, to the shape of it. The syndicate is balanced around ${fmtMoney(deal.ask)}, and an outsized cheque would crowd out partners whose distribution and tax positions the release depends on. Resubmit within the financing structure and the door stays open.`,
  ];
  const seed = Math.abs([...deal.id].reduce((a, c) => a + c.charCodeAt(0), 0) + Math.round(amount / 1000000));
  return reasons[seed % reasons.length];
}

export function migrateBankrollState(state: BankrollState): BankrollState {
  state.deals = (state.deals || []).map((d) => ({
    ...d,
    kind: d.kind || (d.type === 'Franchise Sequel' ? 'FRANCHISE' : 'STANDALONE'),
    stopperLimit: bankrollCeiling(d.ask), // legacy random ceilings normalised, still invisible
    genre: d.genre || 'Drama',
    director: d.director || pick(DIRECTORS),
    directorHits: d.directorHits ?? 3,
    directorFlops: d.directorFlops ?? 1,
    scriptBuzz: d.scriptBuzz ?? 55,
    presalesPct: d.presalesPct ?? 20,
    coInvestors: d.coInvestors ?? 2,
    taxRebatePct: d.taxRebatePct ?? 10,
  }));
  state.investments = state.investments || [];
  state.history = state.history || [];
  state.lifetimeInvested = state.lifetimeInvested ?? state.investments.reduce((a, i) => a + i.investedAmount, 0);
  state.lifetimeReturned = state.lifetimeReturned ?? state.investments.filter((i) => i.phase === 'PAID').reduce((a, i) => a + (i.payoutAmount || 0), 0);
  state.rejections = state.rejections ?? 0;
  return state;
}

export function loadBankrollState(): BankrollState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1) return migrateBankrollState(parsed);
    }
  } catch {}
  const fresh: BankrollState = { version: 1, trust: 50, deals: [], investments: [], history: [], nextSourceWeek: 0, lifetimeInvested: 0, lifetimeReturned: 0, rejections: 0 };
  saveBankrollState(fresh);
  return fresh;
}
export function saveBankrollState(state: BankrollState) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
}

function setNextSource(state: BankrollState, week: number, year: number, delayWeeks: number) {
  const abs = year * 52 + (week - 1) + delayWeeks;
  state.nextSourceWeek = (abs % 52) + 1;
  state.nextSourceYear = Math.floor(abs / 52);
}
function sourceDue(state: BankrollState, week: number, year: number): boolean {
  const dueYear = state.nextSourceYear ?? year;
  return year > dueYear || (year === dueYear && week >= state.nextSourceWeek);
}
export function ensureBankrollInit(state: BankrollState, player: any) {
  if (!player?.representation?.manager?.signed) return;
  if (state.nextSourceWeek === 0) {
    setNextSource(state, player.dateWeek || 1, player.dateYear || 2026, 3);
    saveBankrollState(state);
  }
}

function managerDealCeiling(mgr: any, trust: number): number {
  const cap = mgr?.dealCap || 250000000;
  const tier = mgr?.tier || 2;
  const tierMax = tier === 1 ? 10000000 : tier === 2 ? 60000000 : tier === 3 ? 200000000 : 500000000;
  let ceiling = Math.max(BANKROLL_MIN_INVEST, Math.min(cap, tierMax));
  if (trust >= 95) ceiling = Math.max(ceiling, 1000000000);
  else if (trust >= 80) ceiling = Math.max(ceiling, 750000000);
  return Math.min(ceiling, BANKROLL_MAX_ASK);
}

export function generateBankrollDeal(state: BankrollState, player: any, rng: () => number = Math.random, forceKind?: BankrollKind): BankrollDeal {
  const mgr = player?.representation?.manager;
  const ceiling = managerDealCeiling(mgr, state.trust);
  const trustBoost = 1 + (state.trust - 50) / 200;
  const ask = Math.max(BANKROLL_MIN_INVEST, Math.min(ceiling, Math.floor((BANKROLL_MIN_INVEST + rng() * (ceiling - BANKROLL_MIN_INVEST) * 0.7) * trustBoost / 100000) * 100000));
  let risk: BankrollRisk = 'Medium';
  const r = rng() * 100; let acc = 0;
  for (const rw of RISK_WEIGHTS) { acc += rw.w; if (r <= acc) { risk = rw.risk; break; } }
  const rr = RISK_WEIGHTS.find((x) => x.risk === risk)!;
  const expectedReturnPct = Math.floor(rr.returnRange[0] + rng() * (rr.returnRange[1] - rr.returnRange[0]));
  const kind: BankrollKind = forceKind || (rng() < 0.3 ? 'FRANCHISE' : 'STANDALONE');
  const scriptBuzz = Math.round(25 + rng() * 70);
  const base: BankrollDeal = {
    id: uid('bk'), title: '', type: 'Movie', kind, ask,
    stopperLimit: bankrollCeiling(ask),
    expectedReturnPct, risk,
    productionWeeks: 3 + Math.floor(rng() * 4), // Peter: wait two, three weeks-ish to release window
    producer: pick(PRODUCERS, rng),
    genre: pick(GENRES, rng),
    director: pick(DIRECTORS, rng),
    directorHits: Math.floor(rng() * 8),
    directorFlops: Math.floor(rng() * 4),
    scriptBuzz,
    presalesPct: Math.round(rng() * 55),
    coInvestors: 1 + Math.floor(rng() * 5),
    taxRebatePct: pick([0, 5, 10, 15, 20, 25], rng),
    sourceWeek: player?.dateWeek || 1,
    sourceYear: player?.dateYear || 2026,
    weeksLeft: 6, status: 'PENDING',
  };
  if (kind === 'FRANCHISE') {
    const seriesTitle = pick(FRANCHISE_SERIES, rng);
    const installment = 2 + Math.floor(rng() * 4); // Part II..V
    const numerals = ['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
    base.type = 'Franchise Sequel';
    base.title = `${seriesTitle} ${numerals[installment] || installment}`;
    base.productionWeeks = 4 + Math.floor(rng() * 5);
    base.franchise = {
      seriesTitle, installment,
      fatigue: Math.min(90, Math.round((installment - 2) * 16 + rng() * 22)),
      merchSharePct: 4 + Math.floor(rng() * 9),
      sequelRights: rng() < 0.75,
    };
  } else {
    base.type = pick(['Movie', 'Movie', 'Movie', 'Series', 'Series', 'Streaming Original'] as BankrollDealType[], rng);
    base.title = pick(DEAL_TITLES[base.type], rng);
    if (base.type === 'Series') base.productionWeeks = 6 + Math.floor(rng() * 5);
  }
  return base;
}

/** Outcome odds — script buzz, presales, fatigue and funding all move them. */
export function bankrollOutcomeOdds(inv: BankrollInvestment, trust: number) {
  const odds = inv.underfunded
    ? { Blockbuster: 0.08, Hit: 0.28, Average: 0.34, Flop: 0.30 }
    : { Blockbuster: 0.18, Hit: 0.42, Average: 0.28, Flop: 0.12 };
  const buzzShift = ((inv.scriptBuzz ?? 55) - 55) / 500; // ±~0.09
  odds.Blockbuster += buzzShift; odds.Flop -= buzzShift;
  const presaleShift = (inv.presalesPct ?? 0) / 1000; // up to +0.055 safety
  odds.Hit += presaleShift; odds.Flop -= presaleShift;
  if (inv.franchise) {
    const fatigueShift = inv.franchise.fatigue / 500; // tired audiences flop more
    odds.Flop += fatigueShift; odds.Blockbuster -= fatigueShift * 0.7; odds.Hit -= fatigueShift * 0.3;
  }
  if (trust >= 70) { odds.Blockbuster += 0.05; odds.Flop -= 0.05; }
  (Object.keys(odds) as BankrollOutcome[]).forEach((k) => { odds[k] = Math.max(0.02, odds[k]); });
  const total = Object.values(odds).reduce((a, b) => a + b, 0);
  (Object.keys(odds) as BankrollOutcome[]).forEach((k) => { odds[k] /= total; });
  return odds;
}

export function processBankrollWeek(
  state: BankrollState, player: any, week: number, year: number, rng: () => number = Math.random,
): { moneyDelta: number; messages: { subject: string; body: string; sender: string }[] } {
  migrateBankrollState(state);
  const messages: { subject: string; body: string; sender: string }[] = [];
  let moneyDelta = 0;
  const mgr = player?.representation?.manager;
  const absWeek = year * 52 + (week - 1);
  if (state.lastProcessedAbsWeek === absWeek) return { moneyDelta: 0, messages: [] }; // no double tick
  state.lastProcessedAbsWeek = absWeek;

  if (state.nextSourceYear === undefined) {
    if (!state.nextSourceWeek || state.nextSourceWeek > 52) setNextSource(state, week, year, 3);
    else state.nextSourceYear = year;
  }
  if (state.trust < 25) state.trust = Math.min(25, state.trust + 1);

  // Offer expiry (only meaningful while a manager relationship exists)
  state.deals.forEach((d) => {
    if (d.status !== 'PENDING') return;
    d.weeksLeft -= 1;
    if (d.weeksLeft <= 0) {
      d.status = 'EXPIRED';
      state.history.unshift({ id: uid('hx'), title: d.title, week, year, type: 'EXPIRED', message: `The "${d.title}" offer from ${d.producer} expired — the producer moved on.` });
      if (mgr?.signed) messages.push({
        subject: `❌ Bankroll offer expired: ${d.title}`,
        body: `The ${fmtMoney(d.ask)} funding round on "${d.title}" (${d.producer}) closed without you. Trust intact — a new opportunity will surface soon.`,
        sender: mgr?.name || 'Your Manager',
      });
    }
  });
  state.deals = state.deals.filter((d) => d.status === 'PENDING');

  // Investments always run to payout, manager or no manager — real money in.
  const sequelDeals: BankrollDeal[] = [];
  state.investments.forEach((inv) => {
    if (inv.phase === 'PAID') return;
    if (inv.phase === 'PRODUCTION') {
      inv.weeksRemaining -= 1;
      if (inv.weeksRemaining > 0) return;
      inv.phase = 'RELEASED';
      inv.releasedWeek = week;
      const odds = bankrollOutcomeOdds(inv, state.trust);
      const roll = rng();
      let outcome: BankrollOutcome = 'Flop'; let cursor = 0;
      for (const o of ['Blockbuster', 'Hit', 'Average', 'Flop'] as BankrollOutcome[]) {
        cursor += odds[o];
        if (roll <= cursor) { outcome = o; break; }
      }
      const E = 1 + (inv.expectedReturnPct || 50) / 100;
      let mult = outcome === 'Blockbuster' ? Math.min(3.0, E * 1.45)
        : outcome === 'Hit' ? E * 1.1
        : outcome === 'Average' ? E * 0.85
        : 0.4;
      if (outcome === 'Flop' && inv.insured) mult = 0.72; // completion insurance cushions the fall
      inv.outcome = outcome;
      inv.multiplier = Math.round(mult * 100) / 100;
      inv.payoutInWeeks = 2 + Math.floor(rng() * 2);
      const trustDelta = outcome === 'Blockbuster' ? 12 : outcome === 'Hit' ? 6 : outcome === 'Average' ? 2 : -15;
      state.trust = Math.max(0, Math.min(100, state.trust + trustDelta));
      const creditLine = outcome === 'Blockbuster' || outcome === 'Hit'
        ? '\n• You are credited as Executive Producer and invited to the premiere.' : '';
      state.history.unshift({ id: uid('hx'), title: inv.title, week, year, type: 'RELEASED', outcome, message: `"${inv.title}" released — ${outcome}. Settlement in ${inv.payoutInWeeks} week(s).` });
      messages.push({
        subject: `🎬 RELEASED: "${inv.title}" — ${outcome}`,
        body: `The ${inv.type} you bankrolled has opened.${inv.underfunded ? '\nThe project went out under-funded, and it showed.' : ''}\n\n• Outcome: ${outcome}\n• Your stake: ${fmtMoney(inv.investedAmount)}${creditLine}\n\nThe settlement lands in your bank in ${inv.payoutInWeeks} week(s). Producer trust: ${state.trust}/100.`,
        sender: inv.producer,
      });
    } else if (inv.phase === 'RELEASED') {
      inv.payoutInWeeks = (inv.payoutInWeeks || 2) - 1;
      if ((inv.payoutInWeeks || 0) > 0) return;
      inv.phase = 'PAID';
      inv.payoutAmount = Math.floor(inv.investedAmount * (inv.multiplier || 1));
      // Franchise merch share rides on top when the film worked
      inv.merchAmount = 0;
      if (inv.franchise && (inv.outcome === 'Hit' || inv.outcome === 'Blockbuster')) {
        inv.merchAmount = Math.floor(inv.investedAmount * (inv.franchise.merchSharePct / 100) * (inv.outcome === 'Blockbuster' ? 1.6 : 1));
      }
      const total = inv.payoutAmount + inv.merchAmount;
      inv.netProfit = total - inv.investedAmount - (inv.insuranceCost || 0);
      moneyDelta += total;
      state.lifetimeReturned = (state.lifetimeReturned || 0) + total;
      state.history.unshift({ id: uid('hx'), title: inv.title, week, year, type: 'PAYOUT', amount: inv.netProfit, outcome: inv.outcome, message: `${inv.outcome}: settled ${fmtMoney(total)} into your bank (net ${inv.netProfit >= 0 ? '+' : ''}${fmtMoney(inv.netProfit)}).` });
      messages.push({
        subject: `💰 Bankroll settlement received: ${inv.title}`,
        body: `${inv.producer} wired the settlement straight to your bank.\n\n• Settlement: ${fmtMoney(inv.payoutAmount)}${inv.merchAmount ? `\n• Franchise merch share: ${fmtMoney(inv.merchAmount)}` : ''}\n• Net ${inv.netProfit >= 0 ? 'PROFIT' : 'LOSS'}: ${inv.netProfit >= 0 ? '+' : '-'}${fmtMoney(Math.abs(inv.netProfit))}`,
        sender: inv.producer,
      });
      // Sequel rights: a franchise hit opens the next installment to you first
      if (inv.franchise?.sequelRights && (inv.outcome === 'Hit' || inv.outcome === 'Blockbuster') && !inv.sequelOffered) {
        inv.sequelOffered = true;
        const next = generateBankrollDeal(state, player, rng, 'FRANCHISE');
        next.franchise = {
          seriesTitle: inv.franchise.seriesTitle,
          installment: inv.franchise.installment + 1,
          fatigue: Math.min(95, inv.franchise.fatigue + 14),
          merchSharePct: inv.franchise.merchSharePct,
          sequelRights: true,
        };
        const numerals = ['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
        next.title = `${inv.franchise.seriesTitle} ${numerals[next.franchise.installment] || next.franchise.installment}`;
        next.producer = inv.producer;
        sequelDeals.push(next);
        state.history.unshift({ id: uid('hx'), title: next.title, week, year, type: 'SEQUEL', message: `Sequel rights exercised — "${next.title}" offered to you first.` });
        messages.push({
          subject: `🔥 SEQUEL RIGHTS: "${next.title}" is yours to bankroll first`,
          body: `Because "${inv.title}" worked, your sequel rights put you first in line for "${next.title}".\n\n• Ask: ${fmtMoney(next.ask)}\n• Audience fatigue is rising with each installment — the next one carries more risk.\n\nOpen World → Bankroll & Franchise to decide. The offer expires in 6 weeks.`,
          sender: mgr?.name || inv.producer,
        });
      }
    }
  });
  sequelDeals.forEach((d) => state.deals.unshift(d));

  // Manager sourcing → inbox first, so the player sees it fast
  if (mgr?.signed && sourceDue(state, week, year)) {
    if (state.trust < 25) {
      setNextSource(state, week, year, 3);
      state.history.unshift({ id: uid('hx'), title: 'Producer trust low', week, year, type: 'SILENCE', message: 'Producers went quiet — trust is rebuilding.' });
      messages.push({
        subject: `🤝 ${mgr.name}: producers are hesitant`,
        body: `Your bankroll track record has hurt your standing (Producer Trust ${state.trust}/100). Producers aren't returning calls yet, but your reputation is rebuilding every week. New offers return automatically once trust reaches 25.`,
        sender: mgr.name,
      });
    } else {
      const deal = generateBankrollDeal(state, player, rng);
      state.deals.unshift(deal);
      setNextSource(state, week, year, state.trust >= 80 ? 3 : 4);
      const franchiseLine = deal.franchise
        ? `\n• Franchise installment ${deal.franchise.installment} · merch share ${deal.franchise.merchSharePct}% · audience fatigue ${deal.franchise.fatigue}/100${deal.franchise.sequelRights ? ' · sequel rights included' : ''}` : '';
      messages.push({
        subject: deal.kind === 'FRANCHISE' ? `🔥 FRANCHISE BANKROLL: "${deal.title}"` : `🤝 BANKROLL OPPORTUNITY: "${deal.title}"`,
        body: `${mgr.name} (${mgr.company || 'your manager'}) sourced a funding round that needs your money.\n\n• Project: "${deal.title}" (${deal.type} · ${deal.genre})\n• Producer: ${deal.producer} · Director: ${deal.director} (${deal.directorHits} hits / ${deal.directorFlops} flops)\n• Ask: ${fmtMoney(deal.ask)} — you choose your stake\n• Script buzz: ${deal.scriptBuzz}/100 · presales ${deal.presalesPct}% · ${deal.coInvestors} co-investor(s)${deal.taxRebatePct ? ` · ${deal.taxRebatePct}% tax rebate in the structure` : ''}${franchiseLine}\n• Production: ${deal.productionWeeks} weeks, then it opens — hit or flop, the settlement goes straight to your bank.\n\nOpen World → Bankroll & Franchise to review and invest. The offer expires in 6 weeks.`,
        sender: mgr.name,
      });
    }
  }

  state.history = state.history.slice(0, 60);
  saveBankrollState(state);
  return { moneyDelta, messages };
}

export function investInDeal(
  state: BankrollState, dealId: string, amount: number, playerMoney: number,
  opts: { insured?: boolean; week?: number; year?: number } = {},
): { success: boolean; message: string; brokeDeal?: boolean; rejected?: boolean; newMoney?: number; totalCost?: number } {
  migrateBankrollState(state);
  const deal = state.deals.find((d) => d.id === dealId && d.status === 'PENDING');
  if (!deal) return { success: false, message: 'Deal not found or expired.' };
  if (!Number.isFinite(amount) || amount < BANKROLL_MIN_INVEST) {
    return { success: false, message: `Minimum bankroll stake is ${fmtMoney(BANKROLL_MIN_INVEST)}.` };
  }
  const insuranceCost = opts.insured ? Math.round(amount * 0.03) : 0;
  const totalCost = amount + insuranceCost;
  if (playerMoney < totalCost) {
    return { success: false, message: `Insufficient funds — you have ${fmtMoney(playerMoney)}${insuranceCost ? ` and this stake plus completion insurance needs ${fmtMoney(totalCost)}` : ''}.` };
  }
  const maxActive = state.trust >= 80 ? 3 : 2;
  const activeCount = state.investments.filter((i) => i.phase !== 'PAID').length;
  if (activeCount >= maxActive) {
    return { success: false, message: `Your slate is full — ${maxActive} active bankrolls. Wait for one to settle, or spread across genres next time.` };
  }
  // INVISIBLE CEILING: the offer is rejected with a real explanation.
  // The deal itself stays open so the player can resubmit inside the structure.
  if (amount > bankrollCeiling(deal.ask)) {
    state.rejections = (state.rejections || 0) + 1;
    state.trust = Math.max(0, state.trust - 2);
    state.history.unshift({
      id: uid('hx'), title: deal.title, week: opts.week ?? deal.sourceWeek, year: opts.year ?? deal.sourceYear, type: 'REJECTED',
      message: `${deal.producer} declined an oversized offer on "${deal.title}" — the financing structure could not absorb it.`,
    });
    saveBankrollState(state);
    return { success: false, rejected: true, message: `🚫 ${overOfferRejection(deal, amount)}` };
  }
  const underfunded = amount < deal.ask * 0.7;
  state.investments.unshift({
    id: uid('inv'), dealId: deal.id, title: deal.title, type: deal.type, kind: deal.kind,
    producer: deal.producer, genre: deal.genre, ask: deal.ask, investedAmount: amount,
    insuranceCost, insured: !!opts.insured, underfunded, risk: deal.risk,
    expectedReturnPct: deal.expectedReturnPct, scriptBuzz: deal.scriptBuzz,
    presalesPct: deal.presalesPct, franchise: deal.franchise,
    productionWeeks: deal.productionWeeks, weeksRemaining: deal.productionWeeks, phase: 'PRODUCTION',
  });
  state.deals = state.deals.filter((d) => d.id !== deal.id);
  state.trust = Math.min(100, state.trust + 2);
  state.lifetimeInvested = (state.lifetimeInvested || 0) + amount;
  saveBankrollState(state);
  return {
    success: true, totalCost,
    message: `✅ You bankrolled "${deal.title}" with ${fmtMoney(amount)}${insuranceCost ? ` (+${fmtMoney(insuranceCost)} completion insurance)` : ''}. Production runs ${deal.productionWeeks} weeks — then it opens, and the settlement goes straight to your bank.`,
    newMoney: playerMoney - totalCost,
  };
}

export function bankrollTrustLabel(trust: number): { label: string; color: string } {
  if (trust >= 80) return { label: 'TREASURED', color: '#34d399' };
  if (trust >= 60) return { label: 'RESPECTED', color: '#a3e635' };
  if (trust >= 40) return { label: 'ESTABLISHED', color: '#fbbf24' };
  if (trust >= 25) return { label: 'WATCHED', color: '#fb923c' };
  return { label: 'FROSTY', color: '#f87171' };
}
