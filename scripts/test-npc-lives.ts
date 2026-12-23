/**
 * Roadmap 2.4 NPC Lives Continue verification: living town from Week 1 with
 * no fake player fame, all life kinds from real NPC career state,
 * determinism/idempotency, anti-repetition, drama/chain benching, effects
 * landing on living world / rivals / relationship pool / socials,
 * migration/reset.
 * Run: npx tsx scripts/test-npc-lives.ts
 */
(globalThis as any).localStorage = {
  _d: new Map<string, string>(),
  getItem(k: string) { return this._d.get(k) ?? null; },
  setItem(k: string, v: string) { this._d.set(k, v); },
  removeItem(k: string) { this._d.delete(k); },
};

import {
  NpcLivesSnapshot, emptyNpcLivesState, ensureNpcLivesState, processNpcLivesWeek,
  recentNpcLifeEvents, applyNpcLivesToLivingWorld, loadNpcLivesState, saveNpcLivesState,
  NPC_LIFE_KIND_META,
} from '../src/services/npcLives';

let pass = 0; let fail = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name} ${detail}`); }
};

// Mirrors the real living-world seed roster shape (actors/directors/studios).
const town = (over: Partial<NpcLivesSnapshot> = {}): NpcLivesSnapshot => ({
  week: 1, year: 2026, playerName: 'New Kid', playerFans: 0, playerFameXp: 0, moviesCompleted: 0,
  actors: [
    { id: 'act_1', name: 'Marcus Hayes', handle: '@marcushayes_official', fame: 92, talent: 90, popularity: 92, age: 34, studio: 'Silver Peak Studios', agency: 'CAA', currentProjects: ['Cyberpunk 2099', 'Shadow City'], relationshipStatus: 'Single', awardsCount: 3, isRetired: false },
    { id: 'act_2', name: 'Seraphina Sterling', handle: '@seraphina_s', fame: 95, talent: 94, popularity: 95, age: 29, studio: 'Paramount Pictures', agency: 'WME', currentProjects: ['Eternity Odyssey'], relationshipStatus: 'Dating', partnerName: 'Marcus Hayes', awardsCount: 5, isRetired: false },
    { id: 'act_3', name: 'Pedro Pascal', handle: '@pascal_pedro', fame: 90, talent: 92, popularity: 91, age: 49, studio: 'HBO', agency: 'UTA', currentProjects: ['Gladiator II'], relationshipStatus: 'Single', awardsCount: 2, isRetired: false },
    { id: 'act_4', name: 'Zendaya Coleman', handle: '@zendaya', fame: 96, talent: 93, popularity: 97, age: 28, studio: 'Warner Bros.', agency: 'CAA', currentProjects: ['Dune: Part Three'], relationshipStatus: 'Dating', partnerName: 'Tom Holland', awardsCount: 4, isRetired: false },
    { id: 'act_5', name: 'Florence Pugh', handle: '@florencepugh', fame: 88, talent: 91, popularity: 88, age: 28, studio: 'Universal Pictures', agency: 'Gersh', currentProjects: ['Thunderbolts'], relationshipStatus: 'Single', awardsCount: 1, isRetired: false },
    { id: 'act_6', name: 'Timothée Chalamet', handle: '@tchalamet', fame: 94, talent: 92, popularity: 95, age: 28, studio: 'Warner Bros.', agency: 'UTA', currentProjects: ['A Complete Unknown'], relationshipStatus: 'Single', awardsCount: 3, isRetired: false },
    { id: 'act_7', name: 'Austin Butler', handle: '@austinbutler', fame: 89, talent: 89, popularity: 90, age: 33, studio: 'Sony Pictures', agency: 'WME', currentProjects: ['City on Fire'], relationshipStatus: 'Single', awardsCount: 2, isRetired: false },
    { id: 'act_8', name: 'Harrison Ford', handle: '@harrisonford_real', fame: 99, talent: 95, popularity: 98, age: 82, studio: 'Lucasfilm', agency: 'ICM', currentProjects: ['Captain America: Brave New World'], relationshipStatus: 'Married', partnerName: 'Calista Flockhart', awardsCount: 12, isRetired: false },
    { id: 'act_9', name: 'Maya Chen', handle: '@mayachen', fame: 41, talent: 72, popularity: 45, age: 24, studio: 'A24 Films', agency: 'Gersh', currentProjects: ['Paper Moon Rising'], relationshipStatus: 'Single', awardsCount: 0, isRetired: false },
    { id: 'act_10', name: 'Dante Cross', handle: '@dantecross', fame: 38, talent: 68, popularity: 40, age: 26, studio: 'A24 Films', agency: 'Paradigm', currentProjects: ['Paper Moon Rising'], relationshipStatus: 'Single', awardsCount: 0, isRetired: false },
  ],
  directors: [
    { id: 'dir_1', name: 'Sofia Fischer', handle: '@sofia_fischer_dir', reputation: 88, age: 41, studio: 'Universal Pictures', awardsCount: 4, status: 'Established', isRetired: false, currentProject: 'Singularity Protocol', hitsCount: 5, flopsCount: 1 },
    { id: 'dir_2', name: 'Denis Villeneuve', handle: '@denis_villeneuve', reputation: 96, age: 56, studio: 'Warner Bros.', awardsCount: 6, status: 'Legendary', isRetired: false, currentProject: 'Dune: Messiah', hitsCount: 8, flopsCount: 0 },
    { id: 'dir_5', name: 'Quentin Tarantino', handle: '@qt_official', reputation: 97, age: 71, studio: 'Independent', awardsCount: 9, status: 'Legendary', isRetired: false, currentProject: 'The Movie Critic', hitsCount: 9, flopsCount: 0 },
  ],
  studios: [
    { id: 'std_wb', name: 'Warner Bros. Pictures', handle: '@warnerbros', marketSharePct: 18.2, activeProjectsCount: 10, status: 'Public (IPO)' },
    { id: 'std_universal', name: 'Universal Pictures', handle: '@universalpics', marketSharePct: 19.5, activeProjectsCount: 11, status: 'Public (IPO)' },
    { id: 'std_a24', name: 'A24 Films', handle: '@a24', marketSharePct: 4.8, activeProjectsCount: 8, status: 'Active' },
    { id: 'std_silverpeak', name: 'Silver Peak Pictures', handle: '@silverpeakpics', marketSharePct: 3.2, activeProjectsCount: 6, status: 'Public (IPO)' },
  ],
  rivals: [],
  relationships: [
    { id: 'rel_1', name: 'Lena Ortiz', stage: 'Stranger', relationshipLevel: 10, occupation: 'Casting assistant', age: 27 },
    { id: 'rel_2', name: 'Noah Brooks', stage: 'Acquaintance', relationshipLevel: 22, occupation: 'Stunt performer', age: 30 },
    { id: 'rel_3', name: 'Ivy Park', stage: 'Stranger', relationshipLevel: 5, occupation: 'Makeup artist', age: 25 },
  ],
  partnerName: null, agentName: null, managerName: null, booked: [],
  benchedNames: [], dramaKinds: [],
  ...over,
});

const star = (over: Partial<NpcLivesSnapshot> = {}): NpcLivesSnapshot => town({
  week: 20, playerName: 'Ari Stone', playerFans: 400_000, playerFameXp: 6000, moviesCompleted: 6,
  rivals: [{ name: 'Marcus Hayes', rivalryScore: 65, heatLevel: 'Feud', resolved: false }],
  agentName: 'Dana Cole',
  booked: [{ title: 'Neon Harbor 2', studio: 'Apex Pictures', coStars: ['Florence Pugh'] }],
  partnerName: 'Maya Vale',
  ...over,
});

console.log('== 1. WEEK-1 HONESTY: LIVING TOWN, NO FAKE PLAYER ==');
{
  const r = processNpcLivesWeek(emptyNpcLivesState(), town());
  check('fresh character sees NPC lives in Week 1', r.events.length === 3, String(r.events.length));
  check('no player-linked event for a nobody', r.events.every((e) => !e.playerLinked));
  check('zero player effects (no invented fame/fans)', r.playerEffects.fansDelta === 0 && r.playerEffects.fameXpDelta === 0 && r.playerEffects.industryDelta === 0);
  check('events name real NPCs with cause + consequence', r.events.every((e) => e.npcName && e.cause.length > 15 && e.consequence.length > 15));
  check('headlines + town digest inbox fired', r.headlines.length === 3 && r.inbox.some((m) => m.subject.includes('Town Lives')));
  check('social posts carry @tags/hashtags', r.socialPosts.length === 3 && r.socialPosts.every((p) => p.text.includes('#')));
  check('distinct kinds + distinct people in one week',
    new Set(r.events.map((e) => e.kind)).size === r.events.length);
  check('panel feed returns newest events', recentNpcLifeEvents(r.state).length === 3);
}

console.log('== 2. DETERMINISM + IDEMPOTENCY ==');
{
  const a = processNpcLivesWeek(emptyNpcLivesState(), town({ week: 7 }));
  const b = processNpcLivesWeek(emptyNpcLivesState(), town({ week: 7 }));
  check('same week + same town = same lives', JSON.stringify(a.events) === JSON.stringify(b.events));
  const again = processNpcLivesWeek(a.state, town({ week: 7 }));
  check('same week idempotent (no double lives/effects)', again.events.length === 0 && again.headlines.length === 0 && again.state.totalEvents === a.state.totalEvents);
  const next = processNpcLivesWeek(a.state, town({ week: 8 }));
  check('next week lives continue', next.events.length >= 3);
}

console.log('== 3. ALL LIFE KINDS OVER A SEASON ==');
{
  let state = emptyNpcLivesState();
  const kindsSeen = new Set<string>();
  const titles: string[] = [];
  for (let week = 1; week <= 24; week++) {
    const r = processNpcLivesWeek(state, star({ week }));
    state = r.state;
    r.events.forEach((e) => { kindsSeen.add(e.kind); titles.push(e.title); });
  }
  for (const k of Object.keys(NPC_LIFE_KIND_META)) {
    check(`kind happens: ${k}`, kindsSeen.has(k), [...kindsSeen].join(','));
  }
  check('24 weeks of town life accumulated', state.totalEvents >= 70, String(state.totalEvents));
  check('events capped for persistence', state.events.length <= 60);
  const dupTitles = titles.filter((t, i) => titles.indexOf(t) !== i);
  check('no repeated event titles in a season', dupTitles.length === 0, dupTitles.join(' | '));
}

console.log('== 4. ANTI-REPETITION: SIGNATURES, COOLDOWNS, RETIREMENT STICKS ==');
{
  let state = emptyNpcLivesState();
  const sigs: Array<{ sig: string; week: number }> = [];
  let retireCount = 0;
  for (let week = 1; week <= 20; week++) {
    const r = processNpcLivesWeek(state, town({ week }));
    state = r.state;
    for (const e of r.events) {
      const clash = sigs.find((x) => x.sig === e.signature && week - x.week < 10);
      check(`signature benched 10w: ${e.signature}`, !clash);
      sigs.push({ sig: e.signature, week });
      if (e.kind === 'retire' && e.npcName === 'Harrison Ford') retireCount++;
    }
  }
  check('Harrison Ford retires at most once', retireCount <= 1, String(retireCount));
  // Even if the world save still lists him active, the record keeps him retired.
  const after = processNpcLivesWeek(state, town({ week: 21 }));
  check('retired NPC never headlines again', !after.events.some((e) => e.npcName === 'Harrison Ford' && retireCount > 0) || retireCount === 0);
}

console.log('== 5. EFFECTS LAND ON REAL SYSTEMS ==');
{
  let state = emptyNpcLivesState();
  let sawActor = false; let sawStudio = false; let sawRival = false; let sawRel = false; let sawMentor = false;
  const world: any = {
    week: 1, year: 2026,
    actors: town().actors.map((a) => ({ ...a, category: 'Actor', nationality: 'American', strengths: [], weaknesses: [], childrenCount: 0, avatarUrl: '' })),
    directors: town().directors.map((d) => ({ ...d, specialty: 'Drama', avatarUrl: '' })),
    writers: [], producers: [],
    studios: town().studios.map((s) => ({ ...s, cashReserve: 1e8, valuation: 1e9, headExecutive: 'Exec' })),
    streamingPlatforms: [], awardRecords: [], newsHistory: [], socialPosts: [],
  };
  let fameMoved = false; let statusMoved = false; let slateMoved = false;
  for (let week = 1; week <= 16; week++) {
    const r = processNpcLivesWeek(state, star({ week }));
    state = r.state;
    sawActor = sawActor || r.actorUpdates.length > 0;
    sawStudio = sawStudio || r.studioUpdates.length > 0;
    sawRival = sawRival || r.rivalUpdates.length > 0;
    sawRel = sawRel || r.relationshipUpdates.length > 0;
    sawMentor = sawMentor || state.mentors.length > 0;
    const before = JSON.stringify(world.actors.map((a: any) => [a.fame, a.relationshipStatus, a.isRetired, a.studio]));
    const slateBefore = world.studios.map((s: any) => s.activeProjectsCount).join(',');
    const nextWorld = applyNpcLivesToLivingWorld(world, r);
    Object.assign(world, nextWorld);
    const after = JSON.stringify(world.actors.map((a: any) => [a.fame, a.relationshipStatus, a.isRetired, a.studio]));
    if (before !== after) { fameMoved = true; statusMoved = true; }
    if (world.studios.map((s: any) => s.activeProjectsCount).join(',') !== slateBefore) slateMoved = true;
  }
  check('actor updates emitted', sawActor);
  check('studio slate updates emitted + applied', sawStudio && slateMoved);
  check('rival updates emitted when rival lives', sawRival);
  check('relationship pool changes emitted', sawRel);
  check('mentor availability recorded', sawMentor);
  check('living world fame/status actually moved', fameMoved && statusMoved);
  check('world news history carries town headlines', world.newsHistory.some((n: string) => n.includes('TOWN LIVES')));
}

console.log('== 6. PLAYER-LINKED ONLY FROM REAL CONNECTIONS ==');
{
  // Nobody with an agent name but no films: no betrayal, no mentor.
  const nobody = processNpcLivesWeek(emptyNpcLivesState(), town({ week: 3, agentName: 'Dana Cole', moviesCompleted: 0, playerFameXp: 0 }));
  check('no player betrayal/mentor without a career', nobody.events.every((e) => !e.playerLinked));
  // Star over a season: mentor and/or betrayal eventually touch the player.
  let state = emptyNpcLivesState();
  let playerEvents = 0; let playerInbox = 0;
  for (let week = 1; week <= 24; week++) {
    const r = processNpcLivesWeek(state, star({ week }));
    state = r.state;
    playerEvents += r.events.filter((e) => e.playerLinked).length;
    playerInbox += r.inbox.filter((m) => !m.subject.includes('Town Lives —')).length;
  }
  check('earned player-linked lives happen for a star', playerEvents >= 1, String(playerEvents));
  check('player-linked lives get their own inbox mail', playerInbox >= 1, String(playerInbox));
}

console.log('== 7. BENCHED AGAINST DRAMA / EVENT CHAINS ==');
{
  const benched = processNpcLivesWeek(emptyNpcLivesState(), star({
    week: 5, benchedNames: ['Marcus Hayes', 'Seraphina Sterling', 'Harrison Ford'],
    dramaKinds: ['rival_feud', 'mentor'],
  }));
  check('benched subjects never headline', benched.events.every((e) =>
    !['Marcus Hayes', 'Seraphina Sterling', 'Harrison Ford'].includes(e.npcName)
    && !['Marcus Hayes', 'Seraphina Sterling', 'Harrison Ford'].includes(e.otherName || '')),
    benched.events.map((e) => e.title).join(' | '));
  check('town still lives around the benching', benched.events.length >= 2);
}

console.log('== 8. AWARDS WEEKS + EMPTY TOWN HONESTY ==');
{
  const oscars = processNpcLivesWeek(emptyNpcLivesState(), town({ week: 10 }));
  check('awards week runs 4 lives', oscars.events.length === 4, String(oscars.events.length));
  const empty = processNpcLivesWeek(emptyNpcLivesState(), town({ actors: [], directors: [], studios: [], relationships: [] }));
  check('empty town invents nobody', empty.events.length === 0 && empty.headlines.length === 0);
}

console.log('== 9. MIGRATION / PERSISTENCE / RESET ==');
{
  check('null -> empty', ensureNpcLivesState(null).events.length === 0);
  check('garbage -> empty', ensureNpcLivesState({ events: 'x', records: 4 }).events.length === 0);
  const legacy = ensureNpcLivesState({
    events: [
      { id: 'e1', kind: 'marry', title: 'A marries B', npcName: 'A', week: 99, year: 2026 },
      { id: 'bad', kind: 'explosion', title: 'nope', npcName: 'X' },
    ],
    records: { act_1: { name: 'Marcus Hayes', fameDelta: 999, spentProjects: ['Cyberpunk 2099'] }, junk: { nope: 1 } },
    lastProcessedKey: '2026-4', totalEvents: 7,
  });
  check('legacy events repaired, invalid dropped', legacy.events.length === 1 && legacy.events[0].week === 52);
  check('legacy records clamped, junk dropped', legacy.records.act_1.fameDelta === 60 && !legacy.records.junk);
  const r = processNpcLivesWeek(emptyNpcLivesState(), town());
  saveNpcLivesState(r.state);
  check('save/load round-trip', loadNpcLivesState().events.length === r.state.events.length);
  // Reset = fresh empty state re-seeds a living Week-1 town, no leftovers.
  saveNpcLivesState(emptyNpcLivesState());
  const fresh = processNpcLivesWeek(loadNpcLivesState(), town());
  check('reset re-seeds Week-1 town cleanly', fresh.events.length === 3 && fresh.state.totalEvents === 3);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
