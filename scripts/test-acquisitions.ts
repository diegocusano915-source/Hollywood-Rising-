import {
  defaultAcqState, valuation, sharePrice, isDistressed, dueDiligence, buyShares, sellShares,
  takeoverOffer, divest, mergeCompanies, processAcquisitionsWeek, respondHostileBid, playerMarketShare,
} from '../src/services/acquisitionsEngine';

let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const rich = 500_000_000_000;

// Valuation / share price from real components
let s = defaultAcqState();
const apex = s.targets.find(t => t.id === 'apex')!;
ok(s.targets.length === 8, '8 targets incl streaming/theatres/agency');
ok(s.targets.some(t => t.kind === 'STREAMING') && s.targets.some(t => t.kind === 'THEATRES') && s.targets.some(t => t.kind === 'AGENCY'), 'vertical targets exist');
ok(valuation(apex) > 0 && sharePrice(apex) > 0, 'valuation + share price positive');
const v0 = valuation(apex); apex.debt += 1_000_000_000;
ok(valuation(apex) < v0, 'debt lowers valuation'); apex.debt -= 1_000_000_000;
ok(!isDistressed(apex), 'apex healthy');
const harbor = s.targets.find(t => t.id === 'harborvine')!;
ok(isDistressed(harbor), 'harbor distressed (cash << debt)');

// Due diligence reveals hidden debt, costs real money
let r = dueDiligence(s, 'harborvine', rich);
ok(r.success && r.cost > 0 && harbor.dueDiligenceDone && r.message.includes('hidden debt'), 'DD reveals hidden debt');
ok(!dueDiligence(s, 'harborvine', rich).success, 'DD once only');
ok(!dueDiligence(s, 'apex', 10).success, 'DD needs cash');

// Shares -> board seat -> sell
r = buyShares(s, 'emberlight', 5, rich) as any;
const ember = s.targets.find(t => t.id === 'emberlight')!;
ok(r.success && ember.playerSharesPct === 5 && !ember.boardSeat, '5% stake no board seat');
buyShares(s, 'emberlight', 6, rich);
ok(ember.playerSharesPct === 11 && ember.boardSeat, '11% = board seat');
ok(!buyShares(s, 'emberlight', 5, 1).success, 'cannot buy without cash');
const sold = sellShares(s, 'emberlight', 5);
ok(sold.success && sold.proceeds > 0 && ember.playerSharesPct === 6 && !ember.boardSeat, 'sell stake, lose board seat');

// Lowball major rejected + poison pill; serious premium accepted
s = defaultAcqState();
let offer = takeoverOffer(s, 'apex', 5, rich, 100, () => 0.1);
ok(offer.success && !offer.accepted, 'lowball major rejected');
ok(s.targets.find(t => t.id === 'apex')!.poisonPill, 'poison pill adopted');
offer = takeoverOffer(s, 'apex', 45, rich, 101, () => 0.9);
ok(offer.accepted && s.targets.find(t => t.id === 'apex')!.owned, '45% premium acquires major');
ok(offer.cost > valuation(s.targets.find(t => t.id === 'apex')!), 'poison pill raised closing price');

// Distressed accepts low premium (hostile cheap)
s = defaultAcqState();
offer = takeoverOffer(s, 'harborvine', 6, rich, 100, () => 0.9);
ok(offer.accepted, 'distressed accepts 6% premium hostile');

// Bidding war on serious-but-short offer, expiry rival wins
s = defaultAcqState();
offer = takeoverOffer(s, 'novaworks', 32, rich, 100, () => 0.1);
ok(!offer.accepted && (offer as any).biddingWar && !!s.pendingBid, 'bidding war starts');
const cashBefore = s.targets.find(t => t.id === 'novaworks')!.cash;
processAcquisitionsWeek(s, 104);
ok(!s.pendingBid && s.targets.find(t => t.id === 'novaworks')!.cash > cashBefore, 'rival wins after expiry, target recapitalised');

// Antitrust blocks >35% combined, divest clears path
s = defaultAcqState();
takeoverOffer(s, 'apex', 45, rich, 100, () => 0.9); // 21%
takeoverOffer(s, 'novaworks', 45, rich, 100, () => 0.9); // +17 = 38 >35 should block
ok(!s.targets.find(t => t.id === 'novaworks')!.owned, 'antitrust blocks second major');
ok(playerMarketShare(s) === 21, 'player share tracked');
const dv = divest(s, 'apex');
ok(dv.success && dv.proceeds > 0 && s.targets.find(t => t.id === 'apex')!.marketSharePct < 21, 'divest pays + cuts share');
offer = takeoverOffer(s, 'emberlight', 35, rich, 101, () => 0.9);
ok(offer.accepted, 'smaller deal passes antitrust');

// Merger: slate/share combine, layoff cost, brand retire hurts rep
s = defaultAcqState();
takeoverOffer(s, 'foxglove', 25, rich, 100, () => 0.9);
takeoverOffer(s, 'sterling', 25, rich, 100, () => 0.9);
const fox = s.targets.find(t => t.id === 'foxglove')!;
const mg = mergeCompanies(s, 'sterling', 'foxglove', false, rich);
ok(mg.success && mg.cost > 0 && fox.slate.length >= 4 && s.targets.find(t => t.id === 'sterling')!.mergedInto === 'foxglove', 'merger combines slate');
ok(!mergeCompanies(s, 'apex', 'foxglove', true, rich).success, 'cannot merge unowned');

// Weekly tick: subsidiary P&L real, dividends quarterly, idempotent
s = defaultAcqState();
takeoverOffer(s, 'sterling', 25, rich, 100, () => 0.9);
let tick = processAcquisitionsWeek(s, 101);
ok(tick.moneyDelta === s.targets.find(t => t.id === 'sterling')!.weeklyProfit, 'subsidiary P&L lands');
ok(processAcquisitionsWeek(s, 101).moneyDelta === 0, 'tick idempotent same week');
s = defaultAcqState();
buyShares(s, 'apex', 20, rich);
tick = processAcquisitionsWeek(s, 104); // 104 % 13 === 0
ok(tick.messages.some(m => m.includes('Dividend')) === (tick.moneyDelta > 0), 'dividend only if profitable');

// Slate release moves reputation/share over time; scandal drags owned
s = defaultAcqState();
takeoverOffer(s, 'foxglove', 25, rich, 100, () => 0.9);
const rep0 = s.targets.find(t => t.id === 'foxglove')!.reputation;
processAcquisitionsWeek(s, 102, { scandal: true });
ok(s.targets.find(t => t.id === 'foxglove')!.reputation < rep0, 'scandal drags subsidiary reputation');

// Hostile bid on player + defences
s = defaultAcqState();
s.hostileBidOnPlayer = { bidder: 'Apex Pictures', offer: 1000000000, expiresAbsWeek: 110 };
let resp = respondHostileBid(s, 'POISON_PILL', rich);
ok(resp.success && resp.moneyDelta < 0 && !resp.soldStudio, 'poison pill defence costs, keeps studio');
s.hostileBidOnPlayer = { bidder: 'Apex Pictures', offer: 1000000000, expiresAbsWeek: 110 };
resp = respondHostileBid(s, 'ACCEPT', rich);
ok(resp.soldStudio && resp.moneyDelta === 1000000000, 'accept hostile bid sells studio');
ok(!respondHostileBid(s, 'REJECT', rich).success, 'no bid = no response');

console.log(`acquisitions: ${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
