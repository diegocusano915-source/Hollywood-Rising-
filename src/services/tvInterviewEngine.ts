/**
 * HOLLYWOOD RISING — TV & RADIO INTERVIEW ENGINE (rebuild)
 * GHOST-NOTICE FIX: every inbox message originates here and ONLY fires when
 * a real offer is created or goes live. Offers REPLACE per-station (no DONE
 * shadowing), booking targets any UNLOCKED station by fame, and invitations
 * on locked stations stay visible ("held warm") in the views.
 *
 * Q&A: SEPARATE endless pools — TV questions use TV archetypes
 * (HUMBLE/WITTY/BOLD/DEFLECT/POLISHED), radio uses a different set
 * (DEADPAN/PLAYFUL/CANDID/BLUNT/SINCERE) with different copy. All content
 * is drawn from the player's REAL career state. Rewards are toned down
 * (~60% lower than the old engine) and radio fees use listenerBase.
 */

import { TvQuestion, TvStationType, TvInterviewResult, TvAnswerChoice, AnchorKind } from '../types/world';
import { Player } from '../types/game';
import { FAME_XP_MULTIPLIER } from './fameService';
import { INITIAL_TV_STATIONS, INITIAL_RADIO_STATIONS } from '../database/worldDatabase';

export interface TvInterviewContext {
  player: Player;
  latestMovie?: any;
  totalGross?: number;
  awardsWon: number;
  hasScandal: boolean;
  fans: number;
  isUnionMember: boolean;
  relationships?: any[];
  // Roadmap 5 real-state hooks (all optional; absent = topic never asked)
  rivalName?: string; rivalHeat?: string;
  partnerName?: string; partnerStage?: string;
  scandalTitle?: string;
  bookedTitle?: string; coStarName?: string;
  socialFollowers?: number;
  dramaTitle?: string;
  childrenCount?: number;
}

const fmtM = (n: number) => (n >= 1000000000 ? `$${(n / 1000000).toFixed(0)}M` : `$${(n / 1000000).toFixed(0)}M`);

// ============================================================
// TV QUESTION POOL — archetypes: HUMBLE / WITTY / BOLD / DEFLECT / POLISHED
// ============================================================
export function buildTvQuestions(ctx: TvInterviewContext, stationType: TvStationType, excludeIds: string[]): TvQuestion[] {
  const qs: TvQuestion[] = [];
  const p = ctx.player;
  const movie = ctx.latestMovie;
  const movieTitle = movie?.movieTitle || '';
  const gross = ctx.totalGross || 0;
  const dir = movie?.director || 'the director';

  if (movieTitle && gross > 0) {
    qs.push({
      id: 'tv_mv_1', context: 'movie',
      question: `"${movieTitle}" has now crossed ${fmtM(gross)} worldwide. When did it hit you that this thing was real?`,
      answers: [
        { text: 'Opening weekend. I stared at my phone, called my mom, and she asked if I was eating enough.', style: 'HUMBLE', repChange: 3, fansMult: 1.3, scandalRisk: 0, crowdReaction: 'The studio audience melts.' },
        { text: 'When my accountant started answering my calls on the first ring.', style: 'WITTY', repChange: 1, fansMult: 1.6, scandalRisk: 0, crowdReaction: 'Big laugh across the desk.' },
        { text: 'When the studio called the sequel a "franchise." That word costs extra.', style: 'BOLD', repChange: -1, fansMult: 1.9, scandalRisk: 0.08, crowdReaction: 'The host leans back — that is a clip.' },
      ],
    });
    qs.push({
      id: 'tv_mv_2', context: 'movie',
      question: `Critics scored "${movieTitle}" at ${movie?.criticRating || 80}%. Do you actually read your own reviews?`,
      answers: [
        { text: 'Every one. The harsh ones hurt, and they should — that is how I grow.', style: 'HUMBLE', repChange: 3, fansMult: 1.2, scandalRisk: 0, crowdReaction: 'The desk nods with respect.' },
        { text: 'The good ones twice, the bad ones never, the Medium ones framed.', style: 'WITTY', repChange: 1, fansMult: 1.6, scandalRisk: 0, crowdReaction: 'Laughing — and hashtag incoming.' },
        { text: 'The box office is the only review that deposits money.', style: 'BOLD', repChange: -2, fansMult: 1.8, scandalRisk: 0.12, crowdReaction: 'Oof. Critics are typing.' },
        { text: 'My team reads them and tells me the weather. Sunny, always sunny.', style: 'DEFLECT', repChange: 1, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'Smooth pivot — the host smiles.' },
      ],
    });
    qs.push({
      id: 'tv_mv_3', context: 'movie',
      question: `What was the single hardest scene to shoot in "${movieTitle}"?`,
      answers: [
        { text: 'A quiet two-page monologue. No music, no cuts — just me and the lens.', style: 'HUMBLE', repChange: 2, fansMult: 1.3, scandalRisk: 0, crowdReaction: 'Craft talk — the actors at home cheer.' },
        { text: 'The running scene. Take fourteen. I still hear the director counting.', style: 'WITTY', repChange: 1, fansMult: 1.5, scandalRisk: 0, crowdReaction: 'The audience cracks up.' },
        { text: 'Every scene with a certain co-star. Chemistry is a post-production miracle sometimes.', style: 'BOLD', repChange: -3, fansMult: 1.7, scandalRisk: 0.2, crowdReaction: 'The host circles back — trap sprung.' },
      ],
    });
    qs.push({
      id: 'tv_mv_4', context: 'movie',
      question: `${dir} runs a famously tight set. Give us one behind-the-scenes secret from "${movieTitle}".`,
      answers: [
        { text: 'The secret is there is no secret. Preparation, sunrise to sunset, every day.', style: 'POLISHED', repChange: 2, fansMult: 1.3, scandalRisk: 0, crowdReaction: 'A pro talking like a pro.' },
        { text: 'Craft services had a strict "no donuts after act two" policy. We suffered for art.', style: 'WITTY', repChange: 2, fansMult: 1.5, scandalRisk: 0, crowdReaction: 'The studio roars.' },
        { text: 'Half the explosions you saw were the producer losing his temper.', style: 'BOLD', repChange: -1, fansMult: 1.8, scandalRisk: 0.1, crowdReaction: 'That is going in the promo.' },
      ],
    });
  }

  if (ctx.awardsWon > 0) {
    qs.push({
      id: 'tv_aw_1', context: 'award',
      question: `${ctx.awardsWon} major award${ctx.awardsWon > 1 ? 's' : ''} on the shelf. Where do they actually live?`,
      answers: [
        { text: 'In my office, facing the door — so every audition walks in with me.', style: 'HUMBLE', repChange: 3, fansMult: 1.2, scandalRisk: 0, crowdReaction: 'The audience applauds.' },
        { text: 'One on the shelf, one holding the door, one scaring my mailman.', style: 'WITTY', repChange: 1, fansMult: 1.6, scandalRisk: 0, crowdReaction: 'Ha! Relatable royalty.' },
        { text: 'Awards are furniture. The work is the only trophy that talks back.', style: 'BOLD', repChange: -2, fansMult: 1.6, scandalRisk: 0.1, crowdReaction: 'The academy raises an eyebrow.' },
      ],
    });
  }

  if (ctx.hasScandal) {
    qs.push({
      id: 'tv_sc_1', context: 'scandal',
      question: `I have to ask about the tabloid story making the rounds. Set the record straight — what really happened?`,
      answers: [
        { text: 'It was exaggerated. I own my part of it, and I am moving forward.', style: 'HUMBLE', repChange: 4, fansMult: 1.3, scandalRisk: 0, crowdReaction: 'Grace under lights — the room exhales.' },
        { text: 'The record is warped, the needle is bent, and the DJ was paid.', style: 'WITTY', repChange: 1, fansMult: 1.7, scandalRisk: 0.05, crowdReaction: 'Lawyers take notes, fans take clips.' },
        { text: 'Ask my lawyer — I am done feeding that machine.', style: 'BOLD', repChange: -3, fansMult: 1.3, scandalRisk: 0.25, crowdReaction: 'Awkward silence... then applause.' },
        { text: 'What happened is I made a movie and someone needed a headline.', style: 'DEFLECT', repChange: 2, fansMult: 1.5, scandalRisk: 0, crowdReaction: 'Smooth — the host moves on.' },
      ],
    });
  }

  qs.push({
    id: 'tv_fun_1', context: 'fun',
    question: 'Rapid fire: first thing you do the morning after a movie wraps?',
    answers: [
      { text: 'Sleep until Tuesday, then call my mother.', style: 'HUMBLE', repChange: 2, fansMult: 1.3, scandalRisk: 0, crowdReaction: 'The crowd cheers.' },
      { text: 'Book a flight somewhere the paparazzi need a visa.', style: 'WITTY', repChange: 1, fansMult: 1.5, scandalRisk: 0, crowdReaction: 'Ha — take us with you!' },
      { text: 'Read the next contract. Momentum does not take vacations.', style: 'BOLD', repChange: 0, fansMult: 1.3, scandalRisk: 0.05, crowdReaction: 'Grinder respect.' },
    ],
  });
  qs.push({
    id: 'tv_fun_2', context: 'fun',
    question: 'If the phone stopped ringing tomorrow — plan B?',
    answers: [
      { text: 'Teaching. Breaking down scenes with young actors is my favorite conversation.', style: 'HUMBLE', repChange: 3, fansMult: 1.2, scandalRisk: 0, crowdReaction: 'Genuinely inspiring.' },
      { text: 'Chef. My pasta is elite; my smoke alarm agrees.', style: 'WITTY', repChange: 2, fansMult: 1.5, scandalRisk: 0, crowdReaction: 'The audience is laughing.' },
      { text: 'Run a studio. I have notes about this town and a printer.', style: 'BOLD', repChange: -1, fansMult: 1.4, scandalRisk: 0.05, crowdReaction: 'Power-move energy.' },
      { text: 'I would tell you, but then plan B would need a publicist.', style: 'DEFLECT', repChange: 1, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'Cheeky — the host grins.' },
    ],
  });
  qs.push({
    id: 'tv_career_1', context: 'career',
    question: 'Hollywood loves an overnight success. How long was YOUR overnight?',
    answers: [
      { text: 'Years of noes. Every yes I get still has their voices in it.', style: 'HUMBLE', repChange: 3, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'The room goes quiet, then claps.' },
      { text: 'About eleven years — ten of them in traffic on the 101.', style: 'WITTY', repChange: 1, fansMult: 1.5, scandalRisk: 0, crowdReaction: 'LA viewers feel that one.' },
      { text: 'Still waiting. Wake me when it is over.', style: 'POLISHED', repChange: 2, fansMult: 1.3, scandalRisk: 0, crowdReaction: 'Humble AND smooth.' },
    ],
  });
  qs.push({
    id: 'tv_fun_3', context: 'fun',
    question: 'Your phone blows up when a trailer drops. Who gets the first text?',
    answers: [
      { text: 'My family group chat. They rate everything out of ten, brutally.', style: 'HUMBLE', repChange: 2, fansMult: 1.3, scandalRisk: 0, crowdReaction: 'Wholesome — the audience loves it.' },
      { text: 'My stunt double. He did most of it and deserves the panic.', style: 'WITTY', repChange: 2, fansMult: 1.5, scandalRisk: 0, crowdReaction: 'Big laugh!' },
      { text: 'My agent. First text, last text, every text.', style: 'BOLD', repChange: 0, fansMult: 1.2, scandalRisk: 0.02, crowdReaction: 'Honest to a fault.' },
    ],
  });

  if (stationType === 'Sports') {
    qs.push({
      id: 'tv_spr_1', context: 'career',
      question: 'The action sequences — how much is really you up there on screen?',
      answers: [
        { text: 'Months of training per stunt. When it is me, I want you to KNOW it is me.', style: 'HUMBLE', repChange: 3, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'The sports desk respects it.' },
        { text: 'Sixty percent me, forty percent a maniac named Dave.', style: 'WITTY', repChange: 2, fansMult: 1.5, scandalRisk: 0, crowdReaction: 'Dave deserves a raise!' },
        { text: 'One hundred percent. The insurance company weeps; I do not.', style: 'BOLD', repChange: -1, fansMult: 1.8, scandalRisk: 0.1, crowdReaction: 'Producers everywhere just gasped.' },
      ],
    });
  }
  if (stationType === 'News' || stationType === 'International') {
    qs.push({
      id: 'tv_nws_1', context: 'career',
      question: 'Your films play in a hundred countries. Do you feel the weight of that platform?',
      answers: [
        { text: 'Deeply. Stories cross borders that politics cannot, and I take that seriously.', style: 'HUMBLE', repChange: 4, fansMult: 1.3, scandalRisk: 0, crowdReaction: 'A statesman answer. Well said.' },
        { text: 'I feel it mostly through my accountant. International residuals are poetic.', style: 'WITTY', repChange: 1, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'The news desk chuckles.' },
        { text: 'I entertain. Policymaking I leave to people with worse tailors.', style: 'BOLD', repChange: -2, fansMult: 1.5, scandalRisk: 0.12, crowdReaction: 'That quote will run all week.' },
      ],
    });
  }

  let pool = qs.filter((q) => !excludeIds.includes(q.id));
  if (pool.length < 3) pool = qs;
  return shuffle(pool).slice(0, 5);
}

// ============================================================
// RADIO QUESTION POOL — archetypes: DEADPAN / PLAYFUL / CANDID / BLUNT / SINCERE
// Completely different questions AND answers from TV. No repeats across media.
// ============================================================
export function buildRadioQuestions(ctx: TvInterviewContext, stationType: any, excludeIds: string[]): TvQuestion[] {
  const qs: TvQuestion[] = [];
  const movie = ctx.latestMovie;
  const movieTitle = movie?.movieTitle || '';
  const gross = ctx.totalGross || 0;

  if (movieTitle && gross > 0) {
    qs.push({
      id: 'rad_mv_1', context: 'movie',
      question: `Caller line one! "${movieTitle}" made ${fmtM(gross)} — caller wants to know what you bought yourself first.`,
      answers: [
        { text: 'A mattress. Hero of my life. Zero regrets.', style: 'DEADPAN', repChange: 2, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'The host loses it.' },
        { text: 'Depends who is asking... and caller one sounds lovely tonight.', style: 'PLAYFUL', repChange: 1, fansMult: 1.7, scandalRisk: 0.08, crowdReaction: 'The switchboard lights up.' },
        { text: 'Groceries. Fame smells great but it does not cook.', style: 'CANDID', repChange: 3, fansMult: 1.3, scandalRisk: 0, crowdReaction: 'Real ones agree loudly.' },
      ],
    });
    qs.push({
      id: 'rad_mv_2', context: 'movie',
      question: `Your clip from the "${movieTitle}" press junket went viral for the wrong reason. Word for word — what did you mean?`,
      answers: [
        { text: 'I meant it. The edit lost the question; the outrage kept the ad breaks.', style: 'BLUNT', repChange: -1, fansMult: 1.8, scandalRisk: 0.12, crowdReaction: 'Radio gold — phones are lighting up.' },
        { text: 'I meant buy tickets to the movie. That is the quote. That is the whole quote.', style: 'DEADPAN', repChange: 2, fansMult: 1.6, scandalRisk: 0, crowdReaction: 'The host cackles.' },
        { text: 'I meant that clip was thirty seconds of a two-hour conversation.', style: 'SINCERE', repChange: 3, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'Even the producer nods.' },
      ],
    });
    qs.push({
      id: 'rad_mv_3', context: 'movie',
      question: `Drive-time truth: was there a take on "${movieTitle}" so bad the crew still brings it up?`,
      answers: [
        { text: 'Take forty-one of a two-line scene. The boom operator has it memorized.', style: 'DEADPAN', repChange: 2, fansMult: 1.5, scandalRisk: 0, crowdReaction: 'Traffic is laughing with you.' },
        { text: 'I once called "action" on myself. The director still sends it on my birthday.', style: 'PLAYFUL', repChange: 2, fansMult: 1.6, scandalRisk: 0, crowdReaction: 'The whole studio loses it.' },
        { text: 'There was a take where I forgot my own character name. In my own movie.', style: 'CANDID', repChange: 2, fansMult: 1.5, scandalRisk: 0, crowdReaction: 'Honestly? Iconic.' },
      ],
    });
  }

  if (ctx.awardsWon > 0) {
    qs.push({
      id: 'rad_aw_1', context: 'award',
      question: `You won ${ctx.awardsWon} trophy${ctx.awardsWon > 1 ? 's' : ''} — did the speech go as rehearsed?`,
      answers: [
        { text: 'I rehearsed gratitude. I delivered a hostage video.', style: 'DEADPAN', repChange: 2, fansMult: 1.6, scandalRisk: 0, crowdReaction: 'The host is WHEEZING.' },
        { text: 'There was a teleprompter. It blinked. I freestyled. History.', style: 'PLAYFUL', repChange: 1, fansMult: 1.7, scandalRisk: 0.05, crowdReaction: 'Listeners are dying.' },
        { text: 'The speech was fine. The stairs were the real performance.', style: 'BLUNT', repChange: 0, fansMult: 1.5, scandalRisk: 0.05, crowdReaction: 'Harsh but fair.' },
      ],
    });
  }

  if (ctx.hasScandal) {
    qs.push({
      id: 'rad_sc_1', context: 'scandal',
      question: `The blogs had a FIELD day with you last month. Free therapy hour — what is the untold version?`,
      answers: [
        { text: 'The untold version is shorter than the blog post and less profitable.', style: 'DEADPAN', repChange: 2, fansMult: 1.6, scandalRisk: 0, crowdReaction: 'Mic drop energy.' },
        { text: 'There were witnesses. They were cats. They will not testify.', style: 'PLAYFUL', repChange: 2, fansMult: 1.6, scandalRisk: 0, crowdReaction: 'The switchboard explodes.' },
        { text: 'I was in the wrong place, at the wrong hour, with the right intentions.', style: 'SINCERE', repChange: 4, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'The room softens.' },
      ],
    });
  }

  qs.push({
    id: 'rad_fun_1', context: 'fun',
    question: 'Fame hit fast. Caller from Pasadena asks: what did nobody warn you about?',
    answers: [
      { text: 'That loneliness gets a stylist. It looks great; it is still lonely.', style: 'SINCERE', repChange: 4, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'The host goes quiet. Powerful radio.' },
      { text: 'Nobody warned my bank account about my taste in cars.', style: 'DEADPAN', repChange: 2, fansMult: 1.5, scandalRisk: 0, crowdReaction: 'Laughs all over the freeway.' },
      { text: 'That everyone who doubted me suddenly remembers my birthday.', style: 'BLUNT', repChange: 0, fansMult: 1.8, scandalRisk: 0.08, crowdReaction: 'Savage — callers LOVE it.' },
    ],
  });
  qs.push({
    id: 'rad_fun_2', context: 'fun',
    question: 'Traffic is brutal out there. What is actually playing in YOUR car?',
    answers: [
      { text: 'Voice memos of me practicing accents. Terrifying passengers since 2019.', style: 'CANDID', repChange: 3, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'The host plays a fake voice memo.' },
      { text: 'The same six songs. We do not discuss the playlist.', style: 'DEADPAN', repChange: 2, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'Relatable honks.' },
      { text: 'Depends on the night... and who is in the passenger seat.', style: 'PLAYFUL', repChange: 1, fansMult: 1.8, scandalRisk: 0.1, crowdReaction: 'The phones WILL NOT stop.' },
    ],
  });
  qs.push({
    id: 'rad_career_1', context: 'career',
    question: 'Word association: I say "Hollywood," you say...?',
    answers: [
      { text: 'Parking.', style: 'DEADPAN', repChange: 2, fansMult: 1.7, scandalRisk: 0, crowdReaction: 'ONE WORD. Devastating. The host howls.' },
      { text: 'A beautiful lie with great lighting.', style: 'PLAYFUL', repChange: 2, fansMult: 1.6, scandalRisk: 0.05, crowdReaction: 'That is a billboard quote.' },
      { text: 'The town that bet against me and pays me to talk about it.', style: 'BLUNT', repChange: 0, fansMult: 1.7, scandalRisk: 0.1, crowdReaction: 'Callers are SCREAMING.' },
    ],
  });
  qs.push({
    id: 'rad_fun_3', context: 'fun',
    question: 'Last question before the news: karaoke song. The floor is yours.',
    answers: [
      { text: 'Something slow. My range is "emotional" to "more emotional."', style: 'SINCERE', repChange: 3, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'The host awws audibly.' },
      { text: 'Whatever the room is drinking, the song follows.', style: 'PLAYFUL', repChange: 1, fansMult: 1.7, scandalRisk: 0.05, crowdReaction: 'Chaotic legend behavior.' },
      { text: 'I do not karaoke. I audition. There is a difference.', style: 'DEADPAN', repChange: 2, fansMult: 1.6, scandalRisk: 0, crowdReaction: 'The producer spits out his coffee.' },
    ],
  });
  qs.push({
    id: 'rad_career_2', context: 'career',
    question: 'Callers want the hustle story. What were you doing the day your big break call came?',
    answers: [
      { text: 'Serving tables. I tipped myself with the news.', style: 'DEADPAN', repChange: 2, fansMult: 1.6, scandalRisk: 0, crowdReaction: 'Every server listening screams.' },
      { text: 'Hiding in a stairwell so the landlord would not hear my phone ring.', style: 'SINCERE', repChange: 4, fansMult: 1.4, scandalRisk: 0, crowdReaction: 'Real talk. The show stops for it.' },
      { text: 'Pretending to be busy for a casting office that was also pretending to be busy.', style: 'CANDID', repChange: 3, fansMult: 1.5, scandalRisk: 0, crowdReaction: 'Hollywood in one sentence.' },
    ],
  });

  let pool = qs.filter((q) => !excludeIds.includes(q.id));
  if (pool.length < 3) pool = qs;
  return shuffle(pool).slice(0, 5);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Compat alias — TV is the default medium
export const buildQuestions = buildTvQuestions;

// ============================================================
// REWARDS — toned down ~60% from the old engine; radio uses listenerBase
// ============================================================
export function computeInterviewResult(
  ctx: TvInterviewContext,
  station: any,
  questions: TvQuestion[],
  chosen: TvAnswerChoice[],
  medium: 'TV' | 'RADIO' = 'TV'
): TvInterviewResult {
  const p = ctx.player;
  const fame = p.fameXp || 0;
  const audienceBase = medium === 'RADIO'
    ? (station?.listenerBase || station?.viewerBase || 1000000)
    : (station?.viewerBase || 1000000);
  // ~60% cut vs old engine
  const fansBase = Math.floor(160 + Math.sqrt(fame) * 4);
  const cash = Math.floor(audienceBase * 0.0005 + Math.sqrt(fame) * 24);
  // Paid 2-5 fame for a full interview (was 1 for a nobody): small press drip.
  const fameTotalRaw = Math.min(5, Math.max(2, Math.floor((12 + fame * 0.003) * FAME_XP_MULTIPLIER)));

  let fans = 0, rep = 0, fameTotal = 0, scandal = false, cashFinal = cash;
  let press = 0, industry = 0, partner = 0, bestViral = 0, bestQuote = '', walkedOut = false;
  const reactions: string[] = [];

  chosen.forEach((c, i) => {
    const f = Math.floor(fansBase * (c.fansMult || 1) * (0.85 + Math.random() * 0.3));
    fans += f;
    rep += c.repChange || 0;
    reactions.push(`${questions[i] ? 'Q' + (i + 1) : ''} ${c.crowdReaction} (+${f.toLocaleString()} fans)`);
    if (Math.random() < (c.scandalRisk || 0)) scandal = true;
    press += c.pressChange || 0; industry += c.industryChange || 0; partner += c.partnerChange || 0;
    if ((c.viralScore || 0) > bestViral) { bestViral = c.viralScore || 0; bestQuote = c.text; }
    if (c.tone === 'walkout') walkedOut = true;
    if (c.followUp) reactions.push(`↪ ${station?.host || 'Host'} follow-up: "${c.followUp}"`);
  });

  const qMult = questions.length / 5;
  fans = Math.floor(fans * (0.7 + qMult * 0.3));
  cashFinal = Math.floor(cash * qMult);
  fameTotal = Math.max(1, Math.floor(fameTotalRaw * qMult));

  const anchor = getAnchor(station, medium);
  cashFinal = Math.floor(cashFinal * anchor.feeMult);
  if (walkedOut) cashFinal = Math.floor(cashFinal * 0.4); // walkout = fee docked
  const viralViews = bestViral >= 70
    ? Math.floor(audienceBase * (bestViral / 100) * anchor.viralMult * (0.6 + Math.random() * 0.9))
    : 0;
  if (viralViews > 0) fans += Math.floor(viralViews * 0.004);
  const last = chosen[chosen.length - 1];
  const memory = recordAnchorMemory(anchor.name, last?.tone || 'honest',
    questions[chosen.length - 1]?.topicKey || 'general', bestQuote || last?.text || '',
    Math.max(-20, Math.min(20, rep * 2 + (walkedOut ? -25 : 5))), walkedOut);
  return {
    stationName: station?.name || (medium === 'RADIO' ? 'Radio Station' : 'TV Station'),
    host: anchor.name,
    questionsAsked: chosen.length,
    cashEarned: cashFinal,
    fansGained: fans,
    fameXpGained: fameTotal,
    reputationChange: rep,
    scandalTriggered: scandal,
    reactions,
    anchorKind: anchor.kind,
    anchorName: anchor.name,
    headline: walkedOut
      ? `${p?.firstName || 'Star'} walks out on ${anchor.name} live`
      : viralViews > 0 ? `"${bestQuote.length > 72 ? bestQuote.slice(0, bestQuote.lastIndexOf(' ', 72)).trim() + '…' : bestQuote}" — the ${anchor.name} moment everyone is clipping`
      : `${anchor.name} gets a straight answer, for once`,
    viralClip: viralViews > 0 ? { title: bestQuote.length > 92 ? bestQuote.slice(0, bestQuote.lastIndexOf(' ', 92)).trim() + '…' : bestQuote, views: viralViews, platform: medium === 'RADIO' ? 'TikTok' : 'X / TikTok' } : null,
    pressChange: press, industryChange: industry, partnerChange: partner,
    walkedOut,
    memoryNote: `${anchor.name} will remember this (visit #${memory.visits}, rapport ${memory.rapport >= 0 ? '+' : ''}${memory.rapport}).`,
  };
}

// ============================================================
// OFFER SCHEDULING + PERSISTENCE — one entry per station, REPLACED on
// re-book (DONE entries never shadow new offers). All notifications
// originate here and ONLY when a real offer exists.
// ============================================================
type EngineMsg = { subject: string; body: string; date: string; read: boolean };
const OFFERS_KEY = 'HR_TV_OFFERS';

export interface TvOfferEntry { stationId: string; offer: any; }

export function loadTvOffers(): TvOfferEntry[] {
  try { return JSON.parse(localStorage.getItem(OFFERS_KEY) || '[]'); } catch { return []; }
}
export function saveTvOffers(offers: TvOfferEntry[]) {
  try { localStorage.setItem(OFFERS_KEY, JSON.stringify(offers)); } catch {}
}

/** Pick a random station the player has UNLOCKED (fame + movies) */
function pickEligibleTvStation(player: any, excludeIds: string[]): any | null {
  const fame = player?.fameXp || 0;
  const movies = player?.moviesCompleted || 0;
  const eligible = INITIAL_TV_STATIONS.filter(
    (st) => fame >= st.minFame && movies >= st.minMovies && !excludeIds.includes(st.id)
  );
  if (eligible.length === 0) return null;
  return eligible[Math.floor(Math.random() * eligible.length)];
}

/** Replace (never shadow) the entry for a station */
function upsertOffer(offers: TvOfferEntry[], stationId: string, offer: any) {
  const idx = offers.findIndex((o) => o.stationId === stationId);
  if (idx >= 0) offers[idx] = { stationId, offer };
  else offers.push({ stationId, offer });
}

// Manager books a TV interview on a random ELIGIBLE station (every 6 weeks).
// The ONLY inbox message is the one returned here — created iff an offer exists.
export function scheduleTvInterview(player: any): EngineMsg[] {
  const msgs: EngineMsg[] = [];
  if (!player?.representation?.manager?.signed) return msgs;
  if (!interviewInviteEarned(player, (player?.moviesCompleted || 0) > 0)) return msgs;
  const offers = loadTvOffers();
  const active = offers.filter((o) => o.offer && o.offer.status !== 'DONE').map((o) => o.stationId);
  const station = pickEligibleTvStation(player, active);
  if (!station) return msgs; // nothing unlocked free → NO offer, NO message

  const mgr = player?.representation?.manager;
  upsertOffer(offers, station.id, {
    id: `tv_int_${Date.now()}`,
    stationId: station.id,
    topic: 'Your career, latest film & what\'s next',
    status: 'PENDING',
    scheduledInWeeks: 3,
    source: 'MANAGER',
    bookedWeek: player?.dateWeek || 1,
    bookedYear: player?.dateYear || 2026,
  });
  saveTvOffers(offers);
  msgs.push({
    subject: `🎙️ BOOKED: ${station.name} — "${station.showName}"`,
    body: `Your manager booked you on ${station.name} ("${station.showName}", host ${station.host}) — airing in 3 weeks.\n\n${station.viewerReach}. When it airs you'll sit for up to 5 questions; your answers shape fans, reputation and your fee.`,
    date: `Week ${player?.dateWeek}, ${player?.dateYear}`,
    read: false,
  });
  return msgs;
}

// Weekly TV processing: countdown → READY; station invitations when the
// player has real news. Invitations may land on LOCKED stations — the views
// show them as "held warm" so nothing is invisible.
export function processTvOffersWeekly(player: any, newWeek: number, newYear: number): EngineMsg[] {
  const offers = loadTvOffers();
  const msgs: EngineMsg[] = [];
  let changed = false;

  if (!player?.representation?.manager?.signed) {
    const stale = offers.some((o) => o.offer && o.offer.status !== 'DONE');
    if (stale) {
      offers.forEach((o) => { if (o.offer && o.offer.status !== 'DONE') o.offer.status = 'DONE'; });
      saveTvOffers(offers);
    }
    return msgs;
  }

  offers.forEach((entry) => {
    const o = entry.offer;
    if (!o || o.status !== 'PENDING') return;
    o.scheduledInWeeks = (o.scheduledInWeeks || 1) - 1;
    changed = true;
    if (o.scheduledInWeeks <= 0) {
      o.status = 'READY';
      const st = INITIAL_TV_STATIONS.find((s) => s.id === entry.stationId);
      msgs.push({
        subject: `🔴 ON AIR NOW: ${st?.name || 'TV interview'} is ready to go live`,
        body: `${st?.name || 'Your show'} is waiting — open World → Radio & TV (Interviews) and hit GO LIVE. Up to 5 questions; your answers shape fans, reputation and your appearance fee.`,
        date: `Week ${newWeek}, ${newYear}`,
        read: false,
      });
    } else if (o.scheduledInWeeks === 1) {
      const st = INITIAL_TV_STATIONS.find((s) => s.id === entry.stationId);
      msgs.push({
        subject: `⏰ TOMORROW: ${st?.name || 'TV interview'} airs next week`,
        body: `${st?.name || 'Your interview'} is one week out. Be ready to talk about your career, films and Hollywood life.`,
        date: `Week ${newWeek}, ${newYear}`,
        read: false,
      });
    }
  });

  // Station invitations: real news (a completed movie) invites a random
  // station — including ones above the player's fame (held warm).
  const hasNews = interviewInviteEarned(player, (player?.moviesCompleted || 0) > 0) && (player?.dateWeek || 0) % 4 === 0;
  if (hasNews) {
    const activeCount = offers.filter((o) => o.offer.status === 'PENDING' || o.offer.status === 'READY').length;
    if (activeCount < 2 && offers.length < 6) {
      const taken = offers.map((o) => o.stationId);
      const pool = INITIAL_TV_STATIONS.filter((st) => !taken.includes(st.id));
      if (pool.length > 0) {
        const st = pool[Math.floor(Math.random() * pool.length)];
        const fame = player?.fameXp || 0;
        const movies = player?.moviesCompleted || 0;
        const locked = fame < st.minFame || movies < st.minMovies;
        upsertOffer(offers, st.id, {
          id: `tv_int_${Date.now()}`,
          stationId: st.id,
          topic: 'Your latest news & box office run',
          status: 'PENDING',
          scheduledInWeeks: 2,
          source: 'STATION',
          locked,
          bookedWeek: newWeek,
          bookedYear: newYear,
        });
        changed = true;
        msgs.push({
          subject: locked
            ? `📺 INVITATION HELD: ${st.name} wants you (unlocks at ${st.minFame.toLocaleString()} fame)`
            : `📺 STATION INVITATION: ${st.name} wants you on air`,
          body: locked
            ? `${st.name} ("${st.showName}") invited you — the offer is HELD WARM until you reach ${st.minFame.toLocaleString()} fame XP and ${st.minMovies} completed movies. You can track it on the channel card.`
            : `${st.name} ("${st.showName}", host ${st.host}) invited you on air — airing in 2 weeks. ${st.viewerReach}.`,
          date: `Week ${newWeek}, ${newYear}`,
          read: false,
        });
      }
    }
  }

  if (changed) saveTvOffers(offers);
  return msgs;
}

export function mergeOffersIntoStations(stations: any[]): any[] {
  const offers = loadTvOffers();
  return stations.map((st) => {
    const entry = offers.find((o) => o.stationId === st.id);
    return { ...st, activeInterviewOffer: entry?.offer };
  });
}

export function completeTvOffer(stationId: string) {
  const offers = loadTvOffers();
  const entry = offers.find((o) => o.stationId === stationId);
  if (entry && entry.offer) {
    entry.offer.status = 'DONE';
    saveTvOffers(offers);
  }
}

// ============================================================
// RADIO — same hygiene: one entry per station, replaced on re-book,
// booking targets any UNLOCKED station, engine-only notifications.
// ============================================================
const RADIO_OFFERS_KEY = 'HR_RADIO_OFFERS';

export interface RadioOfferEntry { stationId: string; offer: any; }

export function loadRadioOffers(): RadioOfferEntry[] {
  try { return JSON.parse(localStorage.getItem(RADIO_OFFERS_KEY) || '[]'); } catch { return []; }
}
export function saveRadioOffers(offers: RadioOfferEntry[]) {
  try { localStorage.setItem(RADIO_OFFERS_KEY, JSON.stringify(offers)); } catch {}
}

function pickEligibleRadioStation(player: any, excludeIds: string[]): any | null {
  const fame = player?.fameXp || 0;
  const movies = player?.moviesCompleted || 0;
  const eligible = INITIAL_RADIO_STATIONS.filter(
    (st) => fame >= st.minFame && movies >= st.minMovies && !excludeIds.includes(st.id)
  );
  if (eligible.length === 0) return null;
  return eligible[Math.floor(Math.random() * eligible.length)];
}

export function scheduleRadioInterview(player: any): EngineMsg[] {
  const msgs: EngineMsg[] = [];
  if (!player?.representation?.agent?.signed) return msgs;
  if (!interviewInviteEarned(player, (player?.moviesCompleted || 0) > 0)) return msgs;
  const offers = loadRadioOffers();
  const active = offers.filter((o) => o.offer && o.offer.status !== 'DONE').map((o) => o.stationId);
  const station = pickEligibleRadioStation(player, active);
  if (!station) return msgs;

  const agent = player?.representation?.agent;
  upsertRadioOffer(offers, station.id, {
    id: `rad_int_${Date.now()}`,
    stationId: station.id,
    topic: 'Your career, latest film & what\'s next',
    status: 'PENDING',
    scheduledInWeeks: 3,
    source: 'AGENT',
    bookedWeek: player?.dateWeek || 1,
    bookedYear: player?.dateYear || 2026,
  });
  saveRadioOffers(offers);
  msgs.push({
    subject: `📻 BOOKED: ${station.name} with ${station.host}`,
    body: `Your agent ${agent?.name || ''} (${agent?.agencyName || ''}) booked you on ${station.name} — on air in 3 weeks. ${station.listeners}.\n\nUp to 5 questions; your answers shape fans, reputation and your appearance fee.`,
    date: `Week ${player?.dateWeek}, ${player?.dateYear}`,
    read: false,
  });
  return msgs;
}

function upsertRadioOffer(offers: RadioOfferEntry[], stationId: string, offer: any) {
  const idx = offers.findIndex((o) => o.stationId === stationId);
  if (idx >= 0) offers[idx] = { stationId, offer };
  else offers.push({ stationId, offer });
}

export function processRadioOffersWeekly(player: any, newWeek: number, newYear: number): EngineMsg[] {
  const offers = loadRadioOffers();
  const msgs: EngineMsg[] = [];
  let changed = false;

  if (!player?.representation?.agent?.signed) {
    const stale = offers.some((o) => o.offer && o.offer.status !== 'DONE');
    if (stale) {
      offers.forEach((o) => { if (o.offer && o.offer.status !== 'DONE') o.offer.status = 'DONE'; });
      saveRadioOffers(offers);
    }
    return msgs;
  }

  offers.forEach((entry) => {
    const o = entry.offer;
    if (!o || o.status !== 'PENDING') return;
    o.scheduledInWeeks = (o.scheduledInWeeks || 1) - 1;
    changed = true;
    if (o.scheduledInWeeks <= 0) {
      o.status = 'READY';
      const st = INITIAL_RADIO_STATIONS.find((s) => s.id === entry.stationId);
      msgs.push({
        subject: `🔴 ON AIR NOW: ${st?.name || 'Radio interview'} is live`,
        body: `${st?.name || 'Your station'} is waiting — open World → Radio & TV (Interviews) and hit GO LIVE.`,
        date: `Week ${newWeek}, ${newYear}`,
        read: false,
      });
    } else if (o.scheduledInWeeks === 1) {
      msgs.push({
        subject: '⏰ RADIO INTERVIEW TOMORROW',
        body: `Your radio interview airs next week. Be ready!`,
        date: `Week ${newWeek}, ${newYear}`,
        read: false,
      });
    }
  });

  // Producer invitations with real news — may land on locked stations (held warm)
  const hasNews = interviewInviteEarned(player, (player?.moviesCompleted || 0) > 0) && (player?.dateWeek || 0) % 5 === 0;
  if (hasNews) {
    const activeCount = offers.filter((o) => o.offer.status === 'PENDING' || o.offer.status === 'READY').length;
    if (activeCount < 2 && offers.length < 6) {
      const taken = offers.map((o) => o.stationId);
      const pool = INITIAL_RADIO_STATIONS.filter((st) => !taken.includes(st.id));
      if (pool.length > 0) {
        const st = pool[Math.floor(Math.random() * pool.length)];
        const fame = player?.fameXp || 0;
        const movies = player?.moviesCompleted || 0;
        const locked = fame < st.minFame || movies < st.minMovies;
        upsertRadioOffer(offers, st.id, {
          id: `rad_int_${Date.now()}`,
          stationId: st.id,
          topic: 'Your latest news',
          status: 'PENDING',
          scheduledInWeeks: 2,
          source: 'PRODUCER',
          locked,
          bookedWeek: newWeek,
          bookedYear: newYear,
        });
        changed = true;
        msgs.push({
          subject: locked
            ? `📻 INVITATION HELD: ${st.name} (unlocks at ${st.minFame.toLocaleString()} fame)`
            : `📻 PRODUCER INVITE: ${st.name} wants you in the booth`,
          body: locked
            ? `${st.name}'s producer invited you — the offer is HELD WARM until you reach ${st.minFame.toLocaleString()} fame XP and ${st.minMovies} completed movies. Track it on the station card.`
            : `${st.name} (${st.host}) wants you in the booth — recording in 2 weeks. ${st.listeners}.`,
          date: `Week ${newWeek}, ${newYear}`,
          read: false,
        });
      }
    }
  }

  if (changed) saveRadioOffers(offers);
  return msgs;
}

export function mergeRadioOffersIntoStations(stations: any[]): any[] {
  const offers = loadRadioOffers();
  return stations.map((st) => {
    const entry = offers.find((o) => o.stationId === st.id);
    return entry ? { ...st, activeInterviewOffer: entry.offer } : { ...st, activeInterviewOffer: undefined };
  });
}

export function completeRadioOffer(stationId: string) {
  const offers = loadRadioOffers();
  const entry = offers.find((o) => o.stationId === stationId);
  if (entry && entry.offer) { entry.offer.status = 'DONE'; saveRadioOffers(offers); }
}

// ============================================================
// ROADMAP 5 — ANCHORS WITH PERSONALITIES, MEMORY, TRAPS, VIRAL CLIPS
// Every question is earned by a real save fact (film gross, rival, partner,
// scandal, award, booking). No cause = topic is never asked. Anchors differ:
// late-night hunts clips, news presses, podcast goes deep, morning stays
// warm, red-carpet fishes for rumors, radio DJs take callers. Anchors
// remember your last answer style and throw it back at you next time.
// ============================================================

export interface AnchorProfile {
  kind: AnchorKind;
  label: string;
  styleLine: string;
  toughness: number; // 0-100 how hard they press
  warmth: number;
  humor: number;
  trapChance: number; // 0-1 ambush probability when a trap topic exists
  viralMult: number;
  feeMult: number;
}

export const ANCHOR_PROFILES: Record<AnchorKind, AnchorProfile> = {
  'late-night': { kind: 'late-night', label: 'Late-Night Host', styleLine: 'Jokes first, trap second — every answer is a potential clip.', toughness: 55, warmth: 60, humor: 95, trapChance: 0.55, viralMult: 1.6, feeMult: 1.1 },
  news: { kind: 'news', label: 'News Anchor', styleLine: 'No small talk. Dates, numbers, and the quote you wish you could take back.', toughness: 92, warmth: 25, humor: 15, trapChance: 0.8, viralMult: 1.2, feeMult: 1.0 },
  podcast: { kind: 'podcast', label: 'Podcast Host', styleLine: 'Two hours, no edits. Confessions happen here.', toughness: 65, warmth: 80, humor: 50, trapChance: 0.45, viralMult: 1.35, feeMult: 0.8 },
  morning: { kind: 'morning', label: 'Morning Show Host', styleLine: 'Family-friendly and warm — until the relationship question.', toughness: 35, warmth: 95, humor: 65, trapChance: 0.3, viralMult: 0.9, feeMult: 0.95 },
  'red-carpet': { kind: 'red-carpet', label: 'Red-Carpet Reporter', styleLine: 'Ninety seconds, three rumor questions, one viral soundbite.', toughness: 60, warmth: 55, humor: 70, trapChance: 0.7, viralMult: 1.5, feeMult: 0.7 },
  radio: { kind: 'radio', label: 'Radio DJ', styleLine: 'Callers, freestyle energy, and questions nobody vetted.', toughness: 50, warmth: 70, humor: 85, trapChance: 0.5, viralMult: 1.25, feeMult: 0.9 },
};

export function anchorKindForStation(station: any, medium: 'TV' | 'RADIO' = 'TV'): AnchorKind {
  if (station?.anchorKind) return station.anchorKind;
  const t = station?.stationType || '';
  if (t === 'Late Night') return 'late-night';
  if (t === 'News' || t === 'International') return 'news';
  if (t === 'Podcast' || t === 'Talk') return 'podcast';
  if (t === 'Morning') return 'morning';
  if (t === 'Entertainment' || t === 'Red Carpet') return 'red-carpet';
  return medium === 'RADIO' ? 'radio' : 'late-night';
}

export function getAnchor(station: any, medium: 'TV' | 'RADIO' = 'TV'): AnchorProfile & { name: string } {
  const kind = anchorKindForStation(station, medium);
  return { ...ANCHOR_PROFILES[kind], name: station?.host || 'The Host' };
}

// ---- Anchor memory: persisted per host, survives sessions ----
export interface AnchorMemory {
  host: string;
  visits: number;
  lastTone?: string;
  lastTopic?: string;
  lastQuote?: string;
  rapport: number; // -100..100
  walkedOut?: boolean;
}
const MEMORY_KEY = 'HR_ANCHOR_MEMORY';
export function loadAnchorMemory(): Record<string, AnchorMemory> {
  try { return JSON.parse(localStorage.getItem(MEMORY_KEY) || '{}'); } catch { return {}; }
}
export function recordAnchorMemory(host: string, tone: string, topic: string, quote: string, rapportDelta: number, walkedOut = false): AnchorMemory {
  const all = loadAnchorMemory();
  const prev = all[host] || { host, visits: 0, rapport: 0 };
  const next: AnchorMemory = {
    host, visits: prev.visits + 1, lastTone: tone, lastTopic: topic,
    lastQuote: quote.slice(0, 120),
    rapport: Math.max(-100, Math.min(100, prev.rapport + rapportDelta)),
    walkedOut: walkedOut || prev.walkedOut,
  };
  all[host] = next;
  try { localStorage.setItem(MEMORY_KEY, JSON.stringify(all)); } catch {}
  return next;
}

// Deterministic seeded rng so a given week/station is stable, not re-rollable
function seeded(seedStr: string) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return ((h >>> 0) % 10000) / 10000; };
}

type A = TvAnswerChoice;
const ans = (text: string, style: string, tone: A['tone'], rep: number, fans: number, risk: number, reaction: string, extra: Partial<A> = {}): A =>
  ({ text, style, tone, repChange: rep, fansMult: fans, scandalRisk: risk, crowdReaction: reaction, viralScore: Math.round(fans * 28 + risk * 120), ...extra });

/**
 * Build an interview for a specific anchor. Topics exist ONLY when the save
 * earned them. `excludeIds` (persisted asked history) prevents repeats until
 * the pool is genuinely exhausted. Follow-ups are embedded on answers and
 * sprung by the modal; traps carry deflect/walkout choices.
 */
export function buildInterviewQuestions(
  ctx: TvInterviewContext, station: any, medium: 'TV' | 'RADIO', excludeIds: string[] = [],
): TvQuestion[] {
  const anchor = getAnchor(station, medium);
  const p: any = ctx.player;
  const rng = seeded(`${station?.id || station?.name}-${p?.dateYear}-${p?.dateWeek}-${excludeIds.length}`);
  const memory = loadAnchorMemory()[anchor.name];
  const qs: TvQuestion[] = [];
  const movie = ctx.latestMovie;
  const title = movie?.movieTitle || '';
  const gross = ctx.totalGross || 0;
  const opener: Record<AnchorKind, string> = {
    'late-night': 'Okay, real talk —', news: 'Let me be direct.', podcast: 'I want to go back to something.',
    morning: 'We have to ask, with love —', 'red-carpet': 'Quick one before you head inside —', radio: 'Caller wants to know —',
  };
  const open = opener[anchor.kind];

  // Memory throwback: anchor remembers your last visit
  if (memory && memory.visits > 0 && memory.lastQuote) {
    qs.push({
      id: `mem_${anchor.kind}_${memory.visits}`, context: 'career', anchorKind: anchor.kind, topicKey: 'memory', isFollowUp: true,
      cause: `Last visit you told ${anchor.name}: "${memory.lastQuote}"`,
      question: memory.walkedOut
        ? `${open} last time you walked out on me. Are we good today, or should security stand closer?`
        : `${open} last time you sat here you said: "${memory.lastQuote}" Do you still stand by that?`,
      answers: [
        ans('Every word. I do not say things I have to walk back.', 'POLISHED', 'honest', 3, 1.3, 0, `${anchor.name} nods — consistency noted.`, { industryChange: 2, pressChange: 2, memoryTag: 'stood-by-quote' }),
        ans('I have grown since then. Ask me again in a year, I will probably change again.', 'HUMBLE', 'confess', 2, 1.4, 0.03, 'Honest. The audience respects it.', { pressChange: 1, memoryTag: 'evolved' }),
        ans('You keep receipts? Remind me never to text you.', 'WITTY', 'joke', 1, 1.7, 0.05, 'Big laugh — clip incoming.', { viralScore: 78, memoryTag: 'joked-receipts' }),
      ],
    });
  }

  if (title && gross > 0) {
    const flop = movie?.budget && gross < movie.budget;
    qs.push({
      id: `film_${anchor.kind}_${title}`, context: 'boxoffice', anchorKind: anchor.kind, topicKey: 'film-gross',
      cause: `"${title}" grossed ${fmtM(gross)}`,
      question: flop
        ? `${open} "${title}" cost real money and the gross came in at ${fmtM(gross)}. Who takes the blame — you, the studio, or the audience that stayed home?`
        : `${open} "${title}" is at ${fmtM(gross)}. Be honest — did you see numbers like that coming?`,
      answers: flop ? [
        ans('Me first. I signed on, I promoted it, I own my share.', 'HUMBLE', 'honest', 4, 1.2, 0, 'Accountability plays well everywhere.', { industryChange: 3, pressChange: 2, memoryTag: 'owned-flop', followUp: 'And would you work with that studio again?' }),
        ans('The marketing sold a different movie than we made. That is not on the audience.', 'BOLD', 'clapback', -2, 1.8, 0.15, 'Studio execs just felt that.', { industryChange: -3, pressChange: 2, viralScore: 82, memoryTag: 'blamed-marketing', followUp: 'Name the executive who approved that campaign.' }),
        ans('Box office is one weekend. The film will find its people.', 'DEFLECT', 'deflect', 1, 1.2, 0, 'Smooth, if not entirely convincing.', { memoryTag: 'deflected-flop' }),
      ] : [
        ans('Nobody sees that coming. I just hoped people would show up.', 'HUMBLE', 'honest', 3, 1.3, 0, 'Grounded. Fans love it.', { pressChange: 2, memoryTag: 'humble-hit' }),
        ans('I saw it coming the day I read the script. Told my agent to clear my schedule for sequels.', 'BOLD', 'clapback', -1, 1.8, 0.08, 'Confidence or arrogance? The clip decides.', { viralScore: 80, memoryTag: 'called-hit', followUp: 'So the sequel is already a yes from you?' }),
        ans('Ask me after the residuals clear.', 'WITTY', 'joke', 1, 1.6, 0, 'The desk loses it.', { viralScore: 72, memoryTag: 'residuals-joke' }),
      ],
    });
    if (movie?.criticRating != null) {
      qs.push({
        id: `critic_${anchor.kind}_${title}`, context: 'movie', anchorKind: anchor.kind, topicKey: 'critics',
        cause: `Critics scored "${title}" ${movie.criticRating}%`,
        question: `${open} critics landed at ${movie.criticRating}% on "${title}", audiences at ${movie.audienceRating ?? '—'}%. Whose number do you actually care about?`,
        answers: [
          ans('Audiences. They buy the tickets and live with the film.', 'POLISHED', 'honest', 2, 1.4, 0, 'Populist and safe.', { pressChange: -1, memoryTag: 'audience-first' }),
          ans('Critics, when they are right. Audiences, when they are not.', 'WITTY', 'joke', 1, 1.6, 0.04, 'Diplomatic chaos. Great clip.', { viralScore: 76, memoryTag: 'both-numbers' }),
          ans('Neither. I care whether the next script is better than the last one.', 'HUMBLE', 'confess', 3, 1.2, 0, 'Craft answer. Industry nods.', { industryChange: 3, memoryTag: 'craft-first' }),
        ],
      });
    }
  }

  if (ctx.rivalName) {
    qs.push({
      id: `rival_${anchor.kind}_${ctx.rivalName}`, context: 'career', anchorKind: anchor.kind, topicKey: 'rival', isTrap: true,
      cause: `Your rivalry with ${ctx.rivalName} is public (${ctx.rivalHeat || 'heating up'})`,
      question: `${open} ${ctx.rivalName} said in an interview last week that your last role was, quote, "safe." Your response — and do not give me the PR version.`,
      answers: [
        ans(`${ctx.rivalName} is talented. If my work keeps them up at night, that is their problem to solve.`, 'POLISHED', 'honest', 3, 1.4, 0.02, 'Classy. Press loves it.', { pressChange: 3, industryChange: 2, memoryTag: 'classy-rival', followUp: 'Would you ever share a screen with them?' }),
        ans('Safe? I will send them my stunt reel and a helmet.', 'BOLD', 'clapback', -1, 2.0, 0.18, 'THE CLIP. Fan wars ignite instantly.', { viralScore: 95, pressChange: 1, memoryTag: 'clapped-rival', followUp: 'Is that a challenge? Say it to the camera.' }),
        ans('I do not do other people\'s press tours. Next question.', 'DEFLECT', 'deflect', 1, 1.2, 0, `${anchor.name} smiles — you dodged, barely.`, { memoryTag: 'dodged-rival' }),
        ans('We are done here. (stand up)', 'BOLD', 'walkout', -4, 1.6, 0.3, 'You walk. Cameras follow. Chaos.', { viralScore: 100, pressChange: -4, industryChange: -3, memoryTag: 'walked-out' }),
      ],
    });
  }

  if (ctx.partnerName) {
    qs.push({
      id: `partner_${anchor.kind}_${ctx.partnerName}`, context: 'personal', anchorKind: anchor.kind, topicKey: 'partner',
      isTrap: anchor.kind === 'red-carpet' || anchor.kind === 'radio',
      cause: `You and ${ctx.partnerName} are ${ctx.partnerStage || 'together'}`,
      question: anchor.kind === 'morning'
        ? `${open} how is ${ctx.partnerName}? The fans are invested in you two.`
        : `${open} you and ${ctx.partnerName} — wedding bells, trouble, or none of our business? Pick one, because "no comment" is also an answer.`,
      answers: [
        ans(`${ctx.partnerName} is my favorite person. The rest we keep for us.`, 'HUMBLE', 'honest', 3, 1.4, 0, 'Sweet and boundaried.', { partnerChange: 3, pressChange: 1, memoryTag: 'protected-partner' }),
        ans('None of your business — but tell the fans we said thank you.', 'WITTY', 'deflect', 2, 1.5, 0.03, 'Fans melt anyway.', { partnerChange: 2, viralScore: 70, memoryTag: 'private-love' }),
        ans('Ask me after the next premiere. Big night, big questions.', 'PLAYFUL', 'joke', 0, 1.8, 0.1, 'Speculation explodes.', { partnerChange: -2, viralScore: 85, memoryTag: 'teased-wedding', followUp: 'Is that a hint? That sounded like a hint.' }),
      ],
    });
  }

  if (ctx.hasScandal) {
    qs.push({
      id: `scandal_${anchor.kind}_${ctx.scandalTitle || 'active'}`, context: 'scandal', anchorKind: anchor.kind, topicKey: 'scandal', isTrap: true,
      cause: ctx.scandalTitle ? `Active scandal: ${ctx.scandalTitle}` : 'An active scandal is unresolved',
      question: `${open} ${ctx.scandalTitle ? `"${ctx.scandalTitle}"` : 'the story following you right now'} — I am going to ask once, plainly: what happened, and what do you say to the people hurt by it?`,
      answers: [
        ans('I got it wrong, people were hurt, and I am sorry. I am doing the work to be better than that headline.', 'HUMBLE', 'confess', 5, 1.3, 0, 'The room exhales. Real accountability.', { pressChange: 4, industryChange: 2, memoryTag: 'apologized', followUp: 'What does "the work" actually look like?' }),
        ans('Half that story is invented and the other half is out of context. My lawyers are handling the rest.', 'DEFLECT', 'deflect', -1, 1.4, 0.12, `${anchor.name} does not look satisfied.`, { pressChange: -2, memoryTag: 'denied-scandal', followUp: 'Which half is invented? Specifically.' }),
        ans('I am not litigating my life on television. (stand up)', 'BOLD', 'walkout', -5, 1.7, 0.35, 'Walkout. The clip runs all week.', { viralScore: 100, pressChange: -5, memoryTag: 'walked-out' }),
      ],
    });
  }

  if (ctx.awardsWon > 0) {
    qs.push({
      id: `award_${anchor.kind}_${ctx.awardsWon}`, context: 'award', anchorKind: anchor.kind, topicKey: 'awards',
      cause: `${ctx.awardsWon} major award${ctx.awardsWon > 1 ? 's' : ''} won`,
      question: `${open} ${ctx.awardsWon} award${ctx.awardsWon > 1 ? 's' : ''} in. Does the hunger change, or does the target on your back just get bigger?`,
      answers: [
        ans('Both. Every room now expects the speech version of me.', 'HUMBLE', 'confess', 3, 1.3, 0, 'Honest and relatable.', { industryChange: 2, memoryTag: 'award-hunger' }),
        ans('The target got bigger. I brought a bigger bow.', 'BOLD', 'clapback', 0, 1.7, 0.06, 'Main-character energy.', { viralScore: 78, memoryTag: 'award-target' }),
        ans('Awards are other people\'s opinions with better lighting.', 'WITTY', 'joke', 1, 1.5, 0.05, 'The academy felt that one.', { pressChange: -1, memoryTag: 'awards-lighting' }),
      ],
    });
  }

  if (ctx.bookedTitle) {
    qs.push({
      id: `booked_${anchor.kind}_${ctx.bookedTitle}`, context: 'movie', anchorKind: anchor.kind, topicKey: 'next-film',
      cause: `Booked on "${ctx.bookedTitle}"${ctx.coStarName ? ` with ${ctx.coStarName}` : ''}`,
      question: `${open} "${ctx.bookedTitle}"${ctx.coStarName ? ` with ${ctx.coStarName}` : ''} — give me one thing about this role that scares you.`,
      answers: [
        ans('Everything about it. That is why I said yes.', 'HUMBLE', 'confess', 3, 1.3, 0, 'Artists in the audience nod.', { industryChange: 2, memoryTag: 'scared-role' }),
        ans(ctx.coStarName ? `Keeping up with ${ctx.coStarName}. They do not miss.` : 'The schedule. Sleep is a rumor on this one.', 'WITTY', 'joke', 2, 1.5, 0, 'Warm laugh, good press for the film.', { pressChange: 2, memoryTag: 'costar-praise' }),
        ans('Nothing scares me. Studios should be scared of my backend points.', 'BOLD', 'clapback', -1, 1.7, 0.08, 'Agents everywhere take notes.', { viralScore: 80, memoryTag: 'backend-flex' }),
      ],
    });
  }

  if ((ctx.socialFollowers || 0) >= 100000) {
    qs.push({
      id: `social_${anchor.kind}`, context: 'career', anchorKind: anchor.kind, topicKey: 'social',
      cause: `${(ctx.socialFollowers || 0).toLocaleString()} followers across platforms`,
      question: `${open} ${(ctx.socialFollowers || 0).toLocaleString()} people follow you online. Do you read the comments — the real ones, at 2 a.m.?`,
      answers: [
        ans('I read enough to stay human and stop before it stops being useful.', 'POLISHED', 'honest', 3, 1.3, 0, 'Healthy. Fans approve.', { pressChange: 2, memoryTag: 'reads-comments' }),
        ans('2 a.m. me reads everything. 2 a.m. me is not allowed to reply.', 'WITTY', 'joke', 2, 1.7, 0.04, 'Extremely relatable clip.', { viralScore: 84, memoryTag: '2am-comments' }),
        ans('My team filters it. I see the love, they absorb the war.', 'DEFLECT', 'deflect', 1, 1.2, 0, 'Honest about the machine.', { memoryTag: 'filtered-comments' }),
      ],
    });
  }

  if (ctx.dramaTitle) {
    qs.push({
      id: `drama_${anchor.kind}`, context: 'scandal', anchorKind: anchor.kind, topicKey: 'drama', isTrap: true,
      cause: `Ongoing storyline: ${ctx.dramaTitle}`,
      question: `${open} everyone is talking about ${ctx.dramaTitle}. I have the clip queued up. Want to tell your side before I play it?`,
      answers: [
        ans('Play it. Then I will tell you what the clip leaves out.', 'BOLD', 'honest', 2, 1.6, 0.08, 'Fearless. Ratings spike.', { viralScore: 88, pressChange: 2, memoryTag: 'played-clip' }),
        ans('My side is boring: people working, people tired, people human.', 'HUMBLE', 'confess', 3, 1.3, 0, 'Defuses it beautifully.', { pressChange: 3, memoryTag: 'defused-drama' }),
        ans('You play that clip, I leave. Your move.', 'BOLD', 'walkout', -3, 1.8, 0.25, 'Standoff. The audience gasps.', { viralScore: 96, pressChange: -3, memoryTag: 'clip-standoff' }),
      ],
    });
  }

  // LIVE AUDIENCE QUESTION — fan / hater / trap, earned only by a real
  // audience or a real storyline. Unknowns with no following never get one.
  const liveFollowers = ctx.socialFollowers || 0;
  if (liveFollowers >= 1000 || ctx.rivalName || ctx.hasScandal) {
    const liveKind = ctx.hasScandal || (ctx.rivalName && anchor.trapChance >= 0.5)
      ? 'trap' : liveFollowers >= 500000 ? 'fan-war' : 'fan';
    qs.push({
      id: `live_${anchor.kind}_${liveKind}`, context: 'career', anchorKind: anchor.kind, topicKey: 'live-audience',
      isTrap: liveKind === 'trap',
      cause: liveKind === 'fan-war'
        ? `${liveFollowers.toLocaleString()} followers — your fans and your rival's are both in the live chat`
        : liveKind === 'trap' ? 'A live caller/chat question the producers did not vet'
        : `${liveFollowers.toLocaleString()} followers watching live`,
      question: liveKind === 'trap'
        ? `${open} live ${medium === 'RADIO' ? 'caller' : 'chat'} question, unvetted: "Be honest — is the person we see in interviews the real you, or is this all an act?"`
        : liveKind === 'fan-war'
          ? `${open} the live chat is a war zone — your fans versus ${ctx.rivalName ? ctx.rivalName + "'s" : 'the haters'}. Say something to BOTH sides, right now.`
          : `${open} a fan in the live ${medium === 'RADIO' ? 'caller queue' : 'chat'} asks: "What do you want to say to the people who believed in you before anyone else did?"`,
      answers: liveKind === 'trap' ? [
        ans('What you see is me on my best behaviour. The real me is quieter, and my people know him/her.', 'CANDID', 'confess', 3, 1.5, 0.03, 'The chat respects the honesty.', { pressChange: 2, viralScore: 80, memoryTag: 'live-real-me', followUp: 'So which version showed up today?' }),
        ans('If this were an act, I would have picked an easier character.', 'WITTY', 'joke', 2, 1.8, 0.04, 'Live chat explodes. Clip!', { viralScore: 88, memoryTag: 'live-act-joke' }),
        ans('Next caller. I do not audition for strangers.', 'BLUNT', 'clapback', -2, 1.6, 0.15, 'Half the chat cheers, half turns.', { viralScore: 84, pressChange: -2, memoryTag: 'live-dismissed' }),
      ] : liveKind === 'fan-war' ? [
        ans('To my fans: we move with class. To the other side: watch the work, then talk.', 'POLISHED', 'honest', 3, 1.6, 0.02, 'Your side erupts. Their side screenshots it.', { pressChange: 2, viralScore: 86, memoryTag: 'live-fanwar-class' }),
        ans('Scoreboard. That is all I have for the other side. Scoreboard.', 'BOLD', 'clapback', -1, 2.0, 0.16, 'FAN WAR IGNITES LIVE.', { viralScore: 96, memoryTag: 'live-scoreboard', followUp: 'You just declared war on live television. Sure about that?' }),
        ans('Both sides, go touch grass and buy a ticket. Everybody wins.', 'PLAYFUL', 'joke', 2, 1.7, 0.03, 'The chat loses it laughing.', { viralScore: 82, memoryTag: 'live-touch-grass' }),
      ] : [
        ans('You saw it before the posters did. I carry that into every room.', 'SINCERE', 'confess', 4, 1.5, 0, 'The fan chat is in tears.', { pressChange: 2, viralScore: 78, memoryTag: 'live-day-ones' }),
        ans('Day ones get the first invite to everything. That is a promise, screenshot it.', 'PLAYFUL', 'joke', 2, 1.7, 0.02, 'Screenshots everywhere. Clip!', { viralScore: 84, memoryTag: 'live-first-invite' }),
        ans('Thank you is not enough, so I will just keep making things worth believing in.', 'HUMBLE', 'honest', 3, 1.4, 0, 'Warm applause, live and in studio.', { industryChange: 1, memoryTag: 'live-keep-making' }),
      ],
    });
  }

  // Anchor-flavored closer, always earned by showing up
  const closers: Record<AnchorKind, TvQuestion> = {
    'late-night': { id: 'close_late', context: 'fun', question: 'Last thing — teach the audience your most useless talent. Right now, no prep.', answers: [
      ans('I can name every craft-services menu I have ever eaten from. Alphabetically.', 'WITTY', 'joke', 2, 1.7, 0, 'The audience loses it.', { viralScore: 82, memoryTag: 'useless-talent' }),
      ans('I fall asleep anywhere in ninety seconds. Watch.', 'DEADPAN', 'joke', 2, 1.6, 0, 'He actually pretends to sleep. Clip!', { viralScore: 86, memoryTag: 'sleep-talent' }),
      ans('Making every interviewer feel like the star. You are welcome.', 'BOLD', 'clapback', 1, 1.5, 0.03, 'The host bows to you.', { viralScore: 74, memoryTag: 'host-star' }) ] },
    news: { id: 'close_news', context: 'career', question: 'Final question. In one sentence — what should this industry fix first?', answers: [
      ans('Pay the people below the line like the film depends on them. It does.', 'POLISHED', 'honest', 4, 1.3, 0, 'Crew members everywhere applaud.', { industryChange: 3, pressChange: 3, memoryTag: 'fix-pay' }),
      ans('Greenlight the weird scripts. Safe is the riskiest bet in town.', 'BOLD', 'clapback', 1, 1.6, 0.06, 'Indie filmmakers cheer.', { viralScore: 78, memoryTag: 'fix-weird' }),
      ans('Let actors finish a sentence in interviews.', 'WITTY', 'joke', 1, 1.5, 0.04, 'Even the anchor laughs.', { viralScore: 72, memoryTag: 'fix-sentences' }) ] },
    podcast: { id: 'close_pod', context: 'personal', question: 'We always end here: what is the thing fame took that nobody warned you about?', answers: [
      ans('Being unremarkable in public. I miss buying milk unnoticed.', 'SINCERE', 'confess', 4, 1.4, 0, 'Quiet, real, devastating.', { pressChange: 3, viralScore: 80, memoryTag: 'misses-milk' }),
      ans('My old phone number. And every group chat I was ever in.', 'CANDID', 'joke', 2, 1.6, 0.02, 'Painfully relatable.', { viralScore: 76, memoryTag: 'lost-number' }),
      ans('Nothing yet. Ask me when I am bitter and interesting.', 'DEADPAN', 'deflect', 1, 1.5, 0.04, 'The host howls.', { viralScore: 74, memoryTag: 'not-bitter' }) ] },
    morning: { id: 'close_morning', context: 'fun', question: 'Before we let you go — message for the kid watching this before school who wants your job?', answers: [
      ans('Make the thing with your friends. Bad camera, real heart. Start there.', 'HUMBLE', 'honest', 4, 1.4, 0, 'Parents everywhere tear up.', { pressChange: 3, memoryTag: 'kid-message' }),
      ans('Sleep, eat, and ignore anyone who says you are too much.', 'SINCERE', 'confess', 3, 1.4, 0, 'Warm and real.', { pressChange: 2, memoryTag: 'too-much' }),
      ans('Learn a trade too. Auditions do not pay rent on schedule.', 'CANDID', 'honest', 2, 1.5, 0.02, 'Practical king/queen energy.', { viralScore: 72, memoryTag: 'learn-trade' }) ] },
    'red-carpet': { id: 'close_carpet', context: 'fun', question: 'Sixty seconds: who are you wearing, and who are you avoiding tonight?', answers: [
      ans('Wearing confidence. Avoiding the buffet line in this outfit.', 'PLAYFUL', 'joke', 2, 1.6, 0, 'Fashion pages quote it.', { viralScore: 78, memoryTag: 'wearing-confidence' }),
      ans('Wearing my stylist\'s genius. Avoiding nobody — I came to be seen.', 'BOLD', 'clapback', 1, 1.7, 0.05, 'Main character on the carpet.', { viralScore: 82, memoryTag: 'avoiding-nobody' }),
      ans('That second answer would end careers. Nice try though.', 'DEFLECT', 'deflect', 2, 1.5, 0.02, 'The reporter grins — dodged.', { viralScore: 74, memoryTag: 'dodged-avoid' }) ] },
    radio: { id: 'close_radio', context: 'fun', question: 'Caller roulette — last call, they want your karaoke song and no lying.', answers: [
      ans('Something slow and dramatic. I commit fully or not at all.', 'SINCERE', 'confess', 3, 1.4, 0, 'Callers demand a live rendition.', { viralScore: 76, memoryTag: 'karaoke-slow' }),
      ans('Whatever gets the whole room shouting. I am a people pleaser with a mic.', 'PLAYFUL', 'joke', 2, 1.7, 0.03, 'The booth erupts.', { viralScore: 82, memoryTag: 'karaoke-room' }),
      ans('I do not karaoke. I perform. There is a difference and it is ego.', 'DEADPAN', 'clapback', 1, 1.6, 0.05, 'Savage. Phones explode.', { viralScore: 84, memoryTag: 'karaoke-ego' }) ] },
  };
  qs.push({ ...closers[anchor.kind], anchorKind: anchor.kind, topicKey: 'closer', cause: `${anchor.label} signature closer` });

  // Non-repetition: drop asked ids; only recycle when pool would be empty
  let pool = qs.filter((q) => !excludeIds.includes(q.id));
  if (pool.length < 3) pool = qs.filter((q) => q.topicKey !== 'closer').concat(qs.filter((q) => q.topicKey === 'closer'));
  // Trap placement: tough anchors spring the trap early; warm anchors late
  const traps = pool.filter((q) => q.isTrap);
  const rest = pool.filter((q) => !q.isTrap);
  const shuffledRest = [...rest].sort(() => rng() - 0.5);
  const ordered = anchor.toughness >= 60 && traps.length
    ? [shuffledRest[0], ...traps, ...shuffledRest.slice(1)].filter(Boolean)
    : [...shuffledRest, ...traps];
  const picked = ordered.slice(0, 5);
  // A drama/scandal/rival trap always makes the cut — that is the interview
  if (traps.length && !picked.some((q) => q.isTrap)) {
    const idx = picked.findIndex((q) => q.topicKey !== 'closer' && q.topicKey !== 'memory');
    if (idx >= 0) picked[idx] = traps[0];
  }
  // Closer last when present
  const closer = picked.find((q) => q.topicKey === 'closer');
  if (closer) { picked.splice(picked.indexOf(closer), 1); picked.push(closer); }
  return picked;
}

/** Invites are earned: real news (film/award/scandal/drama) or real fame. */
export function interviewInviteEarned(player: any, hasNews: boolean): boolean {
  const fame = player?.fameXp || 0;
  const movies = player?.moviesCompleted || 0;
  if (movies === 0 && fame < 300) return false; // unknown with no work: no invite
  return hasNews || fame >= 800;
}
