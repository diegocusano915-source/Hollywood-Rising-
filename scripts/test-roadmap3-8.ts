import { makeOffer, negotiateDeal, signDeal, processDealsWeek, ENDORSEMENT_CATALOG } from '../src/services/endorsementEngine';
import * as fs from 'fs';
let pass=0,fail=0; const ok=(c:boolean,n:string)=>{if(c)pass++;else{fail++;console.log('FAIL',n);}};
const ctx=(o:any={})=>({fameXp:2000,fans:200000,reputation:80,absWeek:100,rng:()=>0,...o});
// Negotiate success raises pay+bonus+total
const d:any[]=[]; const o=makeOffer({brandName:'Velocity Kicks',brandCategory:'Athletics',tier:'National',deliverables:'posts'},ctx()); d.push(o);
const w0=o.weeklyPayment,b0=o.signingBonus;
const r=negotiateDeal(d,o.id,{...ctx(),hasRep:true});
ok(r.success&&o.weeklyPayment>w0&&o.signingBonus>b0&&o.totalValue===o.weeklyPayment*o.contractLengthWeeks,'negotiate success raises pay/bonus/total');
// Second success smaller, third blocked
ok(negotiateDeal(d,o.id,ctx()).success,'round2 success');
ok(!negotiateDeal(d,o.id,ctx()).success&&o.status==='OFFER_PENDING','round3 blocked, offer stays');
// Failed counters: hold firm then withdraw
const d2:any[]=[]; const o2=makeOffer({brandName:'Chrono Royale',brandCategory:'Luxury Watch',tier:'Luxury',deliverables:'watch'},ctx()); d2.push(o2);
const f1=negotiateDeal(d2,o2.id,ctx({rng:()=>0.99,reputation:10}));
ok(!f1.success&&o2.status==='OFFER_PENDING','first refusal holds firm');
const f2=negotiateDeal(d2,o2.id,ctx({rng:()=>0.99,reputation:10}));
ok(!f2.success&&f2.withdrawn===true&&o2.status==='EXPIRED','second refusal withdraws');
// Sponsorship kind negotiates + signs + pays in same system
const d3:any[]=[]; const sp=makeOffer({brandName:'Velocity Worldwide',brandCategory:'Athletics',tier:'National',kind:'SPONSORSHIP',termWeeks:52,deliverables:'line'},ctx()); d3.push(sp);
ok(negotiateDeal(d3,sp.id,ctx()).success&&signDeal(d3,sp.id,ctx()).success,'sponsorship negotiates+signs in hub system');
sp.deliverableDueAbsWeek=999;
ok(processDealsWeek(d3,ctx({absWeek:101})).earnings>=sp.weeklyPayment,'sponsorship pays weekly');
// Fictional brands only in catalog
const real=['Nike','Rolex','Porsche','Apple','Gucci','Perrier','Sephora','Balenciaga','Chanel','Omega','Mercedes','Leica'];
ok(!ENDORSEMENT_CATALOG.some(c=>real.some(r=>c.brandName.includes(r))),'catalog fictional twisted brands');
// One hub structure
const rep=fs.readFileSync('src/components/screens/RepresentationScreen.tsx','utf8');
ok(rep.includes("title: 'Endorsements'")&&!rep.includes("title: 'Sponsorships'")&&!rep.includes("title: 'Brand Partnerships'"),'one Rep card');
const hub=fs.readFileSync('src/components/world/EndorsementsView.tsx','utf8');
ok(hub.includes('Negotiate')&&hub.includes('Agent Catalog')&&hub.includes('Sponsorship'),'hub has negotiate/catalog/sponsorship');
ok(fs.readFileSync('src/components/representation/SponsorshipsView.tsx','utf8').includes('EndorsementsView'),'sponsorships redirect to hub');
ok(fs.readFileSync('src/components/representation/BrandPartnershipsView.tsx','utf8').includes('EndorsementsView'),'brand partnerships redirect to hub');
const social=fs.readFileSync('src/services/socialsService.ts','utf8');
ok(!social.includes('Generate New Brand Sponsorship Offers'),'orphan social sponsor generator removed');
console.log(`roadmap3-8: ${pass} pass, ${fail} fail`); if(fail)process.exit(1);
