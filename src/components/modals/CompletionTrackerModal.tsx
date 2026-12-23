/** Roadmap 3 #3 — 66 permanent achievements with progress + rewards. */
import React, { useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { ACHIEVEMENTS, buildMetrics, evaluateAchievements } from '../../services/legacyEngine';
import { X, Crown, Lock, CheckCircle2, Sparkles } from 'lucide-react';
import { THEMES } from '../../theme/colors';
const tierOf = (rewardCash: number) => rewardCash >= 250000 ? '💎 Platinum' : rewardCash >= 50000 ? '🥇 Gold' : rewardCash >= 10000 ? '🥈 Silver' : '🥉 Bronze';
export const CompletionTrackerModal: React.FC = () => {
  const { setActiveModal, player, saveData, settings, legacy, socialFollowers } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const [cat, setCat] = useState('ALL');
  const { progress, pct } = useMemo(() => {
    const metrics = buildMetrics({
      player, released: saveData.releasedMovies || [], booked: saveData.bookedProjects || [],
      trophies: saveData.trophies || [], awardHistory: saveData.awardHistory || [],
      socialFollowers, relationships: saveData.relationships || [], legacy,
      historyCount: (saveData.careerTimeline || []).length,
    });
    const first = evaluateAchievements(legacy, metrics, player.dateWeek, player.dateYear);
    metrics['completion percent'] = first.pct;
    return evaluateAchievements(first.state, metrics, player.dateWeek, player.dateYear);
  }, [player, saveData, legacy, socialFollowers]);
  const cats = ['ALL', ...Array.from(new Set(ACHIEVEMENTS.map((a) => a.category)))];
  const unlockedCount = progress.filter((a) => a.unlocked).length;
  const nextClosest = [...progress].filter((a) => !a.unlocked && !a.hidden).sort((a, b) => b.pct - a.pct).slice(0, 3);
  const shown = progress.filter((a) => cat === 'ALL' || a.category === cat);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-3xl rounded-3xl flex flex-col overflow-hidden border shadow-2xl max-h-[92vh]" style={{ backgroundColor: theme.cards, borderColor: theme.borderPrimary }}>
        <div className="p-5 flex items-center justify-between border-b shrink-0" style={{ backgroundColor: theme.headers, borderColor: theme.borderDark }}>
          <div className="flex items-center gap-3 text-amber-400">
            <div className="p-2.5 rounded-2xl bg-amber-500/20 border border-amber-400/30"><Crown className="w-6 h-6" /></div>
            <div><h2 className="text-lg font-black text-white uppercase tracking-wider">100% Completion — {ACHIEVEMENTS.length} Achievements</h2>
            <p className="text-[11px] text-amber-300">Unlocks are permanent and pay real rewards on End Week.</p></div>
          </div>
          <button onClick={() => setActiveModal('none')} className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="p-5 rounded-3xl bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-amber-500/20 border border-amber-400/40 text-center space-y-2">
            <div className="text-4xl font-black text-white flex items-center justify-center gap-2">{pct}% <Sparkles className="w-6 h-6 text-amber-300" /></div>
            <div className="w-full bg-black/60 h-3 rounded-full overflow-hidden border border-amber-500/30"><div className="h-full bg-gradient-to-r from-amber-500 to-yellow-300" style={{ width: `${pct}%` }} /></div>
            <div className="text-amber-200 font-bold">{unlockedCount} / {ACHIEVEMENTS.length} unlocked{pct >= 100 ? ' — 🏆 LEGACY COMPLETE. New Game+ glory is yours.' : ''}</div>
          </div>
          {nextClosest.length > 0 && <div className="p-4 rounded-3xl bg-black/40 border border-amber-400/30">
            <b className="text-amber-300">🎯 Closest next unlocks</b>
            {nextClosest.map((a) => <div key={a.id} className="flex justify-between mt-1.5 text-gray-300"><span>{a.title} — {a.current.toLocaleString()} / {a.target.toLocaleString()} {a.metric}</span><span className="font-black text-amber-300">{a.pct}%</span></div>)}
          </div>}
          <div className="flex gap-2 overflow-x-auto pb-1">{cats.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`px-3 py-1.5 rounded-full font-black whitespace-nowrap cursor-pointer ${cat === c ? 'bg-amber-400 text-black' : 'bg-black/40 text-gray-400 border border-white/10'}`}>{c}</button>))}</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {shown.map((a) => a.hidden && !a.unlocked ? (
              <div key={a.id} className="p-3.5 rounded-2xl bg-black/50 border border-dashed border-gray-700 opacity-70 flex gap-3">
                <div className="p-2 rounded-xl bg-gray-800 h-fit"><Lock className="w-5 h-5 text-gray-500" /></div>
                <div><div className="font-black text-gray-300">??? Hidden Achievement</div><div className="text-gray-500 italic">{a.hint || 'Keep playing to discover it.'}</div><div className="text-amber-300 font-bold">{a.category}</div></div>
              </div>
            ) : (
              <div key={a.id} className={`p-3.5 rounded-2xl border ${a.unlocked ? 'bg-amber-500/10 border-amber-400/50' : 'bg-black/40 border-white/10'}`}>
                <div className="flex gap-3">
                  <div className={`p-2 rounded-xl h-fit ${a.unlocked ? 'bg-amber-400 text-black' : 'bg-gray-800 text-gray-500'}`}>{a.unlocked ? <CheckCircle2 className="w-5 h-5" /> : <Lock className="w-5 h-5" />}</div>
                  <div className="flex-1">
                    <div className="font-black text-white">{a.title} <span className="text-[10px] text-amber-300">{tierOf(a.rewardCash)}</span></div>
                    <div className="text-gray-300">{a.description}</div>
                    <div className="text-gray-500">{a.category} · Reward ${a.rewardCash.toLocaleString()} + fame{a.unlock ? ` · unlocked Wk ${a.unlock.week}, ${a.unlock.year}` : ''}</div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <div className="flex-1 h-2 rounded-full bg-gray-800 overflow-hidden"><div className="h-full bg-amber-400" style={{ width: `${a.pct}%` }} /></div>
                      <span className="font-black text-amber-300">{a.current.toLocaleString()} / {a.target.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>))}
          </div>
        </div>
      </div>
    </div>);
};
