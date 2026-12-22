# Empire Realistic — businesses, real estate, stocks/crypto, net worth

Engine-only rebuild (no interface redesign; existing screens, minimal labels).
Pure physics in `src/services/empireRealisticService.ts`, wired into the
empire tick, market engine, network tick and `GameContext` weekly flow.
Tests: `scripts/test-empire-realistic.ts` (46 checks).

## Fake-money faucets found in audit and closed

1. **Personal property mortgage flip** — buy with 20% down, sell for 95% of
   price with the mortgage wiped. Repeatable free money. Sale now nets
   gross (phase-discounted) − 2% closing − full mortgage payoff; underwater
   sales net negative and are blocked if the shortfall can't be covered.
2. **Free mortgage payoff** — payoff checked balance but never deducted cash.
   Now deducted. **Mortgage cash-out** claimed cash received but never
   credited it and set a field the tick ignored; now credited with a real
   amortising payment (interest + principal).
3. **Guaranteed appreciation** — personal property +0.1%/week forever.
   Now follows the commercial market phase (Hot/Stable/Cooling/Slump) and
   falls in a slump. Rent is occupancy-scaled with vacancy and tenant
   default; repair spikes happen.
4. **Renovation printer** — $25K → +$35K value +$300/wk rent, repeatable
   (same for $50K upgrade; commercial +30% for 25% cost). Returns now
   diminish per renovation and fall below cost on repeat.
5. **Business launch doubling** — valuation instantly 2× cost, every venture
   (coffee shop or theme park) got the same $150 product, 200 sales/week,
   4.8 rating, production cost ignored in the tick, ~$14.5K/wk guaranteed
   profit trapped in a cash pool that never reached the player. Launch now
   scales product/staff/rent with capital (√ scale), valuation = cost,
   45% of seed is sunk fit-out/licences.
6. **Branch/hire instant revenue** — branch displayed +$15K/wk and +$75K
   valuation instantly; hiring +$2.5K/wk/+$15K. Neither existed in the tick.
   Now they add capacity and real weekly rent/payroll only.
7. **Acquired companies bled to death** — no products, 50 staff × $1K,
   zero revenue, debt ignored. Acquisitions now synthesise a product line
   from recorded revenue, staff sized to recorded expenses, and carry their
   debt (interest charged weekly).
8. **Valuation floor** — every business worth ≥$50K even while losing.
   Valuation now comes from average profit × multiple + cash − debt;
   losers are worth their remaining cash minus debt; bankrupt = $0.
9. **Hubs guaranteed 2.5× expenses** — revenue was `expense × 2.5 × demand`.
   Now demand-driven 0.75–1.65× and hubs lose money in weak regions/scandal.
10. **Foundation guaranteed compounding** — +0.15%/week forever. Now a
    variable market return (~7%/yr expected) that can fall.
11. **Board retainers never paid** — annual comp displayed, never credited.
    Now paid quarterly into weekly yield.
12. **Academy tuition from graduates** — all students paid forever. Only
    enrolled students pay; capacity, overcrowding and scandal cause dropouts.
13. **Dividends never paid** — yield shown in UI, nothing credited. Profitable
    companies now pay quarterly (weeks 13/26/39/52); loss-makers cut.
14. **Frictionless trading** — no fees, slippage, capital-gains tax or insider
    risk on stocks; no crypto fees. Now: 0.1% fee + slippage scaling with
    trade size vs market cap (whale exits move price), realised stock gains
    taxed (losses offset, carryforward), 0.5% crypto exchange fee, and
    board-member/≥1%-owner/whale trades face insider scrutiny with fines.
15. **Dishonest net worth** — stock/crypto holdings excluded, commercial real
    estate excluded unless a holding company existed, business/commercial
    debt never subtracted, holding valuation double-counted with underlying
    assets. Net worth is now assets − all debts with a liquid/illiquid split
    (cash + savings + market holdings vs property/business equity).

## How it works now

- **Businesses**: customers = product demand × fame × reputation × rating ×
  market share × scandal factor (CRITICAL 0.45 / MODERATE 0.72 / MINOR 0.90),
  capped by staff/branch capacity, choked by fat price markups. Expenses =
  COGS + staff + executives + branch rent + bonus pool + overhead + debt
  interest. Profit lands in the cash pool; the owner draws half the cash
  above an 8-week expense buffer (that draw is the player's weekly yield).
  Negative cash = distress; 8 distressed weeks (or deep negative) =
  bankruptcy, equity wiped.
- **Commercial real estate**: phase drift, occupancy moves toward a
  phase/scandal target, tenant default, repair spikes, optional mortgage
  amortisation, net (rent − maintenance − mortgage) into weekly yield.
  Sell button added: net of phase discount, closing and mortgage payoff.
- **Personal property**: same phase physics in both weekly ticks.
- **Stocks/crypto**: existing cycle/news/crash/delist engine kept; dividends,
  friction, insider fines and stock-gains tax layered on top. News events
  remain tied to fundamentals (earnings, slate performance, regimes).
- **Taxes**: dividends and stock gains flow into the investment tax category;
  business draws/board retainers/hub and commercial-RE net flow through
  empire yield (business category); personal rent through property category.
- **Scandal**: highest active scandal severity is passed into the empire
  tick and property tick — it cuts business customers, occupancy, hub
  demand, academy retention and foundation reputation.

## Save compatibility

All new fields are optional (`debt`, `distressedWeeks`, `mortgageBalance`,
`occupancyRate`, `renovationsDone`, pending stock tax, net-worth breakdown).
Existing saves load unchanged; legacy businesses keep their cash/products
but now face demand/COGS/capacity; existing commercial properties have no
mortgage unless one is set.

## Caveats

- No interface rebuild per instruction: labels updated only where copy had
  become false, plus one SELL button on commercial property cards.
- Business sell/IPO action still does not exist (pre-existing gap, not in
  scope); owner draws are how business profit reaches the player.
- Visual check at phone/desktop widths still to be done by Peter.
