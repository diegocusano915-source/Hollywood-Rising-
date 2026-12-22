/**
 * HOLLYWOOD RISING — INSTAGRAM (real-app interface)
 * Left nav (Home/Search/Explore/Reels/Messages/Notifications/Create/
 * Profile) · stories with gradient rings · center feed · right rail with
 * real suggested NPC accounts. Mobile: top logo bar + bottom nav.
 * Every number comes from the save: persisted event-only feed/comments,
 * real NPC follower counts, brand deals, Gram Bank. No fake data —
 * quiet week = quiet feed. IG followers are separate from homepage/X.
 */
import React, { useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { SocialBankPanel } from './SocialBankPanel';
import { WritersPanel } from './HubPanels';
import {
  SocialsService,
  SocialsState,
  IG_AUTHORITY_TIERS,
  IG_SLOTS,
  igAuthorityTier,
  computeIgAlgoScore,
  InstagramCreatorPost,
  PremiumService,
} from '../../services/socialsService';
import { fmtNum, IG_IMAGES, IgFeedPost } from '../../services/instagramRealisticService';
import {
  Home, Search, Compass, Clapperboard, Send, Heart, SquarePlus, User,
  Bookmark, MessageCircle, Share2, MoreHorizontal, BadgeCheck, ArrowLeft,
  DollarSign, Users, LayoutGrid, Play, Eye, Sparkles, Camera,
} from 'lucide-react';

type View = 'HOME' | 'SEARCH' | 'EXPLORE' | 'REELS' | 'MESSAGES'
  | 'NOTIFICATIONS' | 'CREATE' | 'PROFILE' | 'BANK' | 'MANAGERS';

const POST_TYPES: Array<{ t: InstagramCreatorPost['postType']; icon: string; name: string; meta: string; lockFollowers?: number }> = [
  { t: 'BTS', icon: '🎠', name: 'BTS Carousel', meta: 'needs movie live' },
  { t: 'REEL', icon: '🎬', name: 'Reel', meta: 'the Explore ticket' },
  { t: 'CAROUSEL', icon: '🖼️', name: 'Carousel', meta: 'swipe depth · saves' },
  { t: 'PHOTO', icon: '📷', name: 'Photo', meta: 'single · safe' },
  { t: 'STORY', icon: '⭕', name: 'Story Poll', meta: '24h engagement' },
  { t: 'COLLAB', icon: '🤝', name: 'Brand Collab', meta: 'paid partnership', lockFollowers: 10000 },
];

const RING = 'linear-gradient(45deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5)';

const RingAvatar: React.FC<{ src?: string; name: string; size?: string; ring?: boolean; green?: boolean }> = ({ src, name, size = 'w-14 h-14', ring = true, green }) => (
  <div className={`${size} rounded-full p-[2.5px] shrink-0`} style={{ background: green ? '#22c55e' : ring ? RING : '#262626' }}>
    <div className="w-full h-full rounded-full p-[2px] bg-black">
      {src
        ? <img src={src} alt="" className="w-full h-full rounded-full object-cover" loading="lazy" />
        : <div className="w-full h-full rounded-full bg-[#262626] flex items-center justify-center text-white font-bold">{(name || '?').slice(0, 1)}</div>}
    </div>
  </div>
);

const Tick: React.FC<{ badge?: string }> = ({ badge }) =>
  badge && badge !== 'NONE'
    ? <BadgeCheck size={13} className={`inline shrink-0 ${badge === 'GOLD' ? 'text-amber-400' : 'text-sky-500'}`} fill="currentColor" stroke="#000" />
    : null;

export const InstagramView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { player, releasedMovies, saveData } = useGame();
  const [view, setView] = useState<View>('HOME');
  const [state, setState] = useState<SocialsState>(() => SocialsService.getState());
  const [fb, setFb] = useState<string | null>(null);
  const [fbOk, setFbOk] = useState(true);
  const [query, setQuery] = useState('');
  const [authorFilter, setAuthorFilter] = useState<string | null>(null);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [followingNpc, setFollowingNpc] = useState<Set<string>>(new Set());

  // create / studio composer
  const [caption, setCaption] = useState('');
  const [ptype, setPtype] = useState<InstagramCreatorPost['postType']>('BTS');
  const [slotId, setSlotId] = useState('sat_7pm');
  const [weeksOut, setWeeksOut] = useState(1);

  const refresh = () => setState({ ...SocialsService.getState() });
  const showFb = (msg: string, ok = true) => { setFbOk(ok); setFb(msg); setTimeout(() => setFb(null), 4500); };

  const handle = `${(player.firstName || 'actor').toLowerCase()}${(player.lastName || '').toLowerCase()}`;
  const playerName = `${player.firstName} ${player.lastName}`;
  const followers = state.followers.Instagram || 0;
  const following = state.following?.Instagram || 0;
  const xp = state.instagramAuthorityXp || 0;
  const tier = igAuthorityTier(xp);
  const nextTier = IG_AUTHORITY_TIERS.find((t) => t.minXp > xp);
  const pctToNext = nextTier ? Math.round(((xp - tier.minXp) / (nextTier.minXp - tier.minXp)) * 100) : 100;
  const creatorPosts = state.instagramCreatorPosts || [];
  const scheduled = state.instagramScheduled || [];
  const pendingPayouts = state.instagramPendingPayouts || [];
  const balance = state.instagramBalance || 0;
  const bonusActive = PremiumService.getActive(state);
  const igr = state.instagramRealistic;
  const feed = igr?.feed || [];
  const unread = (igr?.notifications || []).filter((n) => !n.read).length;

  const latestMovie = releasedMovies[0];
  const filming = (saveData.bookedProjects || []).some((b: any) => !b.isFilmingComplete);
  const hasActiveMovie = !!(latestMovie && ((latestMovie as any).inCinemas || filming));
  const slot = IG_SLOTS.find((s) => s.id === slotId) || IG_SLOTS[0];
  const liveScore = computeIgAlgoScore({ caption: caption || 'Untitled', postType: ptype, slotBoost: slot.boost, authorityXp: xp, hasActiveMovie });
  const suggestedCaptions = latestMovie
    ? [`30 days on the set of ${latestMovie.movieTitle}`, `One frame from ${latestMovie.movieTitle} that made me cry`, `First look — ${latestMovie.movieTitle} BTS`]
    : ['Day 47 of chasing this dream', '5 things acting school never taught me', 'The audition that changed everything'];

  const doIgAction = (action: 'STORY' | 'REEL' | 'CLOSE_FRIENDS' | 'BRAND_DEAL', opts?: any) => {
    const res = SocialsService.igRealisticAction(action, player, opts);
    showFb(res.message, res.success); refresh();
  };
  const doSchedule = () => {
    const res = SocialsService.scheduleInstagramPost({
      caption: caption.trim() || suggestedCaptions[0], postType: ptype, slotId,
      weeksFromNow: weeksOut, hasActiveMovie,
    });
    showFb(res.message, res.success);
    if (res.success) { setCaption(''); setView('HOME'); }
    refresh();
  };
  const cancelScheduled = (id: string) => {
    const s = SocialsService.getState();
    s.instagramScheduled = (s.instagramScheduled || []).filter((x) => x.id !== id);
    SocialsService.saveState(s); refresh();
  };
  const toggleIn = (set: Set<string>, setSet: (s: Set<string>) => void, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSet(next);
  };
  const addComment = (post: IgFeedPost) => {
    const text = commentDraft.trim();
    if (!text || !igr) return;
    const s = SocialsService.getState();
    const r = s.instagramRealistic!;
    if (!r.comments[post.id]) r.comments[post.id] = [];
    r.comments[post.id].push({
      id: `pc_${Date.now()}`, postId: post.id, authorId: 'player', authorName: playerName,
      authorHandle: `@${handle}`, authorAvatar: player.avatarUrl || '', authorFollowers: followers,
      badge: r.verified ? 'BLUE' : 'NONE', text, likes: 0, pinned: false,
      week: (player as any).dateWeek || 1,
    });
    SocialsService.saveState(s);
    setCommentDraft(''); refresh();
  };
  const markNotificationsRead = () => {
    const s = SocialsService.getState();
    (s.instagramRealistic?.notifications || []).forEach((n) => { n.read = true; });
    SocialsService.saveState(s); refresh();
  };

  // stories: real recent authors only (player first)
  const storyAuthors = useMemo(() => {
    const seen = new Map<string, IgFeedPost>();
    for (const p of feed) if (!seen.has(p.authorId)) seen.set(p.authorId, p);
    return [...seen.values()].slice(0, 12);
  }, [feed]);

  const visibleFeed = feed.filter((p) =>
    (!authorFilter || p.authorId === authorFilter) &&
    (!query || `${p.authorName} ${p.authorHandle} ${p.caption} ${p.hashtags.join(' ')}`.toLowerCase().includes(query.toLowerCase())));
  const explorePosts = feed.filter((p) => p.explore || p.likes > 0)
    .slice().sort((a, b) => (b.reach || b.likes) - (a.reach || a.likes));
  const reelPosts = feed.filter((p) => p.kind === 'REEL');
  const ownFeedPosts = feed.filter((p) => p.authorId === 'player');
  const suggested = (igr?.npcs || []).slice().sort((a, b) => b.followers - a.followers).slice(0, 5);
  const searchNpcs = (igr?.npcs || []).filter((n) =>
    !query || `${n.name} ${n.handle} ${n.kind}`.toLowerCase().includes(query.toLowerCase()));

  const nav: Array<{ v: View; label: string; Icon: any; badge?: number }> = [
    { v: 'HOME', label: 'Home', Icon: Home },
    { v: 'SEARCH', label: 'Search', Icon: Search },
    { v: 'EXPLORE', label: 'Explore', Icon: Compass },
    { v: 'REELS', label: 'Reels', Icon: Clapperboard },
    { v: 'MESSAGES', label: 'Messages', Icon: Send },
    { v: 'NOTIFICATIONS', label: 'Notifications', Icon: Heart, badge: unread },
    { v: 'CREATE', label: 'Create', Icon: SquarePlus },
    { v: 'PROFILE', label: 'Profile', Icon: User },
    { v: 'BANK', label: 'Gram Bank', Icon: DollarSign },
    { v: 'MANAGERS', label: 'Writers', Icon: Users },
  ];

  const postCard = (post: IgFeedPost) => {
    const isOwn = post.authorId === 'player';
    const comments = igr?.comments[post.id] || [];
    const isLiked = liked.has(post.id);
    const isSaved = saved.has(post.id);
    return (
      <article key={post.id} className="border-b border-[#262626] pb-4 mb-4">
        <div className="flex items-center gap-2.5 py-2">
          <RingAvatar src={isOwn ? player.avatarUrl : post.authorAvatar} name={post.authorName} size="w-9 h-9" green={post.kind === 'CLOSE_FRIENDS'} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1">
              <b className="text-[13px] text-white truncate">{isOwn ? handle : post.authorHandle.replace('@', '')}</b>
              <Tick badge={post.badge} />
              <span className="text-[#a8a8a8] text-[12px]">· Wk {post.week}</span>
            </div>
            <span className="text-[11px] text-[#a8a8a8] block truncate">
              {fmtNum(isOwn ? followers : post.authorFollowers)} followers{post.sponsored ? ' · Paid partnership' : ''}{post.explore ? ' · Explore' : ''}{post.kind !== 'FEED' ? ` · ${post.kind.replace('_', ' ')}` : ''}
            </span>
          </div>
          <MoreHorizontal size={18} className="text-white shrink-0" />
        </div>

        <div className="relative rounded-[4px] overflow-hidden border border-[#262626] bg-[#0a0a0a]">
          <img src={post.image} alt="" className="w-full aspect-[4/5] max-h-[560px] object-cover" loading="lazy" />
          {post.kind === 'REEL' && (
            <span className="absolute top-2 right-2 flex items-center gap-1 bg-black/60 text-white text-[11px] font-bold rounded-full px-2 py-1">
              <Play size={11} fill="currentColor" /> {fmtNum(post.views || post.reach)}
            </span>
          )}
          {post.pollYesPct !== undefined && (
            <span className="absolute bottom-2 left-2 bg-black/70 text-white text-[11px] font-bold rounded-lg px-2.5 py-1.5">
              Poll: {post.pollYesPct}% drama · {100 - post.pollYesPct}% action
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 pt-2.5">
          <button aria-label="Like" onClick={() => toggleIn(liked, setLiked, post.id)} className="cursor-pointer">
            <Heart size={24} className={isLiked ? 'text-[#ff3040]' : 'text-white'} fill={isLiked ? '#ff3040' : 'none'} />
          </button>
          <button aria-label="Comments" onClick={() => setExpanded(expanded === post.id ? null : post.id)} className="cursor-pointer">
            <MessageCircle size={24} className="text-white -scale-x-100" />
          </button>
          <button aria-label="Share" onClick={() => showFb(`${fmtNum(post.shares)} shares — sharing is counted from real engagement.`)} className="cursor-pointer">
            <Share2 size={23} className="text-white" />
          </button>
          <button aria-label="Save" onClick={() => toggleIn(saved, setSaved, post.id)} className="cursor-pointer ml-auto">
            <Bookmark size={23} className="text-white" fill={isSaved ? '#fff' : 'none'} />
          </button>
        </div>

        <p className="text-[13px] text-white font-semibold mt-1.5">{fmtNum(post.likes + (isLiked ? 1 : 0))} likes</p>
        <p className="text-[13px] text-[#f5f5f5] mt-0.5">
          <b>{isOwn ? handle : post.authorHandle.replace('@', '')}</b> {post.caption}{' '}
          <span className="text-[#e0f1ff]">{post.hashtags.join(' ')}</span>
        </p>
        <p className="text-[11px] text-[#a8a8a8] mt-0.5">
          {fmtNum(post.saves)} saves · {fmtNum(post.shares)} shares{post.views ? ` · ${fmtNum(post.views)} views` : ''}
        </p>
        {comments.length > 0 && expanded !== post.id && (
          <button onClick={() => setExpanded(post.id)} className="text-[13px] text-[#a8a8a8] mt-1 cursor-pointer">
            View all {fmtNum(Math.max(post.commentsCount, comments.length))} comments
          </button>
        )}
        {expanded === post.id && (
          <div className="mt-2 space-y-2">
            {comments.slice(0, 8).map((c) => (
              <div key={c.id} className="flex gap-2 items-start">
                <RingAvatar src={c.authorAvatar} name={c.authorName} size="w-7 h-7" ring={false} />
                <p className="text-[13px] text-[#f5f5f5] flex-1 min-w-0">
                  {c.pinned && <span className="text-[#a8a8a8] text-[11px] block">📌 Pinned</span>}
                  <b>{c.authorHandle.replace('@', '')}</b> <Tick badge={c.badge} /> {c.text}
                  <span className="text-[#a8a8a8] text-[11px] block">{fmtNum(c.authorFollowers)} followers · {fmtNum(c.likes)} likes</span>
                </p>
                <Heart size={12} className="text-[#a8a8a8] mt-1 shrink-0" />
              </div>
            ))}
            {comments.length === 0 && <p className="text-[12px] text-[#a8a8a8]">No comments yet — quiet is real.</p>}
          </div>
        )}
        <div className="flex items-center gap-2 mt-2">
          <input value={expanded === post.id ? commentDraft : ''} onFocus={() => setExpanded(post.id)}
            onChange={(e) => setCommentDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') addComment(post); }}
            placeholder="Add a comment…"
            className="flex-1 bg-transparent text-[13px] text-white placeholder-[#a8a8a8] outline-none min-w-0" />
          {expanded === post.id && commentDraft.trim() && (
            <button onClick={() => addComment(post)} className="text-[#0095f6] text-[13px] font-semibold cursor-pointer shrink-0">Post</button>
          )}
        </div>
      </article>
    );
  };

  const storiesRow = (
    <div className="flex gap-4 overflow-x-auto pb-3 pt-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <button onClick={() => doIgAction('STORY')} className="flex flex-col items-center gap-1 shrink-0 cursor-pointer">
        <span className="relative">
          <RingAvatar src={player.avatarUrl} name={playerName} size="w-16 h-16" ring={false} />
          <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-[#0095f6] border-2 border-black text-white text-[13px] font-bold flex items-center justify-center leading-none">+</span>
        </span>
        <span className="text-[11px] text-[#a8a8a8]">Your story</span>
      </button>
      {storyAuthors.filter((p) => p.authorId !== 'player').map((p) => (
        <button key={p.authorId} onClick={() => { setAuthorFilter(authorFilter === p.authorId ? null : p.authorId); setView('HOME'); }}
          className="flex flex-col items-center gap-1 shrink-0 cursor-pointer">
          <RingAvatar src={p.authorAvatar} name={p.authorName} size="w-16 h-16" green={p.kind === 'CLOSE_FRIENDS'} />
          <span className="text-[11px] text-[#f5f5f5] max-w-[68px] truncate">{p.authorHandle.replace('@', '')}</span>
        </button>
      ))}
      {storyAuthors.length <= 1 && (
        <p className="text-[12px] text-[#a8a8a8] self-center">Stories from studios & actors appear here.</p>
      )}
    </div>
  );

  const brandOffers = (igr?.brandDeals || []).filter((d) => d.status === 'OFFERED');

  const rightRail = (
    <aside className="hidden xl:block w-[320px] shrink-0 pt-8 pl-8">
      <div className="flex items-center gap-3">
        <RingAvatar src={player.avatarUrl} name={playerName} size="w-11 h-11" ring={false} />
        <div className="flex-1 min-w-0">
          <b className="text-[13px] text-white flex items-center gap-1 truncate">{handle} {igr?.verified && <Tick badge="BLUE" />}</b>
          <span className="text-[12px] text-[#a8a8a8] block truncate">{playerName} · {fmtNum(followers)} followers</span>
        </div>
        <button onClick={() => setView('PROFILE')} className="text-[#0095f6] text-[12px] font-semibold cursor-pointer">View</button>
      </div>

      <div className="flex justify-between items-center mt-5 mb-2">
        <b className="text-[13px] text-[#a8a8a8] font-semibold">Suggested for you</b>
        <button onClick={() => setView('SEARCH')} className="text-[12px] text-white font-semibold cursor-pointer">See All</button>
      </div>
      {suggested.map((n) => (
        <div key={n.id} className="flex items-center gap-3 py-1.5">
          <RingAvatar src={n.avatar} name={n.name} size="w-11 h-11" ring={false} />
          <div className="flex-1 min-w-0">
            <b className="text-[13px] text-white flex items-center gap-1 truncate">{n.handle.replace('@', '')} <Tick badge={n.badge} /></b>
            <span className="text-[12px] text-[#a8a8a8] block truncate">{n.name} · {fmtNum(n.followers)} followers</span>
          </div>
          <button onClick={() => toggleIn(followingNpc, setFollowingNpc, n.id)}
            className={`text-[12px] font-semibold cursor-pointer ${followingNpc.has(n.id) ? 'text-white' : 'text-[#0095f6]'}`}>
            {followingNpc.has(n.id) ? 'Following' : 'Follow'}
          </button>
        </div>
      ))}

      {(igr?.hashtags || []).length > 0 && (
        <>
          <b className="text-[13px] text-[#a8a8a8] font-semibold block mt-5 mb-2">Trending hashtags</b>
          {igr!.hashtags.slice(0, 5).map((h) => (
            <button key={h.tag} onClick={() => { setQuery(h.tag); setView('HOME'); }}
              className="block text-[13px] text-white py-0.5 cursor-pointer">
              {h.tag} <span className="text-[#a8a8a8]">· {fmtNum(h.posts)} posts</span>
            </button>
          ))}
        </>
      )}
      <p className="text-[11px] text-[#737373] mt-6 leading-relaxed">
        IG followers are separate from homepage fans ({fmtNum(player.fans || 0)}) and X. Tier {tier.tier} — {tier.name}.
      </p>
    </aside>
  );

  const gridTile = (key: string, image: string, label: string, likes: number, views?: number, reel?: boolean) => (
    <button key={key} onClick={() => showFb(label)} className="relative aspect-square bg-[#0a0a0a] overflow-hidden group cursor-pointer">
      <img src={image} alt="" className="w-full h-full object-cover" loading="lazy" />
      {reel && <Clapperboard size={16} className="absolute top-2 right-2 text-white drop-shadow" />}
      <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-3 text-white text-[13px] font-bold">
        <span className="flex items-center gap-1"><Heart size={15} fill="#fff" /> {fmtNum(likes)}</span>
        {views !== undefined && <span className="flex items-center gap-1"><Eye size={15} /> {fmtNum(views)}</span>}
      </span>
    </button>
  );

  return (
    <div className="bg-black text-white min-h-[calc(100dvh-118px)] flex" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' }}>
      {/* ===== LEFT NAV (desktop / icon rail) ===== */}
      <nav className="hidden md:flex flex-col w-[72px] lg:w-[245px] shrink-0 border-r border-[#262626] px-3 py-6 sticky top-0 h-screen">
        <button onClick={onBack} className="flex items-center gap-2 px-2 mb-7 cursor-pointer text-left">
          <ArrowLeft size={18} className="lg:hidden" />
          <span className="hidden lg:block text-[22px] font-semibold tracking-tight" style={{ fontFamily: 'cursive' }}>Instagram</span>
          <Camera size={26} className="lg:hidden" />
        </button>
        <div className="space-y-1 flex-1">
          {nav.map(({ v, label, Icon, badge }) => (
            <button key={v} onClick={() => { setView(v); if (v === 'NOTIFICATIONS') markNotificationsRead(); }}
              className={`w-full flex items-center gap-4 px-2.5 py-2.5 rounded-lg cursor-pointer hover:bg-white/10 ${view === v ? 'font-bold' : ''}`}>
              <span className="relative shrink-0">
                {v === 'PROFILE'
                  ? <img src={player.avatarUrl} alt="" className={`w-6 h-6 rounded-full object-cover ${view === v ? 'ring-2 ring-white' : ''}`} />
                  : <Icon size={25} strokeWidth={view === v ? 2.6 : 1.8} />}
                {!!badge && <span className="absolute -top-1.5 -right-1.5 bg-[#ff3040] text-white text-[10px] font-bold rounded-full min-w-[17px] h-[17px] flex items-center justify-center px-0.5">{badge}</span>}
              </span>
              <span className="hidden lg:block text-[15px]">{label}</span>
            </button>
          ))}
        </div>
        <p className="hidden lg:block text-[11px] text-[#737373] px-2.5">{fmtNum(followers)} IG followers · Tier {tier.tier} {tier.name}</p>
      </nav>

      {/* ===== CENTER ===== */}
      <main className="flex-1 min-w-0">
        {/* mobile top bar */}
        <div className="md:hidden sticky top-0 z-20 bg-black/95 backdrop-blur border-b border-[#262626] flex items-center gap-3 px-4 py-2.5">
          <button onClick={onBack} aria-label="Back" className="cursor-pointer"><ArrowLeft size={20} /></button>
          <span className="text-[21px] font-semibold flex-1" style={{ fontFamily: 'cursive' }}>Instagram</span>
          <button onClick={() => setView('CREATE')} aria-label="Create" className="cursor-pointer"><SquarePlus size={24} /></button>
          <button onClick={() => { setView('NOTIFICATIONS'); markNotificationsRead(); }} aria-label="Notifications" className="relative cursor-pointer">
            <Heart size={24} />
            {unread > 0 && <span className="absolute -top-1 -right-1 bg-[#ff3040] text-white text-[9px] font-bold rounded-full min-w-[15px] h-[15px] flex items-center justify-center">{unread}</span>}
          </button>
          <button onClick={() => setView('MESSAGES')} aria-label="Messages" className="cursor-pointer"><Send size={23} /></button>
        </div>

        <div className="flex justify-center px-0 sm:px-4">
          <div className={`w-full ${view === 'EXPLORE' || view === 'PROFILE' ? 'max-w-[935px]' : 'max-w-[630px]'} pb-24 md:pb-10`}>
            {fb && (
              <div className={`mx-3 sm:mx-0 mt-3 p-2.5 rounded-lg border text-[12px] font-semibold ${fbOk ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300' : 'bg-rose-500/10 border-rose-400/30 text-rose-300'}`}>{fb}</div>
            )}

            {/* ---------- HOME ---------- */}
            {view === 'HOME' && (
              <div className="px-3 sm:px-0 pt-3">
                {storiesRow}
                {authorFilter && (
                  <button onClick={() => setAuthorFilter(null)} className="text-[12px] text-[#0095f6] font-semibold mb-3 cursor-pointer">
                    Showing one account — tap to see full feed
                  </button>
                )}
                {brandOffers.map((d) => (
                  <div key={d.id} className="flex items-center gap-3 border border-[#262626] rounded-xl px-3 py-2.5 mb-4">
                    <img src={d.logo} alt="" className="w-10 h-10 rounded-lg object-cover" />
                    <span className="flex-1 text-[13px] min-w-0">
                      <b>{d.brandName}</b> offers <b>${d.price.toLocaleString()}</b>
                      <span className="text-[#a8a8a8] block text-[12px]">{d.deliverable} · priced from your real followers + engagement</span>
                    </span>
                    <button onClick={() => doIgAction('BRAND_DEAL', { dealId: d.id })}
                      className="bg-[#0095f6] hover:bg-[#1877f2] text-white text-[13px] font-semibold rounded-lg px-4 py-1.5 cursor-pointer shrink-0">Accept</button>
                  </div>
                ))}
                {<div className="flex gap-2 mb-4 overflow-x-auto">
                  <button onClick={() => setView('MANAGERS')} className="bg-purple-600 text-white text-[13px] font-bold rounded-full px-4 py-2 cursor-pointer whitespace-nowrap">✍️ Writers — hire & drafts</button>
                  <button onClick={() => setView('BANK')} className="bg-emerald-600 text-white text-[13px] font-bold rounded-full px-4 py-2 cursor-pointer whitespace-nowrap">💰 Gram Bank</button>
                  <button onClick={() => setView('EXPLORE')} className="bg-[#262626] text-white text-[13px] font-bold rounded-full px-4 py-2 cursor-pointer whitespace-nowrap">Explore</button>
                  <button onClick={() => setView('REELS')} className="bg-[#262626] text-white text-[13px] font-bold rounded-full px-4 py-2 cursor-pointer whitespace-nowrap">Reels</button>
                </div>}
                {visibleFeed.length === 0 ? (
                  <div className="text-center py-14">
                    <Camera size={44} className="mx-auto text-[#a8a8a8]" strokeWidth={1.2} />
                    <p className="text-[15px] font-semibold mt-3">No posts match</p>
                    <p className="text-[13px] text-[#a8a8a8] mt-1">Clear the filter to see the full feed — studios, actors and brands are posting.</p>
                    <div className="flex gap-2 justify-center mt-4">
                      <button onClick={() => doIgAction('STORY')} className="bg-[#0095f6] text-white text-[13px] font-semibold rounded-lg px-4 py-1.5 cursor-pointer">Story poll</button>
                      <button onClick={() => setView('CREATE')} className="bg-[#262626] text-white text-[13px] font-semibold rounded-lg px-4 py-1.5 cursor-pointer">Create post</button>
                    </div>
                  </div>
                ) : visibleFeed.slice(0, 20).map(postCard)}
              </div>
            )}

            {/* ---------- SEARCH ---------- */}
            {view === 'SEARCH' && (
              <div className="px-3 sm:px-0 pt-4">
                <div className="flex items-center gap-2 bg-[#262626] rounded-lg px-3 py-2">
                  <Search size={16} className="text-[#a8a8a8] shrink-0" />
                  <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search"
                    className="flex-1 bg-transparent text-[14px] text-white placeholder-[#a8a8a8] outline-none min-w-0" />
                </div>
                {(igr?.hashtags || []).length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {igr!.hashtags.map((h) => (
                      <button key={h.tag} onClick={() => { setQuery(h.tag); setView('HOME'); }}
                        className="bg-[#262626] rounded-full px-3 py-1.5 text-[12px] cursor-pointer">{h.tag} · {fmtNum(h.posts)}</button>
                    ))}
                  </div>
                )}
                <div className="mt-4 space-y-1">
                  {searchNpcs.map((n) => (
                    <div key={n.id} className="flex items-center gap-3 py-2">
                      <RingAvatar src={n.avatar} name={n.name} size="w-11 h-11" ring={false} />
                      <div className="flex-1 min-w-0">
                        <b className="text-[14px] flex items-center gap-1 truncate">{n.handle.replace('@', '')} <Tick badge={n.badge} /></b>
                        <span className="text-[13px] text-[#a8a8a8] block truncate">{n.name} · {fmtNum(n.followers)} followers · {n.kind.toLowerCase()}</span>
                      </div>
                      <button onClick={() => toggleIn(followingNpc, setFollowingNpc, n.id)}
                        className={`text-[13px] font-semibold rounded-lg px-4 py-1.5 cursor-pointer ${followingNpc.has(n.id) ? 'bg-[#262626] text-white' : 'bg-[#0095f6] text-white'}`}>
                        {followingNpc.has(n.id) ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  ))}
                  {searchNpcs.length === 0 && <p className="text-[13px] text-[#a8a8a8] text-center py-8">No accounts match “{query}”.</p>}
                </div>
              </div>
            )}

            {/* ---------- EXPLORE ---------- */}
            {view === 'EXPLORE' && (
              <div className="pt-3 px-0 sm:px-0">
                {explorePosts.length === 0
                  ? <p className="text-[13px] text-[#a8a8a8] text-center py-14 px-4">Explore is empty — only genuinely strong posts land here. Nothing has earned it yet.</p>
                  : <div className="grid grid-cols-3 gap-0.5 sm:gap-1">
                      {explorePosts.slice(0, 30).map((p) => gridTile(p.id, p.image,
                        `@${p.authorHandle.replace('@', '')} · ${fmtNum(p.likes)} likes · ${p.caption}`, p.likes, p.views, p.kind === 'REEL'))}
                    </div>}
              </div>
            )}

            {/* ---------- REELS ---------- */}
            {view === 'REELS' && (
              <div className="px-3 sm:px-0 pt-3">
                <div className="flex gap-2 mb-4">
                  <button onClick={() => doIgAction('REEL', { hookQuality: 55 + Math.floor(Math.random() * 40), trendJack: !!latestMovie })}
                    className="flex-1 bg-gradient-to-r from-[#d62976] to-[#962fbf] text-white text-[13px] font-semibold rounded-lg py-2.5 cursor-pointer">🎬 Post a reel</button>
                  <button onClick={() => doIgAction('CLOSE_FRIENDS')}
                    className="flex-1 bg-[#262626] text-white text-[13px] font-semibold rounded-lg py-2.5 cursor-pointer">🟢 Close Friends</button>
                </div>
                {reelPosts.length === 0
                  ? <p className="text-[13px] text-[#a8a8a8] text-center py-12">No reels yet. A strong hook can explode beyond your followers — a boring one flops. That is the algorithm.</p>
                  : reelPosts.slice(0, 12).map(postCard)}
              </div>
            )}

            {/* ---------- MESSAGES ---------- */}
            {view === 'MESSAGES' && (
              <div className="px-3 sm:px-0 pt-4">
                <b className="text-[16px] block mb-3">{handle}</b>
                {(igr?.npcs || []).filter((n) => n.followingPlayer).map((n) => (
                  <div key={n.id} className="flex items-center gap-3 py-2.5">
                    <RingAvatar src={n.avatar} name={n.name} size="w-12 h-12" ring={false} />
                    <div className="flex-1 min-w-0">
                      <b className="text-[14px] block truncate">{n.name}</b>
                      <span className="text-[13px] text-[#a8a8a8] block truncate">
                        {n.memory.length ? n.memory[n.memory.length - 1] : `${fmtNum(n.followers)} followers · follows you`}
                      </span>
                    </div>
                    <Camera size={22} className="text-[#a8a8a8] shrink-0" />
                  </div>
                ))}
                {(igr?.npcs || []).filter((n) => n.followingPlayer).length === 0 && (
                  <p className="text-[13px] text-[#a8a8a8] text-center py-12">No messages. Nobody follows you yet — earn it with real posts and films.</p>
                )}
              </div>
            )}

            {/* ---------- NOTIFICATIONS ---------- */}
            {view === 'NOTIFICATIONS' && (
              <div className="px-3 sm:px-0 pt-4">
                <b className="text-[20px] block mb-3">Notifications</b>
                {(igr?.notifications || []).length === 0
                  ? <p className="text-[13px] text-[#a8a8a8] text-center py-12">Nothing yet. Big accounts noticing you, brand offers and milestones land here — only when they really happen.</p>
                  : (igr!.notifications).slice(0, 30).map((n) => (
                      <div key={n.id} className="flex items-center gap-3 py-2.5">
                        <span className="w-11 h-11 rounded-full bg-[#262626] flex items-center justify-center shrink-0">
                          {n.kind === 'BRAND' ? <DollarSign size={19} /> : n.kind === 'REEL' ? <Clapperboard size={19} /> : <Heart size={19} />}
                        </span>
                        <p className="text-[14px] flex-1 min-w-0">{n.text}
                          <span className="text-[#a8a8a8]"> · Wk {n.week}, {n.year}</span>
                        </p>
                      </div>
                    ))}
              </div>
            )}

            {/* ---------- CREATE ---------- */}
            {view === 'CREATE' && (
              <div className="px-3 sm:px-0 pt-4 space-y-4">
                <b className="text-[20px] block">Create new post</b>
                <div className="grid grid-cols-3 gap-2">
                  <button onClick={() => doIgAction('STORY')} className="py-3 rounded-xl bg-[#262626] text-[13px] font-semibold cursor-pointer">⭕ Story poll</button>
                  <button onClick={() => doIgAction('REEL', { hookQuality: 55 + Math.floor(Math.random() * 40), trendJack: !!latestMovie })} className="py-3 rounded-xl bg-[#262626] text-[13px] font-semibold cursor-pointer">🎬 Reel now</button>
                  <button onClick={() => doIgAction('CLOSE_FRIENDS')} className="py-3 rounded-xl bg-[#262626] text-[13px] font-semibold cursor-pointer">🟢 Close Friends</button>
                </div>

                <div className="border border-[#262626] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <b className="text-[14px] flex items-center gap-1.5"><Sparkles size={15} className="text-[#d62976]" /> Algorithm pre-flight</b>
                    <span className="text-[12px] text-[#a8a8a8]">Tier {tier.tier} {tier.name} · cap {fmtNum(tier.weeklyReachCap)} reach/wk</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-[76px] h-[76px] rounded-full flex items-center justify-center shrink-0"
                      style={{ background: `conic-gradient(#d62976 0deg ${Math.round((liveScore.score / 100) * 360)}deg, #262626 ${Math.round((liveScore.score / 100) * 360)}deg 360deg)` }}>
                      <div className="w-[58px] h-[58px] rounded-full bg-black flex flex-col items-center justify-center">
                        <b className="text-[19px] font-mono">{liveScore.score}</b>
                        <span className="text-[8px] text-[#a8a8a8] tracking-widest">PUSH</span>
                      </div>
                    </div>
                    <div className="flex-1 space-y-2 min-w-0">
                      {liveScore.factors.map((f) => (
                        <div key={f.label}>
                          <div className="flex justify-between text-[12px]"><span className="text-[#a8a8a8]">{f.label}</span><b className="font-mono">{f.value}</b></div>
                          <div className="h-1 rounded-full bg-[#262626] overflow-hidden">
                            <i className="block h-full" style={{ width: `${f.value}%`, background: RING }} />
                          </div>
                          <p className="text-[11px] text-[#737373]">{f.tip}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 items-start">
                  <RingAvatar src={player.avatarUrl} name={playerName} size="w-9 h-9" ring={false} />
                  <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Write a caption…"
                    className="flex-1 bg-transparent text-[14px] text-white placeholder-[#a8a8a8] outline-none pt-2 min-w-0" />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {suggestedCaptions.map((s) => (
                    <button key={s} onClick={() => setCaption(s)} className="text-[12px] bg-[#262626] rounded-full px-3 py-1.5 cursor-pointer">⚡ {s}</button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {POST_TYPES.map((vt) => {
                    const locked = vt.lockFollowers ? followers < vt.lockFollowers : false;
                    return (
                      <button key={vt.t} disabled={locked} onClick={() => setPtype(vt.t)}
                        className={`relative rounded-xl border p-2.5 text-center cursor-pointer ${ptype === vt.t ? 'border-white bg-white/10' : 'border-[#262626]'} ${locked ? 'opacity-50 cursor-not-allowed' : ''}`}>
                        {locked && <span className="absolute top-1 right-1 text-[9px] font-bold bg-black/70 rounded-full px-1.5 py-0.5">🔒 10K</span>}
                        <span className="text-[19px] block">{vt.icon}</span>
                        <b className="text-[12px] block mt-0.5">{vt.name}</b>
                        <span className="text-[10px] text-[#a8a8a8] block">{vt.meta}</span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <b className="text-[13px] block mb-2">Publish in</b>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4].map((w) => (
                      <button key={w} onClick={() => setWeeksOut(w)}
                        className={`flex-1 py-2 rounded-lg text-[13px] font-semibold cursor-pointer ${weeksOut === w ? 'bg-white text-black' : 'bg-[#262626] text-white'}`}>
                        {w} wk{w > 1 ? 's' : ''}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  {IG_SLOTS.map((s) => (
                    <button key={s.id} onClick={() => setSlotId(s.id)}
                      className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 border cursor-pointer text-left ${slotId === s.id ? 'border-white bg-white/5' : 'border-[#262626]'}`}>
                      <span>{s.boost >= 1.13 ? '🔥' : s.boost >= 1.09 ? '🌆' : '☀️'}</span>
                      <span className="flex-1 min-w-0">
                        <b className="text-[13px] block">{s.label}</b>
                        <span className="text-[11px] text-[#a8a8a8] block">{s.hint}</span>
                      </span>
                      <b className="text-[13px] font-mono text-emerald-400">+{Math.round((s.boost - 1) * 100)}%</b>
                    </button>
                  ))}
                </div>
                <button onClick={doSchedule}
                  className="w-full py-2.5 rounded-lg text-[14px] font-semibold text-white cursor-pointer"
                  style={{ background: 'linear-gradient(90deg,#962fbf,#d62976)' }}>
                  Schedule · {slot.label} · score {liveScore.score}
                </button>
                {scheduled.length > 0 && (
                  <div className="border border-[#262626] rounded-xl p-3 space-y-2">
                    <b className="text-[13px] block">🗓️ Scheduled</b>
                    {scheduled.map((s) => (
                      <div key={s.id} className="flex items-center gap-2">
                        <span className="flex-1 min-w-0">
                          <b className="text-[13px] block truncate">{s.caption}</b>
                          <span className="text-[11px] text-[#a8a8a8]">Wk {s.publishWeek} · {s.publishYear} · {s.slotLabel} · score {s.algoScore}</span>
                        </span>
                        <button onClick={() => cancelScheduled(s.id)} className="text-[12px] text-[#ff3040] font-semibold cursor-pointer shrink-0">Cancel</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ---------- PROFILE ---------- */}
            {view === 'PROFILE' && (
              <div className="pt-5">
                <div className="px-4 sm:px-0 flex items-center gap-6 sm:gap-10">
                  <RingAvatar src={player.avatarUrl} name={playerName} size="w-20 h-20 sm:w-[150px] sm:h-[150px]" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <b className="text-[19px] font-normal flex items-center gap-1.5">{handle} {igr?.verified && <Tick badge="BLUE" />}</b>
                      <button onClick={() => setView('CREATE')} className="bg-[#262626] hover:bg-[#363636] text-[13px] font-semibold rounded-lg px-4 py-1.5 cursor-pointer">Create</button>
                      <button onClick={() => setView('BANK')} className="bg-[#262626] hover:bg-[#363636] text-[13px] font-semibold rounded-lg px-4 py-1.5 cursor-pointer">Gram Bank</button>
                    </div>
                    <div className="flex gap-8 mt-4 text-[14px]">
                      <span><b>{fmtNum(creatorPosts.length + ownFeedPosts.length)}</b> <span className="text-[#f5f5f5]">posts</span></span>
                      <span><b>{fmtNum(followers)}</b> <span className="text-[#f5f5f5]">followers</span></span>
                      <span><b>{fmtNum(following + followingNpc.size)}</b> <span className="text-[#f5f5f5]">following</span></span>
                    </div>
                    <p className="text-[13px] mt-3"><b>{playerName}</b></p>
                    <p className="text-[13px] text-[#f5f5f5]">
                      Tier {tier.tier} — {tier.name} · {state.instagramPostStreak || 0}wk streak
                      {latestMovie ? ` · ${latestMovie.movieTitle}` : ''}
                    </p>
                    <p className="text-[12px] text-[#a8a8a8]">IG followers ≠ homepage fans ({fmtNum(player.fans || 0)}) ≠ X. Separate growth, separate drops.</p>
                  </div>
                </div>

                {/* highlights — real categories only */}
                <div className="flex gap-6 px-4 sm:px-0 mt-6 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {[
                    { label: 'Premieres', img: IG_IMAGES.premiere, n: feed.filter((p) => p.eventType === 'PREMIERE').length },
                    { label: 'On set', img: IG_IMAGES.set, n: feed.filter((p) => p.eventType === 'SET').length },
                    { label: 'Awards', img: IG_IMAGES.award, n: feed.filter((p) => p.eventType === 'AWARD_WIN' || p.eventType === 'AWARD_LOSS').length },
                    { label: 'Red carpet', img: IG_IMAGES.redcarpet, n: creatorPosts.length },
                    { label: 'Close friends', img: IG_IMAGES.vacation, n: feed.filter((p) => p.kind === 'CLOSE_FRIENDS').length },
                  ].map((h) => (
                    <button key={h.label} onClick={() => showFb(h.n ? `${h.label}: ${h.n} real moment${h.n > 1 ? 's' : ''} in your feed.` : `${h.label}: nothing yet — highlights only fill from real events.`)}
                      className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer">
                      <span className="w-[72px] h-[72px] rounded-full border border-[#363636] p-[3px]">
                        <img src={h.img} alt={h.label} className="w-full h-full rounded-full object-cover" loading="lazy" />
                      </span>
                      <span className="text-[12px]">{h.label}</span>
                    </button>
                  ))}
                </div>

                <div className="border-t border-[#262626] mt-6">
                  <div className="flex justify-center gap-12 text-[12px] font-semibold tracking-widest">
                    <span className="flex items-center gap-1.5 py-3 border-t border-white -mt-px"><LayoutGrid size={13} /> POSTS</span>
                    <button onClick={() => setView('REELS')} className="flex items-center gap-1.5 py-3 text-[#a8a8a8] cursor-pointer"><Clapperboard size={13} /> REELS</button>
                    <span className="flex items-center gap-1.5 py-3 text-[#a8a8a8]"><Bookmark size={13} /> {saved.size} SAVED</span>
                  </div>
                  {(creatorPosts.length + ownFeedPosts.length) === 0 ? (
                    <div className="text-center py-14 px-4">
                      <Camera size={44} className="mx-auto text-[#a8a8a8]" strokeWidth={1.2} />
                      <p className="text-[15px] font-semibold mt-3">No posts yet</p>
                      <p className="text-[13px] text-[#a8a8a8] mt-1">Your grid fills only with posts you really make.</p>
                      <button onClick={() => setView('CREATE')} className="text-[#0095f6] text-[13px] font-semibold mt-2 cursor-pointer">Share your first post</button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-0.5 sm:gap-1">
                      {ownFeedPosts.map((p) => gridTile(p.id, p.image, `${p.caption} · ${fmtNum(p.likes)} likes`, p.likes, p.views, p.kind === 'REEL'))}
                      {creatorPosts.map((p) => gridTile(p.id,
                        p.postType === 'REEL' ? IG_IMAGES.premiere : p.postType === 'STORY' ? IG_IMAGES.vacation : IG_IMAGES.set,
                        `${p.caption} · ${fmtNum(p.reach || 0)} reach · +${fmtNum(p.followersGained || 0)} followers`,
                        p.likes || 0, p.reach, p.postType === 'REEL'))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 px-3 sm:px-0 mt-5">
                  {[
                    ['AUTHORITY', `${xp} XP${nextTier ? ` · ${pctToNext}% to Tier ${nextTier.tier}` : ' · MAX'}`],
                    ['WEEKLY REACH CAP', fmtNum(tier.weeklyReachCap)],
                    ['BONUS RPM', tier.rpm ? `$${tier.rpm.toFixed(1)} / 1K reach` : 'locked'],
                    ['BONUSES', followers >= 10000 ? (bonusActive ? 'EARNING' : 'PREMIUM REQUIRED') : `${fmtNum(10000 - followers)} to 10K`],
                    ['GRAM BANK', `$${balance.toLocaleString()}`],
                    ['LIFETIME POSTS', `${state.instagramLifetimePosts || 0}`],
                  ].map(([c, v]) => (
                    <div key={c} className="border border-[#262626] rounded-xl px-3 py-2.5">
                      <span className="text-[10px] text-[#a8a8a8] tracking-wider block">{c}</span>
                      <b className="text-[13px] font-mono">{v}</b>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ---------- BANK ---------- */}
            {view === 'BANK' && (
              <div className="px-3 sm:px-0 pt-4 space-y-3">
                <b className="text-[20px] block">Gram Bank</b>
                <div className="border border-[#262626] rounded-xl p-4">
                  <span className="text-[11px] text-[#a8a8a8] tracking-widest">INSTAGRAM EARNINGS</span>
                  <b className="text-[30px] font-mono text-emerald-400 block">${balance.toLocaleString()}</b>
                  <div className="flex justify-between text-[12px] text-[#a8a8a8] mt-1">
                    <span>+${(state.instagramAccruedLastWeek || 0).toLocaleString()} accrued last week</span>
                    <span>RPM {tier.rpm ? `$${tier.rpm.toFixed(1)}` : '—'} / 1K reach</span>
                  </div>
                </div>
                <div className="border border-[#262626] rounded-xl p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <b className="text-[14px]">Creator bonuses</b>
                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${bonusActive && followers >= 10000 ? 'bg-emerald-400/15 text-emerald-300' : 'bg-[#262626] text-[#a8a8a8]'}`}>
                      {bonusActive && followers >= 10000 ? 'EARNING' : 'PREMIUM + 10K REQUIRED'}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#a8a8a8] leading-relaxed">
                    Honest math: revenue = real reach × RPM. No invented floor, no cap.
                    Month-end payout (or manual transfer $20+) with <b className="text-amber-300">20% creator tax withheld</b>,
                    clears in 1–2 weeks as a bank transaction line.
                    {!bonusActive && ' Premium must be active to earn.'}
                    {followers < 10000 && ` ${fmtNum(10000 - followers)} followers to the 10K gate.`}
                  </p>
                  <p className="text-[12px] text-[#a8a8a8]">Accrued this month (all platforms): <b className="text-white font-mono">${(state.socialMonthlyEarnings?.accrued || 0).toLocaleString()}</b></p>
                </div>
                {brandOffers.map((d) => (
                  <div key={d.id} className="flex items-center gap-3 border border-[#262626] rounded-xl px-3 py-2.5">
                    <img src={d.logo} alt="" className="w-10 h-10 rounded-lg object-cover" />
                    <span className="flex-1 text-[13px] min-w-0"><b>{d.brandName}</b> · ${d.price.toLocaleString()}
                      <span className="text-[#a8a8a8] block text-[12px]">{d.deliverable}</span></span>
                    <button onClick={() => doIgAction('BRAND_DEAL', { dealId: d.id })}
                      className="bg-[#0095f6] text-white text-[13px] font-semibold rounded-lg px-4 py-1.5 cursor-pointer shrink-0">Accept</button>
                  </div>
                ))}
                {pendingPayouts.length > 0 && (
                  <div className="border border-amber-400/30 rounded-xl p-4 space-y-2">
                    <b className="text-[13px] text-amber-300 block">⏳ Payouts clearing</b>
                    {pendingPayouts.map((p) => (
                      <div key={p.id}>
                        <div className="flex justify-between text-[12px] font-mono mb-1">
                          <span>${p.net.toLocaleString()} after 20% tax</span>
                          <span className="text-amber-300">{p.weeksRemaining} wk{p.weeksRemaining > 1 ? 's' : ''} left</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#262626] overflow-hidden">
                          <i className="block h-full bg-amber-400" style={{ width: `${((p.totalWeeks - p.weeksRemaining) / p.totalWeeks) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <SocialBankPanel platform="instagram" accent="emerald" />
              </div>
            )}

            {/* ---------- MANAGERS ---------- */}
            {view === 'MANAGERS' && (
              <div className="px-3 sm:px-0 pt-4">
                <b className="text-[20px] block mb-3">Instagram manager</b>
                <p className="text-[12px] text-[#a8a8a8] mb-3">Your IG manager is a visual-brand specialist — different person, different playbook from your X writer.</p>
                <WritersPanel state={state} platform="instagram" roleLabel="Writer" onRefresh={refresh} />
              </div>
            )}
          </div>

          {(view === 'HOME' || view === 'NOTIFICATIONS') && rightRail}
        </div>
      </main>

      {/* ===== MOBILE BOTTOM NAV ===== */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-20 bg-black border-t border-[#262626] flex justify-around items-center py-2"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
        {([
          { v: 'HOME' as View, Icon: Home },
          { v: 'EXPLORE' as View, Icon: Search },
          { v: 'REELS' as View, Icon: Clapperboard },
          { v: 'CREATE' as View, Icon: SquarePlus },
        ]).map(({ v, Icon }) => (
          <button key={v} aria-label={v} onClick={() => setView(v)} className="cursor-pointer p-1">
            <Icon size={26} strokeWidth={view === v ? 2.6 : 1.8} />
          </button>
        ))}
        <button aria-label="Profile" onClick={() => setView('PROFILE')} className="cursor-pointer p-1">
          <img src={player.avatarUrl} alt="" className={`w-[26px] h-[26px] rounded-full object-cover ${view === 'PROFILE' ? 'ring-2 ring-white' : ''}`} />
        </button>
      </nav>
    </div>
  );
};
