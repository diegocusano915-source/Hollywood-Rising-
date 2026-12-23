/**
 * HOLLYWOOD RISING — RADIO & TV INTERVIEWS (premium screen, mockup 05)
 * One visible home for TV, Radio and Podcasts: hero "You're Invited" card
 * (real offers only — no offer, no fake invite), tabs, readable anchor/outlet
 * cards with Invite Ready / Booked / Locked states and locked progress, the
 * "How invites work" strip, and the interview aftermath: anchor clip posts
 * across X/IG/Facebook/TikTok/YouTube, fan/hater/rival/neutral comments,
 * viral meter, replays, anchor drama and the player's response choices.
 * Wiring: World → RADIO and World → TV STATIONS both land here.
 */
import React, { useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { INITIAL_TV_STATIONS, INITIAL_RADIO_STATIONS } from '../../database/worldDatabase';
import {
  buildInterviewQuestions, getAnchor, mergeOffersIntoStations, mergeRadioOffersIntoStations,
  completeTvOffer, completeRadioOffer, loadTvOffers, saveTvOffers, loadRadioOffers, saveRadioOffers,
} from '../../services/tvInterviewEngine';
import {
  estimateInterviewRewards, fmtAudience, stationAudience, stationMedium,
  recordInterviewAftermath, applyAftermathToSocialState, latestAftermath,
  respondToClip, PlayerResponseChoice,
} from '../../services/interviewEcosystem';
import { RepresentationService } from '../../services/representationService';
import { EmpireService } from '../../services/empireService';
import { SocialsService } from '../../services/socialsService';
import { TvInterviewModal } from '../modals/TvInterviewModal';
import { ArrowLeft, Lock, Radio, Tv, Podcast, Flame, MessageCircle, Repeat2, TrendingUp } from 'lucide-react';

type Tab = 'TV' | 'RADIO' | 'PODCAST';
interface Row { st: any; medium: 'TV' | 'RADIO'; tab: Tab }

const AVATAR_GRADIENTS = [
  'linear-gradient(135deg,#7c3aed,#db2777)', 'linear-gradient(135deg,#2563eb,#06b6d4)',
  'linear-gradient(135deg,#dc2626,#f59e0b)', 'linear-gradient(135deg,#059669,#84cc16)',
  'linear-gradient(135deg,#d97706,#facc15)', 'linear-gradient(135deg,#9333ea,#6366f1)',
  'linear-gradient(135deg,#0891b2,#22d3ee)', 'linear-gradient(135deg,#be185d,#fb7185)',
];
const initials = (name: string) =>
  name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'HR';
const gradientFor = (id: string) => AVATAR_GRADIENTS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_GRADIENTS.length];

export const RadioTvInterviewsView: React.FC<{ onBack: () => void; initialTab?: Tab }> = ({ onBack, initialTab = 'TV' }) => {
  const { player, saveData, updateSave, releasedMovies } = useGame();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [refresh, setRefresh] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [active, setActive] = useState<Row | null>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [snoozedWeek, setSnoozedWeek] = useState<string>(() => {
    try { return localStorage.getItem('HR_INTERVIEW_HERO_SNOOZE') || ''; } catch { return ''; }
  });
  const [aftermath, setAftermath] = useState(() => latestAftermath());

  const fame = player.fameXp || 0;
  const movies = player.moviesCompleted || 0;
  const weekKey = `${player.dateYear}_${player.dateWeek}`;

  const rows: Row[] = useMemo(() => {
    void refresh;
    const tv = mergeOffersIntoStations(INITIAL_TV_STATIONS).map((st: any) => ({
      st, medium: 'TV' as const, tab: (stationMedium(st, 'TV') === 'PODCAST' ? 'PODCAST' : 'TV') as Tab,
    }));
    const radio = mergeRadioOffersIntoStations(INITIAL_RADIO_STATIONS).map((st: any) => ({
      st, medium: 'RADIO' as const, tab: (stationMedium(st, 'RADIO') === 'PODCAST' ? 'PODCAST' : 'RADIO') as Tab,
    }));
    return [...tv, ...radio];
  }, [refresh]);

  const locked = (st: any) => fame < st.minFame || movies < st.minMovies;
  const offerOf = (st: any) => st.activeInterviewOffer;
  const isReady = (st: any) => offerOf(st)?.status === 'READY' && !locked(st);
  const isBooked = (st: any) => offerOf(st)?.status === 'PENDING';
  const rank = (r: Row) => isReady(r.st) ? 0 : isBooked(r.st) ? 1 : !locked(r.st) ? 2 : 3;
  const tabRows = rows.filter((r) => r.tab === tab)
    .sort((a, b) => rank(a) - rank(b) || stationAudience(b.st) - stationAudience(a.st));

  // Hero invite: best REAL offer (ready > booked unlocked > held-warm locked)
  const heroRow = useMemo(() => {
    const offers = rows.filter((r) => offerOf(r.st) && offerOf(r.st).status !== 'DONE');
    return offers.sort((a, b) => rank(a) - rank(b) || stationAudience(b.st) - stationAudience(a.st))[0] || null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, fame, movies]);
  const heroSnoozed = snoozedWeek === weekKey && !!heroRow && !isReady(heroRow.st);

  // ---- real career context (same sources as the old TV/Radio desks) ----
  const hasScandal = (saveData as any).representation?.pr?.scandals?.some((s: any) => !s.resolved) || false;
  const partnerNpc = (saveData.relationships || []).find((r: any) => r.id === player.activeRelationshipId)
    || (saveData.relationships || []).find((r: any) => ['Exclusive', 'Engaged', 'Married'].includes(r.stage));
  let rival: any = null; let scandalTitle: string | undefined; let platformFollowers: Record<string, number> = {};
  try { rival = (EmpireService.getState(player).rivalries || []).filter((r: any) => !r.resolved).sort((a: any, b: any) => (b.rivalryScore || 0) - (a.rivalryScore || 0))[0]; } catch {}
  try { scandalTitle = RepresentationService.getActiveScandals()[0]?.title; } catch {}
  try { platformFollowers = SocialsService.getState()?.followers || {}; } catch {}
  const socialFollowers = Object.values(platformFollowers).reduce((a, n) => a + (Number(n) || 0), 0);
  const booked = (saveData.bookedProjects || [])[0] as any;
  const filmInCinemas = (releasedMovies || []).find((m: any) => m.inCinemas) as any;
  const playerCtx = {
    player, latestMovie: releasedMovies[0], totalGross: releasedMovies[0]?.worldwideGross || 0,
    awardsWon: player.awardsWon || 0, hasScandal, fans: player.fans || 0,
    isUnionMember: !!player.isUnionMember, rivalName: rival?.name, rivalHeat: rival?.heatLevel,
    partnerName: partnerNpc?.name, partnerStage: partnerNpc?.stage, scandalTitle,
    bookedTitle: booked?.movieTitle, coStarName: booked?.coStars?.[0] || booked?.cast?.[0],
    socialFollowers, childrenCount: player.childrenCount || 0,
  };

  const trapPreview = (row: Row): string => {
    const anchor = getAnchor(row.st, row.medium);
    if (rival?.name) return `"Your rival ${rival.name} said you got lucky. What do you say back?"`;
    if (scandalTitle) return `"We have to ask about ${scandalTitle}. What really happened?"`;
    if (releasedMovies[0]?.movieTitle) return `"${releasedMovies[0].movieTitle}" changed everything — or did it? ${anchor.name} will press you on the numbers."`;
    if (partnerNpc?.name) return `"You and ${partnerNpc.name} — wedding bells, trouble, or none of our business?"`;
    return `"${anchor.styleLine}"`;
  };

  const launch = (row: Row) => {
    if (!isReady(row.st)) return;
    const key = row.medium === 'TV' ? 'HR_TV_ASKED' : 'HR_RADIO_ASKED';
    let asked: string[] = [];
    try { asked = JSON.parse(localStorage.getItem(key) || '[]'); } catch {}
    const qs = buildInterviewQuestions(playerCtx, row.st, row.medium, asked);
    if (!qs.length) { setFeedback('No questions available right now — try again next week.'); return; }
    setQuestions(qs);
    setActive(row);
  };

  const acceptInvite = (row: Row) => {
    if (isReady(row.st)) { launch(row); return; }
    if (locked(row.st)) return;
    // Confirm a booked invite — persisted on the real offer.
    const load = row.medium === 'TV' ? loadTvOffers : loadRadioOffers;
    const save = row.medium === 'TV' ? saveTvOffers : saveRadioOffers;
    const offers = load() as any[];
    const entry = offers.find((o) => o.stationId === row.st.id);
    if (entry) { entry.offer.accepted = true; save(offers as any); }
    setRefresh((n) => n + 1);
    setFeedback(`✅ Invite accepted — ${row.st.name} airs in ${offerOf(row.st)?.scheduledInWeeks ?? 1} week(s). ${getAnchor(row.st, row.medium).name} is prepping the trap questions.`);
  };

  const snooze = () => {
    try { localStorage.setItem('HR_INTERVIEW_HERO_SNOOZE', weekKey); } catch {}
    setSnoozedWeek(weekKey);
  };

  const handleComplete = (result: any, chosen: any[]) => {
    if (!active) return;
    const p = { ...player };
    p.money = (p.money || 0) + result.cashEarned;
    p.fans = (p.fans || 0) + result.fansGained;
    p.fameXp = (p.fameXp || 0) + result.fameXpGained;
    if (result.pressChange) p.publicReputation = Math.max(0, Math.min(100, (p.publicReputation ?? 50) + result.pressChange));
    if (result.industryChange) p.industryRespect = Math.max(0, Math.min(100, (p.industryRespect ?? 50) + result.industryChange));
    if (active.medium === 'TV') completeTvOffer(active.st.id); else completeRadioOffer(active.st.id);
    const key = active.medium === 'TV' ? 'HR_TV_ASKED' : 'HR_RADIO_ASKED';
    try {
      const asked = JSON.parse(localStorage.getItem(key) || '[]');
      localStorage.setItem(key, JSON.stringify([...asked, ...questions.map((q) => q.id)].slice(-60)));
    } catch {}
    if (result.scandalTriggered) { try { RepresentationService.addInterviewScandal(player, result.stationName); } catch {} }
    let relationships = saveData.relationships;
    if (result.partnerChange && partnerNpc) {
      relationships = relationships.map((r: any) => r.id === partnerNpc.id
        ? { ...r, relationshipLevel: Math.max(0, Math.min(100, r.relationshipLevel + result.partnerChange)) } : r);
    }
    updateSave({ ...saveData, player: p, relationships });

    // ECOSYSTEM: anchor clips the moment everywhere; each platform's own
    // followers move separately; aftermath panel below shows the whole week.
    let rec: any = null;
    try {
      rec = recordInterviewAftermath({
        result, chosen, questions, station: active.st, medium: active.medium, player: p,
        playerHandle: SocialsService.getHandle('twitter', p),
        platformFollowers, rivalName: rival?.name, partnerName: partnerNpc?.name,
        studioName: filmInCinemas?.studio || releasedMovies[0]?.studio,
        filmInCinemas: filmInCinemas?.movieTitle,
      });
      const social = SocialsService.getState();
      applyAftermathToSocialState(social, rec);
      SocialsService.saveState(social);
      setAftermath({ ...rec });
    } catch (e) { console.error('interview ecosystem', e); }

    setFeedback(`🔴 Aired on ${result.stationName}: +$${result.cashEarned.toLocaleString()} fee · +${result.fansGained.toLocaleString()} fans · +${result.fameXpGained} XP` +
      (rec ? ` · 🎬 Clip posted on X/IG/Facebook/TikTok/YouTube — viral meter ${rec.viralMeter}/100. See Aftermath below.` : '') +
      (result.scandalTriggered ? ' · 📰 Soundbite scandal — check Representation → PR' : ''));
    setActive(null);
    setRefresh((n) => n + 1);
    setTimeout(() => {
      document.getElementById('interview-aftermath')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 350);
  };

  const handleRespond = (choice: PlayerResponseChoice) => {
    if (!aftermath) return;
    const res = respondToClip(aftermath.id, choice);
    if (!res.ok) { setFeedback(res.note); return; }
    const p = { ...player };
    p.fans = Math.max(0, (p.fans || 0) + res.fansDelta);
    p.publicReputation = Math.max(0, Math.min(100, (p.publicReputation ?? 50) + res.reputationDelta));
    updateSave({ ...saveData, player: p });
    setAftermath(latestAftermath());
    setFeedback(`💬 ${res.note} (${res.fansDelta >= 0 ? '+' : ''}${res.fansDelta.toLocaleString()} fans · reputation ${res.reputationDelta >= 0 ? '+' : ''}${res.reputationDelta})`);
  };

  const readyCount = rows.filter((r) => isReady(r.st)).length;
  const nextLocked = rows.filter((r) => locked(r.st)).sort((a, b) => a.st.minFame - b.st.minFame)[0];

  const statusPill = (row: Row) => {
    const offer = offerOf(row.st);
    if (isReady(row.st)) return <span className="text-[10px] font-black px-2.5 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 whitespace-nowrap">● INVITE READY</span>;
    if (isBooked(row.st)) return <span className="text-[10px] font-black px-2.5 py-1.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 whitespace-nowrap">BOOKED · {offer.scheduledInWeeks} WK{offer.accepted ? ' ✓' : ''}</span>;
    if (locked(row.st)) return <span className="text-[10px] font-black px-2.5 py-1.5 rounded-full bg-red-500/15 text-red-300 border border-red-400/30 whitespace-nowrap">LOCKED</span>;
    if (offer?.status === 'DONE') return <span className="text-[10px] font-black px-2.5 py-1.5 rounded-full bg-white/10 text-gray-300 border border-white/15 whitespace-nowrap">AIRED ✓</span>;
    return <span className="text-[10px] font-black px-2.5 py-1.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-400/30 whitespace-nowrap">UNLOCKED</span>;
  };

  return (
    <div className="min-h-screen w-full flex flex-col select-none overflow-y-auto pb-28"
      style={{ background: 'linear-gradient(180deg,#2a1030 0%,#17102e 34%,#0d0f1e 100%)' }}>
      <div className="px-4 pt-4 pb-3 max-w-[560px] w-full mx-auto space-y-3.5">
        {/* header */}
        <div className="flex items-center justify-between">
          <button onClick={onBack} aria-label="Back to World"
            className="w-9 h-9 rounded-full bg-white/10 border border-white/15 text-white flex items-center justify-center cursor-pointer">
            <ArrowLeft className="w-4.5 h-4.5" />
          </button>
          <span className="text-[11px] font-black tracking-[2.5px] text-amber-400">RADIO &amp; TV</span>
          <span className={`text-[11px] font-black px-3 py-1.5 rounded-full whitespace-nowrap ${readyCount ? 'bg-red-500 text-white' : 'bg-white/10 text-gray-300 border border-white/15'}`}>
            ● {readyCount ? `LIVE · ${readyCount}` : 'INVITES'}
          </span>
        </div>
        <h1 className="font-serif text-[38px] leading-none font-black text-white -mt-1">Interviews</h1>

        {feedback && <div className="p-3 rounded-2xl bg-amber-400/15 border border-amber-400/40 text-amber-100 text-[13px] font-semibold leading-snug">{feedback}</div>}

        {/* HERO — You're Invited (real offer only) */}
        {heroRow && !heroSnoozed ? (() => {
          const st = heroRow.st;
          const anchor = getAnchor(st, heroRow.medium);
          const est = estimateInterviewRewards(player, st, heroRow.medium);
          const offer = offerOf(st);
          return (
            <section className="rounded-3xl border border-amber-400/50 bg-[#1b1633]/90 p-4 shadow-[0_0_40px_rgba(245,185,66,0.15)]">
              <div className="flex items-start gap-3">
                <div className="w-16 h-16 rounded-full shrink-0 flex items-center justify-center text-white text-xl font-black border-2 border-amber-300/70"
                  style={{ background: gradientFor(st.id) }}>{initials(anchor.name)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-black tracking-[2px] text-amber-400">YOU&apos;RE INVITED</p>
                  <h2 className="font-serif text-[25px] leading-tight font-black text-white">{st.name}</h2>
                  <p className="text-[13px] text-gray-300">with {anchor.name} · {anchor.label}</p>
                </div>
                <div className="flex items-end gap-[3px] h-9 shrink-0" aria-hidden>
                  {[10, 22, 34, 18, 30, 14, 26, 36, 20, 12].map((h, i) => (
                    <span key={i} className="w-[3.5px] rounded bg-teal-300/90 block" style={{ height: h }} />
                  ))}
                </div>
              </div>
              <p className="text-[15px] text-gray-100 leading-snug mt-3">{trapPreview(heroRow)}</p>
              <p className="text-[12px] text-gray-400 mt-1.5">
                {fmtAudience(stationAudience(st))} {heroRow.tab === 'TV' ? 'viewers' : heroRow.tab === 'PODCAST' ? 'plays' : 'listeners'}
                {isBooked(st) ? ` · airs in ${offer.scheduledInWeeks} week(s)` : ''}
                {locked(st) ? ` · held warm — unlocks at ${st.minFame.toLocaleString()} fame + ${st.minMovies} films` : ''}
              </p>
              <div className="flex items-center gap-2.5 mt-3.5">
                <button onClick={() => acceptInvite(heroRow)} disabled={locked(st)}
                  className="flex-1 py-3 rounded-full bg-amber-400 text-black text-[15px] font-black cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
                  {isReady(st) ? '🔴 Go live now' : offer.accepted ? '✓ Invite accepted' : 'Accept invite'}
                </button>
                <button onClick={snooze}
                  className="px-6 py-3 rounded-full bg-white/10 border border-white/20 text-white text-[15px] font-bold cursor-pointer">Later</button>
                <div className="text-right shrink-0">
                  <p className="text-[13px] font-black text-emerald-300 leading-tight">+${fmtAudience(est.fee)}</p>
                  <p className="text-[12px] font-bold text-emerald-300/80 leading-tight">+{fmtAudience(est.fans)} fans</p>
                </div>
              </div>
            </section>
          );
        })() : (
          <section className="rounded-3xl border border-white/15 bg-[#1b1633]/90 p-4">
            <p className="text-[11px] font-black tracking-[2px] text-amber-400">{heroSnoozed ? 'INVITE SNOOZED FOR THIS WEEK' : 'NO INVITE YET'}</p>
            <h2 className="font-serif text-[24px] font-black text-white leading-tight mt-1">
              {heroSnoozed ? `${heroRow!.st.name} will wait — this week.` : 'Anchors call when there is news.'}
            </h2>
            <p className="text-[14px] text-gray-300 leading-snug mt-1.5">
              Release films, gain fame, survive scandals — invites are earned, never invented.
              {!player.representation?.manager?.signed && ' Hire a manager to get TV bookings'}
              {!player.representation?.agent?.signed && ' and an agent for radio'}
              {(!player.representation?.manager?.signed || !player.representation?.agent?.signed) ? '.' : ''}
              {nextLocked ? ` Next unlock: ${nextLocked.st.name} at ${nextLocked.st.minFame.toLocaleString()} fame + ${nextLocked.st.minMovies} films (you: ${fame.toLocaleString()} fame, ${movies} film${movies === 1 ? '' : 's'}).` : ''}
            </p>
            {heroSnoozed && (
              <button onClick={() => { try { localStorage.removeItem('HR_INTERVIEW_HERO_SNOOZE'); } catch {} setSnoozedWeek(''); }}
                className="mt-3 px-5 py-2.5 rounded-full bg-amber-400 text-black text-[14px] font-black cursor-pointer">Show invite</button>
            )}
          </section>
        )}

        {/* tabs */}
        <div className="grid grid-cols-3 gap-2">
          {([['TV', Tv], ['RADIO', Radio], ['PODCAST', Podcast]] as Array<[Tab, any]>).map(([t, Icon]) => (
            <button key={t} onClick={() => setTab(t)}
              className={`py-3 rounded-full text-[15px] font-black flex items-center justify-center gap-1.5 cursor-pointer ${tab === t ? 'bg-white text-black' : 'bg-[#241d45] text-gray-200 border border-white/10'}`}>
              <Icon className="w-4 h-4" /> {t === 'PODCAST' ? 'Podcasts' : t === 'RADIO' ? 'Radio' : 'TV'}
            </button>
          ))}
        </div>

        <div className="flex items-end justify-between">
          <h3 className="font-serif text-[22px] font-black text-white">Anchors &amp; outlets</h3>
          <span className="text-[12px] text-gray-400">Invites earned by fame</span>
        </div>
        <p className="text-[13px] text-gray-400 -mt-2">You: <b className="text-white">{fame.toLocaleString()} fame</b> · <b className="text-white">{movies} film{movies === 1 ? '' : 's'}</b> completed</p>

        {/* cards */}
        <div className="space-y-2.5">
          {tabRows.map((row) => {
            const st = row.st;
            const anchor = getAnchor(st, row.medium);
            const isLocked = locked(st);
            const famePct = st.minFame > 0 ? Math.min(100, (fame / st.minFame) * 100) : 100;
            const filmPct = st.minMovies > 0 ? Math.min(100, (movies / st.minMovies) * 100) : 100;
            return (
              <article key={st.id} className={`rounded-3xl border p-3.5 flex gap-3 ${isReady(st) ? 'border-emerald-400/50 bg-[#16283a]' : 'border-white/10 bg-[#1a1730]'}`}>
                <div className="w-14 h-14 rounded-full shrink-0 flex items-center justify-center text-white text-[17px] font-black border-2 border-white/25"
                  style={{ background: gradientFor(st.id) }}>{initials(row.tab === 'RADIO' ? st.name : anchor.name)}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-[17px] font-black text-white leading-tight">{row.tab === 'RADIO' ? st.name : anchor.name}</h4>
                    {statusPill(row)}
                  </div>
                  <p className="text-[13px] text-gray-300 leading-snug">
                    {row.tab === 'RADIO' ? `${anchor.name} · ${anchor.label}` : `${st.name} · ${anchor.label}`}
                  </p>
                  <p className="text-[13px] text-gray-400 leading-snug">
                    {row.tab === 'TV' ? 'TV' : row.tab === 'PODCAST' ? 'Podcast' : 'Radio'} · {fmtAudience(stationAudience(st))} {row.tab === 'TV' ? 'viewers' : row.tab === 'PODCAST' ? 'plays' : 'listeners'}
                  </p>
                  {isLocked ? (
                    <div className="mt-2 space-y-1.5">
                      <div className="flex justify-between text-[12px]">
                        <span className="text-amber-300 font-bold flex items-center gap-1"><Lock className="w-3.5 h-3.5" /> Fame {st.minFame.toLocaleString()}</span>
                        <span className="text-gray-400">You: {fame.toLocaleString()}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-amber-400 rounded-full" style={{ width: `${famePct}%` }} /></div>
                      {st.minMovies > 0 && <>
                        <div className="flex justify-between text-[12px]">
                          <span className="text-amber-300 font-bold flex items-center gap-1"><Lock className="w-3.5 h-3.5" /> {st.minMovies} released film{st.minMovies === 1 ? '' : 's'}</span>
                          <span className="text-gray-400">You: {movies} film{movies === 1 ? '' : 's'}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-amber-400/70 rounded-full" style={{ width: `${filmPct}%` }} /></div>
                      </>}
                      {isBooked(st) && <p className="text-[12px] text-sky-300 font-semibold">✉ Invitation held warm — it unlocks with you, never hidden.</p>}
                    </div>
                  ) : isReady(st) ? (
                    <button onClick={() => launch(row)}
                      className="mt-2.5 px-5 py-2.5 rounded-full bg-red-500 text-white text-[14px] font-black cursor-pointer">🔴 GO LIVE — {anchor.name} is waiting</button>
                  ) : isBooked(st) ? (
                    <p className="text-[13px] text-amber-200 mt-1.5">Booked — airs in {offerOf(st).scheduledInWeeks} week(s). Prep for {anchor.label.toLowerCase()} traps.</p>
                  ) : (
                    <p className="text-[13px] text-emerald-300/90 mt-1.5">
                      Unlocked — {(row.medium === 'TV' ? player.representation?.manager?.signed : player.representation?.agent?.signed)
                        ? 'invites land as your career grows' : `hire ${row.medium === 'TV' ? 'a manager' : 'an agent'} to get booked`}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* how invites work */}
        <section className="rounded-3xl border border-amber-400/40 bg-amber-400/10 p-4">
          <h3 className="text-[16px] font-black text-amber-200">How invites work</h3>
          <p className="text-[14px] text-amber-100/90 leading-snug mt-1">
            Release films, gain fame, survive scandals — anchors call you. Answers can go viral:
            the clip posts everywhere, stations re-air it, and bigger (or smaller) rooms invite you next.
          </p>
        </section>

        {/* AFTERMATH */}
        {aftermath && (
          <section id="interview-aftermath" className="rounded-3xl border border-teal-300/30 bg-[#101a2e] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-black tracking-[2px] text-teal-300">INTERVIEW AFTERMATH · WK {aftermath.week} {aftermath.year}</p>
                <h3 className="font-serif text-[22px] font-black text-white leading-tight">{aftermath.outlet} clip</h3>
                <p className="text-[13px] text-gray-300 leading-snug">{aftermath.headline}</p>
              </div>
              <span className={`text-[11px] font-black px-2.5 py-1.5 rounded-full whitespace-nowrap ${aftermath.sentiment === 'good' ? 'bg-emerald-500/20 text-emerald-300' : aftermath.sentiment === 'bad' ? 'bg-red-500/20 text-red-300' : 'bg-amber-500/20 text-amber-300'}`}>
                {aftermath.sentiment === 'good' ? 'LANDED' : aftermath.sentiment === 'bad' ? 'WENT LEFT' : 'MIXED'}
              </span>
            </div>

            <div>
              <div className="flex justify-between text-[13px] font-bold">
                <span className="text-gray-200 flex items-center gap-1"><Flame className="w-4 h-4 text-orange-400" /> Viral moment meter</span>
                <span className="text-orange-300">{aftermath.viralMeter}/100{aftermath.viralMeter >= 70 ? ' · VIRAL' : ''}</span>
              </div>
              <div className="h-2.5 rounded-full bg-white/10 overflow-hidden mt-1.5">
                <div className="h-full rounded-full" style={{ width: `${aftermath.viralMeter}%`, background: 'linear-gradient(90deg,#f59e0b,#ef4444)' }} />
              </div>
              <p className="text-[12px] text-gray-400 mt-1.5">
                {aftermath.quotePosts.toLocaleString()} quote-posts · {aftermath.tiktokEdits.toLocaleString()} TikTok edits
                {aftermath.fanWar ? ' · ⚔️ FAN WAR (500K+)' : ''} · clip bonus ${aftermath.clipBonus.toLocaleString()} lands End Week
                {aftermath.brandOffer ? ` · 🤝 ${aftermath.brandOffer.brand} +$${aftermath.brandOffer.amount.toLocaleString()}` : ''}
              </p>
              {aftermath.meme && <p className="text-[13px] text-gray-300 mt-1">😂 {aftermath.meme}</p>}
              {aftermath.communityNote && <p className="text-[13px] text-sky-200 bg-sky-500/10 border border-sky-400/30 rounded-2xl p-2.5 mt-2">🧾 Community Note: {aftermath.communityNote}</p>}
              {aftermath.scandalNote && <p className="text-[13px] text-red-200 bg-red-500/10 border border-red-400/30 rounded-2xl p-2.5 mt-2">📰 {aftermath.scandalNote}</p>}
            </div>

            {/* anchor clip posts */}
            <div className="space-y-2.5">
              {aftermath.clipPosts.map((post) => (
                <article key={post.platform} className="rounded-2xl bg-white/5 border border-white/10 p-3">
                  <div className="flex justify-between gap-2">
                    <p className="text-[14px] font-black text-white truncate">{post.authorName} <span className="text-gray-400 font-semibold">{post.authorHandle}</span></p>
                    <span className="text-[11px] font-black px-2 py-1 rounded-full bg-white/10 text-gray-200 whitespace-nowrap">{post.platform}</span>
                  </div>
                  <p className="text-[14px] text-gray-100 leading-snug mt-1">{post.caption}</p>
                  <p className="text-[12px] text-sky-300 mt-1">{post.hashtags.join(' ')}</p>
                  <p className="text-[12px] text-gray-400 mt-1.5 flex flex-wrap gap-x-3">
                    <span>▶ {fmtAudience(post.views)} views</span>
                    <span>♥ {fmtAudience(post.likes)}</span>
                    <span className={post.followerGain >= 0 ? 'text-emerald-300 font-bold' : 'text-red-300 font-bold'}>
                      {post.followerGain >= 0 ? '+' : ''}{post.followerGain.toLocaleString()} {post.platform} followers
                    </span>
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {post.comments.slice(0, post.platform === 'X' ? 6 : 3).map((c, i) => (
                      <p key={i} className="text-[13px] text-gray-300 leading-snug">
                        <span className={`text-[10px] font-black px-1.5 py-0.5 rounded mr-1.5 ${c.side === 'FAN' ? 'bg-emerald-500/20 text-emerald-300' : c.side === 'HATER' ? 'bg-red-500/20 text-red-300' : c.side === 'RIVAL_FAN' ? 'bg-purple-500/25 text-purple-300' : 'bg-white/10 text-gray-300'}`}>
                          {c.side.replace('_', ' ')}
                        </span>
                        <b className="text-gray-100">{c.authorHandle}</b> {c.text} <span className="text-gray-500">♥ {fmtAudience(c.likes)}</span>
                      </p>
                    ))}
                  </div>
                </article>
              ))}
            </div>

            {/* respond */}
            {aftermath.response ? (
              <p className="text-[14px] text-teal-100 bg-teal-500/10 border border-teal-400/30 rounded-2xl p-3">
                💬 You chose to <b>{aftermath.response.choice.toLowerCase()}</b>. {aftermath.response.note}
              </p>
            ) : (
              <div>
                <p className="text-[14px] font-black text-white flex items-center gap-1.5"><MessageCircle className="w-4 h-4 text-teal-300" /> Your move — respond to the clip</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {(['REPLY', 'QUOTE', 'APOLOGIZE', 'CLAPBACK', 'IGNORE'] as PlayerResponseChoice[]).map((c) => (
                    <button key={c} onClick={() => handleRespond(c)}
                      className="px-4 py-2.5 rounded-full bg-white/10 border border-white/20 text-white text-[14px] font-bold cursor-pointer">
                      {c === 'REPLY' ? 'Reply' : c === 'QUOTE' ? 'Quote-post' : c === 'APOLOGIZE' ? 'Apologize' : c === 'CLAPBACK' ? 'Clap back' : 'Ignore'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(aftermath.replays.length > 0 || aftermath.anchorDrama.length > 0 || aftermath.followUp) && (
              <div className="space-y-1.5 text-[13px] text-gray-300 leading-snug">
                {aftermath.replays.map((r, i) => <p key={`r${i}`} className="flex gap-1.5"><Repeat2 className="w-4 h-4 text-teal-300 shrink-0" />{r.note}</p>)}
                {aftermath.anchorDrama.map((d, i) => <p key={`d${i}`}>🎙️ {d}</p>)}
                {aftermath.followUp && <p>✉️ <b className="text-white">{aftermath.followUp.direction === 'BIGGER' ? 'Bigger invite' : aftermath.followUp.direction === 'SMALLER' ? 'Smaller room' : 'Follow-up'}:</b> {aftermath.followUp.reason}</p>}
              </div>
            )}
            <p className="text-[13px] text-gray-300 leading-snug flex gap-1.5">
              <TrendingUp className="w-4 h-4 text-teal-300 shrink-0" />
              <span>Trending {aftermath.trending.join(' ')} · {aftermath.headlines[1]}</span>
            </p>
            {aftermath.reactions.map((r, i) => <p key={i} className="text-[13px] text-gray-400 leading-snug">• {r}</p>)}
          </section>
        )}
      </div>

      {active && (
        <TvInterviewModal
          station={active.st}
          questions={questions}
          playerCtx={playerCtx}
          onComplete={handleComplete}
          onClose={() => setActive(null)}
          medium={active.medium}
        />
      )}
    </div>
  );
};
