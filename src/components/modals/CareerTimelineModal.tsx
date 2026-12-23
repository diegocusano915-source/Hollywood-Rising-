/** Roadmap 3 #3 — Career History: filters, search, year chapters, photos. */
import React, { useMemo, useState } from 'react';
import { X, Clock, Search } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { HISTORY_FILTERS, groupTimelineByYear, dedupeTimeline } from '../../services/legacyEngine';
import { THEMES } from '../../theme/colors';
const ICON: Record<string, string> = { ROLE: '🎭', RELEASE: '🎬', AWARD: '🏆', EMPIRE: '🏢', RELATIONSHIP: '💞', MONEY: '💰', POLITICS: '🗳️', SOCIAL: '📸', SCANDAL: '📰', MILESTONE: '⭐' };
export const CareerTimelineModal: React.FC = () => {
  const { setActiveModal, careerTimeline = [], player, settings, legacy } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const [filter, setFilter] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const all = useMemo(() => dedupeTimeline(careerTimeline), [careerTimeline]);
  const filtered = all.filter((e) => (filter === 'ALL' || e.category === filter)
    && (!query || `${e.title} ${e.description}`.toLowerCase().includes(query.toLowerCase())));
  const years = groupTimelineByYear(filtered);
  const throwback = all.find((e) => e.year === (player.dateYear || 2026) - 1 && e.week === player.dateWeek);
  const bio = `${player.firstName} ${player.lastName} — ${player.moviesCompleted || 0} films, ${player.awardsWon || 0} awards, ${(player.fans || 0).toLocaleString()} fans, ${legacy.photos.length} press photos, ${Object.keys(legacy.achievements).length} achievements. The story is still being written.`;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/90 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-3xl max-h-[92vh] rounded-3xl flex flex-col overflow-hidden border-2 shadow-2xl" style={{ backgroundColor: theme.cards, borderColor: theme.borderPrimary }}>
        <div className="p-5 flex items-center justify-between border-b shrink-0" style={{ backgroundColor: theme.headers, borderColor: theme.borderDark }}>
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-purple-500/20 border border-purple-400/40 text-purple-300"><Clock className="w-7 h-7" /></div>
            <div><h2 className="text-xl font-black text-white uppercase tracking-wider">Career History</h2>
            <p className="text-xs text-gray-400">{all.length} recorded events · permanent record</p></div>
          </div>
          <button onClick={() => setActiveModal('none')} className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"><X className="w-6 h-6" /></button>
        </div>
        <div className="p-4 space-y-3 border-b border-white/10 shrink-0">
          <div className="p-3 rounded-2xl bg-purple-500/10 border border-purple-400/30 text-xs text-purple-100">📖 {bio}</div>
          {throwback && <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-100">🕰️ <b>On this week last year:</b> {throwback.title} — {throwback.description}</div>}
          <div className="flex items-center gap-2 bg-black/50 border border-white/10 rounded-2xl px-3 py-2">
            <Search className="w-4 h-4 text-gray-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your history…" className="bg-transparent flex-1 text-white text-xs focus:outline-none" />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">{HISTORY_FILTERS.map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-full text-[11px] font-black whitespace-nowrap cursor-pointer ${filter === f ? 'bg-purple-400 text-black' : 'bg-black/40 text-gray-400 border border-white/10'}`}>{f === 'ALL' ? 'All' : `${ICON[f] || ''} ${f}`}</button>))}</div>
        </div>
        <div className="p-5 overflow-y-auto space-y-6 text-xs">
          {years.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-black/40 border border-white/10">
              <div className="text-4xl">📖</div>
              <h3 className="font-bold text-gray-300 mt-2">{all.length ? 'No events match that filter' : 'Your story starts now'}</h3>
              <p className="text-gray-500 mt-1">Auditions, releases, awards, money, love, politics and scandals all write here automatically.</p>
            </div>
          ) : years.map(({ year, events }) => (
            <div key={year}>
              <div className="flex items-center gap-3 mb-3"><span className="text-lg font-black text-purple-300">{year}</span><span className="flex-1 h-px bg-purple-400/30" /><span className="text-gray-500">{events.length} events</span></div>
              <div className="relative border-l-2 border-purple-500/30 ml-3 pl-5 space-y-3">
                {events.map((e) => (
                  <div key={e.id} className="relative">
                    <div className="absolute -left-[31px] top-1 w-6 h-6 rounded-full bg-black border-2 border-purple-400 grid place-items-center text-[11px]">{ICON[e.category] || '⭐'}</div>
                    <div className="p-3.5 rounded-2xl bg-black/50 border border-white/10 flex gap-3">
                      {e.photoThumb && <img src={e.photoThumb} alt={e.title} className="w-16 h-20 object-cover rounded-xl border border-amber-400/40 shrink-0" />}
                      <div>
                        <div className="flex gap-2 flex-wrap items-center"><span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/40 text-purple-200">{e.category}</span>
                        <span className="text-gray-500">Week {e.week}, {e.year}</span></div>
                        <h4 className="font-black text-white mt-1">{e.title}</h4>
                        <p className="text-gray-300 leading-relaxed">{e.description}</p>
                      </div>
                    </div>
                  </div>))}
              </div>
            </div>))}
        </div>
      </div>
    </div>);
};
