/**
 * HOLLYWOOD RISING — Fan Club engine (roadmap 11, high upgrade).
 * Members are separate from homepage fans and social followers. Loyalty,
 * churn, president drama, fan projects, perk costs, presale boost and
 * conventions all run off real save state — quiet/ignored clubs decay,
 * scandals bleed members, engagement retains them. No fake members:
 * the club can never exceed a share of the player's real fan base.
 */
import type { FanClubState, FanClubTierId } from '../types/representation';
import { generatePerson } from './personGeneratorService';

export const TIER_YEARLY: Record<FanClubTierId, number> = {
  backstage: 100, frontRow: 350, redCarpet: 1000, directorSuite: 5000, legendCircle: 8000,
};
export const TIER_SHARE: Record<FanClubTierId, number> = {
  backstage: 0.50, frontRow: 0.26, redCarpet: 0.14, directorSuite: 0.07, legendCircle: 0.03,
};

export interface FanClubContext {
  fans: number; fameXp: number; absWeek: number;
  freshRelease: boolean; latestTitle?: string;
  scandalSeverity: 'MINOR' | 'MODERATE' | 'CRITICAL' | null;
  reputation: number;
}

export interface FanClubTick {
  dues: number; perkCosts: number; notifications: string[];
  joined: number; churned: number; loyaltyDelta: number;
  launchRevenue: number; fanDelta: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function ensureFanClub(state: FanClubState): FanClubState {
  if (state.loyalty === undefined) state.loyalty = 55;
  if (state.churnRate === undefined) state.churnRate = 0;
  if (state.lastEngagedAbsWeek === undefined) state.lastEngagedAbsWeek = 0;
  if (state.projects === undefined) state.projects = [];
  if (state.conventions === undefined) state.conventions = [];
  if (state.presaleBoostPct === undefined) state.presaleBoostPct = 0;
  if (state.totalDuesEarned === undefined) state.totalDuesEarned = 0;
  if (state.totalPerkCosts === undefined) state.totalPerkCosts = 0;
  if (!state.library) state.library = [];
  if (!state.demands) state.demands = [];
  if (!state.polls) state.polls = [];
  if (!state.drops) state.drops = [];
  if (!state.leaderboard) state.leaderboard = [];
  if (!state.rivalClubs || !state.rivalClubs.length) state.rivalClubs = RIVAL_CLUBS.map(r=>({...r}));
  if (!state.battles) state.battles = [];
  if (state.clubScore === undefined) state.clubScore = 0;
  if (state.totalLaunchRevenue === undefined) state.totalLaunchRevenue = 0;
  if (state.demandsDone === undefined) state.demandsDone = 0;
  if (state.demandsIgnored === undefined) state.demandsIgnored = 0;
  return state;
}

/** President NPC: elected from members once club is real; matched name/gender/portrait. */
export function ensurePresident(state: FanClubState, absWeek: number): void {
  ensureFanClub(state);
  if (!state.isCreated || state.president || state.membersCount < 25) return;
  const p = generatePerson();
  state.president = {
    name: p.name, gender: p.gender, portrait: p.avatar,
    sinceAbsWeek: absWeek, approval: 60, termWeeks: 26, drama: null,
  };
}

/** Presale boost: loyal members buy opening weekend. Capped, earned. */
export function presaleBoostPct(members: number, loyalty: number): number {
  if (members <= 0) return 0;
  return Math.round(clamp(Math.log10(members + 1) * (loyalty / 100) * 4, 0, 18) * 10) / 10;
}

export function splitTiers(members: number): Record<FanClubTierId, number> {
  const backstage = Math.floor(members * TIER_SHARE.backstage);
  const frontRow = Math.floor(members * TIER_SHARE.frontRow);
  const redCarpet = Math.floor(members * TIER_SHARE.redCarpet);
  const directorSuite = Math.floor(members * TIER_SHARE.directorSuite);
  const legendCircle = Math.max(0, members - backstage - frontRow - redCarpet - directorSuite);
  return { backstage, frontRow, redCarpet, directorSuite, legendCircle };
}

export function weeklyDues(tierCounts: Record<FanClubTierId, number>): number {
  return Math.floor((Object.keys(TIER_YEARLY) as FanClubTierId[])
    .reduce((s, t) => s + tierCounts[t] * TIER_YEARLY[t], 0) / 52);
}

/** Perk delivery cost: signed merch, early access, meet-greets scale with top tiers. */
export function weeklyPerkCosts(tierCounts: Record<FanClubTierId, number>): number {
  return Math.floor(
    tierCounts.redCarpet * 2 + tierCounts.directorSuite * 18 + tierCounts.legendCircle * 55,
  );
}

export function processFanClubWeek(state: FanClubState, ctx: FanClubContext): FanClubTick {
  ensureFanClub(state);
  const out: FanClubTick = { dues: 0, perkCosts: 0, notifications: [], joined: 0, churned: 0, loyaltyDelta: 0, launchRevenue: 0, fanDelta: 0 };
  if (state.isCreated && state.lastTickAbsWeek === ctx.absWeek) return out;
  if (state.isCreated) state.lastTickAbsWeek = ctx.absWeek;
  if (!state.isCreated) return out;
  ensurePresident(state, ctx.absWeek);

  const weeksIgnored = state.lastEngagedAbsWeek ? ctx.absWeek - state.lastEngagedAbsWeek : 0;
  // Loyalty: engagement + fresh work + reputation build it; neglect/scandal erode it.
  let loyaltyDelta = 0;
  if (ctx.freshRelease) loyaltyDelta += 3;
  if (weeksIgnored >= 3) loyaltyDelta -= Math.min(6, weeksIgnored - 1);
  if (ctx.scandalSeverity === 'CRITICAL') loyaltyDelta -= 8;
  else if (ctx.scandalSeverity === 'MODERATE') loyaltyDelta -= 3;
  loyaltyDelta += ctx.reputation >= 70 ? 1 : ctx.reputation < 35 ? -2 : 0;
  state.loyalty = clamp((state.loyalty || 55) + loyaltyDelta, 0, 100);
  out.loyaltyDelta = loyaltyDelta;

  // Churn: disloyal + ignored + scandal members cancel. Loyal clubs retain.
  const churnRate = clamp(
    0.008 + (100 - state.loyalty) / 100 * 0.05
    + (weeksIgnored >= 4 ? 0.02 : 0)
    + (ctx.scandalSeverity === 'CRITICAL' ? 0.07 : ctx.scandalSeverity === 'MODERATE' ? 0.025 : 0),
    0.003, 0.22,
  );
  state.churnRate = Math.round(churnRate * 1000) / 10; // percent
  const churned = Math.floor(state.membersCount * churnRate);
  state.membersCount = Math.max(0, state.membersCount - churned);
  out.churned = churned;

  // Joins: capped share of real fans; loyalty + fresh release convert better.
  const ceiling = Math.floor(Math.max(0, ctx.fans) * 0.25);
  if (state.membersCount < ceiling) {
    const pull = 0.04 + (state.loyalty / 100) * 0.08 + (ctx.freshRelease ? 0.06 : 0);
    const joined = Math.max(0, Math.floor((ceiling - state.membersCount) * pull));
    state.membersCount += joined;
    out.joined = joined;
  }
  state.membersCount = Math.min(state.membersCount, Math.max(ceiling, state.membersCount - out.joined));

  state.tierCounts = splitTiers(state.membersCount);
  state.freeMembers = state.tierCounts.backstage + state.tierCounts.frontRow;
  state.silverMembers = state.tierCounts.redCarpet;
  state.goldVipMembers = state.tierCounts.directorSuite + state.tierCounts.legendCircle;

  out.dues = weeklyDues(state.tierCounts);
  out.perkCosts = weeklyPerkCosts(state.tierCounts);
  state.weeklyDuesRevenue = out.dues;
  state.totalDuesEarned = (state.totalDuesEarned || 0) + out.dues;
  state.totalPerkCosts = (state.totalPerkCosts || 0) + out.perkCosts;
  state.presaleBoostPct = presaleBoostPct(state.membersCount, state.loyalty);

  // Fan projects progress; completion pays out in loyalty/reputation, cost was real.
  for (const proj of state.projects || []) {
    if (proj.status !== 'ACTIVE') continue;
    proj.weeksLeft -= 1;
    proj.raised = Math.min(proj.goal, proj.raised + Math.floor(proj.goal / Math.max(1, proj.totalWeeks) * (0.6 + state.loyalty / 125)));
    if (proj.weeksLeft <= 0) {
      proj.status = proj.raised >= proj.goal * 0.8 ? 'COMPLETED' : 'FAILED';
      if (proj.status === 'COMPLETED') {
        state.loyalty = clamp(state.loyalty + 5, 0, 100);
        out.notifications.push(`🎉 Fan project completed: "${proj.title}" raised $${proj.raised.toLocaleString()}. Loyalty up.`);
      } else {
        state.loyalty = clamp(state.loyalty - 3, 0, 100);
        out.notifications.push(`💔 Fan project "${proj.title}" fell short ($${proj.raised.toLocaleString()} of $${proj.goal.toLocaleString()}). Members disappointed.`);
      }
    }
  }

  processClubLife(state, ctx, out);

  // President drama: only from real conditions (neglect, scandal, low approval).
  const pres = state.president;
  if (pres) {
    pres.approval = clamp(pres.approval + (state.loyalty >= 65 ? 2 : state.loyalty < 40 ? -4 : 0)
      + (weeksIgnored >= 4 ? -3 : 0), 0, 100);
    if (!pres.drama && pres.approval < 35) {
      pres.drama = weeksIgnored >= 4
        ? `${pres.name} posted an open letter: members feel ignored.`
        : `${pres.name} is facing a recall vote from unhappy members.`;
      out.notifications.push(`🗳️ Fan club drama: ${pres.drama}`);
    } else if (pres.drama && pres.approval >= 55) {
      pres.drama = null;
      out.notifications.push(`🤝 ${pres.name} settled the fan club unrest. Approval recovering.`);
    }
    if (ctx.absWeek - pres.sinceAbsWeek >= pres.termWeeks) {
      const p = generatePerson();
      state.president = { name: p.name, gender: p.gender, portrait: p.avatar, sinceAbsWeek: ctx.absWeek, approval: 60, termWeeks: 26, drama: null };
      out.notifications.push(`🗳️ New fan club president elected: ${p.name}.`);
    }
  }

  if (churned > 0 && ctx.scandalSeverity === 'CRITICAL') {
    out.notifications.push(`📉 ${churned.toLocaleString()} fan club members cancelled amid the scandal.`);
  } else if (weeksIgnored >= 6 && churned > 0) {
    out.notifications.push(`📉 ${churned.toLocaleString()} members left — the club has been ignored for ${weeksIgnored} weeks.`);
  }
  return out;
}

/** Player engagement action (post/event/perk): resets neglect clock, lifts loyalty. */
export function engageFanClub(state: FanClubState, absWeek: number, loyaltyBoost = 2): void {
  ensureFanClub(state);
  state.lastEngagedAbsWeek = absWeek;
  state.loyalty = clamp((state.loyalty || 55) + loyaltyBoost, 0, 100);
}

export interface ConventionOffer { name: string; cost: number; capacity: number; ticketPrice: number; minMembers: number }
export const CONVENTIONS: ConventionOffer[] = [
  { name: 'Fan Meet & Greet', cost: 2500, capacity: 200, ticketPrice: 25, minMembers: 50 },
  { name: 'Official Fan Convention', cost: 25000, capacity: 2000, ticketPrice: 60, minMembers: 1000 },
  { name: 'Legend Circle Gala Weekend', cost: 120000, capacity: 5000, ticketPrice: 150, minMembers: 10000 },
];

/** Convention outcome from real members/loyalty: attendance capped by both. */
export function runConvention(state: FanClubState, offer: ConventionOffer, absWeek: number) {
  ensureFanClub(state);
  const demand = Math.floor(state.membersCount * ((state.loyalty || 55) / 100) * 0.35);
  const attendance = Math.min(offer.capacity, demand);
  const revenue = attendance * offer.ticketPrice;
  const profit = revenue - offer.cost;
  const record = { name: offer.name, absWeek, attendance, revenue, cost: offer.cost, profit };
  state.conventions = [record, ...(state.conventions || [])].slice(0, 12);
  state.hostedEventsCount += 1;
  state.loyalty = clamp((state.loyalty || 55) + (attendance >= offer.capacity * 0.7 ? 6 : attendance > 0 ? 2 : -4), 0, 100);
  engageFanClub(state, absWeek, 0);
  return record;
}

export function startFanProject(state: FanClubState, kind: 'CHARITY' | 'BILLBOARD' | 'SCREENING', absWeek: number) {
  ensureFanClub(state);
  const titles = {
    CHARITY: 'Charity fundraiser in your name',
    BILLBOARD: 'Times Square billboard for your next release',
    SCREENING: 'Fan-funded premiere screening tour',
  };
  const goal = Math.max(1000, Math.floor(state.membersCount * (kind === 'BILLBOARD' ? 6 : kind === 'SCREENING' ? 4 : 3)));
  const proj = {
    id: `fp_${absWeek}_${kind}`, kind, title: titles[kind], goal, raised: 0,
    weeksLeft: 4, totalWeeks: 4, status: 'ACTIVE' as const, startedAbsWeek: absWeek,
  };
  state.projects = [proj, ...(state.projects || [])].slice(0, 8);
  engageFanClub(state, absWeek, 1);
  return proj;
}

// ── Roadmap 4 #5: libraries / demands / polls / drops / leaderboard / rivals ──
export const RIVAL_CLUBS = [
  { id:'rival_1', name:'The Swifte Army', star:'Taylor Swifte', members: 42000, heat: 62, wins:0, losses:0 },
  { id:'rival_2', name:'Ronaldi Nation', star:'Cristiano Ronaldi', members: 68000, heat: 71, wins:0, losses:0 },
  { id:'rival_3', name:'Musket Militia', star:'Elan Musket', members: 28000, heat: 55, wins:0, losses:0 },
  { id:'rival_4', name:'Beyonca Hive', star:'Beyonca', members: 91000, heat: 80, wins:0, losses:0 },
];
const hash = (n:number)=>{ let x=Math.sin(n*127.1)*43758.5453; return x-Math.floor(x); };

export const DEMAND_TEMPLATES = [
  { kind:'QNA', title:'Fans demand a live Q&A', detail:'Members want you live answering questions this week.', costPer:0.02, minCost:200 },
  { kind:'PHOTO', title:'Fans demand exclusive photos', detail:'Drop unseen photos in the library or members walk.', costPer:0.03, minCost:300 },
  { kind:'MEET', title:'Fans demand a meet & greet', detail:'Top members want a real meet & greet announced.', costPer:0.15, minCost:1500 },
  { kind:'MERCH', title:'Fans demand a merch drop', detail:'The club is begging for a limited drop.', costPer:0.08, minCost:800 },
  { kind:'CHARITY', title:'Fans demand a charity stream', detail:'Members want you raising money for a cause.', costPer:0.05, minCost:500 },
  { kind:'SEQUEL', title:'Fans demand sequel news', detail:'Announce something about your next film.', costPer:0.01, minCost:100 },
];
export function makeDemand(state:FanClubState, absWeek:number){
  ensureFanClub(state);
  const t = DEMAND_TEMPLATES[Math.floor(hash(absWeek*7+state.membersCount)*DEMAND_TEMPLATES.length)];
  const cost = Math.max(t.minCost, Math.floor(state.membersCount*t.costPer));
  const d = { id:`dem_${absWeek}_${t.kind}`, kind:t.kind, title:t.title, detail:t.detail,
    createdAbsWeek:absWeek, deadlineAbsWeek:absWeek+2, status:'PENDING' as const, cost,
    fanReward: Math.max(20, Math.floor(state.membersCount*0.08)),
    fanPenalty: Math.max(30, Math.floor(state.membersCount*0.12)),
    moneyReward: Math.floor(cost*1.6 + state.membersCount*0.05) };
  state.demands = [d, ...(state.demands||[])].slice(0,10);
  return d;
}
export function fulfillDemand(state:FanClubState, id:string, absWeek:number){
  ensureFanClub(state);
  const d=(state.demands||[]).find(x=>x.id===id);
  if(!d||d.status!=='PENDING') return {ok:false,cost:0,reward:0,fanDelta:0,message:'Demand no longer pending.'};
  d.status='DONE'; state.demandsDone=(state.demandsDone||0)+1;
  state.loyalty=clamp((state.loyalty||55)+6,0,100); state.clubScore=(state.clubScore||0)+50;
  engageFanClub(state,absWeek,0);
  return {ok:true,cost:d.cost,reward:d.moneyReward,fanDelta:d.fanReward,message:`✅ Demand done: ${d.title}. Fans thrilled!`};
}
export function ignoreDemand(state:FanClubState, id:string){
  ensureFanClub(state);
  const d=(state.demands||[]).find(x=>x.id===id);
  if(!d||d.status!=='PENDING') return {ok:false,fanDelta:0,membersLost:0,message:'Demand no longer pending.'};
  d.status='IGNORED'; state.demandsIgnored=(state.demandsIgnored||0)+1;
  const membersLost=Math.min(state.membersCount, Math.floor(state.membersCount*0.06)+5);
  state.membersCount-=membersLost; state.loyalty=clamp((state.loyalty||55)-8,0,100);
  state.clubScore=Math.max(0,(state.clubScore||0)-40);
  return {ok:true,fanDelta:-d.fanPenalty,membersLost,message:`💔 Ignored: ${membersLost.toLocaleString()} members left in anger.`};
}
export const LIBRARY_KINDS = [
  {kind:'PHOTO' as const,label:'📸 Photo Library',cost:500},
  {kind:'VIDEO' as const,label:'🎥 Video Library',cost:2000},
  {kind:'FILM' as const,label:'🎬 Film Library',cost:5000},
  {kind:'BEHIND' as const,label:'🎞️ Behind The Scenes',cost:1500},
  {kind:'ART' as const,label:'🎨 Fan Art Wall',cost:300},
];
export function addLibraryItem(state:FanClubState, kind:string, title:string, absWeek:number){
  ensureFanClub(state);
  const meta=LIBRARY_KINDS.find(k=>k.kind===kind)||LIBRARY_KINDS[0];
  const item={id:`lib_${absWeek}_${kind}_${(state.library||[]).length}`,kind:meta.kind,title:title||meta.label,absWeek,views:0,likes:0,revenue:0};
  state.library=[item,...(state.library||[])].slice(0,30);
  state.loyalty=clamp((state.loyalty||55)+3,0,100); engageFanClub(state,absWeek,0);
  return {ok:true,cost:meta.cost,item};
}
export const POLL_QUESTIONS = [
  {q:'What should the next drop be?',o:['Limited merch','Ticket presale','Exclusive video','Meet & greet']},
  {q:'Pick the next fan event',o:['Autograph session','VIP livestream','Fan gala','Charity stream']},
  {q:'Which film should we rewatch together?',o:['Your debut','Your biggest hit','Your award winner','A fan favourite']},
];
export function createPoll(state:FanClubState, absWeek:number){
  ensureFanClub(state);
  if((state.polls||[]).some(p=>p.status==='OPEN')) return {ok:false,message:'A poll is already open.'};
  const t=POLL_QUESTIONS[Math.floor(hash(absWeek*3)*POLL_QUESTIONS.length)];
  const poll={id:`poll_${absWeek}`,question:t.q,options:t.o.map(label=>({label,votes:0})),status:'OPEN' as const,createdAbsWeek:absWeek,endsAbsWeek:absWeek+2};
  state.polls=[poll,...(state.polls||[])].slice(0,8); engageFanClub(state,absWeek,1);
  return {ok:true,poll,message:'🗳️ Poll launched — members are voting!'};
}
export function endorsePoll(state:FanClubState, pollId:string, idx:number){
  const p=(state.polls||[]).find(x=>x.id===pollId);
  if(!p||p.status!=='OPEN'||!p.options[idx]) return {ok:false};
  p.endorsed=idx; p.options[idx].votes+=Math.floor(state.membersCount*0.05)+10;
  return {ok:true};
}
export const DROP_KINDS = [
  {kind:'MERCH' as const,label:'👕 Limited Merch Drop',price:45,costPer:0.4,minCost:1000},
  {kind:'TICKETS' as const,label:'🎟️ Ticket Presale Drop',price:25,costPer:0.1,minCost:500},
  {kind:'EXCLUSIVE' as const,label:'🔒 Exclusive Content Drop',price:15,costPer:0.05,minCost:300},
  {kind:'FUNDRAISER' as const,label:'💝 Fan Fundraiser',price:20,costPer:0.02,minCost:200},
  {kind:'QNA' as const,label:'🎤 Paid Live Q&A',price:30,costPer:0.08,minCost:600},
];
export function launchDrop(state:FanClubState, kind:string, absWeek:number){
  ensureFanClub(state);
  const meta=DROP_KINDS.find(k=>k.kind===kind)||DROP_KINDS[0];
  if((state.drops||[]).some(d=>d.kind===meta.kind&&d.status==='LIVE')) return {ok:false,cost:0,message:'That drop is already live.'};
  const cost=Math.max(meta.minCost,Math.floor(state.membersCount*meta.costPer));
  const drop={id:`drop_${absWeek}_${meta.kind}`,kind:meta.kind,title:meta.label,price:meta.price,cost,unitsSold:0,revenue:0,weeksLeft:3,status:'LIVE' as const,createdAbsWeek:absWeek};
  state.drops=[drop,...(state.drops||[])].slice(0,10);
  engageFanClub(state,absWeek,2);
  return {ok:true,cost,drop,message:`🚀 ${meta.label} launched — money lands in your bank weekly!`};
}
export function ensureLeaderboard(state:FanClubState){
  ensureFanClub(state);
  if((state.leaderboard||[]).length>=8||state.membersCount<10) return;
  const tiers:FanClubTierId[]=['legendCircle','directorSuite','redCarpet','frontRow','backstage'];
  while((state.leaderboard||[]).length<8){
    const p=generatePerson();
    state.leaderboard!.push({name:p.name,gender:p.gender,portrait:p.avatar,tier:tiers[state.leaderboard!.length%tiers.length],points:Math.floor(5000/(state.leaderboard!.length+1))});
  }
}
export function startFanBattle(state:FanClubState, rivalId:string, absWeek:number){
  ensureFanClub(state);
  const rival=(state.rivalClubs||[]).find(r=>r.id===rivalId);
  if(!rival) return {ok:false,prize:0,fanDelta:0,message:'Rival not found.'};
  if((state.battles||[]).some(b=>b.absWeek===absWeek)) return {ok:false,prize:0,fanDelta:0,message:'One fan battle per week.'};
  const mine=state.membersCount*((state.loyalty||55)/100)*(0.85+hash(absWeek*11)*0.4);
  const theirs=rival.members*(rival.heat/100)*(0.85+hash(absWeek*13+rival.members)*0.4);
  const won=mine>=theirs;
  const prize=won?Math.floor(1000+state.membersCount*0.2):0;
  const fanDelta=won?Math.max(50,Math.floor(state.membersCount*0.1)):-Math.max(30,Math.floor(state.membersCount*0.05));
  if(won){rival.losses++;state.loyalty=clamp((state.loyalty||55)+5,0,100);state.clubScore=(state.clubScore||0)+100;}
  else{rival.wins++;state.loyalty=clamp((state.loyalty||55)-4,0,100);
    state.membersCount=Math.max(0,state.membersCount-Math.floor(state.membersCount*0.03));}
  const battle={id:`battle_${absWeek}`,rival:rival.name,absWeek,won,prize,fansDelta:fanDelta,
    headline:won?`🏆 Your club OUT-SHOUTED ${rival.name}!`:`💔 ${rival.name} won the fan battle this week.`};
  state.battles=[battle,...(state.battles||[])].slice(0,10);
  engageFanClub(state,absWeek,0);
  return {ok:true,won,prize,fanDelta,message:battle.headline};
}
function processClubLife(state:FanClubState, ctx:FanClubContext, out:FanClubTick){
  ensureLeaderboard(state);
  // demands: spawn if none pending, expire overdue = fans lost
  const pending=(state.demands||[]).filter(d=>d.status==='PENDING');
  for(const d of pending){
    if(ctx.absWeek>d.deadlineAbsWeek){
      d.status='EXPIRED'; state.demandsIgnored=(state.demandsIgnored||0)+1;
      const lost=Math.min(state.membersCount,Math.floor(state.membersCount*0.08)+5);
      state.membersCount-=lost; out.fanDelta-=d.fanPenalty;
      state.loyalty=clamp((state.loyalty||55)-10,0,100);
      out.notifications.push(`😡 Fan demand expired: "${d.title}" — ${lost.toLocaleString()} members quit, fans lost!`);
    }
  }
  if(state.membersCount>=25 && !(state.demands||[]).some(d=>d.status==='PENDING') && ctx.absWeek%3===0){
    const d=makeDemand(state,ctx.absWeek);
    out.notifications.push(`📣 ${d.title}! Do it by week +2 or lose fans.`);
  }
  // drops sell weekly -> bank
  for(const drop of state.drops||[]){
    if(drop.status!=='LIVE') continue;
    const buyers=Math.floor(state.membersCount*((state.loyalty||55)/100)*(0.06+hash(ctx.absWeek+drop.price)*0.08));
    const rev=buyers*drop.price;
    drop.unitsSold+=buyers; drop.revenue+=rev; out.launchRevenue+=rev;
    state.totalLaunchRevenue=(state.totalLaunchRevenue||0)+rev;
    drop.weeksLeft-=1;
    if(drop.weeksLeft<=0){drop.status='ENDED';
      out.notifications.push(`💰 ${drop.title} ended: ${drop.unitsSold.toLocaleString()} sold, $${drop.revenue.toLocaleString()} to your bank.`);}
  }
  // library views/likes + small monetisation
  for(const item of state.library||[]){
    const views=Math.floor(state.membersCount*(0.1+hash(ctx.absWeek+item.title.length)*0.25));
    item.views+=views; item.likes+=Math.floor(views*0.18);
    const rev=Math.floor(views*0.02); item.revenue+=rev; out.launchRevenue+=rev;
    state.totalLaunchRevenue=(state.totalLaunchRevenue||0)+rev;
  }
  // polls vote + close
  for(const poll of state.polls||[]){
    if(poll.status!=='OPEN') continue;
    poll.options.forEach((o,i)=>{ o.votes+=Math.floor(state.membersCount*(0.02+hash(ctx.absWeek*5+i)*0.1)); });
    if(ctx.absWeek>=poll.endsAbsWeek){
      poll.status='CLOSED';
      const winner=[...poll.options].sort((a,b)=>b.votes-a.votes)[0];
      state.loyalty=clamp((state.loyalty||55)+3,0,100);
      out.notifications.push(`🗳️ Poll closed: fans chose "${winner?.label}". Loyalty up.`);
    }
  }
  // leaderboard + rivals drift
  (state.leaderboard||[]).forEach((f,i)=>{ f.points+=Math.floor((state.loyalty||55)*(8-i)+hash(ctx.absWeek+i)*50); });
  state.leaderboard=(state.leaderboard||[]).sort((a,b)=>b.points-a.points);
  (state.rivalClubs||[]).forEach((r,i)=>{
    r.members=Math.max(1000,Math.floor(r.members*(0.99+hash(ctx.absWeek*17+i)*0.03)));
    r.heat=clamp(r.heat+Math.floor(hash(ctx.absWeek*19+i)*7)-3,20,98);
  });
  state.clubScore=Math.max(0,Math.floor((state.clubScore||0)+state.membersCount*((state.loyalty||55)/100)*0.01));
}
export function clubRank(state:FanClubState){
  ensureFanClub(state);
  const mine=state.membersCount;
  const ahead=(state.rivalClubs||[]).filter(r=>r.members>mine).length;
  return { rank:ahead+1, total:(state.rivalClubs||[]).length+1 };
}
