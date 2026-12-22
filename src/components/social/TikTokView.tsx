/**
 * TIKTOK — real TikTok interface (dark, vertical FYP), wired to
 * tiktokRealisticService. Full-screen snap feed, right action rail,
 * bottom nav, profile grid, create/live/shop/bank. Algorithm is king:
 * FYP test waves + watch-through decide views, followers barely matter.
 * Event-only persisted feed; distinct fans/writer/manager.
 */
import React, { useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { SocialsService, SocialsState } from '../../services/socialsService';
import {
  createTtRealisticState, playerPostTt, likeVideoTt, commentTt, hostLiveTt,
  respondBrandDeal, appealShadowban, calmFanWarTt, calcTtPayout, viewsLast30,
  trendBoost, fmtNum, TtVideo, TT_CREATIVITY_FOLLOWERS_GATE,
  TT_CREATIVITY_VIEWS30_GATE, TT_RPM,
} from '../../services/tiktokRealisticService';
import {
  ArrowLeft, Search, Heart, MessageCircle, Share2, Bookmark, Music2, Home,
  Plus, User, Bell, Radio, ShoppingBag, ShieldAlert, Flame, BadgeCheck,
  Eye, TrendingUp, Swords, Landmark,
} from 'lucide-react';
import { WriterSheet } from './HubPanels';
import { SocialBankPanel } from './SocialBankPanel';

type Tab = 'FYP' | 'CREATE' | 'LIVE' | 'PROFILE' | 'BANK';

export const TikTokView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { player, releasedMovies, persistNow } = useGame();
  const [state, setState] = useState<SocialsState>(() => SocialsService.getState());
  const [tab, setTab] = useState<Tab>('FYP');
  const [msg, setMsg] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [duration, setDuration] = useState(75);
  const [trendId, setTrendId] = useState<string>('');
  const [controversial, setControversial] = useState(false);
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [query, setQuery] = useState('');

  const ttr = state.tiktokRealistic || (state.tiktokRealistic = createTtRealisticState());
  const followers = state.followers.TikTok || 0;
  const week = player.dateWeek || 1, year = player.dateYear || 2026;
  const myName = `${player.firstName} ${player.lastName}`;
  const handle = SocialsService.getHandle('tiktok', player);
  const latest = releasedMovies[0];
  const unread = ttr.notifications.filter((n) => !n.read).length;
  const v30 = viewsLast30(ttr, week, year);
  const payout = calcTtPayout(0, followers, v30);
  const myVideos = ttr.feed.filter((v) => v.isPlayer);

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(null), 6000); };
  const save = () => { SocialsService.saveState(state); setState({ ...state }); };
  const applyDelta = (d: number) => {
    if (d) state.followers.TikTok = Math.max(0, (state.followers.TikTok || 0) + d);
  };
  const credit = (usd: number) => {
    if (usd > 0) SocialsService.creditBankEarnings('tiktok', usd);
  };

  const feed = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? ttr.feed.filter((v) =>
      v.caption.toLowerCase().includes(q) || v.handle.toLowerCase().includes(q)) : ttr.feed;
    return list;
  }, [ttr.feed, query, state]);

  const doPost = () => {
    const text = caption.trim() || (latest ? `${latest.movieTitle} era — watch till the end` : 'day in the life, actor edition');
    const res = playerPostTt(ttr, {
      caption: text, followers, week, year, playerName: myName, handle,
      durationSec: duration, trendId: trendId || undefined, controversial,
    });
    applyDelta(res.followerGain); credit(res.revenueUsd);
    SocialsService.notePlayerPost('tiktok');
    setCaption(''); setControversial(false); setTab('FYP');
    flash(res.message + (res.revenueUsd ? ` +$${res.revenueUsd.toLocaleString()} Creativity → TikTok Bank.` : ''));
    save(); persistNow();
  };
  const doLive = (battle: boolean) => {
    const opp = battle ? [...ttr.creators].filter((c) => c.kind === 'ACTOR' || c.kind === 'EDITOR')
      .sort((a, b) => Math.abs(a.followers - Math.max(followers, 100000)) - Math.abs(b.followers - Math.max(followers, 100000)))[0] : undefined;
    const res = hostLiveTt(ttr, followers, week, year, opp);
    credit(res.revenueUsd);
    flash(res.message); save(); persistNow();
  };

  const VideoCard: React.FC<{ v: TtVideo }> = ({ v }) => (
    <div className="relative h-[calc(100dvh-118px)] min-h-[520px] snap-start snap-always bg-black overflow-hidden">
      <img src={v.avatar} alt="" className="absolute inset-0 w-full h-full object-cover opacity-70" />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/50" />
      {/* right action rail */}
      <div className="absolute right-2 bottom-24 flex flex-col items-center gap-4 text-white">
        <div className="relative">
          <img src={v.avatar} alt="" className="w-12 h-12 rounded-full border-2 border-white object-cover" />
          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#fe2c55] text-white text-sm leading-5 text-center font-black">+</span>
        </div>
        <button onClick={() => { likeVideoTt(ttr, v.id); save(); }} className="flex flex-col items-center cursor-pointer" aria-label="Like">
          <Heart className="w-9 h-9 fill-white" /><span className="text-[11px] font-bold">{fmtNum(v.likes)}</span>
        </button>
        <button onClick={() => setOpenComments(openComments === v.id ? null : v.id)} className="flex flex-col items-center cursor-pointer" aria-label="Comments">
          <MessageCircle className="w-9 h-9 fill-white" /><span className="text-[11px] font-bold">{fmtNum(v.commentsCount)}</span>
        </button>
        <div className="flex flex-col items-center"><Bookmark className="w-8 h-8 fill-white" /><span className="text-[11px] font-bold">{fmtNum(v.saves)}</span></div>
        <div className="flex flex-col items-center"><Share2 className="w-8 h-8 fill-white" /><span className="text-[11px] font-bold">{fmtNum(v.shares)}</span></div>
        <div className="w-10 h-10 rounded-full bg-zinc-900 border-[10px] border-zinc-800 animate-[spin_6s_linear_infinite] flex items-center justify-center">
          <Music2 className="w-3 h-3" />
        </div>
      </div>
      {/* caption block */}
      <div className="absolute left-3 right-20 bottom-6 text-white space-y-1.5">
        <p className="font-black text-[15px] flex items-center gap-1">{v.handle}
          {ttr.creators.find((c) => c.id === v.creatorId)?.verified && <BadgeCheck className="w-4 h-4 text-cyan-400 fill-cyan-400/30" />}
          <span className="text-[10px] font-bold text-white/60">· {v.kind} · {v.durationSec}s</span>
        </p>
        <p className="text-sm leading-snug">{v.caption}</p>
        <p className="text-xs text-white/80 flex items-center gap-1.5">
          <Music2 className="w-3.5 h-3.5" />
          {ttr.trends.find((t) => t.id === v.trendId)?.sound || 'original sound'}
        </p>
        <p className="text-[11px] text-white/60 flex items-center gap-2">
          <span className="flex items-center gap-1"><Eye className="w-3.5 h-3.5" />{fmtNum(v.views)}</span>
          <span>{v.waves.length} FYP waves</span><span>watch-through {v.watchThrough}%</span>
          {v.qualifiedViews > 0 && <span className="text-emerald-300">{fmtNum(v.qualifiedViews)} qualified</span>}
        </p>
        {openComments === v.id && (
          <div className="mt-2 max-h-44 overflow-y-auto rounded-2xl bg-black/70 backdrop-blur p-3 space-y-2">
            {v.comments.length === 0 && <p className="text-xs text-white/60">No comments yet — FYP is still testing.</p>}
            {v.comments.map((c) => (
              <div key={c.id} className="text-xs">
                <span className="font-bold">{c.author}</span>
                <span className="text-white/50"> · {fmtNum(c.authorFollowers)} followers · ♥ {fmtNum(c.likes)}</span>
                <p className="text-white/90">{c.text}</p>
              </div>
            ))}
            <div className="flex gap-2 pt-1">
              <input value={commentDraft} onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="Add comment…" className="flex-1 min-w-0 bg-white/10 rounded-full px-3 py-1.5 text-xs outline-none placeholder:text-white/40" />
              <button onClick={() => {
                if (!commentDraft.trim()) return;
                const r = commentTt(ttr, v.id, commentDraft.trim());
                setCommentDraft(''); flash(r.message); save();
              }} className="px-3 py-1.5 rounded-full bg-[#fe2c55] text-xs font-black cursor-pointer">Post</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh w-full bg-black text-white select-none">
      {/* top bar */}
      <div className="sticky top-0 z-30 bg-black/90 backdrop-blur border-b border-white/10 px-2 sm:px-3 py-2.5 flex items-center gap-1.5 sm:gap-3">
        <button onClick={onBack} className="p-2 rounded-full hover:bg-white/10 cursor-pointer" aria-label="Back"><ArrowLeft className="w-5 h-5" /></button>
        <div className="font-black text-base sm:text-lg tracking-tight shrink-0">Tik<span className="text-[#fe2c55]">Tok</span>
          <span className="text-cyan-400">.</span></div>
        <div className="hidden sm:flex gap-4 text-sm font-bold mx-auto">
          <span className="text-white/60">Following</span>
          <span className="border-b-2 border-white pb-0.5">For You</span>
        </div>
        <div className="flex-1 sm:flex-none flex items-center gap-2 bg-white/10 rounded-full px-3 py-1.5 ml-auto">
          <Search className="w-4 h-4 text-white/60" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search"
            className="bg-transparent outline-none text-sm w-14 sm:w-24 min-w-0 placeholder:text-white/40" />
        </div>
        <button onClick={() => { setShowNotifs(!showNotifs); ttr.notifications.forEach((n) => n.read = true); save(); }}
          className="relative p-2 rounded-full hover:bg-white/10 cursor-pointer" aria-label="Notifications">
          <Bell className="w-5 h-5" />
          {unread > 0 && <span className="absolute top-0 right-0 bg-[#fe2c55] text-[9px] font-black rounded-full px-1">{unread}</span>}
        </button>
        <WriterSheet state={state} platform="tiktok" onRefresh={() => setState({ ...SocialsService.getState() })} />
      </div>

      {showNotifs && (
        <div className="max-w-xl mx-auto p-3 space-y-2">
          {ttr.notifications.length === 0 && <p className="text-sm text-white/50">No notifications — post something the FYP loves.</p>}
          {ttr.notifications.slice(0, 15).map((n) => (
            <div key={n.id} className="text-xs bg-white/5 border border-white/10 rounded-2xl px-3 py-2">{n.text}</div>
          ))}
        </div>
      )}
      {msg && <div className="sticky top-14 z-20 max-w-xl mx-auto mt-2 px-3">
        <p className="text-xs bg-zinc-900 border border-white/15 rounded-2xl px-3 py-2.5 shadow-xl">{msg}</p></div>}
      {(ttr.shadowbanWeeks > 0 || ttr.strikes > 0) && (
        <div className="max-w-xl mx-auto mt-2 px-3">
          <div className="flex items-center gap-2 text-xs bg-red-500/10 border border-red-500/40 rounded-2xl px-3 py-2.5">
            <ShieldAlert className="w-4 h-4 text-red-300 shrink-0" />
            <span className="flex-1">Strikes {ttr.strikes}/3{ttr.shadowbanWeeks > 0 ? ` · shadowbanned ${ttr.shadowbanWeeks}wk — FYP throttled` : ''}</span>
            <button onClick={() => { flash(appealShadowban(ttr).message); save(); }}
              className="px-3 py-1.5 rounded-full bg-red-500 font-black cursor-pointer">Appeal</button>
          </div>
        </div>
      )}
      {ttr.fanWarActive && (
        <div className="max-w-xl mx-auto mt-2 px-3">
          <div className="flex items-center gap-2 text-xs bg-amber-500/10 border border-amber-500/40 rounded-2xl px-3 py-2.5">
            <Swords className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="flex-1">Fan war in the comments — your stans vs rival stans.</span>
            <button onClick={() => { const r = calmFanWarTt(ttr, 'MODERATE', followers); applyDelta(r.followerDelta); flash(r.message); save(); }}
              className="px-3 py-1.5 rounded-full bg-white/10 font-black cursor-pointer">Moderate</button>
            <button onClick={() => { const r = calmFanWarTt(ttr, 'LET_COOK', followers); applyDelta(r.followerDelta); flash(r.message); save(); }}
              className="px-3 py-1.5 rounded-full bg-[#fe2c55] font-black cursor-pointer">Let cook</button>
          </div>
        </div>
      )}
      {ttr.brandDeal?.status === 'OFFERED' && (
        <div className="max-w-xl mx-auto mt-2 px-3">
          <div className="flex items-center gap-2 text-xs bg-cyan-500/10 border border-cyan-400/40 rounded-2xl px-3 py-2.5">
            <ShoppingBag className="w-4 h-4 text-cyan-300 shrink-0" />
            <span className="flex-1">{ttr.brandDeal.brand} shop offer <b>${ttr.brandDeal.price.toLocaleString()}</b> — priced from {fmtNum(ttr.brandDeal.basedOnViews)} real views/30d.</span>
            <button onClick={() => { const r = respondBrandDeal(ttr, true, week, year, myName, handle, followers); applyDelta(r.followerDelta); credit(r.revenueUsd); flash(r.message); save(); persistNow(); }}
              className="px-3 py-1.5 rounded-full bg-[#fe2c55] font-black cursor-pointer">Accept</button>
            <button onClick={() => { flash(respondBrandDeal(ttr, false, week, year).message); save(); }}
              className="px-3 py-1.5 rounded-full bg-white/10 font-black cursor-pointer">Decline</button>
          </div>
        </div>
      )}

      <main className="pb-20">
        {tab === 'FYP' && (
          feed.length === 0 ? (
            <div className="max-w-md mx-auto text-center py-20 px-6 space-y-3">
              <Flame className="w-10 h-10 mx-auto text-[#fe2c55]" />
              <h2 className="font-black text-lg">Your FYP is quiet</h2>
              <p className="text-sm text-white/60">No fake videos. Post one — the FYP tests it on a few hundred people, watch-through decides if it explodes. Followers barely matter here.</p>
              <button onClick={() => setTab('CREATE')} className="px-5 py-2.5 rounded-full bg-[#fe2c55] font-black text-sm cursor-pointer">Create first video</button>
            </div>
          ) : (
            <div className="max-w-[480px] mx-auto snap-y snap-mandatory overflow-y-auto h-[calc(100dvh-118px)]">
              {feed.map((v) => <VideoCard key={v.id} v={v} />)}
            </div>
          )
        )}

        {tab === 'CREATE' && (
          <div className="max-w-xl mx-auto p-4 space-y-4">
            <h2 className="font-black text-lg">Create video</h2>
            <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={3}
              placeholder={latest ? `Hook them in 2 seconds… (${latest.movieTitle} era)` : 'Hook them in 2 seconds…'}
              className="w-full bg-white/5 border border-white/10 rounded-2xl p-3 text-sm outline-none placeholder:text-white/40" />
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-white/50 mb-2 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" /> Trending sounds — early wins, late is cringe</p>
              <div className="space-y-2">
                <button onClick={() => setTrendId('')}
                  className={`w-full text-left px-3 py-2.5 rounded-2xl border text-sm cursor-pointer ${!trendId ? 'border-[#fe2c55] bg-[#fe2c55]/10' : 'border-white/10 bg-white/5'}`}>
                  No trend — original sound</button>
                {ttr.trends.map((t) => {
                  const tb = trendBoost(t);
                  return (
                    <button key={t.id} onClick={() => setTrendId(t.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-2xl border text-sm cursor-pointer ${trendId === t.id ? 'border-[#fe2c55] bg-[#fe2c55]/10' : 'border-white/10 bg-white/5'}`}>
                      <span className="font-bold">{t.name}</span>
                      <span className="block text-xs text-white/50">{t.sound} · week {t.ageWeeks} · {tb.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-white/60 font-bold">Length</span>
              {[30, 75, 120].map((d) => (
                <button key={d} onClick={() => setDuration(d)}
                  className={`px-3 py-1.5 rounded-full font-black cursor-pointer ${duration === d ? 'bg-white text-black' : 'bg-white/10'}`}>
                  {d}s{d >= 60 ? ' 💰' : ''}</button>
              ))}
              <span className="text-[11px] text-white/50">60s+ earns Creativity money</span>
            </div>
            <label className="flex items-center gap-2 text-sm text-white/70 cursor-pointer">
              <input type="checkbox" checked={controversial} onChange={(e) => setControversial(e.target.checked)} />
              Controversial take (viral potential, strike/shadowban risk)
            </label>
            <button onClick={doPost} className="w-full py-3.5 rounded-full bg-[#fe2c55] font-black cursor-pointer">Post to FYP</button>
            <p className="text-[11px] text-white/40 leading-relaxed">
              {ttr.audienceNote} Writer: trend hunter / hook smith. Manager: live, shop deals, appeals.
            </p>
          </div>
        )}

        {tab === 'LIVE' && (
          <div className="max-w-xl mx-auto p-4 space-y-4">
            <div className="relative rounded-3xl overflow-hidden border border-white/10">
              <img src="/assets/tiktok/live.svg" alt="" className="w-full h-72 object-cover" />
              <span className="absolute top-3 left-3 bg-[#fe2c55] text-[11px] font-black px-2 py-0.5 rounded">LIVE</span>
              <span className="absolute top-3 right-3 bg-black/60 text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />{fmtNum(followers)} followers</span>
            </div>
            <p className="text-sm text-white/60">Gifts/diamonds scale with real concurrent viewers and whale gifters. Battles pit your gift score against a rival creator.</p>
            <button onClick={() => doLive(false)} className="w-full py-3.5 rounded-full bg-[#fe2c55] font-black cursor-pointer flex items-center justify-center gap-2">
              <Radio className="w-5 h-5" /> Go live</button>
            <button onClick={() => doLive(true)} className="w-full py-3.5 rounded-full bg-white/10 font-black cursor-pointer flex items-center justify-center gap-2">
              <Swords className="w-5 h-5" /> Live battle vs rival creator</button>
            {ttr.strikes >= 3 && <p className="text-xs text-red-300">Live suspended — 3 strikes. Appeal above.</p>}
          </div>
        )}

        {tab === 'PROFILE' && (
          <div className="max-w-xl mx-auto p-4 space-y-4">
            <div className="flex flex-col items-center text-center space-y-2">
              <img src="/assets/tiktok/player.svg" alt="" className="w-24 h-24 rounded-full object-cover border-2 border-white/20" />
              <p className="font-black">{handle}</p>
              <div className="flex gap-8 text-center">
                <div><p className="font-black">{fmtNum(ttr.creators.filter((c) => c.loyalty > 0).length)}</p><p className="text-[11px] text-white/50">Following</p></div>
                <div><p className="font-black">{fmtNum(followers)}</p><p className="text-[11px] text-white/50">Followers</p></div>
                <div><p className="font-black">{fmtNum(ttr.totalLikes)}</p><p className="text-[11px] text-white/50">Likes</p></div>
              </div>
              <p className="text-xs text-white/60">{fmtNum(ttr.totalViews)} total views · {fmtNum(v30)} views/30d · movie buzz {ttr.movieBuzz}</p>
              <div className="w-full text-left bg-white/5 border border-white/10 rounded-2xl p-3 space-y-1.5">
                <p className="text-[11px] font-black uppercase tracking-wider text-white/50">Creativity Program</p>
                <p className="text-xs">{payout.eligible
                  ? `✅ Eligible — qualified 1min+ views earn $${TT_RPM} RPM into TikTok Bank, 20% tax at payout.`
                  : payout.reason}</p>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-[#fe2c55]" style={{ width: `${Math.min(100, followers / TT_CREATIVITY_FOLLOWERS_GATE * 100)}%` }} />
                </div>
                <p className="text-[11px] text-white/50">{fmtNum(followers)}/{fmtNum(TT_CREATIVITY_FOLLOWERS_GATE)} followers</p>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-cyan-400" style={{ width: `${Math.min(100, v30 / TT_CREATIVITY_VIEWS30_GATE * 100)}%` }} />
                </div>
                <p className="text-[11px] text-white/50">{fmtNum(v30)}/{fmtNum(TT_CREATIVITY_VIEWS30_GATE)} views in 30 days</p>
              </div>
            </div>
            {myVideos.length === 0
              ? <p className="text-center text-sm text-white/50 py-8">No videos yet. The FYP is waiting.</p>
              : <div className="grid grid-cols-3 gap-0.5">
                  {myVideos.map((v) => (
                    <div key={v.id} className="relative aspect-[3/4] bg-zinc-900 overflow-hidden">
                      <img src={v.avatar} alt="" className="absolute inset-0 w-full h-full object-cover opacity-80" />
                      <span className="absolute bottom-1 left-1 text-[11px] font-bold flex items-center gap-1 drop-shadow">
                        <Eye className="w-3.5 h-3.5" />{fmtNum(v.views)}</span>
                    </div>
                  ))}
                </div>}
            <div className="space-y-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-white/50">Creators who notice you</p>
              {[...ttr.creators].sort((a, b) => b.followers - a.followers).slice(0, 6).map((c) => (
                <div key={c.id} className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-2xl px-3 py-2.5">
                  <img src={c.avatar} alt="" className="w-10 h-10 rounded-full object-cover" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold truncate">{c.name} {c.verified && <BadgeCheck className="inline w-3.5 h-3.5 text-cyan-400" />}</p>
                    <p className="text-[11px] text-white/50 truncate">{c.handle} · {c.taste}{c.duetsYou ? ` · duetted you ${c.duetsYou}x` : ''}</p>
                  </div>
                  <span className="text-xs font-black">{fmtNum(c.followers)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'BANK' && (
          <div className="max-w-xl mx-auto p-4 space-y-3">
            <p className="text-xs text-white/60 leading-relaxed">
              Creativity Program: {fmtNum(TT_CREATIVITY_FOLLOWERS_GATE)} followers + {fmtNum(TT_CREATIVITY_VIEWS30_GATE)} views/30d,
              1min+ videos at ${TT_RPM} RPM. Live diamonds + shop deals land here too. 20% creator tax at payout, bank line on arrival.
            </p>
            <SocialBankPanel platform="tiktok" accent="red" />
          </div>
        )}
      </main>

      {/* bottom nav */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-black border-t border-white/10 pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-xl mx-auto grid grid-cols-5 text-[10px] font-bold">
          {([
            ['FYP', Home, 'Home'], ['CREATE', Plus, 'Create'], ['LIVE', Radio, 'LIVE'],
            ['PROFILE', User, 'Profile'], ['BANK', Landmark, 'Bank'],
          ] as Array<[Tab, any, string]>).map(([id, Icon, label]) => (
            <button key={id} onClick={() => setTab(id)}
              className={`py-2 flex flex-col items-center gap-0.5 cursor-pointer ${tab === id ? 'text-white' : 'text-white/50'}`}>
              {id === 'CREATE'
                ? <span className="relative px-3 py-0.5"><span className="absolute inset-0 translate-x-1 rounded-lg bg-cyan-400" /><span className="absolute inset-0 -translate-x-1 rounded-lg bg-[#fe2c55]" /><span className="relative bg-white text-black rounded-lg px-2.5 py-0.5 font-black text-base leading-none">+</span></span>
                : <Icon className="w-6 h-6" />}
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
};
