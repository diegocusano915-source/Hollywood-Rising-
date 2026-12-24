/**
 * HOLLYWOOD RISING — Roadmap 4 #1 Player Website ✨🌐
 * Public site (bio/films/gallery/merch/tickets/fan club/booking + posts)
 * and a player-only Admin dashboard: users, visitors, traction, income,
 * brand ad pitches (small/big/bigger) to negotiate. Offline simulation.
 */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import type { RepresentationFullState, WebsitePostKind } from '../../types/representation';
import { RepresentationService } from '../../services/representationService';
import {
  ensureWebsite, launchWebsite, publishPost, negotiatePitch, acceptPitch, declinePitch,
  answerBooking, LAUNCH_COSTS, HOSTING_WEEKLY, AD_SIZE_GATES, AD_SIZE_LABEL, fmtCount,
} from '../../services/playerWebsiteEngine';
import { Globe, ArrowLeft, Film, Award, Eye, Sparkles, DollarSign, Users, BarChart3, Megaphone, PenLine, Ticket, ShoppingBag, Heart, Handshake, Camera } from 'lucide-react';

interface Props { representationState: RepresentationFullState; onRefresh: () => void; onBack: () => void; }
type Tab = 'SITE' | 'POSTS' | 'ADMIN' | 'ADS';
const money = (n: number) => `$${Math.round(n).toLocaleString()}`;
const POST_KINDS: Array<{ kind: WebsitePostKind; label: string }> = [
  { kind: 'NEWS', label: '📰 News' }, { kind: 'PHOTO', label: '📸 Photo' }, { kind: 'VIDEO', label: '🎬 Video' },
  { kind: 'TICKETS', label: '🎟️ Tickets' }, { kind: 'MERCH', label: '🛍️ Merch' }, { kind: 'FANCLUB', label: '💌 Fan Club' },
];

export const OfficialWebsiteView: React.FC<Props> = ({ representationState, onRefresh, onBack }) => {
  const { player, bookedProjects, releasedMovies, persistNow } = useGame();
  const website = ensureWebsite(representationState.website);
  const [tab, setTab] = useState<Tab>('SITE');
  const [domainInput, setDomainInput] = useState('');
  const [designTier, setDesignTier] = useState<'Basic' | 'Sleek Modern' | 'Custom Luxury Portal'>('Sleek Modern');
  const [postKind, setPostKind] = useState<WebsitePostKind>('NEWS');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const absWeek = (player.dateYear || 2026) * 52 + (player.dateWeek || 1);
  const say = (m: string) => { setFeedback(m); setTimeout(() => setFeedback(null), 4500); };
  const mutate = (fn: (st: RepresentationFullState) => void) => {
    const st = RepresentationService.getState(); ensureWebsite(st.website); fn(st);
    RepresentationService.saveState(st); persistNow(); onRefresh();
  };

  const handleLaunch = () => {
    const cost = LAUNCH_COSTS[designTier];
    if (player.money < cost) { say(`Launching ${designTier} costs ${money(cost)} — not enough cash.`); return; }
    player.money -= cost;
    mutate((st) => {
      st.website = launchWebsite(domainInput || `${player.firstName}${player.lastName}`, designTier, player.dateWeek, player.dateYear, player.firstName);
      st.reputation.publicReputation = Math.min(100, st.reputation.publicReputation + 5);
    });
    say('🌐 Your website is live! Post something and watch visitors arrive each week.');
  };

  const pendingPitches = (website.adPitches || []).filter((p) => p.status === 'PENDING');
  const activeAds = (website.adPitches || []).filter((p) => p.status === 'ACTIVE');
  const pendingBookings = (website.bookingInquiries || []).filter((b) => b.status === 'PENDING');
  const maxHist = Math.max(1, ...(website.visitsHistory || [1]));

  return (
    <div className="space-y-4 text-white select-none pb-12">
      <div className="flex items-center justify-between bg-black/60 p-4 rounded-2xl border border-amber-400/30 backdrop-blur-md">
        <button onClick={onBack} className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer">
          <ArrowLeft className="w-4 h-4" /><span>Back</span>
        </button>
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-amber-300" />
          <h2 className="text-sm font-black uppercase tracking-wider">✨ Player Website</h2>
        </div>
      </div>
      {feedback && <div className="p-3 rounded-2xl bg-amber-400/15 border border-amber-300/40 text-xs font-bold text-amber-100">{feedback}</div>}

      {!website.isLaunched ? (
        <div className="p-6 rounded-3xl border border-amber-300/40 bg-[radial-gradient(circle_at_top,rgba(250,204,21,0.25),transparent_45%),linear-gradient(180deg,#1c1403,#020617)] text-center space-y-4 max-w-xl mx-auto shadow-[0_0_40px_rgba(250,204,21,0.25)]">
          <div className="text-5xl">🌐👑</div>
          <h3 className="text-xl font-black">Launch Your Official Website</h3>
          <p className="text-xs text-amber-100/80">
            Your own site inside the game — bio, films, gallery, merch shop, tickets, fan club and booking page.
            You post, visitors come (simulated offline from your fame, fans and posts), brands pitch ad space,
            and every dollar lands in your bank. You get a private Admin dashboard: users, visitors, traction, income.
          </p>
          <div className="space-y-3 text-left">
            <div>
              <label className="block text-xs font-bold text-gray-300 mb-1">Domain</label>
              <div className="flex items-center gap-1 text-xs">
                <span className="text-gray-400 font-bold">www.</span>
                <input type="text" placeholder={`${player.firstName.toLowerCase()}${player.lastName.toLowerCase()}`}
                  value={domainInput} onChange={(e) => setDomainInput(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-black/50 border border-white/20 text-white outline-none focus:border-amber-300" />
                <span className="text-gray-400 font-bold">.com</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-300 mb-1">Design Tier (better design = more visitors)</label>
              <select value={designTier} onChange={(e) => setDesignTier(e.target.value as any)}
                className="w-full px-4 py-2.5 rounded-xl bg-black/50 border border-white/20 text-white text-xs outline-none">
                <option value="Basic">Basic Template — {money(LAUNCH_COSTS.Basic)} + {money(HOSTING_WEEKLY.Basic)}/wk hosting</option>
                <option value="Sleek Modern">Sleek Hollywood Modern — {money(LAUNCH_COSTS['Sleek Modern'])} + {money(HOSTING_WEEKLY['Sleek Modern'])}/wk</option>
                <option value="Custom Luxury Portal">Custom Luxury Portal ✨ — {money(LAUNCH_COSTS['Custom Luxury Portal'])} + {money(HOSTING_WEEKLY['Custom Luxury Portal'])}/wk</option>
              </select>
            </div>
            <button onClick={handleLaunch} className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-600 text-black font-black text-xs shadow-xl hover:scale-[1.02] cursor-pointer">
              🚀 LAUNCH WEBSITE — {money(LAUNCH_COSTS[designTier])}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-2">
            {([['SITE', '🌐 Public Site'], ['POSTS', '✍️ Posts'], ['ADMIN', '📊 Admin'], ['ADS', `📺 Ads${pendingPitches.length ? ` (${pendingPitches.length})` : ''}`]] as Array<[Tab, string]>).map(([t, label]) => (
              <button key={t} onClick={() => setTab(t)}
                className={`py-2.5 rounded-2xl text-[11px] font-black cursor-pointer ${tab === t ? 'bg-gradient-to-r from-amber-400 to-yellow-600 text-black' : 'bg-black/50 text-gray-300 border border-white/10'}`}>
                {label}
              </button>
            ))}
          </div>

          {tab === 'SITE' && (
            <div className="rounded-3xl border border-amber-300/40 overflow-hidden shadow-[0_0_40px_rgba(250,204,21,0.2)] bg-[radial-gradient(circle_at_top,rgba(250,204,21,0.22),transparent_40%),linear-gradient(180deg,#111827,#020617)]">
              <div className="flex items-center justify-between px-4 py-2.5 bg-black/70 border-b border-white/10 text-[11px]">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /></span>
                <span className="px-3 py-1 rounded-xl bg-white/10 text-amber-200 font-mono flex items-center gap-1"><Globe className="w-3 h-3" />{website.domainName}</span>
                <span className="text-emerald-300 font-bold flex items-center gap-1"><Eye className="w-3.5 h-3.5" />{fmtCount(website.weeklyVisitors)}/wk</span>
              </div>
              {activeAds.filter((a) => a.size === 'BIGGER').map((a) => (
                <div key={a.id} className="px-4 py-2 bg-gradient-to-r from-rose-600 to-amber-500 text-center text-[11px] font-black">✨ {a.brand} — {a.placement} ✨</div>
              ))}
              <div className="p-5 space-y-4">
                <div className="flex items-center gap-4">
                  <img src={player.avatarUrl} alt={player.firstName} className="w-20 h-20 rounded-full object-cover border-2 border-amber-300 shadow-[0_0_25px_rgba(250,204,21,0.5)]" />
                  <div>
                    <h3 className="text-2xl font-black">{player.firstName} {player.lastName} 👑</h3>
                    <p className="text-xs text-amber-200 font-bold">{website.tagline}</p>
                    <p className="text-[11px] text-gray-300">{fmtCount(player.fans || 0)} fans · {player.awardsWon} awards · {website.designTier}</p>
                  </div>
                </div>
                {website.sections?.bio && (
                  <p className="text-xs text-gray-200 bg-white/5 border border-white/10 rounded-2xl p-3">
                    {website.bioText || `${player.firstName} ${player.lastName} — ${player.personality} talent from ${player.country}. ${releasedMovies.length ? `${releasedMovies.length} released film${releasedMovies.length > 1 ? 's' : ''} and counting.` : 'The journey is just beginning — watch this space.'}`}
                  </p>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  {website.sections?.films && <div className="p-3 rounded-2xl bg-black/40 border border-white/10"><Film className="w-4 h-4 text-amber-300" /><b className="block mt-1">Films</b><span className="text-gray-300">{releasedMovies.length} released{releasedMovies[0] ? ` · latest “${releasedMovies[0].movieTitle}”` : ''}{bookedProjects.length ? ` · ${bookedProjects.length} upcoming` : ''}</span></div>}
                  {website.sections?.gallery && <div className="p-3 rounded-2xl bg-black/40 border border-white/10"><Camera className="w-4 h-4 text-rose-300" /><b className="block mt-1">Gallery</b><span className="text-gray-300">{representationState.mediaGallery.length ? `${representationState.mediaGallery.length} earned photos` : 'Earn photos from premieres & awards'}</span></div>}
                  {website.sections?.merch && <div className="p-3 rounded-2xl bg-black/40 border border-white/10"><ShoppingBag className="w-4 h-4 text-purple-300" /><b className="block mt-1">Merch Shop</b><span className="text-gray-300">{representationState.merchandise.length ? representationState.merchandise.slice(0, 2).map((m) => m.name).join(' · ') : 'Create merch in Representation → Merchandise'}</span></div>}
                  {website.sections?.tickets && <div className="p-3 rounded-2xl bg-black/40 border border-white/10"><Ticket className="w-4 h-4 text-sky-300" /><b className="block mt-1">Tickets</b><span className="text-gray-300">{releasedMovies.some((m) => m.inCinemas) ? 'Now showing — book seats here' : 'No film in cinemas right now'}</span></div>}
                  {website.sections?.fanClub && <div className="p-3 rounded-2xl bg-black/40 border border-white/10"><Heart className="w-4 h-4 text-rose-400" /><b className="block mt-1">Fan Club</b><span className="text-gray-300">{representationState.fanClub.isCreated ? `${fmtCount(representationState.fanClub.membersCount)} members` : 'Join the official fan club'}</span></div>}
                  {website.sections?.booking && <div className="p-3 rounded-2xl bg-black/40 border border-white/10"><Handshake className="w-4 h-4 text-emerald-300" /><b className="block mt-1">Booking</b><span className="text-gray-300">{pendingBookings.length ? `${pendingBookings.length} inquiry waiting in Admin` : 'Appearances & events — inquire here'}</span></div>}
                </div>
                {activeAds.filter((a) => a.size !== 'BIGGER').length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {activeAds.filter((a) => a.size !== 'BIGGER').map((a) => (
                      <div key={a.id} className="p-2.5 rounded-xl bg-gradient-to-r from-indigo-600/60 to-rose-600/60 border border-white/20 text-center text-[11px] font-black">📺 {a.brand}<span className="block text-[9px] font-bold text-white/80">{AD_SIZE_LABEL[a.size]} · {a.weeksLeft} wks left</span></div>
                    ))}
                  </div>
                )}
                <div>
                  <h4 className="text-xs font-black uppercase tracking-widest text-amber-200 mb-2">📰 Latest Posts</h4>
                  {(website.posts || []).length === 0
                    ? <p className="text-xs text-gray-400">No posts yet — publish in the Posts tab. Fresh posts pull visitors.</p>
                    : (website.posts || []).slice(0, 6).map((p) => (
                      <div key={p.id} className="p-3 rounded-2xl bg-black/40 border border-white/10 mb-2">
                        <b className="text-xs">{POST_KINDS.find((k) => k.kind === p.kind)?.label} · {p.title}</b>
                        {p.body && <p className="text-[11px] text-gray-300 mt-0.5">{p.body}</p>}
                        <p className="text-[10px] text-gray-500 mt-1">👁 {fmtCount(p.views)} views · ❤️ {fmtCount(p.likes)} · 💬 {fmtCount(p.comments)}</p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'POSTS' && (
            <div className="space-y-3">
              <div className="p-4 rounded-3xl bg-black/60 border border-amber-300/30 space-y-3">
                <h3 className="text-sm font-black flex items-center gap-2"><PenLine className="w-4 h-4 text-amber-300" /> Publish to {website.domainName}</h3>
                <div className="flex flex-wrap gap-1.5">
                  {POST_KINDS.map(({ kind, label }) => (
                    <button key={kind} onClick={() => setPostKind(kind)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${postKind === kind ? 'bg-amber-400 text-black' : 'bg-white/10 text-gray-300'}`}>{label}</button>
                  ))}
                </div>
                <input value={postTitle} onChange={(e) => setPostTitle(e.target.value)} placeholder="Post title — e.g. New film announcement!"
                  className="w-full px-3 py-2.5 rounded-xl bg-black/50 border border-white/20 text-xs outline-none focus:border-amber-300" />
                <textarea value={postBody} onChange={(e) => setPostBody(e.target.value)} rows={3} placeholder="Tell your visitors…"
                  className="w-full px-3 py-2.5 rounded-xl bg-black/50 border border-white/20 text-xs outline-none focus:border-amber-300" />
                <button disabled={!postTitle.trim()} onClick={() => {
                  mutate((st) => { publishPost(st.website, postKind, postTitle, postBody, absWeek); });
                  setPostTitle(''); setPostBody(''); say('✍️ Posted! Fresh posts boost this week’s visitors.');
                }} className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-600 text-black font-black text-xs disabled:opacity-40 cursor-pointer">🚀 PUBLISH POST</button>
                <p className="text-[10px] text-gray-500">Fresh posts = +traction. No post for 4+ weeks and traffic decays.</p>
              </div>
              {(website.posts || []).map((p) => (
                <div key={p.id} className="p-3 rounded-2xl bg-black/50 border border-white/10">
                  <b className="text-xs">{POST_KINDS.find((k) => k.kind === p.kind)?.label} · {p.title}</b>
                  <p className="text-[10px] text-gray-400">👁 {fmtCount(p.views)} · ❤️ {fmtCount(p.likes)} · 💬 {fmtCount(p.comments)}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'ADMIN' && (
            <div className="space-y-3">
              <div className="p-4 rounded-3xl bg-[radial-gradient(circle_at_top,rgba(250,204,21,0.2),transparent_45%),linear-gradient(180deg,#111827,#020617)] border border-amber-300/40">
                <h3 className="text-sm font-black flex items-center gap-2"><BarChart3 className="w-4 h-4 text-amber-300" /> Admin Dashboard <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-400 text-black">ONLY YOU SEE THIS</span></h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3 text-center">
                  <div className="p-3 rounded-2xl bg-black/50 border border-white/10"><Eye className="w-4 h-4 mx-auto text-sky-300" /><b className="block text-base">{fmtCount(website.weeklyVisitors)}</b><span className="text-[9px] text-gray-400 uppercase font-bold">Visitors / wk</span></div>
                  <div className="p-3 rounded-2xl bg-black/50 border border-white/10"><Users className="w-4 h-4 mx-auto text-emerald-300" /><b className="block text-base">{fmtCount(website.registeredUsers || 0)}</b><span className="text-[9px] text-gray-400 uppercase font-bold">Registered users</span></div>
                  <div className="p-3 rounded-2xl bg-black/50 border border-white/10"><DollarSign className="w-4 h-4 mx-auto text-amber-300" /><b className="block text-base">{money(website.weeklyIncome || 0)}</b><span className="text-[9px] text-gray-400 uppercase font-bold">Income / wk</span></div>
                  <div className="p-3 rounded-2xl bg-black/50 border border-white/10"><Sparkles className="w-4 h-4 mx-auto text-rose-300" /><b className="block text-base">{money(website.totalIncome || 0)}</b><span className="text-[9px] text-gray-400 uppercase font-bold">Lifetime income</span></div>
                </div>
                <p className="text-[11px] text-gray-300 mt-3">
                  👁 {fmtCount(website.totalVisitors || 0)} total visitors · 📄 {fmtCount(website.weeklyPageviews || 0)} pageviews/wk ·
                  🆕 {fmtCount(website.weeklyUsers || 0)} new users/wk · ↩️ bounce {website.bounceRate ?? '—'}% ·
                  🏠 hosting {money(HOSTING_WEEKLY[website.designTier])}/wk
                </p>
                {(website.visitsHistory || []).length > 1 && (
                  <div className="flex items-end gap-1 h-20 mt-3">
                    {(website.visitsHistory || []).map((v, i) => (
                      <div key={i} title={`${v.toLocaleString()} visitors`} className="flex-1 rounded-t-md bg-gradient-to-t from-amber-600 to-yellow-300" style={{ height: `${Math.max(6, (v / maxHist) * 100)}%` }} />
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 mt-3 text-[11px]">
                  <div className="p-3 rounded-2xl bg-black/50 border border-white/10">
                    <b className="text-amber-200">Last week income</b>
                    <p className="text-gray-300 mt-1">House ads {money(website.lastIncome?.houseAds || 0)} · Brand ads {money(website.lastIncome?.brandAds || 0)}<br />Merch {money(website.lastIncome?.merch || 0)} · Tickets {money(website.lastIncome?.tickets || 0)} · Fan club {money(website.lastIncome?.fanClub || 0)}</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-black/50 border border-white/10">
                    <b className="text-amber-200">Monetization</b>
                    <div className="flex gap-1.5 mt-2">
                      <button onClick={() => mutate((st) => { st.website.adEnabled = !st.website.adEnabled; })} className={`flex-1 py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${website.adEnabled ? 'bg-emerald-500 text-black' : 'bg-white/10 text-gray-300'}`}>📺 House Ads {website.adEnabled ? 'ON' : 'OFF'}</button>
                      <button onClick={() => mutate((st) => { st.website.merchEnabled = !st.website.merchEnabled; })} className={`flex-1 py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${website.merchEnabled ? 'bg-emerald-500 text-black' : 'bg-white/10 text-gray-300'}`}>🛍 Merch {website.merchEnabled ? 'ON' : 'OFF'}</button>
                    </div>
                    <p className="text-gray-500 text-[9px] mt-1">Boost Lv {website.boostLevel || 0}/5 · {([1, 2, 3, 4, 5] as const).map((lv) => (
                      <button key={lv} disabled={(website.boostLevel || 0) >= lv} onClick={() => {
                        const cost = lv * 25000;
                        if (player.money < cost) { say(`Boost Lv${lv} costs ${money(cost)}.`); return; }
                        player.money -= cost; mutate((st) => { st.website.boostLevel = lv; }); say(`🚀 Visitor boost Lv${lv} active (+40% per level).`);
                      }} className="underline disabled:no-underline disabled:opacity-40 cursor-pointer mr-1">Lv{lv} {money(lv * 25000)}</button>
                    ))}</p>
                  </div>
                </div>
              </div>
              {pendingBookings.length > 0 && (
                <div className="p-4 rounded-3xl bg-black/60 border border-emerald-400/30 space-y-2">
                  <h4 className="text-xs font-black uppercase tracking-widest text-emerald-300">🤝 Booking Inquiries</h4>
                  {pendingBookings.map((b) => (
                    <div key={b.id} className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-black/40 border border-white/10 text-xs">
                      <span><b>{b.from}</b> — {b.kind}<span className="block text-emerald-300 font-black">{money(b.fee)}</span></span>
                      <span className="flex gap-1.5 shrink-0">
                        <button onClick={() => { let fee = 0; mutate((st) => { fee = answerBooking(st.website, b.id, true).fee; }); player.money += fee; persistNow(); say(`🤝 Booked! ${money(fee)} to your bank.`); }} className="px-3 py-1.5 rounded-xl bg-emerald-500 text-black font-black cursor-pointer">Accept</button>
                        <button onClick={() => mutate((st) => { answerBooking(st.website, b.id, false); })} className="px-3 py-1.5 rounded-xl bg-white/10 font-black cursor-pointer">Decline</button>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'ADS' && (
            <div className="space-y-3">
              <div className="p-4 rounded-3xl bg-black/60 border border-rose-400/30">
                <h3 className="text-sm font-black flex items-center gap-2"><Megaphone className="w-4 h-4 text-rose-300" /> Brand Ad Pitches</h3>
                <p className="text-[11px] text-gray-300 mt-1">
                  Brands pitch when your traffic is big enough: Small Ad at {fmtCount(AD_SIZE_GATES.SMALL)} visitors/wk,
                  Big Ad at {fmtCount(AD_SIZE_GATES.BIG)}, Bigger Ad (homepage takeover) at {fmtCount(AD_SIZE_GATES.BIGGER)}.
                  You are at <b className="text-amber-200">{fmtCount(website.weeklyVisitors)}/wk</b>. Negotiate, accept, or decline — pay goes straight to your bank.
                </p>
              </div>
              {pendingPitches.length === 0 && <p className="text-xs text-gray-400 p-3">No pitches waiting. Grow traffic — post fresh content, release films, grow fans.</p>}
              {pendingPitches.map((p) => (
                <div key={p.id} className="p-4 rounded-3xl bg-gradient-to-br from-rose-950/60 to-black border border-rose-400/40 space-y-2">
                  <div className="flex justify-between text-xs"><b>📺 {p.brand}</b><span className="px-2 py-0.5 rounded-full bg-rose-500 text-[9px] font-black">{AD_SIZE_LABEL[p.size].toUpperCase()}</span></div>
                  <p className="text-[11px] text-gray-300">{p.category} · {p.placement} · {p.weeks} weeks · expires in {Math.max(0, p.expiresAbsWeek - absWeek)} wks</p>
                  <p className="text-lg font-black text-emerald-300">{money(p.weeklyRate)}/wk <span className="text-[10px] text-gray-400 font-bold">= {money(p.weeklyRate * p.weeks)} total</span></p>
                  <div className="flex gap-2">
                    <button onClick={() => { let m = ''; mutate((st) => { m = acceptPitch(st.website, p.id).message; }); say(m); }} className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-black text-xs font-black cursor-pointer">✅ Accept</button>
                    <button disabled={p.negotiateRounds >= 2} onClick={() => { let m = ''; mutate((st) => { m = negotiatePitch(st.website, p.id, representationState.reputation.publicReputation).message; }); say(m); }} className="flex-1 py-2.5 rounded-xl bg-amber-400 text-black text-xs font-black disabled:opacity-40 cursor-pointer">🤝 Negotiate ({2 - p.negotiateRounds} left)</button>
                    <button onClick={() => { mutate((st) => declinePitch(st.website, p.id)); say(`Declined ${p.brand}.`); }} className="flex-1 py-2.5 rounded-xl bg-white/10 text-xs font-black cursor-pointer">Decline</button>
                  </div>
                </div>
              ))}
              {activeAds.length > 0 && (
                <div className="p-4 rounded-3xl bg-black/60 border border-emerald-400/30 space-y-2">
                  <h4 className="text-xs font-black uppercase tracking-widest text-emerald-300">📺 Live Campaigns</h4>
                  {activeAds.map((a) => (
                    <p key={a.id} className="text-xs text-gray-200"><b>{a.brand}</b> — {AD_SIZE_LABEL[a.size]} · {money(a.weeklyRate)}/wk · {a.weeksLeft} wks left · paid {money(a.totalPaid || 0)}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
