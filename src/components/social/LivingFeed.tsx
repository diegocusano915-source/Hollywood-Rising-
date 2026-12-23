/**
 * Roadmap 3 #1 — Player Feed / NPC Feed for every social platform.
 * NPC Feed is endless (invisible sentinel loads the next page, no
 * endless text), living accounts with blue/grey/gold scalloped
 * badges, plus the politics panel (endorse / donate / run for office).
 * Player Feed shows the player's own posts incl. hired-writer posts.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { SocialsService } from '../../services/socialsService';
import {
  BadgeKind, FeedPlatform, LivingPost, canRunForOffice, fmtFollowers,
  livingFeedPage, playerPollShare, politicsSnapshot,
} from '../../services/livingFeedWorld';

/** Scalloped verified badge with black check — blue / grey / gold. */
export const VerifiedBadge: React.FC<{ badge?: BadgeKind | string; size?: number }> = ({ badge, size = 18 }) => {
  if (!badge || badge === 'NONE') return null;
  const fill = badge === 'GOLD' ? '#f7b928' : badge === 'GREY' || badge === 'GRAY' ? '#829aab' : '#1d9bf0';
  const label = badge === 'GOLD' ? 'Government account' : badge === 'GREY' || badge === 'GRAY' ? 'High-position account' : 'Verified account';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0 inline-block align-[-3px]" role="img" aria-label={label}>
      <title>{label}</title>
      <path fill={fill} d="M12 1.7l2.5 2 3.1-.5 1 3 3 1-.5 3.1 2 2.5-2 2.5.5 3.1-3 1-1 3-3.1-.5-2.5 2-2.5-2-3.1.5-1-3-3-1 .5-3.1-2-2.5 2-2.5-.5-3.1 3-1 1-3 3.1.5z" />
      <path fill="#000" d="M10.6 15.6l-3-3 1.4-1.4 1.6 1.6 4.4-4.4 1.4 1.4z" />
    </svg>
  );
};

const fmt = fmtFollowers;

const NpcPostCard: React.FC<{ post: LivingPost }> = ({ post }) => {
  const a = post.account;
  return (
    <article className="px-4 py-3 border-b border-white/10 bg-black/20">
      <div className="flex gap-3">
        <div className="w-11 h-11 rounded-full shrink-0 flex items-center justify-center text-lg border border-white/15"
          style={{ backgroundColor: `${a.color}55` }}>{a.mark}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 min-w-0 flex-wrap">
            <span className="font-extrabold text-[15px] text-white truncate">{a.name}</span>
            <VerifiedBadge badge={a.badge} />
            <span className="text-[13px] text-gray-400 truncate">{a.handle} · {post.hoursAgo}h · {fmt(a.followers)} followers</span>
          </div>
          <p className="text-[15px] leading-snug text-gray-100 mt-0.5">{post.text}</p>
          <div className="flex justify-between max-w-md mt-2 text-[13px] text-gray-400">
            <span>💬 {fmt(post.comments)}</span>
            <span>🔁 {fmt(post.shares)}</span>
            <span>❤️ {fmt(post.likes)}</span>
            <span>📊 {fmt(post.views)}</span>
          </div>
        </div>
      </div>
    </article>
  );
};

const PoliticsPanel: React.FC = () => {
  const { player, updatePlayer } = useGame();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [, force] = useState(0);
  const week = player.dateWeek || 1, year = player.dateYear || 2026;
  const state: any = SocialsService.getState();
  const pol = state.politicsState || (state.politicsState = { endorsements: {}, donations: {}, candidacy: null });
  const races = useMemo(() => politicsSnapshot(week, year, pol), [week, year, pol, msg]);
  const absWeek = year * 52 + week;
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(null), 4000); };
  const save = () => { SocialsService.saveState(state); force((x) => x + 1); };

  const endorse = (officeId: string, candidateId: string, name: string) => {
    pol.endorsements[officeId] = candidateId; save();
    flash(`📣 You endorsed ${name}. Their polling ticks up.`);
  };
  const donate = (candidateId: string, name: string, amount: number) => {
    if ((player.money || 0) < amount) return flash(`Not enough money to donate $${amount.toLocaleString()}.`);
    updatePlayer({ money: (player.money || 0) - amount } as any);
    pol.donations[candidateId] = (pol.donations[candidateId] || 0) + amount; save();
    flash(`💸 Donated $${amount.toLocaleString()} to ${name}'s campaign.`);
  };
  const runForOffice = () => {
    const gate = canRunForOffice(player.fameXp || 0);
    if (!gate.ok) return flash(gate.reason);
    pol.candidacy = { officeId: 'council', startedAbsWeek: absWeek }; save();
    flash('🗳️ You filed to run for LA City Council District 13!');
  };
  const myPoll = pol.candidacy
    ? playerPollShare(player.fameXp || 0, Math.max(0, absWeek - pol.candidacy.startedAbsWeek), 0) : 0;

  return (
    <div className="border-b border-amber-400/30 bg-gradient-to-b from-amber-950/40 to-black/30">
      <button onClick={() => setOpen(!open)} className="w-full text-left px-4 py-3 cursor-pointer">
        <span className="font-black text-amber-300 text-sm">🏛️ POLITICS LIVE</span>
        <span className="block text-[13px] text-gray-300 mt-0.5">{races[0].headline}</span>
        <span className="text-[11px] text-amber-200/70 font-bold">{open ? 'Hide races ▲' : 'All races · endorse · donate · run ▼'}</span>
      </button>
      {msg && <p className="px-4 pb-2 text-[13px] font-bold text-emerald-300">{msg}</p>}
      {open && (
        <div className="px-4 pb-4 space-y-3">
          {races.map((race) => (
            <div key={race.officeId} className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className="flex justify-between gap-2 flex-wrap">
                <b className="text-white text-sm">{race.office}</b>
                <span className="text-[11px] font-black text-amber-300">
                  {race.phase === 'GOVERNING' ? `Governing · election in ${race.weeksToElection}w`
                    : race.phase === 'ELECTION' ? '🗳️ ELECTION WEEK'
                    : `${race.phase} · ${race.weeksToElection}w to election`}
                </span>
              </div>
              <p className="text-[12px] text-gray-400 mt-0.5">{race.headline}</p>
              {race.candidates.map((c) => (
                <div key={c.id} className="mt-2">
                  <div className="flex justify-between text-[13px]">
                    <span className="text-gray-100"><b>{c.name}</b> <span className="text-gray-400">· {c.party} · {c.platform}</span></span>
                    <b className="text-amber-300">{c.poll}%</b>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 mt-1">
                    <div className="h-1.5 rounded-full bg-amber-400" style={{ width: `${c.poll}%` }} />
                  </div>
                  <div className="flex gap-2 mt-1.5 flex-wrap">
                    <button onClick={() => endorse(race.officeId, c.id, c.name)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-black cursor-pointer ${pol.endorsements[race.officeId] === c.id ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'}`}>
                      {pol.endorsements[race.officeId] === c.id ? '✓ Endorsed' : '📣 Endorse'}
                    </button>
                    <button onClick={() => donate(c.id, c.name, 1000)} className="px-2.5 py-1 rounded-full text-[11px] font-black bg-white/10 text-white cursor-pointer">Donate $1K</button>
                    <button onClick={() => donate(c.id, c.name, 10000)} className="px-2.5 py-1 rounded-full text-[11px] font-black bg-white/10 text-white cursor-pointer">Donate $10K</button>
                    {(pol.donations[c.id] || 0) > 0 && <span className="text-[11px] text-emerald-300 font-bold self-center">You gave ${pol.donations[c.id].toLocaleString()}</span>}
                  </div>
                </div>
              ))}
            </div>
          ))}
          <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-3">
            {pol.candidacy ? (
              <p className="text-sm text-amber-100">🗳️ <b>Your campaign:</b> LA City Council District 13 — polling <b>{myPoll}%</b>, week {Math.max(0, absWeek - pol.candidacy.startedAbsWeek) + 1} on the trail. End Week to campaign.</p>
            ) : (
              <>
                <p className="text-sm text-amber-100"><b>Run for office yourself</b> — City Council first, bigger stages later.</p>
                <button onClick={runForOffice} className="mt-2 px-4 py-2 rounded-full bg-amber-400 text-black text-xs font-black cursor-pointer">🗳️ File candidacy</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const writerNameFor = (state: any, platform: string): string | null =>
  state?.writers?.find((w: any) => w.hired && (w.platform || 'twitter') === platform)?.name || null;

export interface PlayerFeedPost {
  id: string; text: string; likes?: number; comments?: number; shares?: number;
  timestamp?: string; generatedByWriter?: boolean; authorName?: string;
}

/**
 * Drop-in feed section: Player Feed | NPC Feed tabs.
 * NPC side is endless; Player side shows only the player's/writer's posts.
 */
export const FeedSection: React.FC<{
  platform: FeedPlatform;
  playerPosts: PlayerFeedPost[];
  playerName: string;
  writerName?: string | null;
  defaultTab?: 'PLAYER' | 'NPC';
}> = ({ platform, playerPosts, playerName, writerName, defaultTab = 'NPC' }) => {
  const { player } = useGame();
  const [tab, setTab] = useState<'PLAYER' | 'NPC'>(defaultTab);
  const [pages, setPages] = useState(1);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const week = player.dateWeek || 1, year = player.dateYear || 2026;

  useEffect(() => { setPages(1); }, [platform, week, year, tab]);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || tab !== 'NPC') return;
    const obs = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setPages((p) => p + 1);
    }, { rootMargin: '600px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, [tab, pages]);

  const npcPosts = useMemo(
    () => Array.from({ length: pages }, (_, p) => livingFeedPage(platform, week, year, p)).flat(),
    [platform, week, year, pages],
  );

  return (
    <div>
      <div className="flex border-b border-white/15 sticky top-0 z-10 bg-black/80 backdrop-blur">
        {([['PLAYER', 'Player Feed'], ['NPC', 'NPC Feed']] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex-1 py-3 text-sm font-black cursor-pointer relative ${tab === id ? 'text-white' : 'text-gray-500'}`}>
            {label}
            {tab === id && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1 rounded-full bg-sky-500" />}
          </button>
        ))}
      </div>
      {tab === 'NPC' ? (
        <div>
          <PoliticsPanel />
          {npcPosts.map((post) => <NpcPostCard key={post.id} post={post} />)}
          <div ref={sentinelRef} className="h-2" aria-hidden />
        </div>
      ) : (
        <div>
          {writerName && (
            <p className="px-4 py-2 text-[12px] text-purple-300 border-b border-white/10">
              ✍️ Writer <b>{writerName}</b> posts for you here and grows this platform's followers.
            </p>
          )}
          {playerPosts.length === 0 && (
            <p className="px-4 py-10 text-center text-sm text-gray-400">
              Your posts and your writer's posts land here. Post something, or hire a writer for this platform.
            </p>
          )}
          {playerPosts.map((post) => (
            <article key={post.id} className="px-4 py-3 border-b border-white/10 bg-black/20">
              <div className="flex items-center gap-2 flex-wrap">
                <b className="text-white text-[15px]">{post.authorName || playerName}</b>
                {post.generatedByWriter && (
                  <span className="text-[10px] px-1.5 py-px rounded-full bg-purple-500/25 text-purple-200 font-bold">writer</span>
                )}
                <span className="text-[13px] text-gray-400">{post.timestamp || ''}</span>
              </div>
              <p className="text-[15px] leading-snug text-gray-100 mt-0.5">{post.text}</p>
              <div className="flex gap-6 mt-2 text-[13px] text-gray-400">
                <span>💬 {fmt(post.comments || 0)}</span>
                <span>🔁 {fmt(post.shares || 0)}</span>
                <span>❤️ {fmt(post.likes || 0)}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
