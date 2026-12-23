/**
 * FACEBOOK — real FB interface (dark mode), wired to facebookRealisticService.
 * Top bar / left shortcuts / center feed / right rail / mobile bottom nav.
 * Event-only persisted feed; reactions breakdown from engine; no fake data:
 * right rail shows real suggested pages/groups/events, not invented ads/birthdays.
 * FB followers separate from homepage/X/IG/YT. Writer=storyteller, manager=moderator.
 */
import React, { useMemo, useRef, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { SocialsService, SocialsState, PremiumService } from '../../services/socialsService';
import { RepresentationService } from '../../services/representationService';
import {
  createFbRealisticState, toggleFbGroup, postToFbGroup, postFbWatch, createFbEvent,
  hostFbLive, respondFbHoax, fbAdsEligibility, watchMinutes60d, fmtNum, FbFeedPost,
} from '../../services/facebookRealisticService';
import {
  ArrowLeft, Search, Home, MonitorPlay, Users, Store, Clock, CalendarDays, Crown,
  Bell, MessageCircle, ThumbsUp, Share2, Globe, MoreHorizontal, X, Plus,
  Image as ImageIcon, Video, Smile, BadgeCheck, ChevronDown,
} from 'lucide-react';
import { PremiumPanel, WriterSheet } from './HubPanels';
import { SocialBankPanel } from './SocialBankPanel';

type Tab = 'HOME' | 'WATCH' | 'GROUPS' | 'MARKET' | 'MEMORIES' | 'PREMIUM' | 'BANK';
const REACTIONS = [
  { key: 'like', emoji: '👍', label: 'Like', color: 'text-[#2d88ff]' },
  { key: 'love', emoji: '❤️', label: 'Love', color: 'text-[#f33e58]' },
  { key: 'haha', emoji: '😂', label: 'Haha', color: 'text-[#f7b928]' },
  { key: 'wow', emoji: '😮', label: 'Wow', color: 'text-[#f7b928]' },
  { key: 'sad', emoji: '😢', label: 'Sad', color: 'text-[#f7b928]' },
  { key: 'angry', emoji: '😡', label: 'Angry', color: 'text-[#e9710f]' },
] as const;
const card = 'bg-[#242526] rounded-lg shadow-[0_1px_2px_rgba(0,0,0,.4)]';
const hover = 'hover:bg-[#3a3b3c] transition-colors';

export const FacebookView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { player, releasedMovies, careerTimeline } = useGame();
  const [state, setState] = useState<SocialsState>(() => SocialsService.getState());
  const [tab, setTab] = useState<Tab>('HOME');
  const [draft, setDraft] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [following, setFollowing] = useState(false);
  const [myReactions, setMyReactions] = useState<Record<string, string>>({});
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({});
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const latest = releasedMovies[0];
  const fbr = state.facebookRealistic || (state.facebookRealistic = createFbRealisticState());
  const followers = state.followers.Facebook || 0;
  const week = player.dateWeek || 1, year = player.dateYear || 2026;
  const mins60 = watchMinutes60d(fbr, week, year);
  const elig = fbAdsEligibility(followers, mins60);
  const tick = PremiumService.tickName(state);
  const myName = `${player.firstName} ${player.lastName}`;
  const unread = fbr.notifications.filter((n) => !n.read).length;

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(null), 4500); };
  const applyDelta = (d: number) => { if (d) state.followers.Facebook = Math.max(0, followers + d); };
  const save = () => { SocialsService.saveState(state); setState({ ...state }); };

  const publish = () => {
    if (SocialsService.playerPostsLeft('facebook') <= 0) return flash("You've posted twice on Facebook this week — END WEEK to post again.");
    const text = draft.trim() || (latest ? `Family, '${latest.movieTitle}' — thank you for standing with me ❤️` : 'Family first, always ❤️');
    state.facebookPosts = state.facebookPosts || [];
    state.facebookPosts.unshift({ id: `fb_${Date.now()}`, authorName: myName, authorHandle: '', authorAvatar: player.avatarUrl,
      platform: 'Facebook', tab: 'PLAYER_FEED', text, likes: 0, comments: 0, retweets: 0, shares: 0,
      timestamp: 'Just now', isPlayer: true, isNpc: false, sentiment: 'Positive' } as any);
    SocialsService.notePlayerPost('facebook'); save(); setDraft('');
    flash('Posted to your Page! Shares land on End Week — aunties carry it.');
  };
  const actWatch = () => { const r = postFbWatch(fbr, followers, 70, true, week, year); applyDelta(r.followerDelta); save();
    flash(`Watch/Reel: ${fmtNum(r.views)} views, ${fmtNum(r.watchMinutes)} minutes. 60-day: ${fmtNum(r.minutes60d)}/600K. ${r.eligibility.reason}`); };
  const actLive = () => { const r = hostFbLive(fbr, followers, week, year); applyDelta(r.followerDelta);
    SocialsService.creditBankEarnings('facebook', r.revenue); save(); flash(r.message); };
  const actEvent = () => { const r = createFbEvent(fbr, latest ? `${latest.movieTitle} Premiere Night` : 'Fan Meetup', latest ? 'PREMIERE' : 'MEETUP', followers, week, year);
    applyDelta(r.followerDelta); save(); flash(`Event: ${fmtNum(r.event.rsvps)} going, ${fmtNum(r.event.interested)} interested.`); };
  const actHoax = (a: 'DEBUNK' | 'IGNORE') => { const r = respondFbHoax(fbr, a, followers, week, year); applyDelta(r.followerDelta); save(); flash(r.message); };
  const addComment = (postId: string) => {
    const text = (commentDraft[postId] || '').trim(); if (!text) return;
    fbr.comments[postId] = fbr.comments[postId] || [];
    fbr.comments[postId].push({ id: `fbc_${Date.now()}`, postId, authorId: 'player', authorName: myName,
      authorAvatar: player.avatarUrl, authorFollowers: followers, badge: fbr.verified ? 'BLUE' : 'NONE',
      text, likes: 0, pinned: false, week });
    setCommentDraft({ ...commentDraft, [postId]: '' }); save();
  };

  const q = query.trim().toLowerCase();
  const feed = useMemo(() => fbr.feed.filter((p) => !q || p.text.toLowerCase().includes(q) || p.authorName.toLowerCase().includes(q) || (p.groupName || '').toLowerCase().includes(q)), [fbr.feed, q]);
  const watchFeed = feed.filter((p) => p.kind === 'WATCH' || p.kind === 'REEL');
  const stories = fbr.npcs.filter((n) => n.followingPlayer).concat(fbr.npcs.filter((n) => !n.followingPlayer)).slice(0, 8);
  const suggestedPages = [...fbr.npcs].sort((a, b) => b.followers - a.followers).slice(0, 4);
  const suggestedGroups = fbr.groups.filter((g) => !g.joined).slice(0, 3);

  const navItems: Array<[Tab, string, any]> = [
    ['HOME', 'Home', Home], ['WATCH', 'Watch', MonitorPlay], ['GROUPS', 'Groups', Users],
    ['MARKET', 'Marketplace', Store], ['MEMORIES', 'Memories', Clock], ['BANK', 'Bank', Crown], ['PREMIUM', 'Premium', Crown],
  ];

  const ReactionSummary = ({ p }: { p: FbFeedPost }) => {
    const parts = [
      { emoji: '👍', n: Math.max(0, p.reactions - p.love - p.haha - p.wow - p.sad - p.angry), label: 'Like' },
      { emoji: '❤️', n: p.love, label: 'Love' }, { emoji: '😂', n: p.haha, label: 'Haha' },
      { emoji: '😮', n: p.wow, label: 'Wow' }, { emoji: '😢', n: p.sad, label: 'Sad' }, { emoji: '😡', n: p.angry, label: 'Angry' },
    ].filter((r) => r.n > 0).sort((a, b) => b.n - a.n);
    return (
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="flex -space-x-1">{parts.slice(0, 3).map((r) => (
          <span key={r.label} title={`${r.label} ${fmtNum(r.n)}`} className="w-[18px] h-[18px] rounded-full bg-[#3a3b3c] border border-[#242526] flex items-center justify-center text-[10px]">{r.emoji}</span>))}</span>
        <span className="text-[13px] text-[#b0b3b8] truncate" title={parts.map((r) => `${r.label} ${fmtNum(r.n)}`).join(' · ')}>
          {fmtNum(p.reactions)}{parts[0] ? ` · mostly ${parts[0].label}` : ''}</span>
      </div>);
  };

  const PostCard = ({ p }: { p: FbFeedPost }) => {
    const mine = myReactions[p.id];
    const mineMeta = REACTIONS.find((r) => r.key === mine);
    const comments = fbr.comments[p.id] || [];
    return (
      <article className={`${card} overflow-hidden`}>
        <div className="flex items-start gap-2.5 px-3 pt-3 pb-2">
          <img src={p.authorAvatar} alt="" className="w-10 h-10 rounded-full object-cover shrink-0 cursor-pointer" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-tight flex items-center gap-1 truncate">{p.authorName}
              {p.badge !== 'NONE' && <BadgeCheck className="w-4 h-4 text-[#2d88ff] shrink-0" fill="#2d88ff" color="#242526" />}</p>
            <p className="text-[13px] text-[#b0b3b8] leading-tight truncate">
              {fmtNum(p.authorFollowers)} {p.kind === 'GROUP' ? 'members' : 'followers'} · Week {p.week}, {p.year}
              {p.groupName ? <> · <span className="font-semibold">{p.groupName}</span></> : ''} · <Globe className="w-3 h-3 inline -mt-0.5" /></p>
          </div>
          {p.shareExploded && <span className="text-[11px] font-bold text-amber-300 bg-amber-400/10 rounded-full px-2 py-0.5 shrink-0">Share explosion</span>}
          <button className={`p-1.5 rounded-full text-[#b0b3b8] cursor-pointer ${hover}`} aria-label="More"><MoreHorizontal className="w-5 h-5" /></button>
        </div>
        <p className="px-3 pb-2.5 text-[15px] leading-snug whitespace-pre-wrap break-words">{p.text}</p>
        {p.image && <img src={p.image} alt="" className="w-full max-h-[420px] object-cover bg-black" loading="lazy" />}
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 text-[13px] text-[#b0b3b8]">
          <ReactionSummary p={p} />
          <span className="shrink-0">{fmtNum(p.commentsCount)} comments · <span className="font-semibold text-[#e4e6eb]">{fmtNum(p.shares)} shares</span>
            {p.views ? ` · ${fmtNum(p.views)} views` : ''}</span>
        </div>
        <div className="mx-3 border-t border-[#3e4042] py-1 grid grid-cols-3 relative">
          <div className="relative group">
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 pb-1 hidden group-hover:flex z-10">
              <div className="flex gap-0.5 bg-[#242526] border border-[#3e4042] rounded-full px-1.5 py-1 shadow-xl">
                {REACTIONS.map((r) => (
                  <button key={r.key} title={r.label} onClick={() => setMyReactions({ ...myReactions, [p.id]: mine === r.key ? '' : r.key })}
                    className="text-xl leading-none hover:scale-125 transition-transform cursor-pointer">{r.emoji}</button>))}
              </div>
            </div>
            <button onClick={() => setMyReactions({ ...myReactions, [p.id]: mine ? '' : 'like' })}
              className={`w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[13px] font-semibold cursor-pointer ${hover} ${mineMeta ? mineMeta.color : 'text-[#b0b3b8]'}`}>
              {mineMeta ? <span>{mineMeta.emoji}</span> : <ThumbsUp className="w-[18px] h-[18px]" />}{mineMeta ? mineMeta.label : 'Like'}</button>
          </div>
          <button onClick={() => setOpenComments({ ...openComments, [p.id]: !openComments[p.id] })}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[13px] font-semibold text-[#b0b3b8] cursor-pointer ${hover}`}>
            <MessageCircle className="w-[18px] h-[18px]" />Comment</button>
          <button onClick={() => flash('Shared to your Page timeline. Real share counts move on End Week.')}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[13px] font-semibold text-[#b0b3b8] cursor-pointer ${hover}`}>
            <Share2 className="w-[18px] h-[18px]" />Share</button>
        </div>
        {openComments[p.id] && (
          <div className="px-3 pb-3 space-y-2.5">
            {comments.map((c) => (
              <div key={c.id} className="flex gap-2">
                <img src={c.authorAvatar} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
                <div className="bg-[#3a3b3c] rounded-2xl px-3 py-1.5 min-w-0">
                  <p className="text-[13px] font-semibold leading-tight">{c.authorName}{c.pinned ? ' 📌' : ''}
                    <span className="font-normal text-[#b0b3b8]"> · {fmtNum(c.authorFollowers)} followers</span></p>
                  <p className="text-[14px] leading-snug break-words">{c.text}</p>
                  <p className="text-[11px] text-[#b0b3b8] mt-0.5">👍 {fmtNum(c.likes)} · Week {c.week}</p>
                </div>
              </div>))}
            {comments.length === 0 && <p className="text-[13px] text-[#b0b3b8]">No comments yet — be the first, family.</p>}
            <div className="flex gap-2 items-center">
              <img src={player.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
              <input value={commentDraft[p.id] || ''} onChange={(e) => setCommentDraft({ ...commentDraft, [p.id]: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && addComment(p.id)} placeholder={`Comment as ${myName}…`}
                className="flex-1 min-w-0 bg-[#3a3b3c] rounded-full px-3 py-2 text-[14px] outline-none placeholder:text-[#b0b3b8]" />
              <button onClick={() => addComment(p.id)} className="text-[#2d88ff] text-[13px] font-semibold cursor-pointer shrink-0">Post</button>
            </div>
          </div>)}
      </article>);
  };

  const LeftRail = (
    <aside className="hidden lg:block w-[300px] shrink-0 sticky top-[72px] self-start max-h-[calc(100vh-84px)] overflow-y-auto pr-1 space-y-1">
      <button onClick={() => setTab('HOME')} className={`w-full flex items-center gap-3 px-2 py-2 rounded-lg cursor-pointer ${hover}`}>
        <img src={player.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover" />
        <span className="text-[15px] font-medium truncate">{myName}</span></button>
      {navItems.map(([id, label, Icon]) => (
        <button key={id} onClick={() => setTab(id)} className={`w-full flex items-center gap-3 px-2 py-2 rounded-lg cursor-pointer ${hover} ${tab === id ? 'text-[#2d88ff]' : ''}`}>
          <Icon className="w-8 h-8 p-1" /><span className="text-[15px] font-medium">{label}</span></button>))}
      <div className="border-t border-[#3e4042] my-2" />
      <p className="px-2 text-[15px] font-semibold text-[#b0b3b8]">Your groups</p>
      {fbr.groups.filter((g) => g.joined).map((g) => (
        <button key={g.id} onClick={() => setTab('GROUPS')} className={`w-full flex items-center gap-3 px-2 py-1.5 rounded-lg cursor-pointer ${hover}`}>
          <img src={g.cover} alt="" className="w-9 h-9 rounded-lg object-cover" />
          <span className="text-left min-w-0"><span className="block text-[14px] font-medium truncate">{g.name}</span>
          <span className="block text-[12px] text-[#b0b3b8]">{fmtNum(g.members)} members</span></span></button>))}
      {fbr.groups.every((g) => !g.joined) && <p className="px-2 text-[13px] text-[#b0b3b8]">No groups joined yet.</p>}
      <div className={`${card} p-3 mt-3 text-[13px] space-y-1.5`}>
        <p className="font-semibold text-[15px]">Page insights</p>
        <p><strong>{fmtNum(followers)}</strong> followers — older, loyal family audience, separate from homepage/X/IG/YT.</p>
        <p className="text-[#b0b3b8]">In-stream ads: {elig.eligible ? '✅ eligible' : `🔒 ${elig.reason}`}<br />
          Watch {fmtNum(mins60)}/600K min (60d) · Strikes {fbr.strikes}</p>
        <p className="text-[#b0b3b8]">Writer: {fbr.writer ? `${fbr.writer.personality} storyteller` : 'none hired'}<br />
          Manager: {fbr.manager.managerName} (moderates, fights hoaxes)</p>
      </div>
    </aside>);

  const RightRail = (
    <aside className="hidden xl:block w-[320px] shrink-0 sticky top-[72px] self-start max-h-[calc(100vh-84px)] overflow-y-auto pl-1 space-y-4">
      <section>
        <h3 className="text-[15px] font-semibold text-[#b0b3b8] px-1 mb-1">Suggested pages</h3>
        {suggestedPages.map((n) => (
          <div key={n.id} className={`flex items-center gap-3 px-2 py-2 rounded-lg ${hover}`}>
            <img src={n.avatar} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
            <div className="min-w-0 flex-1"><p className="text-[14px] font-semibold truncate flex items-center gap-1">{n.name}
              {n.badge !== 'NONE' && <BadgeCheck className="w-3.5 h-3.5 text-[#2d88ff] shrink-0" fill="#2d88ff" color="#18191a" />}</p>
              <p className="text-[12px] text-[#b0b3b8]">{fmtNum(n.followers)} followers</p></div>
          </div>))}
      </section>
      <section>
        <h3 className="text-[15px] font-semibold text-[#b0b3b8] px-1 mb-1">Groups you may like</h3>
        {suggestedGroups.map((g) => (
          <div key={g.id} className={`flex items-center gap-3 px-2 py-2 rounded-lg ${hover}`}>
            <img src={g.cover} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />
            <div className="min-w-0 flex-1"><p className="text-[14px] font-semibold truncate">{g.name}</p>
              <p className="text-[12px] text-[#b0b3b8]">{fmtNum(g.members)} members · Admin {g.adminName}</p></div>
            <button onClick={() => { const r = toggleFbGroup(fbr, g.id); save(); flash(r.message); }}
              className="px-3 py-1 rounded-md bg-[#0866ff] text-[13px] font-semibold cursor-pointer shrink-0">Join</button>
          </div>))}
        {suggestedGroups.length === 0 && <p className="px-2 text-[13px] text-[#b0b3b8]">You're in every group, family.</p>}
      </section>
      <section>
        <h3 className="text-[15px] font-semibold text-[#b0b3b8] px-1 mb-1 flex items-center gap-1.5"><CalendarDays className="w-4 h-4" /> Upcoming events</h3>
        {fbr.events.slice(0, 4).map((e) => (
          <div key={e.id} className={`px-2 py-2 rounded-lg ${hover}`}>
            <p className="text-[14px] font-semibold">{e.title}</p>
            <p className="text-[12px] text-[#b0b3b8]">{fmtNum(e.rsvps)} going · {fmtNum(e.interested)} interested</p></div>))}
        {fbr.events.length === 0 && <p className="px-2 text-[13px] text-[#b0b3b8]">No events yet — create one from your Page.</p>}
      </section>
      <p className="px-2 text-[12px] text-[#8a8d91]">Ads gate: 10,000 followers + 600,000 minutes/60 days. Stars pay into Facebook Bank. 20% creator tax, clears 1–2 weeks as a bank line.</p>
    </aside>);

  return (
    <div className="min-h-screen bg-[#18191a] text-[#e4e6eb] select-none" style={{ fontFamily: "'Segoe UI', Helvetica, Arial, sans-serif" }}>
      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-[#242526] shadow-[0_1px_4px_rgba(0,0,0,.5)]">
        <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-4 h-14 max-w-[1600px] mx-auto">
          <button onClick={onBack} title="Back to Socials" className="flex items-center gap-2 shrink-0 cursor-pointer">
            <span className="w-10 h-10 rounded-full bg-[#0866ff] text-white flex items-end justify-center overflow-hidden">
              <span className="text-[34px] font-bold leading-[0.85] translate-y-[3px]">f</span></span>
            <ArrowLeft className="w-4 h-4 text-[#b0b3b8] hidden sm:block" /></button>
          <label className="flex items-center gap-2 bg-[#3a3b3c] rounded-full pl-3 pr-2 py-2 flex-1 min-w-0 max-w-[150px] sm:max-w-[240px] sm:flex-none sm:w-[240px]">
            <Search className="w-4 h-4 text-[#b0b3b8] shrink-0" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search Facebook"
              className="bg-transparent outline-none text-[15px] w-full min-w-0 placeholder:text-[#b0b3b8]" />
            {query && <button onClick={() => setQuery('')} className="cursor-pointer shrink-0"><X className="w-4 h-4 text-[#b0b3b8]" /></button>}
          </label>
          <nav className="hidden md:flex flex-1 justify-center max-w-[600px] mx-auto">
            {navItems.slice(0, 5).map(([id, label, Icon]) => (
              <button key={id} title={label} onClick={() => setTab(id)}
                className={`flex-1 max-w-[112px] py-2.5 my-1 rounded-lg cursor-pointer relative ${tab === id ? 'text-[#0866ff]' : `text-[#b0b3b8] ${hover}`}`}>
                <Icon className="w-6 h-6 mx-auto" />
                {tab === id && <span className="absolute -bottom-1 left-0 right-0 h-[3px] bg-[#0866ff] rounded-full" />}</button>))}
          </nav>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <WriterSheet state={state} platform="facebook" onRefresh={() => setState({ ...SocialsService.getState() })} />
            <button onClick={() => setShowNotifs(!showNotifs)} title="Notifications"
              className={`relative w-10 h-10 rounded-full bg-[#3a3b3c] flex items-center justify-center cursor-pointer ${hover}`}>
              <Bell className="w-5 h-5" />
              {unread > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#e41e3f] text-white text-[11px] font-bold flex items-center justify-center">{unread}</span>}
            </button>
            <img src={player.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover cursor-pointer shrink-0" onClick={() => setTab('HOME')} />
          </div>
        </div>
        {showNotifs && (
          <div className="absolute right-3 top-16 w-[min(360px,92vw)] bg-[#242526] border border-[#3e4042] rounded-lg shadow-2xl p-2 z-50">
            <p className="px-2 py-1 text-[17px] font-bold">Notifications</p>
            {fbr.notifications.length === 0 && <p className="px-2 py-3 text-[14px] text-[#b0b3b8]">Quiet. Real events bring notifications.</p>}
            {fbr.notifications.slice(0, 8).map((n) => (
              <p key={n.id} className={`px-2 py-2 rounded-lg text-[14px] ${hover} ${n.read ? 'text-[#b0b3b8]' : ''}`}>
                {n.text}<span className="block text-[12px] text-[#2d88ff]">Week {n.week}, {n.year}</span></p>))}
          </div>)}
      </header>

      {msg && <div className="fixed left-1/2 -translate-x-1/2 bottom-20 lg:bottom-6 z-50 max-w-[92vw] bg-[#242526] border border-[#3e4042] shadow-2xl rounded-lg px-4 py-3 text-[14px]">{msg}</div>}

      <div className="max-w-[1400px] mx-auto flex justify-center gap-8 px-2 sm:px-4 pt-4 pb-24 lg:pb-10">
        {LeftRail}
        <main className="w-full max-w-[590px] min-w-0 space-y-4">
          {/* Page header */}
          <section className={`${card} overflow-hidden`}>
            <img src="/assets/facebook/post-premiere.svg" alt="" className="w-full h-36 sm:h-44 object-cover bg-black" />
            <div className="px-4 pb-4">
              <div className="flex items-end gap-3 -mt-8">
                <img src={player.avatarUrl} alt="" className="w-[104px] h-[104px] rounded-full object-cover border-4 border-[#242526] bg-black shrink-0" />
                <div className="min-w-0 pb-1">
                  <h1 className="text-[22px] sm:text-[26px] font-bold leading-tight flex items-center gap-1.5 truncate">{myName}
                    {(fbr.verified || tick !== 'NONE') && <BadgeCheck className="w-5 h-5 text-[#2d88ff] shrink-0" fill="#2d88ff" color="#242526" />}</h1>
                  <p className="text-[14px] text-[#b0b3b8] font-semibold">{fmtNum(followers)} followers</p>
                </div>
              </div>
              <p className="text-[14px] text-[#b0b3b8] mt-2">Your Page — family, groups & shares. Separate audience from homepage fans and X/IG/YT.</p>
              <div className="flex gap-2 mt-3">
                <button onClick={() => setFollowing(!following)}
                  className={`flex-1 py-2 rounded-md text-[15px] font-semibold cursor-pointer ${following ? 'bg-[#3a3b3c]' : 'bg-[#0866ff] text-white'}`}>
                  {following ? '✓ Following' : '+ Follow'}</button>
                <button onClick={() => { setTab('HOME'); setTimeout(() => composerRef.current?.focus(), 50); }}
                  className="flex-1 py-2 rounded-md bg-[#3a3b3c] text-[15px] font-semibold cursor-pointer flex items-center justify-center gap-1.5">
                  <MessageCircle className="w-4 h-4" />Message</button>
                <button onClick={actLive} className="px-3 py-2 rounded-md bg-[#3a3b3c] text-[15px] font-semibold cursor-pointer">🔴 Live</button>
              </div>
              <div className="flex flex-wrap gap-2 mt-2">
                <button onClick={actWatch} className="px-3 py-1.5 rounded-md bg-[#3a3b3c] text-[13px] font-semibold cursor-pointer">▶ Watch / Reel</button>
                <button onClick={actEvent} className="px-3 py-1.5 rounded-md bg-[#3a3b3c] text-[13px] font-semibold cursor-pointer">📅 Create event</button>
                <span className="px-3 py-1.5 text-[13px] text-[#b0b3b8]">Ads: {elig.eligible ? '✅ eligible' : `🔒 ${elig.reason}`}</span>
              </div>
            </div>
          </section>

          {fbr.hoax?.status === 'ACTIVE' && (
            <section className="bg-[#3a1d1d] border border-[#e41e3f]/50 rounded-lg p-4 space-y-2">
              <p className="text-[15px]">⚠️ <strong>Fake news spreading:</strong> {fbr.hoax.headline} <span className="text-[#b0b3b8]">({fmtNum(fbr.hoax.shares)} shares)</span></p>
              <div className="flex gap-2">
                <button onClick={() => actHoax('DEBUNK')} className="px-4 py-2 rounded-md bg-[#0866ff] text-white text-[14px] font-semibold cursor-pointer">Debunk with proof</button>
                <button onClick={() => actHoax('IGNORE')} className="px-4 py-2 rounded-md bg-[#3a3b3c] text-[14px] font-semibold cursor-pointer">Ignore</button>
              </div>
            </section>)}

          {(tab === 'HOME' || tab === 'WATCH') && (<>
            {/* Stories */}
            <section className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              <button onClick={actWatch} className="relative w-[106px] h-[188px] rounded-xl overflow-hidden shrink-0 bg-[#242526] cursor-pointer group">
                <img src={player.avatarUrl} alt="" className="w-full h-[150px] object-cover group-hover:scale-105 transition-transform" />
                <span className="absolute bottom-5 left-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-[#0866ff] border-4 border-[#242526] flex items-center justify-center"><Plus className="w-4 h-4 text-white" /></span>
                <span className="absolute bottom-1 inset-x-0 text-center text-[12px] font-semibold">Create story</span>
              </button>
              {stories.map((n) => (
                <button key={n.id} onClick={() => setQuery(n.name)} className="relative w-[106px] h-[188px] rounded-xl overflow-hidden shrink-0 bg-black cursor-pointer group text-left">
                  <img src={n.avatar} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                  <img src={n.avatar} alt="" className="absolute top-2 left-2 w-9 h-9 rounded-full object-cover border-4 border-[#0866ff]" />
                  <span className="absolute bottom-1.5 left-2 right-1 text-[12px] font-semibold text-white drop-shadow">{n.name}</span>
                </button>))}
            </section>

            {/* Composer */}
            <section className={`${card} p-3`}>
              <div className="flex gap-2">
                <img src={player.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
                <textarea ref={composerRef} value={draft} onChange={(e) => setDraft(e.target.value)} rows={2}
                  placeholder={`What's on your mind, ${player.firstName}?`}
                  className="flex-1 min-w-0 bg-[#3a3b3c] hover:bg-[#4e4f50] focus:bg-[#3a3b3c] rounded-2xl px-3 py-2.5 text-[15px] outline-none resize-none placeholder:text-[#b0b3b8]" />
              </div>
              <div className="border-t border-[#3e4042] mt-3 pt-1.5 grid grid-cols-3">
                <button onClick={actLive} className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[13px] font-semibold text-[#b0b3b8] cursor-pointer ${hover}`}><Video className="w-5 h-5 text-[#f02849]" />Live video</button>
                <button onClick={actWatch} className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[13px] font-semibold text-[#b0b3b8] cursor-pointer ${hover}`}><ImageIcon className="w-5 h-5 text-[#45bd62]" />Photo/video</button>
                <button onClick={publish} className="flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[13px] font-semibold text-[#b0b3b8] cursor-pointer hover:bg-[#3a3b3c]"><Smile className="w-5 h-5 text-[#f7b928]" />Post</button>
              </div>
            </section>

            {(state.facebookPosts || []).slice(0, 5).map((p: any) => (
              <article key={p.id} className={`${card} p-3`}>
                <div className="flex gap-2.5">
                  <img src={p.authorAvatar} alt="" className="w-10 h-10 rounded-full object-cover" />
                  <div><p className="text-[15px] font-semibold leading-tight">{p.authorName}</p>
                    <p className="text-[13px] text-[#b0b3b8]">{p.timestamp} · <Globe className="w-3 h-3 inline" /></p></div>
                </div>
                <p className="text-[15px] mt-2 break-words">{p.text}</p>
                <p className="text-[13px] text-[#b0b3b8] mt-2">Reactions & shares land on End Week — aunties carry it.</p>
              </article>))}

            {tab === 'WATCH' && watchFeed.length === 0 && (
              <p className={`${card} text-center text-[14px] text-[#b0b3b8] py-10 px-4`}>No Watch videos yet. Post a Watch/Reel — minutes count toward the 600K ads gate.</p>)}
            {(tab === 'WATCH' ? watchFeed : feed).length === 0 && tab === 'HOME' && (
              <p className={`${card} text-center text-[14px] text-[#b0b3b8] py-10 px-4`}>
                {q ? `No posts match “${query}”.` : 'No posts match — clear search to see studio pages, groups and family posts.'}</p>)}
            {(tab === 'WATCH' ? watchFeed : feed).slice(0, 20).map((p) => <PostCard key={p.id} p={p} />)}
          </>)}

          {tab === 'GROUPS' && (
            <section className="space-y-3">
              <h2 className="text-[20px] font-bold">Groups</h2>
              <p className="text-[14px] text-[#b0b3b8] -mt-2">Real members, real admins. Shares into groups are how Facebook explodes.</p>
              {fbr.groups.filter((g) => !q || g.name.toLowerCase().includes(q)).map((g) => (
                <article key={g.id} className={`${card} overflow-hidden`}>
                  <img src={g.cover} alt="" className="w-full h-28 object-cover bg-black" />
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0"><h3 className="text-[17px] font-bold leading-tight">{g.name}</h3>
                        <p className="text-[13px] text-[#b0b3b8]">Public group · {fmtNum(g.members)} members · Admin {g.adminName} · strictness {g.adminStrictness} · drama {g.drama}</p></div>
                      <button onClick={() => { const r = toggleFbGroup(fbr, g.id); save(); flash(r.message); }}
                        className={`px-4 py-2 rounded-md text-[14px] font-semibold cursor-pointer shrink-0 ${g.joined ? 'bg-[#3a3b3c]' : 'bg-[#0866ff] text-white'}`}>
                        {g.joined ? '✓ Joined' : 'Join group'}</button>
                    </div>
                    {g.joined && <button onClick={() => { const r = postToFbGroup(fbr, g.id, followers, true, week, year); applyDelta(r.followerDelta); save(); flash(r.message); }}
                      className="px-4 py-2 rounded-md bg-[#3a3b3c] text-[14px] font-semibold cursor-pointer">Post family update to group</button>}
                  </div>
                </article>))}
            </section>)}

          {tab === 'MARKET' && (
            <section className="space-y-3">
              <h2 className="text-[20px] font-bold">Marketplace</h2>
              <p className="text-[14px] text-[#b0b3b8] -mt-2">Your real merch only — no fake listings.</p>
              {(() => { const merch = (RepresentationService.getState() as any)?.merchandise || []; return merch.length ? (
                <div className="grid grid-cols-2 gap-2">{merch.slice(0, 8).map((m: any) => (
                  <div key={m.id || m.name} className={`${card} overflow-hidden`}>
                    <div className="h-32 bg-[#3a3b3c] flex items-center justify-center text-4xl">🛍️</div>
                    <div className="p-3"><p className="text-[15px] font-bold">${m.sellingPrice?.toLocaleString() || 0}</p>
                      <p className="text-[14px] truncate">{m.name}</p>
                      <p className="text-[12px] text-[#b0b3b8]">{m.totalSold || 0} sold</p></div></div>))}</div>
              ) : <p className={`${card} p-4 text-[14px] text-[#b0b3b8]`}>Create merchandise in Representation — it'll show here.</p>; })()}
            </section>)}

          {tab === 'MEMORIES' && (
            <section className="space-y-3">
              <h2 className="text-[20px] font-bold flex items-center gap-2"><Clock className="w-5 h-5 text-[#2d88ff]" />Memories</h2>
              {(careerTimeline || []).slice(0, 8).length === 0 &&
                <p className={`${card} p-4 text-[14px] text-[#b0b3b8]`}>Memories appear as your career happens.</p>}
              {(careerTimeline || []).slice(0, 8).map((m: any) => (
                <article key={m.id} className={`${card} p-4`}>
                  <p className="text-[12px] text-[#b0b3b8] uppercase font-semibold">{m.category} · Week {m.week}, {m.year}</p>
                  <h3 className="text-[16px] font-bold mt-0.5">{m.title}</h3>
                  <p className="text-[14px] text-[#b0b3b8]">{m.description}</p></article>))}
            </section>)}

          {tab === 'BANK' && (<section className="space-y-3"><h2 className="text-[20px] font-bold">💰 Facebook Bank</h2><SocialBankPanel platform="facebook" accent="orange" /></section>)}
          {tab === 'PREMIUM' && <PremiumPanel state={state} onRefresh={() => setState({ ...SocialsService.getState() })} />}
          <SocialBankPanel platform="facebook" accent="orange" />
          <p className="text-[12px] text-[#8a8d91] text-center flex items-center justify-center gap-1">
            Facebook · {fmtNum(followers)} followers · Week {week}, {year} <ChevronDown className="w-3 h-3" /></p>
        </main>
        {RightRail}
      </div>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#242526] border-t border-[#3e4042] grid grid-cols-7 pb-[env(safe-area-inset-bottom)]">
        {navItems.map(([id, label, Icon]) => (
          <button key={id} onClick={() => setTab(id)} className={`flex flex-col items-center py-2 cursor-pointer relative ${tab === id ? 'text-[#0866ff]' : 'text-[#b0b3b8]'}`}>
            <Icon className="w-6 h-6" /><span className="text-[10px] font-medium">{label}</span>
            {tab === id && <span className="absolute top-0 inset-x-3 h-[3px] bg-[#0866ff] rounded-full" />}</button>))}
      </nav>
    </div>
  );
};
