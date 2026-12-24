import { defaultAcqState, valuation, publicValuation, libraryValue, streamingValue,
  boardVotePct, antitrustCheck, mergerPreview, dueDiligence, takeoverOffer, divest,
  mergeCompanies, processAcquisitionsWeek, buyShares } from '../src/services/acquisitionsEngine';
let pass=0, fail=0; const ok=(c:boolean,n:string)=>{c?pass++:(fail++,console.log('FAIL',n))};
const rich=500_000_000_000;
let s=defaultAcqState();
const apex=s.targets.find(t=>t.id==='apex')!, stream=s.targets.find(t=>t.id==='novastream')!;
ok(apex.libraryTitles>0 && libraryValue(apex)>0,'library valued');
ok(stream.subscribersM===84 && stream.churnPct===3.1 && streamingValue(stream)>0,'streaming subs/churn valued');
ok(publicValuation(apex)===valuation(apex)+apex.hiddenDebt,'hidden debt not in public price pre-DD');
const dd=dueDiligence(s,'apex',rich);
ok(dd.success && publicValuation(apex)===valuation(apex) && dd.message.includes('library'),'DD reveals true value + library');
ok(boardVotePct(apex,60)>boardVotePct(apex,10),'board vote rises with premium');
// antitrust per kind: owning streaming does not block studio
s=defaultAcqState(); takeoverOffer(s,'novastream',45,rich,100,()=>0.9);
ok(!antitrustCheck(s,s.targets.find(t=>t.id==='apex')!).blocked,'streaming share does not block studio deal');
// divest finite
s=defaultAcqState(); takeoverOffer(s,'apex',45,rich,100,()=>0.9);
let dv:any; for(let i=0;i<3;i++) dv=divest(s,'apex');
ok(dv.success && !divest(s,'apex').success,'divest capped at 3 divisions, no farm');
// merger preview + synergy paid weekly, antitrust merger block
s=defaultAcqState(); takeoverOffer(s,'foxglove',25,rich,100,()=>0.9); takeoverOffer(s,'sterling',25,rich,100,()=>0.9);
const pv=mergerPreview(s,'sterling','foxglove',true)!;
ok(pv.synergyWeekly>0 && pv.libraryAfter>=95 && pv.boardApprovalPct>50,'merger preview synergy/library/board');
const mg=mergeCompanies(s,'sterling','foxglove',true,rich);
const fox=s.targets.find(t=>t.id==='foxglove')!;
ok(mg.success && fox.synergyWeekly===pv.synergyWeekly,'merger synergy stored');
const cashBefore=fox.cash; const tick=processAcquisitionsWeek(s,101);
ok(tick.moneyDelta===fox.weeklyProfit && fox.cash<=cashBefore,'owned profit paid once, not double-banked');
// dividend deducted from company cash
s=defaultAcqState(); buyShares(s,'apex',20,rich);
const a2=s.targets.find(t=>t.id==='apex')!; const c0=a2.cash;
const t2=processAcquisitionsWeek(s,104);
ok(t2.moneyDelta<=0 || a2.cash < c0 + a2.weeklyProfit,'dividend comes out of company cash');
// streaming subscribers move weekly
s=defaultAcqState(); const sub0=s.targets.find(t=>t.id==='novastream')!.subscribersM!;
for(let w=101;w<=112;w++) processAcquisitionsWeek(s,w);
ok(s.targets.find(t=>t.id==='novastream')!.subscribersM!==sub0,'subscribers drift weekly');
console.log(`roadmap3-7: ${pass} pass, ${fail} fail`); if(fail)process.exit(1);
