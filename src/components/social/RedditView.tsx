/**
 * REDDIT — real Reddit interface (dark), wired to redditRealisticService.
 * Top search / left communities / feed cards with vote arrows / post page
 * nested comments / subreddit header / profile karma / mobile bottom nav.
 * Event-only persisted feed; NO payout (reputation only); self-promo buried,
 * authenticity rewarded; receipts resurface. Fans/writer/manager distinct.
 */
import React, { useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { SocialsService, SocialsState } from '../../services/socialsService';
import {
  createRdRealisticState, toggleRdSub, playerPostRd, hostAma, answerAma,
  respondLeak, respondBlindItem, giveAward, voteRdPost, commentRd,
  calcRedditPayout, fmtNum, RdPost, RD_AMA_FAME_XP,
} from '../../services/redditRealisticService';
import {
  ArrowLeft, ArrowUp, ArrowDown, MessageCircle, Award, Search, Home, Compass,
  Bell, Share2, Bookmark, Plus, Flame, Clock, TrendingUp, Shield, Lock, X,
} from 'lucide-react';
import { PremiumPanel, WriterSheet } from './HubPanels';
import { FeedSection, writerNameFor } from './LivingFeed';

type Tab = 'HOME' | 'POPULAR' | 'SUB' | 'POST' | 'PROFILE' | 'PREMIUM';
type Sort = 'hot' | 'new' | 'top';
const card = 'bg-[#1a1a1b] border border-[#343536] rounded hover:border-[#818384] transition-colors';

export const RedditView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { player, releasedMovies } = useGame();
  const [state, setState] = useState<SocialsState>(() => SocialsService.getState());
  const [tab, setTab] = useState<Tab>('HOME');
  const [sort, setSort] = useState<Sort>('hot');
  const [query, setQuery] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [openPostId, setOpenPostId] = useState<string | null>(null);
  const [openSubId, setOpenSubId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [textDraft, setTextDraft] = useState('');
  const [postKind, setPostKind] = useState<'AUTHENTIC' | 'DISCUSSION' | 'SELF_PROMO'>('AUTHENTIC');
  const [postSub, setPostSub] = useState('r_movies');
  const [commentDraft, setCommentDraft] = useState('');
  const [commentSort, setCommentSort] = useState<'best' | 'new'>('best');
  const [showNotifs, setShowNotifs] = useState(false);
  const [myVotes, setMyVotes] = useState<Record<string, number>>({});
  const [saved, setSaved] = useState<Set<string>>(new Set());

  const rdr = state.redditRealistic || (state.redditRealistic = createRdRealisticState());
  const followers = state.followers.Reddit || 0;
  const week = player.dateWeek || 1, year = player.dateYear || 2026;
  const latest = releasedMovies[0];
  const myName = `${player.firstName} ${player.lastName}`;
  const unread = rdr.notifications.filter((n) => !n.read).length;
  const canAma = (player.fameXp || 0) >= RD_AMA_FAME_XP && !!latest;

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(null), 5000); };
  const save = () => { state.redditKarma = rdr.karma; SocialsService.saveState(state); setState({ ...state }); };
  const applyDelta = (d: number) => { if (d) state.followers.Reddit = Math.max(0, followers + d); };

  const feed = useMemo(() => {
    let posts = [...rdr.feed];
    if (tab === 'POPULAR') posts = posts.filter((p) => p.frontPage || p.score > 3000);
    if (tab === 'SUB' && openSubId) posts = posts.filter((p) => p.subId === openSubId);
    if (query.trim()) {
      const q = query.toLowerCase();
      posts = posts.filter((p) => p.title.toLowerCase().includes(q) || p.subName.toLowerCase().includes(q) || p.authorName.toLowerCase().includes(q));
    }
    return posts.sort((a, b) => sort === 'new' ? (b.year * 52 + b.week) - (a.year * 52 + a.week) : b.score - a.score);
  }, [rdr.feed, tab, openSubId, query, sort]);

  const openPost = openPostId ? rdr.feed.find((p) => p.id === openPostId) : null;
  const openSub = openSubId ? rdr.subs.find((s) => s.id === openSubId) : null;

  const vote = (p: RdPost, dir: 1 | -1) => {
    if (myVotes[p.id] === dir) return;
    voteRdPost(rdr, p.id, dir);
    setMyVotes({ ...myVotes, [p.id]: dir });
    save();
  };
  const submit = () => {
    if (!titleDraft.trim()) return flash('Title required — no spoilers in titles, mods are watching.');
    if (SocialsService.playerPostsLeft('reddit') <= 0) return flash("You've posted twice on Reddit this week — END WEEK to post again.");
    const r = playerPostRd(rdr, postSub, titleDraft.trim(), textDraft.trim(), postKind, followers, player.fameXp || 0, week, year);
    if (r.success) { SocialsService.notePlayerPost('reddit'); applyDelta(r.followerDelta); }
    save(); setTitleDraft(''); setTextDraft(''); flash(r.message);
  };
  const actAma = () => {
    if (!latest) return;
    const r = hostAma(rdr, myName, latest.movieTitle, player.fameXp || 0, followers, week, year);
    save(); flash(r.message);
    if (r.success && r.post) { setOpenPostId(r.post.id); setTab('POST'); }
  };
  const actAnswer = (qid: string, style: 'HONEST' | 'DODGE' | 'FUNNY') => {
    const r = answerAma(rdr, qid, style, week, year);
    applyDelta(r.followerDelta); save(); flash(r.message);
  };
  const actLeak = (a: 'CONFIRM' | 'DENY' | 'SILENT') => { const r = respondLeak(rdr, a, followers, week, year); applyDelta(r.followerDelta); save(); flash(r.message); };
  const actBlind = (a: 'IGNORE' | 'RESPOND') => { const r = respondBlindItem(rdr, a, followers, week, year); applyDelta(r.followerDelta); save(); flash(r.message); };
  const actJoin = (id: string) => { const r = toggleRdSub(rdr, id); save(); flash(r.message); };
  const actAward = (id: string) => { const r = giveAward(rdr, id); save(); flash(r.message); };
  const addComment = (postId: string, parentId: string | null = null) => {
    if (!commentDraft.trim()) return;
    const r = commentRd(rdr, postId, commentDraft.trim(), parentId, week);
    save(); setCommentDraft(''); flash(r.message);
  };
  const openThread = (p: RdPost) => { setOpenPostId(p.id); setTab('POST'); };
  const openCommunity = (id: string) => { setOpenSubId(id); setTab('SUB'); };

  const VoteCol = ({ p }: { p: RdPost }) => (
    <div className="flex flex-col items-center gap-0.5 px-1 py-2 bg-[#161617] rounded-l shrink-0 w-10">
      <button onClick={() => vote(p, 1)} aria-label="Upvote" className={`cursor-pointer hover:text-[#ff4500] ${myVotes[p.id] === 1 ? 'text-[#ff4500]' : 'text-[#818384]'}`}><ArrowUp className="w-5 h-5" /></button>
      <span className={`text-xs font-bold ${myVotes[p.id] === 1 ? 'text-[#ff4500]' : myVotes[p.id] === -1 ? 'text-[#7193ff]' : 'text-[#d7dadc]'}`}>{fmtNum(p.score)}</span>
      <button onClick={() => vote(p, -1)} aria-label="Downvote" className={`cursor-pointer hover:text-[#7193ff] ${myVotes[p.id] === -1 ? 'text-[#7193ff]' : 'text-[#818384]'}`}><ArrowDown className="w-5 h-5" /></button>
    </div>
  );

  const PostCard = ({ p }: { p: RdPost }) => (
    <article className={`${card} flex overflow-hidden ${p.removed ? 'opacity-60' : ''}`}>
      <VoteCol p={p} />
      <div className="flex-1 min-w-0 p-2.5">
        <div className="flex items-center gap-1.5 text-[11px] text-[#818384] flex-wrap">
          <img src={rdr.subs.find((s) => s.id === p.subId)?.icon} alt="" className="w-4 h-4 rounded-full" />
          <button onClick={() => openCommunity(p.subId)} className="font-bold text-[#d7dadc] hover:underline cursor-pointer">{p.subName}</button>
          <span>· Posted by {p.authorName}{p.isPlayer ? ' (you)' : ''} · wk{p.week} {p.year}</span>
          {p.frontPage && <span className="px-1.5 py-0.5 rounded-full bg-[#ff4500] text-white text-[9px] font-black">🔥 FRONT PAGE</span>}
          {p.awards > 0 && <span className="text-amber-400 font-bold">🏅×{p.awards}</span>}
        </div>
        <button onClick={() => openThread(p)} className="text-left cursor-pointer">
          <h3 className="text-[15px] font-semibold text-[#d7dadc] leading-snug mt-1">{p.title}</h3>
        </button>
        <span className="inline-block mt-1 px-1.5 py-0.5 rounded-full bg-[#343536] text-[#d7dadc] text-[10px] font-bold">{p.flair}</span>
        {p.removed
          ? <p className="text-xs text-red-400 mt-1.5 flex items-center gap-1"><Shield className="w-3.5 h-3.5" />{p.removeReason}</p>
          : p.text && <p className="text-[13px] text-[#b8babd] mt-1.5 line-clamp-3">{p.text}</p>}
        <div className="flex items-center gap-1 mt-2 text-[#818384] text-xs font-bold">
          <button onClick={() => openThread(p)} className="flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-[#272729] cursor-pointer"><MessageCircle className="w-4 h-4" />{fmtNum(p.commentsCount)} Comments</button>
          <button onClick={() => actAward(p.id)} className="flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-[#272729] cursor-pointer"><Award className="w-4 h-4" />Award</button>
          <button onClick={() => flash('Link copied — share it, communities decide the rest.')} className="flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-[#272729] cursor-pointer"><Share2 className="w-4 h-4" />Share</button>
          <button onClick={() => { const n = new Set(saved); saved.has(p.id) ? n.delete(p.id) : n.add(p.id); setSaved(n); }} className={`flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-[#272729] cursor-pointer ${saved.has(p.id) ? 'text-amber-400' : ''}`}><Bookmark className="w-4 h-4" />{saved.has(p.id) ? 'Saved' : 'Save'}</button>
          <span className="ml-auto text-[11px]">{p.ratio}% upvoted</span>
        </div>
      </div>
    </article>
  );

  const commentsFor = (postId: string) => {
    const list = [...(rdr.comments[postId] || [])];
    return commentSort === 'best' ? list.sort((a, b) => b.score - a.score) : list;
  };

  return (
    <div className="bg-[#030303] text-[#d7dadc] -mx-3 sm:-mx-4 px-0 pb-16 min-h-[70vh] select-none">
      {/* Top bar */}
      <header className="sticky top-0 z-20 bg-[#1a1a1b] border-b border-[#343536] px-3 py-2 flex items-center gap-2">
        <button onClick={onBack} className="p-1.5 rounded-full hover:bg-[#272729] cursor-pointer" aria-label="Back"><ArrowLeft className="w-5 h-5" /></button>
        <button onClick={() => setTab('HOME')} className="flex items-center gap-1.5 cursor-pointer shrink-0">
          <span className="w-8 h-8 rounded-full bg-[#ff4500] grid place-items-center text-white font-black text-lg">◉</span>
          <span className="font-bold text-lg hidden sm:block">reddit</span>
        </button>
        <div className="flex-1 flex items-center gap-2 bg-[#272729] border border-[#343536] hover:border-[#d7dadc] focus-within:border-[#d7dadc] rounded-full px-3 py-1.5 max-w-xl mx-auto">
          <Search className="w-4 h-4 text-[#818384] shrink-0" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search Reddit" className="bg-transparent outline-none text-sm flex-1 min-w-0 placeholder:text-[#818384]" />
          {query && <button onClick={() => setQuery('')} className="cursor-pointer"><X className="w-4 h-4" /></button>}
        </div>
        <button onClick={() => setTab('POPULAR')} className="p-2 rounded-full hover:bg-[#272729] cursor-pointer hidden sm:block" aria-label="Popular"><TrendingUp className="w-5 h-5" /></button>
        <div className="relative">
          <button onClick={() => { setShowNotifs(!showNotifs); rdr.notifications.forEach((n) => n.read = true); save(); }} className="p-2 rounded-full hover:bg-[#272729] cursor-pointer relative" aria-label="Notifications">
            <Bell className="w-5 h-5" />
            {unread > 0 && <span className="absolute top-0.5 right-0.5 bg-[#ff4500] text-white text-[9px] font-black rounded-full px-1">{unread}</span>}
          </button>
          {showNotifs && (
            <div className="absolute right-0 mt-2 w-72 max-w-[85vw] bg-[#1a1a1b] border border-[#343536] rounded-lg shadow-xl p-2 space-y-1 z-30">
              {rdr.notifications.length === 0 && <p className="text-xs text-[#818384] p-2">No notifications. Quiet week, quiet inbox.</p>}
              {rdr.notifications.slice(0, 8).map((n) => <p key={n.id} className="text-xs p-2 rounded hover:bg-[#272729]">{n.text}</p>)}
            </div>
          )}
        </div>
        <button onClick={() => setTab('PROFILE')} className="flex items-center gap-1.5 px-2 py-1 rounded-full hover:bg-[#272729] cursor-pointer shrink-0">
          <span className="w-7 h-7 rounded-full bg-[#ff8717] grid place-items-center text-white text-xs font-black">{(player.firstName || 'Y')[0]}</span>
          <span className="text-left leading-none hidden md:block">
            <span className="block text-xs font-bold">u/you</span>
            <span className="block text-[10px] text-[#818384]">{fmtNum(rdr.karma)} karma</span>
          </span>
        </button>
      </header>

      {msg && <div className="mx-3 mt-3 p-2.5 rounded bg-[#272729] border border-[#ff4500]/50 text-[#ffb59d] text-xs font-bold">{msg}</div>}

      <div className="flex gap-4 max-w-6xl mx-auto px-3 pt-3">
        {/* Left communities */}
        <aside className="hidden lg:block w-56 shrink-0 space-y-1 text-sm">
          {([['HOME', Home, 'Home'], ['POPULAR', TrendingUp, 'Popular']] as const).map(([id, Icon, label]) => (
            <button key={id} onClick={() => setTab(id)} className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer ${tab === id ? 'bg-[#272729] font-bold' : 'hover:bg-[#1a1a1b]'}`}><Icon className="w-5 h-5" />{label}</button>
          ))}
          <p className="px-3 pt-4 pb-1 text-[10px] font-bold tracking-widest text-[#818384]">COMMUNITIES</p>
          {rdr.subs.map((s) => (
            <button key={s.id} onClick={() => openCommunity(s.id)} className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg cursor-pointer text-left ${openSubId === s.id && tab === 'SUB' ? 'bg-[#272729] font-bold' : 'hover:bg-[#1a1a1b]'}`}>
              <img src={s.icon} alt="" className="w-6 h-6 rounded-full shrink-0" />
              <span className="truncate flex-1">{s.name}</span>
              {s.locked && <Lock className="w-3.5 h-3.5 text-[#818384]" />}
            </button>
          ))}
          <div className="pt-3"><WriterSheet state={state} platform="reddit" onRefresh={() => setState({ ...SocialsService.getState() })} /></div>
          <button onClick={() => setTab('PREMIUM')} className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#1a1a1b] cursor-pointer text-sm">⭐ Premium</button>
        </aside>

        {/* Center */}
        <main className="flex-1 min-w-0 max-w-2xl mx-auto w-full space-y-2.5">
          {(rdr.leak?.status === 'ACTIVE' || rdr.blindItem?.status === 'ACTIVE') && (
            <div className="bg-[#2a1a12] border border-[#ff4500]/60 rounded p-3 space-y-2">
              {rdr.leak?.status === 'ACTIVE' && (
                <div>
                  <p className="text-sm font-bold">⚠️ Leak spreading: {rdr.leak.detail}</p>
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {(['CONFIRM', 'DENY', 'SILENT'] as const).map((a) => (
                      <button key={a} onClick={() => actLeak(a)} className="px-3 py-1.5 rounded-full bg-[#ff4500] text-white text-xs font-black cursor-pointer">{a === 'SILENT' ? 'Stay silent' : a[0] + a.slice(1).toLowerCase()}</button>
                    ))}
                  </div>
                </div>
              )}
              {rdr.blindItem?.status === 'ACTIVE' && (
                <div>
                  <p className="text-sm font-bold">👀 Blind item: {rdr.blindItem.text}</p>
                  <div className="flex gap-2 mt-2">
                    <button onClick={() => actBlind('IGNORE')} className="px-3 py-1.5 rounded-full bg-white text-black text-xs font-black cursor-pointer">Ignore (usually right)</button>
                    <button onClick={() => actBlind('RESPOND')} className="px-3 py-1.5 rounded-full border border-[#818384] text-xs font-black cursor-pointer">Respond</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'PREMIUM' && <PremiumPanel state={state} onRefresh={() => setState({ ...SocialsService.getState() })} />}

          {tab === 'PROFILE' && (
            <div className={`${card} p-4 space-y-3`}>
              <div className="flex items-center gap-3">
                <span className="w-16 h-16 rounded-full bg-[#ff8717] grid place-items-center text-white text-2xl font-black">{(player.firstName || 'Y')[0]}</span>
                <div>
                  <h2 className="text-xl font-bold">u/you</h2>
                  <p className="text-xs text-[#818384]">{myName} · {fmtNum(followers)} followers · separate from homepage/X/IG/YT/FB</p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                {[[fmtNum(rdr.karma), 'Post karma'], [String(rdr.awardsReceived + rdr.feed.filter(p => p.isPlayer).reduce((a, p) => a + p.awards, 0)), 'Awards'],
                  [String(rdr.frontPageCount), 'Front pages'], [`${rdr.reputation > 0 ? '+' : ''}${rdr.reputation}`, 'Reputation']].map(([v, l]) => (
                  <div key={l} className="bg-[#272729] rounded p-2.5"><p className="font-black">{v}</p><p className="text-[10px] text-[#818384] font-bold">{l}</p></div>
                ))}
              </div>
              <p className="text-xs text-[#b8babd] bg-[#272729] rounded p-3">💸 {calcRedditPayout().reason}</p>
              <p className="text-xs text-[#818384]">Writer: {rdr.writer ? `${rdr.writer.personality} · ${rdr.writer.postsWritten} posts · ${fmtNum(rdr.writer.karmaEarned)} karma earned` : 'none hired on Reddit'} ·
                Manager: {rdr.manager.managerName} · mod relations {rdr.manager.modRelations}/100 · leaks handled {rdr.manager.leaksHandled}</p>
              <h3 className="font-bold text-sm">Your posts</h3>
              {rdr.feed.filter((p) => p.isPlayer).length === 0 && <p className="text-xs text-[#818384]">Nothing yet. Authentic posts get rewarded; self-promo gets buried.</p>}
              {rdr.feed.filter((p) => p.isPlayer).map((p) => <PostCard key={p.id} p={p} />)}
            </div>
          )}

          {tab === 'SUB' && openSub && (
            <div className={`${card} overflow-hidden`}>
              <div className="h-14" style={{ background: `linear-gradient(90deg, ${openSub.color}, #1a1a1b)` }} />
              <div className="p-3 flex items-start gap-3">
                <img src={openSub.icon} alt="" className="w-14 h-14 rounded-full border-4 border-[#1a1a1b] -mt-8 bg-[#1a1a1b]" />
                <div className="flex-1 min-w-0">
                  <h2 className="text-xl font-bold flex items-center gap-2">{openSub.name} {openSub.locked && <Lock className="w-4 h-4 text-[#818384]" />}</h2>
                  <p className="text-xs text-[#818384]">{fmtNum(openSub.members)} Members · {fmtNum(openSub.onlineNow)} Online</p>
                  <p className="text-[13px] text-[#b8babd] mt-1">{openSub.culture}</p>
                  <p className="text-[11px] text-[#818384] mt-1">Rules: {openSub.rules.join(' · ')} · Mod strictness {openSub.modStrictness}/100</p>
                </div>
                <button onClick={() => actJoin(openSub.id)} className={`px-4 py-1.5 rounded-full text-xs font-black cursor-pointer shrink-0 ${openSub.joined ? 'border border-[#d7dadc]' : 'bg-white text-black'}`}>
                  {openSub.locked ? 'Locked' : openSub.joined ? 'Joined' : 'Join'}
                </button>
              </div>
            </div>
          )}

          {tab === 'POST' && openPost && (
            <div className="space-y-2.5">
              <button onClick={() => setTab(openSubId ? 'SUB' : 'HOME')} className="text-xs font-bold text-[#818384] hover:text-white cursor-pointer flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Back to feed</button>
              <PostCard p={openPost} />
              {rdr.ama && rdr.ama.postId === openPost.id && (
                <div className={`${card} p-3 space-y-3`}>
                  <h3 className="font-bold">🎙️ AMA questions — tough ones top-voted ({rdr.ama.answeredCount}/{rdr.ama.questions.length} answered, {rdr.ama.dodged} dodged)</h3>
                  {rdr.ama.questions.map((q) => (
                    <div key={q.id} className="border-l-2 border-[#343536] pl-3">
                      <p className="text-[11px] text-[#818384]">{q.author} · {fmtNum(q.authorKarma)} karma · ⬆ {fmtNum(q.upvotes)}{q.tough ? ' · 🔥 tough' : ''}</p>
                      <p className="text-sm mt-0.5">{q.text}</p>
                      {q.answered
                        ? <p className="text-xs text-emerald-400 font-bold mt-1">Answered: {q.answered}</p>
                        : <div className="flex gap-2 mt-1.5 flex-wrap">
                            {(['HONEST', 'FUNNY', 'DODGE'] as const).map((s) => (
                              <button key={s} onClick={() => actAnswer(q.id, s)} className={`px-3 py-1 rounded-full text-[11px] font-black cursor-pointer ${s === 'HONEST' ? 'bg-[#ff4500] text-white' : 'border border-[#818384]'}`}>{s[0] + s.slice(1).toLowerCase()}</button>
                            ))}
                          </div>}
                    </div>
                  ))}
                </div>
              )}
              <div className={`${card} p-3`}>
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm">{fmtNum(openPost.commentsCount)} Comments</h3>
                  <div className="flex gap-1">
                    {(['best', 'new'] as const).map((s) => (
                      <button key={s} onClick={() => setCommentSort(s)} className={`px-2.5 py-1 rounded-full text-[11px] font-black cursor-pointer ${commentSort === s ? 'bg-[#272729] text-white' : 'text-[#818384]'}`}>{s === 'best' ? 'Best' : 'New'}</button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  <input value={commentDraft} onChange={(e) => setCommentDraft(e.target.value)} placeholder="Join the conversation" className="flex-1 min-w-0 bg-[#272729] border border-[#343536] rounded-full px-3 py-2 text-sm outline-none focus:border-[#d7dadc]" />
                  <button onClick={() => addComment(openPost.id)} className="px-4 py-2 rounded-full bg-white text-black text-xs font-black cursor-pointer">Comment</button>
                </div>
                <div className="mt-3 space-y-3">
                  {commentsFor(openPost.id).length === 0 && <p className="text-xs text-[#818384]">No comments yet — quiet thread, no invented replies.</p>}
                  {commentsFor(openPost.id).map((c) => (
                    <div key={c.id} style={{ marginLeft: Math.min(c.depth, 4) * 18 }} className="border-l border-[#343536] pl-3">
                      <p className="text-[11px] text-[#818384]"><span className={`font-bold ${c.isPlayer ? 'text-[#ff8717]' : 'text-[#d7dadc]'}`}>{c.authorName}</span> · {fmtNum(c.authorKarma)} karma{c.awards ? ` · 🏅×${c.awards}` : ''}</p>
                      <p className="text-sm mt-0.5">{c.text}</p>
                      <p className="text-[11px] text-[#818384] font-bold mt-1 flex items-center gap-3">
                        <span className="flex items-center gap-1"><ArrowUp className="w-3.5 h-3.5" />{fmtNum(c.score)}<ArrowDown className="w-3.5 h-3.5" /></span>
                        <button onClick={() => { setCommentDraft(`Replying to ${c.authorName}: `); }} className="hover:text-white cursor-pointer">Reply</button>
                        <button onClick={() => flash('Award given — status only, never money.')} className="hover:text-white cursor-pointer">Award</button>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {(tab === 'HOME' || tab === 'POPULAR' || tab === 'SUB') && (
            <>
              {/* Composer */}
              <div className={`${card} p-3 space-y-2`}>
                <div className="flex gap-2">
                  <span className="w-9 h-9 rounded-full bg-[#ff8717] grid place-items-center text-white text-sm font-black shrink-0">{(player.firstName || 'Y')[0]}</span>
                  <input value={titleDraft} onChange={(e) => setTitleDraft(e.target.value)} placeholder="Create Post — title (no spoilers!)" className="flex-1 min-w-0 bg-[#272729] border border-[#343536] rounded px-3 py-2 text-sm outline-none focus:border-[#d7dadc]" />
                </div>
                <textarea value={textDraft} onChange={(e) => setTextDraft(e.target.value)} placeholder="Text (optional) — authenticity wins here" rows={2} className="w-full bg-[#272729] border border-[#343536] rounded px-3 py-2 text-sm outline-none focus:border-[#d7dadc] resize-none" />
                <div className="flex gap-2 flex-wrap items-center">
                  <select value={postSub} onChange={(e) => setPostSub(e.target.value)} className="bg-[#272729] border border-[#343536] rounded-full px-2.5 py-1.5 text-xs font-bold outline-none cursor-pointer">
                    {rdr.subs.filter((s) => !s.locked).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  {([['AUTHENTIC', 'Authentic'], ['DISCUSSION', 'Discussion'], ['SELF_PROMO', 'Self-promo ⚠️']] as const).map(([k, label]) => (
                    <button key={k} onClick={() => setPostKind(k)} className={`px-3 py-1.5 rounded-full text-[11px] font-black cursor-pointer ${postKind === k ? 'bg-white text-black' : 'border border-[#343536] text-[#818384]'}`}>{label}</button>
                  ))}
                  <button onClick={submit} className="ml-auto px-5 py-1.5 rounded-full bg-[#ff4500] text-white text-xs font-black cursor-pointer flex items-center gap-1"><Plus className="w-4 h-4" />Post</button>
                </div>
                <p className="text-[11px] text-[#818384]">Reddit hates self-promo — it gets downvoted or removed. Authentic posts earn karma. No payout, ever: reputation only.</p>
                {canAma && (
                  <button onClick={actAma} className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#ff4500] to-[#ff8717] text-white text-xs font-black cursor-pointer">🎙️ Host an AMA in r/movies — tough questions guaranteed</button>
                )}
                {!canAma && latest && <p className="text-[11px] text-[#818384]">AMA unlocks at {fmtNum(RD_AMA_FAME_XP)} fame XP (you: {fmtNum(player.fameXp || 0)}).</p>}
              </div>

              {/* Sort bar */}
              <div className={`${card} px-3 py-2 flex items-center gap-1`}>
                {([['hot', Flame, 'Hot'], ['new', Clock, 'New'], ['top', TrendingUp, 'Top']] as const).map(([id, Icon, label]) => (
                  <button key={id} onClick={() => setSort(id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black cursor-pointer ${sort === id ? 'bg-[#272729] text-white' : 'text-[#818384] hover:bg-[#272729]'}`}>
                    <Icon className="w-4 h-4" />{label}
                  </button>
                ))}
                <span className="ml-auto text-[11px] text-[#818384] font-bold">{fmtNum(rdr.karma)} karma · rep {rdr.reputation > 0 ? '+' : ''}{rdr.reputation}</span>
              </div>

              {/* Mobile communities */}
              <div className="lg:hidden flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                {rdr.subs.map((s) => (
                  <button key={s.id} onClick={() => openCommunity(s.id)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1a1a1b] border border-[#343536] text-xs font-bold shrink-0 cursor-pointer">
                    <img src={s.icon} alt="" className="w-4 h-4 rounded-full" />{s.name}{s.locked ? ' 🔒' : ''}
                  </button>
                ))}
              </div>

              {tab === 'HOME' ? (
                <div className={`${card} overflow-hidden`}>
                  <FeedSection platform="reddit" playerName={myName}
                    writerName={writerNameFor(state, 'reddit')}
                    playerPosts={(state.playerPosts.Reddit || []).map((p: any) => ({ id: p.id, text: p.text, likes: p.likes, comments: p.comments, shares: p.shares, timestamp: p.timestamp, generatedByWriter: p.generatedByWriter, authorName: p.authorName }))} />
                </div>
              ) : feed.map((p) => <PostCard key={p.id} p={p} />)}
            </>
          )}
        </main>

        {/* Right rail */}
        <aside className="hidden xl:block w-72 shrink-0 space-y-3">
          <div className={`${card} p-3`}>
            <h3 className="text-[11px] font-black tracking-widest text-[#818384]">POPULAR COMMUNITIES</h3>
            <div className="mt-2 space-y-2">
              {[...rdr.subs].sort((a, b) => b.members - a.members).slice(0, 5).map((s) => (
                <div key={s.id} className="flex items-center gap-2">
                  <img src={s.icon} alt="" className="w-8 h-8 rounded-full" />
                  <button onClick={() => openCommunity(s.id)} className="flex-1 min-w-0 text-left cursor-pointer">
                    <span className="block text-sm font-bold truncate hover:underline">{s.name}</span>
                    <span className="block text-[11px] text-[#818384]">{fmtNum(s.members)} Members</span>
                  </button>
                  <button onClick={() => actJoin(s.id)} className={`px-3 py-1 rounded-full text-[11px] font-black cursor-pointer ${s.joined ? 'border border-[#818384]' : 'bg-white text-black'}`}>{s.locked ? '🔒' : s.joined ? 'Joined' : 'Join'}</button>
                </div>
              ))}
            </div>
          </div>
          <div className={`${card} p-3 text-xs space-y-1.5`}>
            <h3 className="text-[11px] font-black tracking-widest text-[#818384]">YOUR STANDING</h3>
            <p>⬆ {fmtNum(rdr.karma)} karma · {fmtNum(followers)} followers</p>
            <p>🔥 {rdr.frontPageCount} front pages · reputation {rdr.reputation > 0 ? '+' : ''}{rdr.reputation}</p>
            <p className="text-[#818384]">No creator payout on Reddit. Buzz lifts reputation and casting perception — never a bank line.</p>
            {rdr.receipts.length > 0 && <p className="text-[#ffb59d]">🧾 {rdr.receipts.length} receipt thread{rdr.receipts.length > 1 ? 's' : ''} on file. Communities remember.</p>}
          </div>
        </aside>
      </div>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-20 bg-[#1a1a1b] border-t border-[#343536] grid grid-cols-5 pb-[env(safe-area-inset-bottom)]">
        {([['HOME', Home, 'Home'], ['POPULAR', Compass, 'Popular']] as const).map(([id, Icon, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`flex flex-col items-center py-2 cursor-pointer ${tab === id ? 'text-white' : 'text-[#818384]'}`}><Icon className="w-5 h-5" /><span className="text-[9px] font-bold">{label}</span></button>
        ))}
        <button onClick={() => { setTab('HOME'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="flex flex-col items-center py-2 cursor-pointer text-[#818384]" aria-label="Create post"><Plus className="w-6 h-6" /><span className="text-[9px] font-bold">Create</span></button>
        <button onClick={() => setShowNotifs(!showNotifs)} className="flex flex-col items-center py-2 cursor-pointer text-[#818384] relative"><Bell className="w-5 h-5" /><span className="text-[9px] font-bold">Inbox</span>
          {unread > 0 && <span className="absolute top-1 right-1/2 translate-x-4 bg-[#ff4500] text-white text-[9px] font-black rounded-full px-1">{unread}</span>}</button>
        <button onClick={() => setTab('PROFILE')} className={`flex flex-col items-center py-2 cursor-pointer ${tab === 'PROFILE' ? 'text-white' : 'text-[#818384]'}`}>
          <span className="w-5 h-5 rounded-full bg-[#ff8717] grid place-items-center text-white text-[10px] font-black">{(player.firstName || 'Y')[0]}</span>
          <span className="text-[9px] font-bold">Profile</span></button>
      </nav>
    </div>
  );
};
