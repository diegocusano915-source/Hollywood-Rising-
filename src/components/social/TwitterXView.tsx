/**
 * HOLLYWOOD RISING - TWITTER/X REBUILD (real X-style)
 * For You = player feed + writer posts · The Scene = NPC feed
 * Real post cards, profile, trends (real events), search, Premium, Creator Studio, Writers.
 */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { SocialBankPanel } from './SocialBankPanel';
import {
  SocialsService,
  SocialsState,
  PremiumService,
  TW_AUTHORITY_TIERS,
  TW_PAYOUT_FOLLOWER_GATE,
  twAuthorityTier,
} from '../../services/socialsService';
import {
  ArrowLeft, Home, Search, Bell, Mail, PenTool, Heart, Repeat2, MessageCircle, BarChart2, Bookmark,
  Share, MoreHorizontal, Image as ImageIcon, Star, TrendingUp, BadgeCheck, Crown, DollarSign,
} from 'lucide-react';
import { PremiumPanel, WritersPanel, CreatorStudioPanel } from './HubPanels';

const TICK_STYLE: Record<string, string> = {
  BLUE: 'bg-sky-500',
  GOLD: 'bg-amber-400',
  GRAY: 'bg-gray-300',
  NONE: 'bg-transparent',
};

export const TwitterXView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { player, settings, saveData, updateSave, releasedMovies } = useGame();
  const [state, setState] = useState<SocialsState>(() => SocialsService.getState());
  const [tab, setTab] = useState<'FOR_YOU' | 'SCENE'>('FOR_YOU');
  const [subView, setSubView] = useState<'HOME' | 'PROFILE' | 'TRENDS' | 'SEARCH' | 'PREMIUM' | 'CREATOR' | 'WRITERS' | 'BANK'>('HOME');
  const [draft, setDraft] = useState('');
  const [expandedPost, setExpandedPost] = useState<string | null>(null);
  const [fb, setFb] = useState<string | null>(null);
  const [payoutAmt, setPayoutAmt] = useState('');

  const theme = settings.theme || 'Hollywood Gold';
  const handle = `@${(player.firstName || 'actor').toLowerCase()}${(player.lastName || '').toLowerCase()}`;
  const playerName = `${player.firstName} ${player.lastName}`;
  const premium = state.premium || { tier: 'none' as const };
  const tick = PremiumService.tickName(state);

  const playerPosts = state.playerPosts.Twitter || [];
  const [npcFeed, setNpcFeed] = useState<any[]>(() =>
    SocialsService.generateNpcPostsBatch('Twitter', 20, {
      playerName: `${player.firstName} ${player.lastName}`,
      releasedMovies,
      fans: player.fans,
      fameXp: player.fameXp,
    })
  );
  const npcPosts = npcFeed;
  const xr = SocialsService.getXRealistic();
  const [drafts, setDrafts] = useState<any[]>([]);
  const refresh = () => setState({ ...SocialsService.getState() });
  const act = (msg: string) => { setFb(msg); setTimeout(() => setFb(null), 4500); refresh(); };
  const boost = PremiumService.boostFor(state);

  const publish = () => {
    if (!draft.trim()) return;
    if (SocialsService.playerPostsLeft('twitter') <= 0) {
      setFb("You've already posted twice on X this week — END WEEK to post again.");
      setTimeout(() => setFb(null), 3500);
      return;
    }
    const maxLen = premium.tier !== 'none' ? 500 : 280;
    const text = draft.trim().slice(0, maxLen);
    const handleClean = handle;
    const post = {
      id: `tw_${Date.now()}`,
      authorName: playerName,
      authorHandle: handleClean,
      authorAvatar: player.avatarUrl,
      platform: 'Twitter' as const,
      tab: 'PLAYER_FEED' as const,
      text,
      likes: 0,
      comments: 0,
      retweets: 0,
      shares: 0,
      timestamp: 'Just now',
      isPlayer: true,
      isNpc: false,
      sentiment: 'Positive' as const,
    };
    state.playerPosts.Twitter = [post, ...playerPosts];
    SocialsService.notePlayerPost('twitter');
    SocialsService.saveState(state);
    setState({ ...state });
    setDraft('');
    setFb('Tweet posted! (+0 likes — new accounts start small, keep posting)');
    setTimeout(() => setFb(null), 3500);
  };

  const engage = (id: string, kind: 'like' | 'repost' | 'bookmark') => {
    const arr = state.playerPosts.Twitter.map((p) => {
      if (p.id !== id) return p;
      if (kind === 'like') return { ...p, likes: (p.likes || 0) + 1 };
      if (kind === 'repost') return { ...p, retweets: (p.retweets || 0) + 1 };
      return p;
    });
    state.playerPosts.Twitter = arr;
    SocialsService.saveState(state);
    setState({ ...state });
  };

  const feedPosts = tab === 'FOR_YOU' ? playerPosts : npcPosts;
  const trends = (state.trendingTopics || []).slice(0, 8);

  const PostCard: React.FC<{ post: any }> = ({ post }) => {
    const isPlayer = !!post.isPlayer;
    return (
      <div className="p-4 rounded-2xl bg-black/50 border border-white/10 space-y-2">
        <div className="flex items-center gap-2.5">
          <img src={post.authorAvatar} alt="" className="w-10 h-10 rounded-full object-cover border border-white/20" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span className="text-xs font-black text-white truncate">{post.authorName}</span>
              {/* Verified ticks: player uses Premium tick; NPCs use their account's badge (top accounts are verified) */}
              {isPlayer && tick !== 'NONE' && (
                <span className={`w-4 h-4 rounded-full flex items-center justify-center ${TICK_STYLE[tick]}`}>
                  <BadgeCheck className="w-3 h-3 text-white" />
                </span>
              )}
              {!isPlayer && post.badge && post.badge !== 'NONE' && (
                <span className={`w-4 h-4 rounded-full flex items-center justify-center ${TICK_STYLE[post.badge]}`}>
                  <BadgeCheck className="w-3 h-3 text-white" />
                </span>
              )}
              {post.generatedByWriter && <span className="text-[8px] px-1 py-0.5 rounded bg-purple-500/20 text-purple-300 font-black">✍️ WRITER</span>}
            </div>
            <p className="text-[10px] text-gray-500">{post.authorHandle} · {post.timestamp}{(post as any).authorFollowers ? ` · ${(post as any).authorFollowers.toLocaleString()} followers` : ''}</p>
          </div>
          <MoreHorizontal className="w-4 h-4 text-gray-500" />
        </div>
        <p className="text-xs text-gray-200 leading-relaxed whitespace-pre-line">{post.text}</p>
        <div className="flex items-center justify-between pt-1 border-t border-white/5 text-[10px] text-gray-500 max-w-md">
          <button onClick={() => { setExpandedPost(expandedPost === post.id ? null : post.id); }} className="flex items-center gap-1 cursor-pointer hover:text-sky-400">
            <MessageCircle className="w-3.5 h-3.5" /> {post.comments || 0}
          </button>
          <button onClick={() => engage(post.id, 'repost')} className="flex items-center gap-1 cursor-pointer hover:text-emerald-400">
            <Repeat2 className="w-3.5 h-3.5" /> {post.retweets || 0}
          </button>
          <button onClick={() => engage(post.id, 'like')} className="flex items-center gap-1 cursor-pointer hover:text-rose-400">
            <Heart className="w-3.5 h-3.5" /> {post.likes || 0}
          </button>
          <span className="flex items-center gap-1"><BarChart2 className="w-3.5 h-3.5" /> {((post.views || 0) > 0 ? post.views : Math.max(10, Math.floor((post.likes || 0) * 3))).toLocaleString()}</span>
          <button onClick={() => engage(post.id, 'bookmark')} className="cursor-pointer hover:text-amber-400"><Bookmark className="w-3.5 h-3.5" /></button>
          <button className="cursor-pointer hover:text-sky-400"><Share className="w-3.5 h-3.5" /></button>
        </div>
        {expandedPost === post.id && (
          <div className="p-2.5 rounded-xl bg-black/40 border border-white/10 space-y-2">
            <p className="text-[9px] font-black text-gray-400 uppercase">{post.comments || 0} Comments</p>
            {(() => {
              const n = Math.min(8, Math.max(3, Math.floor((post.comments || 30) / 5)));
              return SocialsService.generateNpcCommentsForPost(post.id, post.text, n, player).map((c, ci) => (
                <div key={ci} className="flex items-start gap-2">
                  <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-[9px] shrink-0">{c.authorName ? c.authorName[0] : '👤'}</div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-gray-400"><strong className="text-white">{c.authorName}</strong> · {c.text}</p>
                  </div>
                </div>
              ));
            })()}
          </div>
        )}
      </div>
    );
  };

  const BottomNav = (
    <div className="grid grid-cols-7 gap-1 pt-2 border-t border-white/10">
      {([['HOME', Home], ['SEARCH', Search], ['CREATOR', BarChart2], ['BANK', DollarSign], ['PREMIUM', Crown], ['WRITERS', PenTool], ['PROFILE', Star]] as const).map(([id, Icon]) => (
        <button key={id} onClick={() => setSubView(id)} className={`flex flex-col items-center py-1.5 rounded-xl cursor-pointer ${subView === id ? 'text-amber-400' : 'text-gray-500 hover:text-white'}`}>
          <Icon className="w-4 h-4" />
          <span className="text-[8px] font-black">{id === 'CREATOR' ? 'STUDIO' : id}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-4 text-white select-none pb-14">
      {fb && <div className="p-2.5 rounded-2xl bg-amber-500/20 border border-amber-400 text-amber-200 text-[11px] font-bold">{fb}</div>}

      {/* Header */}
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="flex items-center gap-2">
          <span className="text-sm font-black tracking-widest">𝕏 TWITTER</span>
          {tick !== 'NONE' && <span className={`w-5 h-5 rounded-full flex items-center justify-center ${TICK_STYLE[tick]}`}><BadgeCheck className="w-3.5 h-3.5 text-white" /></span>}
        </div>
        <Bell className="w-5 h-5 text-gray-500" />
      </div>

      {subView === 'HOME' && (
        <>
          {/* Tabs */}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setTab('FOR_YOU')} className={`py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider cursor-pointer ${tab === 'FOR_YOU' ? 'bg-amber-500 text-black' : 'bg-black/40 text-gray-400 border border-white/10'}`}>For You</button>
            <button onClick={() => setTab('SCENE')} className={`py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider cursor-pointer ${tab === 'SCENE' ? 'bg-amber-500 text-black' : 'bg-black/40 text-gray-400 border border-white/10'}`}>The Scene</button>
          </div>
          <p className="text-[9px] text-gray-500 text-center">
            {tab === 'FOR_YOU' ? 'For You = your posts + writer posts' : 'The Scene = all NPC posts (actors, studios, bloggers, fans)'}
          </p>

          {/* Real notifications: big accounts, ratios, fan wars, milestones */}
          {xr.notifications.length > 0 && (
            <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-400/30 space-y-1">
              <p className="text-[9px] font-black text-sky-300 tracking-wider">🔔 NOTIFICATIONS</p>
              {xr.notifications.slice(0, 4).map((n) => <p key={n.id} className="text-[10px] text-gray-200">{n.text}</p>)}
            </div>
          )}
          {xr.fanWar && (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-400/40">
              <p className="text-[10px] font-black text-rose-300">⚔️ FAN WAR vs {xr.fanWar.rivalName} ({xr.fanWar.rivalFollowers.toLocaleString()} followers) — {xr.fanWar.winner === 'PLAYER' ? 'your stans won' : xr.fanWar.winner === 'RIVAL' ? 'ratio’d' : 'draw'}</p>
              <p className="text-[9px] text-gray-400">Fan wars unlock at 500K X followers and scale with both sides.</p>
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => act(SocialsService.xFollowBackStan())} className="px-2.5 py-1.5 rounded-full bg-white/10 text-[9px] font-black cursor-pointer">Follow back stan</button>
            <button onClick={() => act(SocialsService.xHostSpaces(player))} className="px-2.5 py-1.5 rounded-full bg-white/10 text-[9px] font-black cursor-pointer">Host Spaces Q&A</button>
            <button onClick={() => act(SocialsService.xSetReplyLimit(xr.replyLimit === 'OPEN' ? 'FOLLOWERS' : 'OPEN'))} className="px-2.5 py-1.5 rounded-full bg-white/10 text-[9px] font-black cursor-pointer">Replies: {xr.replyLimit}</button>
            <button onClick={() => { const r = SocialsService.xWriterDrafts(player, releasedMovies?.[0]?.movieTitle, releasedMovies?.[0]?.worldwideGross); setDrafts(r.drafts); if (!r.writer) act('Hire an X writer first (Writers tab).'); }} className="px-2.5 py-1.5 rounded-full bg-purple-500/30 text-[9px] font-black cursor-pointer">✍️ Writer drafts</button>
          </div>
          {drafts.length > 0 && (
            <div className="space-y-2">
              <p className="text-[9px] font-black text-purple-300 tracking-wider">PICK A DRAFT — SAFE / FUNNY / SPICY</p>
              {drafts.map((d) => (
                <button key={d.id} onClick={() => { act(SocialsService.xPublishWriterDraft(player, d.id)); setDrafts([]); }} className="w-full text-left p-3 rounded-2xl bg-black/50 border border-purple-400/30 cursor-pointer">
                  <span className="text-[8px] font-black text-purple-300">{d.tone} · {d.format} · quality {d.quality} · risk {d.risk}{d.trendJack ? ` · trend-jacking ${d.trendJack}` : ''}{d.clapback ? ' · clapback' : ''}</span>
                  <p className="text-[11px] text-gray-100 whitespace-pre-line">{d.text}</p>
                </button>
              ))}
            </div>
          )}

          {/* Composer */}
          <div className="p-3 rounded-2xl bg-black/50 border border-white/10 space-y-2">
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} placeholder="What's happening?" className="w-full bg-transparent text-xs text-white outline-none placeholder-gray-500 resize-none" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-gray-500">
                <ImageIcon className="w-4 h-4" />
                <span className="text-[9px]">{premium.tier !== 'none' ? '500' : '280'} char max</span>
              </div>
              <button onClick={publish} className="px-4 py-1.5 rounded-full bg-sky-500 text-white text-[10px] font-black cursor-pointer">Post</button>
            </div>
          </div>

          {/* Feed */}
          <div className="space-y-3">
            {feedPosts.length === 0 && <p className="text-center text-xs text-gray-500 py-6">{tab === 'FOR_YOU' ? 'Nothing here yet. Post something!' : 'Quiet. Nothing real happened this week, so nobody posted. Release a movie, win something, or cause a scandal.'}</p>}
            {feedPosts.slice(0, 30).map((p) => <PostCard key={p.id} post={p} />)}
          </div>
        </>
      )}

      {subView === 'SEARCH' && (
        <div className="space-y-3">
          <input placeholder="Search posts, people, studios..." className="w-full px-4 py-2.5 rounded-2xl bg-black/50 border border-white/20 text-xs outline-none" />
          <div className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-2">
            <h4 className="text-xs font-black text-gray-200 flex items-center gap-1.5"><TrendingUp className="w-3.5 h-3.5 text-amber-400" /> Trends (real events only)</h4>
            {trends.map((t, i) => <p key={i} className="text-[11px] text-gray-300 font-bold">{t}</p>)}
            {trends.length === 0 && <p className="text-[10px] text-gray-500">No trends — trends need real engagement from real events. Nothing fake here.</p>}
            <h4 className="text-xs font-black text-gray-200 pt-2">Most-followed actors</h4>
            {SocialsService.xLeaderboard(player).map((r) => (
              <p key={r.rank} className={`text-[11px] font-bold ${r.isPlayer ? 'text-amber-300' : 'text-gray-300'}`}>#{r.rank} {r.name} — {r.followers.toLocaleString()} X followers{r.isPlayer ? ' (you)' : ''}</p>
            ))}
            <p className="text-[9px] text-gray-500">X followers ≠ homepage fans ({(player.fans || 0).toLocaleString()}). Separate numbers, separate growth.</p>
          </div>
        </div>
      )}

      {subView === 'PROFILE' && (
        <div className="space-y-3">
          {/* Banner */}
          <div className="h-24 rounded-2xl bg-gradient-to-r from-amber-500/40 via-purple-500/40 to-sky-500/40 border border-white/10 relative">
            <img src={player.avatarUrl} alt="" className="w-16 h-16 rounded-full object-cover border-2 border-black absolute -bottom-8 left-4" />
          </div>
          <div className="pt-8 space-y-2">
            <div className="flex items-center gap-1.5">
              <h3 className="text-base font-black">{playerName}</h3>
              {tick !== 'NONE' && <span className={`w-5 h-5 rounded-full flex items-center justify-center ${TICK_STYLE[tick]}`}><BadgeCheck className="w-3.5 h-3.5 text-white" /></span>}
            </div>
            <p className="text-[11px] text-gray-500">{handle}</p>
            <p className="text-[11px] text-gray-300">Actor · {player.city}, {player.country} · Joined W{player.dateWeek}, {player.dateYear}</p>
            <div className="flex gap-4 text-[11px] font-bold">
              <span className="text-gray-300">{playerPosts.length} <span className="text-gray-500 font-normal">Posts</span></span>
              <span className="text-gray-300">{(state.followers.Twitter || 0).toLocaleString()} <span className="text-gray-500 font-normal">Followers</span></span>
              <span className="text-gray-300">{(state.following.Twitter || 0).toLocaleString()} <span className="text-gray-500 font-normal">Following</span></span>
            </div>
          </div>
          {/* Profile tabs */}
          <div className="grid grid-cols-4 gap-1 text-[9px] font-black text-gray-400 border-b border-white/10 pb-1">
            {['Posts', 'Replies', 'Media', 'Likes'].map((t) => <span key={t} className="text-center pb-1 border-b-2 border-transparent">{t}</span>)}
          </div>
          <div className="space-y-2">{playerPosts.slice(0, 15).map((p) => <PostCard key={p.id} post={p} />)}</div>
        </div>
      )}

      {subView === 'PREMIUM' && <PremiumPanel state={state} onRefresh={() => setState({ ...SocialsService.getState() })} />}
      {subView === 'CREATOR' && <CreatorStudioPanel state={state} />}
      {subView === 'WRITERS' && <WritersPanel state={state} platform="twitter" onRefresh={() => setState({ ...SocialsService.getState() })} />}

      {/* X CREATOR BANK — ads revenue accrues here; transfers are taxed and clear in 1-5 weeks */}
      {subView === 'BANK' && (() => {
        const twXp = state.twitterAuthorityXp || 0;
        const twTier = twAuthorityTier(twXp);
        const nextTw = TW_AUTHORITY_TIERS.find((t) => t.minXp > twXp);
        const twFollowers = state.followers.Twitter || 0; // this platform's OWN follower count
        const balance = state.twitterBalance || 0;
        const pending = state.twitterPendingPayouts || [];
        const payoutsActive = twFollowers >= TW_PAYOUT_FOLLOWER_GATE;
        const doPayout = () => {
          const res = SocialsService.requestTwitterPayout(parseInt(payoutAmt) || 0);
          setFb(res.message);
          setTimeout(() => setFb(null), 4500);
          if (res.success) setPayoutAmt('');
          setState({ ...SocialsService.getState() });
        };
        return (
          <div className="space-y-3">
          <SocialBankPanel platform="twitter" accent="sky" />
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-black/50 border border-emerald-400/30 space-y-1.5">
              <span className="text-[9px] font-black text-emerald-300 tracking-[2px]">X CREATOR BANK — ADS REVENUE</span>
              <b className="text-3xl font-mono text-emerald-300 block">${balance.toLocaleString()}</b>
              <div className="flex justify-between text-[9px] text-gray-400 font-mono">
                <span>+${(state.twitterAccruedLastWeek || 0).toLocaleString()} last week</span>
                <span>RPM {twTier.rpm ? `$${twTier.rpm.toFixed(1)}` : '—'} / 1K impressions</span>
              </div>
            </div>

            {/* authority tier strip */}
            <div className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-2">
              <div className="flex justify-between items-center">
                <b className="text-[10px] text-sky-300">TIER {twTier.tier} — {twTier.name.toUpperCase()}</b>
                <span className="text-[8px] text-gray-500 font-mono">weekly impressions cap {twTier.weeklyImpressionCap.toLocaleString()}</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <i className="block h-full bg-sky-500" style={{ width: nextTw ? `${Math.round(((twXp - twTier.minXp) / (nextTw.minXp - twTier.minXp)) * 100)}%` : '100%' }} />
              </div>
              <p className="text-[8px] text-gray-500">Impressions convert to REAL followers (0.4-0.9% per tweet). This bank is separate from YouTube & Instagram.</p>
            </div>

            {/* monthly envelope */}
            <div className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-2">
              <div className="flex justify-between items-center">
                <b className="text-[10px] text-gray-200">This Month (all platforms)</b>
                <span className="text-[8px] font-black text-amber-300 bg-amber-400/10 border border-amber-400/30 px-2.5 py-1 rounded-full">NO CAP · NO FLOOR</span>
              </div>
              <div className="flex justify-between text-[9px]"><span className="text-gray-400">Accrued so far</span><b className="font-mono text-gray-100">${(state.socialMonthlyEarnings?.accrued || 0).toLocaleString()}</b></div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <i className="block h-full bg-emerald-500" style={{ width: `${Math.min(100, ((state.socialMonthlyEarnings?.accrued || 0) / 25000) * 100)}%` }} />
              </div>
              <p className="text-[8px] text-gray-500 leading-relaxed">Honest math: revenue = real impressions x RPM, Premium + 5,000 followers required. No invented floor, no cap. Month-end payout (or manual transfer $20+) with <b className="text-amber-300">20% creator tax withheld</b>, clears in 1-2 weeks as a bank transaction line.</p>
            </div>

            {/* premium gate — the revenue requirement */}
            <div className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-2">
              <div className="flex justify-between items-center">
                <b className="text-[10px] text-gray-200">Ads Revenue</b>
                <span className={`text-[8px] font-black px-2.5 py-1 rounded-full ${PremiumService.getActive(state) ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/40' : 'bg-white/5 text-gray-400 border border-white/15'}`}>
                  {PremiumService.getActive(state) ? 'EARNING' : 'PREMIUM REQUIRED'}
                </span>
              </div>
              {!PremiumService.getActive(state)
                ? <p className="text-[8px] text-gray-500 leading-relaxed">Posts only generate revenue with an ACTIVE PREMIUM subscription. Subscribe from the Premium panel — followers alone don't pay.</p>
                : <p className="text-[8px] text-emerald-300/80 leading-relaxed">Premium active — every tweet earns ads revenue into this bank.</p>}
            </div>

            {pending.length > 0 && (
              <div className="p-3 rounded-2xl bg-amber-500/5 border border-amber-400/30 space-y-2">
                <b className="text-[9px] font-black text-amber-300 tracking-wider">⏳ MONTH-END PAYOUTS CLEARING</b>
                {pending.map((p) => (
                  <div key={p.id}>
                    <div className="flex justify-between text-[9px] font-mono mb-1">
                      <span className="text-gray-300">${p.net.toLocaleString()} clearing (after 20% tax)</span>
                      <span className="text-amber-300">{p.weeksRemaining} wk{p.weeksRemaining > 1 ? 's' : ''} left</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <i className="block h-full rounded-full bg-amber-400" style={{ width: `${((p.totalWeeks - p.weeksRemaining) / p.totalWeeks) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        );
      })()}

      {BottomNav}
    </div>
  );
};
