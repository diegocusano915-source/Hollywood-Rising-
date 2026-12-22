# Awards realistic — season, races, campaigns, consequences

Replaces the single Week-52 "Hollywood Rising Awards" (11 auto-nominees per
category, player always nominated, invented padding film, flat $12M bump)
with a twelve-body awards season. Old trophies and history are preserved
and seed the new career ledger on load.

## Calendar (ceremony week → eligibility)

| Body | Week | Voters | Eligibility |
|---|---|---|---|
| MTV Movie & TV | 24 | Fan vote (youth/social) | This year's films |
| Film Festival | 36 | Jury | This year's films released by wk 36 |
| Emmys | 38 | Television Academy | TV season only |
| People's Choice | 46 | Fan vote (audience + social) | This year's films |
| Critics Choice | 49 | Critics | This year's films |
| Breakthrough | 50 | Industry + critics | Early career (≤3 works), once |
| Golden Globes | 2 | International press | Last year's films, Drama / Comedy-Musical split |
| SAG | 4 | Actors branch | Last year's films, ensemble |
| BAFTA | 6 | British Academy | Last year's films, international taste |
| Independent Spirit | 7 | Indie community | Last year's films, **$30M budget cap** |
| Oscars | 9 | Academy branches | Last year's films, Picture 5–10 preferential |
| Lifetime Honour | 10 | Academy Board | Career, once ever |

Nomination morning is 2 weeks before each ceremony; announced nominees are
persisted and used on the night. Final-voting campaigning still helps a
little. Weekly ticks are idempotent (`processed` keys) — no double ceremony.

## Race rules

- **No fake data.** Only released works in the save (player releases + NPC
  box-office/TV releases with real lead/supporting/director credits) enter.
  Seed chart items have no release year and are excluded. Fewer than five
  contenders above a body's bar ⇒ fewer nominees; fewer than two ⇒ the
  category is not awarded. Nothing is padded.
- **Player not auto-nominated.** Same scoring as NPCs; snubs (ranked just
  outside, or a precursor winner missing) generate headlines, inbox and
  fan-war events when the player really has 500K+ audience.
- **Voter taste per body** weights critic / audience / gross / star / indie /
  international differently, plus genre bias (comedy/horror/action are
  penalised at the Oscars, rewarded at Globes-Comedy/MTV/People's Choice).
  Branch voting: acting categories weight performance, directing weighs
  craft, Picture is preferential (instant-runoff).
- **Correct recipients:** actress categories only women, supporting only
  supporting credits, director only directors, picture/series only titles,
  ensemble only with a real cast on record. One nomination per person.
- **Vote split** (two contending works, or two supporting contenders from
  one film), **category fraud** (lead campaigned in supporting: easier
  field, voter/press penalty), **overdue** (major noms without wins) and
  **comeback** narratives, and **precursor** results all move scores with
  stated reasons. Odds are a softmax of the actual scores.
- NPC supporting/ensemble credits and NPC TV series are now assigned at
  release in the box-office engine, so supporting/ensemble/Emmy fields are
  honest. Contenders are snapshotted weekly into `awardsSeason.works`
  because box-office items leave the chart after their theatrical run.

## Campaign

Actions: trade ads, screenings+Q&A, press circuit, receptions, blitz,
fan-vote push (fan bodies only), awards publicist and campaign manager
(distinct season hires), lead/supporting placement declaration.
Deadlines are real (no eligible ceremony ahead ⇒ rejected), repeats are
rejected, effect is diminishing and capped at a few points — it cannot buy
a nomination or a win. Overspend relative to budget creates backlash.
NPC studios campaign scaled to budget/gross.

## Consequences

Per ceremony, from prestige and the audience the player actually has:
fame XP (through the weekly slow-burn pool, scaled once), fans, **quote
raise** (casting prices it), billing, studio trust (industry respect),
theatrical bump weeks (retention-scaled in the box-office run engine, no
flat dollars; `awardBumpRemaining` removed), streaming value lift, sequel
leverage, studio first-look offers, rivalry heat when a rival beats you,
and fan wars at 500K+. Speech / red-carpet choices resolve once.
History records **every** category including NPC winners; trophies and
per-film nomination/win counts persist in the weekly save (previously the
advance-week save dropped trophies/history entirely).

## Tests

`npx tsx scripts/test-awards-realistic.ts` — 62 simulation checks: nobody/
no padding, snub, gender/recipient correctness, vote split, category
fraud, Globe-comedy vs Oscar genre bias, Spirit cap, Emmy TV-only,
eligibility windows, fan vote, overdue, precursors, campaign diminishing/
deadline/backlash, breakthrough/lifetime once, preferential ballot,
quote/fan/bump/fan-war consequences, migration, calendar/tracker.
