# Representation realistic

Engine: `src/services/representationRealisticService.ts` (pure, seeded).
Tests: `scripts/test-representation-realistic.ts` (31 checks).

## The team and what they really cost
- **Agent — max 10%** (guild cap; legacy seeds ran to 22%). Submits you to
  Callboard roles on their real cadence (`leadFlowWeeks`), volume by tier
  (boutique 1 → elite 3), ranked by specialty fit + salary within deal cap.
  TV desks pitch TV, franchise desks ignore background work. No fan/residual
  bonus magic — residuals are guild formula, backend is contract.
- **Manager — 10-15%, no salary** (legacy charged salary upfront *plus*
  commission). Commissions acting, backend/residuals, brand and sponsorship
  income. Brand offer chance/value scale with rating + brand specialty.
  Runs strategy advice; conflicts with franchise-volume agents.
- **Publicist — retainer only.** Tier cuts scandal fan-bleed (×0.8/0.6/0.35),
  shortens scandal fade, scales press-release and crisis-response power.
  Press releases have a 4-week cooldown (outlets ignore weekly self-promo).
- **Lawyer — 5% of deals papered + retainer.** Contract clause strength,
  prenup protection, lawsuit win chance and backend-audit recovery scale by
  tier. Studio backend statements short participations ~8%; your lawyer
  recovers 45/70/90% of the shortfall, no lawyer = lost. Lawsuits now
  resolve (won/settled, bank-lined) instead of sitting ACTIVE forever.

## The stack
10 + 15 + 5 = **30% off the top before tax**, itemised as bank lines
(`Agent Commission — name (10%)` etc.), gross income in, commissions out,
commissions tax-deductible as team costs. Payroll inbox shows the split and
warns at ≥25%.

## Dynamics (monthly team review, from real films)
- 2+ flops + long booking drought → drop risk, then dropped (elite fastest).
- A hit with a mid-tier agent → rival agencies poach; breach penalty is the
  lock, and it now prorates with time served.
- Agent vs manager advice conflicts; scandal-without-publicist warning;
  retainer affordability runway warning (<12 weeks).
- Unaffordable retainers are **not charged** and service pauses that week
  (old code charged anyway). Scandal fan bleed/rally now persists through
  weekly reconciliation (old code overwrote it).

## Caveats
- Legacy saves: signed agents/managers keep stored commission until re-sign,
  but payroll normalises agent ≤10% and manager 10-15% at deduction time.
- Regional agencies capped at 10% and de-branded from real agency names.
- Interface untouched except labels (salary→commission-only, fake bonuses
  removed, lawsuits tab lists real suits).
