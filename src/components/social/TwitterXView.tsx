/**
 * HOLLYWOOD RISING — X / TWITTER (real-app interface)
 * Left nav · center timeline (For You / Following) · right rail
 * (search, trending, who to follow). Mobile: bottom nav + compose FAB.
 * Every number comes from the save: persisted NPC feed, real trends,
 * real notifications, real follower counts. Quiet week = quiet timeline.
 */
import React, { useMemo, useRef, useState } from 'react';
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
  ArrowLeft, Home, Search, Bell, Mail, Bookmark, User, MoreHorizontal, Feather,
  Heart, Repeat2, MessageCircle, BarChart2, Share, Image as ImageIcon, Smile,
  MapPin, BadgeCheck, Crown, DollarSign, PenTool, Sparkles, Users, Zap,
} from 'lucide-react';
import { PremiumPanel, WritersPanel, CreatorStudioPanel } from './HubPanels';

const TICK_STYLE: Record<string, string> = {
  BLUE: 'text-sky-500',
  GOLD: 'text-amber-400',
  GRAY: 'text-gray-300',
  NONE: 'text-transparent',
};

type SubView = 'HOME' | 'EXPLORE' | 'NOTIFICATIONS' | 'MESSAGES' | 'BOOKMARKS'
  | 'PROFILE' | 'PREMIUM' | 'CREATOR' | 'WRITERS' | 'BANK';

const fmt = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  : n >= 1_000 ? `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  : `${Math.round(n || 0)}`;

export const TwitterXView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { player, saveData, releasedMovies } = useGame();
  void saveData;
  const [state, setState] = useState<SocialsState>(() => SocialsService.getState());
  const [tab, setTab] = useState<'FOR_YOU' | 'FOLLOWING'>('FOR_YOU');
  const [subView, setSubView] = useState<SubView>('HOME');
  const [draft, setDraft] = useState('');
  const [expandedPost, setExpandedPost] = useState<string | null>(null);
  const [fb, setFb] = useState<string | null>(null);
  const [payoutAmt, setPayoutAmt] = useState('');
  const [query, setQuery] = useState('');
  const [bookmarked, setBookmarked] = useState<Set<string>>(new Set());
  const [drafts, setDrafts] = useState<any[]>([]);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  const handle = `@${(player.firstName || 'actor').toLowerCase()}${(player.lastName || '').toLowerCase()}`;
  const playerName = `${player.firstName} ${player.lastName}`;
  const premium = state.premium || { tier: 'none' as const };
  const tick = PremiumService.tickName(state);
  const maxLen = premium.tier !== 'none' ? 500 : 280;

  const playerPosts = state.playerPosts.Twitter || [];
  const npcPosts = useMemo(
    () => SocialsService.generateNpcPostsBatch('Twitter', 30, {
      playerName, releasedMovies, fans: player.fans, fameXp: player.fameXp,
    }),
    // persisted feed: regenerate only when the underlying state object changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state],
  );
  const xr = SocialsService.getXRealistic();
  const unread = xr.notifications.filter((n) => !n.read).length;
  const xFollowers = state.followers.Twitter || 0;

  const refresh = () => setState({ ...SocialsService.getState() });
  const act = (msg: string) => { setFb(msg); setTimeout(() => setFb(null), 4500); refresh(); };

  const publish = () => {
    if (!draft.trim()) return;
    if (SocialsService.playerPostsLeft('twitter') <= 0) {
      act("You've already posted twice on X this week — END WEEK to post again.");
      return;
    }
    const post = {
      id: `tw_${Date.now()}`,
      authorName: playerName,
      authorHandle: handle,
      authorAvatar: player.avatarUrl,
      platform: 'Twitter' as const,
      tab: 'PLAYER_FEED' as const,
      text: draft.trim().slice(0, maxLen),
      likes: 0, comments: 0, retweets: 0, shares: 0, views: 0,
      timestamp: 'Just now',
      isPlayer: true, isNpc: false,
      sentiment: 'Positive' as const,
    };
    state.playerPosts.Twitter = [post, ...playerPosts];
    SocialsService.notePlayerPost('twitter');
    SocialsService.saveState(state);
    setState({ ...state });
    setDraft('');
    setFb('Your post was sent.');
    setTimeout(() => setFb(null), 3500);
  };

  const engage = (id: string, kind: 'like' | 'repost' | 'bookmark') => {
    if (kind === 'bookmark') {
      setBookmarked((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
      });
      return;
    }
    state.playerPosts.Twitter = state.playerPosts.Twitter.map((p) => {
      if (p.id !== id) return p;
      if (kind === 'like') return { ...p, likes: (p.likes || 0) + 1 };
      return { ...p, retweets: (p.retweets || 0) + 1 };
    });
    SocialsService.saveState(state);
    setState({ ...state });
  };

  const followNpc = (npcId: string) => {
    const npc = xr.npcs.find((n) => n.id === npcId);
    if (!npc) return;
    npc.followingPlayer = !npc.followingPlayer;
    state.twitterRealistic = xr;
    SocialsService.saveState(state);
    refresh();
  };

  const allPosts = [...playerPosts, ...npcPosts];
  const q = query.trim().toLowerCase();
  const matches = (p: any) => !q
    || (p.text || '').toLowerCase().includes(q)
    || (p.authorName || '').toLowerCase().includes(q)
    || (p.authorHandle || '').toLowerCase().includes(q);
  const feedPosts = (tab === 'FOR_YOU' ? allPosts : npcPosts).filter(matches);
  const trends = xr.trends.length
    ? xr.trends.map((t) => ({ tag: t.tag, posts: t.posts }))
    : (state.trendingTopics || []).map((tag: string) => ({ tag, posts: 0 }));
  const whoToFollow = [...xr.npcs]
    .filter((n) => !n.followingPlayer)
    .sort((a, b) => b.followers - a.followers)
    .slice(0, 3);

  const Avatar: React.FC<{ src?: string; name?: string; size?: string }> = ({ src, name, size = 'w-10 h-10' }) =>
    src
      ? <img src={src} alt="" className={`${size} rounded-full object-cover shrink-0 bg-[#16181c]`} />
      : (
        <div className={`${size} rounded-full shrink-0 bg-[#1d9bf0]/25 text-[#1d9bf0] flex items-center justify-center font-black`}>
          {(name || '?').trim().charAt(0).toUpperCase()}
        </div>
      );

  const Verified: React.FC<{ badge?: string }> = ({ badge }) =>
    badge && badge !== 'NONE'
      ? <BadgeCheck className={`w-[18px] h-[18px] shrink-0 ${TICK_STYLE[badge] || TICK_STYLE.BLUE}`} fill="currentColor" stroke="#000" />
      : null;

  const PostCard: React.FC<{ post: any }> = ({ post }) => {
    const isPlayer = !!post.isPlayer;
    const persisted = xr.comments[post.id] || [];
    return (
      <article className="px-4 py-3 border-b border-[#2f3336] hover:bg-white/[0.03] transition-colors">
        <div className="flex gap-3">
          <Avatar src={post.authorAvatar} name={post.authorName} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 min-w-0">
              <span className="font-bold text-[15px] text-[#e7e9ea] truncate">{post.authorName}</span>
              <Verified badge={isPlayer ? tick : post.badge} />
              {post.generatedByWriter && (
                <span className="text-[10px] px-1.5 py-px rounded-full bg-purple-500/20 text-purple-300 font-bold shrink-0">writer</span>
              )}
              <span className="text-[#71767b] text-[15px] truncate">
                {post.authorHandle} · {post.timestamp}
              </span>
              <button className="ml-auto text-[#71767b] hover:text-[#1d9bf0] shrink-0 cursor-pointer" aria-label="More">
                <MoreHorizontal className="w-[18px] h-[18px]" />
              </button>
            </div>
            {(post as any).authorFollowers > 0 && (
              <p className="text-xs text-[#71767b]">{fmt((post as any).authorFollowers)} followers</p>
            )}
            <p className="text-[15px] leading-snug text-[#e7e9ea] whitespace-pre-line mt-0.5">{post.text}</p>
            {post.communityNote && (
              <div className="mt-2 p-3 rounded-2xl border border-[#2f3336] bg-[#16181c] text-[13px] text-[#e7e9ea]">
                <span className="font-bold">Readers added context</span>
                <p className="text-[#c9d1d9] mt-1">{post.communityNote}</p>
              </div>
            )}
            <div className="flex items-center justify-between mt-3 max-w-[425px] text-[#71767b] text-[13px]">
              <button
                onClick={() => setExpandedPost(expandedPost === post.id ? null : post.id)}
                className="flex items-center gap-1 hover:text-[#1d9bf0] cursor-pointer"
                aria-label="Reply"
              >
                <MessageCircle className="w-[18px] h-[18px]" /> {fmt(post.comments || 0)}
              </button>
              <button onClick={() => engage(post.id, 'repost')} className="flex items-center gap-1 hover:text-[#00ba7c] cursor-pointer" aria-label="Repost">
                <Repeat2 className="w-[18px] h-[18px]" /> {fmt(post.retweets || 0)}
              </button>
              <button onClick={() => engage(post.id, 'like')} className="flex items-center gap-1 hover:text-[#f91880] cursor-pointer" aria-label="Like">
                <Heart className="w-[18px] h-[18px]" /> {fmt(post.likes || 0)}
              </button>
              <span className="flex items-center gap-1" title="Views">
                <BarChart2 className="w-[18px] h-[18px]" /> {fmt(post.views || 0)}
              </span>
              <span className="flex items-center gap-3">
                <button
                  onClick={() => engage(post.id, 'bookmark')}
                  className={`cursor-pointer hover:text-[#1d9bf0] ${bookmarked.has(post.id) ? 'text-[#1d9bf0]' : ''}`}
                  aria-label="Bookmark"
                >
                  <Bookmark className="w-[18px] h-[18px]" fill={bookmarked.has(post.id) ? 'currentColor' : 'none'} />
                </button>
                <button className="cursor-pointer hover:text-[#1d9bf0]" aria-label="Share">
                  <Share className="w-[18px] h-[18px]" />
                </button>
              </span>
            </div>
            {expandedPost === post.id && (
              <div className="mt-3 space-y-3">
                {(persisted.length
                  ? persisted.slice(0, 8).map((c) => ({ authorName: c.authorName, authorHandle: c.authorHandle, badge: c.badge, text: c.text, likes: c.likes }))
                  : SocialsService.generateNpcCommentsForPost(
                      post.id, post.text,
                      Math.min(8, Math.max(0, Math.floor((post.comments || 0) / 5))),
                      player,
                    ).map((c: any) => ({ authorName: c.authorName, authorHandle: c.authorHandle, badge: c.badge, text: c.text, likes: c.likes || 0 }))
                ).map((c, ci) => (
                  <div key={ci} className="flex gap-2.5">
                    <Avatar name={c.authorName} size="w-8 h-8" />
                    <div className="min-w-0">
                      <p className="text-[13px] flex items-center gap-1 flex-wrap">
                        <strong className="text-[#e7e9ea]">{c.authorName}</strong>
                        <Verified badge={c.badge} />
                        <span className="text-[#71767b]">{c.authorHandle || ''}</span>
                      </p>
                      <p className="text-[14px] text-[#e7e9ea] leading-snug">{c.text}</p>
                      <p className="text-xs text-[#71767b] flex items-center gap-1 mt-0.5">
                        <Heart className="w-3.5 h-3.5" /> {fmt(c.likes || 0)}
                      </p>
                    </div>
                  </div>
                ))}
                {!persisted.length && !(post.comments > 0) && (
                  <p className="text-[13px] text-[#71767b]">No replies yet. Nobody has seen this — yet.</p>
                )}
              </div>
            )}
          </div>
        </div>
      </article>
    );
  };

  const navItems: Array<[SubView, string, any, number?]> = [
    ['HOME', 'Home', Home],
    ['EXPLORE', 'Explore', Search],
    ['NOTIFICATIONS', 'Notifications', Bell, unread],
    ['MESSAGES', 'Messages', Mail],
    ['BOOKMARKS', 'Bookmarks', Bookmark],
    ['PROFILE', 'Profile', User],
    ['PREMIUM', 'Premium', Crown],
    ['CREATOR', 'Creator Studio', BarChart2],
    ['WRITERS', 'Writers', PenTool],
    ['BANK', 'Creator Bank', DollarSign],
  ];

  const goCompose = () => {
    setSubView('HOME');
    setTimeout(() => composerRef.current?.focus(), 50);
  };

  const LeftNav = (
    <header className="hidden md:flex flex-col sticky top-0 h-screen max-h-[100dvh] py-2 pr-2 xl:pr-6 overflow-y-auto">
      <button onClick={onBack} className="flex items-center gap-2 px-3 py-2 text-sm text-[#71767b] hover:text-white cursor-pointer self-start" title="Back to socials">
        <ArrowLeft className="w-5 h-5" /> <span className="hidden xl:inline">Back</span>
      </button>
      <div className="px-3 py-1 text-[28px] font-black leading-none select-none" aria-label="X">𝕏</div>
      <nav className="mt-1 space-y-0.5">
        {navItems.map(([id, label, Icon, badge]) => (
          <button
            key={id}
            onClick={() => setSubView(id)}
            className={`relative flex items-center gap-5 px-3 py-2.5 rounded-full hover:bg-white/10 cursor-pointer w-fit xl:w-full text-left ${subView === id ? 'font-black' : ''}`}
          >
            <span className="relative">
              <Icon className="w-[26px] h-[26px]" strokeWidth={subView === id ? 2.6 : 2} />
              {!!badge && (
                <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#1d9bf0] text-white text-[11px] font-bold flex items-center justify-center">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </span>
            <span className="hidden xl:inline text-xl">{label}</span>
          </button>
        ))}
      </nav>
      <button
        onClick={goCompose}
        className="mt-4 bg-[#1d9bf0] hover:bg-[#1a8cd8] text-white font-bold rounded-full py-3 px-6 xl:w-[90%] w-12 h-12 xl:h-auto flex items-center justify-center cursor-pointer shadow-lg shadow-black/40"
      >
        <span className="hidden xl:inline text-[17px]">Post</span>
        <Feather className="w-6 h-6 xl:hidden" />
      </button>
      <button
        onClick={() => setSubView('PROFILE')}
        className="mt-auto flex items-center gap-3 p-3 rounded-full hover:bg-white/10 cursor-pointer w-fit xl:w-full text-left"
      >
        <Avatar src={player.avatarUrl} name={playerName} />
        <span className="hidden xl:block min-w-0 flex-1">
          <span className="flex items-center gap-1 font-bold text-[15px] truncate">{playerName} <Verified badge={tick} /></span>
          <span className="block text-[#71767b] text-sm truncate">{handle}</span>
        </span>
        <MoreHorizontal className="hidden xl:block w-5 h-5 text-[#e7e9ea]" />
      </button>
    </header>
  );

  const RightRail = (
    <aside className="hidden lg:block sticky top-0 h-screen max-h-[100dvh] overflow-y-auto py-2 pl-6 pr-1 space-y-4 w-[350px]">
      <label className="flex items-center gap-3 bg-[#16181c] focus-within:bg-black focus-within:ring-1 ring-[#1d9bf0] rounded-full px-4 py-2.5">
        <Search className="w-[18px] h-[18px] text-[#71767b] shrink-0" />
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); setSubView('HOME'); }}
          placeholder="Search"
          className="bg-transparent outline-none text-[15px] placeholder-[#71767b] w-full min-w-0"
        />
      </label>

      <section className="bg-[#16181c] rounded-2xl pt-3 pb-1 overflow-hidden">
        <h2 className="px-4 text-xl font-black">What’s happening</h2>
        {trends.slice(0, 5).map((t, i) => (
          <button
            key={`${t.tag}-${i}`}
            onClick={() => { setQuery(t.tag.replace(/^#/, '')); setSubView('HOME'); }}
            className="w-full text-left px-4 py-2.5 hover:bg-white/[0.03] cursor-pointer"
          >
            <p className="text-[13px] text-[#71767b]">Trending in Hollywood</p>
            <p className="font-bold text-[15px]">{t.tag}</p>
            {t.posts > 0 && <p className="text-[13px] text-[#71767b]">{fmt(t.posts)} posts</p>}
          </button>
        ))}
        {!trends.length && (
          <p className="px-4 py-3 text-sm text-[#71767b]">
            Trends build from the living timeline — studios, trades and actors posting now.
          </p>
        )}
      </section>

      <section className="bg-[#16181c] rounded-2xl pt-3 pb-1 overflow-hidden">
        <h2 className="px-4 text-xl font-black">Who to follow</h2>
        {whoToFollow.map((n) => (
          <div key={n.id} className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.03]">
            <Avatar src={n.avatar} name={n.name} />
            <div className="min-w-0 flex-1">
              <p className="font-bold text-[15px] flex items-center gap-1 truncate">{n.name} <Verified badge={n.badge} /></p>
              <p className="text-sm text-[#71767b] truncate">{n.handle} · {fmt(n.followers)} followers</p>
            </div>
            <button
              onClick={() => followNpc(n.id)}
              className="bg-[#eff3f4] text-black text-sm font-bold px-4 py-1.5 rounded-full hover:bg-[#d7dbdc] cursor-pointer shrink-0"
            >
              Follow
            </button>
          </div>
        ))}
        {!whoToFollow.length && <p className="px-4 py-3 text-sm text-[#71767b]">You already follow the whole scene.</p>}
      </section>

      <section className="bg-[#16181c] rounded-2xl p-4 space-y-2.5">
        <h2 className="text-xl font-black flex items-center gap-2"><Zap className="w-5 h-5 text-[#1d9bf0]" /> Creator tools</h2>
        <p className="text-sm text-[#71767b]">
          {fmt(xFollowers)} X followers · separate from homepage fans ({fmt(player.fans || 0)})
        </p>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => act(SocialsService.xFollowBackStan())} className="px-3 py-1.5 rounded-full border border-[#536471] text-sm font-bold hover:bg-[#1d9bf0]/10 cursor-pointer">Follow back stan</button>
          <button onClick={() => act(SocialsService.xHostSpaces(player))} className="px-3 py-1.5 rounded-full border border-[#536471] text-sm font-bold hover:bg-[#1d9bf0]/10 cursor-pointer">Host Spaces</button>
          <button
            onClick={() => act(SocialsService.xSetReplyLimit(xr.replyLimit === 'OPEN' ? 'FOLLOWERS' : 'OPEN'))}
            className="px-3 py-1.5 rounded-full border border-[#536471] text-sm font-bold hover:bg-[#1d9bf0]/10 cursor-pointer"
          >
            Replies: {xr.replyLimit}
          </button>
          <button
            onClick={() => {
              const r = SocialsService.xWriterDrafts(player, releasedMovies?.[0]?.movieTitle, releasedMovies?.[0]?.worldwideGross);
              setDrafts(r.drafts);
              setSubView('HOME');
              if (!r.writer) act('Hire an X writer first (Writers).');
            }}
            className="px-3 py-1.5 rounded-full bg-purple-500/25 text-purple-200 text-sm font-bold hover:bg-purple-500/40 cursor-pointer"
          >
            Writer drafts
          </button>
        </div>
      </section>
      <p className="text-[13px] text-[#71767b] px-2 pb-6">Hollywood Rising · X simulation — event-driven, no fake engagement.</p>
    </aside>
  );

  const Composer = (
    <div className="px-4 pt-3 pb-2 border-b border-[#2f3336] hidden sm:block">
      <div className="flex gap-3">
        <Avatar src={player.avatarUrl} name={playerName} />
        <div className="flex-1 min-w-0">
          <textarea
            ref={composerRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            placeholder="What is happening?!"
            className="w-full bg-transparent text-xl outline-none placeholder-[#71767b] resize-none pt-1.5"
          />
          {drafts.length > 0 && (
            <div className="space-y-2 pb-2">
              <p className="text-xs font-black tracking-wider text-purple-300">YOUR WRITER’S DRAFTS — SAFE / FUNNY / SPICY</p>
              {drafts.map((d) => (
                <button
                  key={d.id}
                  onClick={() => { act(SocialsService.xPublishWriterDraft(player, d.id)); setDrafts([]); }}
                  className="w-full text-left p-3 rounded-2xl border border-purple-400/40 hover:bg-purple-500/10 cursor-pointer"
                >
                  <span className="text-[11px] font-bold text-purple-300">
                    {d.tone} · {d.format} · quality {d.quality} · risk {d.risk}
                    {d.trendJack ? ` · trend-jacking ${d.trendJack}` : ''}{d.clapback ? ' · clapback' : ''}
                  </span>
                  <p className="text-[15px] whitespace-pre-line mt-1">{d.text}</p>
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between border-t border-[#2f3336] pt-2.5">
            <div className="flex items-center gap-1 text-[#1d9bf0]">
              {[ImageIcon, Smile, MapPin, Sparkles].map((Icon, i) => (
                <button key={i} className="p-2 rounded-full hover:bg-[#1d9bf0]/10 cursor-pointer" aria-label="Add media">
                  <Icon className="w-[18px] h-[18px]" />
                </button>
              ))}
              <button
                onClick={() => {
                  const r = SocialsService.xWriterDrafts(player, releasedMovies?.[0]?.movieTitle, releasedMovies?.[0]?.worldwideGross);
                  setDrafts(r.drafts);
                  if (!r.writer) act('Hire an X writer first (Writers).');
                }}
                className="ml-1 px-2.5 py-1 rounded-full bg-purple-500/25 text-purple-200 text-xs font-bold cursor-pointer"
              >
                Writer drafts
              </button>
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-sm ${draft.length > maxLen ? 'text-[#f4212e] font-bold' : 'text-[#71767b]'}`}>
                {maxLen - draft.length}
              </span>
              <button
                onClick={publish}
                disabled={!draft.trim() || draft.length > maxLen}
                className="bg-[#1d9bf0] hover:bg-[#1a8cd8] disabled:opacity-50 text-white font-bold px-5 py-1.5 rounded-full cursor-pointer"
              >
                Post
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const MobileComposer = (
    <div className="sm:hidden px-4 py-3 border-b border-[#2f3336]">
      <div className="flex gap-3">
        <Avatar src={player.avatarUrl} name={playerName} />
        <div className="flex-1 min-w-0">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            placeholder="What is happening?!"
            className="w-full bg-transparent text-[17px] outline-none placeholder-[#71767b] resize-none"
          />
          <div className="flex items-center justify-between">
            <span className={`text-sm ${draft.length > maxLen ? 'text-[#f4212e] font-bold' : 'text-[#71767b]'}`}>{maxLen - draft.length}</span>
            <button
              onClick={publish}
              disabled={!draft.trim() || draft.length > maxLen}
              className="bg-[#1d9bf0] disabled:opacity-50 text-white font-bold px-5 py-1.5 rounded-full cursor-pointer"
            >
              Post
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const BankView = () => {
    const twXp = state.twitterAuthorityXp || 0;
    const twTier = twAuthorityTier(twXp);
    const nextTw = TW_AUTHORITY_TIERS.find((t) => t.minXp > twXp);
    const balance = state.twitterBalance || 0;
    const pending = state.twitterPendingPayouts || [];
    void payoutAmt; void setPayoutAmt;
    return (
      <div className="p-4 space-y-4">
        <SocialBankPanel platform="twitter" accent="sky" />
        <section className="rounded-2xl border border-[#2f3336] p-4 space-y-1.5">
          <p className="text-xs font-black tracking-[2px] text-[#00ba7c]">X CREATOR BANK — ADS REVENUE</p>
          <b className="text-3xl font-mono text-[#00ba7c] block">${balance.toLocaleString()}</b>
          <div className="flex justify-between text-xs text-[#71767b] font-mono">
            <span>+${(state.twitterAccruedLastWeek || 0).toLocaleString()} last week</span>
            <span>RPM {twTier.rpm ? `$${twTier.rpm.toFixed(1)}` : '—'} / 1K impressions</span>
          </div>
          <p className="text-xs text-[#71767b] leading-relaxed pt-1">
            Honest math: real impressions × RPM, Premium + {TW_PAYOUT_FOLLOWER_GATE.toLocaleString()} followers required
            (you have {xFollowers.toLocaleString()}). No invented floor, no cap. Month-end payout with
            <b className="text-amber-300"> 20% creator tax withheld</b>, clears in 1–2 weeks as a bank transaction line.
          </p>
          <p className={`text-xs font-bold ${PremiumService.getActive(state) ? 'text-[#00ba7c]' : 'text-[#71767b]'}`}>
            {PremiumService.getActive(state) ? 'Premium active — posts are earning.' : 'Premium required — posts earn $0 until you subscribe.'}
          </p>
        </section>
        <section className="rounded-2xl border border-[#2f3336] p-4 space-y-2">
          <div className="flex justify-between items-center">
            <b className="text-sm text-[#1d9bf0]">TIER {twTier.tier} — {twTier.name.toUpperCase()}</b>
            <span className="text-xs text-[#71767b] font-mono">cap {fmt(twTier.weeklyImpressionCap)} impressions/wk</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <i className="block h-full bg-[#1d9bf0]" style={{ width: nextTw ? `${Math.round(((twXp - twTier.minXp) / (nextTw.minXp - twTier.minXp)) * 100)}%` : '100%' }} />
          </div>
          <p className="text-xs text-[#71767b]">This bank is separate from YouTube &amp; Instagram. X followers ≠ homepage fans.</p>
        </section>
        {pending.length > 0 && (
          <section className="rounded-2xl border border-amber-400/30 p-4 space-y-2">
            <b className="text-xs font-black text-amber-300 tracking-wider">PAYOUTS CLEARING</b>
            {pending.map((p) => (
              <div key={p.id}>
                <div className="flex justify-between text-xs font-mono mb-1">
                  <span>${p.net.toLocaleString()} after 20% tax</span>
                  <span className="text-amber-300">{p.weeksRemaining} wk{p.weeksRemaining > 1 ? 's' : ''} left</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <i className="block h-full bg-amber-400" style={{ width: `${((p.totalWeeks - p.weeksRemaining) / p.totalWeeks) * 100}%` }} />
                </div>
              </div>
            ))}
          </section>
        )}
      </div>
    );
  };

  const CenterHeader = (
    <div className="sticky top-0 z-20 bg-black/65 backdrop-blur-md border-b border-[#2f3336]">
      <div className="flex items-center gap-4 px-4 h-[53px]">
        <button onClick={onBack} className="md:hidden p-2 -ml-2 rounded-full hover:bg-white/10 cursor-pointer" aria-label="Back">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <Avatar src={player.avatarUrl} name={playerName} size="w-8 h-8 md:hidden" />
        <span className="md:hidden text-2xl font-black leading-none">𝕏</span>
        <h1 className="hidden md:block text-xl font-black capitalize">
          {subView === 'HOME' ? 'Home' : navItems.find(([id]) => id === subView)?.[1] || 'Home'}
        </h1>
        {subView === 'HOME' && (
          <span className="ml-auto text-sm text-[#71767b] hidden sm:block">{fmt(xFollowers)} followers</span>
        )}
      </div>
      {/* All X sections visible on phone too — bank/writers never hidden */}
      <div className="flex gap-1.5 px-3 py-2 overflow-x-auto border-b border-[#2f3336] lg:hidden">
        {navItems.map(([id, label, Icon, badge]) => (
          <button key={id} onClick={() => setSubView(id)}
            className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-bold whitespace-nowrap cursor-pointer ${subView === id ? 'bg-[#1d9bf0] text-white' : 'bg-[#16181c] text-[#e7e9ea] border border-[#2f3336]'}`}>
            <Icon className="w-4 h-4" />{label}{!!badge && <span className="bg-white text-[#1d9bf0] rounded-full px-1 text-[10px]">{badge}</span>}
          </button>
        ))}
      </div>
      {subView === 'HOME' && (
        <div className="grid grid-cols-2">
          {([['FOR_YOU', 'For you'], ['FOLLOWING', 'Following']] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className="relative py-4 hover:bg-white/[0.03] cursor-pointer text-[15px]"
            >
              <span className={tab === id ? 'font-black text-[#e7e9ea]' : 'font-medium text-[#71767b]'}>{label}</span>
              {tab === id && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-1 rounded-full bg-[#1d9bf0]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="bg-black text-[#e7e9ea] min-h-[calc(100dvh-118px)] -mx-3 sm:-mx-4 lg:-mx-6 px-3 sm:px-4 lg:px-6">
      <div className="mx-auto max-w-[1265px] grid md:grid-cols-[72px_minmax(0,600px)] lg:grid-cols-[275px_minmax(0,600px)_350px] xl:grid-cols-[275px_minmax(0,600px)_390px] justify-center">
        {LeftNav}

        <main className="min-w-0 border-x border-[#2f3336] pb-20 md:pb-0 min-h-[calc(100dvh-118px)]">
          {CenterHeader}
          {fb && (
            <div className="mx-4 mt-3 px-4 py-3 rounded-2xl bg-[#1d9bf0] text-white text-sm font-medium shadow-lg">{fb}</div>
          )}

          {subView === 'HOME' && (
            <>
              {Composer}
              {MobileComposer}
              {xr.fanWar && (
                <div className="px-4 py-3 border-b border-[#2f3336] bg-[#f91880]/10">
                  <p className="text-sm font-bold text-[#f91880]">
                    Fan war vs {xr.fanWar.rivalName} ({fmt(xr.fanWar.rivalFollowers)} followers) —{' '}
                    {xr.fanWar.winner === 'PLAYER' ? 'your stans won' : xr.fanWar.winner === 'RIVAL' ? 'ratio’d' : 'draw'}
                  </p>
                  <p className="text-xs text-[#71767b]">Fan wars unlock at 500K X followers and scale with both sides.</p>
                </div>
              )}
              <div className="flex gap-2 px-4 py-2.5 border-b border-[#2f3336] overflow-x-auto lg:hidden">
                <button onClick={() => act(SocialsService.xFollowBackStan())} className="px-3 py-1.5 rounded-full border border-[#536471] text-xs font-bold whitespace-nowrap cursor-pointer">Follow back stan</button>
                <button onClick={() => act(SocialsService.xHostSpaces(player))} className="px-3 py-1.5 rounded-full border border-[#536471] text-xs font-bold whitespace-nowrap cursor-pointer">Host Spaces</button>
                <button onClick={() => act(SocialsService.xSetReplyLimit(xr.replyLimit === 'OPEN' ? 'FOLLOWERS' : 'OPEN'))} className="px-3 py-1.5 rounded-full border border-[#536471] text-xs font-bold whitespace-nowrap cursor-pointer">Replies: {xr.replyLimit}</button>
                <button
                  onClick={() => {
                    const r = SocialsService.xWriterDrafts(player, releasedMovies?.[0]?.movieTitle, releasedMovies?.[0]?.worldwideGross);
                    setDrafts(r.drafts);
                    if (!r.writer) act('Hire an X writer first (Writers).');
                  }}
                  className="px-3 py-1.5 rounded-full bg-purple-500/25 text-purple-200 text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  Writer drafts
                </button>
              </div>
              {feedPosts.length === 0 && (
                <div className="px-8 py-10 max-w-[400px] mx-auto">
                  <h2 className="text-[31px] leading-tight font-black">
                    {q ? `No results for “${query}”` : tab === 'FOR_YOU' ? 'Welcome to your timeline' : 'Following'}
                  </h2>
                  <p className="text-[#71767b] mt-2 text-[15px]">
                    {q
                      ? 'Try searching for something else. Only real posts from your save exist here.'
                      : 'Follow some studios and actors from Who to follow, or check For you — the industry is posting.'}
                  </p>
                </div>
              )}
              {feedPosts.slice(0, 40).map((p) => <PostCard key={p.id} post={p} />)}
            </>
          )}

          {subView === 'EXPLORE' && (
            <div>
              <div className="p-3 border-b border-[#2f3336] lg:hidden">
                <label className="flex items-center gap-3 bg-[#16181c] rounded-full px-4 py-2.5">
                  <Search className="w-[18px] h-[18px] text-[#71767b]" />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" className="bg-transparent outline-none w-full min-w-0 placeholder-[#71767b]" />
                </label>
              </div>
              <h2 className="px-4 pt-3 text-xl font-black">Trends for you</h2>
              {trends.slice(0, 8).map((t, i) => (
                <button key={`${t.tag}-${i}`} onClick={() => { setQuery(t.tag.replace(/^#/, '')); setSubView('HOME'); }} className="w-full text-left px-4 py-3 hover:bg-white/[0.03] cursor-pointer">
                  <p className="text-[13px] text-[#71767b]">Trending in Hollywood</p>
                  <p className="font-bold">{t.tag}</p>
                  {t.posts > 0 && <p className="text-[13px] text-[#71767b]">{fmt(t.posts)} posts</p>}
                </button>
              ))}
              {!trends.length && <p className="px-4 py-3 text-sm text-[#71767b]">Trends build from the living timeline below.</p>}
              <h2 className="px-4 pt-5 text-xl font-black border-t border-[#2f3336] mt-2">Most-followed actors</h2>
              {SocialsService.xLeaderboard(player).map((r: any) => (
                <div key={r.rank} className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.03]">
                  <span className="text-[#71767b] font-bold w-6">#{r.rank}</span>
                  <Avatar name={r.name} />
                  <div className="min-w-0 flex-1">
                    <p className={`font-bold truncate ${r.isPlayer ? 'text-[#1d9bf0]' : ''}`}>{r.name}{r.isPlayer ? ' (you)' : ''}</p>
                    <p className="text-sm text-[#71767b]">{fmt(r.followers)} X followers</p>
                  </div>
                </div>
              ))}
              <p className="px-4 py-4 text-sm text-[#71767b]">X followers ≠ homepage fans ({fmt(player.fans || 0)}). Separate numbers, separate growth.</p>
            </div>
          )}

          {subView === 'NOTIFICATIONS' && (
            <div>
              {xr.notifications.length === 0 && (
                <div className="px-8 py-10 max-w-[400px] mx-auto">
                  <h2 className="text-[31px] leading-tight font-black">Nothing to see here — yet</h2>
                  <p className="text-[#71767b] mt-2">Big accounts noticing you, ratios, fan wars and milestones land here when they really happen.</p>
                </div>
              )}
              {xr.notifications.slice(0, 40).map((n) => (
                <div key={n.id} className={`flex gap-3 px-4 py-3 border-b border-[#2f3336] hover:bg-white/[0.03] ${n.read ? '' : 'bg-[#1d9bf0]/[0.06]'}`}>
                  <Bell className="w-6 h-6 text-[#1d9bf0] shrink-0" fill="currentColor" />
                  <div className="min-w-0">
                    <p className="text-[15px] leading-snug">{n.text}</p>
                    <p className="text-[13px] text-[#71767b]">Week {n.week}, {n.year} · {n.kind.replace(/_/g, ' ').toLowerCase()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {subView === 'MESSAGES' && (
            <div className="px-8 py-10 max-w-[420px] mx-auto">
              <h2 className="text-[31px] leading-tight font-black">Welcome to your inbox!</h2>
              <p className="text-[#71767b] mt-2">
                No DMs in this save yet. When a co-star, stan or rival messages you — or a DM leaks — it shows up here and in Notifications.
              </p>
              <button onClick={() => setSubView('NOTIFICATIONS')} className="mt-5 bg-[#1d9bf0] hover:bg-[#1a8cd8] text-white font-bold px-6 py-3 rounded-full cursor-pointer">
                Check notifications
              </button>
            </div>
          )}

          {subView === 'BOOKMARKS' && (
            <div>
              {allPosts.filter((p) => bookmarked.has(p.id)).length === 0 && (
                <div className="px-8 py-10 max-w-[420px] mx-auto">
                  <h2 className="text-[31px] leading-tight font-black">Save posts for later</h2>
                  <p className="text-[#71767b] mt-2">Bookmark posts to easily find them again. Nothing bookmarked yet this session.</p>
                </div>
              )}
              {allPosts.filter((p) => bookmarked.has(p.id)).map((p) => <PostCard key={p.id} post={p} />)}
            </div>
          )}

          {subView === 'PROFILE' && (
            <div>
              <div className="h-[140px] sm:h-[200px] bg-gradient-to-r from-[#16181c] via-[#1d9bf0]/40 to-[#16181c]" />
              <div className="px-4 pb-4 border-b border-[#2f3336]">
                <div className="flex items-end justify-between -mt-10 sm:-mt-16">
                  <img src={player.avatarUrl} alt="" className="w-20 h-20 sm:w-[134px] sm:h-[134px] rounded-full object-cover border-4 border-black bg-[#16181c]" />
                  <button onClick={goCompose} className="border border-[#536471] font-bold px-4 py-1.5 rounded-full hover:bg-white/10 cursor-pointer">Post</button>
                </div>
                <h2 className="mt-2 text-xl font-black flex items-center gap-1">{playerName} <Verified badge={tick} /></h2>
                <p className="text-[#71767b]">{handle}</p>
                <p className="mt-3 text-[15px]">Actor · {player.city}, {player.country}</p>
                <p className="text-[#71767b] text-sm mt-1 flex items-center gap-4 flex-wrap">
                  <span className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {player.city}</span>
                  <span>Joined Week {player.dateWeek}, {player.dateYear}</span>
                </p>
                <p className="mt-3 text-sm flex gap-5">
                  <span><b>{fmt(state.following.Twitter || 0)}</b> <span className="text-[#71767b]">Following</span></span>
                  <span><b>{fmt(xFollowers)}</b> <span className="text-[#71767b]">Followers</span></span>
                  <span><b>{playerPosts.length}</b> <span className="text-[#71767b]">Posts</span></span>
                </p>
              </div>
              <div className="grid grid-cols-4 border-b border-[#2f3336] text-[15px]">
                {['Posts', 'Replies', 'Media', 'Likes'].map((t, i) => (
                  <span key={t} className={`relative text-center py-4 ${i === 0 ? 'font-black' : 'text-[#71767b]'}`}>
                    {t}
                    {i === 0 && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-1 rounded-full bg-[#1d9bf0]" />}
                  </span>
                ))}
              </div>
              {playerPosts.length === 0 && <p className="px-8 py-10 text-[#71767b]">You haven’t posted yet. Your first post starts small — that’s real.</p>}
              {playerPosts.slice(0, 30).map((p) => <PostCard key={p.id} post={p} />)}
            </div>
          )}

          {subView === 'PREMIUM' && <div className="p-4"><PremiumPanel state={state} onRefresh={refresh} /></div>}
          {subView === 'CREATOR' && <div className="p-4"><CreatorStudioPanel state={state} /></div>}
          {subView === 'WRITERS' && <div className="p-4"><WritersPanel state={state} platform="twitter" onRefresh={refresh} /></div>}
          {subView === 'BANK' && <BankView />}
        </main>

        {RightRail}
      </div>

      {/* Mobile bottom nav + compose FAB (real X mobile chrome) */}
      <button
        onClick={goCompose}
        className="md:hidden fixed bottom-20 right-4 z-30 w-14 h-14 rounded-full bg-[#1d9bf0] hover:bg-[#1a8cd8] text-white flex items-center justify-center shadow-xl shadow-black/50 cursor-pointer"
        aria-label="Compose post"
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
      >
        <Feather className="w-6 h-6" />
      </button>
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-black/90 backdrop-blur-md border-t border-[#2f3336] grid grid-cols-5"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {([
          ['HOME', Home], ['EXPLORE', Search], ['NOTIFICATIONS', Bell], ['MESSAGES', Mail], ['PROFILE', User],
        ] as Array<[SubView, any]>).map(([id, Icon]) => (
          <button key={id} onClick={() => setSubView(id)} className="relative py-3 flex items-center justify-center cursor-pointer" aria-label={id.toLowerCase()}>
            <Icon className="w-[26px] h-[26px]" strokeWidth={subView === id ? 2.6 : 2} />
            {id === 'NOTIFICATIONS' && unread > 0 && (
              <span className="absolute top-1.5 right-[calc(50%-18px)] min-w-[18px] h-[18px] px-1 rounded-full bg-[#1d9bf0] text-white text-[11px] font-bold flex items-center justify-center">
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* Secondary mobile destinations */}
      <div className="md:hidden fixed bottom-16 inset-x-0 z-20 flex justify-center gap-2 px-4 pointer-events-none">
        {([['BOOKMARKS', Bookmark], ['PREMIUM', Crown], ['WRITERS', PenTool], ['BANK', DollarSign], ['CREATOR', Users]] as Array<[SubView, any]>).map(([id, Icon]) => (
          <button
            key={id}
            onClick={() => setSubView(id)}
            className={`pointer-events-auto flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer backdrop-blur-md ${subView === id ? 'bg-[#1d9bf0] border-[#1d9bf0] text-white' : 'bg-black/70 border-[#2f3336] text-[#71767b]'}`}
            style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
          >
            <Icon className="w-3.5 h-3.5" /> {id === 'CREATOR' ? 'Studio' : id.charAt(0) + id.slice(1).toLowerCase()}
          </button>
        ))}
      </div>
    </div>
  );
};
