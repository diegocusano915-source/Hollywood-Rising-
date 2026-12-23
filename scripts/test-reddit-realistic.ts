import { createRdRealisticState, migrateRdRealisticState, processRdWeek, engagementForRd,
  isFrontPage, calcRedditPayout, playerPostRd, hostAma, answerAma, respondLeak,
  respondBlindItem, giveAward, toggleRdSub, voteRdPost, commentRd,
  ensureRdWriter, rdWriterPost, RD_AMA_FAME_XP, RD_FAN_SUB_FAME_XP } from '../src/services/redditRealisticService';
import { seededRng } from '../src/services/twitterRealisticService';
let pass=0, fail=0; const t=(n:string,c:boolean)=>{ c?pass++:fail++; console.log(c?'PASS':'FAIL',n); };
const base={playerName:'Test Star',homepageFans:9000,fameXp:500,week:10,year:2027};
// nobody: living NPC feed, no fake player growth, no leak/blind, payout 0
let s=createRdRealisticState(); let r=processRdWeek(s,{...base,rdFollowers:80,events:[],playerPosted:false});
t('nobody: living NPC feed, no fake player growth', s.feed.length>0);
t('nobody no leak/blind', !s.leak && !s.blindItem);
t('payout always zero', r.payout===0 && calcRedditPayout(999999).net===0);
t('subs real sizes not 100M', s.subs.every(x=>x.members<40_000_000));
t('fan sub locked under fame', s.subs.find(x=>x.kind==='FAN')!.locked);
// big sub/high karma >> small
const big=engagementForRd(32_400_000,518_000,0.8,3,0.6,seededRng(1));
const small=engagementForRd(412_000,1_180,0.8,3,0.6,seededRng(1));
t('big sub >> small score', big.score>small.score*10);
t('positive ratio high', big.ratio>70);
const hated=engagementForRd(32_400_000,67_000,0.8,2,-0.9,seededRng(2));
t('hated ratio low', hated.ratio<35);
t('frontpage threshold', isFrontPage(9000,1_000_000) && !isFrontPage(100,32_000_000));
// boxoffice thread real gross
s=createRdRealisticState();
r=processRdWeek(s,{...base,fameXp:3000,rdFollowers:400000,playerPosted:false,
  events:[{type:'BOX_OFFICE',movieTitle:'Night Harbor',gross:212_000_000,criticScore:84,magnitude:3,positive:true}]});
t('boxoffice thread exists', s.feed.some(p=>p.subName==='r/boxoffice'));
t('boxoffice real gross in post', s.feed.some(p=>p.gross===212_000_000 && p.text.includes('212,000,000')));
t('comments nested persisted', Object.values(s.comments).flat().length>0);
t('viral follower gain', r.followerDelta>0);
// flop + meme + receipts
s=createRdRealisticState();
r=processRdWeek(s,{...base,fameXp:3000,rdFollowers:400000,playerPosted:false,
  events:[{type:'FLOP',movieTitle:'Night Harbor',gross:9_000_000,criticScore:31,magnitude:2,positive:false}]});
t('flop thread + meme', s.feed.some(p=>p.kind==='MEME'));
t('receipts recorded', s.receipts.length>0);
// scandal: blind item + drop + receipts resurface path
s=createRdRealisticState(); s.receipts.push({postId:'old',title:'Old flop thread',week:2,year:2026,negative:true});
r=processRdWeek(s,{...base,fameXp:3000,rdFollowers:400000,playerPosted:false,
  events:[{type:'SCANDAL',movieTitle:'Night Harbor',detail:'Set walkout',magnitude:2,positive:false}]});
t('blind item created', !!s.blindItem);
t('scandal follower drop', r.followerDelta<0);
t('receipts resurfaced notif', s.notifications.some(n=>n.kind==='RECEIPTS'));
const bi=respondBlindItem(s,'IGNORE',400000,10,2027);
t('ignore blind = no drop', bi.success && bi.followerDelta===0);
s=createRdRealisticState();
processRdWeek(s,{...base,fameXp:3000,rdFollowers:400000,playerPosted:false,events:[{type:'SCANDAL',magnitude:2,positive:false}]});
const bi2=respondBlindItem(s,'RESPOND',400000,10,2027);
t('respond blind = streisand drop', bi2.followerDelta<0);
// leak flow
s=createRdRealisticState();
r=processRdWeek(s,{...base,fameXp:3000,rdFollowers:400000,playerPosted:false,
  events:[{type:'LEAK',movieTitle:'Night Harbor',detail:'Set photos',magnitude:2,positive:false}]});
t('leak created', !!s.leak);
const lk=respondLeak(s,'CONFIRM',400000,10,2027);
t('confirm leak gains', lk.success && lk.followerDelta>0 && !s.leak);
// self-promo buried/removed vs authentic rewarded
s=createRdRealisticState(); s.karma=5000;
let buried=false, removed=false;
for(let wk=1;wk<30&&( !buried||!removed);wk++){
  const pr=playerPostRd(s,'r_movies','WATCH MY MOVIE NOW!!!','Link in bio','SELF_PROMO',50000,2000,wk,2027);
  if(pr.removed) removed=true; if(pr.score<0||(pr.ratio||100)<35) buried=true;
}
t('self-promo removed by mods sometimes', removed);
t('self-promo buried ratio', buried);
s=createRdRealisticState(); s.karma=5000;
const auth=playerPostRd(s,'r_movies','Long-time lurker. The hardest scene nobody talks about','Honest breakdown','AUTHENTIC',50000,2000,10,2027);
t('authentic rewarded score', auth.score>0 && (auth.ratio||0)>60);
t('authentic karma up', auth.karmaDelta>0);
// AMA gate + tough dodge vs honest
s=createRdRealisticState();
t('AMA locked under fame', !hostAma(s,'Test Star','Night Harbor',RD_AMA_FAME_XP-1,1000,10,2027).success);
const ama=hostAma(s,'Test Star','Night Harbor',3000,400000,10,2027);
t('AMA opens at fame', ama.success && s.ama!.questions.length===6);
const tough=s.ama!.questions.find(q=>q.tough)!;
const dodge=answerAma(s,tough.id,'DODGE',10,2027);
t('dodge tough = karma/rep hit', dodge.karmaDelta<0 && s.ama!.dodged===1);
const tough2=s.ama!.questions.find(q=>q.tough&&!q.answered)!;
const honest=answerAma(s,tough2.id,'HONEST',10,2027);
t('honest tough rewarded', honest.karmaDelta>0);
// fan sub unlock
s=createRdRealisticState();
r=processRdWeek(s,{...base,fameXp:RD_FAN_SUB_FAME_XP,rdFollowers:200000,events:[],playerPosted:true});
const fan=s.subs.find(x=>x.kind==='FAN')!;
t('fan sub unlocks at fame', !fan.locked && fan.members>0);
// awards status only, vote, comment nested, join
s=createRdRealisticState();
processRdWeek(s,{...base,fameXp:3000,rdFollowers:400000,playerPosted:false,events:[{type:'AWARD_WIN',movieTitle:'Night Harbor',magnitude:3,positive:true}]});
const post=s.feed[0];
t('award win feed', !!post);
const aw=giveAward(s,post.id); t('award status only', aw.success && /never pay/.test(aw.message));
const before=post.score; voteRdPost(s,post.id,1); t('vote moves score', post.score===before+1);
const cm=commentRd(s,post.id,'Nested reply test',null,10);
t('comment posted', cm.success);
const cm2=commentRd(s,post.id,'Reply to reply',cm.comment!.id,10);
t('nested depth', cm2.comment!.depth===1);
t('join sub', toggleRdSub(s,'r_gossip').success);
// writer distinct
s=createRdRealisticState();
const w=ensureRdWriter(s,'w1','Gossip',2);
t('writer distinct personality', w.personality==='RECEIPTS_KEEPER');
const wp=rdWriterPost(s,100000,'Night Harbor',10,2027);
t('writer authentic post', wp.score!==0 && /reputation/.test(wp.note));
// migration + quiet silence decay
t('migration garbage safe', migrateRdRealisticState(null).feed.length>0);
t('migration keeps state', migrateRdRealisticState(s).version===1);
s=createRdRealisticState();
r=processRdWeek(s,{...base,rdFollowers:100000,events:[],playerPosted:false});
t('silence decay', r.followerDelta<0 && s.feed.length>0);
console.log(`\n${pass} passed, ${fail} failed`);
if(fail) process.exit(1);
