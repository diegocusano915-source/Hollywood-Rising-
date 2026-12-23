/**
 * HOLLYWOOD RISING — YOUTUBE (real-app interface)
 * Top bar (logo/search/Create/notifications/avatar) · left sidebar
 * (Home/Shorts/Subscriptions/You) · home video grid · watch page with
 * player, subscribe, like/dislike/share, comments, Up next · channel
 * pages (banner/avatar/subs/tabs) · Studio analytics with exact YPP
 * progress + milestones. Mobile bottom nav. Dark YT theme (#0f0f0f).
 * Every number from the save: slow-burn engine, event-only NPC feed,
 * persisted comments. NPC channels upload weekly; player growth is earned.
 */
import React, { useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { SocialBankPanel } from './SocialBankPanel';
import { WriterSheet } from './HubPanels';
import { FeedSection, writerNameFor } from './LivingFeed';
import {
  SocialsService, SocialsState, YT_AUTHORITY_TIERS, YT_SLOTS,
  ytAuthorityTier, computeYtAlgoScore, YouTubeVideo,
} from '../../services/socialsService';
import {
  YT_MILESTONES, nextMilestone, rollingYpp, yppEligibility,
  ytLeaderboard, YT_THUMBS, fmtNum,
} from '../../services/youtubeSlowBurnService';
import {
  Home, PlaySquare, Users, CircleUserRound, Search, Bell, Plus,
  ThumbsUp, ThumbsDown, Share2, MoreHorizontal, BadgeCheck, Play,
  ChevronDown, BarChart3, Wallet, Clapperboard, Radio, Zap, Menu,
  ArrowLeft, Heart, Pin, Trophy, Clock3, Eye,
} from 'lucide-react';

type View = 'HOME'|'SHORTS'|'SUBS'|'YOU'|'WATCH'|'CHANNEL'|'STUDIO'|'BANK'|'NOTIFS';
type ChanTab = 'VIDEOS'|'SHORTS'|'LIVE'|'COMMUNITY';
interface Vid { id:string; title:string; thumb:string; views:number; likes:number;
  channelName:string; handle:string; avatar:string; channelSubs:number;
  week:number; year:number; duration?:string; own:boolean; category:string;
  commentsCount:number; verified?:boolean; algoScore?:number; ctr?:number;
  retention?:number; revenue?:number; subsGained?:number }

const VIDEO_TYPES: Array<{cat:YouTubeVideo['category'];icon:string;name:string;meta:string;lockSubs?:number}> = [
  {cat:'VLOG',icon:'📹',name:'Vlog',meta:'cheap · personal pull'},
  {cat:'BEHIND_SCENES',icon:'🎬',name:'BTS Film Special',meta:'needs a movie live'},
  {cat:'INTERVIEW',icon:'🎤',name:'Fan Q&A',meta:'comment-driven'},
  {cat:'TRAILER',icon:'👁️',name:'Reaction',meta:'rides real trailers'},
  {cat:'AWARD_SPEECH',icon:'🏆',name:'Award Moment',meta:'needs trophy relevance'},
  {cat:'LIVESTREAM',icon:'🎙️',name:'Live Premiere',meta:'super chats',lockSubs:25000},
];
const THUMB_BY_CAT: Record<string,string> = { VLOG:YT_THUMBS.vlog, BEHIND_SCENES:YT_THUMBS.set,
  INTERVIEW:YT_THUMBS.qa, TRAILER:YT_THUMBS.trailer, AWARD_SPEECH:YT_THUMBS.award,
  LIVESTREAM:YT_THUMBS.live, ANNOUNCEMENT:YT_THUMBS.qa };

export const YouTubeView: React.FC<{onBack:()=>void}> = ({onBack}) => {
  const { player, releasedMovies, saveData } = useGame();
  const [view,setView] = useState<View>('HOME');
  const [state,setState] = useState<SocialsState>(()=>SocialsService.getState());
  const [fb,setFb] = useState<string|null>(null); const [fbOk,setFbOk]=useState(true);
  const [query,setQuery]=useState(''); const [chip,setChip]=useState('All');
  const [watchId,setWatchId]=useState<string|null>(null);
  const [chanName,setChanName]=useState<string|null>(null);
  const [chanTab,setChanTab]=useState<ChanTab>('VIDEOS');
  const [liked,setLiked]=useState<Record<string,1|-1>>({});
  const [subbed,setSubbed]=useState<Record<string,boolean>>({});
  const [history,setHistory]=useState<string[]>([]);
  const [commentText,setCommentText]=useState('');
  const [createOpen,setCreateOpen]=useState(false);
  const [title,setTitle]=useState(''); const [cat,setCat]=useState<YouTubeVideo['category']>('VLOG');
  const [slotId,setSlotId]=useState('sat_7pm'); const [weeksOut,setWeeksOut]=useState(1);

  const refresh=()=>setState(SocialsService.getState());
  const showFb=(m:string,ok=true)=>{setFbOk(ok);setFb(m);setTimeout(()=>setFb(null),4500);};
  const subs=state.youtubeSubscribers||0;
  const xp=state.youtubeAuthorityXp||0; const tier=ytAuthorityTier(xp);
  const nextTier=YT_AUTHORITY_TIERS.find(t=>t.minXp>xp);
  const pctToNext=nextTier?Math.round(((xp-tier.minXp)/(nextTier.minXp-tier.minXp))*100):100;
  const ysb=state.youtubeSlowBurn;
  const roll=ysb?rollingYpp(ysb,(state.lastProcessedYear||2026)*52+(state.lastProcessedWeek||1)):{watchHours12mo:0,shortsViews90d:0};
  const watch12=Math.max(roll.watchHours12mo, ysb&&ysb.watchBuckets.length?0:(state.youtubeWatchHours||0));
  const elig=yppEligibility(subs,watch12,roll.shortsViews90d);
  const monetized=state.youtubeMonetizationStatus==='APPROVED';
  const nextMs=nextMilestone(subs);
  const myName=`${player.firstName} ${player.lastName}`;
  const board=ysb?ytLeaderboard(myName,subs,ysb):[];
  const latestMovie=releasedMovies[0];
  const filming=(saveData.bookedProjects||[]).some((b:any)=>!b.isFilmingComplete);
  const hasActiveMovie=!!(latestMovie&&((latestMovie as any).inCinemas||filming));
  const unread=(ysb?.notifications||[]).filter(n=>!n.read).length;

  const ownVids:Vid[]=(state.youtubeVideos||[]).map(v=>({id:v.id,title:v.title,
    thumb:v.thumbnailUrl||THUMB_BY_CAT[v.category]||YT_THUMBS.vlog,views:v.views||0,likes:v.likes||0,
    channelName:myName,handle:'@'+myName.replace(/\s+/g,'').toLowerCase(),avatar:player.avatarUrl,
    channelSubs:subs,week:v.uploadWeek,year:v.uploadYear,duration:v.duration,own:true,
    category:v.category.replace(/_/g,' '),commentsCount:v.commentsCount||0,verified:subs>=100000,
    algoScore:v.algoScore,ctr:v.ctrPercent,retention:v.retentionPercent,revenue:v.estimatedRevenue,subsGained:v.subscribersGained}));
  const npcVids:Vid[]=(ysb?.feed||[]).map(v=>({id:v.id,title:v.title,thumb:v.thumb,views:v.views,
    likes:v.likes,channelName:v.channelName,handle:v.handle,avatar:v.avatar,channelSubs:v.channelSubs,
    week:v.week,year:v.year,own:false,category:v.kind.replace(/_/g,' '),commentsCount:v.commentsCount,
    verified:(ysb?.npcs||[]).find(n=>n.id===v.channelId)?.verified}));
  const allVids=useMemo(()=>[...ownVids,...npcVids].sort((a,b)=>(b.year*52+b.week)-(a.year*52+a.week)),
    [state,subs]); // eslint-disable-line
  const chips=['All','Your channel','Reviewers','Drama','Studios','Fan edits','Live & awards'];
  const chipMatch=(v:Vid)=> chip==='All'?true : chip==='Your channel'?v.own
    : chip==='Reviewers'?/REVIEWER|INTERVIEW/.test(v.category)
    : chip==='Drama'?v.category==='DRAMA' : chip==='Studios'?v.category==='STUDIO'
    : chip==='Fan edits'?/FAN/.test(v.category) : /LIVE|AWARD/.test(v.category);
  const homeVids=allVids.filter(v=>chipMatch(v)&&(!query||(v.title+' '+v.channelName).toLowerCase().includes(query.toLowerCase())));
  const watching=allVids.find(v=>v.id===watchId)||null;
  const shorts=ysb?.shorts||[];
  const suggestedTitles=latestMovie
    ?[`${latestMovie.movieTitle} — 30 Days Behind The Scenes`,`My First Day on ${latestMovie.movieTitle}`,`${latestMovie.movieTitle} Q&A — you asked everything`]
    :['Day in the Life of a Hollywood Actor','5 Things I Learned in Acting Class','Training Week — the unglamorous truth'];
  const slot=YT_SLOTS.find(s=>s.id===slotId)||YT_SLOTS[0];
  const liveScore=computeYtAlgoScore({title:title||'Untitled',category:cat,slotBoost:slot.boost,authorityXp:xp,hasActiveMovie});

  const openWatch=(v:Vid)=>{setWatchId(v.id);setView('WATCH');setHistory(h=>[v.id,...h.filter(x=>x!==v.id)].slice(0,30));};
  const openChannel=(name:string)=>{setChanName(name);setChanTab('VIDEOS');setView('CHANNEL');};
  const doSchedule=()=>{const r=SocialsService.scheduleYouTubeVideo({title:title.trim()||suggestedTitles[0],category:cat,slotId,weeksFromNow:weeksOut,hasActiveMovie});showFb(r.message,r.success);if(r.success)setTitle('');refresh();};
  const doShort=()=>{const r=SocialsService.postYouTubeShort(title.trim()||'Set life in 30 seconds',72,!!latestMovie);showFb(r.message,r.success);setCreateOpen(false);refresh();};
  const doLive=()=>{const r=SocialsService.hostYouTubeLive(latestMovie?2:1);showFb(r.message,r.success);setCreateOpen(false);refresh();};
  const postComment=()=>{ if(!watching||!commentText.trim())return;
    const s=SocialsService.getState(); const y=s.youtubeSlowBurn; if(!y)return;
    y.comments[watching.id]=[{id:`c_you_${Date.now()}`,videoId:watching.id,authorId:'you',authorName:myName,
      handle:'@'+myName.replace(/\s+/g,'').toLowerCase(),avatar:player.avatarUrl,authorSubs:subs,
      text:commentText.trim(),likes:0,pinned:false,hearted:false,week:s.lastProcessedWeek||1},
      ...(y.comments[watching.id]||[])];
    SocialsService.saveState(s); setCommentText(''); refresh(); };
  const markNotifs=()=>{const s=SocialsService.getState();(s.youtubeSlowBurn?.notifications||[]).forEach(n=>n.read=true);SocialsService.saveState(s);refresh();};

  const navBtn=(v:View,Icon:any,label:string,badge=0)=>(
    <button key={label} onClick={()=>{setView(v);if(v==='NOTIFS')markNotifs();}}
      className={`relative flex flex-col items-center gap-1 py-2 rounded-lg cursor-pointer lg:flex-row lg:gap-5 lg:px-3 lg:py-2.5 lg:w-full ${view===v?'bg-[#272727] font-bold':'hover:bg-[#272727]'}`}>
      <span className="relative"><Icon size={20}/>{badge>0&&<i className="absolute -top-1.5 -right-2 bg-[#c00] text-white text-[9px] not-italic font-bold rounded-full px-1">{badge}</i>}</span>
      <span className="text-[10px] lg:text-sm">{label}</span>
    </button>);

  const videoCard=(v:Vid)=>(
    <div key={v.id} className="min-w-0 cursor-pointer group" onClick={()=>openWatch(v)}>
      <div className="relative rounded-xl overflow-hidden aspect-video bg-[#1f1f1f]">
        <img src={v.thumb} alt="" className="w-full h-full object-cover group-hover:scale-[1.02] transition"/>
        {v.duration&&<span className="absolute bottom-1.5 right-1.5 bg-black/80 text-white text-[11px] font-medium px-1 py-0.5 rounded">{v.duration}</span>}
        {v.own&&<span className="absolute top-1.5 left-1.5 bg-black/70 text-white text-[10px] px-1.5 py-0.5 rounded">Your video</span>}
      </div>
      <div className="flex gap-2.5 pt-2.5">
        <img src={v.avatar} alt="" className="w-9 h-9 rounded-full object-cover shrink-0 cursor-pointer"
          onClick={e=>{e.stopPropagation();openChannel(v.channelName);}}/>
        <div className="min-w-0 flex-1">
          <b className="text-[15px] leading-snug font-medium line-clamp-2">{v.title}</b>
          <span className="text-[13px] text-[#aaa] flex items-center gap-1 mt-0.5 hover:text-white"
            onClick={e=>{e.stopPropagation();openChannel(v.channelName);}}>
            {v.channelName}{v.verified&&<BadgeCheck size={13} className="text-[#aaa]"/>}</span>
          <span className="text-[13px] text-[#aaa] block">{fmtNum(v.views)} views · Wk {v.week}, {v.year}</span>
        </div>
        <MoreHorizontal size={18} className="text-[#aaa] shrink-0"/>
      </div>
    </div>);

  const shortsShelf=shorts.length>0&&(
    <div className="py-2">
      <b className="flex items-center gap-2 text-lg font-bold mb-3"><span className="text-[#f03]"><Zap size={22} fill="currentColor"/></span>Shorts</b>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {shorts.slice(0,10).map(s=>(
          <div key={s.id} className="w-[150px] shrink-0 cursor-pointer" onClick={()=>setView('SHORTS')}>
            <div className="relative rounded-xl overflow-hidden aspect-[9/16] bg-[#1f1f1f]">
              <img src={YT_THUMBS.shorts} alt="" className="w-full h-full object-cover"/>
              {s.exploded&&<span className="absolute top-1.5 left-1.5 bg-[#c00] text-white text-[10px] font-bold px-1.5 py-0.5 rounded">🔥 exploded</span>}
            </div>
            <b className="text-sm font-medium line-clamp-2 mt-1.5 leading-snug">{s.title}</b>
            <span className="text-[13px] text-[#aaa]">{fmtNum(s.views)} views</span>
          </div>))}
      </div>
    </div>);

  const chanVids=chanName===myName?ownVids:npcVids.filter(v=>v.channelName===chanName);
  const chanNpc=(ysb?.npcs||[]).find(n=>n.name===chanName);
  const chanSubs=chanName===myName?subs:(chanNpc?.subs||chanVids[0]?.channelSubs||0);
  const chanAvatar=chanName===myName?player.avatarUrl:(chanNpc?.avatar||chanVids[0]?.avatar||'');
  const chanHandle=chanName===myName?'@'+myName.replace(/\s+/g,'').toLowerCase():(chanNpc?.handle||chanVids[0]?.handle||'');

  return (
    <div className="min-h-[calc(100dvh-118px)] bg-[#0f0f0f] text-white" style={{fontFamily:'Roboto,Arial,sans-serif'}}>
      {/* ===== top bar ===== */}
      <header className="sticky top-0 z-30 bg-[#0f0f0f] flex items-center gap-2 sm:gap-4 px-3 sm:px-4 h-14">
        <button onClick={onBack} className="p-2 rounded-full hover:bg-[#272727] cursor-pointer" aria-label="Back"><ArrowLeft size={20}/></button>
        <button className="hidden sm:block p-2 rounded-full hover:bg-[#272727] cursor-pointer" aria-label="Menu"><Menu size={20}/></button>
        <button onClick={()=>setView('HOME')} className="flex items-center gap-1 shrink-0 cursor-pointer">
          <span className="bg-[#f03] rounded-[6px] px-1.5 py-0.5 flex"><Play size={14} fill="white" className="text-white"/></span>
          <b className="text-lg tracking-tighter font-bold">YouTube</b><sup className="text-[10px] text-[#aaa]">HR</sup>
        </button>
        <div className="flex-1 flex justify-center min-w-0 px-1">
          <div className="flex w-full max-w-[560px]">
            <input value={query} onChange={e=>{setQuery(e.target.value);setView('HOME');}} placeholder="Search"
              className="flex-1 min-w-0 bg-[#121212] border border-[#303030] rounded-l-full px-4 py-2 text-[15px] outline-none focus:border-[#1c62b9] placeholder:text-[#888]"/>
            <button className="bg-[#222] border border-l-0 border-[#303030] rounded-r-full px-4 sm:px-5 cursor-pointer" aria-label="Search"><Search size={19}/></button>
          </div>
        </div>
        <div className="relative shrink-0">
          <button onClick={()=>setCreateOpen(o=>!o)} className="flex items-center gap-1 bg-[#272727] hover:bg-[#3d3d3d] rounded-full pl-2.5 pr-3 py-1.5 text-sm font-medium cursor-pointer">
            <Plus size={20}/><span className="hidden sm:inline">Create</span></button>
          {createOpen&&<div className="absolute right-0 top-11 bg-[#282828] rounded-xl py-2 w-52 shadow-2xl z-40">
            <button onClick={()=>{setCreateOpen(false);setView('STUDIO');}} className="w-full text-left px-4 py-2.5 hover:bg-[#3d3d3d] text-sm flex gap-3 cursor-pointer"><Clapperboard size={18}/>Upload video</button>
            <button onClick={doShort} className="w-full text-left px-4 py-2.5 hover:bg-[#3d3d3d] text-sm flex gap-3 cursor-pointer"><Zap size={18}/>Create Short</button>
            <button onClick={doLive} className="w-full text-left px-4 py-2.5 hover:bg-[#3d3d3d] text-sm flex gap-3 cursor-pointer"><Radio size={18}/>Go live {subs<100?'(100 subs)':''}</button>
          </div>}
        </div>
        <button onClick={()=>{setView('NOTIFS');markNotifs();}} className="relative p-2 rounded-full hover:bg-[#272727] cursor-pointer shrink-0" aria-label="Notifications">
          <Bell size={21}/>{unread>0&&<i className="absolute top-0.5 right-0 bg-[#c00] text-white text-[10px] not-italic font-bold rounded-full px-1">{unread}</i>}</button>
        <img src={player.avatarUrl} alt="" onClick={()=>openChannel(myName)} className="w-8 h-8 rounded-full object-cover cursor-pointer shrink-0"/>
      </header>

      {/* All sections visible on phone — Studio/Bank/Writers never hidden */}
      <div className="flex gap-2 px-3 py-2 overflow-x-auto border-b border-[#272727]">
        {([['HOME','Home'],['SHORTS','Shorts'],['SUBS','Subscriptions'],['YOU','You'],['STUDIO','YouTube Studio'],['BANK','💰 Creator Bank'],['NOTIFS','Notifications']] as const).map(([v,label])=>(
          <button key={v} onClick={()=>setView(v as View)} className={`px-3 py-1.5 rounded-full text-[13px] font-bold whitespace-nowrap cursor-pointer ${view===v?'bg-white text-black':'bg-[#272727] text-white'}`}>{label}</button>))}
        <WriterSheet state={state} platform="youtube" onRefresh={refresh} />
      </div>
      {fb&&<div className={`mx-4 mt-2 px-4 py-2.5 rounded-xl text-sm font-medium ${fbOk?'bg-[#272727]':'bg-[#5a1616]'}`}>{fb}</div>}

      <div className="flex">
        {/* ===== sidebar ===== */}
        <aside className="hidden md:flex flex-col w-[72px] lg:w-60 shrink-0 px-1 lg:px-3 py-2 sticky top-14 self-start max-h-[calc(100vh-56px)] overflow-y-auto">
          {navBtn('HOME',Home,'Home')}{navBtn('SHORTS',Zap,'Shorts')}
          {navBtn('SUBS',PlaySquare,'Subscriptions')}{navBtn('YOU',CircleUserRound,'You')}
          <div className="border-t border-[#272727] my-3 hidden lg:block"/>
          <div className="hidden lg:block">
            <b className="px-3 text-[15px] block mb-1">Subscriptions</b>
            {(ysb?.npcs||[]).filter(n=>subbed[n.name]).length===0
              ?<p className="px-3 text-[13px] text-[#aaa]">Channels you subscribe to show up here.</p>
              :(ysb?.npcs||[]).filter(n=>subbed[n.name]).map(n=>(
                <button key={n.id} onClick={()=>openChannel(n.name)} className="w-full flex items-center gap-5 px-3 py-2 rounded-lg hover:bg-[#272727] text-sm cursor-pointer">
                  <img src={n.avatar} alt="" className="w-6 h-6 rounded-full object-cover"/><span className="truncate">{n.name}</span></button>))}
            <div className="border-t border-[#272727] my-3"/>
            {navBtn('STUDIO',BarChart3,'YouTube Studio')}{navBtn('BANK',Wallet,'Creator Bank')}
            <p className="px-3 pt-3 text-xs text-[#717171] leading-relaxed">Slow burn: nobody videos get 12–200 views. Catalog compounds. Breakouts are caused, never random.</p>
          </div>
        </aside>

        <main className="flex-1 min-w-0 px-3 sm:px-5 pb-24 md:pb-10">
          {/* ===== HOME ===== */}
          {view==='HOME'&&(<>
            <div className="flex gap-2.5 overflow-x-auto py-3 sticky top-14 bg-[#0f0f0f] z-20">
              {chips.map(c=><button key={c} onClick={()=>setChip(c)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer ${chip===c?'bg-white text-black':'bg-[#272727] hover:bg-[#3d3d3d]'}`}>{c}</button>)}
            </div>
            {(ysb?.celebrations||[]).slice(0,1).map(c=>(
              <div key={c.subs} className="flex gap-4 items-center bg-[#1f1f1f] rounded-xl p-4 mb-4">
                <img src={c.icon} alt="" className="w-24 h-16 object-cover rounded-lg"/>
                <div className="min-w-0"><b className="flex gap-2 items-center"><Trophy size={18} className="text-amber-400"/>{c.award} — {c.label} subscribers</b>
                {c.reactions.slice(0,2).map(r=><span key={r} className="text-sm text-[#aaa] block truncate">{r}</span>)}</div>
              </div>))}
            <FeedSection platform="youtube" playerName={myName}
              writerName={writerNameFor(state,'youtube')}
              playerPosts={[...(state.playerPosts.YouTube||[]).map((p:any)=>({id:p.id,text:p.text,likes:p.likes,comments:p.comments,shares:p.shares,timestamp:p.timestamp,generatedByWriter:p.generatedByWriter,authorName:p.authorName})),
                ...ownVids.map((v:any)=>({id:v.id,text:`▶️ ${v.title}`,likes:v.likes,comments:0,timestamp:''}))]}/>
            {homeVids.length===0?(
              <div className="text-center py-16">
                <span className="text-5xl block mb-3">📺</span>
                <b className="text-lg block">{query?`No results for “${query}”`:'No videos match'}</b>
                <p className="text-sm text-[#aaa] mt-1">Clear search/chip — NPC channels are uploading.</p>
                <button onClick={()=>setView('STUDIO')} className="mt-4 bg-white text-black font-medium px-4 py-2 rounded-full cursor-pointer">Upload your first video</button>
              </div>):(<>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-x-4 gap-y-8">
                {homeVids.slice(0,6).map(videoCard)}</div>
              {shortsShelf}
              {homeVids.length>6&&<div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-x-4 gap-y-8 pt-2">
                {homeVids.slice(6).map(videoCard)}</div>}
            </>)}
          </>)}

          {/* ===== SHORTS ===== */}
          {view==='SHORTS'&&(
            <div className="max-w-[420px] mx-auto space-y-6 py-3">
              <button onClick={doShort} className="w-full bg-white text-black font-medium py-2.5 rounded-full cursor-pointer">⚡ Post a Short</button>
              {shorts.length===0?<p className="text-center text-[#aaa] py-12">No Shorts yet. Post one — most flop, a few explode, conversion is low like real Shorts.</p>
              :shorts.map(s=>(
                <div key={s.id} className="relative rounded-2xl overflow-hidden aspect-[9/16] max-h-[72vh] w-full bg-[#1f1f1f] mx-auto">
                  <img src={YT_THUMBS.shorts} alt="" className="absolute inset-0 w-full h-full object-cover"/>
                  <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black/85 to-transparent">
                    <span className="flex items-center gap-2 text-sm font-medium"><img src={player.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover"/>{myName}</span>
                    <b className="block mt-2 leading-snug">{s.title}</b>
                    <span className="text-[13px] text-[#ddd]">{fmtNum(s.views)} views · {fmtNum(s.likes)} likes · +{fmtNum(s.subsGained)} subs{s.exploded?' · 🔥 exploded':''}</span>
                  </div>
                  <div className="absolute right-2 bottom-24 flex flex-col items-center gap-4">
                    <span className="flex flex-col items-center text-xs"><i className="bg-black/50 rounded-full p-3 not-italic"><ThumbsUp size={20}/></i>{fmtNum(s.likes)}</span>
                    <span className="flex flex-col items-center text-xs"><i className="bg-black/50 rounded-full p-3 not-italic"><Share2 size={20}/></i>Share</span>
                  </div>
                </div>))}
            </div>)}

          {/* ===== SUBSCRIPTIONS ===== */}
          {view==='SUBS'&&(<div className="py-4">
            <b className="text-xl block mb-4">Latest from your subscriptions</b>
            {npcVids.filter(v=>subbed[v.channelName]).length===0
              ?<div className="text-center py-14"><span className="text-5xl block mb-3">📺</span>
                <b className="block">Channels you subscribe to will show up here</b>
                <p className="text-sm text-[#aaa] mt-1">Subscribe from a video or channel page — their real event videos land here.</p></div>
              :<div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-8">
                {npcVids.filter(v=>subbed[v.channelName]).map(videoCard)}</div>}
          </div>)}

          {/* ===== YOU ===== */}
          {view==='YOU'&&(<div className="py-4 space-y-8">
            <div className="flex items-center gap-5">
              <img src={player.avatarUrl} alt="" className="w-24 h-24 rounded-full object-cover cursor-pointer" onClick={()=>openChannel(myName)}/>
              <div><b className="text-3xl block">{myName}</b>
                <span className="text-sm text-[#aaa]">@{myName.replace(/\s+/g,'').toLowerCase()} · {fmtNum(subs)} subscribers</span>
                <div className="flex gap-2 mt-3">
                  <button onClick={()=>openChannel(myName)} className="bg-[#272727] hover:bg-[#3d3d3d] px-3.5 py-1.5 rounded-full text-sm font-medium cursor-pointer">View channel</button>
                  <button onClick={()=>setView('STUDIO')} className="bg-[#272727] hover:bg-[#3d3d3d] px-3.5 py-1.5 rounded-full text-sm font-medium cursor-pointer">YouTube Studio</button>
                </div></div>
            </div>
            <section><b className="text-xl flex items-center gap-2 mb-3"><Clock3 size={22}/>History</b>
              {history.length===0?<p className="text-sm text-[#aaa]">Videos you watch show up here.</p>
              :<div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-8">
                {history.map(id=>allVids.find(v=>v.id===id)).filter(Boolean).map(v=>videoCard(v as Vid))}</div>}</section>
            <section><b className="text-xl block mb-3">Your videos</b>
              {ownVids.length===0?<p className="text-sm text-[#aaa]">No uploads yet — the slow burn starts with video one.</p>
              :<div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-8">{ownVids.map(videoCard)}</div>}</section>
            {shortsShelf}
          </div>)}

          {/* ===== WATCH ===== */}
          {view==='WATCH'&&watching&&(<div className="flex flex-col xl:flex-row gap-6 py-4">
            <div className="flex-1 min-w-0">
              <div className="relative rounded-xl overflow-hidden aspect-video bg-black">
                <img src={watching.thumb} alt="" className="w-full h-full object-cover"/>
                <span className="absolute inset-0 flex items-center justify-center">
                  <i className="bg-black/70 rounded-2xl px-5 py-3 not-italic"><Play size={30} fill="white"/></i></span>
                <span className="absolute bottom-0 inset-x-0 h-1 bg-white/25"><i className="block h-full w-1/3 bg-[#f03]"/></span>
                {watching.duration&&<span className="absolute bottom-3 right-3 bg-black/80 text-xs px-1.5 py-0.5 rounded">{watching.duration}</span>}
              </div>
              <h1 className="text-xl font-bold leading-snug mt-3">{watching.title}</h1>
              <div className="flex flex-wrap items-center gap-3 mt-2.5">
                <img src={watching.avatar} alt="" className="w-10 h-10 rounded-full object-cover cursor-pointer" onClick={()=>openChannel(watching.channelName)}/>
                <div className="mr-2 cursor-pointer" onClick={()=>openChannel(watching.channelName)}>
                  <b className="flex items-center gap-1 leading-tight">{watching.channelName}{watching.verified&&<BadgeCheck size={14} className="text-[#aaa]"/>}</b>
                  <span className="text-xs text-[#aaa]">{fmtNum(watching.channelSubs)} subscribers</span>
                </div>
                {!watching.own&&<button onClick={()=>setSubbed(s=>({...s,[watching.channelName]:!s[watching.channelName]}))}
                  className={`px-4 py-2 rounded-full text-sm font-medium cursor-pointer ${subbed[watching.channelName]?'bg-[#272727]':'bg-white text-black'}`}>
                  {subbed[watching.channelName]?'Subscribed':'Subscribe'}</button>}
                <div className="flex items-center bg-[#272727] rounded-full ml-auto overflow-hidden">
                  <button onClick={()=>setLiked(l=>({...l,[watching.id]:l[watching.id]===1?0 as any:1}))}
                    className="flex items-center gap-1.5 px-3.5 py-2 hover:bg-[#3d3d3d] text-sm font-medium cursor-pointer">
                    <ThumbsUp size={18} fill={liked[watching.id]===1?'white':'none'}/>{fmtNum(watching.likes+(liked[watching.id]===1?1:0))}</button>
                  <span className="w-px h-5 bg-[#4d4d4d]"/>
                  <button onClick={()=>setLiked(l=>({...l,[watching.id]:l[watching.id]===-1?0 as any:-1}))}
                    className="px-3.5 py-2 hover:bg-[#3d3d3d] cursor-pointer"><ThumbsDown size={18} fill={liked[watching.id]===-1?'white':'none'}/></button>
                </div>
                <button onClick={()=>showFb('Link ready to share — your real video, real numbers.')}
                  className="flex items-center gap-1.5 bg-[#272727] hover:bg-[#3d3d3d] px-3.5 py-2 rounded-full text-sm font-medium cursor-pointer"><Share2 size={17}/>Share</button>
              </div>
              <div className="bg-[#272727] hover:bg-[#2f2f2f] rounded-xl p-3.5 mt-4 text-sm">
                <b>{fmtNum(watching.views)} views · Week {watching.week}, {watching.year}</b>
                <span className="text-[#ddd] block mt-1">{watching.category} · {watching.own
                  ?`Algorithm score ${watching.algoScore??'—'} · CTR ${watching.ctr??'—'}% · retention ${watching.retention??'—'}% · +${fmtNum(watching.subsGained||0)} subs${monetized?` · $${(watching.revenue||0).toLocaleString()} earned`:''}`
                  :'Posted because a real event happened — no invented views.'}</span>
              </div>
              {/* comments */}
              <b className="block mt-6 mb-4">{fmtNum((ysb?.comments[watching.id]||[]).length||watching.commentsCount)} Comments</b>
              <div className="flex gap-3 mb-6">
                <img src={player.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover"/>
                <div className="flex-1">
                  <input value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="Add a comment…"
                    onKeyDown={e=>e.key==='Enter'&&postComment()}
                    className="w-full bg-transparent border-b border-[#303030] focus:border-white outline-none pb-1.5 text-sm placeholder:text-[#888]"/>
                  {commentText&&<div className="flex justify-end gap-2 mt-2">
                    <button onClick={()=>setCommentText('')} className="px-3.5 py-1.5 rounded-full text-sm hover:bg-[#272727] cursor-pointer">Cancel</button>
                    <button onClick={postComment} className="px-3.5 py-1.5 rounded-full text-sm font-medium bg-[#3ea6ff] text-black cursor-pointer">Comment</button></div>}
                </div>
              </div>
              <div className="space-y-5">
                {(ysb?.comments[watching.id]||[]).length===0&&<p className="text-sm text-[#aaa]">No comments yet — small channels start quiet. That is the slow burn.</p>}
                {(ysb?.comments[watching.id]||[]).map(c=>(
                  <div key={c.id} className="flex gap-3">
                    <img src={c.avatar} alt="" className="w-10 h-10 rounded-full object-cover shrink-0"/>
                    <div className="min-w-0">
                      {c.pinned&&<span className="text-xs text-[#aaa] flex items-center gap-1"><Pin size={12}/>Pinned by {watching.channelName}</span>}
                      <span className="text-[13px]"><b>{c.handle}</b> <span className="text-[#aaa]">· {fmtNum(c.authorSubs)} subs</span></span>
                      <p className="text-sm mt-0.5 leading-relaxed">{c.text}</p>
                      <span className="flex items-center gap-4 mt-1.5 text-[#aaa] text-xs">
                        <span className="flex items-center gap-1.5"><ThumbsUp size={14}/>{fmtNum(c.likes)}</span>
                        <ThumbsDown size={14}/><b className="cursor-pointer">Reply</b>
                        <button onClick={()=>{const r=SocialsService.heartYouTubeComment(watching.id,c.id);showFb(r.message,r.success);refresh();}}
                          className="cursor-pointer" aria-label="Heart comment"><Heart size={14} fill={c.hearted?'#f03':'none'} className={c.hearted?'text-[#f03]':''}/></button>
                      </span>
                    </div>
                  </div>))}
              </div>
            </div>
            {/* up next */}
            <aside className="w-full xl:w-[402px] shrink-0">
              <b className="block mb-3">Up next</b>
              <div className="space-y-3">
                {allVids.filter(v=>v.id!==watching.id).slice(0,12).map(v=>(
                  <div key={v.id} className="flex gap-2.5 cursor-pointer group" onClick={()=>openWatch(v)}>
                    <div className="relative w-40 shrink-0 rounded-lg overflow-hidden aspect-video bg-[#1f1f1f]">
                      <img src={v.thumb} alt="" className="w-full h-full object-cover"/>
                      {v.duration&&<span className="absolute bottom-1 right-1 bg-black/80 text-[11px] px-1 py-0.5 rounded">{v.duration}</span>}
                    </div>
                    <div className="min-w-0">
                      <b className="text-sm font-medium leading-snug line-clamp-2">{v.title}</b>
                      <span className="text-xs text-[#aaa] flex items-center gap-1 mt-1">{v.channelName}{v.verified&&<BadgeCheck size={12}/>}</span>
                      <span className="text-xs text-[#aaa]">{fmtNum(v.views)} views · Wk {v.week}, {v.year}</span>
                    </div>
                  </div>))}
                {allVids.length<=1&&<p className="text-sm text-[#aaa]">Nothing else yet — upload more, catalog compounds.</p>}
              </div>
            </aside>
          </div>)}

          {/* ===== CHANNEL ===== */}
          {view==='CHANNEL'&&chanName&&(<div className="py-4">
            <div className="h-28 sm:h-40 rounded-xl bg-gradient-to-r from-[#3a0d12] via-[#5c1220] to-[#1f1f1f] flex items-end p-4">
              <span className="text-white/70 text-sm font-medium">{chanName===myName?`Tier ${tier.tier} · ${tier.name}`:(chanNpc?.taste||'')}</span></div>
            <div className="flex flex-wrap items-center gap-5 mt-5">
              <img src={chanAvatar} alt="" className="w-32 h-32 rounded-full object-cover"/>
              <div className="min-w-0">
                <b className="text-3xl flex items-center gap-2">{chanName}{(chanName===myName?subs>=100000:chanNpc?.verified)&&<BadgeCheck size={20} className="text-[#aaa]"/>}</b>
                <span className="text-sm text-[#aaa] block mt-1"><b className="text-white">{chanHandle}</b> · {fmtNum(chanSubs)} subscribers · {chanVids.length} videos</span>
                <span className="text-sm text-[#aaa] block mt-1">{chanName===myName
                  ?`${fmtNum(state.youtubeTotalViews||0)} lifetime views · streak ${state.youtubeUploadStreak||0} weeks`
                  :(chanNpc?.memory?.[chanNpc.memory.length-1]||'Quiet until a real event happens.')}</span>
                {chanName!==myName
                  ?<button onClick={()=>setSubbed(s=>({...s,[chanName]:!s[chanName]}))}
                    className={`mt-3 px-4 py-2 rounded-full text-sm font-medium cursor-pointer ${subbed[chanName]?'bg-[#272727]':'bg-white text-black'}`}>
                    {subbed[chanName]?'Subscribed':'Subscribe'}</button>
                  :<div className="flex gap-2 mt-3">
                    <button onClick={()=>setView('STUDIO')} className="bg-[#272727] hover:bg-[#3d3d3d] px-3.5 py-1.5 rounded-full text-sm font-medium cursor-pointer">Customize channel</button>
                    <button onClick={()=>setView('STUDIO')} className="bg-[#272727] hover:bg-[#3d3d3d] px-3.5 py-1.5 rounded-full text-sm font-medium cursor-pointer">Manage videos</button></div>}
              </div>
            </div>
            <div className="flex gap-6 border-b border-[#272727] mt-6 overflow-x-auto">
              {(['VIDEOS','SHORTS','LIVE','COMMUNITY'] as ChanTab[]).map(t=>(
                <button key={t} onClick={()=>setChanTab(t)}
                  className={`pb-2.5 text-sm font-medium whitespace-nowrap cursor-pointer ${chanTab===t?'border-b-2 border-white':'text-[#aaa] hover:text-white'}`}>
                  {t.charAt(0)+t.slice(1).toLowerCase()}</button>))}
            </div>
            <div className="pt-5">
              {chanTab==='VIDEOS'&&(chanVids.length===0
                ?<p className="text-[#aaa] text-sm py-8 text-center">No videos yet.</p>
                :<div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-8">{chanVids.map(videoCard)}</div>)}
              {chanTab==='SHORTS'&&(chanName===myName?shortsShelf||<p className="text-[#aaa] text-sm py-8 text-center">No Shorts yet.</p>
                :<p className="text-[#aaa] text-sm py-8 text-center">No Shorts from this channel in your save.</p>)}
              {chanTab==='LIVE'&&<div className="text-center py-8">
                <p className="text-[#aaa] text-sm">{chanName===myName?`Lives hosted: ${ysb?.liveCount||0}. Live unlocks at 100 subscribers.`:'Not live. No invented streams.'}</p>
                {chanName===myName&&<button onClick={doLive} className="mt-3 bg-white text-black px-4 py-2 rounded-full text-sm font-medium cursor-pointer">Go live</button>}</div>}
              {chanTab==='COMMUNITY'&&<div className="max-w-2xl space-y-4">
                {chanName===myName?((ysb?.celebrations||[]).length===0&&(ysb?.notifications||[]).length===0
                  ?<p className="text-[#aaa] text-sm">Milestones and channel news post here when they really happen.</p>
                  :<>{(ysb?.celebrations||[]).map(c=>(
                      <div key={c.subs} className="border border-[#272727] rounded-xl p-4 flex gap-4">
                        <img src={player.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover"/>
                        <div><b className="text-sm">{myName}</b><p className="text-sm mt-1">🏆 {c.award} — {c.label} subscribers. Thank you for the slow burn.</p></div></div>))}
                    {(ysb?.notifications||[]).slice(0,5).map(n=>(
                      <div key={n.id} className="border border-[#272727] rounded-xl p-4 text-sm">🔔 {n.text}</div>))}</>)
                :<p className="text-[#aaa] text-sm">{chanNpc?.memory?.length?chanNpc.memory.slice(-3).map((m,i)=><span key={i} className="block py-1">• {m}</span>):'Nothing posted. Quiet channel, real events only.'}</p>}
              </div>}
            </div>
          </div>)}

          {/* ===== STUDIO ===== */}
          {view==='STUDIO'&&(<div className="py-4 space-y-5 max-w-5xl">
            <div className="flex flex-wrap items-center gap-3">
              <b className="text-2xl">Channel analytics</b>
              <span className="text-sm text-[#aaa]">Tier {tier.tier} · {tier.name} · weekly cap {fmtNum(tier.weeklyViewCap)} views</span>
              <button onClick={()=>setView('BANK')} className="ml-auto bg-[#272727] hover:bg-[#3d3d3d] px-3.5 py-1.5 rounded-full text-sm font-medium cursor-pointer">Creator Bank</button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[['Subscribers',fmtNum(subs)],['Lifetime views',fmtNum(state.youtubeTotalViews||0)],
                ['Watch hours (12 mo)',fmtNum(Math.floor(watch12))],['Shorts views (90 d)',fmtNum(roll.shortsViews90d)],
                ['Upload streak',`${state.youtubeUploadStreak||0} weeks`],['Authority XP',`${xp}${nextTier?` / ${nextTier.minXp}`:' · MAX'}`],
                ['Monetization',state.youtubeMonetizationStatus],['Bank balance',`$${(state.youtubeBalance||0).toLocaleString()}`]
              ].map(([k,v])=>(
                <div key={k} className="bg-[#1f1f1f] rounded-xl p-4"><span className="text-[13px] text-[#aaa] block">{k}</span>
                <b className="text-2xl block mt-1 truncate">{v}</b></div>))}
            </div>
            <div className="bg-[#1f1f1f] rounded-xl p-4">
              <div className="flex justify-between text-sm"><span>Authority to Tier {nextTier?nextTier.tier:'—'} {nextTier?`(${nextTier.name})`:''}</span><b>{pctToNext}%</b></div>
              <div className="h-2 bg-[#303030] rounded-full mt-2 overflow-hidden"><i className="block h-full bg-[#f03]" style={{width:`${pctToNext}%`}}/></div>
              <p className="text-[13px] text-[#aaa] mt-2">Skipped weeks bleed authority. Consistency compounds the catalog.</p>
            </div>
            {/* YPP */}
            <div className="bg-[#1f1f1f] rounded-xl p-4 space-y-3">
              <b className="flex items-center gap-2">Partner Program {monetized
                ?<span className="text-xs bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full">APPROVED</span>
                :<span className="text-xs bg-[#303030] px-2 py-0.5 rounded-full">{state.youtubeMonetizationStatus}</span>}</b>
              {[['Subscribers',`${fmtNum(subs)} / 1,000`,elig.subsPct],
                ['Watch hours — last 12 months',`${fmtNum(Math.floor(watch12))} / 4,000`,elig.watchPct],
                ['OR Shorts views — last 90 days',`${fmtNum(roll.shortsViews90d)} / 10,000,000`,elig.shortsPct]
              ].map(([k,v,p]:any)=>(
                <div key={k}><div className="flex justify-between text-sm"><span className="text-[#ddd]">{k}</span><b>{v}</b></div>
                <div className="h-2 bg-[#303030] rounded-full mt-1 overflow-hidden"><i className="block h-full bg-[#3ea6ff]" style={{width:`${Math.min(100,p*100)}%`}}/></div></div>))}
              {!!ysb&&ysb.demonetizedWeeks>0&&<p className="text-sm text-rose-300 font-medium">⚠️ Demonetized {ysb.demonetizedWeeks} week(s) — scandal fallout, $0 RPM.</p>}
              <p className="text-[13px] text-[#aaa]">Exact real thresholds. Monetization — not Premium — is YouTube's revenue gate.</p>
            </div>
            {/* milestones + leaderboard */}
            <div className="grid lg:grid-cols-2 gap-3">
              <div className="bg-[#1f1f1f] rounded-xl p-4">
                <b className="flex items-center gap-2 mb-3"><Trophy size={18} className="text-amber-400"/>Milestones {nextMs&&<span className="text-[13px] text-[#aaa] font-normal">next {nextMs.label} · {nextMs.award}</span>}</b>
                <div className="grid grid-cols-4 gap-2">
                  {YT_MILESTONES.map(m=>{const hit=subs>=m.subs;return(
                    <div key={m.subs} className={`text-center rounded-lg p-1.5 ${hit?'bg-amber-500/10 outline outline-amber-400/50':'opacity-45'}`}>
                      <img src={m.icon} alt="" className="w-full h-10 object-cover rounded"/>
                      <b className="text-xs block mt-1">{m.label}</b>
                      <span className="text-[10px] text-[#aaa] block leading-tight">{m.playButton?`${m.playButton} Play Button`:m.award}</span></div>);})}
                </div>
              </div>
              <div className="bg-[#1f1f1f] rounded-xl p-4">
                <b className="block mb-2">Most-subscribed</b>
                {board.slice(0,6).map(r=>(
                  <div key={r.name} className={`flex justify-between text-sm py-1.5 ${r.you?'text-amber-300 font-bold':''}`}>
                    <span>#{r.rank} {r.name}{r.you?' (you)':''}</span><b>{fmtNum(r.subs)}</b></div>))}
              </div>
            </div>
            {/* upload */}
            <div className="bg-[#1f1f1f] rounded-xl p-4 space-y-4">
              <b className="text-lg flex items-center gap-2"><Clapperboard size={20}/>Upload video</b>
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-full shrink-0 flex items-center justify-center"
                  style={{background:`conic-gradient(#f03 ${liveScore.score*3.6}deg,#303030 0deg)`}}>
                  <div className="w-16 h-16 rounded-full bg-[#1f1f1f] flex flex-col items-center justify-center">
                    <b className="text-xl leading-none">{liveScore.score}</b><span className="text-[9px] text-[#aaa]">PUSH SCORE</span></div>
                </div>
                <div className="flex-1 space-y-1.5 min-w-0">
                  {liveScore.factors.map(f=>(
                    <div key={f.label}><div className="flex justify-between text-xs"><span className="text-[#aaa]">{f.label}</span><b>{f.value}</b></div>
                    <div className="h-1 bg-[#303030] rounded-full overflow-hidden"><i className="block h-full" style={{width:`${f.value}%`,background:f.value>=70?'#4ade80':f.value>=40?'#fbbf24':'#fb7185'}}/></div></div>))}
                </div>
              </div>
              <input value={title} onChange={e=>setTitle(e.target.value)} placeholder={suggestedTitles[0]}
                className="w-full bg-[#121212] border border-[#303030] rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-[#3ea6ff]"/>
              <div className="flex flex-wrap gap-2">{suggestedTitles.map(s=>(
                <button key={s} onClick={()=>setTitle(s)} className="text-xs bg-[#272727] hover:bg-[#3d3d3d] rounded-full px-3 py-1.5 cursor-pointer">⚡ {s}</button>))}</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {VIDEO_TYPES.map(vt=>{const locked=!!vt.lockSubs&&subs<vt.lockSubs;return(
                  <button key={vt.cat} disabled={locked} onClick={()=>setCat(vt.cat)}
                    className={`rounded-xl border p-3 text-left cursor-pointer ${cat===vt.cat?'border-white bg-[#272727]':'border-[#303030]'} ${locked?'opacity-45 cursor-not-allowed':''}`}>
                    <span className="text-xl block">{vt.icon}</span><b className="text-sm block mt-1">{vt.name}{locked?` 🔒 ${fmtNum(vt.lockSubs||0)}`:''}</b>
                    <span className="text-xs text-[#aaa]">{vt.meta}</span></button>);})}
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div><span className="text-[13px] text-[#aaa] block mb-1.5">Publish in</span>
                  <div className="flex gap-1.5">{[1,2,3,4].map(w=>(
                    <button key={w} onClick={()=>setWeeksOut(w)} className={`flex-1 py-2 rounded-lg text-sm font-medium cursor-pointer ${weeksOut===w?'bg-white text-black':'bg-[#272727]'}`}>{w} wk{w>1?'s':''}</button>))}</div></div>
                <div><span className="text-[13px] text-[#aaa] block mb-1.5">Time slot</span>
                  <div className="space-y-1.5">{YT_SLOTS.map(s=>(
                    <button key={s.id} onClick={()=>setSlotId(s.id)}
                      className={`w-full flex justify-between rounded-lg px-3 py-2 text-sm cursor-pointer border ${slotId===s.id?'border-white bg-[#272727]':'border-[#303030]'}`}>
                      <span>{s.label} <span className="text-[#aaa] text-xs">{s.hint}</span></span><b className="text-emerald-300">+{Math.round((s.boost-1)*100)}%</b></button>))}</div></div>
              </div>
              <button onClick={doSchedule} className="w-full bg-white text-black font-bold py-3 rounded-full cursor-pointer">
                Schedule — {slot.label} · score {liveScore.score}</button>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={doShort} className="py-2.5 rounded-full bg-[#272727] hover:bg-[#3d3d3d] text-sm font-medium cursor-pointer">⚡ Post Short</button>
                <button onClick={doLive} className="py-2.5 rounded-full bg-[#272727] hover:bg-[#3d3d3d] text-sm font-medium cursor-pointer">🎙️ Go live {subs<100?'(100 subs)':''}</button>
              </div>
              {(state.youtubeScheduled||[]).length>0&&<div>
                <b className="text-sm block mb-2">Scheduled</b>
                {(state.youtubeScheduled||[]).map(s=>(
                  <div key={s.id} className="flex items-center gap-3 bg-[#272727] rounded-xl px-3.5 py-2.5 mb-2">
                    <div className="flex-1 min-w-0"><b className="text-sm block truncate">{s.title}</b>
                    <span className="text-xs text-[#aaa]">Wk {s.publishWeek}, {s.publishYear} · {s.slotLabel} · score {s.algoScore}</span></div>
                    <button onClick={()=>{const st=SocialsService.getState();st.youtubeScheduled=(st.youtubeScheduled||[]).filter(x=>x.id!==s.id);SocialsService.saveState(st);refresh();}}
                      className="text-sm text-rose-300 font-medium cursor-pointer">Cancel</button></div>))}
              </div>}
            </div>
          </div>)}

          {/* ===== BANK ===== */}
          {view==='BANK'&&(<div className="py-4 space-y-4 max-w-3xl">
            <b className="text-2xl block">Creator Bank</b>
            <SocialBankPanel platform="youtube" accent="red"/>
            <div className="bg-[#1f1f1f] rounded-xl p-4">
              <span className="text-[13px] text-[#aaa]">YT mini-bank balance</span>
              <b className="text-3xl block mt-1">${(state.youtubeBalance||0).toLocaleString()}</b>
              <span className="text-[13px] text-[#aaa] block mt-1">+${(state.creatorStudio?.weeklyAdRevenue||0).toLocaleString()} accrued this week · RPM ${tier.rpm.toFixed(1)}/1K views</span>
              <p className="text-[13px] text-[#aaa] mt-2">Honest math: real views × RPM. No cap, no floor. 20% creator tax at payout, clears 1–2 weeks as a bank transaction line.</p>
            </div>
            {(state.youtubePendingPayouts||[]).map(p=>(
              <div key={p.id} className="bg-[#1f1f1f] rounded-xl p-4">
                <div className="flex justify-between text-sm"><span>${p.net.toLocaleString()} clearing{p.taxWithheld>0?` (−$${p.taxWithheld.toLocaleString()} tax)`:''}</span>
                <b className="text-amber-300">{p.weeksRemaining} wk{p.weeksRemaining>1?'s':''} left</b></div>
                <div className="h-1.5 bg-[#303030] rounded-full mt-2 overflow-hidden">
                  <i className="block h-full bg-amber-400" style={{width:`${((p.totalWeeks-p.weeksRemaining)/Math.max(1,p.totalWeeks))*100}%`}}/></div>
              </div>))}
          </div>)}

          {/* ===== NOTIFICATIONS ===== */}
          {view==='NOTIFS'&&(<div className="py-4 max-w-2xl">
            <b className="text-xl block mb-4">Notifications</b>
            {(ysb?.notifications||[]).length===0
              ?<p className="text-sm text-[#aaa]">Nothing yet — notifications fire on real events: milestones, breakouts, drama coverage.</p>
              :(ysb?.notifications||[]).map(n=>(
                <div key={n.id} className="flex gap-3.5 py-3.5 border-b border-[#272727]">
                  <span className="bg-[#272727] rounded-full p-2.5 h-fit"><Bell size={18}/></span>
                  <div><p className="text-sm leading-relaxed">{n.text}</p>
                  <span className="text-xs text-[#aaa]">Week {n.week}, {n.year}</span></div>
                </div>))}
          </div>)}
        </main>
      </div>

      {/* ===== mobile bottom nav ===== */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0f0f0f] border-t border-[#272727] grid grid-cols-5 px-1 pt-1"
        style={{paddingBottom:'env(safe-area-inset-bottom)'}}>
        {navBtn('HOME',Home,'Home')}{navBtn('SHORTS',Zap,'Shorts')}
        <button onClick={()=>setView('STUDIO')} className="flex flex-col items-center gap-1 py-2 cursor-pointer">
          <Plus size={26}/><span className="text-[10px]">Create</span></button>
        {navBtn('SUBS',PlaySquare,'Subs')}{navBtn('YOU',CircleUserRound,'You')}
      </nav>
    </div>
  );
};
