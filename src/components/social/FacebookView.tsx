/**
 * FACEBOOK REALISTIC — older loyal family/groups audience, shares > likes.
 * Event-only persisted feed/groups/comments; no random group feed, no
 * fake 100M-member groups. FB followers separate from homepage/X/IG/YT.
 * Writer = community storyteller; manager = moderator/hoax fighter.
 * Ads gate 10K followers + 600K minutes/60d; Stars live; 20% tax bank lines.
 */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { SocialsService, SocialsState, PremiumService } from '../../services/socialsService';
import { RepresentationService } from '../../services/representationService';
import {
  createFbRealisticState, toggleFbGroup, postToFbGroup, postFbWatch, createFbEvent,
  hostFbLive, respondFbHoax, fbAdsEligibility, watchMinutes60d, fmtNum,
} from '../../services/facebookRealisticService';
import { ArrowLeft, ThumbsUp, MessageCircle, Share, Users, ShoppingBag, Clock, Crown, Image as ImageIcon } from 'lucide-react';
import { PremiumPanel, WriterSheet } from './HubPanels';
import { SocialBankPanel } from './SocialBankPanel';

export const FacebookView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { player, releasedMovies, careerTimeline } = useGame();
  const [state, setState] = useState<SocialsState>(() => SocialsService.getState());
  const [tab, setTab] = useState<'HOME' | 'GROUPS' | 'MARKET' | 'MEMORIES' | 'PREMIUM'>('HOME');
  const [draft, setDraft] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const latest = releasedMovies[0];
  const fbr = state.facebookRealistic || (state.facebookRealistic = createFbRealisticState());
  const followers = state.followers.Facebook || 0;
  const week = player.dateWeek || 1, year = player.dateYear || 2026;
  const mins60 = watchMinutes60d(fbr, week, year);
  const elig = fbAdsEligibility(followers, mins60);
  const tick = PremiumService.tickName(state);

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(null), 4000); };
  const applyDelta = (d: number) => { if (d) state.followers.Facebook = Math.max(0, followers + d); };
  const save = () => { SocialsService.saveState(state); setState({ ...state }); };

  const publish = () => {
    if (SocialsService.playerPostsLeft('facebook') <= 0) return flash("You've posted twice on Facebook this week — END WEEK to post again.");
    const text = draft.trim() || (latest ? `Family, '${latest.movieTitle}' — thank you for standing with me ❤️` : 'Family first, always ❤️');
    state.facebookPosts = state.facebookPosts || [];
    state.facebookPosts.unshift({ id: `fb_${Date.now()}`, authorName: `${player.firstName} ${player.lastName}`,
      authorHandle: '', authorAvatar: player.avatarUrl, platform: 'Facebook', tab: 'PLAYER_FEED', text,
      likes: 0, comments: 0, retweets: 0, shares: 0, timestamp: 'Just now', isPlayer: true, isNpc: false, sentiment: 'Positive' } as any);
    SocialsService.notePlayerPost('facebook'); save(); setDraft('');
    flash('Posted to your Page! Shares land on End Week — aunties carry it.');
  };
  const actWatch = () => { const r = postFbWatch(fbr, followers, 70, true, week, year); applyDelta(r.followerDelta); save();
    flash(`▶ Watch/Reel: ${fmtNum(r.views)} views, ${fmtNum(r.watchMinutes)} minutes. 60-day: ${fmtNum(r.minutes60d)}/600K. ${r.eligibility.reason}`); };
  const actLive = () => { const r = hostFbLive(fbr, followers, week, year); applyDelta(r.followerDelta);
    SocialsService.creditBankEarnings('facebook', r.revenue); save(); flash(r.message); };
  const actEvent = () => { const r = createFbEvent(fbr, latest ? `${latest.movieTitle} Premiere Night` : 'Fan Meetup', latest ? 'PREMIERE' : 'MEETUP', followers, week, year);
    applyDelta(r.followerDelta); save(); flash(`📅 Event: ${fmtNum(r.event.rsvps)} going, ${fmtNum(r.event.interested)} interested.`); };
  const actHoax = (a: 'DEBUNK' | 'IGNORE') => { const r = respondFbHoax(fbr, a, followers, week, year); applyDelta(r.followerDelta); save(); flash(r.message); };

  const BottomNav = (
    <div className="grid grid-cols-5 gap-1 pt-2 border-t border-white/10">
      {([['HOME', ThumbsUp], ['GROUPS', Users], ['MARKET', ShoppingBag], ['MEMORIES', Clock], ['PREMIUM', Crown]] as const).map(([id, Icon]) => (
        <button key={id} onClick={() => setTab(id)} className={`flex flex-col items-center py-1.5 rounded-xl cursor-pointer ${tab === id ? 'text-sky-400' : 'text-gray-500 hover:text-white'}`}>
          <Icon className="w-4 h-4" /><span className="text-[8px] font-black">{id}</span>
        </button>))}
    </div>);

  return (
    <div className="space-y-4 text-white select-none pb-14">
      {msg && <div className="p-2.5 rounded-2xl bg-amber-500/20 border border-amber-400 text-amber-200 text-[11px] font-bold">{msg}</div>}
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer"><ArrowLeft className="w-4 h-4" /> Back</button>
        <span className="text-sm font-black">📘 Facebook {fbr.verified && <span className="text-sky-400">✓</span>}</span>
        <WriterSheet state={state} platform="facebook" onRefresh={() => setState({ ...SocialsService.getState() })} />
      </div>

      <div className="p-3 rounded-2xl bg-black/50 border border-sky-500/30 text-[11px] space-y-1">
        <p><strong>{fmtNum(followers)}</strong> page followers — your older, loyal family audience. Separate from homepage fans & X/IG/YT.</p>
        <p className="text-gray-400">In-stream ads: {elig.eligible ? '✅ eligible' : `🔒 ${elig.reason}`} · Watch {fmtNum(mins60)}/600K min (60d) · Strikes {fbr.strikes}</p>
        <p className="text-gray-400">Writer: {fbr.writer ? `${fbr.writer.personality} storyteller` : 'hire one — community storyteller, not X clapbacks'} · Manager: {fbr.manager.managerName} (moderates groups, fights hoaxes)</p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          <button onClick={actWatch} className="px-3 py-1.5 rounded-lg bg-sky-600 text-[10px] font-black cursor-pointer">▶ Watch / Reel</button>
          <button onClick={actLive} className="px-3 py-1.5 rounded-lg bg-rose-600 text-[10px] font-black cursor-pointer">🔴 Live + Stars ⭐</button>
          <button onClick={actEvent} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-[10px] font-black cursor-pointer">📅 Event RSVP</button>
        </div>
      </div>

      {fbr.hoax?.status === 'ACTIVE' && (
        <div className="p-3 rounded-2xl bg-red-500/15 border border-red-400/50 text-[11px] space-y-2">
          <p>⚠️ <strong>Fake news:</strong> {fbr.hoax.headline} ({fmtNum(fbr.hoax.shares)} shares)</p>
          <div className="flex gap-2">
            <button onClick={() => actHoax('DEBUNK')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-[10px] font-black cursor-pointer">Debunk with proof</button>
            <button onClick={() => actHoax('IGNORE')} className="px-3 py-1.5 rounded-lg bg-white/10 text-[10px] font-black cursor-pointer">Ignore</button>
          </div>
        </div>)}

      {fbr.notifications.length > 0 && tab === 'HOME' && (
        <div className="space-y-1">{fbr.notifications.slice(0, 3).map((n) => (
          <p key={n.id} className="text-[10px] text-gray-300 bg-black/40 border border-white/10 rounded-xl px-3 py-2">🔔 {n.text}</p>))}</div>)}

      {tab === 'HOME' && (<>
        <div className="p-3 rounded-2xl bg-black/50 border border-white/10 space-y-2">
          <div className="flex items-center gap-2">
            <img src={player.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover" />
            <span className="text-xs font-black">{player.firstName} {player.lastName} {tick !== 'NONE' && <span className="text-sky-400">✓</span>}</span>
          </div>
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} placeholder="What's on your mind, family?" className="w-full bg-transparent text-xs outline-none placeholder-gray-500 resize-none" />
          <div className="flex items-center justify-between"><ImageIcon className="w-4 h-4 text-gray-500" />
            <button onClick={publish} className="px-4 py-1.5 rounded-xl bg-sky-600 text-[10px] font-black cursor-pointer">Post</button></div>
        </div>

        {(state.facebookPosts || []).slice(0, 5).map((p: any) => (
          <div key={p.id} className="rounded-2xl bg-black/50 border border-white/10 p-3">
            <p className="text-xs font-black">{p.authorName}</p><p className="text-xs text-gray-200 mt-1">{p.text}</p>
            <p className="text-[9px] text-gray-500 mt-1">{p.timestamp} · engagement lands End Week</p>
          </div>))}

        {fbr.feed.length === 0 && <p className="text-center text-xs text-gray-500 py-8">Quiet feed. Real events — premieres, awards, family moments — bring the aunties. Nothing invented.</p>}
        {fbr.feed.slice(0, 20).map((p) => (
          <div key={p.id} className="rounded-2xl bg-black/50 border border-white/10 overflow-hidden">
            <div className="flex items-center gap-2 p-2.5">
              <img src={p.authorAvatar} alt="" className="w-8 h-8 rounded-full object-cover" />
              <div><p className="text-xs font-black">{p.authorName} {p.badge !== 'NONE' && <span className="text-sky-400">✓</span>}</p>
              <p className="text-[9px] text-gray-500">{fmtNum(p.authorFollowers)} {p.kind === 'GROUP' ? 'members' : 'followers'} · W{p.week} {p.year}{p.groupName ? ` · ${p.groupName}` : ''}</p></div>
              {p.shareExploded && <span className="ml-auto text-[9px] font-black text-amber-300">🔁 SHARE EXPLOSION</span>}
            </div>
            <img src={p.image} alt="" className="w-full h-36 object-cover" />
            <p className="px-3 py-2 text-xs text-gray-200">{p.text}</p>
            <div className="flex items-center justify-between px-3 py-2 border-t border-white/5 text-[10px] text-gray-400">
              <span>👍❤️😂 {fmtNum(p.reactions)}</span>
              <span className="flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" /> {fmtNum(p.commentsCount)}</span>
              <span className="flex items-center gap-1 font-black text-sky-300"><Share className="w-3.5 h-3.5" /> {fmtNum(p.shares)} shares</span>
            </div>
            {(fbr.comments[p.id] || []).slice(0, 3).map((c) => (
              <p key={c.id} className="px-3 pb-2 text-[10px] text-gray-400"><strong className="text-gray-200">{c.authorName}</strong>{c.pinned ? ' 📌' : ''} · {c.text} <span className="text-gray-600">({fmtNum(c.likes)})</span></p>))}
          </div>))}
      </>)}

      {tab === 'GROUPS' && (
        <div className="space-y-2">
          <h3 className="text-xs font-black uppercase text-gray-300">Groups — real members, real admins</h3>
          {fbr.groups.map((g) => (
            <div key={g.id} className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <div><p className="text-xs font-black">{g.name}</p>
                <p className="text-[9px] text-gray-500">{fmtNum(g.members)} members · Admin {g.adminName} · strictness {g.adminStrictness} · drama {g.drama}</p></div>
                <button onClick={() => { const r = toggleFbGroup(fbr, g.id); save(); flash(r.message); }}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${g.joined ? 'bg-white/10 border border-white/20' : 'bg-sky-600'}`}>
                  {g.joined ? '✓ Joined' : 'Join'}</button>
              </div>
              {g.joined && <button onClick={() => { const r = postToFbGroup(fbr, g.id, followers, true, week, year); applyDelta(r.followerDelta); save(); flash(r.message); }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600/80 text-[10px] font-black cursor-pointer">Post family update to group</button>}
            </div>))}
          {fbr.events.length > 0 && <div className="space-y-1"><h4 className="text-[10px] font-black uppercase text-gray-400">Events</h4>
            {fbr.events.slice(0, 5).map((e) => <p key={e.id} className="text-[11px] bg-black/40 border border-white/10 rounded-xl px-3 py-2">📅 {e.title} — {fmtNum(e.rsvps)} going · {fmtNum(e.interested)} interested</p>)}</div>}
        </div>)}

      {tab === 'MARKET' && (
        <div className="space-y-2"><h3 className="text-xs font-black uppercase text-gray-300">Marketplace (your real merch)</h3>
          {(() => { const merch = (RepresentationService.getState() as any)?.merchandise || []; return merch.length ? (
            <div className="grid grid-cols-2 gap-2">{merch.slice(0, 8).map((m: any) => (
              <div key={m.id || m.name} className="p-3 rounded-2xl bg-black/40 border border-white/10">
                <p className="text-xs font-black">{m.name}</p><p className="text-[10px] text-emerald-400">${m.sellingPrice?.toLocaleString() || 0}</p>
                <p className="text-[9px] text-gray-500">{m.totalSold || 0} sold</p></div>))}</div>
          ) : <p className="text-[11px] text-gray-500 bg-black/40 border border-white/10 p-3 rounded-2xl">Create merchandise in Representation — it'll show here. No fake listings.</p>; })()}
        </div>)}

      {tab === 'MEMORIES' && (
        <div className="space-y-2"><h3 className="text-xs font-black uppercase text-gray-300 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-amber-400" /> Memories</h3>
          {(careerTimeline || []).slice(0, 5).length === 0 && <p className="text-[11px] text-gray-500 bg-black/40 border border-white/10 p-3 rounded-2xl">Memories appear as your career happens.</p>}
          {(careerTimeline || []).slice(0, 5).map((m: any) => (
            <div key={m.id} className="p-3 rounded-2xl bg-black/40 border border-white/10">
              <p className="text-[9px] text-gray-500 uppercase font-bold">{m.category} · W{m.week} {m.year}</p>
              <p className="text-xs font-black mt-0.5">{m.title}</p><p className="text-[10px] text-gray-400">{m.description}</p></div>))}
        </div>)}

      <div className="px-3 sm:px-4 pb-2"><SocialBankPanel platform="facebook" accent="orange" /></div>
      <p className="text-[9px] text-gray-500 px-3">Ads gate: 10,000 followers + 600,000 minutes viewed/60 days. Stars pay into Facebook Bank. 20% creator tax, clears 1–2 weeks as a bank line.</p>
      {tab === 'PREMIUM' && <PremiumPanel state={state} onRefresh={() => setState({ ...SocialsService.getState() })} />}
      {BottomNav}
    </div>
  );
};
