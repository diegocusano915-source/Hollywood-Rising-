/**
 * HOLLYWOOD RISING - SOCIAL SPACE (V3)
 * World scene -> Socials hub -> grid of 7 platforms -> pick one -> opens its interface.
 * All platforms start at 0 followers. All content tied to real game events only.
 */
import React, { useState, useEffect } from 'react';
import { useGame } from '../../context/GameContext';
import { SocialsService } from '../../services/socialsService';
import { THEMES } from '../../theme/colors';
import { ArrowLeft, X, Star, Instagram as InstaIcon, Youtube, Facebook, Briefcase, MessageSquare as RedditIcon, Send, Crown, Sparkles, Lock, UserPlus } from 'lucide-react';
import { TwitterXView } from '../social/TwitterXView';
import { InstagramView } from '../social/InstagramView';
import { YouTubeView } from '../social/YouTubeView';
import { FacebookView } from '../social/FacebookView';
import { MarqueeView } from '../social/MarqueeView';
import { RedditView } from '../social/RedditView';
import { TelegramView } from '../social/TelegramView';
import { TikTokView } from '../social/TikTokView';
import { Music2 } from 'lucide-react';

interface SocialsViewProps {
  onBack: () => void;
}

type PlatformId = 'twitter' | 'instagram' | 'youtube' | 'facebook' | 'marquee' | 'reddit' | 'telegram' | 'tiktok';

export const SocialsView: React.FC<SocialsViewProps> = ({ onBack }) => {
  const { player, settings } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const [selected, setSelected] = useState<PlatformId | null>(null);
  useEffect(() => { const el=document.getElementById('game-scroll'); el?.scrollTo({ top: 0 }); requestAnimationFrame(()=>el?.scrollTo({ top: 0 })); }, [selected]);
  const [creating, setCreating] = useState<PlatformId | null>(null);
  const [handleInput, setHandleInput] = useState('');
  const [createMsg, setCreateMsg] = useState<string | null>(null);
  const [socialsState, setSocialsState] = useState(() => SocialsService.getState());

  // Refresh on mount + when player changes (weekly updates flow through)
  useEffect(() => {
    setSocialsState({ ...SocialsService.getState() });
  }, [player.dateWeek, player.fameXp, player.fans]);

  const defaultHandle = `@${player.firstName.toLowerCase()}${player.lastName.toLowerCase()}`;

  const platforms: { id: PlatformId; name: string; tagline: string; icon: React.ReactNode; color: string; followers: string }[] = [
    { id: 'twitter', name: 'Twitter / X', tagline: 'Real-time buzz', icon: <X className="w-8 h-8" />, color: 'from-sky-500/20 to-black border-sky-500/40', followers: 'Followers' },
    { id: 'instagram', name: 'Instagram', tagline: 'Photos & stories', icon: <InstaIcon className="w-8 h-8" />, color: 'from-rose-500/20 to-black border-rose-500/40', followers: 'Followers' },
    { id: 'youtube', name: 'YouTube', tagline: 'Videos & Shorts', icon: <Youtube className="w-8 h-8" />, color: 'from-red-500/20 to-black border-red-500/40', followers: 'Subscribers' },
    { id: 'facebook', name: 'Facebook', tagline: 'Friends & groups', icon: <Facebook className="w-8 h-8" />, color: 'from-sky-500/20 to-black border-sky-500/40', followers: 'Friends' },
    { id: 'marquee', name: 'The Marquee', tagline: 'Professional network', icon: <Briefcase className="w-8 h-8" />, color: 'from-indigo-500/20 to-black border-indigo-500/40', followers: 'Connections' },
    { id: 'reddit', name: 'Reddit', tagline: 'Communities & karma', icon: <RedditIcon className="w-8 h-8" />, color: 'from-orange-500/20 to-black border-orange-500/40', followers: 'Karma' },
    { id: 'telegram', name: 'Telegram', tagline: 'Channels & stories', icon: <Send className="w-8 h-8" />, color: 'from-sky-400/20 to-black border-sky-400/40', followers: 'Channel subs' },
    { id: 'tiktok', name: 'TikTok', tagline: 'FYP · algorithm is king', icon: <Music2 className="w-8 h-8" />, color: 'from-rose-500/20 to-black border-cyan-400/40', followers: 'Followers' },
  ];

  const counts: Record<PlatformId, string> = {
    twitter: (socialsState.followers.Twitter || 0).toLocaleString(),
    instagram: (socialsState.followers.Instagram || 0).toLocaleString(),
    youtube: (socialsState.youtubeSubscribers || 0).toLocaleString(),
    facebook: (socialsState.facebookFriends || 0).toLocaleString(),
    marquee: (socialsState.marqueeConnections || 0).toLocaleString(),
    reddit: (socialsState.redditKarma || 0).toLocaleString(),
    telegram: (socialsState.telegramChannelSubs || 0).toLocaleString(),
    tiktok: (socialsState.followers.TikTok || 0).toLocaleString(),
  };

  const premiumTier = socialsState.premium?.tier || 'none';
  const fmt=(n:number)=>n>=1e6?`${(n/1e6).toFixed(2)}M`:n>=1e3?`${(n/1e3).toFixed(1)}K`:`${n}`;
  const rawCounts:Record<PlatformId,number>={twitter:socialsState.followers.Twitter||0,instagram:socialsState.followers.Instagram||0,youtube:socialsState.youtubeSubscribers||0,facebook:socialsState.facebookFriends||0,marquee:socialsState.marqueeConnections||0,reddit:socialsState.redditKarma||0,telegram:socialsState.telegramChannelSubs||0,tiktok:socialsState.followers.TikTok||0};
  const totalAudience=platforms.filter(p=>p.id!=='marquee'&&SocialsService.hasAccount(p.id,player)).reduce((a,p)=>a+rawCounts[p.id],0);
  const balances:Record<PlatformId,number|null>={twitter:socialsState.twitterBalance||0,instagram:socialsState.instagramBalance||0,youtube:socialsState.youtubeBalance||0,facebook:socialsState.facebookBalance||0,marquee:null,reddit:null,telegram:socialsState.telegramBalance||0,tiktok:socialsState.tiktokBalance||0};
  const creatorBank=Object.values(balances).reduce((a:number,b)=>a+(b||0),0);
  const unread=(arr?:any[])=> (arr||[]).filter((n:any)=>!n.read).length;
  const notifs:Record<PlatformId,number>={twitter:unread(socialsState.twitterRealistic?.notifications),instagram:unread(socialsState.instagramRealistic?.notifications),youtube:unread(socialsState.youtubeSlowBurn?.notifications),facebook:unread(socialsState.facebookRealistic?.notifications),marquee:0,reddit:unread(socialsState.redditRealistic?.notifications),telegram:unread(socialsState.telegramRealistic?.notifications),tiktok:unread(socialsState.tiktokRealistic?.notifications)};
  const writerName=(id:PlatformId)=>{const w=socialsState.writers.find((w:any)=>w.hired&&(w.platform||'twitter')===id);return w?w.name.split(' ')[0]:'none';};
  const managerName=(id:PlatformId)=>{const m:any={facebook:socialsState.facebookRealistic?.manager?.managerName,reddit:socialsState.redditRealistic?.manager?.managerName,telegram:socialsState.telegramRealistic?.manager?.managerName,tiktok:socialsState.tiktokRealistic?.manager?.managerName}[id as string];return m?m.replace(/ \(you\)$/,' (you)').split(' ')[0]==='Page'||m.includes('(you)')?'you':m.split(' ')[0]:'you';};
  const accrued:Record<PlatformId,number>={twitter:socialsState.twitterAccruedLastWeek||0,instagram:socialsState.instagramAccruedLastWeek||0,youtube:socialsState.socialWeeklyAccrued?.youtube||0,facebook:socialsState.facebookAccruedLastWeek||0,marquee:0,reddit:0,telegram:socialsState.telegramAccruedLastWeek||0,tiktok:socialsState.tiktokAccruedLastWeek||0};


  const openPlatform = (pid: PlatformId) => {
    if (SocialsService.hasAccount(pid, player)) {
      setSelected(pid);
    } else {
      setCreating(pid);
      setHandleInput(defaultHandle);
      setCreateMsg(null);
    }
  };

  const confirmCreate = () => {
    if (!creating) return;
    const res = SocialsService.createAccount(creating, handleInput, player);
    setCreateMsg(res.message);
    if (res.success) {
      setSocialsState({ ...SocialsService.getState() });
      const opened = creating;
      setCreating(null);
      setSelected(opened);
    }
  };

  const platformViews: Record<PlatformId, React.ReactNode> = {
    twitter: <TwitterXView onBack={() => setSelected(null)} />,
    instagram: <InstagramView onBack={() => setSelected(null)} />,
    youtube: <YouTubeView onBack={() => setSelected(null)} />,
    facebook: <FacebookView onBack={() => setSelected(null)} />,
    marquee: <MarqueeView onBack={() => setSelected(null)} />,
    reddit: <RedditView onBack={() => setSelected(null)} />,
    telegram: <TelegramView onBack={() => setSelected(null)} />,
    tiktok: <TikTokView onBack={() => setSelected(null)} />,
  };

  if (selected) return <>{platformViews[selected]}</>;

  // ---------- ACCOUNT CREATION SCREEN ----------
  if (creating) {
    const meta = platforms.find((p) => p.id === creating)!;
    return (
      <div className="min-h-screen w-full flex flex-col p-4 select-none overflow-y-auto pb-28 space-y-4" style={{ backgroundColor: theme.background }}>
        <div className="flex items-center justify-between">
          <button
            onClick={() => setCreating(null)}
            className="px-4 py-2.5 rounded-2xl bg-black/60 hover:bg-black/80 border border-white/10 text-white text-xs font-black flex items-center gap-2 transition-all cursor-pointer shadow-lg"
          >
            <ArrowLeft className="w-4 h-4 text-amber-400" />
            <span>Back to Hub</span>
          </button>
          <div className="flex items-center gap-2 text-xs font-black text-white uppercase tracking-wider">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <span>Create Account</span>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center">
          <div className={`w-full max-w-sm p-6 rounded-3xl border bg-gradient-to-br ${meta.color} space-y-4 shadow-2xl backdrop-blur-md`}>
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="p-4 rounded-2xl bg-black/50 border border-white/10 text-amber-300">{meta.icon}</div>
              <h2 className="text-lg font-black text-white">{meta.name}</h2>
              <p className="text-[11px] text-gray-400 leading-relaxed">
                You don't have a {meta.name} account yet. Choose your account name to open your profile — followers, posts and writers are tracked separately per platform.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Account name</label>
              <input
                type="text"
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value)}
                placeholder={defaultHandle}
                maxLength={24}
                className="w-full px-4 py-3 rounded-2xl bg-black/60 border border-white/20 text-white text-sm font-bold outline-none focus:border-amber-400"
              />
              <p className="text-[9px] text-gray-500">3–24 characters. This is how fans will find you on {meta.name}.</p>
            </div>

            {createMsg && <p className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/30 p-2.5 rounded-xl text-center">{createMsg}</p>}

            <button
              onClick={confirmCreate}
              className="w-full py-3.5 rounded-2xl font-black text-sm bg-amber-400 text-black hover:scale-[1.01] active:scale-0.98 transition-all cursor-pointer shadow-xl flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              CREATE {meta.name.toUpperCase()} ACCOUNT
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen w-full flex flex-col p-3 sm:p-5 select-none overflow-y-auto pb-28 space-y-4"
      style={{ backgroundColor: theme.background }}
    >
      {/* Navigation Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="px-4 py-2.5 rounded-2xl bg-black/60 hover:bg-black/80 border border-white/10 text-white text-xs font-black flex items-center gap-2 transition-all cursor-pointer shadow-lg"
        >
          <ArrowLeft className="w-4 h-4 text-amber-400" />
          <span>Back to World</span>
        </button>
        <div className="flex items-center gap-2 text-xs font-black text-white uppercase tracking-wider">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>Social Space</span>
        </div>
      </div>

      {/* Social Space summary — real totals only */}
      <div className="space-y-1">
        <p className="text-[10px] font-black tracking-[3px] text-amber-400">SOCIAL SPACE</p>
        <h2 className="text-2xl font-black text-white">All your platforms</h2>
        <p className="text-[11px] text-gray-400">One hub. Separate fans, writers &amp; managers per app.</p>
      </div>
      <div className="p-4 rounded-3xl border border-white/10 bg-[#171724] flex items-center gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-[9px] font-black tracking-wider text-gray-400">TOTAL AUDIENCE</p>
          <p className="text-2xl font-black text-white">{fmt(totalAudience)}</p>
          <p className="text-[10px] text-gray-500">across opened accounts</p>
        </div>
        <div className="w-px self-stretch bg-white/10" />
        <div className="flex-1 min-w-0">
          <p className="text-[9px] font-black tracking-wider text-gray-400">CREATOR BANK</p>
          <p className="text-xl font-black text-amber-400">${creatorBank.toLocaleString()}</p>
          <p className="text-[10px] text-gray-500">accrued, pays to bank</p>
        </div>
        {premiumTier!=='none' && <span className="px-2 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[8px] font-black flex items-center gap-1 shrink-0"><Crown className="w-3 h-3"/>PREMIUM</span>}
      </div>

      {/* All apps inside the Social Space */}
      <div className="space-y-2">
        {platforms.map((p) => {
          const created = SocialsService.hasAccount(p.id, player);
          return (
            <button key={p.id} onClick={() => openPlatform(p.id)}
              className={`w-full p-3 rounded-2xl border bg-[#14141f] text-left flex items-center gap-3 transition-all cursor-pointer hover:border-amber-400/40 ${created?'border-white/10':'border-white/10 opacity-80'}`}>
              <div className="w-12 h-12 rounded-full bg-black border border-white/15 flex items-center justify-center text-amber-300 shrink-0 [&>svg]:w-6 [&>svg]:h-6">{p.icon}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-white truncate">{p.name}</h3>
                  {created && notifs[p.id]>0 && <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-black shrink-0">{notifs[p.id]}</span>}
                  {!created && <span className="text-[7px] font-black px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-0.5 shrink-0"><Lock className="w-2 h-2"/>SET UP</span>}
                </div>
                <p className="text-[11px] font-black text-gray-200 truncate">{created?`${fmt(rawCounts[p.id])} ${p.followers.toLowerCase()}`:p.tagline}{created&&accrued[p.id]>0?<span className="text-emerald-400 font-bold"> · +${accrued[p.id].toLocaleString()} last wk</span>:null}</p>
                <p className="text-[9px] text-gray-500 truncate">{created?`${SocialsService.getHandle(p.id,player)} · Writer: ${writerName(p.id)} · Mgr: ${managerName(p.id)}`:'Tap to create your account'}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[11px] font-black text-amber-400">{p.id==='reddit'?'Buzz only':balances[p.id]==null?'—':`$${(balances[p.id]||0).toLocaleString()}`}</p>
                <p className="text-gray-500 text-base leading-none">›</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* 8th slot: Premium overview card */}
      <button
        onClick={() => openPlatform('twitter')}
        className="p-3 rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-500/10 to-black text-left transition-all cursor-pointer hover:scale-[1.02] flex items-center gap-3"
      >
        <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-400/40"><Crown className="w-6 h-6 text-amber-400" /></div>
        <div className="flex-1">
          <h3 className="text-xs font-black text-white">Premium + Writers + Creator Studio</h3>
          <p className="text-[9px] text-gray-400">Inside every platform — boost posts, hire a separate writer per platform, earn ad revenue.</p>
        </div>
        <span className="text-[10px] text-amber-300 font-black">OPEN →</span>
      </button>
    </div>
  );
};
