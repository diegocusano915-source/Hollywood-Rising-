import * as B from '../src/services/blackCardEngine';
import { SOCIETY_CONTACTS } from '../src/database/eliteClubDatabase';
let pass=0,fail=0; const ok=(c:boolean,n:string)=>{c?pass++:fail++;console.log(`${c?'✓':'✗ FAIL'} ${n}`)};

// Twisted fictional names + portraits
ok(SOCIETY_CONTACTS.length===140,'140 celebrities');
ok(SOCIETY_CONTACTS.every(c=>!c.isReal),'no real names — all twisted fictional');
ok(SOCIETY_CONTACTS.every(c=>c.portrait.includes(c.gender==='F'?'female-':'male-')),'gender-matched offline portraits');
ok(!SOCIETY_CONTACTS.some(c=>['Elon Musk','Taylor Swift','Cristiano Ronaldo'].includes(c.name)),'real celebrity names gone');

// Yearly rankings + tiers
const y26=B.yearlyRankings(2026), y27=B.yearlyRankings(2027);
ok(y26.length===100 && y26[0].rank===1 && y26[99].rank===100,'Top 100 ranked');
ok(y26[0].tier==='Crown' && y26[15].tier==='Diamond' && y26[40].tier==='Onyx' && y26[80].tier==='Obsidian','tiers Crown/Diamond/Onyx/Obsidian');
ok(y26.map(r=>r.contact.id).join()!==y27.map(r=>r.contact.id).join(),'rankings reshuffle year by year');
ok(y26.every((r,i)=>i===0||y26[i-1].score>=r.score),'sorted by score');
const nobody=B.playerRank(2026,0,0,0,0), star=B.playerRank(2026,3000,50000000,500000000,300);
ok(nobody.rank===null,'nobody unranked honestly');
ok(star.rank!==null && star.rank<=100,`star ranked #${star.rank} ${star.tier}`);

// Staff hire/fire/wages
let bc=B.emptyBlackCard();
ok(B.hireSocietyStaff(bc,'Society Manager',100).ok && B.hireSocietyStaff(bc,'X Writer Liaison',100).ok && B.hireSocietyStaff(bc,'Society Agent',100).ok,'hire manager/agent/writer liaison');
ok(!B.hireSocietyStaff(bc,'Society Manager',100).ok,'no double hire');
ok(B.staffWages(bc)===28000,'weekly wages sum');
const sev=B.fireSocietyStaff(bc,'Society Agent'); ok(sev.ok&&sev.severance===20000,'fire = 2wk severance');
B.hireSocietyStaff(bc,'Society Agent',101);

// Events -> connections, gig, X writer post
const dinner=B.SOCIETY_EVENTS.find(e=>e.id==='dinner')!;
const r=B.attendEvent(bc,dinner,{absWeek:105352,year:2026,playerTier:'Obsidian',fameXp:600,fans:100000});
ok(r.ok && bc.eventsAttended===1 && bc.connectionScore>0,'event attended, connections up');
ok(!!r.xPost && r.xPost.text.includes('Black Card Society') && r.xPost.views>0,'manager shared to X writer who posted');
const crown=B.SOCIETY_EVENTS.find(e=>e.id==='crownball')!;
ok(!B.attendEvent(bc,crown,{absWeek:105353,year:2026,playerTier:'Obsidian',fameXp:600,fans:0}).ok,'Crown Ball tier-gated');
// gigs eventually offered + accept pays
let gig:any; for(let w=105360;w<105380&&!gig;w++){const rr=B.attendEvent(bc,dinner,{absWeek:w,year:2026,playerTier:'Diamond',fameXp:900,fans:200000}); if(rr.gig) gig=rr.gig;}
ok(!!gig,'connection offered gig/job/film deal');
if(gig){const a=B.acceptGig(bc,gig.id); ok(a.ok && a.pay===gig.pay,'accept gig pays'); ok(!B.acceptGig(bc,gig.id).ok,'no double accept');}

// Auction
let bc2=B.emptyBlackCard(); const lot=B.openAuction(bc2,105400);
ok(lot.status==='OPEN'&&lot.reserve>0,'secret auction opens');
ok(!B.bidAuction(bc2,lot.currentBid).ok,'bid must beat current');
let won=false,cost=0; for(let i=0;i<6&&!won;i++){const b=B.bidAuction(bc2,Math.round((bc2.auctions[0].currentBid)*1.6)); won=b.won; cost=b.cost;}
ok(won&&cost>0,'auction can be won vs rival bidder');

// Perks
ok(!B.usePerk(bc2,'jet').ok,'jet perk needs concierge chief');
B.hireSocietyStaff(bc2,'Concierge Chief',100);
const perk=B.usePerk(bc2,'jet'); ok(perk.ok&&perk.energy===30&&perk.cost===200000,'black card perk works');

// Weekly tick: wages, no double, rival/scandal
bc.secrets=3; bc.scandalRisk=90;
const wk=B.blackCardWeek(bc,105500);
ok(wk.wages===B.staffWages(bc)&&wk.wages>0,'weekly staff wages');
ok(B.blackCardWeek(bc,105500).wages===0,'no double tick');
ok(bc.rivalScore>=0&&bc.rivalScore<=100,'rival society tracked');

console.log(`\n${pass}/${pass+fail} passed`); if(fail)process.exit(1);
