# Endorsements & Sponsorships (roadmap 7)

One deals system (`src/services/endorsementEngine.ts`); sponsorships are
deals with `kind: 'SPONSORSHIP'` — legacy `MajorSponsorship` records migrate
into `brandOffers` on load and the old separate payout path is gone.

Rules:
- **Category exclusivity** — an active deal locks its category (Fashion,
  Beauty, Tech, Beverage, Automotive, Luxury Watch, Athletics). A rival in
  the same category cannot sign until expiry/buyout; other categories are
  fine. Conflict + over-endorsement warnings show before signing.
- **Brand tiers** Local → Regional → National → Luxury → Global, gated by
  fame XP / fans / reputation. Weekly pay scales with fans, fame, reputation.
- **Contract** — signing bonus (2 weeks) paid immediately, weekly pay,
  fan-target bonus (4 weeks) paid once, term in weeks.
- **Deliverables** — 1–4 per month by tier; player does them in the deal
  card. A missed month docks 25% of a week's pay; 3 misses = breach
  termination + 4-week penalty + reputation hit.
- **Morals clause** (all but Local) — MODERATE scandal halves pay, CRITICAL
  pauses it; 3 paused weeks terminates + claws back half the signing bonus.
- **Renewal / poach** — expiry generates a same-brand renewal and usually a
  rival poach at higher pay; exclusivity forces choosing one.
- **Buyout** — 60% of remaining value exits early and frees the category.
- **Over-endorsement** — famous player with 3+ cheap Local/Regional deals
  (or 6+ deals total) loses reputation weekly; Luxury/Global brands refuse
  a roster with more than 2 cheap deals.
- Manager commission applies to deal earnings as a bank line, as before.
