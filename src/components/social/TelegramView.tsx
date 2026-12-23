/**
 * TELEGRAM — real Telegram interface (dark), wired to
 * telegramRealisticService. Chat list left, channel bubbles with
 * reactions/views/forwards, discussion group, paid Stars, scam/spam
 * actions, mobile bottom nav. Event-only persisted feed; no algorithm;
 * views = % of your subscribers. Fans/writer/manager distinct.
 */
import React, { useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { SocialsService, SocialsState } from '../../services/socialsService';
import {
  createTgRealisticState, playerPostTg, votePollTg, reactTg, groupMessageTg,
  respondScam, calmFanWar, cleanSpam, togglePaidPosts, calcTelegramPayout,
  fmtNum, TgPost, TgPostKind, TG_PAID_SUBS_GATE, TG_PREMIUM_SUBS_GATE,
} from '../../services/telegramRealisticService';
import {
  ArrowLeft, Search, Send, Eye, Forward, Bell, Megaphone, Users, Star,
  Shield, Crown, MessageCircle, Lock, Mic, BarChart3, Sparkles, Trash2,
} from 'lucide-react';
import { PremiumPanel, WriterSheet } from './HubPanels';
import { FeedSection, writerNameFor } from './LivingFeed';
import { SocialBankPanel } from './SocialBankPanel';

type Tab = 'CHATS' | 'FEED' | 'CHANNEL' | 'GROUP' | 'BANK' | 'PREMIUM';
const bg = 'bg-[#0e1621]'; const panel = 'bg-[#17212b]'; const bubble = 'bg-[#182533]';
const KINDS: Array<{ id: TgPostKind; label: string; icon: any }> = [
  { id: 'ANNOUNCEMENT', label: 'Post', icon: Megaphone },
  { id: 'VOICE_NOTE', label: 'Voice note', icon: Mic },
  { id: 'POLL', label: 'Poll', icon: BarChart3 },
  { id: 'EXCLUSIVE', label: 'Exclusive', icon: Sparkles },
  { id: 'PAID', label: 'Paid ⭐', icon: Star },
];

export const TelegramView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { player, releasedMovies } = useGame();
  const [state, setState] = useState<SocialsState>(() => SocialsService.getState());
  const [tab, setTab] = useState<Tab>('CHATS');
  const [query, setQuery] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [kind, setKind] = useState<TgPostKind>('ANNOUNCEMENT');
  const [groupDraft, setGroupDraft] = useState('');
  const [openChannelId, setOpenChannelId] = useState<string>('player');
  const [showNotifs, setShowNotifs] = useState(false);

  const tgr = state.telegramRealistic || (state.telegramRealistic = createTgRealisticState());
  const subs = state.followers.Telegram || 0;
  const week = player.dateWeek || 1, year = player.dateYear || 2026;
  const latest = releasedMovies[0];
  const myName = `${player.firstName} ${player.lastName}`;
  const unread = tgr.notifications.filter((n) => !n.read).length;
  const payout = calcTelegramPayout(tgr.starsBalance, subs, (state.premium?.tier || 'none') !== 'none');

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(null), 5500); };
  const save = () => {
    state.telegramChannelSubs = state.followers.Telegram || 0;
    SocialsService.saveState(state); setState({ ...state });
  };
  const applyDelta = (d: number) => {
    if (d) state.followers.Telegram = Math.max(0, (state.followers.Telegram || 0) + d);
  };

  const chats = useMemo(() => {
    const mine = {
      id: 'player', name: `${myName} Official`, handle: '@you', subs,
      avatar: '/assets/telegram/player-channel.svg', verified: true,
      last: tgr.feed.find((p) => p.isPlayer)?.text || 'Your channel — post to your loyal core.',
      unread: 0,
    };
    const group = {
      id: 'group', name: tgr.groupName, handle: 'discussion group', subs: tgr.groupMembers,
      avatar: '/assets/telegram/group.svg', verified: false,
      last: tgr.group.find((m) => !m.removed)?.text || 'Fan discussion group.',
      unread: tgr.spamThisWeek,
    };
    const npcs = tgr.channels.map((c) => ({
      id: c.id, name: c.name, handle: c.handle, subs: c.subscribers,
      avatar: c.avatar, verified: c.verified,
      last: tgr.feed.find((p) => p.channelId === c.id)?.text || c.taste,
      unread: 0,
    }));
    return [mine, group, ...npcs].filter((c) =>
      !query || c.name.toLowerCase().includes(query.toLowerCase()) || c.handle.includes(query.toLowerCase()));
  }, [tgr, subs, query, myName]);

  const channelFeed = useMemo(() =>
    [...tgr.feed].filter((p) => openChannelId === 'player' ? p.isPlayer : p.channelId === openChannelId)
      .reverse(), [tgr.feed, openChannelId]);
  const openChat = chats.find((c) => c.id === openChannelId) || chats[0];

  const post = () => {
    if (SocialsService.playerPostsLeft('telegram') <= 0) {
      flash("You've already posted twice on Telegram this week — END WEEK to post again."); return;
    }
    const text = draft.trim() || (latest
      ? `📣 ${latest.movieTitle} update — you hear it here first.`
      : '📣 Channel announcement — thank you for being here.');
    const res = playerPostTg(tgr, kind, text, subs, week, year, myName);
    if (res.success) { SocialsService.notePlayerPost('telegram'); applyDelta(res.subDelta); setDraft(''); }
    flash(res.message); save();
  };
  const act = (fn: () => { message: string; subDelta?: number }) => {
    const r = fn(); if (r.subDelta) applyDelta(r.subDelta); flash(r.message); save();
  };

  const PostBubble = ({ p }: { p: TgPost }) => (
    <div className={`max-w-[85%] sm:max-w-[70%] ${bubble} rounded-2xl rounded-bl-md px-3 py-2 shadow`}>
      {p.forwardedFrom && <p className="text-[10px] text-sky-400 font-bold">Forwarded from {p.forwardedFrom}</p>}
      <p className="text-[11px] font-black text-sky-400">{p.channelName}
        {p.exclusive && <span className="ml-1 text-amber-300">🔒 exclusive{p.leaked ? ' (leaked!)' : ''}</span>}
        {p.isPaid && <span className="ml-1 text-amber-300">⭐ paid</span>}
      </p>
      <p className="text-[13px] text-white whitespace-pre-wrap leading-snug">{p.text}</p>
      {p.poll && (
        <div className="mt-2 space-y-1">
          {p.poll.options.map((o, i) => {
            const total = p.poll!.votes.reduce((a, b) => a + b, 0);
            const pct = Math.round(p.poll!.votes[i] / Math.max(1, total) * 100);
            return (
              <button key={o} onClick={() => { const r = votePollTg(tgr, p.id, i); flash(r.message); save(); }}
                className="w-full text-left bg-white/5 hover:bg-white/10 rounded-lg px-2 py-1.5 cursor-pointer">
                <span className="flex justify-between text-[11px] text-gray-200"><span>{o}</span><span>{pct}%</span></span>
                <span className="block h-1 rounded bg-white/10 mt-1">
                  <span className="block h-1 rounded bg-sky-500" style={{ width: `${pct}%` }} />
                </span>
              </button>
            );
          })}
          <p className="text-[9px] text-gray-500">{fmtNum(p.poll.votes.reduce((a, b) => a + b, 0))} votes</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1 mt-1.5">
        {p.reactions.map((r) => (
          <button key={r.emoji} onClick={() => { reactTg(tgr, p.id, r.emoji); save(); }}
            className="bg-sky-500/15 hover:bg-sky-500/30 rounded-full px-1.5 py-0.5 text-[10px] text-sky-200 cursor-pointer">
            {r.emoji} {fmtNum(r.count)}
          </button>
        ))}
        <span className="ml-auto flex items-center gap-2 text-[9px] text-gray-500">
          <span className="flex items-center gap-0.5"><Forward className="w-3 h-3" />{fmtNum(p.forwards)}</span>
          <span className="flex items-center gap-0.5"><Eye className="w-3 h-3" />{fmtNum(p.views)}</span>
          <span>wk{p.week}</span>
        </span>
      </div>
    </div>
  );

  const chatList = (
    <div className={`${panel} flex flex-col min-h-0`}>
      <div className="p-2 flex items-center gap-2">
        <button onClick={onBack} className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer" aria-label="Back">
          <ArrowLeft className="w-4 h-4 text-gray-300" />
        </button>
        <div className="flex-1 flex items-center gap-2 bg-[#242f3d] rounded-full px-3 py-1.5">
          <Search className="w-3.5 h-3.5 text-gray-500" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search"
            className="bg-transparent outline-none text-xs text-white w-full placeholder:text-gray-500" />
        </div>
        <button onClick={() => { setShowNotifs(!showNotifs); tgr.notifications.forEach((n) => n.read = true); save(); }}
          className="relative p-1.5 rounded-full hover:bg-white/10 cursor-pointer" aria-label="Notifications">
          <Bell className="w-4 h-4 text-gray-300" />
          {unread > 0 && <span className="absolute -top-0.5 -right-0.5 bg-sky-500 text-white text-[8px] font-black rounded-full px-1">{unread}</span>}
        </button>
        <WriterSheet state={state} platform="telegram" onRefresh={() => setState({ ...SocialsService.getState() })} />
      </div>
      {showNotifs && (
        <div className="mx-2 mb-2 bg-[#242f3d] rounded-xl p-2 space-y-1 max-h-40 overflow-y-auto">
          {tgr.notifications.length === 0 && <p className="text-[11px] text-gray-400">No notifications. Quiet channel, quiet phone.</p>}
          {tgr.notifications.slice(0, 8).map((n) => (
            <p key={n.id} className="text-[11px] text-gray-200">{n.text}</p>
          ))}
        </div>
      )}
      <div className="overflow-y-auto min-h-0">
        {chats.map((c) => (
          <button key={c.id}
            onClick={() => { setOpenChannelId(c.id); setTab(c.id === 'group' ? 'GROUP' : 'CHANNEL'); }}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-left cursor-pointer ${openChannelId === c.id && tab !== 'CHATS' ? 'bg-sky-600/80' : 'hover:bg-white/5'}`}>
            <img src={c.avatar} alt="" className="w-11 h-11 rounded-full shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1 text-[13px] font-bold text-white truncate">
                {c.name}{c.verified && <span className="text-sky-400 text-[10px]">✔</span>}
              </span>
              <span className="block text-[11px] text-gray-400 truncate">{c.last}</span>
              <span className="block text-[9px] text-gray-500">{fmtNum(c.subs)} {c.id === 'group' ? 'members' : 'subscribers'} · {c.handle}</span>
            </span>
            {c.unread > 0 && <span className="bg-sky-500 text-white text-[9px] font-black rounded-full px-1.5 py-0.5">{c.unread}</span>}
          </button>
        ))}
      </div>
      <p className="p-2 text-[9px] text-gray-500">{tgr.audienceNote}</p>
    </div>
  );

  const channelPane = (
    <div className={`${bg} flex flex-col min-h-0 flex-1`}>
      <div className={`${panel} px-3 py-2 flex items-center gap-2.5 border-b border-black/30`}>
        <img src={openChat?.avatar} alt="" className="w-9 h-9 rounded-full" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-white truncate">{openChat?.name}
            {openChat?.verified && <span className="text-sky-400"> ✔</span>}</p>
          <p className="text-[10px] text-gray-400">{fmtNum(openChat?.subs || 0)} subscribers</p>
        </div>
        {openChannelId === 'player' && (
          <span className="text-[9px] text-gray-400 text-right">
            streak {tgr.consistencyStreak}wk<br />premium {fmtNum(tgr.premiumSubs)}
          </span>
        )}
      </div>
      {tgr.scam && (
        <div className="mx-2 mt-2 bg-red-500/15 border border-red-500/40 rounded-xl p-2.5">
          <p className="text-[11px] text-red-200 font-bold">🚨 Impersonator {tgr.scam.fakeHandle} ({fmtNum(tgr.scam.fakeSubs)} subs) scamming fans.</p>
          <div className="flex gap-1.5 mt-1.5">
            {(['REPORT', 'WARN', 'IGNORE'] as const).map((a) => (
              <button key={a} onClick={() => act(() => respondScam(tgr, a, subs, week, year))}
                className="px-2.5 py-1 rounded-lg bg-red-600/80 text-white text-[10px] font-black cursor-pointer">{a}</button>
            ))}
          </div>
        </div>
      )}
      {tgr.fanWarActive && (
        <div className="mx-2 mt-2 bg-amber-500/15 border border-amber-500/40 rounded-xl p-2.5">
          <p className="text-[11px] text-amber-200 font-bold">⚔️ Fan war in the discussion group.</p>
          <div className="flex gap-1.5 mt-1.5">
            <button onClick={() => act(() => calmFanWar(tgr, 'SLOW_MODE', subs))}
              className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-black cursor-pointer">Slow mode + mods</button>
            <button onClick={() => act(() => calmFanWar(tgr, 'LET_COOK', subs))}
              className="px-2.5 py-1 rounded-lg bg-white/10 text-white text-[10px] font-black cursor-pointer">Let them cook 🔥</button>
          </div>
        </div>
      )}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2 min-h-[280px]">
        {channelFeed.length === 0 && (
          <div className="text-center py-10">
            <Megaphone className="w-8 h-8 text-gray-600 mx-auto" />
            <p className="text-xs text-gray-400 mt-2">Quiet channel. No algorithm will save it — post something real.</p>
            <p className="text-[10px] text-gray-500">Views will be a % of your {fmtNum(subs)} subscribers.</p>
          </div>
        )}
        {channelFeed.map((p) => <PostBubble key={p.id} p={p} />)}
      </div>
      {openChannelId === 'player' ? (
        <div className={`${panel} p-2 space-y-1.5`}>
          <div className="flex gap-1 flex-wrap">
            {KINDS.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setKind(id)}
                className={`flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer ${kind === id ? 'bg-sky-600 text-white' : 'bg-white/5 text-gray-300'}`}>
                <Icon className="w-3 h-3" />{label}
                {id === 'PAID' && subs < TG_PAID_SUBS_GATE && <Lock className="w-3 h-3" />}
              </button>
            ))}
            <button onClick={() => act(() => togglePaidPosts(tgr, subs))}
              className="ml-auto px-2 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 cursor-pointer">
              Paid posts {tgr.paidPostsEnabled ? 'ON ⭐' : 'OFF'}
            </button>
          </div>
          <div className="flex items-end gap-2">
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2}
              placeholder={kind === 'POLL' ? 'Poll question for your channel…' : 'Broadcast to your subscribers…'}
              className="flex-1 bg-[#242f3d] rounded-2xl px-3 py-2 text-[13px] text-white outline-none resize-none placeholder:text-gray-500" />
            <button onClick={post} aria-label="Send"
              className="p-2.5 rounded-full bg-sky-600 hover:bg-sky-500 cursor-pointer">
              <Send className="w-4 h-4 text-white" />
            </button>
          </div>
          <p className="text-[9px] text-gray-500">
            Paid posts unlock {fmtNum(TG_PAID_SUBS_GATE)} subs · premium tier {fmtNum(TG_PREMIUM_SUBS_GATE)} subs ·
            Stars ≈ $0.013 each, 20% tax at payout. {payout.reason}
          </p>
        </div>
      ) : (
        <p className="p-2 text-[10px] text-gray-500 text-center">
          {openChat?.name} · {fmtNum(openChat?.subs || 0)} subscribers — big channels forwarding you = subscriber spike.
        </p>
      )}
    </div>
  );

  const groupPane = (
    <div className={`${bg} flex flex-col min-h-0 flex-1`}>
      <div className={`${panel} px-3 py-2 flex items-center gap-2.5 border-b border-black/30`}>
        <img src="/assets/telegram/group.svg" alt="" className="w-9 h-9 rounded-full" />
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-bold text-white">{tgr.groupName}</p>
          <p className="text-[10px] text-gray-400">{fmtNum(tgr.groupMembers)} members · admin lvl {tgr.manager.level} · spam removed {tgr.manager.spamRemoved}</p>
        </div>
        <button onClick={() => act(() => cleanSpam(tgr))}
          className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white/5 text-[10px] font-bold text-gray-200 cursor-pointer">
          <Trash2 className="w-3 h-3" /> Clean spam
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2 min-h-[280px]">
        {tgr.group.length === 0 && (
          <p className="text-center text-xs text-gray-400 py-10">Group is quiet. It wakes up when your channel posts real news.</p>
        )}
        {[...tgr.group].reverse().map((m) => (
          <div key={m.id} className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-3 py-2 shadow ${m.authorKind === 'PLAYER' ? 'bg-[#2b5278] rounded-br-md ml-auto' : `${bubble} rounded-bl-md`}`}>
            <p className={`text-[10px] font-black ${m.authorKind === 'SPAM_BOT' ? 'text-red-400' : m.authorKind === 'MOD' ? 'text-emerald-400' : 'text-sky-400'}`}>
              {m.author}{m.authorKind === 'MOD' ? ' · admin' : ''}
            </p>
            <p className={`text-[13px] leading-snug ${m.removed ? 'text-gray-500 line-through' : 'text-white'}`}>
              {m.removed ? '🚫 Spam removed by admin' : m.text}
            </p>
            {m.reactions > 0 && <p className="text-[9px] text-gray-400 mt-0.5">❤️ {fmtNum(m.reactions)}</p>}
          </div>
        ))}
      </div>
      <div className={`${panel} p-2 flex items-end gap-2`}>
        <input value={groupDraft} onChange={(e) => setGroupDraft(e.target.value)}
          placeholder="Message the group…"
          className="flex-1 bg-[#242f3d] rounded-2xl px-3 py-2.5 text-[13px] text-white outline-none placeholder:text-gray-500" />
        <button aria-label="Send to group" onClick={() => {
          if (!groupDraft.trim()) return;
          const r = groupMessageTg(tgr, groupDraft.trim(), week, year);
          setGroupDraft(''); flash(r.message); save();
        }} className="p-2.5 rounded-full bg-sky-600 hover:bg-sky-500 cursor-pointer">
          <Send className="w-4 h-4 text-white" />
        </button>
      </div>
    </div>
  );

  const bankPane = (
    <div className="p-3 overflow-y-auto space-y-3">
      <SocialBankPanel platform="telegram" accent="cyan" />
      <div className={`${panel} rounded-xl p-3 text-[11px] text-gray-300 space-y-1`}>
        <p className="font-black text-white flex items-center gap-1"><Star className="w-3.5 h-3.5 text-amber-300" /> Stars & premium</p>
        <p>Stars balance: {fmtNum(tgr.starsBalance)} · premium subs: {fmtNum(tgr.premiumSubs)} @ {tgr.premiumPriceStars} Stars</p>
        <p>{payout.reason}</p>
        <p className="text-gray-500">Month-end auto-payout → Telegram Bank → bank transaction line. Never mislabeled as X.</p>
      </div>
    </div>
  );

  return (
    <div className={`${bg} text-white rounded-2xl overflow-hidden select-none`}>
      {msg && <div className="m-2 p-2.5 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-100 text-[11px] font-bold">{msg}</div>}
      <div className="hidden sm:grid grid-cols-[300px_1fr] min-h-[560px] max-h-[720px]">
        {chatList}
        {tab === 'FEED' ? <div className="overflow-y-auto max-h-[720px]"><FeedSection platform="telegram" playerName={myName} writerName={writerNameFor(state, 'telegram')} playerPosts={(state.playerPosts.Telegram || []).map((p: any) => ({ id: p.id, text: p.text, likes: p.likes, comments: p.comments, shares: p.shares, timestamp: p.timestamp, generatedByWriter: p.generatedByWriter, authorName: p.authorName }))} /></div>
          : tab === 'GROUP' ? groupPane
          : tab === 'BANK' ? bankPane
          : tab === 'PREMIUM' ? <div className="p-3 overflow-y-auto"><PremiumPanel state={state} onRefresh={() => setState({ ...SocialsService.getState() })} /></div>
          : channelPane}
      </div>
      <div className="sm:hidden flex flex-col min-h-[560px]">
        {tab === 'CHATS' && chatList}
        {tab === 'FEED' && <FeedSection platform="telegram" playerName={myName} writerName={writerNameFor(state, 'telegram')} playerPosts={(state.playerPosts.Telegram || []).map((p: any) => ({ id: p.id, text: p.text, likes: p.likes, comments: p.comments, shares: p.shares, timestamp: p.timestamp, generatedByWriter: p.generatedByWriter, authorName: p.authorName }))} />}
        {tab === 'CHANNEL' && channelPane}
        {tab === 'GROUP' && groupPane}
        {tab === 'BANK' && bankPane}
        {tab === 'PREMIUM' && <div className="p-3"><PremiumPanel state={state} onRefresh={() => setState({ ...SocialsService.getState() })} /></div>}
      </div>
      <div className={`${panel} grid grid-cols-6 border-t border-black/40 pb-[env(safe-area-inset-bottom)]`}>
        {([['CHATS', MessageCircle, 'Chats'], ['FEED', Sparkles, 'Feed'], ['CHANNEL', Megaphone, 'Channel'], ['GROUP', Users, 'Group'],
          ['BANK', Star, 'Bank'], ['PREMIUM', Crown, 'Premium']] as const).map(([id, Icon, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex flex-col items-center py-2 cursor-pointer ${tab === id ? 'text-sky-400' : 'text-gray-500'}`}>
            <Icon className="w-5 h-5" /><span className="text-[9px] font-bold">{label}</span>
          </button>
        ))}
      </div>
      <p className="px-3 py-1.5 text-[9px] text-gray-600 flex items-center gap-1">
        <Shield className="w-3 h-3" /> Manager: {tgr.manager.managerName} · scams handled {tgr.manager.scamsHandled} · wars calmed {tgr.manager.warsCalmed}
        {tgr.writer ? ` · Writer: ${tgr.writer.personality}` : ''}
      </p>
    </div>
  );
};
