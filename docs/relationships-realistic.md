# Relationships / Family — Realistic Rebuild

## Root cause fixed
Identity was assembled from independent counters (12 names cycled separately
from 6 photos), so e.g. Sebastian Cole and Xavier Reed got a female photo,
agents/managers got portraits unrelated to their names, and Pass-refresh
always cloned Aria Vance. Interested guaranteed a match in a corrupted
`Match` stage; marriage/children bypassed the engine entirely.

## One person generator (`src/services/personGeneratorService.ts`)
Identity is generated once, in order: **gender → name from that gender's pool
→ portrait from that gender's pool**, plus age, career, personality, traits,
values, fame tier, orientation, career level and weekly income.
Portraits are real photos from Pexels (Pexels License, free commercial
use, attribution not required — see `NPC-PHOTO-CREDITS.md`), cropped/
resized to 600x750, JPEG-optimized and embedded base64 inside
`public/assets/relationships/` (`female-01..12.svg`, `male-01..12.svg`)
so the game stays fully offline (~1.1 MB total); the filename encodes
portrait gender so consistency is machine-checkable. Invariant test: 10,000
generations, 0 name/gender/avatar mismatches. The same generator/portrait
registry fixes agents, managers, the celebrity pool and the award actor pool.
Player dating preference filters the pool; refresh excludes existing names.

Save migration (`repairRoster`, run on load): mismatched portraits are swapped
for gender-matched ones, corrupted stages (`Match`/`Chatting`/…) are repaired,
duplicate clone candidates are replaced with fresh people — name, relationship
progress, children and history are preserved.

## Matchmaking & compatibility
Match attempts go through the engine: accept / decline / busy / already dating
/ career-focused / ignored / low-compatibility, respecting both the player's
preference and the NPC's orientation, plus existing partner/spouse.
Compatibility is explained in the UI: seeded per-pair chemistry, shared
values, personality traits, career overlap, fame gap and age gap — the same
pair always shows the same score.

## Stages & public life
Talking (Acquaintance→Friend→Close Friend) → Dating → Exclusive (starts
secret; choose **go public** or **keep secret**) → Partner → Engaged
(proposal gates: stage, 8/12 weeks, affinity/trust, prenup agreed or
explicitly skipped, one spouse) → Married (wedding venue costs real money,
4+ weeks engaged, public buzz scaled to real followers). Activities and
conversations diminish on repeats; filming creates schedule conflicts.
Weekly tick: neglect decay, arguments, jealousy, cheating discovery (hostile
ex, no rekindle), secret-relationship paparazzi spotting (scandal or viral),
fan shipping (ship name, buzz scaled to real audience), exes persist with
memory and can rekindle only if amicable.

Co-star romance: each filming production gets one fictional co-star;
chemistry builds on set, nudges movie hype/social buzz honestly, and risks
on-set drama if you already have a partner.

## Family & divorce
Conception is a roll for married couples; pregnancy lasts 36–40 weeks, then
birth. Kids age from their real birth date; school choices cost weekly money
(Public $60 / Private $650 / Boarding $1,400 / University $1,100, age-gated)
and build acting interest + nepo head-start. Spouse career income continues;
household/childcare/school costs and child support are charged weekly through
the same money reconciliation as everything else. Filming with a family costs
energy. Divorce honours the prenup: no prenup ≈ 50% of marital assets, an
agreed prenup protects clause by clause; shared custody + weekly child
support when kids are under 18; public divorces cost fans.

## Tests
`npx tsx scripts/test-relationships-realistic.ts` — identity invariant (10k),
preference filter, decline paths, stage gates, diminishing dates, paparazzi,
shipping, neglect/arguments/cheating/exes, proposal/wedding gates,
pregnancy→birth, kid aging/school costs, family economics, divorce prenup vs
none (real money), co-star romance, migration repair.
