/**
 * HOLLYWOOD RISING — Media Center (Roadmap 4 #7) 📰✨
 * Press room: booking offers (talk shows, podcasts, magazine covers,
 * press conferences, red carpets, exclusives), paparazzi moments,
 * crisis playbook for real scandals, gossip/trade outlet relationships,
 * media staff with portraits, and the headline archive. Flashy sky/gold.
 */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { RepresentationFullState } from '../../types/representation';
import { RepresentationService } from '../../services/representationService';
import {
  MEDIA_ROLES, mediaCandidates, ensureMediaHub, staffOf, weeklyPayroll,
  hireMediaStaff, fireMediaStaff, bookingMeta, acceptBooking, declineBooking,
  negotiateBooking, paparazziChoice, CRISIS_PLAYS, crisisCost, runCrisisPlay,
} from '../../services/mediaCenterEngine';
import { ArrowLeft, Newspaper } from 'lucide-react';

interface Props { representationState: RepresentationFullState; onRefresh: () => void; onBack: () => void; }
const money = (n: number) => `$${Math.round(n).toLocaleString()}`;

export const MediaCenterView: React.FC<Props> = ({ representationState, onRefresh, onBack }) => {
  const { player, persistNow } = useGame();
  const hub = ensureMediaHub(representationState);
  const absWeek = (player.dateYear || 2026) * 52 + (player.dateWeek || 1);
  const [tab, setTab] = useState<'PRESS' | 'BOOKINGS' | 'PAPARAZZI' | 'CRISIS' | 'STAFF' | 'ARCHIVE'>('PRESS');
  const [filter, setFilter] = useState('ALL');
  const scandals = representationState.pr.scandals.filter((s) => !s.resolved);
  const offers = hub.bookings.filter((b) => b.status === 'OFFER');
  const booked = hub.bookings.filter((b) => b.status === 'BOOKED');

  const act = (fn: (st: RepresentationFullState) => any) => {
    const st = RepresentationService.getState();
    const h = ensureMediaHub(st);
    const snapshot = JSON.stringify(h);
    const r = fn(st);
    if (!r.ok) { alert(r.message || 'Cannot do that yet.'); return; }
    const charge = r.cost || 0;
    if (charge > 0 && player.money < charge) {
      st.mediaHub = JSON.parse(snapshot);
      alert(`Insufficient funds — needs ${money(charge)}.`);
      return;
    }
    if (charge > 0) player.money -= charge;
    if (r.reward) player.money += r.reward;
    if (r.fanDelta) player.fans = Math.max(0, (player.fans || 0) + r.fanDelta);
    if (r.repDelta) st.reputation.publicReputation = Math.max(0, Math.min(100, st.reputation.publicReputation + r.repDelta));
    if (r.trustDelta) st.reputation.publicTrust = Math.max(0, Math.min(100, st.reputation.publicTrust + r.trustDelta));
    if (r.resolved && r.scandalTitle) {
      const sc = st.pr.scandals.find((s) => s.title === r.scandalTitle && !s.resolved);
      if (sc) { sc.resolved = true; sc.resolutionStrategy = 'Media Center crisis play'; sc.resolutionNote = r.message; }
    }
    RepresentationService.saveState(st);
    persistNow();
    alert(r.message || 'Done 📰');
    onRefresh();
  };

  const tabs: [typeof tab, string][] = [
    ['PRESS', '📰 Press Room'],
    ['BOOKINGS', `🎤 Bookings (${offers.length})`],
    ['PAPARAZZI', '📸 Paparazzi'],
    ['CRISIS', `🚨 Crisis (${scandals.length})`],
    ['STAFF', `👥 Staff (${hub.staff.length})`],
    ['ARCHIVE', `🗞️ Headlines (${representationState.mediaCenter.length})`],
  ];
  const archive = filter === 'ALL' ? representationState.mediaCenter
    : representationState.mediaCenter.filter((m) => m.type === filter);

  return (
    <div className="space-y-4 text-white select-none pb-12">
      <div className="flex items-center justify-between bg-black/60 p-4 rounded-2xl border border-sky-400/30">
        <button onClick={onBack} className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer"><ArrowLeft className="w-4 h-4" /> Back</button>
        <div className="flex items-center gap-2"><Newspaper className="w-5 h-5 text-sky-300" /><h2 className="text-sm font-black uppercase tracking-wider">Media Center 📰✨</h2></div>
      </div>

      <div className="p-5 rounded-3xl border border-sky-300/50 bg-gradient-to-br from-sky-500/30 via-slate-900 to-black shadow-[0_0_40px_rgba(56,189,248,0.3)]">
        <p className="text-[10px] uppercase tracking-widest text-sky-300 font-black">📰✨ Star Media — your press room</p>
        <h3 className="text-2xl font-black mt-1">Media Score {hub.mediaScore}/100 · {hub.appearancesCount} appearances</h3>
        <p className="text-xs text-sky-100/85 mt-1">
          Covers {hub.coversCount} · Fees banked {money(hub.totalFeesEarned)} · Staff {hub.staff.length} ({money(weeklyPayroll(hub))}/wk)
          {absWeek < hub.exclusiveUntilAbsWeek ? ` · 🔥 Exclusive lock-in until week ${((hub.exclusiveUntilAbsWeek - 1) % 52) + 1}` : ''}
        </p>
        <p className="text-[11px] text-gray-300 mt-2">Outlets pitch you as your fame earns it. Book appearances, answer the paparazzi, and when a scandal breaks, run the crisis playbook — fees land straight in your bank.</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`px-3 py-2 rounded-xl text-[11px] font-black whitespace-nowrap cursor-pointer border ${tab === id ? 'bg-sky-400 text-black border-sky-300' : 'bg-white/5 text-gray-300 border-white/10'}`}>{label}</button>
        ))}
      </div>

      {tab === 'PRESS' && (
        <div className="space-y-3">
          {booked.length > 0 && (
            <div className="p-4 rounded-3xl border border-amber-400/40 bg-amber-500/10 space-y-2">
              <h4 className="text-sm font-black">🗓️ Airing this week</h4>
              {booked.map((b) => <p key={b.id} className="text-xs text-amber-100">{bookingMeta(b.kind).icon} {b.title} — {money(b.fee)} to your bank at End Week</p>)}
            </div>
          )}
          <h4 className="text-sm font-black uppercase">🏢 Outlets &amp; relationships</h4>
          {hub.outlets.map((o) => (
            <div key={o.id} className="p-3 rounded-2xl border border-sky-400/20 bg-black/50 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black truncate">{o.kind === 'GOSSIP' ? '🤫' : o.kind === 'MAGAZINE' ? '📰' : o.kind === 'TV' ? '📺' : o.kind === 'PODCAST' ? '🎧' : o.kind === 'TRADE' ? '🎬' : '🗞️'} {o.name}</p>
                <p className="text-[11px] text-gray-400">{o.kind} · Reach {o.reach}</p>
              </div>
              <div className="w-24">
                <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className={`h-full ${o.relationship >= 60 ? 'bg-emerald-400' : o.relationship >= 40 ? 'bg-sky-400' : 'bg-rose-400'}`} style={{ width: `${o.relationship}%` }} /></div>
                <p className="text-[10px] text-gray-400 mt-1 text-right">{o.relationship >= 60 ? 'Friendly' : o.relationship >= 40 ? 'Neutral' : 'Hostile'} {o.relationship}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'BOOKINGS' && (
        <div className="space-y-3">
          {offers.length === 0 && <div className="p-6 rounded-3xl border border-white/10 bg-black/40 text-center text-xs text-gray-400">No offers right now. Offers arrive at End Week, earned by fame — radio and podcasts first, covers and exclusives when you are bigger. A fresh release brings more.</div>}
          {offers.map((b) => (
            <div key={b.id} className="p-4 rounded-3xl border border-sky-400/30 bg-black/50 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black">{bookingMeta(b.kind).icon} {b.title}</h4>
                  <p className="text-[11px] text-gray-400">Fee {money(b.fee)} · +{b.fanGain.toLocaleString()} fans · +{b.fameGain} fame{b.exclusiveLockWeeks ? ` · 🔥 ${b.exclusiveLockWeeks}-week exclusive lock-in` : ''} · expires in {Math.max(0, b.expiresAbsWeek - absWeek)} wk</p>
                </div>
                <span className="px-2 py-1 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-black">{bookingMeta(b.kind).label}</span>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button onClick={() => act((st) => acceptBooking(ensureMediaHub(st), b.id, absWeek))} className="px-3 py-2 rounded-xl bg-sky-400 text-black text-[11px] font-black cursor-pointer">Book it</button>
                <button onClick={() => act((st) => negotiateBooking(ensureMediaHub(st), b.id, absWeek))} className="px-3 py-2 rounded-xl bg-amber-400 text-black text-[11px] font-black cursor-pointer">Negotiate fee ({b.negotiateRounds}/2)</button>
                <button onClick={() => act((st) => declineBooking(ensureMediaHub(st), b.id))} className="px-3 py-2 rounded-xl bg-white/10 text-[11px] font-black cursor-pointer">Decline</button>
              </div>
            </div>
          ))}
          {hub.bookings.filter((b) => b.status === 'DONE').slice(0, 5).map((b) => (
            <p key={b.id} className="text-[11px] text-gray-400">✅ {b.title} — {money(b.fee)} banked</p>
          ))}
        </div>
      )}

      {tab === 'PAPARAZZI' && (
        <div className="space-y-3">
          <p className="text-xs text-gray-300">The cameras find you every week. How you answer is the story. {hub.lastPaparazziAbsWeek === absWeek ? 'Already shot this week — back next week.' : ''}</p>
          {([
            ['POSE', '😎 Pose for them', 'Free. Fans love it, small rep up.'],
            ['IGNORE', '🕶️ Head down, ignore', 'Free. Quiet week, small fan gain.'],
            ['CONFRONT', '😤 Confront them', 'Risky — iconic or a brutal clip. Photographer/liaison soften it.'],
            ['STAGED', '✨ Staged "candid" shoot', `Costs ${money(5000 + (player.fameXp || 0) * 5)}. Perfectly lit, big fan gain.`],
          ] as const).map(([choice, label, detail]) => (
            <button key={choice} disabled={hub.lastPaparazziAbsWeek === absWeek}
              onClick={() => act((st) => paparazziChoice(ensureMediaHub(st), choice, { absWeek, fameXp: player.fameXp || 0, fans: player.fans || 0, money: player.money, reputation: representationState.reputation.publicReputation, scandals }))}
              className="w-full text-left p-4 rounded-3xl border border-sky-400/30 bg-black/50 disabled:opacity-40 cursor-pointer">
              <p className="text-sm font-black">{label}</p><p className="text-[11px] text-gray-400">{detail}</p>
            </button>
          ))}
          {hub.paparazzi.slice(0, 6).map((p) => <p key={p.id} className="text-[11px] text-gray-400">{p.headline} ({p.fanDelta >= 0 ? '+' : ''}{p.fanDelta.toLocaleString()} fans)</p>)}
        </div>
      )}

      {tab === 'CRISIS' && (
        <div className="space-y-3">
          {scandals.length === 0 && <div className="p-6 rounded-3xl border border-emerald-400/30 bg-emerald-500/10 text-center text-xs text-emerald-200">✅ No active scandal. When one breaks, the playbook lives here. A Crisis PR Lead + Press Secretary make every play land harder.</div>}
          {scandals.map((sc) => (
            <div key={sc.id} className="p-4 rounded-3xl border border-rose-400/40 bg-rose-950/30 space-y-3">
              <div>
                <h4 className="text-sm font-black">🚨 {sc.title}</h4>
                <p className="text-[11px] text-rose-200/80">{sc.severity} · reputation damage {sc.reputationDamage}{sc.instigator ? ` · via ${sc.instigator}` : ''}</p>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {CRISIS_PLAYS.map((play) => (
                  <button key={play.id}
                    onClick={() => act((st) => { const r = runCrisisPlay(ensureMediaHub(st), sc, play.id, { absWeek, fameXp: player.fameXp || 0, fans: player.fans || 0, money: player.money, reputation: representationState.reputation.publicReputation, scandals }); return { ...r, scandalTitle: sc.title }; })}
                    className="text-left p-3 rounded-2xl border border-rose-300/30 bg-black/50 cursor-pointer">
                    <p className="text-xs font-black">{play.icon} {play.label}{crisisCost(hub, play.id, player.fameXp || 0) > 0 ? ` — ${money(crisisCost(hub, play.id, player.fameXp || 0))}` : play.id === 'TELL_ALL' ? ` — pays ~${money(20000 + (player.fameXp || 0) * 60)}` : ' — free'}</p>
                    <p className="text-[11px] text-gray-400">{play.detail}</p>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {hub.crisisPlays.slice(0, 5).map((c) => <p key={c.id} className="text-[11px] text-gray-400">🚨 {c.scandalTitle}: {c.outcome}</p>)}
        </div>
      )}

      {tab === 'STAFF' && (
        <div className="space-y-4">
          {MEDIA_ROLES.map((role) => {
            const hired = staffOf(hub, role.id);
            return (
              <div key={role.id} className="p-4 rounded-3xl border border-sky-400/25 bg-black/50 space-y-3">
                <div><h4 className="text-sm font-black">{role.icon} {role.label}</h4><p className="text-[11px] text-gray-400">{role.duty}</p></div>
                {hired ? (
                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-sky-500/10 border border-sky-300/40">
                    <img src={hired.portrait} alt={hired.name} className="w-14 h-14 rounded-2xl object-cover border border-sky-300/50" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-black truncate">{hired.name}</p>
                      <p className="text-[11px] text-gray-400">Quality {hired.quality} · {money(hired.weeklyWage)}/wk</p>
                    </div>
                    <button onClick={() => act((st) => fireMediaStaff(ensureMediaHub(st), hired.id))} className="px-3 py-2 rounded-xl bg-rose-500/20 text-rose-300 text-[11px] font-black cursor-pointer">Fire</button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {mediaCandidates(role.id).map((c) => (
                      <button key={c.id} onClick={() => act((st) => hireMediaStaff(ensureMediaHub(st), c.id, absWeek))} className="p-2 rounded-2xl border border-white/10 bg-white/5 text-left cursor-pointer">
                        <img src={c.portrait} alt={c.name} className="w-full h-20 rounded-xl object-cover" />
                        <p className="text-[11px] font-black mt-1 leading-tight">{c.name}</p>
                        <p className="text-[10px] text-gray-400">Q{c.quality} · {money(c.weeklyWage)}/wk</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'ARCHIVE' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {['ALL', 'Article', 'Magazine Cover', 'TV Interview', 'Podcast', 'Press Conference', 'News Report'].map((cat) => (
              <button key={cat} onClick={() => setFilter(cat)} className={`px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer border ${filter === cat ? 'bg-sky-400 text-black border-sky-300' : 'bg-white/5 text-gray-300 border-white/10'}`}>{cat}</button>
            ))}
          </div>
          {archive.length === 0 && <p className="text-xs text-gray-400 text-center p-6">No headlines yet — book an appearance and make some.</p>}
          {archive.map((item) => (
            <div key={item.id} className="p-4 rounded-2xl border border-white/10 bg-black/60 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 font-black uppercase">{item.type}</span>
                <span className="text-gray-400">{item.dateText}</span>
              </div>
              <p className="text-[10px] uppercase font-bold text-gray-400">{item.source}</p>
              <h4 className="text-sm font-black">{item.title}</h4>
              <p className="text-xs text-gray-300">{item.snippet}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
