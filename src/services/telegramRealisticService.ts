/**
 * TELEGRAM REALISTIC ENGINE (Hollywood Rising) — channel, direct, loyal
 * core fans, forwards. No algorithm, no discovery feed: people join
 * because they already love you. Distinct fans: not X stans, not IG fan
 * pages, not YT viewers, not FB aunties, not Reddit communities.
 * Peter's rules:
 *  - NO FAKE DATA: posts only from real events/actions. Quiet channel =
 *    dead channel. Fake 25M-member groups + invented DMs killed.
 *  - BIG CHANNEL FORWARD = BIG SPIKE: engagement scales with channel
 *    subscribers x relevance x event. Small forward = nothing.
 *  - Views are a % of YOUR subscribers (no algorithm inventing reach).
 *  - Paid Stars/premium posts pay honestly into Telegram Bank -> bank
 *    transaction line, 20% creator tax, gates stated in UI.
 *  - Channel subscribers are their OWN number, separate from
 *    homepage/X/IG/YT/FB/Reddit. No double counting.
 *  - Writer = channel voice / exclusive-drop planner; manager = group
 *    admin + scam/spam fighter. Neither is an X/FB/Reddit copy.
 * Pure + seeded RNG for tests. Offline.
 */
import { seededRng, pickNonRepetitive, isTooSimilar, fmtNum } from './twitterRealisticService';
import { livingText, shuffled } from './livingNpcWorld';
export { fmtNum };
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

export type TgChannelKind='STUDIO'|'NEWS'|'FAN'|'GOSSIP'|'CRITIC'|'BRAND'|'MERCH'|'SCAM';
export interface TgNpcChannel {
  id:string; name:string; handle:string; kind:TgChannelKind; subscribers:number;
  loyalty:number; taste:string; memory:string[]; verified:boolean; avatar:string;
  forwardsYou:number; // times they forwarded your posts (real history)
}
export type TgEventType='NPC_LIFE'|'PREMIERE'|'AWARD_WIN'|'AWARD_LOSS'|'BOX_OFFICE'|'HIT'|'FLOP'|'REVIEW'|'SCANDAL'|'CASTING'|'SET'|'MILESTONE'|'TRAILER';
export interface TgEvent {
  type:TgEventType; movieTitle?:string; gross?:number; criticScore?:number;
  detail?:string; magnitude:number; positive:boolean;
}
export type TgPostKind='ANNOUNCEMENT'|'VOICE_NOTE'|'BEHIND_SCENES'|'POLL'|'EXCLUSIVE'|'PAID'|'PLAYER'|'NPC'|'FORWARD'|'MERCH'|'QNA';
export interface TgReaction { emoji:string; count:number }
export interface TgPost {
  id:string; kind:TgPostKind; channelId:string; channelName:string; handle:string;
  text:string; week:number; year:number; views:number; forwards:number;
  reactions:TgReaction[]; commentsCount:number; isPlayer:boolean; isPaid?:boolean;
  starsEarned?:number; poll?:{options:string[];votes:number[]}; eventType:TgEventType|'PLAYER';
  forwardedFrom?:string; exclusive?:boolean; leaked?:boolean;
}
export interface TgGroupMessage {
  id:string; author:string; authorKind:'FAN'|'MOD'|'SPAM_BOT'|'HATER'|'PLAYER';
  text:string; week:number; year:number; reactions:number; removed?:boolean;
}
export interface TgNotification { id:string; week:number; year:number; kind:string; text:string; read:boolean }
export interface TgScam {
  id:string; fakeHandle:string; fakeSubs:number; week:number; year:number;
  status:'ACTIVE'|'REPORTED'|'WARNED'|'IGNORED'; victims:number;
}
export interface TgWriterState {
  writerId:string; personality:'CHANNEL_VOICE'|'EXCLUSIVE_PLANNER'|'POLL_MASTER'|'LOYALTY_KEEPER';
  voiceLearned:number; postsWritten:number; history:string[];
}
export interface TgManagerState {
  managerName:string; level:number; spamRemoved:number; scamsHandled:number;
  warsCalmed:number; slowMode:boolean;
}
export interface TgRealisticState {
  version:1; channels:TgNpcChannel[]; feed:TgPost[]; // your channel + NPC channels you follow
  group:TgGroupMessage[]; groupMembers:number; groupName:string;
  notifications:TgNotification[]; scam:TgScam|null;
  starsBalance:number; premiumSubs:number; premiumPriceStars:number;
  paidPostsEnabled:boolean; consistencyStreak:number; weeksSilent:number;
  spamThisWeek:number; fanWarActive:boolean;
  writer:TgWriterState|null; manager:TgManagerState;
  textHistory:string[]; groupHistory:string[]; milestonesHit:number[];
  lastMovieKey:string; lastAwardsWon:number; seed:number;
  followerHistory:Array<{week:number;year:number;followers:number;delta:number;reason:string}>;
  audienceNote:string;
}
const A=(f:string)=>`/assets/telegram/${f}`;
export const TG_PAID_SUBS_GATE=1000;      // paid posts unlock: 1,000 channel subs
export const TG_PREMIUM_SUBS_GATE=5000;   // premium tier unlock: 5,000 subs
export const TG_STAR_USD=0.013;           // ~$0.013 per Star (Telegram creator rate, stated)
export const TG_TAX_PCT=0.20;             // 20% creator tax, same all platforms
export const TG_FAN_WAR_SUBS=500_000;     // fan wars need real scale, like X

export function seedTgChannels():TgNpcChannel[]{
  const base:Array<Partial<TgNpcChannel>&Pick<TgNpcChannel,'id'|'name'|'handle'|'kind'|'subscribers'|'taste'>>=[
    {id:'novastream',name:'NovaStream Official',handle:'@novastream',kind:'STUDIO',subscribers:8_400_000,taste:'trailers, premiere dates',verified:true},
    {id:'silverpeak',name:'Silver Peak Pictures',handle:'@silverpeakpics',kind:'STUDIO',subscribers:3_900_000,taste:'casting, first looks',verified:true},
    {id:'warnerbros_tg',name:'Warner Bros Studios',handle:'@warnerbros',kind:'STUDIO',subscribers:2_900_000,taste:'franchise trailers',verified:true},
    {id:'universalpics_tg',name:'Universal Pictures',handle:'@universalpics',kind:'STUDIO',subscribers:2_600_000,taste:'blockbuster first looks',verified:true},
    {id:'hollywood_pulse',name:'Hollywood Pulse',handle:'@hollywoodpulse',kind:'NEWS',subscribers:2_150_000,taste:'breaking industry news',verified:true},
    {id:'boxoffice_wire',name:'Box Office Wire',handle:'@boxofficewire',kind:'NEWS',subscribers:486_000,taste:'weekend numbers, no spin',verified:true},
    {id:'fan_hq',name:'Star Fan HQ',handle:'@starfanhq',kind:'FAN',subscribers:128_000,taste:'you, edits, countdowns',loyalty:95},
    {id:'fan_edits',name:'Daily Film Edits',handle:'@dailyfilmedits',kind:'FAN',subscribers:64_500,taste:'scene edits, fancams',loyalty:80},
    {id:'gossip_tg',name:'Blind Item Channel',handle:'@blinditemtg',kind:'GOSSIP',subscribers:912_000,taste:'blind items, timelines',loyalty:-40},
    {id:'critic_tg',name:'The Long Take',handle:'@thelongtake',kind:'CRITIC',subscribers:218_000,taste:'essays, festival coverage',verified:true},
    {id:'merch_tg',name:'Studio Store Drops',handle:'@studiostoredrops',kind:'MERCH',subscribers:340_000,taste:'merch drops, limited runs',verified:true},
    {id:'brand_tg',name:'Lumiere Beauty',handle:'@lumierebeauty',kind:'BRAND',subscribers:1_050_000,taste:'campaigns, ambassadors',verified:true},
    {id:'small_fan',name:'Three Fans And A Dream',handle:'@threefans',kind:'FAN',subscribers:212,taste:'you, since day one',loyalty:100},
  ];
  return base.map(b=>({loyalty:0,memory:[],verified:false,forwardsYou:0,
    avatar:A(`channel-${b.kind.toLowerCase()}.svg`),...b} as TgNpcChannel));
}
export function createTgRealisticState(seed=20261222):TgRealisticState{
  const state:TgRealisticState={version:1,channels:seedTgChannels(),feed:[],group:[],groupMembers:0,
    groupName:'Fan Discussion Group',notifications:[],scam:null,
    starsBalance:0,premiumSubs:0,premiumPriceStars:250,paidPostsEnabled:false,
    consistencyStreak:0,weeksSilent:0,spamThisWeek:0,fanWarActive:false,
    writer:null,manager:{managerName:'Channel Admin (you)',level:1,spamRemoved:0,scamsHandled:0,warsCalmed:0,slowMode:false},
    textHistory:[],groupHistory:[],milestonesHit:[],lastMovieKey:'',lastAwardsWon:0,seed,
    followerHistory:[],
    audienceNote:'Direct channel, loyal core fans, forwards. No algorithm — views are a % of your subscribers. Separate from homepage/X/IG/YT/FB/Reddit.'};
  seedLivingTgFeed(state,1,2026);
  return state;
}
export function migrateTgRealisticState(raw:any):TgRealisticState{
  if(!raw||raw.version!==1||!Array.isArray(raw.channels)) return createTgRealisticState();
  const fresh=createTgRealisticState(raw.seed);
  const channels=raw.channels.length?[...raw.channels]:fresh.channels;
  for(const c of fresh.channels) if(!channels.some((x:any)=>x.id===c.id)) channels.push(c);
  const state={...fresh,...raw,channels,manager:raw.manager||fresh.manager};
  if(!Array.isArray(state.feed)||state.feed.length===0){state.feed=[];seedLivingTgFeed(state,1,2026);}
  return state;
}
/** NPC studio/news/fan channels post their own drops weekly — the
 *  channel list is alive even when the player has posted nothing. */
export function seedLivingTgFeed(state:TgRealisticState,week:number,year:number,count=10):TgPost[]{
  const rng=seededRng(state.seed+year*104729+week*12347+state.feed.length*73);
  const authors=shuffled(state.channels,rng).slice(0,count);
  const posts:TgPost[]=authors.map((ch,i)=>{
    const other=state.channels.filter(c=>c.id!==ch.id)[Math.floor(rng()*(state.channels.length-1))];
    const text=livingText(ch.kind,other.handle,rng,state.textHistory);
    state.textHistory.push(text);
    const eng=engagementForTg(ch.subscribers,0.85,1.5,4,true,rng);
    ch.subscribers+=Math.floor(eng.views*0.0012*(rng()-0.3));
    return {id:`tglive_${year}_${week}_${ch.id}_${state.feed.length+i}`,
      kind:ch.kind==='STUDIO'?'ANNOUNCEMENT':i%4===0?'POLL':'NPC',channelId:ch.id,channelName:ch.name,
      handle:ch.handle,text,week,year,views:eng.views,forwards:eng.forwards,
      reactions:reactionsFor(eng.reactions,true,rng),commentsCount:eng.comments,
      isPlayer:false,eventType:'NPC_LIFE',
      poll:i%4===0?{options:['Opening weekend 🔥','Streaming later','Wait for reviews'],votes:[0,0,0].map((_,j)=>Math.floor(eng.views*(j===0?0.08:j===1?0.04:0.02)))}:undefined};
  });
  state.feed=[...posts,...state.feed].slice(0,80);
  return posts;
}
/** Views = % of subscribers (loyalty/consistency move the %), reactions
 *  and forwards scale off views. No algorithm invents reach. */
export function engagementForTg(subscribers:number,relevance:number,magnitude:number,
  consistency:number,positive:boolean,rng:()=>number){
  const viewPct=clamp(0.18+relevance*0.35+magnitude*0.05+Math.min(0.15,consistency*0.015),0.05,0.92);
  const views=Math.floor(subscribers*viewPct*(0.8+rng()*0.4));
  const reactions=Math.floor(views*(positive?0.04+rng()*0.05:0.015+rng()*0.02));
  const forwards=Math.floor(views*(0.004+rng()*0.012)*(magnitude>=2?2.2:1));
  const comments=Math.floor(views*(0.002+rng()*0.006));
  return {views,viewPct:Math.round(viewPct*100),reactions,forwards,comments};
}
/** A forward from a big channel spikes you; a tiny channel = nothing.
 *  New subs = forwarder subs x conversion, relevance-scaled. */
export function forwardSpike(forwarderSubs:number,relevance:number,rng:()=>number){
  const reached=Math.floor(forwarderSubs*clamp(0.15+relevance*0.3,0.05,0.6)*(0.8+rng()*0.4));
  const newSubs=Math.floor(reached*(0.004+rng()*0.01));
  return {reached,newSubs};
}
/** Paid Stars/premium payout: honest gates, stated rate, 20% tax. */
export function calcTelegramPayout(stars:number,channelSubs:number,premium:boolean){
  if(channelSubs<TG_PAID_SUBS_GATE)
    return {gross:0,tax:0,net:0,eligible:false,
      reason:`Paid posts unlock at ${fmtNum(TG_PAID_SUBS_GATE)} channel subscribers (you: ${fmtNum(channelSubs)}). No fake payout before the gate.`};
  const gross=Math.round(stars*TG_STAR_USD);
  const tax=Math.round(gross*TG_TAX_PCT);
  return {gross,tax,net:gross-tax,eligible:true,
    reason:`${fmtNum(stars)} Stars x $${TG_STAR_USD} = $${gross.toLocaleString()} gross, 20% creator tax, $${(gross-tax).toLocaleString()} net to Telegram Bank -> bank line.${premium?'':' Premium tier needs '+fmtNum(TG_PREMIUM_SUBS_GATE)+' subs.'}`};
}
const POSTS:Record<string,string[]>={
  PREMIERE:['🎬 {movie} premiere tonight. First reactions in the group, no spoilers.','Premiere day for {movie}. You heard it here first, always.'],
  AWARD_WIN:['🏆 We did it. {movie} takes it home. This channel believed first.','Award night: {movie} WINS. Voice note in the group tomorrow.'],
  AWARD_LOSS:['No trophy for {movie} tonight. The work still stands. Thank you for riding with me.','{movie} snubbed, we move. Next one is ours.'],
  BOX_OFFICE:['📊 {movie} at {gross} worldwide. Numbers are real, gratitude is realer.','Box office update: {movie} {gross}. You showed up.'],
  HIT:['🔥 {movie} is a HIT — {gross} and climbing. Exclusive behind-scenes drop Friday.','{movie} overperformed everything. This channel gets the first look at what is next.'],
  FLOP:['{movie} numbers are what they are ({gross}). No spin here, you deserve honesty.','Rough weekend for {movie}. I read every message. We learn, we go again.'],
  REVIEW:['Critics: {critic}% for {movie}. Your reviews in the group matter more.','{movie} reviews in — {critic}%. Poll below: agree or robbery?'],
  SCANDAL:['You will see headlines. Here is what is actually true, from me directly.','No statement through PR. You get it from me first, always.'],
  CASTING:['✍️ Signed. Next role: {movie}. Announcement here before the trades.','Casting news you get first: {movie}. Details in the pinned post.'],
  SET:['🎥 On set for {movie}. Behind-scenes photo dump in the group.','Filming {movie} — day one energy. Exclusive clip for premium subs.'],
  TRAILER:['▶️ {movie} trailer drops here 1 hour before everywhere else.','Trailer day. Channel exclusive first look, then the world.'],
  MILESTONE:['🎉 {subs} subscribers. No algorithm brought you here — you chose this.'],
};
const GROUP_CHAT:Record<string,string[]>={
  FAN:['Day one in this channel and look at us now 😭','The voice note?? I replayed it five times','Countdown to the premiere, who is watching together?','This channel gets news before Twitter every single time','Pinned post updated, go read it before asking lol'],
  HATER:['Channel is just PR with extra steps','Subs only here for the leaks, be honest','Ratio in the group chat is crazy'],
  MOD:['Reminder: no spoiler screenshots, slow mode if it gets heated.','Spam links = instant ban. Report, do not click.','Keep it about the films, not each other.'],
};
const SPAM=['🚀 FREE CRYPTO AIRDROP claim now!!!','💸 Invest $100 get $1000 guaranteed DM me','🔞 Hot singles in your area click link','🎁 You won a phone! Verify wallet to claim'];
function reactionsFor(total:number,positive:boolean,rng:()=>number):TgReaction[]{
  const pool=positive?['❤️','🔥','👏','😍','🎉']:['😢','🤔','👎','💔','🙏'];
  let left=total;const out:TgReaction[]=[];
  pool.forEach((e,i)=>{const c=i===pool.length-1?left:Math.floor(total*(0.45-i*0.08)*(0.8+rng()*0.4));
    const v=Math.max(0,Math.min(left,c));left-=v;if(v>0)out.push({emoji:e,count:v});});
  return out;
}
function postText(ev:TgEvent,subs:number,history:string[],rng:()=>number){
  const pool=(POSTS[ev.type]||POSTS.PREMIERE).map(c=>c
    .replace('{movie}',ev.movieTitle||'the film')
    .replace('{gross}',ev.gross?`$${fmtNum(ev.gross)}`:'numbers pending')
    .replace('{critic}',ev.criticScore?String(ev.criticScore):'—')
    .replace('{subs}',fmtNum(subs)));
  return pickNonRepetitive(pool,history,rng);
}
export interface TgWeekInput{
  playerName:string; tgSubs:number; homepageFans:number; fameXp:number;
  crossPlatformFollowers:number; // X+IG+YT+FB+RD real followers (discovery source)
  week:number; year:number; events:TgEvent[]; playerPosted:boolean; premium:boolean;
}
export interface TgWeekResult{subDelta:number;revenueStars:number;revenueUsd:number;lines:string[];notifications:TgNotification[]}
export function processTgWeek(state:TgRealisticState,input:TgWeekInput):TgWeekResult{
  const rng=seededRng(state.seed+input.week*6151+input.year*104729);
  const lines:string[]=[];const notifs:TgNotification[]=[];
  let delta=0,revenueStars=0;
  const notify=(kind:string,text:string)=>{const n={id:`tgn_${input.year}_${input.week}_${notifs.length}`,week:input.week,year:input.year,kind,text,read:false};notifs.push(n);state.notifications.unshift(n);};
  seedLivingTgFeed(state,input.week,input.year,8); // living NPC channels, always
  const posted=input.playerPosted||input.events.length>0;
  if(posted){state.consistencyStreak++;state.weeksSilent=0;}
  else{state.weeksSilent++;state.consistencyStreak=0;}
  // Cross-platform discovery: a slice of your other audiences finds the
  // channel when something real happens. Nobody + no event = ~0.
  if(input.events.length>0&&input.crossPlatformFollowers>0){
    const found=Math.floor(input.crossPlatformFollowers*0.0006*(0.7+rng()*0.6));
    if(found>0){delta+=found;lines.push(`✈️ +${fmtNum(found)} found the channel from your other platforms.`);}
  }
  // Event posts on YOUR channel + NPC channel coverage/forwards.
  for(const ev of input.events){
    const text=postText(ev,input.tgSubs,state.textHistory,rng);
    if(!(isTooSimilar(text,state.textHistory)&&state.textHistory.length>3)){
      state.textHistory.push(text);
      const eng=engagementForTg(input.tgSubs,0.85,ev.magnitude,state.consistencyStreak,ev.positive,rng);
      const post:TgPost={id:`tgp_${input.year}_${input.week}_${state.feed.length}`,
        kind:ev.type==='TRAILER'?'EXCLUSIVE':ev.type==='AWARD_WIN'?'VOICE_NOTE':'ANNOUNCEMENT',
        channelId:'player',channelName:`${input.playerName} Official`,handle:'@you',
        text,week:input.week,year:input.year,views:eng.views,forwards:eng.forwards,
        reactions:reactionsFor(eng.reactions,ev.positive,rng),commentsCount:eng.comments,
        isPlayer:true,eventType:ev.type,exclusive:ev.type==='TRAILER'};
      state.feed.unshift(post);
      lines.push(`✈️ Channel post: ${fmtNum(eng.views)} views (${eng.viewPct}% of subs), ${fmtNum(eng.forwards)} forwards.`);
      // Exclusive leak risk: early trailer can leak to other platforms.
      if(post.exclusive&&input.tgSubs>50000&&rng()<0.3){
        post.leaked=true;
        notify('LEAK','⚠️ Your channel-exclusive trailer leaked to X. Exclusivity builds loyalty — and leak risk. Subs still grew.');
        delta+=Math.floor(input.tgSubs*0.004);
      }
    }
    // NPC channels cover real events; big ones may forward you.
    const cover=state.channels.filter(c=>
      ev.type==='SCANDAL'?['GOSSIP','NEWS'].includes(c.kind)
      :ev.type==='BOX_OFFICE'||ev.type==='HIT'||ev.type==='FLOP'?['NEWS','CRITIC','FAN'].includes(c.kind)
      :['STUDIO','NEWS','FAN','BRAND'].includes(c.kind));
    for(const ch of cover){
      const notice=input.tgSubs<1000&&ch.subscribers>1_000_000&&ev.magnitude<2?0.01
        :clamp(0.2+ev.magnitude*0.22+(ch.loyalty>50?0.35:0),0,0.97);
      if(rng()>notice)continue;
      const eng=engagementForTg(ch.subscribers,0.7,ev.magnitude,4,ev.positive,rng);
      const npcText=pickNonRepetitive([
        `${ev.movieTitle||'The film'}: ${ev.type==='BOX_OFFICE'||ev.type==='HIT'||ev.type==='FLOP'?`$${fmtNum(ev.gross||0)} worldwide`:'full story in channel'}.`,
        `Update — ${input.playerName} / ${ev.movieTitle||'new project'}. Details pinned.`,
        ev.positive?`Big week for ${input.playerName}. ${ev.movieTitle||''} momentum is real.`:`Rough week for ${input.playerName}. What we know so far.`,
      ],state.textHistory.slice(-20),rng);
      state.textHistory.push(npcText);
      state.feed.unshift({id:`tgnpc_${ch.id}_${input.year}_${input.week}`,
        kind:'NPC',channelId:ch.id,channelName:ch.name,handle:ch.handle,text:npcText,
        week:input.week,year:input.year,views:eng.views,forwards:eng.forwards,
        reactions:reactionsFor(eng.reactions,ev.positive,rng),commentsCount:eng.comments,
        isPlayer:false,eventType:ev.type});
      ch.subscribers+=Math.floor(eng.views*0.001);
      ch.memory.push(`${ev.type} wk${input.week}`);ch.memory=ch.memory.slice(-6);
      // Forward: size decides the spike.
      if(ev.positive&&ev.magnitude>=2&&rng()<clamp(0.15+ch.loyalty/200,0.05,0.8)){
        const spike=forwardSpike(ch.subscribers,0.8,rng);
        ch.forwardsYou++;delta+=spike.newSubs;
        notify('FORWARD',`↪️ ${ch.name} (${fmtNum(ch.subscribers)} subs) forwarded your post — +${fmtNum(spike.newSubs)} subscribers.`);
        lines.push(`↪️ Forwarded by ${ch.name}: +${fmtNum(spike.newSubs)} subs.`);
      }
    }
    if(ev.type==='SCANDAL'){
      const drop=Math.floor(input.tgSubs*(0.008+rng()*0.012)); // loyal core: smaller drop than X
      delta-=drop;lines.push(`✈️ Scandal: −${fmtNum(drop)} subs. Loyal core mostly stays.`);
      // Scam impersonators appear when you are famous + in headlines.
      if(!state.scam&&input.tgSubs>=10000){
        state.scam={id:`scam_${input.year}_${input.week}`,fakeHandle:`@you_official_giveaway`,
          fakeSubs:Math.floor(input.tgSubs*0.02)+500,week:input.week,year:input.year,
          status:'ACTIVE',victims:Math.floor(input.tgSubs*0.001)};
        notify('SCAM',`🚨 Impersonator channel ${state.scam.fakeHandle} (${fmtNum(state.scam.fakeSubs)} subs) is scamming fans. Report it and warn the channel.`);
      }
    }
    if(ev.type==='AWARD_WIN')delta+=Math.floor(input.tgSubs*0.01+100);
  }
  // Discussion group: real members from real subs, chat only on activity.
  state.groupMembers=Math.max(state.groupMembers,Math.floor((input.tgSubs+delta)*0.22));
  if(posted&&state.groupMembers>50){
    const n=clamp(Math.floor(state.groupMembers/20000),2,7);
    for(let i=0;i<n;i++){
      const kind=state.fanWarActive&&i===0?'HATER':'FAN';
      const text=pickNonRepetitive(GROUP_CHAT[kind],state.groupHistory.slice(-25),rng);
      state.groupHistory.push(text);
      state.group.unshift({id:`tgg_${input.year}_${input.week}_${i}`,author:kind==='HATER'?'rival_fan_88':`fan_${Math.floor(rng()*900+100)}`,
        authorKind:kind,text,week:input.week,year:input.year,reactions:Math.floor(state.groupMembers*0.002*rng())});
    }
    // Spam bots scale with group size; manager removes most.
    state.spamThisWeek=state.groupMembers>5000?clamp(Math.floor(state.groupMembers/8000),1,12):0;
    for(let i=0;i<Math.min(3,state.spamThisWeek);i++){
      const removed=rng()*100<55+state.manager.level*8;
      if(removed)state.manager.spamRemoved++;
      state.group.unshift({id:`tgspam_${input.year}_${input.week}_${i}`,author:`crypto_king_${Math.floor(rng()*9000)}`,
        authorKind:'SPAM_BOT',text:SPAM[Math.floor(rng()*SPAM.length)],week:input.week,year:input.year,
        reactions:0,removed});
    }
    if(state.spamThisWeek>0)lines.push(`🤖 ${state.spamThisWeek} spam bots in the group — admin removed most. Manager level up = cleaner group.`);
  }
  // Fan war: only at real scale + a trigger event.
  const warTrigger=input.events.some(e=>['AWARD_LOSS','SCANDAL','FLOP'].includes(e.type));
  if(input.tgSubs>=TG_FAN_WAR_SUBS&&warTrigger&&!state.fanWarActive){
    state.fanWarActive=true;
    notify('FAN_WAR','⚔️ Fan war in the discussion group — rival fans raiding. Slow mode + mods, or let them cook?');
  }
  // Paid revenue: premium subs + paid post Stars, only past gates.
  if(input.tgSubs>=TG_PREMIUM_SUBS_GATE){
    const target=Math.floor(input.tgSubs*0.004); // 0.4% convert to premium
    state.premiumSubs+=Math.floor((target-state.premiumSubs)*0.25);
    revenueStars+=state.premiumSubs*state.premiumPriceStars;
  }
  if(state.paidPostsEnabled&&input.tgSubs>=TG_PAID_SUBS_GATE&&posted){
    revenueStars+=Math.floor(input.tgSubs*0.006*50); // 0.6% unlock paid post @50 Stars
  }
  state.starsBalance+=revenueStars;
  const payout=calcTelegramPayout(revenueStars,input.tgSubs,input.premium);
  // Silence/spam decay: no algorithm saves a dead channel.
  if(!posted&&input.tgSubs>500){
    const drop=Math.floor(input.tgSubs*(0.004+state.weeksSilent*0.002));
    delta-=drop;lines.push(`✈️ Silent channel (${state.weeksSilent}wk) — −${fmtNum(drop)} subs. No algorithm, no mercy.`);
  }
  if(state.spamThisWeek>=8&&state.manager.level<3){
    const drop=Math.floor(input.tgSubs*0.002);delta-=drop;
    lines.push(`🤖 Spam flooding the group — −${fmtNum(drop)} subs. Upgrade admin/manager.`);
  }
  for(const m of[1000,10000,100000,500000,1000000,5000000]){
    if(input.tgSubs+delta>=m&&!state.milestonesHit.includes(m)){
      state.milestonesHit.push(m);
      notify('MILESTONE',`🎉 ${fmtNum(m)} Telegram subscribers — direct audience, separate from every platform.`);
    }
  }
  state.feed=state.feed.slice(0,80);state.group=state.group.slice(0,60);
  state.notifications=state.notifications.slice(0,40);
  if(delta!==0)state.followerHistory.unshift({week:input.week,year:input.year,
    followers:Math.max(0,input.tgSubs+delta),delta,
    reason:input.events.map(e=>e.type).join(',')||'quiet'});
  return {subDelta:delta,revenueStars,revenueUsd:payout.eligible?payout.gross:0,lines,notifications:notifs};
}
/** Player channel post: announcement / voice / poll / exclusive / paid. */
export function playerPostTg(state:TgRealisticState,kind:TgPostKind,text:string,
  subs:number,week:number,year:number,playerName='You'){
  const rng=seededRng(state.seed+week*1049+text.length*31+subs%997);
  if(kind==='PAID'&&subs<TG_PAID_SUBS_GATE)
    return {success:false,views:0,subDelta:0,starsEarned:0,
      message:`Paid posts unlock at ${fmtNum(TG_PAID_SUBS_GATE)} subscribers (you: ${fmtNum(subs)}). Grow the channel first.`};
  const eng=engagementForTg(subs,kind==='EXCLUSIVE'?0.95:0.8,kind==='EXCLUSIVE'?2:1,
    state.consistencyStreak,true,rng);
  const stars=kind==='PAID'?Math.floor(eng.views*0.01*50):0;
  if(stars)state.starsBalance+=stars;
  const post:TgPost={id:`tgpp_${year}_${week}_${state.feed.length}`,kind,channelId:'player',
    channelName:`${playerName} Official`,handle:'@you',text,week,year,views:eng.views,
    forwards:eng.forwards,reactions:reactionsFor(eng.reactions,true,rng),
    commentsCount:eng.comments,isPlayer:true,isPaid:kind==='PAID',starsEarned:stars||undefined,
    exclusive:kind==='EXCLUSIVE',eventType:'PLAYER',
    poll:kind==='POLL'?{options:['Yes 🔥','No','Wait and see'],votes:[0,0,0].map((_,i)=>Math.floor(eng.views*(i===0?0.09:i===1?0.03:0.05)))}:undefined};
  state.feed.unshift(post);state.textHistory.push(text);
  state.consistencyStreak++;state.weeksSilent=0;
  const subDelta=Math.floor(eng.forwards*0.02);
  return {success:true,post,views:eng.views,viewPct:eng.viewPct,subDelta,starsEarned:stars,
    message:kind==='PAID'?`⭐ Paid post: ${fmtNum(eng.views)} views, ${fmtNum(stars)} Stars earned (~$${Math.round(stars*TG_STAR_USD)} gross before 20% tax).`
      :kind==='POLL'?`📊 Poll live: ${fmtNum(eng.views)} views (${eng.viewPct}% of subs), votes coming in.`
      :`📣 Posted: ${fmtNum(eng.views)} views (${eng.viewPct}% of ${fmtNum(subs)} subs), ${fmtNum(eng.forwards)} forwards.`};
}
export function votePollTg(state:TgRealisticState,postId:string,option:number){
  const post=state.feed.find(p=>p.id===postId);
  if(!post?.poll||option<0||option>=post.poll.options.length)
    return {success:false,message:'Poll not found.'};
  post.poll.votes[option]++;
  const total=post.poll.votes.reduce((a,b)=>a+b,0);
  return {success:true,message:`Voted "${post.poll.options[option]}" — ${fmtNum(total)} total votes.`,
    pct:Math.round(post.poll.votes[option]/Math.max(1,total)*100)};
}
export function reactTg(state:TgRealisticState,postId:string,emoji:string){
  const post=state.feed.find(p=>p.id===postId);
  if(!post)return{success:false,message:'Post not found.'};
  const r=post.reactions.find(x=>x.emoji===emoji);
  if(r)r.count++;else post.reactions.push({emoji,count:1});
  return{success:true,message:`Reacted ${emoji}`};
}
export function groupMessageTg(state:TgRealisticState,text:string,week:number,year:number){
  state.group.unshift({id:`tgpm_${year}_${week}_${state.group.length}`,author:'You',
    authorKind:'PLAYER',text,week,year,reactions:0});
  return{success:true,message:'Message sent to the discussion group. Fans are replying.'};
}
/** Scam impersonator: report + warn, or ignore and victims grow. */
export function respondScam(state:TgRealisticState,action:'REPORT'|'WARN'|'IGNORE',subs:number,week:number,year:number){
  const scam=state.scam;
  if(!scam||scam.status!=='ACTIVE')return{success:false,subDelta:0,message:'No active impersonator.'};
  state.manager.scamsHandled++;
  if(action==='REPORT'){scam.status='REPORTED';state.scam=null;
    const gained=Math.floor(subs*0.002);
    return{success:true,subDelta:gained,message:`🚨 Reported ${scam.fakeHandle} — channel removed. Fans thank you, +${fmtNum(gained)} subs.`};}
  if(action==='WARN'){scam.status='WARNED';
    state.feed.unshift({id:`tgwarn_${year}_${week}`,kind:'ANNOUNCEMENT',channelId:'player',
      channelName:'You Official',handle:'@you',
      text:`⚠️ WARNING: ${scam.fakeHandle} is NOT me. I never run giveaways asking for wallet verification. Report and block.`,
      week,year,views:Math.floor(subs*0.7),forwards:Math.floor(subs*0.02),
      reactions:[{emoji:'🙏',count:Math.floor(subs*0.03)}],commentsCount:Math.floor(subs*0.004),
      isPlayer:true,eventType:'PLAYER'});
    state.scam=null;
    return{success:true,subDelta:0,message:'Warning pinned to your channel. Victims stop, trust up.'};}
  scam.status='IGNORED';scam.victims*=3;state.scam=null;
  const drop=Math.floor(subs*0.005);
  return{success:true,subDelta:-drop,message:`Ignored the impersonator — ${fmtNum(scam.victims)} fans scammed, blame lands on you. −${fmtNum(drop)} subs.`};
}
export function calmFanWar(state:TgRealisticState,action:'SLOW_MODE'|'LET_COOK',subs:number){
  if(!state.fanWarActive)return{success:false,subDelta:0,message:'No fan war active.'};
  state.fanWarActive=false;state.manager.warsCalmed++;
  if(action==='SLOW_MODE'){state.manager.slowMode=true;
    state.group.unshift({id:`tgmod_${Date.now()}`,author:'Admin',authorKind:'MOD',
      text:GROUP_CHAT.MOD[0],week:0,year:0,reactions:0});
    return{success:true,subDelta:0,message:'🐌 Slow mode on, mods active. War calmed, group stays loyal.'};}
  const gained=Math.floor(subs*0.003);
  return{success:true,subDelta:gained,message:`🔥 Let them cook — your fans won the raid, +${fmtNum(gained)} subs. Risky, this time it paid.`};
}
export function cleanSpam(state:TgRealisticState){
  const before=state.group.filter(m=>m.authorKind==='SPAM_BOT'&&!m.removed).length;
  state.group.forEach(m=>{if(m.authorKind==='SPAM_BOT')m.removed=true;});
  state.manager.spamRemoved+=before;state.spamThisWeek=0;
  return{success:true,removed:before,message:before?`🧹 Removed ${before} spam messages. Group clean.`:'Group already clean.'};
}
export function togglePaidPosts(state:TgRealisticState,subs:number){
  if(subs<TG_PAID_SUBS_GATE)
    return{success:false,message:`Paid posts unlock at ${fmtNum(TG_PAID_SUBS_GATE)} subscribers (you: ${fmtNum(subs)}).`};
  state.paidPostsEnabled=!state.paidPostsEnabled;
  return{success:true,enabled:state.paidPostsEnabled,
    message:state.paidPostsEnabled?'⭐ Paid posts ON — Stars revenue accrues to Telegram Bank, 20% tax at payout.':'Paid posts OFF.'};
}
/** Writer = channel voice / exclusive-drop planner, NOT X clapbacks. */
export function ensureTgWriter(state:TgRealisticState,writerId:string,specialty:string,tier:number):TgWriterState{
  if(!state.writer||state.writer.writerId!==writerId){
    const personality:TgWriterState['personality']=
      specialty.includes('Gossip')?'EXCLUSIVE_PLANNER':specialty.includes('Comedy')||specialty.includes('Meme')?'POLL_MASTER'
      :tier>=3?'CHANNEL_VOICE':'LOYALTY_KEEPER';
    state.writer={writerId,personality,voiceLearned:0,postsWritten:0,history:[]};
  }
  return state.writer;
}
export function tgWriterPost(state:TgRealisticState,subs:number,movieTitle:string|undefined,week:number,year:number){
  const w=state.writer||ensureTgWriter(state,'tg_writer','Film',1);
  const rng=seededRng(state.seed+week*887+w.postsWritten);
  const drafts:Record<TgWriterState['personality'],string[]>={
    CHANNEL_VOICE:[`Morning, channel. ${movieTitle||'The film'} update you get before anyone else — pinned post has the details.`,
      `No PR voice here. ${movieTitle||'This project'} is the hardest thing I have done and you will see why first.`],
    EXCLUSIVE_PLANNER:[`🔒 Channel exclusive: ${movieTitle||'the film'} first look drops here Friday, everywhere else Monday.`,
      `Premium subs: early ${movieTitle||'trailer'} access + Q&A this week. Loyalty gets rewarded here.`],
    POLL_MASTER:[`📊 Poll: ${movieTitle||'the film'} — sequel or new story next? Vote, I actually read results.`,
      `📊 Premiere watch party in the group — yes or yes? Vote below.`],
    LOYALTY_KEEPER:[`Thank you for being here before the numbers. ${movieTitle||'This one'} is for the day-ones.`,
      `Weekly check-in, channel. What do you want more of: voice notes, set photos, or Q&As?`],
  };
  const text=pickNonRepetitive(drafts[w.personality],w.history.slice(-20),rng);
  w.history.push(text);w.postsWritten++;w.voiceLearned=clamp(w.voiceLearned+4,0,100);
  const kind:TgPostKind=w.personality==='POLL_MASTER'?'POLL':w.personality==='EXCLUSIVE_PLANNER'?'EXCLUSIVE':'ANNOUNCEMENT';
  const res=playerPostTg(state,kind,text,subs,week,year);
  return {text,personality:w.personality,views:res.views,subDelta:res.subDelta,
    note:`${w.personality} writer: direct channel post, ${fmtNum(res.views)} views from your own subs. No algorithm, no invented reach.`};
}
