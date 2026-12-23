/** Roadmap 3 #3 — Honest career stats. Zeros are zeros; every number traces to real state. */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { computeCareerStats } from '../../services/legacyEngine';
import { NetworkService } from '../../services/networkService';
import { RepresentationService } from '../../services/representationService';
import { X, TrendingUp } from 'lucide-react';
import { THEMES } from '../../theme/colors';
const fmt = (n: number) => n >= 1e9 ? `$${(n/1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n/1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;
const Spark: React.FC<{ values: number[]; label: string; format?: (n:number)=>string }> = ({ values, label, format }) => {
  if (values.length < 2) return <div className="p-3 rounded-2xl bg-black/40 border border-white/10"><div className="text-gray-400 font-bold">{label}</div><div className="text-gray-500 italic mt-1">Graph builds after your first End Weeks — no invented history.</div></div>;
  const max = Math.max(...values, 1); const min = Math.min(...values, 0);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${36 - ((v - min) / Math.max(1, max - min)) * 32}`).join(' ');
  return (<div className="p-3 rounded-2xl bg-black/40 border border-white/10">
    <div className="flex justify-between"><span className="text-gray-400 font-bold">{label}</span><span className="text-amber-300 font-black">{format ? format(values[values.length-1]) : values[values.length-1].toLocaleString()}</span></div>
    <svg viewBox="0 0 100 40" className="w-full h-12 mt-1" preserveAspectRatio="none"><polyline points={pts} fill="none" stroke="#fbbf24" strokeWidth="2" /></svg>
    <div className="text-[10px] text-gray-500">{values.length} weekly snapshots</div></div>);
};
export const CareerStatsHubModal: React.FC = () => {
  const { setActiveModal, saveData, player, settings, legacy, socialFollowers } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const [tab, setTab] = useState<'METRICS' | 'FILMS' | 'MONEY'>('METRICS');
  const stats = computeCareerStats(saveData.releasedMovies || [], saveData.bookedProjects || [], saveData.trophies || [], saveData.awardHistory || [], player.awardsWon || 0);
  const net = NetworkService.getState();
  const txs = (net.bankAccount?.transactionHistory || []).slice(0, 30);
  const rep = RepresentationService.getState();
  const fanClubMembers = rep.fanClub?.isCreated ? Object.values(rep.fanClub.tierCounts || {}).reduce((a: number, b: any) => a + (Number(b) || 0), 0) : 0;
  const weeks = Math.max(0, ((player.dateYear || 2026) - 2026) * 52 + (player.dateWeek || 1) - 1);
  const cards: [string, string, string][] = [
    ['Career length', `${Math.floor(weeks/52)} yrs ${weeks%52} wks`, `${weeks} weeks played`],
    ['Movies released', `${stats.released}`, stats.released ? 'Real releases only' : 'No releases yet'],
    ['Avg critic score', stats.avgCritic === null ? '—' : `${stats.avgCritic}%`, stats.avgCritic === null ? 'No releases yet' : 'From your released films'],
    ['Avg audience score', stats.avgAudience === null ? '—' : `${stats.avgAudience}%`, stats.avgAudience === null ? 'No releases yet' : 'From your released films'],
    ['Lifetime box office', fmt(stats.totalGross), 'Worldwide gross, your films'],
    ['Highest salary', fmt(stats.highestSalary), stats.highestSalary ? 'Best single payday' : 'No paid role yet'],
    ['Lifetime salary', fmt(stats.lifetimeSalary), 'Booked + released earnings'],
    ['Lifetime royalties', fmt(stats.lifetimeRoyalties), 'Recorded on your releases'],
    ['Awards', `${stats.awardsWon} wins / ${stats.nominations} noms`, 'From trophy & awards history'],
    ['Fans', (player.fans || 0).toLocaleString(), 'Movie/award fans'],
    ['Social followers', socialFollowers.toLocaleString(), 'Across your platforms'],
    ['Fan club members', fanClubMembers.toLocaleString(), rep.fanClub?.isCreated ? 'Real tier members' : 'Fan club not created'],
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-3xl rounded-3xl flex flex-col overflow-hidden border shadow-2xl max-h-[92vh]" style={{ backgroundColor: theme.cards, borderColor: theme.borderPrimary }}>
        <div className="p-5 flex items-center justify-between border-b shrink-0" style={{ backgroundColor: theme.headers, borderColor: theme.borderDark }}>
          <div className="flex items-center gap-3 text-amber-400">
            <div className="p-2.5 rounded-2xl bg-amber-500/20 border border-amber-400/30"><TrendingUp className="w-6 h-6" /></div>
            <div><h2 className="text-lg font-black text-white uppercase tracking-wider">Career Stats — Honest Numbers</h2>
            <p className="text-[11px] text-amber-300">Every figure traces to your real save. Nothing invented.</p></div>
          </div>
          <button onClick={() => setActiveModal('none')} className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <div className="flex gap-2 p-3 bg-black/40 border-b border-white/10 shrink-0">
          {(['METRICS','FILMS','MONEY'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer ${tab===t ? 'bg-amber-400 text-black' : 'bg-black/40 text-gray-400 border border-white/10'}`}>{t === 'METRICS' ? '📊 Metrics & Graphs' : t === 'FILMS' ? `🎬 Filmography (${stats.released})` : '🏦 Money Ledger'}</button>))}
        </div>
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {tab === 'METRICS' && <>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {cards.map(([label, value, sub]) => (
                <div key={label} className="p-3.5 rounded-2xl bg-black/50 border border-amber-500/20">
                  <span className="text-[10px] text-gray-400 uppercase font-bold block">{label}</span>
                  <span className="text-base font-black text-white">{value}</span>
                  <span className="text-[10px] text-gray-500 block">{sub}</span>
                </div>))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Spark label="💰 Cash over time" values={legacy.snapshots.map((s) => s.money)} format={fmt} />
              <Spark label="⭐ Fame XP over time" values={legacy.snapshots.map((s) => s.fameXp)} />
              <Spark label="👥 Fans over time" values={legacy.snapshots.map((s) => s.fans)} />
            </div>
            {stats.biggestHit && <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/30">🔥 <b className="text-white">Biggest hit:</b> <span className="text-emerald-300 font-black">{stats.biggestHit.movieTitle}</span> — {fmt(stats.biggestHit.worldwideGross || 0)} worldwide{stats.lowestGross && stats.lowestGross.id !== stats.biggestHit.id ? <> · Lowest: {stats.lowestGross.movieTitle} ({fmt(stats.lowestGross.worldwideGross || 0)})</> : null}</div>}
            {stats.genreBreakdown.length > 0 && <div className="p-4 rounded-2xl bg-black/40 border border-white/10"><b className="text-amber-300">Genre breakdown</b>{stats.genreBreakdown.map((g) => <div key={g.genre} className="flex justify-between mt-1 text-gray-300"><span>{g.genre} ×{g.count}</span><span className="font-bold text-white">{fmt(g.gross)}</span></div>)}</div>}
          </>}
          {tab === 'FILMS' && (stats.released === 0
            ? <div className="p-10 text-center text-gray-400">🎬 No releases yet — your filmography starts with your first premiere.</div>
            : <div className="space-y-2">{[...(saveData.releasedMovies || [])].sort((a,b)=>(b.worldwideGross||0)-(a.worldwideGross||0)).map((m) => (
              <div key={m.id} className="p-3 rounded-2xl bg-black/40 border border-white/10 flex justify-between gap-3 flex-wrap">
                <div><div className="font-black text-white">{m.movieTitle}</div><div className="text-gray-400">{m.roleType} · {m.genre || 'Genre unlisted'} · {m.studio || 'Studio unlisted'}{m.releaseYear ? ` · ${m.releaseYear}` : ''}</div></div>
                <div className="text-right"><div className="font-black text-emerald-300">{fmt(m.worldwideGross || 0)}</div><div className="text-gray-400">Critics {m.criticRating}% · Audience {m.audienceRating}% · Earned {fmt(m.playerEarnings || 0)}</div></div>
              </div>))}</div>)}
          {tab === 'MONEY' && (txs.length === 0
            ? <div className="p-10 text-center text-gray-400">🏦 No bank transactions recorded yet — salary, retainers and payouts will line up here.</div>
            : <div className="space-y-1.5">{txs.map((tx: any, i: number) => (
              <div key={tx.id || i} className="p-2.5 rounded-xl bg-black/40 border border-white/5 flex justify-between gap-3">
                <span className="text-gray-300">{tx.title}<span className="text-gray-500"> · {tx.dateText || `Week ${tx.week}`}</span></span>
                <span className={`font-black ${tx.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{tx.amount >= 0 ? '+' : '−'}${Math.abs(tx.amount).toLocaleString()}</span>
              </div>))}</div>)}
        </div>
      </div>
    </div>);
};
