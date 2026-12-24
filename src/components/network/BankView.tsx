/**
 * HOLLYWOOD RISING — Bank (roadmap 3 rebuild)
 * Real banking-app interface: balance + card visual, alerts, cashflow
 * forecast, competing NPC-bank loan offers with term preview + DTI check,
 * refinance/payoff, credit cards with real balances, savings goals,
 * searchable categorized activity. Every number from real save state.
 */
import React, { useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { NetworkFullState } from '../../types/network';
import { NetworkService, getWealthBreakdown } from '../../services/networkService';
import * as Bank from '../../services/bankService';
import { ArrowLeft, Bell, Search, AlertTriangle, TrendingUp, Landmark, CreditCard, Target, Receipt, Home, Crown, Users, Gem } from 'lucide-react';

interface Props { onBack: () => void; networkState: NetworkFullState; onUpdateState: (n: NetworkFullState) => void; }

const CARD_TIERS = [
  { id: 'card_basic', name: 'Beverly Hills Basic', minCredit: 300, limit: 2500, fee: 0, perk: 'Starter card · builds credit' },
  { id: 'card_silver', name: 'Rodeo Silver Rewards', minCredit: 500, limit: 10000, fee: 95, perk: '1% cashback dining' },
  { id: 'card_gold', name: 'Century Gold Reserve', minCredit: 620, limit: 30000, fee: 250, perk: '2% cashback · lounge access' },
  { id: 'card_platinum', name: 'Hollywood Platinum', minCredit: 720, limit: 100000, fee: 695, perk: '3% cashback · VIP concierge' },
  { id: 'card_black', name: 'Century Black', minCredit: 800, limit: 500000, fee: 5000, perk: '4% cashback · private jet line' },
];
const $ = (v: number) => `$${Math.round(v).toLocaleString()}`;
const signed = (v: number) => `${v >= 0 ? '+' : '−'}$${Math.abs(Math.round(v)).toLocaleString()}`;

export const BankView: React.FC<Props> = ({ onBack, networkState, onUpdateState }) => {
  const { player, saveData, updateSave } = useGame();
  const [tab, setTab] = useState<'HOME' | 'LOANS' | 'INVEST' | 'CARDS' | 'STAFF' | 'GOALS' | 'ACTIVITY'>('HOME');
  const [investAmt, setInvestAmt] = useState('10000'); const [cdAmt, setCdAmt] = useState('25000');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [query, setQuery] = useState(''); const [catFilter, setCatFilter] = useState('ALL');
  const [moveAmt, setMoveAmt] = useState('5000');
  const [goalName, setGoalName] = useState(''); const [goalTarget, setGoalTarget] = useState('50000'); const [goalWeekly, setGoalWeekly] = useState('1000');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [showAlerts, setShowAlerts] = useState(false);
  const [confirmBankruptcy, setConfirmBankruptcy] = useState(false);

  const bank = networkState.bankAccount;
  const fin = NetworkService.calculateFinancialSummary(networkState, player.money);
  const wealth = getWealthBreakdown(networkState, player.money);
  const offers = useMemo(() => NetworkService.generateLoanOffers(networkState, player), [networkState, player.money, player.dateWeek]);
  const week = player.dateWeek || 1;
  const debtWeekly = Bank.weeklyDebtPayments(bank);
  const dti = Bank.dtiPct(debtWeekly, fin.weeklyIncome);
  const forecast = Bank.cashflowForecast(player.money, fin.weeklyIncome, fin.weeklyExpenses - debtWeekly, debtWeekly, 8);
  const alerts = bank.bankAlerts || [];
  const unread = alerts.filter((a) => !a.read).length;
  const say = (m: string) => { setFeedback(m); setTimeout(() => setFeedback(null), 4500); };
  const commit = (next: NetworkFullState, moneyDelta = 0) => {
    if (moneyDelta !== 0) updateSave({ ...saveData, player: { ...saveData.player, money: Math.max(0, player.money + moneyDelta) } });
    NetworkService.saveState(next); onUpdateState(next);
  };
  const patchBank = (patch: Partial<typeof bank>, moneyDelta = 0) =>
    commit({ ...networkState, bankAccount: { ...bank, ...patch } }, moneyDelta);


  const accept = (id: string) => {
    const r = NetworkService.acceptLoanOffer(networkState, id, player);
    if (r.success) commit(r.nextState, r.cashAdded);
    say(r.message);
  };
  const payoff = (id: string) => {
    const r = NetworkService.repayLoanEarly(networkState, id, player.money, week);
    if (r.success) commit(r.nextState, -r.cashDeducted);
    say(r.message);
  };
  const refi = (id: string) => {
    const r = NetworkService.refinanceLoan(networkState, id, player);
    if (r.success) commit(r.nextState, -r.cashDeducted);
    say(r.message);
  };
  const bankruptcy = () => {
    const r = NetworkService.fileBankruptcy(networkState, player);
    if (r.success) commit(r.nextState);
    setConfirmBankruptcy(false); say(r.message);
  };

  const applyCard = (c: typeof CARD_TIERS[0]) => {
    if ((bank.creditCards || []).includes(c.id)) return say('Already held.');
    if (bank.creditScore < c.minCredit) return say(`Declined — needs score ${c.minCredit}, yours ${bank.creditScore}.`);
    if (player.money < c.fee) return say(`Annual fee ${$(c.fee)} exceeds cash.`);
    patchBank({
      creditCards: [...(bank.creditCards || []), c.id],
      cardLimits: { ...(bank.cardLimits || {}), [c.id]: c.limit },
      cardBalances: { ...(bank.cardBalances || {}), [c.id]: bank.cardBalances?.[c.id] || 0 },
      transactionHistory: c.fee ? [Bank.tx(`${c.name} annual fee`, -c.fee, 'EXPENSE', 'CREDIT_CARD', week), ...(bank.transactionHistory || [])] : bank.transactionHistory,
    }, -c.fee);
    say(`Approved: ${c.name}, limit ${$(c.limit)}.`);
  };
  const chargeCard = (c: typeof CARD_TIERS[0]) => {
    const amt = Math.min(5000, Math.max(100, Math.floor(c.limit * 0.02)));
    const bal = bank.cardBalances?.[c.id] || 0;
    if (bal + amt > c.limit) return say('Over limit — pay balance down first.');
    const fee = Math.round(amt * 0.05);
    patchBank({
      cardBalances: { ...(bank.cardBalances || {}), [c.id]: bal + amt },
      cardUsageCount: (bank.cardUsageCount || 0) + 1,
      transactionHistory: [Bank.tx(`${c.name} cash advance (5% fee)`, amt - fee, 'INCOME', 'CREDIT_CARD', week), ...(bank.transactionHistory || [])].slice(0, 200),
    }, amt - fee);
    say(`Cash advance ${$(amt - fee)} to checking (5% fee ${$(fee)}). Balance ${$(bal + amt)} at 24% APR — minimum ${$(Bank.cardMinimumPayment(bal + amt))}/wk auto-pays.`);
  };
  const payCard = (c: typeof CARD_TIERS[0]) => {
    const bal = bank.cardBalances?.[c.id] || 0; if (bal <= 0) return say('No balance.');
    const amt = Math.min(bal, player.money); if (amt <= 0) return say('No cash to pay with.');
    patchBank({
      cardBalances: { ...(bank.cardBalances || {}), [c.id]: bal - amt },
      cardOnTimeCount: (bank.cardOnTimeCount || 0) + 1,
      transactionHistory: [Bank.tx(`${c.name} payment`, -amt, 'EXPENSE', 'CREDIT_CARD', week), ...(bank.transactionHistory || [])].slice(0, 200),
    }, -amt);
    say(`Paid ${$(amt)} on ${c.name}.`);
  };

  const addGoal = () => {
    const target = Number(goalTarget), weekly = Number(goalWeekly);
    if (!goalName.trim() || target <= 0) return say('Name the goal and set a target.');
    patchBank({ savingsGoals: [...(bank.savingsGoals || []), Bank.newSavingsGoal(goalName.trim(), target, Math.max(0, weekly), week)] });
    setGoalName(''); say(`Goal "${goalName.trim()}" created — ${$(weekly)}/wk auto-saves.`);
  };

  const txs = (bank.transactionHistory || []).filter((t: any) => {
    const label = `${t.description || t.title || ''} ${t.category || ''}`.toLowerCase();
    return (catFilter === 'ALL' || (t.category || '') === catFilter) && label.includes(query.toLowerCase());
  });
  const cats = ['ALL', ...Array.from(new Set((bank.transactionHistory || []).map((t: any) => t.category).filter(Boolean)))];
  const catTotals = useMemo(() => {
    const m: Record<string, number> = {};
    (bank.transactionHistory || []).forEach((t: any) => { m[t.category || 'OTHER'] = (m[t.category || 'OTHER'] || 0) + (t.amount || 0); });
    return Object.entries(m).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6);
  }, [bank.transactionHistory]);
  const maxForecast = Math.max(1, ...forecast.map((f) => Math.abs(f.projectedCash)));
  const unsecuredDebt = (bank.activeLoans || []).filter((l) => !l.collateralId).reduce((s, l) => s + l.balanceRemaining, 0)
    + Object.values(bank.cardBalances || {}).reduce((a, b) => a + b, 0);

  const relationship = Bank.relationshipBalance(bank, player.money);
  const tier = Bank.privateTierFor(relationship);
  const tierInfo = Bank.privateTierInfo(tier);
  const nextTier = Bank.PRIVATE_TIERS.find((r) => r.minRelationship > relationship);
  const tax = Bank.taxStatement(bank, week);
  const cloneBank = () => JSON.parse(JSON.stringify(bank)) as typeof bank;
  const commitBank = (nextBank: typeof bank, moneyDelta = 0) => commit({ ...networkState, bankAccount: nextBank }, moneyDelta);
  const withTx = (b: typeof bank, txs: any[]) => { b.transactionHistory = [...txs, ...(b.transactionHistory || [])].slice(0, 200); return b; };

  const transfer = (dest: 'savingsBalance' | 'businessBalance' | 'offshoreBalance', label: string, dir: 1 | -1) => {
    const amt = Number(moveAmt); if (!amt || amt <= 0) return say('Enter an amount.');
    if (dir === 1 && player.money < amt) return say('Insufficient checking cash.');
    if (dir === -1 && (bank[dest] || 0) < amt) return say(`Insufficient ${label} balance.`);
    patchBank({
      [dest]: (bank[dest] || 0) + dir * amt,
      transactionHistory: [Bank.tx(dir === 1 ? `Transfer to ${label}` : `Withdrawal from ${label}`, dir === 1 ? -amt : amt, 'TRANSFER', label.toUpperCase(), week), ...(bank.transactionHistory || [])].slice(0, 200),
    } as any, -dir * amt);
    say(dir === 1 ? `Moved ${$(amt)} to ${label}.` : `Moved ${$(amt)} to checking.`);
  };
  const openCd = (termWeeks: number) => {
    const amt = Number(cdAmt); if (!amt || amt < 1000) return say('CD minimum is $1,000.');
    if (player.money < amt) return say('Insufficient checking cash for that CD.');
    const b = cloneBank(); const cd = Bank.openCertificate(b, amt, termWeeks, week, relationship);
    commitBank(withTx(b, [Bank.tx(`CD opened — ${termWeeks} wks at ${cd.apyPct}% APY`, -amt, 'TRANSFER', 'CD', week)]), -amt);
    say(`CD locked: ${$(amt)} at ${cd.apyPct}% for ${termWeeks} weeks. Matures week ${cd.maturesWeek}.`);
  };
  const breakCd = (id: string) => { const b = cloneBank(); const r = Bank.breakCertificate(b, id, week); if (r.success) commitBank(withTx(b, r.txs)); say(r.message); };
  const buyInv = (catalogId: string) => {
    const amt = Number(investAmt); if (!amt || amt < 500) return say('Minimum investment is $500.');
    if (player.money < amt) return say('Insufficient checking cash.');
    const b = cloneBank(); const r = Bank.buyInvestment(b, catalogId, amt, week);
    if (r.success) commitBank(withTx(b, [Bank.tx(`Investment purchase`, -amt, 'TRANSFER', 'INVESTMENT', week)]), -amt);
    say(r.message);
  };
  const sellInv = (id: string, all: boolean) => {
    const pos = (bank.investments || []).find((i) => i.id === id); if (!pos) return;
    const amt = all ? pos.value : Number(investAmt);
    const b = cloneBank(); const r = Bank.sellInvestment(b, id, amt, week);
    if (r.success) commitBank(withTx(b, r.txs), r.netCash);
    say(r.message);
  };
  const hire = (candidateId: string) => { const b = cloneBank(); const r = Bank.hireBankStaff(b, candidateId, week, relationship); if (r.success) commitBank(b); say(r.message); };
  const fire = (role: 'MANAGER' | 'ADVISOR' | 'OFFICER') => { const b = cloneBank(); const m = Bank.fireBankStaff(b, role); commitBank(b); say(m); };

  const TABS = [
    { id: 'HOME', label: 'Home', Icon: Home }, { id: 'LOANS', label: 'Loans', Icon: Landmark },
    { id: 'INVEST', label: 'Invest', Icon: TrendingUp }, { id: 'CARDS', label: 'Cards', Icon: CreditCard },
    { id: 'STAFF', label: 'Your Banker', Icon: Users }, { id: 'GOALS', label: 'Goals', Icon: Target },
    { id: 'ACTIVITY', label: 'Activity', Icon: Receipt },
  ] as const;

  return (
    <div className="min-h-screen w-full p-3 sm:p-5 pb-28 overflow-y-auto" style={{ background: '#07080a' }}>
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <button onClick={onBack} className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-gray-200 text-xs font-black flex items-center gap-2 cursor-pointer">
            <ArrowLeft className="w-4 h-4 text-amber-300" /> Back
          </button>
          <span className="text-sm font-black tracking-widest text-amber-200">✨🏦 CROWN PRIVATE BANK ✨</span>
          <button onClick={() => setShowAlerts(!showAlerts)} className="relative p-2.5 rounded-xl bg-white/5 border border-white/10 cursor-pointer">
            <Bell className="w-4 h-4 text-gray-200" />
            {unread > 0 && <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] font-black rounded-full px-1.5 py-0.5">{unread}</span>}
          </button>
        </div>

        {showAlerts && (
          <div className="space-y-2">
            {alerts.length === 0 && <p className="text-xs text-gray-500 bg-white/5 rounded-xl p-3">No alerts yet — payment dues, low balance and credit events land here.</p>}
            {alerts.slice(0, 8).map((a) => (
              <div key={a.id} className="bg-white/5 border border-white/10 rounded-xl p-3">
                <p className="text-xs font-black text-gray-100">{a.title} <span className="text-gray-500 font-mono">· wk {a.week}</span></p>
                <p className="text-[11px] text-gray-400 mt-0.5">{a.detail}</p>
              </div>
            ))}
          </div>
        )}

        {/* Balance + card visual */}
        <div className="rounded-3xl p-5 text-amber-950 shadow-[0_0_45px_rgba(250,204,21,0.35)] border border-amber-200/60" style={{ background: 'radial-gradient(circle at top right, rgba(255,255,255,0.55), transparent 40%), linear-gradient(135deg,#fde68a,#facc15 40%,#b45309 85%)' }}>
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[10px] tracking-[3px] text-amber-900/80 font-black">👑 {tier.toUpperCase()} TIER · CHECKING {Bank.accountNumberFor(player.firstName + player.lastName)}</p>
              <p className="text-4xl font-black font-mono mt-1">{$(player.money)}</p>
              <p className="text-[11px] text-amber-900 font-bold mt-1">Savings {$(bank.savingsBalance)} · CDs {$(Bank.cdTotal(bank))} · Investments {$(Bank.investmentsTotal(bank))}</p>
              <p className="text-[11px] text-amber-900/80 mt-0.5">At Crown {$(relationship)} · Net worth {$(wealth.total)} · Debt {$(wealth.debt)}{nextTier ? ` · ${$(nextTier.minRelationship - relationship)} to ${nextTier.tier}` : ' · 💎 top tier'}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] tracking-widest text-amber-900/80 font-black">CREDIT SCORE</p>
              <p className="text-3xl font-black font-mono">{bank.creditScore}</p>
              <p className="text-[10px] font-black text-amber-900">{Bank.scoreBand(bank.creditScore)} · {bank.reputationRating}</p>
            </div>
          </div>
          <div className="h-2 rounded-full mt-4" style={{ background: 'linear-gradient(90deg,#ef4444,#f59e0b,#22c55e)' }}>
            <div className="h-full flex items-center" style={{ paddingLeft: `${Math.max(0, Math.min(97, ((bank.creditScore - 300) / 550) * 100))}%` }}>
              <span className="w-1.5 h-4 bg-white rounded-full shadow" />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2 mt-4 text-center">
            {[['INCOME/WK', signed(fin.weeklyIncome)], ['SPEND/WK', signed(-fin.weeklyExpenses)], ['DEBT DUE/WK', $(debtWeekly)], ['DTI', `${dti}%`]].map(([k, v]) => (
              <div key={k} className="bg-black/35 text-amber-50 rounded-xl py-2 px-1">
                <p className="text-[8px] tracking-widest text-amber-100/70 font-black">{k}</p>
                <p className="text-xs font-black font-mono">{v}</p>
              </div>
            ))}
          </div>
          {bank.bankruptcy && <p className="mt-3 text-[11px] font-black text-red-200 bg-red-500/20 border border-red-400/40 rounded-xl px-3 py-2">⚠ Bankruptcy on file — no new credit until week {bank.bankruptcy.untilWeek}.</p>}
        </div>

        {feedback && <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/40 text-amber-200 text-xs font-bold text-center">{feedback}</div>}

        <div className="flex gap-1.5 overflow-x-auto">
          {TABS.map(({ id, label, Icon }) => (
            <button key={id} onClick={() => setTab(id)} className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-[11px] font-black whitespace-nowrap cursor-pointer border ${tab === id ? 'bg-amber-400 text-amber-950 border-amber-400' : 'bg-white/5 text-gray-300 border-white/10'}`}>
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        {tab === 'HOME' && (
          <div className="space-y-3">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <p className="text-[10px] tracking-[2px] text-gray-400 font-black flex items-center gap-1.5"><TrendingUp className="w-3.5 h-3.5 text-amber-300" /> CASHFLOW FORECAST — NEXT 8 WEEKS</p>
              <p className="text-[11px] text-gray-400 mt-1">At {signed(fin.weeklyNetChange)}/wk net (income − spend − debt due). Real flows only.</p>
              <div className="flex items-end gap-1.5 h-24 mt-3">
                {forecast.map((f) => (
                  <div key={f.weekOffset} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[8px] font-mono text-gray-400">{f.projectedCash >= 1000 ? `${Math.round(f.projectedCash / 1000)}k` : f.projectedCash}</span>
                    <div className={`w-full rounded-t-md ${f.projectedCash >= 0 ? 'bg-amber-400/80' : 'bg-red-400/80'}`} style={{ height: `${Math.max(4, (Math.abs(f.projectedCash) / maxForecast) * 64)}px` }} />
                    <span className="text-[8px] text-gray-500">+{f.weekOffset}w</span>
                  </div>
                ))}
              </div>
              {forecast.some((f) => f.projectedCash < 0) && <p className="text-[11px] text-red-300 font-bold mt-2">⚠ Forecast goes negative — cut spend, clear debt, or earn more before then.</p>}
            </div>

            <div className="bg-white/5 border border-amber-400/25 rounded-2xl p-4 space-y-3">
              <p className="text-[10px] tracking-[2px] text-amber-200 font-black flex items-center gap-1.5"><Crown className="w-3.5 h-3.5" /> ACCOUNTS & TRANSFERS — {tier} tier: {tierInfo.perk}</p>
              <div className="grid grid-cols-2 gap-2">
                {([['💰 Checking', player.money, 'spendable cash'], ['🐷 Savings', bank.savingsBalance, `${((bank.savingsApy || 0.025) * 100).toFixed(2)}% APY`], ['💼 Business', bank.businessBalance, 'operating account'], ['🌍 Offshore', bank.offshoreBalance, `${((bank.offshoreApy || 0.04) * 100).toFixed(1)}% APY · 20% tax withheld`], ['🔒 CDs locked', Bank.cdTotal(bank), 'see certificates below'], ['📈 Investments', Bank.investmentsTotal(bank), 'equities · bonds · funds']] as [string, number, string][]).map(([k, v, note]) => (
                  <div key={k} className="bg-black/30 border border-white/10 rounded-2xl p-3">
                    <p className="text-[9px] tracking-widest text-gray-400 font-black">{k.toUpperCase()}</p>
                    <p className="text-base font-black font-mono text-gray-100">{$(v)}</p>
                    <p className="text-[9px] text-gray-500">{note}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input type="number" value={moveAmt} onChange={(e) => setMoveAmt(e.target.value)} className="flex-1 min-w-0 bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm font-mono text-white outline-none" aria-label="Transfer amount" />
              </div>
              {([['savingsBalance', 'Savings'], ['businessBalance', 'Business'], ['offshoreBalance', 'Offshore']] as const).map(([dest, label]) => (
                <div key={dest} className="flex gap-2 items-center">
                  <span className="text-[11px] font-black text-gray-300 w-20">{label}</span>
                  <button onClick={() => transfer(dest, label, 1)} className="flex-1 py-2 rounded-xl bg-amber-400 text-amber-950 text-[11px] font-black cursor-pointer">Checking → {label}</button>
                  <button onClick={() => transfer(dest, label, -1)} className="flex-1 py-2 rounded-xl bg-white/10 text-gray-100 text-[11px] font-black cursor-pointer">{label} → Checking</button>
                </div>
              ))}
              <button onClick={() => patchBank({ autoSaveEnabled: !bank.autoSaveEnabled })} className="text-[11px] font-black text-gray-300 cursor-pointer">
                Auto-save 10% of weekly income: <span className={bank.autoSaveEnabled ? 'text-amber-300' : 'text-gray-500'}>{bank.autoSaveEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            <div className="bg-white/5 border border-amber-400/25 rounded-2xl p-4 space-y-3">
              <p className="text-[10px] tracking-[2px] text-amber-200 font-black flex items-center gap-1.5"><Gem className="w-3.5 h-3.5" /> CERTIFICATES OF DEPOSIT — LOCKED, HIGHER INTEREST</p>
              <p className="text-[11px] text-gray-400">Cash locks until maturity, then principal + interest (15% tax withheld) lands in savings. Break early: forfeit interest + 1% fee.</p>
              <div className="flex gap-2">
                <input type="number" value={cdAmt} onChange={(e) => setCdAmt(e.target.value)} className="flex-1 min-w-0 bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm font-mono text-white outline-none" aria-label="CD amount" />
                {Bank.CD_TERMS.map((t) => (
                  <button key={t.termWeeks} onClick={() => openCd(t.termWeeks)} className="px-3 py-2.5 rounded-xl bg-amber-400 text-amber-950 text-[11px] font-black cursor-pointer whitespace-nowrap">{t.label}<br />{Bank.cdApyPct(bank, t.termWeeks, relationship)}%</button>
                ))}
              </div>
              {(bank.certificates || []).map((cd) => (
                <div key={cd.id} className="flex justify-between items-center bg-black/30 border border-white/10 rounded-xl px-3 py-2.5 gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-gray-100">🔒 {$(cd.principal)} CD · {cd.apyPct}% APY · {cd.status}</p>
                    <p className="text-[10px] text-gray-400">Accrued {$(cd.accruedInterest)} · matures week {cd.maturesWeek}</p>
                  </div>
                  {cd.status === 'ACTIVE' && <button onClick={() => breakCd(cd.id)} className="px-3 py-2 rounded-lg bg-red-500/20 border border-red-400/40 text-red-200 text-[10px] font-black cursor-pointer shrink-0">Break early</button>}
                </div>
              ))}
              {(bank.certificates || []).length === 0 && <p className="text-[11px] text-gray-500">No CDs yet — lock spare cash for a better rate than savings.</p>}
            </div>

            {catTotals.length > 0 && (
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                <p className="text-[10px] tracking-[2px] text-gray-400 font-black mb-2">MONEY BY CATEGORY (LEDGER)</p>
                {catTotals.map(([c, v]) => (
                  <div key={c} className="flex justify-between text-xs py-1 border-b border-white/5 last:border-0">
                    <span className="text-gray-300 font-bold">{c}</span>
                    <span className={`font-mono font-black ${v >= 0 ? 'text-amber-300' : 'text-red-300'}`}>{signed(v)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'LOANS' && (
          <div className="space-y-3">
            <p className="text-[11px] text-gray-400">Personal, mortgage, fleet and studio loans — multiple allowed, the limit is debt-to-income. A loan officer cuts APR and adds DTI room; your {tier} tier discounts origination fees. Yours: <b className="text-gray-100">{dti}%</b> ({$(debtWeekly)}/wk due vs {$(fin.weeklyIncome)}/wk income). Miss 4 payments = default; secured loans lose the collateral.</p>
            {(bank.activeLoans || []).map((loan) => {
              const q = Bank.refinanceQuote(loan, bank.creditScore);
              const payoffQ = Bank.payoffQuote(loan, week);
              const pct = Math.min(100, Math.round((1 - loan.balanceRemaining / Math.max(1, loan.principalOriginal || loan.principal)) * 100));
              return (
                <div key={loan.id} className={`bg-white/5 border rounded-2xl p-4 ${loan.status === 'DELINQUENT' ? 'border-red-400/50' : 'border-white/10'}`}>
                  <div className="flex justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-black text-gray-100 truncate">{loan.title || loan.type}</p>
                      <p className="text-[10px] text-gray-400">{loan.lender || 'Bank'} · {loan.kind || ''} · {loan.status}{loan.collateralName ? ` · secured by ${loan.collateralName}` : ''}{(loan.missedStreak || 0) > 0 ? ` · missed ${loan.missedStreak}×` : ''}</p>
                    </div>
                    <p className="text-base font-black font-mono text-gray-100 shrink-0">{$(loan.balanceRemaining)}</p>
                  </div>
                  <div className="h-1.5 bg-white/10 rounded-full mt-3 overflow-hidden"><div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} /></div>
                  <p className="text-[10px] text-gray-400 font-mono mt-2">{pct}% repaid · {$(loan.weeklyPayment)}/wk · {loan.interestRatePct}% APR · {loan.weeksRemaining} wks left · interest paid {$(loan.totalInterestPaid || 0)}</p>
                  <div className="flex gap-2 mt-3">
                    <button onClick={() => payoff(loan.id)} className="flex-1 py-2.5 rounded-xl bg-amber-400 text-amber-950 text-[11px] font-black cursor-pointer">Pay off {$(payoffQ.amount)}{payoffQ.fee ? ` (incl. ${$(payoffQ.fee)} fee)` : ''}</button>
                    <button onClick={() => refi(loan.id)} className={`flex-1 py-2.5 rounded-xl text-[11px] font-black cursor-pointer border ${q.worthwhile ? 'bg-amber-400 text-amber-950 border-amber-400' : 'bg-white/5 text-gray-400 border-white/10'}`}>
                      Refinance {q.apr}%{q.worthwhile ? ` · save ${$(q.savesWeekly)}/wk` : ''}
                    </button>
                  </div>
                </div>
              );
            })}
            {(bank.activeLoans || []).length === 0 && <p className="text-xs text-gray-500 bg-white/5 rounded-xl p-3">No active loans. Shop the banks below — rates follow your credit score.</p>}

            <p className="text-[10px] tracking-[2px] text-gray-400 font-black pt-1">OFFERS — NPC BANKS COMPETE</p>
            {offers.map((o) => {
              const block = NetworkService.loanBlockReason(networkState, o, player);
              const preview = previewId === o.id;
              const p = Bank.loanPreview(o.principal, o.interestRatePct, o.weeksLength, (o.originationFee || 0) / Math.max(1, o.principal));
              return (
                <div key={o.id} className={`bg-white/5 border rounded-2xl p-4 ${block ? 'border-white/5 opacity-70' : 'border-amber-400/30'}`}>
                  <div className="flex justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-black text-gray-100">{o.kind?.replace('_', ' ')} · {$(o.principal)}</p>
                      <p className="text-[10px] text-gray-400">{o.lender} — {o.lenderTagline}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-base font-black font-mono text-amber-300">{o.interestRatePct}% APR</p>
                      <p className="text-[10px] text-gray-400 font-mono">{$(o.weeklyPayment)}/wk × {o.weeksLength}</p>
                    </div>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1.5">{o.description}{o.collateralRequired ? (o.kind === 'FLEET' ? ' Collateral: an owned fleet asset.' : ' Collateral: owned property.') : ''}</p>
                  {preview && (
                    <div className="bg-black/40 rounded-xl p-3 mt-2 text-[11px] font-mono text-gray-300 space-y-1">
                      <p className="flex justify-between"><span>You receive</span><b>{$(p.cashReceived)}</b></p>
                      <p className="flex justify-between"><span>Origination fee</span><b>−{$(p.originationFee)}</b></p>
                      <p className="flex justify-between"><span>Total repaid</span><b>{$(p.totalRepayment)}</b></p>
                      <p className="flex justify-between"><span>Total interest</span><b>{$(p.totalInterest)}</b></p>
                      <p className="flex justify-between"><span>DTI after</span><b>{Bank.dtiPct(debtWeekly + o.weeklyPayment, fin.weeklyIncome)}% (cap {o.maxDtiPct}%)</b></p>
                    </div>
                  )}
                  {block && <p className="text-[11px] text-red-300 font-bold mt-2 flex gap-1.5"><AlertTriangle className="w-3.5 h-3.5 shrink-0" />{block}</p>}
                  <div className="flex gap-2 mt-3">
                    <button onClick={() => setPreviewId(preview ? null : o.id)} className="px-4 py-2.5 rounded-xl bg-white/10 text-gray-100 text-[11px] font-black cursor-pointer">{preview ? 'Hide' : 'Preview terms'}</button>
                    <button onClick={() => accept(o.id)} disabled={!!block} className={`flex-1 py-2.5 rounded-xl text-[11px] font-black ${block ? 'bg-white/5 text-gray-500 cursor-not-allowed' : 'bg-amber-400 text-amber-950 cursor-pointer'}`}>
                      {block ? 'Not eligible' : `Accept — receive ${$(p.cashReceived)}`}
                    </button>
                  </div>
                </div>
              );
            })}

            {unsecuredDebt > 0 && !bank.bankruptcy && (
              <div className="border border-red-400/40 bg-red-500/10 rounded-2xl p-4">
                <p className="text-xs font-black text-red-200">Bankruptcy — last resort</p>
                <p className="text-[11px] text-red-100/80 mt-1">Discharges {$(unsecuredDebt)} unsecured debt. Secured loans stay. Score craters, no new credit for 52 weeks.</p>
                {!confirmBankruptcy
                  ? <button onClick={() => setConfirmBankruptcy(true)} className="mt-3 px-4 py-2.5 rounded-xl bg-red-500/20 border border-red-400/50 text-red-100 text-[11px] font-black cursor-pointer">File bankruptcy…</button>
                  : <div className="flex gap-2 mt-3">
                      <button onClick={bankruptcy} className="flex-1 py-2.5 rounded-xl bg-red-500 text-white text-[11px] font-black cursor-pointer">Yes, file it</button>
                      <button onClick={() => setConfirmBankruptcy(false)} className="flex-1 py-2.5 rounded-xl bg-white/10 text-gray-100 text-[11px] font-black cursor-pointer">Keep paying</button>
                    </div>}
              </div>
            )}
            {(bank.loanHistory || []).length > 0 && (
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                <p className="text-[10px] tracking-[2px] text-gray-400 font-black mb-2">LOAN HISTORY</p>
                {bank.loanHistory.slice(0, 6).map((l) => (
                  <p key={l.id} className="text-[11px] text-gray-300 flex justify-between py-1 border-b border-white/5 last:border-0">
                    <span className="truncate">{l.title || l.type}</span><span className="font-mono font-black shrink-0">{l.status}</span>
                  </p>
                ))}
              </div>
            )}
          </div>
        )}


        {tab === 'INVEST' && (
          <div className="space-y-3">
            <p className="text-[11px] text-gray-400">Managed portfolios — <b className="text-gray-100">equities, bonds and funds</b>. Values move every week and <b className="text-red-300">can fall</b>. Selling withholds {Bank.CAPITAL_GAINS_TAX_PCT}% tax on gains only. A wealth advisor improves drift and calms swings.</p>
            <div className="flex gap-2 items-center bg-white/5 border border-amber-400/25 rounded-2xl p-3">
              <span className="text-[11px] font-black text-gray-300">Amount $</span>
              <input type="number" value={investAmt} onChange={(e) => setInvestAmt(e.target.value)} className="flex-1 min-w-0 bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm font-mono text-white outline-none" aria-label="Investment amount" />
            </div>
            {Bank.INVESTMENT_CATALOG.map((item) => (
              <div key={item.id} className="bg-white/5 border border-white/10 rounded-2xl p-4">
                <div className="flex justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-gray-100">{item.kind === 'EQUITY' ? '📈' : item.kind === 'BOND' ? '🏛️' : '🧺'} {item.name}</p>
                    <p className="text-[10px] text-gray-400">{item.kind} · expected ~{item.driftPct}%/yr · volatility {item.volPct}%</p>
                    <p className="text-[11px] text-gray-400 mt-1">{item.blurb}</p>
                  </div>
                  <button onClick={() => buyInv(item.id)} className="px-4 py-2.5 rounded-xl bg-amber-400 text-amber-950 text-[11px] font-black cursor-pointer shrink-0 self-start">Buy {$(Number(investAmt) || 0)}</button>
                </div>
              </div>
            ))}
            <p className="text-[10px] tracking-[2px] text-gray-400 font-black pt-1">YOUR POSITIONS — {$(Bank.investmentsTotal(bank))}</p>
            {(bank.investments || []).map((pos) => {
              const gain = pos.value - pos.invested;
              return (
                <div key={pos.id} className="bg-black/30 border border-amber-400/25 rounded-2xl p-4">
                  <div className="flex justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-black text-gray-100">{pos.name}</p>
                      <p className="text-[10px] text-gray-400">Invested {$(pos.invested)} · since week {pos.openedWeek}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-base font-black font-mono text-gray-100">{$(pos.value)}</p>
                      <p className={`text-[10px] font-mono font-black ${gain >= 0 ? 'text-amber-300' : 'text-red-300'}`}>{signed(gain)}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <button onClick={() => sellInv(pos.id, false)} className="flex-1 py-2.5 rounded-xl bg-white/10 text-gray-100 text-[11px] font-black cursor-pointer">Sell {$(Number(investAmt) || 0)}</button>
                    <button onClick={() => sellInv(pos.id, true)} className="flex-1 py-2.5 rounded-xl bg-amber-400 text-amber-950 text-[11px] font-black cursor-pointer">Sell all {$(pos.value)}</button>
                  </div>
                </div>
              );
            })}
            {(bank.investments || []).length === 0 && <p className="text-xs text-gray-500 bg-white/5 rounded-xl p-3">No positions yet. Bonds are the calm start; equities swing.</p>}
          </div>
        )}

        {tab === 'STAFF' && (
          <div className="space-y-3">
            <p className="text-[11px] text-gray-400">Your private bank team. Retainers auto-pay weekly from checking — <b className="text-gray-100">if cash can't cover it, they resign</b>. Perks are real and listed on each person.</p>
            {(['MANAGER', 'ADVISOR', 'OFFICER'] as const).map((role) => {
              const current = bank.bankStaff?.[role];
              const label = role === 'MANAGER' ? '👔 Bank Manager' : role === 'ADVISOR' ? '📊 Wealth Advisor' : '🤝 Loan Officer';
              return (
                <div key={role} className="space-y-2">
                  <p className="text-[10px] tracking-[2px] text-amber-200 font-black pt-1">{label.toUpperCase()}{current ? ` — ${current.name} · ${'★'.repeat(current.quality)} · ${$(current.weeklyFee)}/wk · ${current.weeksServed || 0} wks served` : ' — seat empty'}</p>
                  {current && <button onClick={() => fire(role)} className="px-4 py-2 rounded-xl bg-red-500/20 border border-red-400/40 text-red-200 text-[11px] font-black cursor-pointer">Release {current.name}</button>}
                  {Bank.BANK_STAFF_CATALOG.filter((c) => c.role === role).map((c) => {
                    const locked = relationship < c.minRelationship;
                    const isCurrent = current?.candidateId === c.id;
                    return (
                      <div key={c.id} className={`bg-white/5 border rounded-2xl p-4 ${isCurrent ? 'border-amber-400/60' : 'border-white/10'} ${locked ? 'opacity-60' : ''}`}>
                        <div className="flex justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-black text-gray-100">{c.name} <span className="text-amber-300">{'★'.repeat(c.quality)}</span></p>
                            <p className="text-[11px] text-gray-400">{c.duty}</p>
                            <p className="text-[10px] text-gray-500">{locked ? `Serves clients with ${$(c.minRelationship)}+ at Crown (yours ${$(relationship)})` : 'Available now'}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-black font-mono text-gray-100">{$(c.weeklyFee)}/wk</p>
                            <button onClick={() => hire(c.id)} disabled={locked || isCurrent} className={`mt-2 px-4 py-2 rounded-xl text-[11px] font-black ${locked || isCurrent ? 'bg-white/5 text-gray-500 cursor-not-allowed' : 'bg-amber-400 text-amber-950 cursor-pointer'}`}>{isCurrent ? 'Hired ✓' : locked ? 'Locked' : 'Hire'}</button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'CARDS' && (
          <div className="space-y-3">
            <p className="text-[11px] text-gray-400">Real balances: cash advances put money in checking minus a 5% fee, minimums auto-pay weekly, interest 24% APR on balance. Old cashback still pays as a statement credit every 4 weeks. Utilization {Bank.cardUtilizationPct(bank)}% — keep under 30% to build credit.</p>
            {CARD_TIERS.map((c) => {
              const owned = (bank.creditCards || []).includes(c.id);
              const bal = bank.cardBalances?.[c.id] || 0;
              return (
                <div key={c.id} className="rounded-3xl p-5 text-white" style={{ background: owned ? 'linear-gradient(135deg,#1e293b,#0f172a 60%,#020617)' : 'linear-gradient(135deg,#27272a,#18181b)' }}>
                  <div className="flex justify-between">
                    <div>
                      <p className="text-sm font-black">{c.name}</p>
                      <p className="text-[10px] text-gray-400">{c.perk} · fee {$(c.fee)}/yr · min score {c.minCredit}</p>
                    </div>
                    <CreditCard className="w-6 h-6 text-gray-400" />
                  </div>
                  <p className="font-mono tracking-[3px] text-gray-300 mt-4 text-sm">•••• •••• •••• {c.id.slice(-4).padStart(4, '0')}</p>
                  <div className="flex justify-between mt-3 text-[11px] font-mono">
                    <span>Balance <b>{$(bal)}</b></span><span>Limit <b>{$(c.limit)}</b></span>
                    {owned && bal > 0 && <span>Min due <b>{$(Bank.cardMinimumPayment(bal))}/wk</b></span>}
                    {owned && (bank.cardCashbackPending?.[c.id] || 0) > 0 && <span className="text-amber-300">Cashback pending <b>{$(bank.cardCashbackPending?.[c.id] || 0)}</b></span>}
                  </div>
                  {owned && <div className="h-1.5 bg-white/10 rounded-full mt-2 overflow-hidden"><div className={`h-full rounded-full ${bal / c.limit > 0.8 ? 'bg-red-400' : 'bg-amber-400'}`} style={{ width: `${Math.min(100, (bal / c.limit) * 100)}%` }} /></div>}
                  <div className="flex gap-2 mt-4">
                    {!owned
                      ? <button onClick={() => applyCard(c)} className={`flex-1 py-2.5 rounded-xl text-[11px] font-black cursor-pointer ${bank.creditScore >= c.minCredit ? 'bg-amber-400 text-amber-950' : 'bg-white/10 text-gray-400'}`}>Apply{bank.creditScore < c.minCredit ? ` (needs ${c.minCredit})` : ''}</button>
                      : <>
                          <button onClick={() => chargeCard(c)} className="flex-1 py-2.5 rounded-xl bg-white/10 text-gray-100 text-[11px] font-black cursor-pointer">Cash advance {$(Math.min(5000, Math.max(100, Math.floor(c.limit * 0.02))))}</button>
                          <button onClick={() => payCard(c)} className="flex-1 py-2.5 rounded-xl bg-amber-400 text-amber-950 text-[11px] font-black cursor-pointer">Pay balance {$(bal)}</button>
                        </>}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'GOALS' && (
          <div className="space-y-3">
            {(bank.savingsGoals || []).map((g) => (
              <div key={g.id} className="bg-white/5 border border-white/10 rounded-2xl p-4">
                <div className="flex justify-between">
                  <p className="text-sm font-black text-gray-100">🎯 {g.name}</p>
                  <p className="text-xs font-mono font-black text-amber-300">{$(g.saved)} / {$(g.target)}</p>
                </div>
                <div className="h-2 bg-white/10 rounded-full mt-2.5 overflow-hidden"><div className="h-full bg-amber-400 rounded-full" style={{ width: `${Math.min(100, (g.saved / Math.max(1, g.target)) * 100)}%` }} /></div>
                <p className="text-[10px] text-gray-400 mt-1.5">{g.completedWeek ? `Reached week ${g.completedWeek} ✓` : `${$(g.weeklyContribution)}/wk auto-save · ${g.weeklyContribution > 0 ? Math.ceil((g.target - g.saved) / g.weeklyContribution) : '∞'} weeks to go`}</p>
              </div>
            ))}
            {(bank.savingsGoals || []).length === 0 && <p className="text-xs text-gray-500 bg-white/5 rounded-xl p-3">No goals yet — set one below. Contributions move real cash to savings weekly.</p>}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-2">
              <p className="text-[10px] tracking-[2px] text-gray-400 font-black">NEW SAVINGS GOAL</p>
              <input value={goalName} onChange={(e) => setGoalName(e.target.value)} placeholder="Goal name — e.g. House deposit" className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none" />
              <div className="flex gap-2">
                <input type="number" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} placeholder="Target $" className="flex-1 min-w-0 bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm font-mono text-white outline-none" />
                <input type="number" value={goalWeekly} onChange={(e) => setGoalWeekly(e.target.value)} placeholder="$/week" className="flex-1 min-w-0 bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-sm font-mono text-white outline-none" />
              </div>
              <button onClick={addGoal} className="w-full py-3 rounded-xl bg-amber-400 text-amber-950 text-xs font-black cursor-pointer">Create goal</button>
            </div>
          </div>
        )}

        {tab === 'ACTIVITY' && (
          <div className="space-y-3">
            <div className="bg-white/5 border border-amber-400/25 rounded-2xl p-4">
              <p className="text-[10px] tracking-[2px] text-amber-200 font-black">🧾 TAX STATEMENT — LAST 52 WEEKS (FROM LEDGER)</p>
              <div className="grid grid-cols-2 gap-2 mt-3 text-center">
                {([['Interest earned', $(tax.interestEarned)], ['Tax withheld', $(tax.taxWithheld)], ['Investments net', signed(tax.investmentNet)], ['Loan interest paid (life)', $(tax.loanInterestPaidLifetime)], ['Compliance score', `${tax.complianceScore}/100`], ['Audit risk', `${tax.auditRiskPct}%`]] as [string, string][]).map(([k, v]) => (
                  <div key={k} className="bg-black/30 rounded-xl py-2 px-1">
                    <p className="text-[8px] tracking-widest text-gray-500 font-black">{k.toUpperCase()}</p>
                    <p className="text-xs font-black font-mono text-gray-100">{v}</p>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-gray-500 mt-2">Lifetime: gains {signed(tax.capitalGainsLifetime)} · tax withheld {$(tax.taxWithheldLifetime)}. Offshore balances raise audit risk.</p>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-gray-500 absolute left-3 top-3" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search transactions…" className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white outline-none" />
            </div>
            <div className="flex gap-1.5 overflow-x-auto">
              {cats.map((c) => (
                <button key={c} onClick={() => setCatFilter(c)} className={`px-3 py-1.5 rounded-full text-[10px] font-black whitespace-nowrap cursor-pointer border ${catFilter === c ? 'bg-amber-400 text-amber-950 border-amber-400' : 'bg-white/5 text-gray-300 border-white/10'}`}>{c}</button>
              ))}
            </div>
            {txs.length === 0 && <p className="text-xs text-gray-500 bg-white/5 rounded-xl p-3">No transactions match.</p>}
            <div className="space-y-1.5 max-h-[32rem] overflow-y-auto pr-1">
              {txs.slice(0, 100).map((t: any) => (
                <div key={t.id} className="flex justify-between items-center bg-white/5 border border-white/5 rounded-xl px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-100 truncate">{t.description || t.title}</p>
                    <p className="text-[9px] text-gray-500 font-mono">{t.category} · week {t.week}</p>
                  </div>
                  <span className={`font-mono font-black text-xs shrink-0 ${t.amount >= 0 ? 'text-amber-300' : 'text-red-300'}`}>{signed(t.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
