/**
 * HOLLYWOOD RISING - Game Context Provider
 * Phase 1 Grounded Architecture & Core Gameplay Loop State Management
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  SaveData,
  Player,
  CallboardProject,
  AuditionApplication,
  BookedProject,
  ReleasedMovie,
  InboxMessage,
  NpcProfile,
  GiftItem,
  GameSettings,
  Gender,
  Personality,
  RoleType,
  ThemeOption,
  InboxCategory,
  ActingCourse,
  ActiveCourse,
  AgentInfo,
  ManagerInfo,
  WeeklyRecapData,
  TrophyItem,
  AwardRecord,
  TimelineEvent,
  ReleaseConfig,
} from '../types/game';
import { formatCalendarDate, monthOfWeek, closingMonthOfWeek } from '../utils/calendar';
import {
  StorageService,
  DEFAULT_PLAYER,
  generateCallboardProjects,
  validateAndEnforceCallboardRoster,
  generateNpcProfiles,
  GIFT_ITEMS,
  coursesRequiredFor,
} from '../database/storageService';
import { generateWeeklyCourses, ACTING_COURSES_POOL } from '../database/actingSchoolDatabase';
import { soundService } from '../services/soundService';
import { EmpireService } from '../services/empireService';
import { personalPropertyWeek, type ScandalSeverity } from '../services/empireRealisticService';
import { getAgentById, getManagerById } from '../database/representationDatabase';
import { scheduleTvInterview, processTvOffersWeekly, scheduleRadioInterview, processRadioOffersWeekly } from '../services/tvInterviewEngine';
import { processInterviewEcosystemWeek, latestAftermath } from '../services/interviewEcosystem';
import { ensureSocietyState, processSocietyWeek } from '../services/societyEngine';
import { ensureBlackCard, blackCardWeek } from '../services/blackCardEngine';
import { processStudioWeek, loadStudioState, saveStudioState } from '../services/personalStudioEngine';
import { loadAcqState, saveAcqState, processAcquisitionsWeek } from '../services/acquisitionsEngine';
import { loadStreamingState, saveStreamingState, processStreamingRoyaltiesWeek, processBidsWeekly, processNpcLicensingWeek, drainNpcSigningBonuses } from '../services/streamingEngine';
import { RepresentationService } from '../services/representationService';
import { backendAudit, commissionSplit, normalizeAgentCommission, normalizeManagerCommission, agentPitchPlan, weeklyTeamReview, proratedBreachPenalty, seededRng as repSeededRng } from '../services/representationRealisticService';
import { processTeamWeek, capContractWeeks } from '../services/representationTeamEngine';
import { ExclusivityService } from '../services/exclusivityService';
import { LockCategory } from '../types/exclusivity';
import { LivingWorldService, processFilmingLocationsWeek } from '../services/livingWorldService';
import { SocialsService, processSocialHubWeek } from '../services/socialsService';
import { ToastMessage, ToastCategory } from '../components/common/ToastContainer';
import { MarketEngineService } from '../services/marketEngineService';
import { NetworkService, FINANCIAL_ADVISORS } from '../services/networkService';
import { processJobWeek } from '../services/jobsEngine';
import { buildWeeklyLedger } from '../services/weeklyLedger';
import { processFleetWeek } from '../services/fleetEngine';
import { processWealthWeek } from '../services/wealthProtectionEngine';
import { BoxOfficeEngineService, PLAYER_MAX_WEEKS } from '../services/boxOfficeEngineService';
import { RoyaltyEngineService } from '../services/royaltyService';
import { createRun, advanceRunWeek, runConsequences } from '../services/boxOfficeRunService';
import { evaluateSubmission, quoteSalary, shootConflict, flopQuoteDecay, defaultQuoteFor } from '../services/castingRealisticService';
import { AwardsService, playerAwardProfile } from '../services/awardsService';
import { AwardsSeasonState, ensureAwardsState, resolveAwardMoment } from '../services/awardsRealisticService';
import { AwardCeremonyResult } from '../types/game';
import { FameService, scaleFameXp, releaseFameXpPaid } from '../services/fameService';
import { HollywoodInsiderService } from '../services/hollywoodInsiderService';
import { notificationService } from '../services/notificationService';
import { processTaxWeek, charityDeltaThisWeek, studioExpenseDeltaThisWeek, ensureTaxBaselines, loadTaxState, getTaxRecord } from '../services/taxEngine';
import { loadBankrollState, saveBankrollState, processBankrollWeek, ensureBankrollInit } from '../services/bankrollEngine';
import { loadCourtState, saveCourtState, processCourtWeek, absWeekOf as courtAbsWeek } from '../services/courtEngine';
import { promoteQueue, sequelVerdict, fanDemand, castReturn, MAX_TV_SEASON } from '../services/productionHubEngine';
import { RelationshipEngine } from '../services/relationshipService';
import { generatePerson } from '../services/personGeneratorService';
import { ActiveJob, TransactionRecord } from '../types/network';
import { ScandalItem } from '../types/representation';
import { DramaState, DramaSnapshot, loadDramaState, saveDramaState, processDramaWeek, resolveDramaChoice } from '../services/npcDramaService';
import { DirectorState, DirectorSnapshot, emptyDirectorState, loadDirectorState, saveDirectorState, processDirectorWeek, resolveDirectorChoice } from '../services/invisibleDirector';
import { EventChainState, ChainSnapshot, ChainEffects, emptyChainState, loadChainState, saveChainState, processChainWeek, resolveChainChoice } from '../services/eventChains';
import { NpcLivesState, NpcLivesSnapshot, NpcLivesWeekResult, emptyNpcLivesState, loadNpcLivesState, saveNpcLivesState, processNpcLivesWeek, applyNpcLivesToLivingWorld } from '../services/npcLives';
import { IndustryState, IndustrySnapshot, emptyIndustryState, loadIndustryState, saveIndustryState, processIndustryWeek, castingIndustryDelta, boxOfficeIndustryMultiplier, genreDemandIndex } from '../services/industryCycles';
import { FallState, FallSnapshot, FallEffects, emptyFallState, loadFallState, saveFallState, processFallWeek, resolveFallChoice, fallAbsWeek } from '../services/fallComeback';
import { LegacyState, LegacySnapshot, emptyLegacyState, loadLegacyState, saveLegacyState, processLegacyWeek } from '../services/legacyRecords';
import { ChallengeState, ChallengeSnapshot, emptyChallengeState, loadChallengeState, saveChallengeState, processChallengeWeek, ensureChallenges, challengeAbsWeek } from '../services/weeklyChallenges';
import { loadEcosystemState } from '../services/interviewEcosystem';
import { LadderState, LadderSnapshot, emptyLadderState, loadLadderState, saveLadderState, processLadderWeek } from '../services/unlockLadder';
import { MemoryState, MemorySnapshot, emptyMemoryState, loadMemoryState, saveMemoryState, processMemoryWeek, memoryCastingDelta } from '../services/memoryDeeper';
import { LegacySaveState, RetainerCategory, RetainerOffer, PhotoRecord, normalizeLegacy, emptyLegacy, hireRetainer, cancellationPenalty, processRetainerWeek, buildMetrics, evaluateAchievements, pushSnapshot, RETAINER_OFFERS } from '../services/legacyEngine';


type MainTab = 'HOME' | 'TALENT' | 'WORLD' | 'NETWORK' | 'EMPIRE' | 'REPRESENTATION';

type ModalType =
  | 'none'
  | 'weekly_recap'
  | 'callboard'
  | 'auditions'
  | 'booking'
  | 'releases'
  | 'inbox'
  | 'membership'
  | 'relationships'
  | 'settings'
  | 'how_to_play'
  | 'about'
  | 'support'
  | 'contact'
  | 'disclaimer'
  | 'credits'
  | 'scrolling_credits'
  | 'roadmap'
  | 'changelog'
  | 'help_center'
  | 'bug_report'
  | 'privacy_policy'
  | 'terms_of_service'
  | 'licenses'
  | 'gift_store'
  | 'marriage_planner'
  | 'trophy_room'
  | 'career_timeline'
  | 'fyc_campaign'
  | 'save_manager'
  | 'career_stats'
  | 'completion_tracker'
  | 'photo_mode'
  | 'notification_history'
  | 'retainer_management'
  | 'award_ceremony'


interface GameContextType {
  // Navigation & Main Tabs
  currentScreen: 'splash' | 'disclaimer' | 'main_menu' | 'character_creation' | 'game_home';
  setCurrentScreen: (screen: 'splash' | 'disclaimer' | 'main_menu' | 'character_creation' | 'game_home') => void;
  activeMainTab: MainTab;
  setActiveMainTab: (tab: MainTab) => void;

  // Active Modal & Processing
  activeModal: ModalType;
  setActiveModal: (modal: ModalType) => void;
  isProcessingWeek: boolean;
  lastWeeklyRecap: WeeklyRecapData | null;

  // Selected NPC for Dating / Gift modal
  selectedNpcId: string | null;
  setSelectedNpcId: (id: string | null) => void;

  // Game Data
  saveData: SaveData;
  player: Player;
  callboard: CallboardProject[];
  auditions: AuditionApplication[];
  bookedProjects: BookedProject[];
  releasedMovies: ReleasedMovie[];
  inbox: InboxMessage[];
  relationships: NpcProfile[];
  settings: GameSettings;
  trophies: TrophyItem[];
  awardHistory: AwardRecord[];
  careerTimeline: TimelineEvent[];

  // Phase 6 Awards & Campaign
  selectedFycMovieId: string | null;
  setSelectedFycMovieId: (id: string | null) => void;
  awardCeremonyData: AwardCeremonyResult | null;
  taxStatementData: import('../components/modals/TaxStatementModal').TaxStatementData | null;
  setTaxStatementData: (data: import('../components/modals/TaxStatementModal').TaxStatementData | null) => void;
  setAwardCeremonyData: (data: AwardCeremonyResult | null) => void;
  launchFycCampaign: (
    movieId: string,
    level: 'Ads' | 'Screenings' | 'Dinners' | 'Blitz',
    cost: number
  ) => { success: boolean; message: string };
  /** Awards-season race state + real social following (fan-vote bodies). */
  awardsSeason: AwardsSeasonState;
  socialFollowers: number;
  dramaState: DramaState;
  directorState: DirectorState;
  chooseDirector: (choiceId: string) => { success: boolean; message: string };
  chainState: EventChainState;
  npcLivesState: NpcLivesState;
  industryState: IndustryState;
  fallState: FallState;
  legacyState: LegacyState;
  legacySnapshot: LegacySnapshot;
  challengeState: ChallengeState;
  challengeSnapshot: ChallengeSnapshot;
  ladderState: LadderState;
  ladderSnapshot: LadderSnapshot;
  memoryState: MemoryState;
  chooseFall: (choiceId: string) => { success: boolean; message: string };
  chooseChain: (chainId: string, choiceId: string) => { success: boolean; message: string };
  chooseDrama: (arcId: string, choiceId: string) => { success: boolean; message: string };
  launchAwardCampaign: (movieId: string, actionId: string) => { success: boolean; message: string };
  chooseAwardMoment: (choiceId: string) => { success: boolean; message: string };
  addTimelineEvent: (event: Omit<TimelineEvent, 'id'>) => void;
  legacy: LegacySaveState;
  hireLegacyRetainer: (offer: RetainerOffer) => { success: boolean; message: string };
  cancelLegacyRetainer: (category: RetainerCategory) => { success: boolean; message: string };
  renewLegacyRetainer: (category: RetainerCategory) => { success: boolean; message: string };
  saveLegacyPhoto: (photo: PhotoRecord) => { success: boolean; message: string };
  postLegacyPhoto: (photoId: string, platform: 'instagram' | 'twitter') => { success: boolean; message: string };

  // Phase 2 Acting School & Representation Actions
  updatePlayer: (updates: Partial<Player>) => void;
  enrollInCourse: (courseId: string) => { success: boolean; message: string };
  signAgentContract: (agent: AgentInfo) => { success: boolean; message: string };
  hireManager: (manager: ManagerInfo) => { success: boolean; message: string };
  terminateRepresentation: (kind: 'agent' | 'manager') => { success: boolean; message: string };

  // Core Actions
  createNewCharacter: (
    firstName: string,
    lastName: string,
    gender: Gender,
    age: number,
    country: string,
    personality: Personality,
    avatarUrl?: string
  ) => void;

  applyToCallboard: (projectId: string) => { success: boolean; message: string };
  advanceWeek: () => void;
  boostProduction: (bookingId: string) => { success: boolean; message: string };
  joinSAGMembership: () => { success: boolean; message: string };

  // Dating & Relationships
  setupDatingProfile: (gender: Gender, age: number, country: string, preference: 'Men' | 'Women' | 'Everyone') => void;
  interactNpc: (npcId: string, action: 'Interested' | 'Pass') => void;
  sendGiftToNpc: (npcId: string, gift: GiftItem) => { success: boolean; message: string };
  proposeMarriage: (venue: 'Church' | 'Beach' | 'Luxury Hotel' | 'Private Estate', ringValue: number, hasPrenup: boolean) => { success: boolean; message: string };
  haveChild: (schoolType: 'Public School' | 'Private School' | 'Boarding School' | 'University') => { success: boolean; message: string };

  // Inbox
  markMessageRead: (messageId: string) => void;
  markAllMessagesRead: (category?: string) => void;
  deleteMessage: (messageId: string) => void;
  archiveMessage: (messageId: string) => void;

  // Settings & Slots
  switchSaveSlot: (slot: number) => void;
  changeTheme: (theme: ThemeOption) => void;
  updateSettings: (newSettings: Partial<GameSettings>) => void;
  updateSave: (newSave: SaveData) => void;
  persistNow: () => void;
  resetGame: () => void;
  manualSave: () => void;

  // Centralized Fame XP System
  addFameXp: (amount: number, reason: string, opts?: { alreadyPaid?: boolean }) => void;

  // Movie Release Pipeline
  releaseMovie: (projectId: string, config: ReleaseConfig) => { success: boolean; message: string };

  // Notification Toast System
  toasts: ToastMessage[];
  addToast: (category: ToastCategory, title: string, message: string) => void;
  dismissToast: (id: string) => void;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeSlot, setActiveSlot] = useState<number>(1);
  const [saveData, setSaveData] = useState<SaveData>(() => StorageService.loadSaveData(1));
  const [currentScreen, setCurrentScreen] = useState<'splash' | 'disclaimer' | 'main_menu' | 'character_creation' | 'game_home'>('splash');
  const [activeMainTab, setActiveMainTab] = useState<MainTab>('HOME');
  const [activeModal, setActiveModal] = useState<ModalType>('none');
  const [isProcessingWeek, setIsProcessingWeek] = useState<boolean>(false);
  const [lastWeeklyRecap, setLastWeeklyRecap] = useState<WeeklyRecapData | null>(null);
  const [selectedNpcId, setSelectedNpcId] = useState<string | null>(null);
  const [selectedFycMovieId, setSelectedFycMovieId] = useState<string | null>(null);
  const [awardCeremonyData, setAwardCeremonyData] = useState<AwardCeremonyResult | null>(null);
  const [taxStatementData, setTaxStatementData] = useState<import('../components/modals/TaxStatementModal').TaxStatementData | null>(null);
  const [dramaState, setDramaState] = useState<DramaState>(() => loadDramaState());
  const [directorState, setDirectorState] = useState<DirectorState>(() => loadDirectorState());
  const [chainState, setChainState] = useState<EventChainState>(() => loadChainState());
  const [npcLivesState, setNpcLivesState] = useState<NpcLivesState>(() => loadNpcLivesState());
  const [industryState, setIndustryState] = useState<IndustryState>(() => loadIndustryState());
  const [fallState, setFallState] = useState<FallState>(() => loadFallState());
  const [legacyState, setLegacyState] = useState<LegacyState>(() => loadLegacyState());
  const [challengeState, setChallengeState] = useState<ChallengeState>(() => loadChallengeState());
  const [ladderState, setLadderState] = useState<LadderState>(() => loadLadderState());
  const [memoryState, setMemoryState] = useState<MemoryState>(() => loadMemoryState());

  // Notification Toast System State
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((category: ToastCategory, title: string, message: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setToasts((prev) => [...prev.slice(-4), { id, category, title, message, durationMs: 4000 }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Awards campaign: deadlines, diminishing returns, backlash, staff,
  // placement and fan pushes all validated by the awards engine.
  const getSocialFollowers = (): number => {
    try {
      const followers = SocialsService.getState()?.followers || {};
      return Object.values(followers).reduce<number>((sum, n) => sum + (Number(n) || 0), 0);
    } catch {
      return 0;
    }
  };

  const awardsSeasonValue = useMemo(
    () => ensureAwardsState(saveData.awardsSeason, {
      playerName: `${saveData.player.firstName} ${saveData.player.lastName}`,
      history: saveData.awardHistory || [],
      trophies: saveData.trophies || [],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [saveData.awardsSeason, saveData.player.firstName, saveData.player.lastName]
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const socialFollowersValue = useMemo(() => getSocialFollowers(), [saveData]);

  const buildDramaSnapshot = (player: Player, rels: NpcProfile[], booked: BookedProject[], released: ReleasedMovie[]): DramaSnapshot => {
    const partnerNpc = rels.find((r) => r.id === player.activeRelationshipId)
      || rels.find((r) => ['Exclusive', 'Engaged', 'Married'].includes(r.stage));
    let rivals: DramaSnapshot['rivals'] = [];
    try { rivals = (EmpireService.getState(player).rivalries || []).map((r: any) => ({ name: r.name, heatLevel: r.heatLevel, rivalryScore: r.rivalryScore, resolved: r.resolved })); } catch { /* no rivals yet */ }
    let scandals: DramaSnapshot['activeScandals'] = [];
    try { scandals = RepresentationService.getActiveScandals().map((sc: any) => ({ title: sc.title || sc.headline || 'Scandal', severity: sc.severity || 'MINOR' })); } catch { /* none */ }
    return {
      week: player.dateWeek, year: player.dateYear,
      playerName: `${player.firstName} ${player.lastName}`,
      fans: player.fans || 0, fameXp: player.fameXp || 0,
      publicReputation: player.publicReputation ?? 50, industryRespect: player.industryRespect ?? 50,
      moviesCompleted: player.moviesCompleted || 0, awardsWon: player.awardsWon || 0,
      rivals,
      partner: partnerNpc ? { name: partnerNpc.name, stage: partnerNpc.stage, affection: partnerNpc.relationshipLevel } : null,
      booked: booked.map((b: any) => ({ title: b.movieTitle, studio: b.studio, coStars: b.coStars || b.cast || [], status: b.status, hypeScore: b.hypeScore })),
      released: released.map((m) => ({ title: m.movieTitle, studio: m.studio, worldwideGross: m.worldwideGross || 0, budget: m.budget, inCinemas: !!m.inCinemas, awardsNominated: m.awardsNominated, awardsWon: m.awardsWon || 0 })),
      activeScandals: scandals,
      agentName: player.representation?.agent?.signed ? player.representation.agent.name : null,
      managerName: player.representation?.manager?.signed ? player.representation.manager.name : null,
      socialFollowers: getSocialFollowers(),
    };
  };

  const applyDramaEffects = (effects: ReturnType<typeof resolveDramaChoice>['effects'], baseSave: SaveData): SaveData => {
    const player = { ...baseSave.player };
    player.fans = Math.max(0, (player.fans || 0) + effects.fansDelta);
    player.fameXp = Math.max(0, (player.fameXp || 0) + effects.fameXpDelta);
    player.money = Math.max(0, (player.money || 0) + effects.moneyDelta);
    player.publicReputation = Math.max(0, Math.min(100, (player.publicReputation ?? 50) + effects.publicRepDelta));
    player.industryRespect = Math.max(0, Math.min(100, (player.industryRespect ?? 50) + effects.industryDelta));
    player.sequelLeverage = Math.max(0, (player.sequelLeverage || 0) + effects.awardsMomentumDelta);
    let relationships = baseSave.relationships;
    if (effects.partnerAffectionDelta !== 0) {
      const partnerNpc = relationships.find((r) => r.id === player.activeRelationshipId)
        || relationships.find((r) => ['Exclusive', 'Engaged', 'Married'].includes(r.stage));
      if (partnerNpc) relationships = relationships.map((r) => r.id === partnerNpc.id
        ? { ...r, relationshipLevel: Math.max(0, Math.min(100, r.relationshipLevel + effects.partnerAffectionDelta)) } : r);
    }
    let releasedMovies = baseSave.releasedMovies;
    if (effects.boxOfficeBuzzDelta !== 0) {
      releasedMovies = releasedMovies.map((m) => m.inCinemas
        ? { ...m, audienceRating: Math.max(0, Math.min(100, m.audienceRating + effects.boxOfficeBuzzDelta)) } : m);
    }
    if (effects.socialDriftPct !== 0) {
      try {
        const hub = SocialsService.getState();
        if (hub?.followers) {
          for (const k of Object.keys(hub.followers)) hub.followers[k as keyof typeof hub.followers] = Math.max(0, Math.round((hub.followers[k as keyof typeof hub.followers] || 0) * (1 + effects.socialDriftPct)));
          SocialsService.saveState(hub);
        }
      } catch { /* socials not created yet */ }
    }
    return { ...baseSave, player, relationships, releasedMovies };
  };

  const chooseDrama = (arcId: string, choiceId: string) => {
    const snap = buildDramaSnapshot(saveData.player, saveData.relationships, saveData.bookedProjects, saveData.releasedMovies);
    const res = resolveDramaChoice(dramaState, arcId, choiceId, snap);
    saveDramaState(res.state); setDramaState(res.state);
    updateSave(applyDramaEffects(res.effects, saveData));
    return { success: true, message: res.message };
  };

  // INVISIBLE DIRECTOR snapshot: drama facts + money/debt/family/auditions.
  const buildDirectorSnapshot = (player: Player, rels: NpcProfile[], booked: BookedProject[], released: ReleasedMovie[], auditionsPending: number): DirectorSnapshot => {
    const base = buildDramaSnapshot(player, rels, booked, released);
    let debt = 0;
    try {
      const bank = (NetworkService.getState() as any)?.bankAccount;
      debt = (bank?.activeLoans || []).reduce((sum: number, l: any) => sum + (l.balanceRemaining || 0), 0)
        + Object.values(bank?.cardBalances || {}).reduce<number>((a, b) => a + (Number(b) || 0), 0);
    } catch { /* no bank yet */ }
    return {
      week: base.week, year: base.year, playerName: base.playerName,
      fameXp: base.fameXp, fans: base.fans, money: player.money || 0, debt,
      publicReputation: base.publicReputation, industryRespect: base.industryRespect,
      moviesCompleted: base.moviesCompleted, awardsWon: base.awardsWon,
      auditionsPending, rivals: base.rivals, partner: base.partner,
      childrenCount: player.childrenCount || 0,
      booked: base.booked, released: base.released,
      activeScandals: base.activeScandals, socialFollowers: base.socialFollowers,
    };
  };

  const chooseDirector = (choiceId: string) => {
    const snap = buildDirectorSnapshot(saveData.player, saveData.relationships, saveData.bookedProjects, saveData.releasedMovies, saveData.auditions?.length || 0);
    const res = resolveDirectorChoice(directorState, choiceId, snap);
    saveDirectorState(res.state); setDirectorState(res.state);
    const player = { ...saveData.player };
    player.fans = Math.max(0, (player.fans || 0) + res.effects.fansDelta);
    player.fameXp = Math.max(0, (player.fameXp || 0) + res.effects.fameXpDelta);
    player.money = Math.max(0, (player.money || 0) + res.effects.moneyDelta);
    player.publicReputation = Math.max(0, Math.min(100, (player.publicReputation ?? 50) + res.effects.publicRepDelta));
    player.industryRespect = Math.max(0, Math.min(100, (player.industryRespect ?? 50) + res.effects.industryDelta));
    let relationships = saveData.relationships;
    if (res.effects.partnerAffectionDelta !== 0) {
      const partnerNpc = relationships.find((r) => r.id === player.activeRelationshipId)
        || relationships.find((r) => ['Exclusive', 'Engaged', 'Married'].includes(r.stage));
      if (partnerNpc) relationships = relationships.map((r) => r.id === partnerNpc.id
        ? { ...r, relationshipLevel: Math.max(0, Math.min(100, r.relationshipLevel + res.effects.partnerAffectionDelta)) } : r);
    }
    updateSave({ ...saveData, player, relationships });
    return { success: true, message: res.message };
  };

  // EVENT CHAINS (Roadmap 2.3) snapshot: drama facts + interview aftermath,
  // rival-race clash, active brands, drama kinds already owned elsewhere.
  const buildChainSnapshot = (player: Player, rels: NpcProfile[], booked: BookedProject[], released: ReleasedMovie[]): ChainSnapshot => {
    const base = buildDramaSnapshot(player, rels, booked, released);
    let interview: ChainSnapshot['interview'] = null;
    try {
      const rec = latestAftermath();
      if (rec) interview = { id: rec.id, outlet: rec.outlet, anchorName: rec.anchorName, viralMeter: rec.viralMeter, sentiment: rec.sentiment, week: rec.week, year: rec.year, brandName: rec.brandOffer?.brand };
    } catch { /* no interview yet */ }
    let raceClash: ChainSnapshot['raceClash'] = null;
    try {
      const rivals = (EmpireService.getState(player).rivalries || []).filter((r: any) => !r.resolved && r.race?.clash && !r.race.clash.resolved);
      const hot = [...rivals].sort((a: any, b: any) => (b.rivalryScore || 0) - (a.rivalryScore || 0))[0];
      if (hot) raceClash = { rivalName: hot.name, title: hot.race.clash.title, sameWeekend: !!hot.race.clash.sameWeekend, pointsYou: hot.race.pointsYou || 0, pointsThem: hot.race.pointsThem || 0 };
    } catch { /* no race yet */ }
    let activeBrands: ChainSnapshot['activeBrands'] = [];
    try {
      activeBrands = (RepresentationService.getState().brandOffers || [])
        .filter((b: any) => b.status === 'ACTIVE')
        .map((b: any) => ({ name: b.brandName, category: b.brandCategory, weeklyPayment: b.weeklyPayment }));
    } catch { /* no deals yet */ }
    const dramaKinds = loadDramaState().arcs.filter((a) => !a.resolved).map((a) => a.kind);
    const directorMemory = loadDirectorState().memory.slice(-1)[0]?.text;
    return {
      week: base.week, year: base.year, playerName: base.playerName,
      fans: base.fans, fameXp: base.fameXp, money: player.money || 0,
      publicReputation: base.publicReputation, industryRespect: base.industryRespect,
      socialFollowers: base.socialFollowers, partner: base.partner, rivals: base.rivals,
      raceClash, booked: base.booked, released: base.released,
      activeScandals: base.activeScandals, interview, activeBrands, dramaKinds, directorMemory,
    };
  };

  const applyChainEffectsToSave = (effects: ChainEffects, baseSave: SaveData): SaveData => {
    const player = { ...baseSave.player };
    player.fans = Math.max(0, (player.fans || 0) + effects.fansDelta);
    player.fameXp = Math.max(0, (player.fameXp || 0) + effects.fameXpDelta);
    player.money = Math.max(0, (player.money || 0) + effects.moneyDelta);
    player.publicReputation = Math.max(0, Math.min(100, (player.publicReputation ?? 50) + effects.publicRepDelta));
    player.industryRespect = Math.max(0, Math.min(100, (player.industryRespect ?? 50) + effects.industryDelta));
    let relationships = baseSave.relationships;
    if (effects.partnerAffectionDelta !== 0) {
      const partnerNpc = relationships.find((r) => r.id === player.activeRelationshipId)
        || relationships.find((r) => ['Exclusive', 'Engaged', 'Married'].includes(r.stage));
      if (partnerNpc) relationships = relationships.map((r) => r.id === partnerNpc.id
        ? { ...r, relationshipLevel: Math.max(0, Math.min(100, r.relationshipLevel + effects.partnerAffectionDelta)) } : r);
    }
    let releasedMovies = baseSave.releasedMovies;
    if (effects.boxOfficeBuzzDelta !== 0) {
      releasedMovies = releasedMovies.map((m) => m.inCinemas
        ? { ...m, audienceRating: Math.max(0, Math.min(100, m.audienceRating + effects.boxOfficeBuzzDelta)) } : m);
    }
    if (effects.socialDriftPct !== 0) {
      try {
        const hub = SocialsService.getState();
        if (hub?.followers) {
          for (const k of Object.keys(hub.followers)) hub.followers[k as keyof typeof hub.followers] = Math.max(0, Math.round((hub.followers[k as keyof typeof hub.followers] || 0) * (1 + effects.socialDriftPct)));
          SocialsService.saveState(hub);
        }
      } catch { /* socials not created yet */ }
    }
    return { ...baseSave, player, relationships, releasedMovies };
  };

  const chooseChain = (chainId: string, choiceId: string) => {
    const snap = buildChainSnapshot(saveData.player, saveData.relationships, saveData.bookedProjects, saveData.releasedMovies);
    const res = resolveChainChoice(chainState, chainId, choiceId, snap);
    saveChainState(res.state); setChainState(res.state);
    updateSave(applyChainEffectsToSave(res.effects, saveData));
    return { success: true, message: res.message };
  };

  // NPC LIVES (Roadmap 2.4) snapshot: the real living-world roster, rivals,
  // relationship pool and player connections. Drama/chain subjects benched.
  const buildNpcLivesSnapshot = (player: Player, rels: NpcProfile[], booked: BookedProject[]): NpcLivesSnapshot => {
    const world = LivingWorldService.getState();
    let rivals: NpcLivesSnapshot['rivals'] = [];
    try { rivals = (EmpireService.getState(player).rivalries || []).map((r: any) => ({ name: r.name, rivalryScore: r.rivalryScore, heatLevel: r.heatLevel, resolved: r.resolved })); } catch { /* no rivals yet */ }
    const partnerNpc = rels.find((r) => r.id === player.activeRelationshipId)
      || rels.find((r) => ['Exclusive', 'Engaged', 'Married'].includes(r.stage));
    const drama = loadDramaState();
    const benchedNames = [
      ...drama.arcs.filter((a) => !a.resolved).map((a) => a.npcName),
      ...loadChainState().chains.filter((c) => !c.resolved).map((c) => c.subject),
    ];
    return {
      week: player.dateWeek, year: player.dateYear,
      playerName: `${player.firstName} ${player.lastName}`,
      playerFans: player.fans || 0, playerFameXp: player.fameXp || 0,
      moviesCompleted: player.moviesCompleted || 0,
      actors: (world.actors || []).map((a) => ({
        id: a.id, name: a.name, handle: a.handle, fame: a.fame, talent: a.talent,
        popularity: a.popularity, age: a.age, studio: a.studio, agency: a.agency,
        currentProjects: a.currentProjects || [], relationshipStatus: a.relationshipStatus,
        partnerName: a.partnerName, awardsCount: a.awardsCount, isRetired: a.isRetired,
      })),
      directors: (world.directors || []).map((d) => ({
        id: d.id, name: d.name, handle: d.handle, reputation: d.reputation, age: d.age,
        studio: d.studio, specialty: d.specialty, awardsCount: d.awardsCount, status: d.status, isRetired: d.isRetired,
        currentProject: d.currentProject, hitsCount: d.hitsCount, flopsCount: d.flopsCount,
      })),
      studios: (world.studios || []).map((st) => ({
        id: st.id, name: st.name, handle: st.handle, marketSharePct: st.marketSharePct,
        activeProjectsCount: st.activeProjectsCount, status: st.status, isPlayerOwned: st.isPlayerOwned,
      })),
      rivals,
      relationships: rels.map((r) => ({ id: r.id, name: r.name, stage: r.stage, relationshipLevel: r.relationshipLevel, occupation: r.occupation, age: r.age })),
      partnerName: partnerNpc?.name || null,
      agentName: player.representation?.agent?.signed ? player.representation.agent.name : null,
      managerName: player.representation?.manager?.signed ? player.representation.manager.name : null,
      booked: booked.map((b: any) => ({ title: b.movieTitle, studio: b.studio, coStars: b.coStars || b.cast || [] })),
      benchedNames,
      dramaKinds: drama.arcs.filter((a) => !a.resolved).map((a) => a.kind),
    };
  };

  // Town-life consequences that land outside the save: living-world roster /
  // studio slate, and NPC social posts (marquee feed, @tags intact).
  const applyNpcLivesWorldSide = (res: NpcLivesWeekResult, week: number, year: number) => {
    try {
      LivingWorldService.saveState(applyNpcLivesToLivingWorld(LivingWorldService.getState(), res));
    } catch (e) { console.error('NPC lives living-world apply error:', e); }
    try {
      const hub = SocialsService.getState();
      if (hub && res.socialPosts.length) {
        const existing = new Set((hub.marqueePosts || []).map((x: any) => x.id));
        const posts = res.socialPosts.filter((x) => !existing.has(x.id)).map((x) => ({
          id: x.id, authorName: x.authorName, authorHandle: x.authorHandle, authorAvatar: '',
          platform: 'Twitter' as const, tab: 'NPC_FEED' as const, text: x.text,
          likes: x.likes, comments: Math.round(x.likes * 0.06), retweets: Math.round(x.likes * 0.2),
          shares: Math.round(x.likes * 0.12), views: x.likes * 14,
          badge: 'GOLD' as const, timestamp: `Week ${week}, ${year}`,
          isPlayer: false, isNpc: true,
          sentiment: (x.kind === 'flop' || x.kind === 'feud' || x.kind === 'betrayal' ? 'Criticism' : 'Positive') as 'Positive' | 'Criticism',
        }));
        hub.marqueePosts = [...posts, ...(hub.marqueePosts || [])].slice(0, 60);
        SocialsService.saveState(hub);
      }
    } catch (e) { console.error('NPC lives social apply error:', e); }
  };

  // Stage the town on first load / fresh character: NPC lives are already
  // happening in Week 1. Player effects/inbox are NOT applied here — those
  // only land on a real End Week tick.
  const stageNpcLives = (player: Player, rels: NpcProfile[], booked: BookedProject[], base: NpcLivesState) => {
    const res = processNpcLivesWeek(base, buildNpcLivesSnapshot(player, rels, booked));
    saveNpcLivesState(res.state); setNpcLivesState(res.state);
    applyNpcLivesWorldSide(res, player.dateWeek, player.dateYear);
    return res;
  };

  // INDUSTRY CYCLES (Roadmap 2.5) snapshot from real save state.
  const buildIndustrySnapshot = (player: Player, booked: BookedProject[], released: ReleasedMovie[]): IndustrySnapshot => ({
    week: player.dateWeek, year: player.dateYear,
    playerName: `${player.firstName} ${player.lastName}`,
    playerFameXp: player.fameXp || 0,
    inCinemasGenres: released.filter((m) => m.inCinemas).map((m) => m.genre || 'Drama'),
    released: released.map((m) => ({ genre: m.genre || 'Drama', gross: m.worldwideGross || 0, budget: m.budget || 0 })),
    bookedGenres: booked.map((b: any) => b.genre || 'Drama'),
  });
  const stageIndustry = (player: Player, booked: BookedProject[], released: ReleasedMovie[], base: IndustryState) => {
    const res = processIndustryWeek(base, buildIndustrySnapshot(player, booked, released));
    saveIndustryState(res.state); setIndustryState(res.state);
    return res;
  };

  // FALL / COMEBACK (Roadmap 2.7) snapshot: real flop/scandal/divorce/debt
  // triggers and real proof (hit/award/viral interview/fan campaign).
  const buildFallSnapshot = (player: Player, rels: NpcProfile[], booked: BookedProject[], released: ReleasedMovie[]): FallSnapshot => {
    const base = buildDramaSnapshot(player, rels, booked, released);
    let debt = 0;
    try {
      const bank = (NetworkService.getState() as any)?.bankAccount;
      debt = (bank?.activeLoans || []).reduce((sum: number, l: any) => sum + (l.balanceRemaining || 0), 0)
        + Object.values(bank?.cardBalances || {}).reduce<number>((a, b) => a + (Number(b) || 0), 0);
    } catch { /* no bank yet */ }
    const ex = rels.find((r: any) => r.isEx && r.exMemory?.wasMarried);
    let interview: FallSnapshot['interview'] = null;
    try {
      const rec = latestAftermath();
      if (rec) interview = { id: rec.id, outlet: rec.outlet, viralMeter: rec.viralMeter, sentiment: rec.sentiment, absWeek: fallAbsWeek(rec.week, rec.year) };
    } catch { /* no interview yet */ }
    let fanClub: FallSnapshot['fanClub'] = null;
    try {
      const fc = (RepresentationService.getState() as any)?.fanClub;
      if (fc?.isCreated) fanClub = { members: fc.membersCount || 0, loyalty: fc.loyalty || 0 };
    } catch { /* no fan club yet */ }
    return {
      week: player.dateWeek, year: player.dateYear, playerName: base.playerName,
      fans: base.fans, fameXp: base.fameXp, money: player.money || 0, debt,
      publicReputation: base.publicReputation, industryRespect: base.industryRespect,
      moviesCompleted: base.moviesCompleted, awardsWon: base.awardsWon,
      socialFollowers: base.socialFollowers, partner: base.partner,
      divorce: ex ? {
        name: ex.name, settlementPaid: (ex as any).divorceSettlementPaid || 0,
        breakupAbsWeek: fallAbsWeek((ex as any).exMemory.breakupWeek || player.dateWeek, (ex as any).exMemory.breakupYear || player.dateYear),
      } : null,
      activeScandals: base.activeScandals,
      released: released.map((m) => ({
        title: m.movieTitle, gross: m.worldwideGross || 0, budget: m.budget || 0,
        inCinemas: !!m.inCinemas, audienceRating: m.audienceRating || 0,
        criticRating: m.criticRating || 0, awardsWon: m.awardsWon || 0,
        releaseAbsWeek: m.releaseYear ? fallAbsWeek(m.releaseWeek || 1, m.releaseYear) : 0,
      })),
      bookedCount: booked.length, interview, fanClub,
    };
  };

  const applyFallEffectsToSave = (effects: FallEffects, baseSave: SaveData): SaveData => {
    const player = { ...baseSave.player };
    player.fans = Math.max(0, (player.fans || 0) + effects.fansDelta);
    player.fameXp = Math.max(0, (player.fameXp || 0) + effects.fameXpDelta);
    player.money = Math.max(0, (player.money || 0) + effects.moneyDelta);
    player.publicReputation = Math.max(0, Math.min(100, (player.publicReputation ?? 50) + effects.publicRepDelta));
    player.industryRespect = Math.max(0, Math.min(100, (player.industryRespect ?? 50) + effects.industryDelta));
    let relationships = baseSave.relationships;
    if (effects.partnerAffectionDelta !== 0) {
      const partnerNpc = relationships.find((r) => r.id === player.activeRelationshipId)
        || relationships.find((r) => ['Exclusive', 'Engaged', 'Married'].includes(r.stage));
      if (partnerNpc) relationships = relationships.map((r) => r.id === partnerNpc.id
        ? { ...r, relationshipLevel: Math.max(0, Math.min(100, r.relationshipLevel + effects.partnerAffectionDelta)) } : r);
    }
    let releasedMovies = baseSave.releasedMovies;
    if (effects.boxOfficeBuzzDelta !== 0) {
      releasedMovies = releasedMovies.map((m) => m.inCinemas
        ? { ...m, audienceRating: Math.max(0, Math.min(100, m.audienceRating + effects.boxOfficeBuzzDelta)) } : m);
    }
    if (effects.socialDriftPct !== 0) {
      try {
        const hub = SocialsService.getState();
        if (hub?.followers) {
          for (const k of Object.keys(hub.followers)) hub.followers[k as keyof typeof hub.followers] = Math.max(0, Math.round((hub.followers[k as keyof typeof hub.followers] || 0) * (1 + effects.socialDriftPct)));
          SocialsService.saveState(hub);
        }
      } catch { /* socials not created yet */ }
    }
    return { ...baseSave, player, relationships, releasedMovies };
  };

  const buildLegacySnapshot = (player: Player, rels: NpcProfile[], released: ReleasedMovie[], awardHist: any[] = saveData.awardHistory || []): LegacySnapshot => {
    const oscars = (awardHist || []).filter((a: any) => a.isPlayerWinner && /oscar|academy/i.test(a.eventName || ''));
    const firstOscar = oscars.length ? oscars.reduce((a: any, b: any) => ((b.year || 9999) < (a.year || 9999) ? b : a)) : null;
    let studioValue = 0, studioName = '';
    try { const st = loadStudioState(); if (st.unlocked && st.active) { studioValue = st.studioValue || 0; studioName = st.name || ''; } } catch { /* no studio */ }
    return {
      week: player.dateWeek, year: player.dateYear, playerName: `${player.firstName} ${player.lastName}`,
      age: player.age, awardsWon: player.awardsWon || 0, oscarWins: oscars.length,
      ageAtOscar: firstOscar ? Math.max(0, player.age - Math.max(0, player.dateYear - (firstOscar.year || player.dateYear))) : 0,
      biggestOpening: released.reduce((m, x) => Math.max(m, x.openingWeekendGross || 0), 0),
      followers: (player.fans || 0) + getSocialFollowers(),
      netWorth: player.netWorth ?? player.money ?? 0,
      studioValue, studioName, childrenCount: player.childrenCount || 0,
      married: rels.some((r) => r.stage === 'Married'),
      careerGross: released.reduce((a, x) => a + (x.worldwideGross || 0), 0),
    };
  };


  // WEEKLY CHALLENGES (Roadmap 2.9) snapshot: real save facts only.
  // Own posts exclude writer-generated posts; auditions are the real
  // applications on file with their submission weeks.
  const buildChallengeSnapshot = (player: Player, rels: NpcProfile[], booked: BookedProject[], auditionsList: AuditionApplication[] = saveData.auditions || []): ChallengeSnapshot => {
    const partnerNpc = rels.find((r) => r.id === player.activeRelationshipId)
      || rels.find((r) => ['Exclusive', 'Engaged', 'Married'].includes(r.stage));
    let ownPosts = 0;
    try {
      const hub: any = SocialsService.getState();
      const own = (arr: any[]) => (arr || []).filter((x: any) => x && x.isPlayer && !x.generatedByWriter).length;
      ownPosts = Object.values(hub?.playerPosts || {}).reduce<number>((sum, arr: any) => sum + own(arr), 0)
        + own(hub?.facebookPosts) + own(hub?.marqueePosts)
        + (hub?.instagramLifetimePosts || 0) + (hub?.youtubeLifetimeUploads || 0);
    } catch { /* no socials yet */ }
    let savings = 0, debt = 0;
    try {
      const bank = (NetworkService.getState() as any)?.bankAccount;
      savings = bank?.savingsBalance || 0;
      debt = (bank?.activeLoans || []).reduce((sum: number, l: any) => sum + (l.balanceRemaining || 0), 0)
        + Object.values(bank?.cardBalances || {}).reduce<number>((a, b) => a + (Number(b) || 0), 0);
    } catch { /* no bank yet */ }
    let interviews = 0;
    try { interviews = loadEcosystemState().records.length; } catch { /* none */ }
    let fanClubCreated = false, fanClubMembers = 0, activeDeals = 0;
    try {
      const rep: any = RepresentationService.getState();
      fanClubCreated = !!rep?.fanClub?.isCreated;
      fanClubMembers = rep?.fanClub?.membersCount || 0;
      activeDeals = (rep?.brandOffers || []).filter((b: any) => b.status === 'ACTIVE').length;
    } catch { /* no representation yet */ }
    let studioUnlocked = false, studioProjects = 0;
    try {
      const st: any = loadStudioState();
      studioUnlocked = !!(st.unlocked && st.active);
      studioProjects = (st.projects || []).length;
    } catch { /* no studio */ }
    const talents: any = player.talents || {};
    return {
      week: player.dateWeek, year: player.dateYear,
      playerName: `${player.firstName} ${player.lastName}`,
      ownPosts,
      auditionAbsWeeks: (auditionsList || []).map((a) => challengeAbsWeek(a.appliedWeek || player.dateWeek, a.appliedYear || player.dateYear)),
      enrollments: (player.activeCourses?.length || 0) + (player.completedCourseRecords?.length || player.completedCourseIds?.length || 0),
      activeCourses: player.activeCourses?.length || 0,
      talentTotal: Object.values(talents).reduce<number>((a, b) => a + (Number(b) || 0), 0),
      money: player.money || 0, savings, debt,
      partnerName: partnerNpc ? partnerNpc.name : null,
      partnerLevel: partnerNpc ? partnerNpc.relationshipLevel : 0,
      fans: player.fans || 0, socialFollowers: getSocialFollowers(),
      fameXp: player.fameXp || 0, moviesCompleted: player.moviesCompleted || 0,
      bookedCount: booked.length, interviews,
      fanClubCreated, fanClubMembers, activeDeals, studioUnlocked, studioProjects,
    };
  };

  // UNLOCK LADDER (Roadmap 2.10) snapshot: real save facts only —
  // fame XP, films completed, fans + platform followers, cash,
  // principal roles. Mirrors station/VIP/studio gates in the game.
  const buildLadderSnapshot = (player: Player): LadderSnapshot => ({
    week: player.dateWeek, year: player.dateYear,
    playerName: `${player.firstName} ${player.lastName}`,
    fameXp: player.fameXp || 0,
    films: player.moviesCompleted || 0,
    fans: (player.fans || 0) + getSocialFollowers(),
    money: player.money || 0,
    principalRoles: player.principalRolesCount || 0,
  });

  // MEMORY DEEPER (Roadmap 2.11) snapshot: real receipts only.
  const buildMemorySnapshot = (player: Player, rels: NpcProfile[]): MemorySnapshot => {
    let interviews: MemorySnapshot['interviews'] = [];
    try { interviews = loadEcosystemState().records.map((r: any) => ({ id: r.id, outlet: r.outlet, anchorName: r.anchorName, week: r.week, year: r.year, walkedOut: !!r.walkedOut, communityNote: r.communityNote, sentiment: r.sentiment, bestQuote: r.bestQuote || '', responseChoice: r.response?.choice })); } catch {}
    let loans: MemorySnapshot['loans'] = [];
    try { const bank = (NetworkService.getState() as any)?.bankAccount; loans = (bank?.activeLoans || []).map((l: any) => ({ title: l.title || 'Loan', balance: l.balanceRemaining || 0, missedStreak: l.missedStreak || 0, status: l.status })); } catch {}
    let rivals: MemorySnapshot['rivals'] = [];
    try { rivals = (EmpireService.getState(player).rivalries || []).map((r: any) => ({ name: r.name, rivalryScore: r.rivalryScore || 0, resolved: r.resolved })); } catch {}
    return {
      week: player.dateWeek, year: player.dateYear, playerName: `${player.firstName} ${player.lastName}`,
      fans: player.fans || 0, fameXp: player.fameXp || 0, interviews,
      exes: rels.filter((r: any) => r.isEx && r.exMemory).map((r: any) => ({ name: r.name, hostility: r.exMemory.hostility || 0, reason: r.exMemory.reason || 'Breakup', wasMarried: r.exMemory.wasMarried, breakupWeek: r.exMemory.breakupWeek || player.dateWeek, breakupYear: r.exMemory.breakupYear || player.dateYear })),
      rivals, loans,
      directorMemory: loadDirectorState().memory.map((m: any) => ({ key: m.key, kind: m.kind, text: m.text, week: m.week, year: m.year })),
    };
  };

  const chooseFall = (choiceId: string) => {
    const snap = buildFallSnapshot(saveData.player, saveData.relationships, saveData.bookedProjects, saveData.releasedMovies);
    const res = resolveFallChoice(fallState, choiceId, snap);
    saveFallState(res.state); setFallState(res.state);
    updateSave(applyFallEffectsToSave(res.effects, saveData));
    return { success: true, message: res.message };
  };

  // Only stage once actually in-game: staging on the splash screen would
  // mutate the living world before a fresh character is even created.
  useEffect(() => {
    if (currentScreen !== 'game_home') return;
    const current = loadNpcLivesState();
    if (current.lastProcessedKey) { setNpcLivesState(current); return; }
    stageNpcLives(saveData.player, saveData.relationships, saveData.bookedProjects, current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentScreen]);

  // Stage weekly challenges on first in-game load (fresh/migrated save):
  // baseline is the real save right now, so no retroactive credit.
  useEffect(() => {
    if (currentScreen !== 'game_home') return;
    const current = loadChallengeState();
    const snap = buildChallengeSnapshot(saveData.player, saveData.relationships, saveData.bookedProjects, saveData.auditions);
    const staged = ensureChallenges(current, snap);
    if (staged !== current) { saveChallengeState(staged); setChallengeState(staged); }
    else setChallengeState(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentScreen]);

  // Baseline the Unlock Ladder on first in-game load: doors already
  // earned are recorded silently, so no retroactive rewards/spam.
  useEffect(() => {
    if (currentScreen !== 'game_home') return;
    const current = loadLadderState();
    if (current.baselined) { setLadderState(current); return; }
    const res = processLadderWeek(current, buildLadderSnapshot(saveData.player));
    saveLadderState(res.state); setLadderState(res.state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentScreen]);

  // Stage the Director on first load so even a Week-1 nobody sees their
  // season, pressure meters and first pause decision immediately.
  useEffect(() => {
    const current = loadDirectorState();
    if (current.lastProcessedKey) { setDirectorState(current); return; }
    const snap = buildDirectorSnapshot(saveData.player, saveData.relationships, saveData.bookedProjects, saveData.releasedMovies, saveData.auditions?.length || 0);
    const res = processDirectorWeek(current, snap);
    saveDirectorState(res.state); setDirectorState(res.state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const launchAwardCampaign = (
    movieId: string,
    actionId: string
  ): { success: boolean; message: string } => {
    const season = ensureAwardsState(saveData.awardsSeason, {
      playerName: `${saveData.player.firstName} ${saveData.player.lastName}`,
      history: saveData.awardHistory || [],
      trophies: saveData.trophies || [],
    });
    const result = AwardsService.launchCampaign(
      season, saveData.player, saveData.releasedMovies, movieId, actionId, getSocialFollowers()
    );
    if (!result.ok) return { success: false, message: result.message };

    const movie = saveData.releasedMovies.find((m) => m.id === movieId);
    const levelByAction: Record<string, ReleasedMovie['fycCampaignLevel']> = {
      ads: 'Ads', screenings: 'Screenings', dinners: 'Dinners', blitz: 'Blitz',
    };
    const updatedMovies = saveData.releasedMovies.map((m) => {
      if (m.id !== movieId) return m;
      return {
        ...m,
        fycCampaignLevel: levelByAction[actionId] || m.fycCampaignLevel,
        fycCampaignSpent: (m.fycCampaignSpent || 0) + result.cost,
      };
    });
    const updatedTimeline: TimelineEvent[] = [
      {
        id: `tl_fyc_${Date.now()}`,
        year: saveData.player.dateYear,
        week: saveData.player.dateWeek,
        category: 'AWARD',
        title: `Awards Campaign: ${movie?.movieTitle || 'Release'}`,
        description: result.message,
      },
      ...(saveData.careerTimeline || []),
    ];
    updateSave({
      ...saveData,
      player: { ...saveData.player, money: saveData.player.money - result.cost },
      releasedMovies: updatedMovies,
      careerTimeline: updatedTimeline,
      awardsSeason: result.season,
    });
    return { success: true, message: result.message };
  };

  // Legacy FYC entry point (Releases modal) maps onto campaign actions.
  const launchFycCampaign = (
    movieId: string,
    level: 'Ads' | 'Screenings' | 'Dinners' | 'Blitz',
    _cost: number
  ): { success: boolean; message: string } => {
    const actionId = { Ads: 'ads', Screenings: 'screenings', Dinners: 'dinners', Blitz: 'blitz' }[level];
    return launchAwardCampaign(movieId, actionId);
  };

  // Speech / red-carpet choice after a ceremony the player was part of.
  const chooseAwardMoment = (choiceId: string): { success: boolean; message: string } => {
    const season = ensureAwardsState(saveData.awardsSeason, {
      playerName: `${saveData.player.firstName} ${saveData.player.lastName}`,
      history: saveData.awardHistory || [],
      trophies: saveData.trophies || [],
    });
    const profile = playerAwardProfile(saveData.player, saveData.releasedMovies, getSocialFollowers());
    const resolved = resolveAwardMoment(season, choiceId, profile);
    if (!resolved) return { success: false, message: 'No awards moment is waiting for a choice.' };
    updateSave({
      ...saveData,
      player: {
        ...saveData.player,
        fans: (saveData.player.fans || 0) + resolved.fans,
        industryRespect: Math.max(0, Math.min(100, (saveData.player.industryRespect ?? 50) + resolved.trustDelta)),
      },
      awardsSeason: resolved.state,
    });
    addFameXp(resolved.fameXp, 'Awards moment');
    return { success: true, message: `${resolved.text} (+${resolved.fans.toLocaleString()} fans)` };
  };

  // Centralized XP & Level Progression Engine
  const addFameXp = useCallback((amount: number, reason: string, opts?: { alreadyPaid?: boolean }) => {
    if (!amount || amount <= 0) return;
    // SLOW BURN: instant XP (red carpet, awards moments, signings) pays the
    // global fraction — no source bypasses the rule. alreadyPaid is only
    // for amounts that are already paid-tier values (release fame).
    const scaledAmount = opts?.alreadyPaid ? Math.round(amount) : scaleFameXp(amount);

    setSaveData((prevSave) => {
      const currentXp = prevSave.player.fameXp || 0;
      const oldLevelInfo = FameService.getFameLevelDetails(currentXp);
      const newXp = currentXp + scaledAmount;
      const newLevelInfo = FameService.getFameLevelDetails(newXp);

      const updatedPlayer: Player = {
        ...prevSave.player,
        fameXp: newXp,
      };

      try {
        const netState = NetworkService.getState();
        const finSummary = NetworkService.calculateFinancialSummary(netState, updatedPlayer.money || 0);
        updatedPlayer.netWorth = finSummary.netWorth;
      } catch (e) {
        // safe fallback
      }

      let updatedInbox = [...prevSave.inbox];
      let updatedTimeline = [...(prevSave.careerTimeline || [])];

      // Auto Level Up check
      if (newLevelInfo.level > oldLevelInfo.level) {
        try {
          soundService.playFanfare();
        } catch {
          // audio fallback
        }
        const rewardCash = 2500 * newLevelInfo.level;
        updatedPlayer.money = (updatedPlayer.money || 0) + rewardCash;
        updatedPlayer.energy = Math.min(updatedPlayer.maxEnergy || 100, (updatedPlayer.energy || 0) + 50);

        const unlocksText = newLevelInfo.reward?.unlocks ? newLevelInfo.reward.unlocks.join(', ') : 'New Career Opportunities';

        // Add Level Up Inbox Message
        updatedInbox.unshift({
          id: `msg_lvl_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'CAREER',
          sender: 'Hollywood Talent Guild',
          senderRole: 'Career Board',
          senderAvatar: updatedPlayer.avatarUrl,
          subject: `LEVEL UP! Level ${newLevelInfo.level}: ${newLevelInfo.title}`,
          body: `CONGRATULATIONS!\n\nYour Fame & Career Standing has elevated to Level ${newLevelInfo.level} - "${newLevelInfo.title}"!\n\nLEVEL UP REWARDS UNLOCKED:\n• +$${rewardCash.toLocaleString()} Cash Level Bonus\n• +50 Energy Restored\n• Unlocks: ${unlocksText}\n\nExcess XP has been automatically carried forward into Level ${newLevelInfo.level}. Keep building your Hollywood legacy!`,
          date: formatCalendarDate(updatedPlayer.dateYear, updatedPlayer.dateWeek).fullDateText,
          read: false,
        });

        // Add Career Timeline Event
        updatedTimeline.unshift({
          id: `tl_lvl_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          year: updatedPlayer.dateYear,
          week: updatedPlayer.dateWeek,
          category: 'MILESTONE',
          title: `Career Level Up: Lvl ${newLevelInfo.level}`,
          description: `Reached Career Level ${newLevelInfo.level} ("${newLevelInfo.title}"). Cash bonus of $${rewardCash.toLocaleString()} awarded.`,
        });

        addToast('Success', `LEVEL UP! Lvl ${newLevelInfo.level}`, `Reached ${newLevelInfo.title}! +$${rewardCash.toLocaleString()} Bonus Cash!`);
      } else {
        addToast('Information', `+${scaledAmount} Fame XP`, reason);
      }

      const updatedSave: SaveData = {
        ...prevSave,
        player: updatedPlayer,
        inbox: updatedInbox,
        careerTimeline: updatedTimeline,
      };

      StorageService.saveGameData(updatedSave, prevSave.slotNumber || 1);
      return updatedSave;
    });
  }, [addToast]);

  // Add Timeline Event Helper
  const addTimelineEvent = (evt: Omit<TimelineEvent, 'id'>) => {
    const newEvent: TimelineEvent = {
      ...evt,
      id: `tl_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    };
    updateSave({
      ...saveData,
      careerTimeline: [newEvent, ...(saveData.careerTimeline || [])],
    });
  };

  // ---- Roadmap 3 #3 Legacy actions (real contracts / photos) ----
  const syncRepTier = (category: RetainerCategory, offer: RetainerOffer | null) => {
    if (category !== 'LAWYER' && category !== 'PUBLICIST') return;
    const rep = RepresentationService.getState();
    if (category === 'LAWYER') {
      rep.lawFirm.hiredFirmTier = (offer?.repTier || 'None') as any;
      rep.lawFirm.weeklyRetainerFee = offer ? offer.weeklyCost : 0;
    } else {
      rep.pr.hiredAgencyTier = (offer?.repTier || 'None') as any;
      rep.pr.weeklyRetainerFee = offer ? offer.weeklyCost : 0;
    }
    RepresentationService.saveState(rep);
  };

  const hireLegacyRetainer = (offer: RetainerOffer) => {
    const legacy = normalizeLegacy(saveData.legacy);
    if (legacy.retainers[offer.category]) return { success: false, message: 'That seat is already filled — cancel or renew the current contract first.' };
    if (saveData.player.money < offer.weeklyCost) return { success: false, message: `Need at least $${offer.weeklyCost.toLocaleString()} (first weekly retainer) to sign.` };
    const { state } = hireRetainer(legacy, offer, saveData.player.dateWeek, saveData.player.dateYear);
    syncRepTier(offer.category, offer);
    updateSave({
      ...saveData, legacy: state,
      careerTimeline: [{ id: `tl_ret_${Date.now()}`, year: saveData.player.dateYear, week: saveData.player.dateWeek, category: 'MILESTONE', title: `Signed ${offer.providerName}`, description: `${offer.title} retained at $${offer.weeklyCost.toLocaleString()}/week for ${offer.contractWeeks} weeks.` }, ...(saveData.careerTimeline || [])],
    });
    return { success: true, message: `Contract signed with ${offer.providerName} — $${offer.weeklyCost.toLocaleString()}/week, ${offer.contractWeeks} weeks.` };
  };

  const cancelLegacyRetainer = (category: RetainerCategory) => {
    const legacy = normalizeLegacy(saveData.legacy);
    const contract = legacy.retainers[category];
    if (!contract) return { success: false, message: 'No active contract in that seat — nothing to cancel, nothing charged.' };
    const penalty = cancellationPenalty(contract);
    if (saveData.player.money < penalty) return { success: false, message: `Cancellation penalty is $${penalty.toLocaleString()} (2 weeks) — insufficient funds, contract stays active.` };
    const retainers = { ...legacy.retainers }; delete retainers[category];
    syncRepTier(category, null);
    updateSave({
      ...saveData,
      player: { ...saveData.player, money: saveData.player.money - penalty },
      legacy: { ...legacy, retainers },
      careerTimeline: [{ id: `tl_retx_${Date.now()}`, year: saveData.player.dateYear, week: saveData.player.dateWeek, category: 'MONEY', title: `Ended ${contract.providerName}`, description: `Retainer cancelled. Penalty $${penalty.toLocaleString()} paid; weekly fees stopped.` }, ...(saveData.careerTimeline || [])],
    });
    return { success: true, message: `${contract.providerName} cancelled. Penalty $${penalty.toLocaleString()} paid once; weekly fees stopped.` };
  };

  const renewLegacyRetainer = (category: RetainerCategory) => {
    const legacy = normalizeLegacy(saveData.legacy);
    const contract = legacy.retainers[category];
    if (!contract) return { success: false, message: 'No active contract to renew.' };
    const renewed = { ...contract, weeksRemaining: contract.weeksRemaining + 12, totalWeeks: contract.totalWeeks + 12, renewals: contract.renewals + 1, paused: false, lastReport: 'Contract renewed for 12 more weeks.' };
    updateSave({ ...saveData, legacy: { ...legacy, retainers: { ...legacy.retainers, [category]: renewed } } });
    return { success: true, message: `${contract.providerName} renewed +12 weeks (${renewed.weeksRemaining} weeks remaining).` };
  };

  const saveLegacyPhoto = (photo: PhotoRecord) => {
    const legacy = normalizeLegacy(saveData.legacy);
    const photos = [photo, ...legacy.photos.filter((x) => x.id !== photo.id)].slice(0, 24);
    updateSave({
      ...saveData, legacy: { ...legacy, photos },
      careerTimeline: [{ id: `tl_photo_${photo.id}`, year: photo.year, week: photo.week, category: 'SOCIAL', title: `Press photo: ${photo.sceneTitle}`, description: photo.caption, photoThumb: photo.thumbDataUrl }, ...(saveData.careerTimeline || [])],
    });
    return { success: true, message: 'Photo saved to your album and Career History.' };
  };

  const postLegacyPhoto = (photoId: string, platform: 'instagram' | 'twitter') => {
    const legacy = normalizeLegacy(saveData.legacy);
    const photo = legacy.photos.find((x) => x.id === photoId);
    if (!photo) return { success: false, message: 'Save the photo to your album first.' };
    if ((photo.postedTo || []).includes(platform)) return { success: false, message: `Already posted to ${platform === 'instagram' ? 'Instagram' : 'X'}.` };
    const res = platform === 'instagram'
      ? SocialsService.scheduleInstagramPost({ caption: `${photo.caption} 📸 ${photo.sceneTitle}`, postType: 'PHOTO', slotId: '', weeksFromNow: 1, hasActiveMovie: saveData.releasedMovies.length > 0 })
      : SocialsService.scheduleTwitterPost({ text: `${photo.caption} 📸 ${photo.sceneTitle}`, tweetType: 'MEDIA_DROP', slotId: '', weeksFromNow: 1, hasActiveMovie: saveData.releasedMovies.length > 0 });
    if (!res.success) return res;
    const photos = legacy.photos.map((x) => x.id === photoId ? { ...x, postedTo: [...(x.postedTo || []), platform] } : x);
    updateSave({ ...saveData, legacy: { ...legacy, photos } });
    return { success: true, message: `Posted to ${platform === 'instagram' ? 'Instagram' : 'X'} — ${res.message}` };
  };

  // Auto-save helper
  const updateSave = useCallback((newSaveData: SaveData) => {
    try {
      const netState = NetworkService.getState();
      const finSummary = NetworkService.calculateFinancialSummary(netState, newSaveData.player?.money || 0);
      if (newSaveData.player) {
        newSaveData.player.netWorth = finSummary.netWorth;
      }
    } catch (e) {
      // safe fallback
    }
    setSaveData(newSaveData);
    StorageService.saveGameData(newSaveData, newSaveData.slotNumber);
  }, []);

  const updatePlayer = useCallback((updates: Partial<Player>) => {
    setSaveData((prev) => {
      const updatedPlayer = { ...prev.player, ...updates };
      try {
        const netState = NetworkService.getState();
        const finSummary = NetworkService.calculateFinancialSummary(netState, updatedPlayer.money || 0);
        updatedPlayer.netWorth = finSummary.netWorth;
      } catch (e) {
        // safe fallback
      }
      const newSave = { ...prev, player: updatedPlayer };
      StorageService.saveGameData(newSave, newSave.slotNumber);
      return newSave;
    });
  }, []);

  // Views that mutate saveData.player in place (stocks, crypto, investments,
  // donations, upgrades...) call this to persist the CURRENT latest state.
  const persistNow = useCallback(() => {
    setSaveData((prev) => {
      try { StorageService.saveGameData(prev, prev.slotNumber || 1); } catch (e) { console.error('persistNow failed', e); }
      return prev;
    });
  }, []);

  // Update sound & music settings and keep the offline-notification service
  // fed with the latest save (scheduling itself happens when the app hides)
  useEffect(() => {
    soundService.setSoundEnabled(saveData.settings.soundEnabled !== false);
    soundService.setMusicEnabled(saveData.settings.musicEnabled !== false);
    notificationService.refreshContext(saveData);
  }, [saveData.settings.soundEnabled, saveData.settings.musicEnabled, saveData]);

  // OFFLINE = PHONE ONLY. The in-game "while you were away" digest was
  // removed by design: while the app is closed, alerts go exclusively to the
  // phone (first ping 40-60 min after leaving, then hourly, all real events).
  // In-app, the Notification Center only shows LIVE alerts while playing.


  useEffect(() => {
    // MUSIC IS CONTINUOUS: the soundtrack plays on without restarting when the
    // player navigates between tabs/sections. Tracks play fully before advancing.
    if (currentScreen === 'game_home' || currentScreen === 'main_menu') {
      soundService.startContinuousSoundtrack();
    }
  }, [activeMainTab, currentScreen]);

  // Switch Save Slot
  const switchSaveSlot = (slot: number) => {
    soundService.playClick();
    setActiveSlot(slot);
    const loaded = StorageService.loadSaveData(slot);
    setSaveData(loaded);
    addToast('Information', `Switched to Slot ${slot}`, `Active save profile set to Slot ${slot}.`);
  };

  // Change Theme
  const changeTheme = (theme: ThemeOption) => {
    soundService.playClick();
    const updated = {
      ...saveData,
      settings: { ...saveData.settings, theme },
    };
    updateSave(updated);
  };

  // Create New Character
  const createNewCharacter = (
    firstName: string,
    lastName: string,
    gender: Gender,
    age: number,
    country: string,
    personality: Personality,
    avatarUrl?: string
  ) => {
    soundService.playFanfare();

    const newPlayer: Player = {
      ...DEFAULT_PLAYER,
      id: `player_${Date.now()}`,
      firstName,
      lastName,
      gender,
      age,
      country,
      personality,
      avatarUrl: avatarUrl || DEFAULT_PLAYER.avatarUrl,
      money: 2500,
      energy: 100,
      fans: 0,
      fameXp: 0,
      moviesCompleted: 0,
      awardsWon: 0,
      leadRolesCount: 0,
      principalRolesCount: 0,
      isUnionMember: false,
    };

    const newSave = StorageService.createNewSaveData(newPlayer, activeSlot);
    // Fresh character = fresh storyline: Season 1 staged from the real new save.
    const directorRes = processDirectorWeek(emptyDirectorState(),
      buildDirectorSnapshot(newPlayer, newSave.relationships, newSave.bookedProjects, newSave.releasedMovies, newSave.auditions?.length || 0));
    saveDirectorState(directorRes.state); setDirectorState(directorRes.state);
    // Fresh character = no chains: a nobody has no real cause yet.
    const chainRes = processChainWeek(emptyChainState(),
      buildChainSnapshot(newPlayer, newSave.relationships, newSave.bookedProjects, newSave.releasedMovies));
    saveChainState(chainRes.state); setChainState(chainRes.state);
    // Fresh character = living town from Week 1: NPCs marry/flop/feud on
    // their own; nothing about the new player is invented.
    stageNpcLives(newPlayer, newSave.relationships, newSave.bookedProjects, emptyNpcLivesState());
    stageIndustry(newPlayer, newSave.bookedProjects, newSave.releasedMovies, emptyIndustryState());
    // Fresh character = no fall: a nobody has no career to lose yet.
    saveFallState(emptyFallState()); setFallState(emptyFallState());
    saveLegacyState(emptyLegacyState()); setLegacyState(emptyLegacyState());
    saveChallengeState(emptyChallengeState()); setChallengeState(emptyChallengeState());
    saveLadderState(emptyLadderState()); setLadderState(emptyLadderState());
    saveMemoryState(emptyMemoryState()); setMemoryState(emptyMemoryState());
    updateSave(newSave);
    setCurrentScreen('game_home');

    // Show tutorial modal if not seen
    if (!newSave.settings.hasSeenTutorial) {
      setActiveModal('how_to_play');
    }
  };

  // Helper to append timeline event
  const createTimelineEvent = (
    year: number,
    week: number,
    category: TimelineEvent['category'],
    title: string,
    description: string
  ): TimelineEvent => ({
    id: `tl_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    year,
    week,
    category,
    title,
    description,
  });

  // Apply to Callboard Project
  const applyToCallboard = (projectId: string) => {
    const proj = saveData.callboard.find(p => p.id === projectId);
    if (!proj) return { success: false, message: 'Project not found.', reasons: [] as string[] };

    // ============================================================
    // INVISIBLE CASTING CHECKER — audits the player's REAL career
    // before the door opens. Every failed gate produces a specific
    // decline reason. Applying is no longer enough: talent (completed
    // acting courses), fame, skill, union status and representation
    // are all checked against the listing's real requirements.
    // ============================================================
    const p = saveData.player;
    const declineReasons: string[] = [];

    if (p.energy < 20) {
      declineReasons.push(`ENERGY: 20 required to self-tape and attend callbacks — you have ${p.energy}. Rest and come back.`);
    }

    const coursesDone = Math.max(p.completedCourseIds?.length || 0, p.completedCourseRecords?.length || 0);
    const reqCourses = proj.requiredCourses ?? 0;
    if (coursesDone < reqCourses) {
      declineReasons.push(`TRAINING: ${reqCourses} completed acting course${reqCourses > 1 ? 's' : ''} required for a ${proj.roleType} role on a $${(proj.budget / 1000000).toFixed(1)}M production — you have ${coursesDone}. Graduate courses at Acting School.`);
    }

    if (proj.requiredFameXp && (p.fameXp || 0) < proj.requiredFameXp) {
      declineReasons.push(`NAME RECOGNITION: ${proj.requiredFameXp} Fame XP required — you have ${(p.fameXp || 0).toLocaleString()}. CDs at this level won't read unknowns.`);
    }

    if (proj.requiredActing && (p.talents?.acting || 0) < proj.requiredActing) {
      declineReasons.push(`CRAFT: Acting skill ${proj.requiredActing} required — yours is ${p.talents?.acting || 0}. Train the specific skill.`);
    }

    // ---- MEDIUM-HARD ROLE ACCESS (beyond courses) — bigger productions need
    // proven performers. New players must grind up through small roles. ----
    const budgetM = proj.budget / 1000000;
    if (budgetM >= 80) {
      if ((p.talents?.acting || 0) < 55) {
        declineReasons.push(`CRAFT BAR ($${budgetM.toFixed(0)}M production): Acting skill 55+ required to carry a scene at this scale — yours is ${p.talents?.acting || 0}.`);
      }
      if (p.moviesCompleted < 4) {
        declineReasons.push(`TRACK RECORD: 4+ completed roles required for tentpole submissions — you have ${p.moviesCompleted}. Studios don't gamble $${budgetM.toFixed(0)}M on resumes.`);
      }
      if ((p.fameXp || 0) < 1200) {
        declineReasons.push(`STAR POWER: A-list casting needs 1,200+ Fame XP — yours is ${(p.fameXp || 0).toLocaleString()}. Build your name first.`);
      }
    } else if (budgetM >= 20) {
      if ((p.talents?.acting || 0) < 35) {
        declineReasons.push(`CRAFT BAR ($${budgetM.toFixed(0)}M production): Acting skill 35+ required — yours is ${p.talents?.acting || 0}.`);
      }
      if (p.moviesCompleted < 2) {
        declineReasons.push(`TRACK RECORD: 2+ completed roles required at this level — you have ${p.moviesCompleted}. Prove yourself on smaller sets.`);
      }
    }
    // Small productions (<$20M): open to newcomers — this IS the entry point.

    if (proj.budget > 50000000 && !p.isUnionMember) {
      declineReasons.push(`UNION: SAG-AFTRA membership required on productions over $50M (you need 4 completed lead roles to join).`);
    }

    if (proj.budget > 120000000 && proj.roleType === 'Lead' && !(p as any).representation?.agent?.signed) {
      declineReasons.push(`REPRESENTATION: A signed agent must submit you for Lead roles on $120M+ productions. Agents start pitching at Fame 250.`);
    }

    if (declineReasons.length > 0) {
      return {
        success: false,
        message: `CASTING DIRECTOR DECLINED YOUR SUBMISSION — ${proj.roleType} role in "${proj.title}" (${proj.studio}). The door stays closed until requirements are met.`,
        reasons: declineReasons,
      };
    }

    // PRODUCTION SLATE CAP: max 3 active productions at once (movies OR series,
    // sequels included). Casting directors won't hold a slot for a full slate.
    const activeSlate = saveData.bookedProjects.filter(
      (b) => !b.isFilmingComplete && (b.status || '') !== 'Pending Negotiation'
    );
    // Hub full is NOT a rejection (Peter): signed work waits in the queue.
    // Only a full queue (5 waiting) stops new submissions.
    const queuedSlate = saveData.bookedProjects.filter((b) => (b.status as string) === 'Queued');
    if (activeSlate.length >= 3 && queuedSlate.length >= 5) {
      return {
        success: false,
        message: 'Production Hub full (3/3) and queue full (5 waiting) — abandon something in the Production Hub first.',
        reasons: [] as string[],
      };
    }

    // Shoot-calendar conflict: overlapping productions cannot both book you
    const conflict = shootConflict(
      saveData.bookedProjects.filter((b) => !b.isFilmingComplete).map((b) => ({ title: b.movieTitle, shootStartWeek: saveData.player.dateWeek, shootWeeks: b.weeksRemaining || b.totalFilmingWeeks || 4 })),
      { id: proj.id, title: proj.title, genre: proj.genre, budget: proj.budget, roleType: proj.roleType, shootStartWeek: saveData.player.dateWeek + 1, shootWeeks: proj.filmingWeeks }
    );
    if (conflict && saveData.bookedProjects.filter((b) => !b.isFilmingComplete).length >= 3) {
      return { success: false, message: `SCHEDULE CONFLICT: "${conflict}" overlaps this shoot and your slate is full.`, reasons: [`Shoot weeks overlap "${conflict}".`] };
    }
    soundService.playClick();

    // Deduct 20 Energy
    const updatedPlayer: Player = {
      ...saveData.player,
      energy: saveData.player.energy - 20,
    };

    // Remove from callboard
    const updatedCallboard = saveData.callboard.filter(p => p.id !== projectId);

    // Add to Auditions (locked application with timer)
    const newAudition: AuditionApplication = {
      id: `aud_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      projectId: proj.id,
      movieTitle: proj.title,
      posterUrl: proj.posterUrl,
      roleType: proj.roleType,
      salary: Math.max(proj.salary, quoteSalary(
        { name: `${p.firstName} ${p.lastName}`, acting: p.talents?.acting || 0, fameXp: p.fameXp || 0, union: p.isUnionMember, quote: (p as any).quote, pastRoles: saveData.releasedMovies.map((m) => ({ genre: m.genre || '', roleType: m.roleType, gross: m.worldwideGross, budget: m.budget })) },
        { id: proj.id, title: proj.title, genre: proj.genre, budget: proj.budget, roleType: proj.roleType, shootStartWeek: saveData.player.dateWeek + 1, shootWeeks: proj.filmingWeeks },
        (p as any).representation?.agent?.signed ? { name: (p as any).representation.agent.name, tier: (p as any).representation?.agent?.tier || 2, negotiationBonus: (p as any).representation.agent.negotiationBonus || 0, leadFlow: 50 } : null
      )),
      genre: proj.genre,
      budget: proj.budget,
      backendPercent: proj.proposedContract?.backendPercent,
      profitSharePercent: proj.proposedContract?.profitSharePercent,
      boxOfficeBonus: proj.proposedContract?.boxOfficeBonus,
      pipelineStage: 'submission',
      shootStartWeek: saveData.player.dateWeek + 1,
      filmingWeeks: proj.filmingWeeks,
      weeksRemaining: proj.decisionTimeWeeks,
      status: 'Waiting',
      appliedWeek: saveData.player.dateWeek,
      appliedYear: saveData.player.dateYear,
      studio: proj.studio,
      director: proj.director,
      category: proj.category,
      isTvSeries: (proj as any).isTvSeries,
    };

    const updatedAuditions = [newAudition, ...saveData.auditions];

    // Log event into Career History
    const auditionEvent = createTimelineEvent(
      saveData.player.dateYear,
      saveData.player.dateWeek,
      'ROLE',
      `Audition Attended: ${proj.title}`,
      `Submitted official audition tape for ${proj.roleType} role in "${proj.title}" under ${proj.studio || 'Hollywood Studio'}.`
    );

    const updatedTimeline = [auditionEvent, ...(saveData.careerTimeline || [])];



    updateSave({
      ...saveData,
      player: updatedPlayer,
      callboard: updatedCallboard,
      auditions: updatedAuditions,
      careerTimeline: updatedTimeline,
    });

    return {
      success: true,
      message: `Applied for ${proj.roleType} role in "${proj.title}"! Moved to Auditions and recorded in Career History.`,
      reasons: [] as string[],
    };
  };

  // Enroll in Acting School Course
  const enrollInCourse = (courseId: string) => {
    const currentActive = saveData.player.activeCourses || [];
    if (currentActive.length >= 2) {
      return {
        success: false,
        message: 'You are already enrolled in 2 active courses! You can only study 2 courses at the same time.',
      };
    }

    // Find course in available or catalog pool
    const available = saveData.player.availableSchoolCourses || [];
    let course = available.find(c => c.id === courseId);
    if (!course) {
      course = ACTING_COURSES_POOL.find(c => c.id === courseId);
    }

    if (!course) {
      return { success: false, message: 'Course not found in catalogue.' };
    }

    // GRADUATED courses are closed forever — the school never re-offers them
    if ((saveData.player.completedCourseIds || []).includes(courseId) ||
        (saveData.player.completedCourseRecords || []).some((r: any) => r.courseId === courseId)) {
      return { success: false, message: `You already graduated from "${course.name}" — courses can only be taken once.` };
    }

    // Can't double-enroll a course you're currently attending
    if (currentActive.some((c: any) => c.courseId === courseId)) {
      return { success: false, message: `You're already enrolled in "${course.name}".` };
    }

    if (course.requiresUnionMember && !saveData.player.isUnionMember) {
      return {
        success: false,
        message: 'This elite course requires official SAG-AFTRA Membership. Join the Guild to enroll!',
      };
    }

    if (saveData.player.money < course.cost) {
      return {
        success: false,
        message: `Insufficient funds! Tuition costs $${course.cost.toLocaleString()} (Current Cash: $${saveData.player.money.toLocaleString()}).`,
      };
    }

    soundService.playFanfare();

    // Deduct money immediately
    const updatedPlayer: Player = {
      ...saveData.player,
      money: saveData.player.money - course.cost,
      activeCourses: [
        ...currentActive,
        {
          id: `actc_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          courseId: course.id,
          name: course.name,
          teacher: course.teacher,
          category: course.category,
          talentReward: course.talentReward,
          totalWeeks: course.durationWeeks,
          weeksCompleted: 0,
          weeklyEnergyCost: course.weeklyEnergyCost,
          isPaused: false,
          enrolledWeek: saveData.player.dateWeek,
          enrolledYear: saveData.player.dateYear,
        },
      ],
    };

    // Record real transaction
    const netState = NetworkService.loadState(updatedPlayer);
    if (!netState.bankAccount) {
      netState.bankAccount = { checkingBalance: updatedPlayer.money, transactionHistory: [] } as any;
    }
    if (!netState.bankAccount.transactionHistory) netState.bankAccount.transactionHistory = [];
    netState.bankAccount.transactionHistory.unshift({
      id: `tx_course_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      description: `Acting Class Tuition: ${course.name}`,
      amount: -course.cost,
      type: 'EXPENSE',
      category: 'EDUCATION',
      week: saveData.player.dateWeek || 1,
    });
    NetworkService.saveState(netState);

    updateSave({
      ...saveData,
      player: updatedPlayer,
    });



    return {
      success: true,
      message: `Enrolled in "${course.name}"! Paid $${course.cost.toLocaleString()} tuition.`,
    };
  };

  // Sign Agent Contract
  const signAgentContract = (agent: AgentInfo) => {
    soundService.playFanfare();

    if (saveData.player.representation?.agent?.signed) {
      return { success: false, message: 'You already have a signed talent agent. Terminate that contract first.' };
    }

    const contractWeeks = capContractWeeks(agent.contractLengthWeeks); // max 4 years
    const signedAgent: AgentInfo = {
      ...agent,
      signed: true,
      contractLengthWeeks: contractWeeks,
      weeksRemaining: contractWeeks,
      signedWeek: saveData.player.dateWeek,
      signedYear: saveData.player.dateYear,
      lastPitchWeek: 0, offers: [], reports: [],
      commissionPercent: normalizeAgentCommission(agent.commissionPercent),
    };

    const updatedPlayer: Player = {
      ...saveData.player,
      representation: {
        ...saveData.player.representation,
        agent: signedAgent,
      },
    };

    const newInboxMsg: InboxMessage = {
      id: `msg_agent_signed_${Date.now()}`,
      category: 'BUSINESS',
      sender: agent.name,
      senderRole: `${agent.agencyName} Senior Partner`,
      senderAvatar: agent.avatarUrl,
      subject: `WELCOME TO ${agent.agencyName.toUpperCase()}!`,
      body: `It is an honor to represent you in Hollywood. We take a ${agent.commissionPercent}% commission on booked contracts and will pitch you for high-profile film auditions.\n\nCONTRACT TERMS:\n• Length: ${(contractWeeks / 52).toFixed(1)} year(s) (${contractWeeks} weeks)\n• Lead Flow: 1 pitch every ${agent.leadFlowWeeks || 5} week(s)\n• Breach Penalty: $${(agent.breachPenalty || 0).toLocaleString()}`,
      date: `Week ${saveData.player.dateWeek}, ${saveData.player.dateYear}`,
      read: false,
    };

    const agentTimelineEvent = createTimelineEvent(
      saveData.player.dateYear,
      saveData.player.dateWeek,
      'EMPIRE',
      `Contract Signed: ${agent.name}`,
      `Signed exclusive talent representation contract with ${agent.agencyName} (${agent.commissionPercent}% commission, ${(contractWeeks / 52).toFixed(1)} yr contract).`
    );


    updateSave({
      ...saveData,
      player: updatedPlayer,
      inbox: [newInboxMsg, ...saveData.inbox],
      careerTimeline: [agentTimelineEvent, ...(saveData.careerTimeline || [])],
    });

    return {
      success: true,
      message: `Signed exclusive representation contract with ${agent.name} at ${agent.agencyName}!`,
    };
  };

  // Hire a Personal Manager — yearly salary paid UPFRONT for the full contract term
  const hireManager = (manager: ManagerInfo) => {
    soundService.playFanfare();

    if (saveData.player.representation?.manager?.signed) {
      return { success: false, message: 'You already have a signed personal manager. Terminate that contract first.' };
    }

    const contractWeeks = capContractWeeks(manager.contractLengthWeeks); // max 4 years
    // Real managers take 10-15% commission and NO salary — they eat when you eat.
    const yearly = 0;
    const totalCost = 0;

    const updatedPlayer: Player = {
      ...saveData.player,
      money: saveData.player.money - totalCost,
      representation: {
        ...saveData.player.representation,
        manager: {
          ...manager,
          signed: true,
          contractLengthWeeks: contractWeeks,
          weeksRemaining: contractWeeks, offers: [], reports: [],
          signedWeek: saveData.player.dateWeek,
          signedYear: saveData.player.dateYear,
          commissionPercent: normalizeManagerCommission(manager.commissionPercent, manager.tier || 1),
          yearlySalary: 0,
        },
      },
    };

    const newInboxMsg: InboxMessage = {
      id: `msg_manager_signed_${Date.now()}`,
      category: 'BUSINESS',
      sender: manager.name,
      senderRole: `${manager.company} Managing Partner`,
      senderAvatar: manager.avatarUrl,
      subject: `WELCOME TO ${manager.company.toUpperCase()}!`,
      body: `It is an honor to manage your career finances. I negotiated directly with studios on your behalf and will source bankroll, franchise, sponsorship and investing opportunities.\n\nCONTRACT TERMS:\n• Length: ${(contractWeeks / 52).toFixed(1)} year(s) (${contractWeeks} weeks)\n• Commission: ${normalizeManagerCommission(manager.commissionPercent, manager.tier || 1)}% of entertainment income (no salary)\n• Deal Cap: up to $${((manager.dealCap || 0) / 1000000).toFixed(0)}M in sourced deals\n• Breach Penalty: $${(manager.breachPenalty || 0).toLocaleString()}`,
      date: `Week ${saveData.player.dateWeek}, ${saveData.player.dateYear}`,
      read: false,
    };

    const managerTimelineEvent = createTimelineEvent(
      saveData.player.dateYear,
      saveData.player.dateWeek,
      'EMPIRE',
      `Contract Signed: ${manager.name}`,
      `Signed personal management contract with ${manager.company} (${normalizeManagerCommission(manager.commissionPercent, manager.tier || 1)}% commission, no salary, ${(contractWeeks / 52).toFixed(1)} yr term).`
    );


    updateSave({
      ...saveData,
      player: updatedPlayer,
      inbox: [newInboxMsg, ...saveData.inbox],
      careerTimeline: [managerTimelineEvent, ...(saveData.careerTimeline || [])],
    });

    return {
      success: true,
      message: `Signed with ${manager.name} (${manager.company})! ${normalizeManagerCommission(manager.commissionPercent, manager.tier || 1)}% commission, no salary — they earn when you earn.`,
    };
  };

  // Terminate agent or manager — breach fine applies when contract has weeks remaining
  const terminateRepresentation = (kind: 'agent' | 'manager') => {
    const rep = saveData.player.representation || {};
    const current = kind === 'agent' ? rep.agent : rep.manager;
    if (!current?.signed) {
      return { success: false, message: 'No active contract to terminate.' };
    }
    const weeksLeft = current.weeksRemaining || 0;
    const penalty = proratedBreachPenalty(current.breachPenalty || 0, weeksLeft, current.contractLengthWeeks || 52);

    if (saveData.player.money < penalty) {
      return {
        success: false,
        message: `Insufficient funds to break the contract! Breach penalty: $${penalty.toLocaleString()} (${weeksLeft} weeks remaining).`,
      };
    }

    const updatedPlayer: Player = {
      ...saveData.player,
      money: saveData.player.money - penalty,
      representation: {
        ...saveData.player.representation,
        [kind]: undefined,
      },
    };

    const terminationEvent = createTimelineEvent(
      saveData.player.dateYear,
      saveData.player.dateWeek,
      'EMPIRE',
      `Contract Terminated: ${current.name}`,
      penalty > 0
        ? `Terminated ${kind === 'agent' ? 'agent' : 'manager'} contract with ${current.name} early. Paid $${penalty.toLocaleString()} breach penalty (${weeksLeft} weeks remaining).`
        : `Contract with ${current.name} ended at term. No penalty.`
    );

    updateSave({
      ...saveData,
      player: updatedPlayer,
      careerTimeline: [terminationEvent, ...(saveData.careerTimeline || [])],
    });

    return {
      success: true,
      message:
        penalty > 0
          ? `Contract terminated. Paid $${penalty.toLocaleString()} breach penalty.`
          : 'Contract ended cleanly at term. No penalty.',
    };
  };

  // ADVANCE WEEK - Core Loop Progression (End Week System)
  const advanceWeek = () => {
    soundService.playGoldChime();
    setIsProcessingWeek(true);
    let awardNightPending = false;

    try {
      let p = { ...saveData.player };
      // Snapshot for the fan-token price engine (fame momentum this week)
      const fameXpAtWeekStart = p.fameXp;

    // Ensure talents object exists
    if (!p.talents) {
      p.talents = { acting: 0, voice: 0, comedy: 0, drama: 0, action: 0, dancing: 0 };
    } else {
      p.talents = { ...p.talents };
    }

    // 1. Advance Calendar Date by 7 Calendar Days
    const prevYear = p.dateYear;
    const nextWeekRaw = p.dateWeek + 1;
    const dateInfo = formatCalendarDate(nextWeekRaw, p.dateYear);
    const newWeek = dateInfo.week;
    const newYear = dateInfo.year;

    // HAPPY BIRTHDAY: crossing into a new calendar year ages the character
    // by one year (age is set at character creation, default 21).
    let birthdayThisWeek = false;
    if (newYear > prevYear) {
      p.age = (p.age || 21) + 1;
      birthdayThisWeek = true;
    }

    p.dateWeek = newWeek;
    p.dateYear = newYear;

    // 2. Recharge Energy
    const energyRestored = Math.max(0, p.maxEnergy - p.energy);
    let currentEnergy = p.maxEnergy;

    // 3. Centralized Financial & Progression Ledger (Single Source of Truth)
    const startMoney = p.money;
    const startFans = p.fans || 0;
    const startFame = p.fameXp || 0;

    const livingExpense = 0;
    let propertyExpensesThisWeek = 0;
    let vehicleExpensesThisWeek = 0;
    let securityExpensesThisWeek = 0;
    let prRetainerExpensesThisWeek = 0;
    let legalRetainerExpensesThisWeek = 0;
    let writerExpensesThisWeek = 0;
    let advisorExpensesThisWeek = 0;
    let healthExpensesThisWeek = 0;
    let loanRepaymentExpensesThisWeek = 0;

    // Track Weekly Recap Data
    const careerMovies: string[] = [];
    const careerSeries: string[] = [];
    const careerAuditions: string[] = [];
    const careerCastingResults: string[] = [];
    const careerFilmingProgress: string[] = [];
    const careerTraining: string[] = [];

    let salaryEarnedThisWeek = 0;
    const jobPayLinesThisWeek: string[] = []; // visible base+tips breakdowns (2026-12-25)
    let legacyAchievementCashThisWeek = 0;
    let commissionExpensesThisWeek = 0;
    const commissionLedger: Array<{ role: string; name: string; percent: number; amount: number }> = [];
    let royaltiesEarnedThisWeek = 0;
    let residualsEarnedThisWeek = 0;
    let backendEarnedThisWeek = 0;
    let streamingEarnedThisWeek = 0;
    let merchEarnedThisWeek = 0;
    let syndicationEarnedThisWeek = 0;
    let internationalEarnedThisWeek = 0;
    let businessIncomeThisWeek = 0;
    let propertyIncomeThisWeek = 0;
    let fleetIncomeThisWeek = 0;
    let sponsorshipIncomeThisWeek = 0;
    let endorsementIncomeThisWeek = 0;
    let socialYoutubeIncomeThisWeek = 0;
    let savingsInterestThisWeek = 0;
    let boxOfficeWeeklyGrossThisWeek = 0;
    // Real income buckets that land through the weekly reconciliation
    let streamingIncomeThisWeek = 0;
    let studioIncomeThisWeek = 0;
    let hubIncomeThisWeek = 0;
    let interviewFeeIncomeThisWeek = 0;
    let bankrollIncomeThisWeek = 0;
    let acquisitionsIncomeThisWeek = 0;
    let taxesPaidThisWeek = 0;
    let taxFilingAdjustment = 0;

    let fameGainedThisWeek = 0; // RAW pool (courses, awards) — slow-burn scaled once below
    let famePaidThisWeek = 0; // PAID amounts (release fame) — never re-scaled

    const socialPosts: string[] = [];
    const socialTrending: string[] = [];
    const socialReputation: string[] = [];
    let fansGainedThisWeek = 0;

    const worldNews: string[] = [];
    const worldTv: string[] = [];
    const worldRadio: string[] = [];
    const worldStreaming: string[] = [];
    const worldAwards: string[] = [];
    const worldEvents: string[] = [];

    const networkBank: string[] = [];
    const networkSavings: string[] = [];
    const networkProperties: string[] = [];
    const networkVehicles: string[] = [];
    const networkSecurity: string[] = [];
    const networkVault: string[] = [];
    const networkForbes: string[] = [];

    const empireBusinesses: string[] = [];
    const empireHolding: string[] = [];
    const empireElite: string[] = [];
    const empireRealEstate: string[] = [];
    const empireBoard: string[] = [];
    const empireExpansion: string[] = [];

    const repPr: string[] = [];
    const repContracts: string[] = [];
    const repMedia: string[] = [];
    const repBrandDeals: string[] = [];
    const repSponsorships: string[] = [];
    const repLawFirm: string[] = [];

    const nextAuditions: string[] = [];
    const nextPremieres: string[] = [];
    const nextAwardShows: string[] = [];
    const nextDeadlines: string[] = [];
    const nextLaunches: string[] = [];
    const nextPayments: string[] = [];

    const newInboxMessages: InboxMessage[] = [];

    // ------------------------------------------------------------------
    // REPRESENTATION CONTRACT CLOCK (Agents & Managers tick down weekly)
    // ------------------------------------------------------------------
    if (p.representation?.agent?.signed && (p.representation.agent.weeksRemaining ?? 0) > 0) {
      const newWeeks = (p.representation.agent.weeksRemaining || 1) - 1;
      if (newWeeks <= 0) {
        const expiringAgent = p.representation.agent;
        p.representation = { ...p.representation, agent: undefined };
        newInboxMessages.unshift({
          id: `msg_agent_end_${Date.now()}`,
          category: 'BUSINESS',
          sender: expiringAgent.name,
          senderRole: expiringAgent.agencyName,
          senderAvatar: expiringAgent.avatarUrl,
          subject: `CONTRACT COMPLETED: ${expiringAgent.agencyName.toUpperCase()}`,
          body: `Your ${((expiringAgent.contractLengthWeeks || 52) / 52).toFixed(1)}-year contract with ${expiringAgent.name} has reached its term. No penalty. If you want to continue, find a new offer in the Representation hub.`,
          date: dateInfo.fullDateText,
          read: false,
        });
      } else {
        p.representation = {
          ...p.representation,
          agent: { ...p.representation.agent, weeksRemaining: newWeeks },
        };
      }
    }
    if (p.representation?.manager?.signed && (p.representation.manager.weeksRemaining ?? 0) > 0) {
      const newWeeks = (p.representation.manager.weeksRemaining || 1) - 1;
      if (newWeeks <= 0) {
        const expiringMgr = p.representation.manager;
        p.representation = { ...p.representation, manager: undefined };
        newInboxMessages.unshift({
          id: `msg_manager_end_${Date.now()}`,
          category: 'BUSINESS',
          sender: expiringMgr.name,
          senderRole: expiringMgr.company,
          senderAvatar: expiringMgr.avatarUrl,
          subject: `CONTRACT COMPLETED: ${expiringMgr.company.toUpperCase()}`,
          body: `Your management contract with ${expiringMgr.name} has reached its term. No penalty. Visit the Representation hub to sign a new manager if you wish.`,
          date: dateInfo.fullDateText,
          read: false,
        });
      } else {
        p.representation = {
          ...p.representation,
          manager: { ...p.representation.manager, weeksRemaining: newWeeks },
        };
      }
    }

    // Roadmap 4 #8 — agent/manager real weekly work: offers + reports (once)
    {
      const absW = newYear * 52 + newWeek;
      if (p.representation?.agent?.signed) {
        const r = processTeamWeek('agent', p.representation.agent, absW, p.fameXp || 0);
        p.representation = { ...p.representation, agent: r.person };
        r.logs.forEach((l) => repContracts.push(l));
      }
      if (p.representation?.manager?.signed) {
        const r = processTeamWeek('manager', p.representation.manager, absW, p.fameXp || 0);
        p.representation = { ...p.representation, manager: r.person };
        r.logs.forEach((l) => repContracts.push(l));
      }
    }

    // ------------------------------------------------------------------
    // PROCESS ACTIVE JOBS (Roadmap 3 #10 — single payroll, jobsEngine)
    // Pay only for shifts worked with energy available; tips, boss,
    // performance, warnings->fired, 8wk review/promotion, renewal.
    // ------------------------------------------------------------------
    const networkState = NetworkService.loadState(p);
    const activeJobs = networkState.activeJobs || [];
    if (activeJobs.length > 0) {
      const absWeek = newYear * 52 + newWeek;
      const remainingActiveJobs: ActiveJob[] = [];
      for (const job of activeJobs) {
        const r = processJobWeek(job, absWeek, currentEnergy);
        currentEnergy = Math.max(0, currentEnergy - r.energyUsed);
        salaryEarnedThisWeek += r.pay;
        if (r.breakdown) jobPayLinesThisWeek.push(r.breakdown.line);
        fameGainedThisWeek += r.fameXp;
        if (r.pay > 0) {
          if (!networkState.bankAccount) {
            networkState.bankAccount = { checkingBalance: startMoney, savingsBalance: 0, savingsApy: 0.025, businessBalance: 0, investmentBalance: 0, offshoreBalance: 0, offshoreApy: 0.04, activeLoans: [], loanHistory: [], preGeneratedOffers: [], creditScore: 320, bankReputation: 50, reputationRating: 'CCC', transactionHistory: [] } as any;
          }
          networkState.bankAccount.transactionHistory = [{
            id: `tx_job_payroll_${job.id}_w${newWeek}_${Date.now()}`,
            description: `Weekly pay — ${r.breakdown ? r.breakdown.line : `${job.title} (${job.company})`}`,
            amount: r.pay, type: 'INCOME', category: 'Salary', week: newWeek,
          } as TransactionRecord, ...(networkState.bankAccount.transactionHistory || [])];
        }
        for (const log of r.logs) networkBank.push(log);
        if (r.event && r.event !== 'WARNING') {
          newInboxMessages.unshift({
            id: `msg_job_${r.event}_${job.id}_w${newWeek}_${Date.now()}`,
            category: 'BUSINESS', sender: job.bossName || job.company, senderRole: `Boss — ${job.company}`,
            subject: r.event === 'FIRED' ? `Fired: ${job.title}` : r.event === 'PROMOTED' ? `Promoted: ${job.title}` : r.event === 'RENEWED' ? `Contract renewed: ${job.title}` : `Contract complete: ${job.title}`,
            body: r.logs.join('\n'), date: dateInfo.fullDateText, read: false,
          } as any);
        } else if (r.event === 'WARNING') {
          newInboxMessages.unshift({
            id: `msg_job_warn_${job.id}_w${newWeek}_${Date.now()}`,
            category: 'BUSINESS', sender: job.bossName || job.company, senderRole: `Boss — ${job.company}`,
            subject: `Warning at ${job.company}`, body: r.logs.join('\n'),
            date: dateInfo.fullDateText, read: false,
          } as any);
        }
        if (r.history) networkState.jobHistory = [r.history, ...(networkState.jobHistory || [])].slice(0, 30);
        if (r.job) remainingActiveJobs.push(r.job);
      }
      networkState.activeJobs = remainingActiveJobs;
    }

    // Itemized Property — realistic: market-phase appreciation (down too),
    // vacancy/tenant default, repair spikes, mortgage interest/principal.
    {
      const rePhase = EmpireService.getState(p).realEstateMarket?.phase || 'Stable';
      const scandalsNow = RepresentationService.getActiveScandals();
      const sev: ScandalSeverity = scandalsNow.some((sc) => sc.severity === 'CRITICAL')
        ? 'CRITICAL' : scandalsNow.some((sc) => sc.severity === 'MODERATE')
          ? 'MODERATE' : scandalsNow.length > 0 ? 'MINOR' : 'NONE';
      (networkState.properties || []).forEach((prop) => {
        if (!prop.isOwned) return;
        const r = personalPropertyWeek(prop, rePhase, sev);
        prop.price = r.newPrice;
        prop.occupancyRate = r.occupancy;
        if (prop.isMortgaged) {
          prop.mortgageRemaining = r.mortgage.newBalance;
          if (r.mortgage.newBalance <= 0) prop.isMortgaged = false;
        }
        propertyExpensesThisWeek += r.upkeep + r.mortgage.payment;
        propertyIncomeThisWeek += r.rentCollected;
        if (r.rentCollected > 0) networkProperties.push(`Collected $${r.rentCollected.toLocaleString()} rent from ${prop.name} (${r.occupancy}% occupancy)`);
        if (r.mortgage.payment > 0) networkProperties.push(`Mortgage Payment: -$${r.mortgage.payment.toLocaleString()} (${prop.name}, $${r.mortgage.interest.toLocaleString()} interest)`);
        if (r.log) networkProperties.push(`${r.log} (${prop.name})`);
      });
    }

    // Garage & Fleet (Roadmap 3 #12) — processed ONCE here: upkeep,
    // maintenance staff contracts, condition, charter income, and the
    // weekly energy some assets give back for personal use.
    {
      const fleet = processFleetWeek(networkState.vehicles || []);
      networkState.vehicles = fleet.vehicles;
      vehicleExpensesThisWeek += fleet.expenses;
      fleetIncomeThisWeek += fleet.income;
      if (fleet.energyBonus > 0) {
        currentEnergy += fleet.energyBonus;
        networkVehicles.push(`⚡ Fleet gave back +${fleet.energyBonus} energy this week.`);
      }
      networkVehicles.push(...fleet.logs);
    }

    // Itemized Security Packages Detail
    (networkState.securityPackages || []).forEach((sec) => {
      if (sec.isHired && sec.weeklyCost) {
        securityExpensesThisWeek += sec.weeklyCost;
        networkSecurity.push(`Security Detail: -$${sec.weeklyCost.toLocaleString()} (${sec.name})`);
      }
    });

    // Security personnel salaries (real weekly cost, matches UI "$/wk")
    (networkState.securityPersonnel || []).forEach((pers) => {
      if (pers.isHired && pers.weeklySalary) {
        securityExpensesThisWeek += pers.weeklySalary;
        networkSecurity.push(`Security Team: -$${pers.weeklySalary.toLocaleString()} (${pers.name})`);
      }
    });

    // Itemized Bank Loans Repayment & Savings Interest
    if (networkState.bankAccount) {
      if (networkState.bankAccount.savingsBalance > 0) {
        savingsInterestThisWeek = Math.round(networkState.bankAccount.savingsBalance * (networkState.bankAccount.savingsApy / 52));
        if (savingsInterestThisWeek > 0) {
          networkState.bankAccount.savingsBalance += savingsInterestThisWeek;
          networkState.bankAccount.lifetimeInterestEarned = (networkState.bankAccount.lifetimeInterestEarned || 0) + savingsInterestThisWeek;
          networkState.bankAccount.transactionHistory = [{ id: `tx_savint_${newWeek}`, description: 'Savings interest', title: 'Savings interest', amount: savingsInterestThisWeek, type: 'INCOME' as const, category: 'INTEREST', week: newWeek }, ...(networkState.bankAccount.transactionHistory || [])].slice(0, 200);
          networkSavings.push(`Earned $${savingsInterestThisWeek.toLocaleString()} interest on savings balance`);
        }
      }
      const loanProcResult = NetworkService.processWeeklyLoansAndCredit(networkState, p.money, newWeek);
      Object.assign(networkState.bankAccount, loanProcResult.nextState.bankAccount);
      loanRepaymentExpensesThisWeek += loanProcResult.cashDeducted;
      networkBank.push(...loanProcResult.logMessages);
    }

    // Roadmap 10 wealth engine: syndication/security/advisor/estate/reputation
    try {
      const scandalsW = RepresentationService.getActiveScandals();
      const sevW = scandalsW.some((sc) => sc.severity === 'CRITICAL') ? 'CRITICAL' : scandalsW.some((sc) => sc.severity === 'MODERATE') ? 'MODERATE' : scandalsW.length ? 'MINOR' : 'NONE';
      const summaryW = NetworkService.calculateFinancialSummary(networkState, p.money);
      const w = processWealthWeek(networkState, {
        week: newWeek, year: newYear, cash: Math.max(0, p.money), fans: p.fans || 0,
        scandal: sevW as any, netWorth: summaryW.netWorth, weeklyIncome: summaryW.weeklyIncome,
        releasedMovies: saveData.releasedMovies || [],
        childAges: Object.fromEntries((saveData.relationships || []).flatMap((r: any) => (r.children || []).map((c: any) => [c.id, c.age]))),
      }, FINANCIAL_ADVISORS);
      for (const letter of w.inbox || []) newInboxMessages.unshift({
        id: `msg_estate_lawyer_${Date.now()}`, category: 'FINANCE', sender: letter.sender,
        senderRole: 'Family Lawyer', subject: letter.subject, body: letter.body,
        date: dateInfo.fullDateText, read: false, actionRequired: true, dateWeek: newWeek, dateYear: newYear,
      } as InboxMessage);
      if (w.cashDelta >= 0) syndicationEarnedThisWeek += w.cashDelta; else advisorExpensesThisWeek += -w.cashDelta;
      p.fans = Math.max(0, (p.fans || 0) + w.fanDelta);
      if (w.reputationDelta) p.publicReputation = Math.max(0, Math.min(100, (p.publicReputation ?? 50) + w.reputationDelta));
      networkSecurity.push(...w.logs);
      if (networkState.bankAccount && w.txs.length) {
        networkState.bankAccount.transactionHistory = [
          ...w.txs.map((t, i) => ({ id: `tx_wealth_${newWeek}_${i}_${Date.now()}`, description: t.description, amount: Math.abs(t.amount), type: (t.amount >= 0 ? 'INCOME' : 'EXPENSE') as 'INCOME' | 'EXPENSE', category: t.category, week: newWeek })),
          ...(networkState.bankAccount.transactionHistory || []),
        ].slice(0, 200);
      }
    } catch (e) { console.error('wealth engine', e); }

    networkState.lastProcessedWeek = newWeek;
    networkState.lastProcessedYear = newYear;

    NetworkService.saveState(networkState);

    // Process Services (Empire, Representation, Socials, Living World)
    // bestBoxOfficeGross feeds the rivalry War Room: showdown odds compare
    // against the player's best REAL worldwide gross, never a fake number.
    const bestGrossSoFar = saveData.releasedMovies.reduce((mx, m) => Math.max(mx, m.worldwideGross || 0), 0);
    const lifetimeGrossSoFar = saveData.releasedMovies.reduce((sum, m) => sum + (m.worldwideGross || 0), 0);
    const activeScandals = RepresentationService.getActiveScandals();
    const scandalSeverity: ScandalSeverity = activeScandals.some((sc) => sc.severity === 'CRITICAL')
      ? 'CRITICAL'
      : activeScandals.some((sc) => sc.severity === 'MODERATE')
        ? 'MODERATE'
        : activeScandals.length > 0 ? 'MINOR' : 'NONE';
    let activeBrandDealsSoFar = 0;
    try { activeBrandDealsSoFar = (RepresentationService.getState().brandOffers || []).filter((b: any) => b.status === 'ACTIVE').length; } catch { /* no deals yet */ }
    const empireResult = EmpireService.processEndWeek(p, undefined, { bestBoxOfficeGross: bestGrossSoFar, lifetimeBoxOfficeGross: lifetimeGrossSoFar, scandal: scandalSeverity, releasedMovies: saveData.releasedMovies || [], activeBrandDeals: activeBrandDealsSoFar, auditionsCompleted: (saveData.auditions || []).length, bookedRoles: (saveData.bookedProjects || []).length, awardNominations: ((saveData as any).awardHistory || []).filter((r: any) => (r?.nominees || []).some((n: any) => n?.isPlayer)).length });

    // BLACK CARD SOCIETY weekly tick — annual dues + co-investment payouts.
    // All amounts are real and hit the wallet immediately.
    try {
      const societyState = EmpireService.getState();
      ensureSocietyState(societyState);
      const socTick = processSocietyWeek(societyState, newWeek, newYear);
      if (socTick.duesCharged > 0) {
        p.money = Math.max(0, p.money - socTick.duesCharged);
        newInboxMessages.unshift({
          id: `msg_society_dues_${Date.now()}`,
          category: 'FINANCE',
          sender: 'Black Card Society',
          senderRole: 'Memberships Office',
          subject: `🖤 Annual dues charged — $${socTick.duesCharged.toLocaleString()}`,
          body: `Your Black Card Society annual dues have been charged.\n\n• Amount: $${socTick.duesCharged.toLocaleString()}\n• Membership remains active — 140 contacts, the concierge desk and the contracts floor stay open.\n\nSee you at the next event.`,
          date: dateInfo.fullDateText,
          read: false,
          dateWeek: newWeek,
          dateYear: newYear,
        });
      }
      if (socTick.investPayout > 0) {
        p.money += socTick.investPayout;
        socialPosts.push(`🖤 Society investments paid $${socTick.investPayout.toLocaleString()} this week.`);
      }
      for (const expired of socTick.expiredDeals) {
        newInboxMessages.unshift({
          id: `msg_society_mature_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'FINANCE',
          sender: 'Black Card Society',
          senderRole: 'Contracts Desk',
          subject: `Investment matured: ${expired}`,
          body: `"${expired}" has run its full term and paid out its final weekly return. The contract is now closed.\n\nGrow more relationships in the Network to unlock fresh co-investment seats.`,
          date: dateInfo.fullDateText,
          read: false,
          dateWeek: newWeek,
          dateYear: newYear,
        });
      }
      if (societyState.eliteClub.isMember) {
        const bcTick = blackCardWeek(ensureBlackCard(societyState.eliteClub), newYear * 52 + newWeek);
        if (bcTick.wages > 0) { p.money = Math.max(0, p.money - bcTick.wages); socialPosts.push(`🖤 Black Card Society staff wages $${bcTick.wages.toLocaleString()} paid.`); }
        if (bcTick.scandalHit) { p.fans = Math.max(0, Math.floor((p.fans || 0) * 0.98)); }
        socialPosts.push(...bcTick.lines);
      }
      EmpireService.saveState(societyState);
    } catch (e) {
      console.error('Society weekly tick error:', e);
    }

    const repResult = RepresentationService.processEndWeek(p, saveData.bookedProjects, saveData.releasedMovies);
    const socialsResult = SocialsService.processEndWeek(p, saveData);

    // SOCIAL MEDIA HUB WEEKLY PROCESSING (premium, writers, algorithm, creator studio)
    try {
      const hubState = SocialsService.getState();
      const hubResult = processSocialHubWeek(hubState, p, saveData);
      if (hubResult.moneyDelta > 0) hubIncomeThisWeek += hubResult.moneyDelta;
      if (hubResult.messages.length > 0) {
        socialReputation.push(...hubResult.messages);
      }
      SocialsService.saveState(hubState);
    } catch (e) {
      console.error('Error processing social hub week:', e);
    }
    // LIVING WORLD: studios fight for market share weekly, relationships move
    // on your REAL credits (studios you actually work with), and the filming
    // locations catalogue drifts + rotates destinations in and out.
    const playerStudioNames = Array.from(new Set([
      ...(saveData.bookedProjects || []).map((b) => b.studio).filter(Boolean),
      ...(saveData.releasedMovies || []).map((m) => m.studio).filter(Boolean),
    ])) as string[];
    try {
      const exclNotes = ExclusivityService.processWeek(newWeek, newYear);
      if (exclNotes.length > 0) worldNews.push(...exclNotes);
    } catch (e) {
      console.warn('Exclusivity weekly tick error:', e);
    }
    const livingWorldResult = LivingWorldService.advanceWorldWeek(newWeek, newYear, p, playerStudioNames);
    try {
      const locationNews = processFilmingLocationsWeek(newWeek, newYear);
      if (locationNews.length > 0) worldNews.push(...locationNews);
    } catch (e) {
      console.warn('Filming locations weekly tick error:', e);
    }

    if (socialsResult.socialPosts) socialPosts.push(...socialsResult.socialPosts);
    if (socialsResult.socialTrending) socialTrending.push(...socialsResult.socialTrending);
    if (socialsResult.socialReputation) socialReputation.push(...socialsResult.socialReputation);

    // NPC coin-hype tick: crypto personas keep posting about the player's
    // fan token after an airdrop (claims already fired at drop time).
    try {
      const myCoinNow = MarketEngineService.getMyCoinStatus();
      const hypeLines = SocialsService.tickCoinHype(myCoinNow.coin ? {
        pricePct: myCoinNow.coin.change24h,
        rank: myCoinNow.rank,
        holders: myCoinNow.coin.airdropHolders,
      } : undefined);
      socialPosts.push(...hypeLines);
    } catch (e) { console.warn('coin hype tick error:', e); }

    // YT mini-bank payouts that CLEARED this week — credit wallet + inbox.
    // (Tax was already withheld at transfer time; the net is post-tax.)
    // NOTE: arrivals are ALSO accumulated into socialBankPayoutsCredited so
    // the end-of-week money reconciliation (startMoney + net change) can't
    // wipe them out — they must survive as REAL income.
    let socialBankPayoutsCredited = 0;
    const socialPayoutLedger: Array<{ platform: string; net: number; tax: number; gross: number }> = [];
    if ((socialsResult as any).ytPayoutArrivals && (socialsResult as any).ytPayoutArrivals.length > 0) {
      for (const arrival of (socialsResult as any).ytPayoutArrivals) {
        p.money += arrival.net;
        socialBankPayoutsCredited += arrival.net;
        socialPayoutLedger.push({ platform: 'YouTube', net: arrival.net, tax: arrival.tax, gross: arrival.gross });
        newInboxMessages.unshift({
          id: `msg_yt_payout_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'FINANCE',
          sender: 'YouTube Creator Payments',
          senderRole: 'AdSense Payout Desk',
          subject: `💰 YouTube monthly payout cleared — $${arrival.net.toLocaleString()} added to your wallet`,
          body: `Your month-end YouTube payout has cleared.\n\n• Payout: $${arrival.gross.toLocaleString()}\n• Tax withheld (20% creator tax, all platforms): −$${arrival.tax.toLocaleString()}\n• NET CREDITED: $${arrival.net.toLocaleString()}\n• Clearing time: ${arrival.weeks} week${arrival.weeks > 1 ? 's' : ''} from month-end\n\nNext month's ad revenue keeps accruing in your Creator Bank — it pays out automatically at the end of every month.`,
          date: dateInfo.fullDateText,
          read: false,
          dateWeek: newWeek,
          dateYear: newYear,
        });
      }
    }

    // IG mini-bank payouts that CLEARED this week — credit wallet + inbox.
    if ((socialsResult as any).igPayoutArrivals && (socialsResult as any).igPayoutArrivals.length > 0) {
      for (const arrival of (socialsResult as any).igPayoutArrivals) {
        p.money += arrival.net;
        socialBankPayoutsCredited += arrival.net;
        socialPayoutLedger.push({ platform: 'Instagram', net: arrival.net, tax: arrival.tax, gross: arrival.gross });
        newInboxMessages.unshift({
          id: `msg_ig_payout_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'FINANCE',
          sender: 'Instagram Creator Payouts',
          senderRole: 'Creator Bonus Desk',
          subject: `💰 Instagram monthly payout cleared — $${arrival.net.toLocaleString()} added to your wallet`,
          body: `Your month-end Instagram payout has cleared.\n\n• Gross: $${arrival.gross.toLocaleString()}\n• Tax withheld (20% creator tax): −$${arrival.tax.toLocaleString()}\n• NET CREDITED: $${arrival.net.toLocaleString()}\n• Clearing time: ${arrival.weeks} week${arrival.weeks > 1 ? 's' : ''} from month-end\n\nNext month's Creator Bonus revenue keeps accruing in your Gram Bank — it pays out automatically at the end of every month.`,
          date: dateInfo.fullDateText,
          read: false,
          dateWeek: newWeek,
          dateYear: newYear,
        });
      }
    }

    // X mini-bank payouts that CLEARED this week — credit wallet + inbox.
    if ((socialsResult as any).twPayoutArrivals && (socialsResult as any).twPayoutArrivals.length > 0) {
      for (const arrival of (socialsResult as any).twPayoutArrivals) {
        p.money += arrival.net;
        socialBankPayoutsCredited += arrival.net;
        socialPayoutLedger.push({ platform: 'X (Twitter)', net: arrival.net, tax: arrival.tax, gross: arrival.gross });
        newInboxMessages.unshift({
          id: `msg_tw_payout_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'FINANCE',
          sender: 'X Creator Payouts',
          senderRole: 'Ads Revenue Sharing Desk',
          subject: `💰 X monthly payout cleared — $${arrival.net.toLocaleString()} added to your wallet`,
          body: `Your month-end X payout has cleared.\n\n• Gross: $${arrival.gross.toLocaleString()}\n• Tax withheld (20% creator tax): −$${arrival.tax.toLocaleString()}\n• NET CREDITED: $${arrival.net.toLocaleString()}\n• Clearing time: ${arrival.weeks} week${arrival.weeks > 1 ? 's' : ''} from month-end\n\nNext month's ads revenue keeps accruing in your X Bank — it pays out automatically at the end of every month.`,
          date: dateInfo.fullDateText,
          read: false,
          dateWeek: newWeek,
          dateYear: newYear,
        });
      }
    }

    // FB mini-bank payouts cleared — own label/bank line (never X).
    if ((socialsResult as any).fbPayoutArrivals && (socialsResult as any).fbPayoutArrivals.length > 0) {
      for (const arrival of (socialsResult as any).fbPayoutArrivals) {
        p.money += arrival.net;
        socialBankPayoutsCredited += arrival.net;
        socialPayoutLedger.push({ platform: 'Facebook', net: arrival.net, tax: arrival.tax, gross: arrival.gross });
        newInboxMessages.unshift({
          id: `msg_fb_payout_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'FINANCE', sender: 'Facebook Creator Payouts', senderRole: 'In-Stream Ads & Stars Desk',
          subject: `💰 Facebook monthly payout cleared — $${arrival.net.toLocaleString()} added to your wallet`,
          body: `Your month-end Facebook payout has cleared.\n\n• Gross: $${arrival.gross.toLocaleString()}\n• Tax withheld (20% creator tax): −$${arrival.tax.toLocaleString()}\n• NET CREDITED: $${arrival.net.toLocaleString()}\n• Clearing time: ${arrival.weeks} week${arrival.weeks > 1 ? 's' : ''} from month-end\n\nIn-stream ads need 10,000 page followers + 600,000 minutes viewed in 60 days. Stars from live viewers pay into the same Facebook Bank.`,
          date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
        });
      }
    }

    // Telegram mini-bank payouts cleared — own label/bank line (never X).
    if ((socialsResult as any).tgPayoutArrivals && (socialsResult as any).tgPayoutArrivals.length > 0) {
      for (const arrival of (socialsResult as any).tgPayoutArrivals) {
        p.money += arrival.net;
        socialBankPayoutsCredited += arrival.net;
        socialPayoutLedger.push({ platform: 'Telegram', net: arrival.net, tax: arrival.tax, gross: arrival.gross });
        newInboxMessages.unshift({
          id: `msg_tg_payout_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'FINANCE', sender: 'Telegram Creator Payouts', senderRole: 'Stars & Premium Desk',
          subject: `💰 Telegram monthly payout cleared — $${arrival.net.toLocaleString()} added to your wallet`,
          body: `Your month-end Telegram payout has cleared.\n\n• Gross: $${arrival.gross.toLocaleString()}\n• Tax withheld (20% creator tax): −$${arrival.tax.toLocaleString()}\n• NET CREDITED: $${arrival.net.toLocaleString()}\n• Clearing time: ${arrival.weeks} week${arrival.weeks > 1 ? 's' : ''} from month-end\n\nPaid posts unlock at 1,000 channel subscribers, premium tier at 5,000. Stars convert at ~$0.013 each into the Telegram Bank.`,
          date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
        });
      }
    }

    // TikTok mini-bank payouts cleared — own label/bank line (never X).
    if ((socialsResult as any).ttPayoutArrivals && (socialsResult as any).ttPayoutArrivals.length > 0) {
      for (const arrival of (socialsResult as any).ttPayoutArrivals) {
        p.money += arrival.net;
        socialBankPayoutsCredited += arrival.net;
        socialPayoutLedger.push({ platform: 'TikTok', net: arrival.net, tax: arrival.tax, gross: arrival.gross });
        newInboxMessages.unshift({
          id: `msg_tt_payout_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'FINANCE', sender: 'TikTok Creator Payouts', senderRole: 'Creativity Program Desk',
          subject: `💰 TikTok monthly payout cleared — $${arrival.net.toLocaleString()} added to your wallet`,
          body: `Your month-end TikTok payout has cleared.\n\n• Gross: $${arrival.gross.toLocaleString()}\n• Tax withheld (20% creator tax): −$${arrival.tax.toLocaleString()}\n• NET CREDITED: $${arrival.net.toLocaleString()}\n• Clearing time: ${arrival.weeks} week${arrival.weeks > 1 ? 's' : ''} from month-end\n\nCreativity Program needs 10,000 followers + 100,000 views in 30 days, and only 1min+ videos earn at $0.65 RPM into the TikTok Bank.`,
          date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
        });
      }
    }

    // Writer contracts that ran out this week — send formal goodbye to Inbox
    if (socialsResult.expiredWriters && socialsResult.expiredWriters.length > 0) {
      for (const ex of socialsResult.expiredWriters) {
        const platLabel = SocialsService.PLATFORM_LABEL[ex.platform || 'twitter'] || 'social';
        newInboxMessages.unshift({
          id: `msg_writer_expired_${ex.name.replace(/\s+/g, '_')}_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
          category: 'SOCIAL',
          sender: ex.name,
          senderRole: ex.agencyName || 'PR & Ghostwriting Agency',
          senderAvatar: ex.avatar,
          subject: `CONTRACT COMPLETE — ${ex.name} signs off from ${platLabel}`,
          body: `Dear ${p.firstName},\n\nOur ${platLabel} retainer has reached its final week, and per the terms of our agreement, my services for your account conclude today.\n\nIt has been a genuine pleasure shaping your voice on ${platLabel}. The growth we built together doesn't stop here — the audience we activated keeps listening.\n\nIf you'd like to renew, you know where to find me. My calendar fills fast, but former clients always get the first call.\n\nWith respect,\n${ex.name}\n${ex.agencyName || 'Hollywood PR Media Group'}`,
          date: `Week ${newWeek}, ${newYear}`,
          read: false,
          dateWeek: newWeek,
          dateYear: newYear,
        });
      }
    }

    // FOLLOWERS ARE NOT GAME FANS. player.fans grows ONLY from movie
    // releases and award wins; social followers stay on the platforms.
    prRetainerExpensesThisWeek = repResult.prWeeklyCost || 0;
    legalRetainerExpensesThisWeek = repResult.lawWeeklyCost || 0;
    writerExpensesThisWeek = socialsResult.writerWeeklyCost || 0;
    sponsorshipIncomeThisWeek = socialsResult.weeklySponsorshipIncome || 0;
    endorsementIncomeThisWeek = repResult.weeklyEarnings || 0;
    (repResult.commissionLines || []).forEach((l) => { commissionLedger.push(l); commissionExpensesThisWeek += l.amount; });
    if (repResult.fanDelta) fansGainedThisWeek += repResult.fanDelta; // scandal bleed/rally actually persists
    if (repResult.legalCosts) { commissionLedger.push({ role: 'Lawyer', name: 'Lawsuit settlement', percent: 0, amount: repResult.legalCosts }); commissionExpensesThisWeek += repResult.legalCosts; }
    // YT ad revenue now accrues to the Creator Bank (mini-bank inside YouTube)
    // — it reaches the wallet only via transfers that clear in 1-5 weeks.
    socialYoutubeIncomeThisWeek = 0;

    if (prRetainerExpensesThisWeek > 0) repPr.push(`PR Agency Retainer: -$${prRetainerExpensesThisWeek.toLocaleString()}`);
    if (legalRetainerExpensesThisWeek > 0) repLawFirm.push(`Law Firm Retainer: -$${legalRetainerExpensesThisWeek.toLocaleString()}`);
    if (writerExpensesThisWeek > 0) repPr.push(`PR Content Writer: -$${writerExpensesThisWeek.toLocaleString()}`);

    if (livingWorldResult.worldNews && livingWorldResult.worldNews.length > 0) {
      worldNews.push(...livingWorldResult.worldNews);
    }

    // AGENT & MANAGER INBOX PITCHES (they pitch themselves when you're doing well)
    try {
      const repStateNow = RepresentationService.getState();
      if (repStateNow.pendingAgentPitches && repStateNow.pendingAgentPitches.length > 0) {
        repStateNow.pendingAgentPitches.forEach((agentId) => {
          const ag = getAgentById(agentId);
          if (!ag) return;
          newInboxMessages.unshift({
            id: `msg_agent_pitch_offer_${agentId}_${Date.now()}`,
            category: 'BUSINESS',
            sender: ag.name,
            senderRole: `${ag.specialty || 'Talent Agent'} — ${ag.agencyName}`,
            senderAvatar: ag.avatarUrl,
            subject: `${ag.name} (${ag.agencyName}) wants to represent you`,
            body: `${ag.pitchMessage || `Your performance has been turning heads. ${ag.name} at ${ag.agencyName} wants to partner with you.`}\n\nOFFER HIGHLIGHTS:\n• Agent Cut: ${ag.commissionPercent}%\n• Budget Range: up to $${((ag.dealCap || 15000000) / 1000000).toFixed(0)}M\n• Specialty: ${ag.specialty || 'Film'} | Negotiation: +${ag.negotiationBonus || 0}% (agents cap at 10% commission)\n• Lead Flow: 1 lead every ${ag.leadFlowWeeks || 5} weeks\n• Contract: ${((ag.contractLengthWeeks || 52) / 52).toFixed(1)} year(s) | Breach Penalty: $${(ag.breachPenalty || 0).toLocaleString()}\n\nAccept to sign the contract, or reject this offer.`,
            date: dateInfo.fullDateText,
            read: false,
            offerType: 'AGENT',
            offerRefId: ag.id,
            handled: false,
          });
        });
        repStateNow.pendingAgentPitches = [];
        RepresentationService.saveState(repStateNow);
      }
      if (repStateNow.pendingManagerPitches && repStateNow.pendingManagerPitches.length > 0) {
        repStateNow.pendingManagerPitches.forEach((managerId) => {
          const mgr = getManagerById(managerId);
          if (!mgr) return;
          newInboxMessages.unshift({
            id: `msg_manager_pitch_offer_${managerId}_${Date.now()}`,
            category: 'BUSINESS',
            sender: mgr.name,
            senderRole: `${mgr.company}`,
            senderAvatar: mgr.avatarUrl,
            subject: `${mgr.name} (${mgr.company}) wants to manage your career`,
            body: `${mgr.pitchMessage || `${mgr.name} wants to handle your finances and opportunities.`}\n\nOFFER HIGHLIGHTS:\n• Commission: ${normalizeManagerCommission(mgr.commissionPercent, mgr.tier || 1)}% (no salary)\n• Deal Cap: up to $${((mgr.dealCap || 0) / 1000000).toFixed(0)}M sourced\n• Commission on sourced deals: ${mgr.commissionPercent}%\n• Specialty: ${mgr.specialty || 'Financial management'}\n• Contract: ${((mgr.contractLengthWeeks || 52) / 52).toFixed(1)} year(s) | Breach Penalty: $${(mgr.breachPenalty || 0).toLocaleString()}\n\nAccept to sign the contract (commission only), or reject this offer.`,
            date: dateInfo.fullDateText,
            read: false,
            offerType: 'MANAGER',
            offerRefId: mgr.id,
            handled: false,
          });
        });
        repStateNow.pendingManagerPitches = [];
        RepresentationService.saveState(repStateNow);
      }
    } catch (e) {
      console.error('Error draining representation pitches:', e);
    }

    // ACHIEVEMENT REWARDS: cash + XP captured here, paid out at the end of the
    // week AFTER the single-source-of-truth assignment (so nothing gets swallowed)
    let achievementRewardCash = 0;
    let achievementRewardXp = 0;
    if ((empireResult as any).achievementsCash > 0) {
      achievementRewardCash = (empireResult as any).achievementsCash || 0;
      achievementRewardXp = (empireResult as any).achievementsXp || 0;
      // No separate ACHIEVEMENT REWARDS line: the ACHIEVEMENT UNLOCKED line(s)
      // in empire logMessages already show the reward once (2026-12-25).
    }
    // Empire weekly yield is ONE real number covering businesses + commercial
    // real estate + acting academy net. It always counts — owning only a film
    // lot or academy must still pay (previously gated on having an active business).
    businessIncomeThisWeek = empireResult.weeklyCashYield || 0;
    if (empireResult.logMessages && empireResult.logMessages.length > 0) {
      empireBusinesses.push(...empireResult.logMessages);
    }

    if (repResult.notifications && repResult.notifications.length > 0) {
      repPr.push(...repResult.notifications);
    }

    // SCANDAL BREAKING NEWS: a fresh scandal gets a full inbox story so the
    // player always SEES it — not just a cryptic fan-loss line in the recap
    const newScandal = (repResult as any).newScandal as ScandalItem | null | undefined;
    if (newScandal) {
      const sevColor = newScandal.severity === 'CRITICAL' ? '🚨 CRITICAL' : newScandal.severity === 'MODERATE' ? '⚠️ MODERATE' : 'MINOR';
      newInboxMessages.unshift({
        id: `msg_scandal_${newScandal.id}`,
        category: 'CRISIS',
        sender: 'Hollywood Tabloid Circuit',
        senderRole: 'Breaking News Desk',
        senderAvatar: p.avatarUrl,
        subject: `📰 ${sevColor} SCANDAL: ${newScandal.title}`,
        body: `BREAKING COVERAGE\n\n${newScandal.story || newScandal.cause}\n\nSEVERITY: ${newScandal.severity}\nIMMEDIATE REPUTATION DAMAGE: -${newScandal.reputationDamage}\n\nWHILE UNRESOLVED (every week):\n• Fans unfollow (0.6% weekly, 1.5% for CRITICAL)\n• Public Reputation & Trust drain\n${newScandal.severity === 'CRITICAL' ? '• Sponsor payouts PAUSED + casting scores hurt\n' : ''}• Unhandled coverage fades on its own in ${newScandal.severity === 'CRITICAL' ? 6 : newScandal.severity === 'MODERATE' ? 5 : 4} weeks (with a lingering scar)\n\nHOW TO RESPOND:\nOpen Representation → Public Relations and choose a strategy: Lawyers, PR Offensive, Apologize, or Deny & Ride It Out.`,
        date: dateInfo.fullDateText,
        read: false,
      });
    }

    // 4. Process Active Acting School Courses
    const activeCourses = p.activeCourses || [];
    const remainingActiveCourses: ActiveCourse[] = [];
    const completedCourseIds = p.completedCourseIds ? [...p.completedCourseIds] : [];
    const completedCourseRecords = p.completedCourseRecords ? [...p.completedCourseRecords] : [];

    activeCourses.forEach(course => {
      if (currentEnergy >= course.weeklyEnergyCost) {
        currentEnergy -= course.weeklyEnergyCost;
        const updatedWeeks = course.weeksCompleted + 1;

        if (updatedWeeks >= course.totalWeeks) {
          const talentCategory = course.talentReward.talent;
          const currentTalentVal = p.talents[talentCategory] || 0;
          const newTalentVal = Math.min(100, currentTalentVal + course.talentReward.amount);
          p.talents[talentCategory] = newTalentVal;

          // REAL GRADUATION XP: halved course payouts — fame XP scales by
          // talent gain + course length, capped at 60 then cut 50%
          const courseXp = Math.floor(Math.min(60, Math.floor((course.talentReward?.amount || 5) * 3 + (course.totalWeeks || 2) * 5)) * 0.5);
          const courseXpApplied = scaleFameXp(courseXp);
          fameGainedThisWeek += courseXp;

          completedCourseIds.push(course.courseId);
          completedCourseRecords.unshift({
            id: `cmpl_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            courseId: course.courseId,
            name: course.name,
            teacher: course.teacher,
            category: course.category,
            talentReward: course.talentReward,
            completionWeek: newWeek,
            completionYear: newYear,
          });

          careerTraining.push(`GRADUATED: ${course.name} (+${course.talentReward.amount} ${talentCategory.toUpperCase()}, +${courseXpApplied} Fame XP)`);

          newInboxMessages.unshift({
            id: `msg_course_done_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            category: 'TUTORIAL',
            sender: 'Acting Conservatory',
            senderRole: 'Dean of Studies',
            senderAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=150',
            subject: `COURSE GRADUATION: ${course.name}`,
            body: `Congratulations! You have completed "${course.name}" taught by ${course.teacher}.\n\nYour ${talentCategory.toUpperCase()} talent increased by +${course.talentReward.amount}! Current level: ${newTalentVal}/100.\n\nFame XP earned: +${courseXpApplied}`,
            date: dateInfo.fullDateText,
            read: false,
          });
        } else {
          careerTraining.push(`PROGRESS: ${course.name} - Week ${updatedWeeks}/${course.totalWeeks}`);
          remainingActiveCourses.push({
            ...course,
            weeksCompleted: updatedWeeks,
            isPaused: false,
          });
        }
      } else {
        careerTraining.push(`PAUSED: ${course.name} (Requires ${course.weeklyEnergyCost} Energy)`);
        remainingActiveCourses.push({
          ...course,
          isPaused: true,
        });

        newInboxMessages.unshift({
          id: `msg_course_pause_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'TUTORIAL',
          sender: 'School Registrar',
          senderRole: 'Academic Office',
          senderAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=150',
          subject: `COURSE PAUSED: ${course.name}`,
          body: `Due to insufficient energy this week (${course.weeklyEnergyCost} Energy required), progress on "${course.name}" has been paused. Course will resume when energy is available.`,
          date: dateInfo.fullDateText,
          read: false,
        });
      }
    });

    p = {
      ...p,
      dateWeek: newWeek,
      dateYear: newYear,
      energy: currentEnergy,
      activeCourses: remainingActiveCourses,
      completedCourseIds,
      completedCourseRecords,
      availableSchoolCourses: generateWeeklyCourses(
        completedCourseIds,
        (p.activeCourses || []).map((c: any) => c.courseId)
      ),
    };

    // 5. Process Auditions
    const remainingAuditions: AuditionApplication[] = [];
    const newBookings: BookedProject[] = [...saveData.bookedProjects];
    const newTimelineEvents: TimelineEvent[] = [];

    saveData.auditions.forEach(aud => {
      const nextWeeks = aud.weeksRemaining - 1;
      if (nextWeeks <= 0) {
        const avgTalent = (p.talents.acting + p.talents.voice + p.talents.comedy + p.talents.drama + p.talents.action + p.talents.dancing) / 6;
        // HIDDEN COURSE TRACKER: every completed course at the Acting Conservatory
        // raises your casting chances. No training = roles are genuinely hard
        // (medium difficulty). The more courses you complete, the more roles open up.
        const coursesAttended = Math.max(
          p.completedCourseRecords?.length || 0,
          p.completedCourseIds?.length || 0
        );
        const courseBonus = Math.min(25, coursesAttended * 5);
        let score = p.talents.acting * 0.4 + avgTalent * 0.35 + (p.fameXp / 100) + courseBonus;
        if (p.isUnionMember) score += 15;
        score += p.leadRolesCount * 5;
        if (p.representation?.agent?.signed) score += 12;
        if (aud.agentPitched) score += 15; // Agent-submitted auditions carry agency weight
        if (RepresentationService.hasActiveCriticalScandal()) score -= 25; // Active CRITICAL scandal hurts casting

        let requiredScore = 15;
        // MEDIUM-HARD AT EVERY TIER: even Support/Minor roles demand real
        // craft now — new players win some, lose many, and grind up.
        if (aud.roleType === 'Lead') requiredScore = 34;
        else if (aud.roleType === 'Principal') requiredScore = 30;
        else if (aud.roleType === 'Support') requiredScore = 24;
        else requiredScore = 18; // Minor/Cameo still needs an actual performance

        // Real pipeline: submission -> shortlist -> callback -> offer vs named rivals.
        // A rival who outscores you books the role. Reasons cite actual scores.
        const rivalPool = [
          { name: 'Jonas Merek', acting: 62, fameXp: 900, fit: 64 }, { name: 'Sasha Lane', acting: 71, fameXp: 1600, fit: 70 },
          { name: 'Devon Cole', acting: 55, fameXp: 420, fit: 58 }, { name: 'Mira Vasquez', acting: 78, fameXp: 2400, fit: 74 },
          { name: 'Elliot Shaw', acting: 48, fameXp: 210, fit: 52 }, { name: 'Priya Nandi', acting: 66, fameXp: 1100, fit: 68 },
        ];
        const rivals = rivalPool.filter((_, i) => (String(aud.projectId).charCodeAt(0) + i) % 2 === 0).slice(0, 3);
        const pipeline = evaluateSubmission(
          { name: `${p.firstName} ${p.lastName}`, acting: p.talents.acting, talents: { [aud.genre || 'Drama']: Math.max(p.talents.drama, p.talents.comedy) }, fameXp: p.fameXp || 0, union: p.isUnionMember, quote: (p as any).quote, pastRoles: saveData.releasedMovies.map((m) => ({ genre: m.genre || '', roleType: m.roleType, gross: m.worldwideGross, budget: m.budget })) },
          { id: aud.projectId, title: aud.movieTitle, genre: aud.genre || 'Drama', budget: aud.budget || 5000000, roleType: aud.roleType, shootStartWeek: newWeek, shootWeeks: aud.filmingWeeks, industryDelta: castingIndustryDelta(loadIndustryState(), aud.genre || 'Drama', p.fameXp || 0) + memoryCastingDelta(loadMemoryState(), newWeek, newYear).delta, industryNote: `Industry cycle + town memory bend this casting. ${memoryCastingDelta(loadMemoryState(), newWeek, newYear).note}` },
          rivals,
          p.representation?.agent?.signed ? { name: p.representation.agent.name, tier: (p as any).representation?.agent?.tier || 2, negotiationBonus: (p.representation.agent as any).negotiationBonus || 0, leadFlow: 50 } : null,
          newWeek * 31 + String(aud.projectId).length
        );
        const isAccepted = pipeline.playerOffer && !RepresentationService.hasActiveCriticalScandal();
        (aud as any)._pipelineReasons = pipeline.reasons;
        (aud as any)._pipelineWinner = pipeline.winner;
        // PRODUCTION HUB CAP: max 3 active productions (3 movies, or 2 movies + 1 series),
        // and only ONE series at a time. If the hub is full, the studio moves on.
        const activeProds = newBookings.filter(
          (b) => !b.isFilmingComplete && (b.status || '') !== 'Pending Negotiation'
        );
        const isSeriesRole = aud.category === 'TV Series' || (aud as any).isTvSeries === true;
        const seriesInProd = activeProds.some((b) => b.isTvSeries || b.category === 'TV Series');
        const hubFull = activeProds.length >= 3;
        const blockedReason = hubFull
          ? `Your Production Hub is full (${activeProds.length}/3) \u2014 you can't start another project until one wraps.`
          : isSeriesRole && seriesInProd
            ? 'A series is already in production \u2014 only one series can film at a time.'
            : null;
        const studioName = aud.studio || 'Paramount Pictures';
        const directorName = aud.director || 'Denis Villeneuve';

        if (isAccepted) {
          if (blockedReason) {
            // QUEUE, don't lose it (Peter): signed role waits for a hub slot.
            newBookings.push({
              id: `book_q_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
              projectId: aud.projectId, movieTitle: aud.movieTitle, posterUrl: aud.posterUrl,
              roleType: aud.roleType, salary: aud.salary, totalFilmingWeeks: aud.filmingWeeks,
              weeksRemaining: aud.filmingWeeks, isFilmingComplete: false, studio: studioName,
              director: directorName, category: aud.category, isTvSeries: (aud as any).isTvSeries,
              genre: aud.genre, budget: aud.budget, backendPercent: aud.backendPercent,
              profitSharePercent: aud.profitSharePercent, boxOfficeBonus: aud.boxOfficeBonus,
              status: 'Queued' as any,
              productionLog: [{ week: newWeek, year: newYear, stage: 'Queued', eventText: `Signed! Waiting in the Production Hub queue — ${blockedReason}`, type: 'info' as const }],
            } as BookedProject);
            careerCastingResults.push(`QUEUED: '${aud.movieTitle}' (${aud.roleType}) signed — waiting for a Production Hub slot (max 3 active).`);
            newInboxMessages.unshift({
              id: `msg_hub_queue_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
              category: 'CAREER',
              sender: `${studioName} Casting`,
              senderRole: 'Production Scheduling Office',
              senderAvatar: aud.posterUrl,
              subject: `⏳ SIGNED & QUEUED: ${aud.movieTitle} (${aud.roleType})`,
              body: `You booked it — but your Production Hub is at capacity (max 3 active, sequels and series included).\n\n${blockedReason}\n\n"${aud.movieTitle}" is signed and WAITING in your queue. It starts automatically when a slot frees — or abandon another production in the Production Hub to start it sooner.`,
              date: dateInfo.fullDateText,
              read: false,
            });
          } else {
          // 39 DIFFERENT ACCEPTANCE REASONS - not repetitive
          const acceptancePool = [
            `• Outstanding acting performance during audition screen tests (Acting score: ${p.talents.acting}/100)`,
            `• Strong agency endorsement from ${p.representation?.agent?.agencyName || p.representation?.agent?.name || 'Agent'}`,
            `• Verified SAG-AFTRA union member in good standing`,
            `• Proven lead performance track record (${p.leadRolesCount} lead film(s) completed)`,
            `• High public popularity and fan engagement (${p.fameXp} Fame XP)`,
            `• Director ${directorName} specifically selected your tape for the character profile`,
            `• Excellent cast chemistry demonstrated during table reads`,
            `• Exceptional emotional range displayed in the dramatic monologue`,
            `• Natural charisma and screen presence captivated the casting panel`,
            `• Precise comedic timing that elevated the entire scene`,
            `• Authentic accent work that brought the character to life`,
            `• Powerful physical transformation that embodied the role completely`,
            `• Improvisational brilliance that added unexpected depth`,
            `• Previous collaboration with Director ${directorName} proved invaluable`,
            `• Method approach that deeply resonated with the script's themes`,
            `• Versatility shown across multiple genres in your portfolio`,
            `• Strong social media following that guarantees audience draw (${p.fans.toLocaleString()} fans)`,
            `• Critical acclaim from your last feature (Critic score: ${p.talents.drama}/100)`,
            `• Action sequence mastery that secured the stunt-heavy role`,
            `• Voice modulation and diction that perfectly suited the character`,
            `• Collaborative spirit that impressed the entire production team`,
            `• Professionalism and punctuality noted during callback sessions`,
            `• Unique interpretation that offered a fresh take on the character`,
            `• Chemistry with co-star ${aud.studio} ensemble was undeniable`,
            `• Box office track record that de-risked the studio's investment`,
            `• Award buzz from previous festival circuit performances`,
            `• Dedicated preparation - 6 weeks of dialect coaching paid off`,
            `• Risk-taking performance that dared to be vulnerable`,
            `• Technical precision in hitting marks while staying emotionally present`,
            `• Generational talent that reminded the panel of classic Hollywood`,
            `• Cultural authenticity that honored the character's background`,
            `• Dynamic range from subtle intimacy to explosive intensity`,
            `• Leadership on set that elevated the entire cast's performance`,
            `• Innovative character choices that surprised even the writer`,
            `• Consistent excellence across all three audition rounds`,
            `• Raw vulnerability that made the casting director tear up`,
            `• Magnetic energy that filled the audition room instantly`,
            `• Storytelling instinct that connected deeply with the narrative`,
            `• Fearless commitment to the character's most challenging scenes`,
          ];
          const selectionReasons: string[] = [...(((aud as any)._pipelineReasons as string[]) || []).slice(0, 3)];
          // Pick 2-3 unique reasons from pool based on player stats
          const poolForPlayer = [...acceptancePool];
          // Prioritize stat-based reasons first
          if (p.talents.acting >= 50) selectionReasons.push(poolForPlayer[0]);
          if (p.representation?.agent?.signed) selectionReasons.push(poolForPlayer[1]);
          if (p.isUnionMember) selectionReasons.push(poolForPlayer[2]);
          if (p.leadRolesCount > 0) selectionReasons.push(poolForPlayer[3]);
          if (p.fameXp >= 100) selectionReasons.push(poolForPlayer[4]);
          // Fill up to 3 unique reasons from remaining pool
          while (selectionReasons.length < 3) {
            const idx = Math.floor(Math.random() * poolForPlayer.length);
            const reason = poolForPlayer[idx];
            if (!selectionReasons.includes(reason)) {
              selectionReasons.push(reason);
            }
            poolForPlayer.splice(idx, 1);
            if (poolForPlayer.length === 0) break;
          }
          // Ensure 2-3 reasons, trim to 3 max for readability
          if (selectionReasons.length > 3) selectionReasons.splice(3);

          const acceptedBody = `OFFICIAL CASTING ACCEPTANCE NOTICE\n\nMovie: ${aud.movieTitle}\nRole: ${aud.roleType}\nStudio: ${studioName}\nDirector: ${directorName}\nSalary: $${aud.salary.toLocaleString()}\nFilming Date: Starts Next Week (Duration: ${aud.filmingWeeks} weeks)\n\nSELECTION REASONS:\n${selectionReasons.join('\n')}\n\nCongratulations! Production starts next week. View your Booking tab to prepare for filming.`;

          careerCastingResults.push(`ACCEPTED: Cast as ${aud.roleType} in '${aud.movieTitle}' ($${aud.salary.toLocaleString()})`);

          newInboxMessages.unshift({
            id: `msg_cast_acc_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            category: 'CAREER',
            sender: `${studioName} Casting`,
            senderRole: 'Executive Casting Director',
            senderAvatar: aud.posterUrl,
            subject: `AUDITION ACCEPTED: ${aud.movieTitle} (${aud.roleType})`,
            body: acceptedBody,
            date: dateInfo.fullDateText,
            read: false,
          });

          // ---- EXCLUSIVITY: brand partners, streaming locks, breach penalties ----
          // Deterministic partner from the project id (no random fake data):
          // some films carry a brand integration deal that locks the category.
          const PARTNER_BRANDS: Array<{ brandName: string; category: LockCategory }> = [
            { brandName: 'Nike', category: 'Athletics' },
            { brandName: 'Adidas', category: 'Athletics' },
            { brandName: 'Coca-Cola', category: 'Beverage' },
            { brandName: 'Pepsi', category: 'Beverage' },
            { brandName: 'Apple', category: 'Tech' },
            { brandName: 'Samsung', category: 'Tech' },
            { brandName: 'BMW', category: 'Automotive' },
            { brandName: 'Mercedes-Benz', category: 'Automotive' },
            { brandName: 'LVMH', category: 'Fashion' },
            { brandName: 'Chanel', category: 'Fashion' },
            { brandName: 'Rolex', category: 'Luxury Watch' },
            { brandName: "L'Oreal", category: 'Beauty' },
          ];
          const idHash = String(aud.projectId || aud.movieTitle).split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
          const hasPartner = idHash % 100 < 35; // ~35% of projects carry a partner
          const partner = hasPartner ? PARTNER_BRANDS[idHash % PARTNER_BRANDS.length] : null;
          const isSeriesBooking = aud.category === 'TV Series' || (aud as any).isTvSeries === true;

          // BREACH CHECK: taking conflicting work breaks active clauses - real penalties
          const activeClauses = ExclusivityService.activeClauses(newWeek, newYear);
          const terminateLinked = (dealId: string) => {
            try {
              const repState = RepresentationService.getState();
              const idx = repState.brandOffers.findIndex((o) => o.id === dealId);
              if (idx >= 0) {
                repState.brandOffers[idx] = { ...repState.brandOffers[idx], status: 'TERMINATED' as any, weeksRemaining: 0 };
                RepresentationService.saveState(repState);
              }
            } catch {}
          };
          for (const clause of activeClauses) {
            const streamingBreach = isSeriesBooking && clause.source === 'STREAMING_SERIES';
            const partnerBreach = !!partner && clause.category === partner.category && clause.brandName !== partner.brandName;
            if (streamingBreach || partnerBreach) {
              const res = ExclusivityService.applyBreach(
                clause,
                `${isSeriesBooking ? 'another streaming series' : 'a rival-partnered film'}: "${aud.movieTitle}"`,
                p,
                terminateLinked
              );
              newInboxMessages.unshift({
                id: `msg_breach_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                category: 'LEGAL',
                sender: `${clause.brandName} Legal Department`,
                senderRole: 'Contracts & Litigation',
                senderAvatar: aud.posterUrl,
                subject: `CONTRACT BREACH: Exclusivity violation — $${res.penaltyPaid.toLocaleString()} penalty`,
                body: res.message,
                date: dateInfo.fullDateText,
                read: false,
              });
              careerCastingResults.push(`EXCLUSIVITY BREACH: broke ${clause.brandName} clause by booking "${aud.movieTitle}" — $${res.penaltyPaid.toLocaleString()} penalty, reputation hit.`);
            }
          }

          // RECORD NEW CLAUSES for this booking
          if (isSeriesBooking) {
            ExclusivityService.recordClause({
              source: 'STREAMING_SERIES',
              brandName: (aud as any).networkName || 'The Streamer',
              category: 'Streaming',
              startWeek: newWeek,
              startYear: newYear,
              durationWeeks: aud.filmingWeeks + 12, // season lock: filming + first-run window
              dealFee: aud.salary,
              description: `Streaming series lock: "${aud.movieTitle}" (season exclusivity, no other streaming series)`,
            });
          }
          if (partner) {
            ExclusivityService.recordClause({
              source: 'MOVIE_PARTNER',
              brandName: partner.brandName,
              category: partner.category,
              startWeek: newWeek,
              startYear: newYear,
              durationWeeks: aud.filmingWeeks + 15, // filming + theatrical run
              dealFee: Math.floor(aud.salary / 2),
              description: `Brand integration: ${partner.brandName} (${partner.category}) partnered on "${aud.movieTitle}"`,
            });
          }

          newBookings.push({
            id: `book_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            projectId: aud.projectId,
            movieTitle: aud.movieTitle,
            brandPartner: partner || undefined,
            posterUrl: aud.posterUrl,
            roleType: aud.roleType,
            salary: aud.salary,
            totalFilmingWeeks: aud.filmingWeeks,
            weeksRemaining: aud.filmingWeeks,
            isFilmingComplete: false,
            studio: studioName,
            director: directorName,
            agentPitched: aud.agentPitched,
            category: aud.category,
            isTvSeries: (aud as any).isTvSeries,
            genre: aud.genre,
            budget: aud.budget,
            backendPercent: aud.backendPercent,
            profitSharePercent: aud.profitSharePercent,
            boxOfficeBonus: aud.boxOfficeBonus,
          });

          newTimelineEvents.push({
            id: `tl_role_acc_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            year: newYear,
            week: newWeek,
            category: 'ROLE',
            title: `Role Accepted: ${aud.movieTitle}`,
            description: `Cast as ${aud.roleType} in "${aud.movieTitle}" under ${studioName}. Contract value: $${aud.salary.toLocaleString()}.`,
          });
          }
        } else {
          // 39 DIFFERENT REJECTION REASONS - not repetitive
          const rejectionPool = [
            `• Another actor demonstrated higher technical acting precision and emotional depth.`,
            `• Studio executives required higher Fame visibility (${p.fameXp} Fame XP) for foreign pre-sales.`,
            `• The production prioritized SAG-AFTRA union members for principal lead contracts.`,
            `• The director preferred a candidate with more completed feature film experience.`,
            `• Another candidate showed stronger chemistry with the lead ensemble during screen tests.`,
            `• Casting directors adjusted the character profile to fit an older performer.`,
            `• Production underwent script revisions altering the age bracket for this character.`,
            `• Competition was exceptionally fierce with over 200 talent submissions.`,
            `• Another actor previously worked with Director ${directorName} on an acclaimed project.`,
            `• Vocal projection did not carry the required authority for the role's key monologue.`,
            `• Physicality and movement work felt less grounded than the selected actor's.`,
            `• Emotional recall in the climactic scene lacked the necessary vulnerability.`,
            `• The studio's international distribution partner requested a more recognizable international profile.`,
            `• Your interpretation, while strong, diverged from the director's core vision for the character.`,
            `• Another performer had an existing chemistry with the already-cast lead.`,
            `• The role required fluency in a dialect that the selected actor possessed natively.`,
            `• Age range was narrowed by two years during final casting calibration.`,
            `• Height and on-camera pairing with the co-lead favored a different physicality.`,
            `• The producers opted for an actor with a larger social media footprint for marketing.`,
            `• Your recent project created a scheduling conflict with the film's revised shoot dates.`,
            `• The selected actor's previous box office draw de-risked the financing.`,
            `• The casting panel felt another actor's comedic timing was more precise for the material.`,
            `• The director sought a more understated, internalized approach to the role.`,
            `• Another candidate's chemistry read with the female lead was described as electric.`,
            `• The studio's sensitivity reader flagged a different lived experience as a better fit.`,
            `• Your audition, while compelling, was felt to be slightly too theatrical for the naturalistic tone.`,
            `• The role's stunt requirements favored an actor with a martial arts background.`,
            `• The writers' room re-centered the character's arc around a different age and background.`,
            `• The selected actor's agent leveraged a package deal that included a sought-after director.`,
            `• The panel noted another actor's eye-line and camera awareness was more precise.`,
            `• The film's financiers requested an actor with pre-existing brand endorsement ties.`,
            `• Your strong performance was ultimately deemed too similar to your last released role.`,
            `• The director wanted a performer who could play the character's 10-year age span more convincingly.`,
            `• Another actor's improvisation in the final round added a memorable moment that secured the role.`,
            `• The studio's test screening of your chemistry read scored lower than the selected actor's.`,
            `• The role's musical performance element favored a trained vocalist.`,
            `• The selected actor's previous collaboration with the cinematographer created instant visual rapport.`,
            `• Your availability for the extensive rehearsal period was more limited than the chosen actor's.`,
            `• The casting associate noted the selected actor's subtle micro-expressions were more cinematic.`,
          ];
          const guidancePool = [
            `• Improve Acting: Enroll in Acting Conservatory courses to raise your Acting score.`,
            `• Increase Fame: Focus on social media, public appearances, and media interviews.`,
            `• Strengthen Reputation: Complete more principal roles to qualify for SAG-AFTRA membership.`,
            `• Complete More Movies: Build your portfolio with Callboard indie and supporting roles.`,
            `• Build Your Portfolio: Continue applying to roles that match your current talent level.`,
            `• Improve Acting: Take specialized voice, comedy, or drama classes to stand out.`,
            `• Expand Range: Audition for diverse genres to showcase versatility.`,
            `• Network Actively: Attend industry mixers and secure a strong agent.`,
            `• Refine Craft: Hire a dialect coach for accent-heavy roles.`,
            `• Physical Training: Take action and stunt workshops for physically demanding parts.`,
            `• Study Film: Analyze award-winning performances in similar roles.`,
            `• Seek Feedback: Request detailed notes from casting directors after rejections.`,
            `• Build Credits: Start with commercial and web series to gain on-set experience.`,
            `• Develop Persona: Cultivate a distinct public image that casting remembers.`,
            `• Master Audition Technique: Practice cold reads and self-tape quality.`,
          ];
          const rejectionFeedback: string[] = [...(((aud as any)._pipelineReasons as string[]) || []).map((r) => `• ${r}`)];
          const playerGuidance: string[] = [];
          // THE TRAINING KEY: when the course tracker is low, the rejection
          // tells the player exactly what unlocks bigger roles (real data).
          if (coursesAttended < 4 && (aud.roleType === 'Principal' || aud.roleType === 'Lead')) {
            playerGuidance.unshift(
              `• TRAINING KEY: You've completed ${coursesAttended} course${coursesAttended === 1 ? '' : 's'} so far. Principal & Lead roles need more Conservatory training — every completed course directly boosts your casting chances.`
            );
          }
          // Pick 2-3 unique rejection reasons from pool
          const tempPool = [...rejectionPool];
          // Prioritize stat-based first
          if (p.talents.acting < 50) {
            rejectionFeedback.push(tempPool[0]);
            playerGuidance.push(guidancePool[0]);
          }
          if (p.fameXp < 150 && aud.roleType === 'Lead') {
            rejectionFeedback.push(tempPool[1]);
            playerGuidance.push(guidancePool[1]);
          }
          if (!p.isUnionMember && aud.roleType === 'Lead') {
            rejectionFeedback.push(tempPool[2]);
            playerGuidance.push(guidancePool[2]);
          }
          if (p.moviesCompleted < 2) {
            rejectionFeedback.push(tempPool[3]);
            playerGuidance.push(guidancePool[3]);
          }
          while (rejectionFeedback.length < 2) {
            const idx = Math.floor(Math.random() * tempPool.length);
            const reason = tempPool[idx];
            if (!rejectionFeedback.includes(reason)) {
              rejectionFeedback.push(reason);
            }
          }
          if (rejectionFeedback.length > 3) rejectionFeedback.splice(3);
          while (playerGuidance.length < 2) {
            const idx = Math.floor(Math.random() * guidancePool.length);
            const g = guidancePool[idx];
            if (!playerGuidance.includes(g)) playerGuidance.push(g);
          }
          if (playerGuidance.length > 3) playerGuidance.splice(3);

          const rejectedBody = `CASTING DIRECTOR FEEDBACK\n\nMovie: ${aud.movieTitle}\nRole: ${aud.roleType}\nStudio: ${studioName}\n\nDECISION: REJECTED\n\nCasting Director Feedback:\n${rejectionFeedback.join('\n')}\n\nPLAYER GUIDANCE:\n${playerGuidance.join('\n')}\n\nThank you for auditioning. Keep honing your craft!`;

          careerCastingResults.push(`REJECTED: Audition for '${aud.movieTitle}' (${aud.roleType})`);

          newInboxMessages.unshift({
            id: `msg_cast_rej_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            category: 'CAREER',
            sender: `${studioName} Casting`,
            senderRole: 'Casting Office',
            senderAvatar: aud.posterUrl,
            subject: `Casting Feedback: ${aud.movieTitle}`,
            body: rejectedBody,
            date: dateInfo.fullDateText,
            read: false,
          });

          newTimelineEvents.push({
            id: `tl_role_rej_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            year: newYear,
            week: newWeek,
            category: 'ROLE',
            title: `Audition Decision: ${aud.movieTitle}`,
            description: `Passed over for the ${aud.roleType} role in "${aud.movieTitle}". Casting feedback delivered to Inbox.`,
          });
        }
      } else {
        let status = aud.status;
        if (nextWeeks <= 2) status = 'Decision Pending';
        else if (nextWeeks <= 5) status = 'Callback';
        else if (nextWeeks <= 10) status = 'Casting';

        careerAuditions.push(`PENDING AUDITION: '${aud.movieTitle}' (${aud.roleType}) - ${nextWeeks} weeks until decision (still in progress, not rejected)`);
        if (nextWeeks === 1) {
          nextAuditions.push(`Decision due next week for '${aud.movieTitle}' (${aud.roleType})`);
        }

        remainingAuditions.push({
          ...aud,
          weeksRemaining: nextWeeks,
          status,
        });
      }
    });


    // 5b. AGENT AUTO-SUBMIT — cadence/volume/specialty from the real desk.
    const signedAgent = p.representation?.agent;
    if (signedAgent?.signed && (signedAgent.weeksRemaining ?? 0) > 0) {
      const appliedIds = new Set(remainingAuditions.map((a) => a.projectId));
      const plan = agentPitchPlan(
        signedAgent,
        saveData.callboard.map((c: any) => ({ id: c.id, title: c.title, roleType: c.roleType, salary: c.salary, genre: c.genre, category: c.category, budget: c.budget })),
        p.dateWeek,
        appliedIds,
      );
      if (plan.due) {
        plan.picks.forEach((pick) => {
          const proj: any = saveData.callboard.find((c: any) => c.id === pick.id);
          if (!proj) return;
          remainingAuditions.unshift({
            id: `aud_agent_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            projectId: proj.id, movieTitle: proj.title, posterUrl: proj.posterUrl,
            roleType: proj.roleType, salary: proj.salary, filmingWeeks: proj.filmingWeeks,
            weeksRemaining: proj.decisionTimeWeeks, status: 'Waiting',
            appliedWeek: p.dateWeek, appliedYear: p.dateYear,
            studio: proj.studio, director: proj.director, agentPitched: true,
          } as AuditionApplication);
          newInboxMessages.unshift({
            id: `msg_agent_pitch_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            category: 'CAREER', sender: signedAgent.name,
            senderRole: signedAgent.specialty || 'Talent Agent', senderAvatar: signedAgent.avatarUrl,
            subject: `🎯 AGENT SUBMISSION: ${proj.title} (${proj.roleType})`,
            body: `${signedAgent.name} (${signedAgent.agencyName}, ${signedAgent.specialty || 'talent'}) submitted you for the ${proj.roleType} role in "${proj.title}" (${proj.studio || 'Studio'}). Matched to their desk; no energy spent. Agent commission is capped at 10% if you book it.`,
            date: dateInfo.fullDateText, read: false,
          });
          careerAuditions.push(`🎯 AGENT SUBMISSION: ${signedAgent.name} submitted you for '${proj.title}' (${proj.roleType})`);
        });
        p.representation = { ...p.representation, agent: { ...signedAgent, lastPitchWeek: p.dateWeek } };
      }
      if (p.dateWeek % 4 === 0) {
        const radioMsgs = scheduleRadioInterview(p);
        radioMsgs.forEach((m) => newInboxMessages.unshift({
          ...m, id: `msg_rad_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'MEDIA', sender: signedAgent.name, senderRole: signedAgent.agencyName,
          senderAvatar: signedAgent.avatarUrl,
        }));
      }
    }

    // 5c. TEAM REVIEW — drop risk / poaching / conflicts / affordability,
    // from real films and real retainers. Monthly, not spammy.
    if (p.dateWeek % 4 === 0 && (p.representation?.agent?.signed || p.representation?.manager?.signed)) {
      try {
        const repStateTeam = RepresentationService.getState();
        const recent = [...saveData.releasedMovies].slice(0, 3).map((m: any) => ({
          title: m.movieTitle, gross: m.worldwideGross || 0, budget: m.budget || 1500000,
        }));
        const lastBookingWeek = Math.max(0, ...saveData.bookedProjects.map((b: any) => b.appliedWeek || 0));
        const events = weeklyTeamReview({
          fameXp: p.fameXp || 0, recentFilms: recent,
          weeksSinceBooking: saveData.bookedProjects.length ? Math.max(0, p.dateWeek - lastBookingWeek) : 52,
          agentTier: p.representation?.agent?.tier, agentName: p.representation?.agent?.name,
          agentSpecialty: p.representation?.agent?.specialty,
          managerName: p.representation?.manager?.name, managerSpecialty: p.representation?.manager?.specialty,
          scandalSeverity: repStateTeam.pr.scandals.some((sc) => !sc.resolved && sc.severity === 'CRITICAL') ? 'CRITICAL' : 'NONE',
          hasPublicist: repStateTeam.pr.hiredAgencyTier !== 'None',
          hasLawyer: repStateTeam.lawFirm.hiredFirmTier !== 'None',
          money: p.money || 0,
          weeklyRetainers: (repStateTeam.pr.weeklyRetainerFee || 0) + (repStateTeam.lawFirm.weeklyRetainerFee || 0),
          weeklyIncome: 0,
        }, repSeededRng(`team-${p.dateYear}-${p.dateWeek}`));
        events.forEach((ev) => {
          if (ev.kind === 'DROPPED' && p.representation?.agent) {
            p.representation = { ...p.representation, agent: undefined };
          }
          newInboxMessages.unshift({
            id: `msg_team_${ev.kind}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            category: 'BUSINESS', sender: 'Your Team', senderRole: 'Representation',
            subject: ev.kind === 'DROPPED' ? '⚠️ Your agent dropped you' : ev.kind === 'POACH' ? '👀 A bigger agency is circling' : ev.kind === 'CONFLICT' ? '⚔️ Team conflict' : ev.kind === 'AFFORDABILITY' ? '💸 Team costs warning' : '🧭 Team advice',
            body: ev.text, date: dateInfo.fullDateText, read: false,
          });
          repContracts.push(ev.text);
        });
      } catch (e) { console.warn('team review error', e); }
    }

    // 6. Process Booked Projects Through Multi-Stage Pipeline
    const updatedBookedProjects: BookedProject[] = [];
    const newReleasedMovies: ReleasedMovie[] = [...saveData.releasedMovies];

    // THEATRICAL RELEASE EXECUTION — runs when a movie's Release window
    // expires (max 20 weeks). Computes the real box office debut from
    // player stats, pays out, creates the ReleasedMovie, fires the news.
    const executeTheatricalRelease = (book: BookedProject, hypeAtRelease: number): void => {
      const baseBudget = book.budget || 1500000;
      const actingTalent = p.talents?.acting || 10;
      const dramaTalent = p.talents?.drama || 10;

      // Star Rating % (0% to 100%) based on real player stats & guild status
      const starRatingPct = Math.min(100, Math.max(10, Math.round(
        (actingTalent * 0.35) + (dramaTalent * 0.30) + ((p.fameXp || 0) / 10) + (p.isUnionMember ? 15 : 0) + (p.leadRolesCount * 4)
      )));

      // Realistic scaling: low rating (<50%) -> low multiplier, high rating (70%+) -> high multiplier
      const performanceMultiplier = starRatingPct >= 70
        ? (1.2 + (starRatingPct - 70) * 0.04)
        : (0.35 + (starRatingPct / 100) * 0.65);

      // STAR-POWER SCALING (SLOW BURN): sub-linear — fame's draw grows at
      // square-root pace (4x fame = 2x power, not 4x). Deterministic curve.
      const fameVal = p.fameXp || 0;
      const fameMult = Math.min(25, 1 + Math.sqrt(fameVal / 1000) * 0.5);
      const baseOpening = Math.max(1500000, Math.floor(
        (baseBudget * 0.16 * performanceMultiplier) + (hypeAtRelease * 8000 * (starRatingPct / 100)) + (Math.sqrt(fameVal) * 100000)
      ));
      const audienceRating = Math.min(100, Math.max(25, Math.floor(35 + (actingTalent * 0.4) + (starRatingPct * 0.25) + Math.random() * 10)));
      const criticRating = Math.min(100, Math.max(20, Math.floor(30 + (dramaTalent * 0.45) + (starRatingPct * 0.25) + Math.random() * 12)));
      // Weekly run: gross earned week by week, never pre-seeded. Week 1 only at debut.
      const paSpend = Math.floor(baseBudget * (baseBudget >= 80000000 ? 0.65 : baseBudget >= 20000000 ? 0.5 : 0.35));
      const runState = advanceRunWeek(createRun({
        id: book.id, title: book.movieTitle, budget: baseBudget, paSpend,
        genre: book.genre || 'Drama', studioPower: 75,
        awareness: Math.min(96, 18 + hypeAtRelease * 0.55 + Math.sqrt(fameVal) * 0.9),
        firstChoice: Math.min(92, 12 + starRatingPct * 0.65),
        cinemaScore: audienceRating, criticRating, audienceRating,
        fanRush: Math.min(1, (book.isFranchise ? 0.62 : 0.38) + RepresentationService.fanClubPresaleBoost() / 100), franchise: !!book.isFranchise,
        releaseWeek: newWeek, releaseYear: newYear,
        backendPercent: book.backendPercent || book.profitSharePercent || 0,
        platformRelease: baseBudget < 8000000,
      }, newWeek * 131 + book.movieTitle.length));
      const openingGross = runState.opening.actuals;
      const domesticGross = runState.cumulativeDomestic;
      const worldwideGross = runState.cumulativeWorldwide;

      // RELEASE FAME (paid tiers, by opening performance vs budget +
      // ratings — final gross is not known at debut). Sequels/seasons
      // DIVIDE by installment number: Part 2 pays 1/2, Part 3 pays 1/3...
      // the fame curve must come from NEW stories, not re-releases.
      const currentPart = book.franchisePart || 1;
      const currentSeason = book.tvSeason || 1;
      const isTv = book.isTvSeries || book.category === 'TV Series';
      const installmentNo = isTv ? currentSeason : currentPart;
      const releaseFame = releaseFameXpPaid({
        roleType: book.roleType, budget: baseBudget, openingGross,
        criticRating, audienceRating, installmentNo,
      });
      famePaidThisWeek += releaseFame;

      const newReleasedMovie: ReleasedMovie = {
        id: `rel_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        movieTitle: book.movieTitle,
        posterUrl: book.posterUrl,
        roleType: book.roleType,
        category: book.category,
        playerEarnings: book.salary,
        openingWeekendGross: openingGross,
        domesticGross,
        worldwideGross,
        audienceRating,
        criticRating,
        boxOfficePosition: 1,
        weeksInCinemas: 1,
        awardsWon: 0,
        awardsNominated: 0,
        inCinemas: true,
        studio: book.studio || 'Universal Pictures',
        director: book.director || 'Denis Villeneuve',
        genre: book.genre || 'Drama',
        sequelCheckWeeks: 0,
        // Studios don't rush franchise calls: 12–20 weeks of watching the run
        sequelEligibleAfter: 12 + Math.floor(Math.random() * 9),
        sequelOffered: false,
        sequelTarget: baseBudget + paSpend,
        budget: book.budget || baseBudget,
        backendPercent: book.backendPercent,
        profitSharePercent: book.profitSharePercent,
        boxOfficeBonus: book.boxOfficeBonus,
        paSpend,
        screens: runState.screens,
        perScreenAverage: runState.pta,
        weeklyLog: runState.weeklyLog,
        runStatus: runState.status,
        releaseWeek: newWeek,
        releaseYear: newYear,
        isFranchise: book.isFranchise || currentPart > 1,
        franchisePart: currentPart,
        isTvSeries: isTv,
        tvSeason: currentSeason,
        isSequel: currentPart > 1 || currentSeason > 1,
        parentMovieTitle: book.parentMovieTitle || book.movieTitle,
      };

      (newReleasedMovie as any).runState = runState;
      newReleasedMovies.unshift(newReleasedMovie);

      careerMovies.push(`THEATRICAL DEBUT: '${book.movieTitle}' opened at $${(openingGross / 1000000).toFixed(1)}M Box Office! (Star Rating: ${starRatingPct}%)`);
      careerTraining.push(`🌟 +${releaseFame} Fame XP - Theatrical Release of '${book.movieTitle}'`);

      newTimelineEvents.push({
        id: `tl_rel_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        year: newYear,
        week: newWeek,
        category: 'RELEASE',
        title: `Theatrical Debut: ${book.movieTitle}`,
        description: `"${book.movieTitle}" completed production and debuted in theaters with an opening gross of $${(openingGross / 1000000).toFixed(1)}M. Star Rating: ${starRatingPct}%. Contract salary: $${book.salary.toLocaleString()}.`,
      });

      newInboxMessages.unshift({
        id: `msg_theatrical_debut_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        category: 'CAREER',
        sender: `${book.studio || 'Studio'} Distribution`,
        senderRole: 'VP Theatrical Distribution',
        senderAvatar: book.posterUrl,
        subject: `THEATRICAL DEBUT: "${book.movieTitle}" Opens at $${(openingGross / 1000000).toFixed(1)}M!`,
        body: `THEATRICAL DEBUT REPORT\n\nMovie: "${book.movieTitle}"\nRole: ${book.roleType}\nStudio: ${book.studio || 'Studio'}\nDirector: ${book.director || 'Director'}\n\nBOX OFFICE OPENING RESULTS:\n• Star Track Record: ${starRatingPct}%\n• Opening Weekend Gross: $${openingGross.toLocaleString()}\n• Tracking: $${(runState.opening.trackingLow/1e6).toFixed(1)}M-$${(runState.opening.trackingHigh/1e6).toFixed(1)}M · Previews: $${(runState.opening.previews/1e6).toFixed(1)}M · CinemaScore: ${runState.opening.cinemaScore}\n• Screens: ${runState.screens.toLocaleString()} · Per-screen: $${runState.pta.toLocaleString()}\n• Earned so far (week 1): $${worldwideGross.toLocaleString()} worldwide — the run earns weekly for up to 20 weeks, flops get pulled\n• Rotten Tomatoes Audience: ${audienceRating}%\n• Rotten Tomatoes Critics: ${criticRating}%\n\nYour salary of $${book.salary.toLocaleString()} has been fully paid. Residuals will accrue weekly in your IMDb Releases tab!`,
        date: dateInfo.fullDateText,
        read: false,
      });

      // Trigger Breaking Hollywood Insider Article
      try {
        HollywoodInsiderService.onMovieReleased(newReleasedMovie.movieTitle, newReleasedMovie.studio || 'The studio', newReleasedMovie.budget || 0, newWeek, newYear);
      } catch (e) {
        console.error('Error triggering Hollywood Insider release article:', e);
      }
    };

    newBookings.forEach(book => {
      let stage = book.status || 'Pre-Production';
      let stageWeeks = book.stageWeeksRemaining !== undefined ? book.stageWeeksRemaining : 1;
      let filmingWeeks = book.weeksRemaining;
      let logs = book.productionLog ? [...book.productionLog] : [];
      let hype = book.hypeScore || 40;

      if (stage === 'Completed' || stage === 'Released') {
        // Movie is already released/completed, remove from active production hub!
        return;
      }

      if (stage === 'Pending Negotiation' || (stage as string) === 'Queued') {
        // Offers wait for signature; queued work waits for a free hub slot (max 3)
        updatedBookedProjects.push(book);
        return;
      }

      // 1. PRE-PRODUCTION STAGE
      if (stage === 'Contract Signed' || stage === 'Pre-Production') {
        stageWeeks -= 1;
        if (stageWeeks <= 0) {
          stage = 'Filming';
          stageWeeks = book.totalFilmingWeeks;
          filmingWeeks = book.totalFilmingWeeks;
          logs.unshift({
            week: newWeek,
            year: newYear,
            stage: 'Filming',
            eventText: `Pre-production wrapped! Principal photography officially commenced at ${book.location || 'Stage 4 Soundstages'}.`,
            type: 'milestone',
          });
          careerFilmingProgress.push(`STARTED FILMING: '${book.movieTitle}' (${book.roleType})`);
        } else {
          logs.unshift({
            week: newWeek,
            year: newYear,
            stage: 'Pre-Production',
            eventText: `Table reads, camera tests, and costume fittings ongoing (${stageWeeks} weeks remaining in pre-prod).`,
            type: 'info',
          });
        }
      }

      // 1.5 RELEASE WINDOW STAGE (max 20 weeks) — marketing & dating before debut
      else if (stage === 'Release') {
        stageWeeks -= 1;
        hype = Math.min(100, hype + 2); // campaign builds weekly
        if (stageWeeks <= 0) {
          // RELEASE WINDOW EXPIRED → full theatrical debut pipeline
          logs.unshift({
            week: newWeek,
            year: newYear,
            stage: 'Release',
            eventText: `Release window closed — "${book.movieTitle}" debuts worldwide THIS WEEK!`,
            type: 'milestone',
          });
          executeTheatricalRelease(book, hype);
          // Movie is completed & released — do not push back into updatedBookedProjects
          return;
        }
        logs.unshift({
          week: newWeek,
          year: newYear,
          stage: 'Release',
          eventText: `Release campaign running — trailers, press tour prep and exhibitor deals (${stageWeeks} week${stageWeeks === 1 ? '' : 's'} to debut).`,
          type: 'info',
        });
        careerFilmingProgress.push(`RELEASE WINDOW: '${book.movieTitle}' — ${stageWeeks} week${stageWeeks === 1 ? '' : 's'} to debut`);
      }

      // 2. FILMING STAGE
      else if (stage === 'Filming') {
        filmingWeeks -= 1;
        // Random Filming Event (35% probability per week)
        if (Math.random() < 0.35) {
          const events = [
            { text: `Actor Injury on set! Production delayed by +1 week.`, delay: 1, type: 'delay' as const },
            { text: `Weather delay at filming location! +1 week added to shooting schedule.`, delay: 1, type: 'delay' as const },
            { text: `Director approved additional $5M budget for visual effects!`, delay: 0, type: 'success' as const },
            { text: `Exceptional cast chemistry during climax scene! Quality & hype boosted.`, delay: 0, type: 'success' as const, hypeBoost: 15 },
            { text: `Efficient production crew wrapped schedule 1 week early!`, delay: -1, type: 'milestone' as const },
            { text: `Studio requested pick-up shots for key dialogue sequence (+1 week).`, delay: 1, type: 'warning' as const },
          ];
          const ev = events[Math.floor(Math.random() * events.length)];
          filmingWeeks = Math.max(1, filmingWeeks + ev.delay);
          if (ev.hypeBoost) hype += ev.hypeBoost;

          logs.unshift({
            week: newWeek,
            year: newYear,
            stage: 'Filming',
            eventText: ev.text,
            type: ev.type,
          });
        }

        if (filmingWeeks <= 0) {
          // Wrapped filming! Automatic Immediate Theatrical Box Office Debut
          // REAL COMMISSIONS: agent takes % of acting salaries; manager takes % of franchise/sequel deals he packaged
          const grossSalary = book.salary;
          const lawStateNow = RepresentationService.getState();
          const split = commissionSplit(grossSalary, {
            agent: p.representation?.agent?.signed ? p.representation.agent : null,
            manager: p.representation?.manager?.signed ? p.representation.manager : null,
            lawyer: lawStateNow.lawFirm.hiredFirmTier !== 'None' ? { name: lawStateNow.lawFirm.hiredFirmTier } : null,
          });
          const agentCommission = split.lines.find((l) => l.role === 'Agent')?.amount || 0;
          const managerCommission = split.lines.find((l) => l.role === 'Manager')?.amount || 0;
          const lawyerCommission = split.lines.find((l) => l.role === 'Lawyer')?.amount || 0;
          split.lines.forEach((l) => { commissionLedger.push(l); commissionExpensesThisWeek += l.amount; });
          if (p.representation?.manager?.signed && managerCommission > 0) {
            p.representation.manager.totalCommissionEarned = (p.representation.manager.totalCommissionEarned || 0) + managerCommission;
          }
          const netPay = split.net;
          salaryEarnedThisWeek += grossSalary; // gross income; commissions are expense bank lines
          // INBOX SALARY DEPOSIT NOTIFICATION - so player sees payment clearly (user request: "get paid but don't see it")
          const commissionLines = [
            agentCommission > 0 ? `\n• Agent Commission (${p.representation?.agent?.name}, ${p.representation?.agent?.commissionPercent}%): -$${agentCommission.toLocaleString()}` : '',
            managerCommission > 0 ? `\n• Manager Commission (${p.representation?.manager?.name}, ${normalizeManagerCommission(p.representation?.manager?.commissionPercent)}%): -$${managerCommission.toLocaleString()}` : '',
            lawyerCommission > 0 ? `\n• Entertainment Lawyer (${lawStateNow.lawFirm.hiredFirmTier}, 5%): -$${lawyerCommission.toLocaleString()}` : '',
            split.stackWarning ? `\n⚠️ ${split.stackWarning}` : '',
          ].filter(Boolean).join('');
          newInboxMessages.unshift({
            id: `msg_salary_deposit_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            category: 'FINANCE',
            sender: `${book.studio || 'Studio'} Payroll`,
            senderRole: 'Production Finance Dept',
            senderAvatar: book.posterUrl,
            subject: `💰 SALARY DEPOSITED: $${netPay.toLocaleString()} for "${book.movieTitle}"`,
            body: `PAYROLL CONFIRMATION\n\nMovie: "${book.movieTitle}"\nRole: ${book.roleType}\nStudio: ${book.studio || 'Studio'}\n\nGross Contract Salary: $${grossSalary.toLocaleString()}${commissionLines}\n\nNET DEPOSIT: $${netPay.toLocaleString()} has been deposited directly to your Century Bank checking account.\n\nThis payment is reflected in your Weekly Recap → FINANCE tab as "Film/TV Salary".\n\nNext: Box office residuals and backend will accrue weekly while the film is in theaters!`,
            date: dateInfo.fullDateText,
            read: false,
          });
          // Also push to WeeklyRecap finance visibility
          careerMovies.push(`💰 SALARY PAID: $${netPay.toLocaleString()} (net of commissions) for '${book.movieTitle}' (${book.roleType})`);
          p.moviesCompleted += 1;
          if (book.roleType === 'Lead') p.leadRolesCount += 1;
          else if (book.roleType === 'Principal') p.principalRolesCount += 1;

          // WRAPPED FILMING → RELEASE WINDOW (max 20 weeks): the film enters
          // the studio's release calendar (festivals, marketing, dating)
          // before its theatrical debut. Bigger budgets wait longer.
          const releaseWindow = Math.min(20, 6 + Math.floor((book.budget || 1500000) / 20000000));
          stage = 'Release';
          stageWeeks = releaseWindow;
          hype = Math.min(100, hype + 8);
          logs.unshift({
            week: newWeek,
            year: newYear,
            stage: 'Release',
            eventText: `Filming wrapped! "${book.movieTitle}" enters its RELEASE window — ${releaseWindow} weeks of marketing, festival buzz and theater dating before the worldwide debut (max 20 weeks).`,
            type: 'milestone',
          });
          careerFilmingProgress.push(`WRAPPED: '${book.movieTitle}' — release window opens (${releaseWindow} weeks to debut)`);
        } else {
          logs.unshift({
            week: newWeek,
            year: newYear,
            stage: 'Filming',
            eventText: `Shooting week completed (${filmingWeeks} filming weeks remaining).`,
            type: 'info',
          });
          careerFilmingProgress.push(`FILMING: '${book.movieTitle}' - ${filmingWeeks} weeks left`);
        }
      }

      updatedBookedProjects.push({
        ...book,
        status: stage,
        stageWeeksRemaining: stageWeeks,
        weeksRemaining: filmingWeeks,
        hypeScore: hype,
        productionLog: logs,
        boostedThisTurn: false,
        // INVISIBLE PRODUCTION TICKER: +1 real week per END WEEK, no manual clicks needed
        productionWeeksCompleted: (book.productionWeeksCompleted || 0) + 1,
      });
    });

    // QUEUE PROMOTION: a wrapped/released production frees a slot (max 3)
    {
      const promo = promoteQueue(updatedBookedProjects);
      if (promo.promoted.length) {
        updatedBookedProjects.length = 0;
        updatedBookedProjects.push(...promo.list);
        promo.promoted.forEach((title) => {
          careerFilmingProgress.push(`🎬 QUEUE: '${title}' started — a Production Hub slot freed.`);
          newInboxMessages.unshift({
            id: `msg_queue_start_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            category: 'CAREER', sender: 'Production Hub', senderRole: 'Scheduling Office',
            subject: `🎬 NOW FILMING FROM QUEUE: ${title}`,
            body: `A Production Hub slot freed, so "${title}" has officially started pre-production. Your slate stays at max 3 active productions.`,
            date: dateInfo.fullDateText, read: false,
          });
        });
      }
    }

    // 7. Box Office Engine Weekly Processing
    const boState = BoxOfficeEngineService.processEndWeek(newWeek, newYear, newReleasedMovies, (genres) => boxOfficeIndustryMultiplier(loadIndustryState(), genres));

    // Trigger Hollywood Insider weekly box office trade report
    if (boState.items && boState.items.length > 0) {
      const topItem = boState.items[0];
      if (topItem && topItem.weeklyGross > 0) {
        try {
          HollywoodInsiderService.onBoxOfficeWeeklyResults(
            topItem.title,
            topItem.weeklyGross,
            topItem.studio || 'Hollywood Major',
            newWeek,
            newYear
          );
        } catch (e) {
          console.error('Error generating Hollywood Insider box office report:', e);
        }
      }
    }

    // Trigger Hollywood Insider weekly trade news tick — REAL events only
    try {
      HollywoodInsiderService.processWeeklyNewsTick(newWeek, newYear, p, {
        releasedMovies: newReleasedMovies,
        bookedProjects: updatedBookedProjects,
        relationships: saveData.relationships,
      });
    } catch (e) {
      console.error('Error processing Hollywood Insider weekly news tick:', e);
    }

    // 7b. AWARDS SEASON — twelve bodies on their own calendar. Every week
    // snapshots real contenders, fires nomination mornings (with snubs)
    // and ceremonies; consequences move quote/trust/fans/fame for real.
    let awardsTrophies: TrophyItem[] = [];
    let awardsRecords: AwardRecord[] = [];
    let awardsSeasonNext: AwardsSeasonState = ensureAwardsState(saveData.awardsSeason, {
      playerName: `${p.firstName} ${p.lastName}`,
      history: saveData.awardHistory || [],
      trophies: saveData.trophies || [],
    });
    try {
      const awardsResult = AwardsService.processAwardsWeek({
        week: newWeek, year: newYear, player: p,
        releasedMovies: newReleasedMovies,
        season: saveData.awardsSeason,
        trophies: saveData.trophies || [],
        history: saveData.awardHistory || [],
        socialFollowers: getSocialFollowers(),
      });
      awardsSeasonNext = awardsResult.season;
      awardsTrophies = awardsResult.newTrophies;
      awardsRecords = awardsResult.newRecords;
      awardsResult.newInboxMessages.forEach((msg) => newInboxMessages.unshift(msg));
      awardsResult.headlines.forEach((h) => {
        worldAwards.push(h);
        if (h.includes('SNUBBED') || h.includes('Fan war')) socialTrending.push(h);
      });
      awardsResult.nominationMornings.forEach((m) => {
        nextAwardShows.push(`${m.ceremonyName} — ceremony in 2 weeks`);
      });
      // Fame enters the weekly pool raw and is slow-burn scaled ONCE below.
      fameGainedThisWeek += awardsResult.fameGained;
      if (awardsResult.fanGained > 0) fansGainedThisWeek += awardsResult.fanGained;
      p.awardsWon = (p.awardsWon || 0) + awardsResult.awardsWonDelta;
      if (awardsResult.quoteDeltaPct) {
        const baseQuote = p.quote || defaultQuoteFor({
          name: `${p.firstName} ${p.lastName}`,
          acting: p.talents?.acting || 0, fameXp: p.fameXp || 0,
        });
        p.quote = Math.max(500, Math.round(baseQuote * (1 + awardsResult.quoteDeltaPct / 100)));
      }
      if (awardsResult.trustDelta) {
        p.industryRespect = Math.max(0, Math.min(100, (p.industryRespect ?? 50) + awardsResult.trustDelta));
      }
      if (awardsResult.billing) p.awardBilling = awardsResult.billing;
      if (awardsResult.sequelLeverage) {
        p.sequelLeverage = (p.sequelLeverage || 0) + awardsResult.sequelLeverage;
      }
      // Merge per-film nomination/win counts back before the gross mapping.
      for (const updated of awardsResult.updatedReleasedMovies) {
        const target = newReleasedMovies.find((m) => m.id === updated.id);
        if (target) {
          target.awardsWon = updated.awardsWon;
          target.awardsNominated = updated.awardsNominated;
          target.streamingRevenue = updated.streamingRevenue;
        }
      }
      if (awardsResult.ceremonyData) {
        setAwardCeremonyData(awardsResult.ceremonyData);
        awardNightPending = true;
      }
    } catch (e) {
      console.error('Error processing awards season:', e);
    }
    const updatedReleasedMovies = newReleasedMovies.map((movie) => {
      // Find matching item in Box Office simulation chart or active releases
      const chartItem = boState.items.find(
        (i) => i.playerMovieId === movie.id || i.id === `player_bo_${movie.id}` || i.title === movie.movieTitle
      );

      if (chartItem) {
        const addedGross = chartItem.weeklyGross || 0;

        // Calculate Realistic Hollywood Royalty Model
        const royaltyBreakdown = RoyaltyEngineService.calculateWeeklyRoyalty(movie, chartItem);

        residualsEarnedThisWeek += royaltyBreakdown.residuals;
        backendEarnedThisWeek += royaltyBreakdown.backend;
        streamingEarnedThisWeek += royaltyBreakdown.streamingRoyalties;
        merchEarnedThisWeek += royaltyBreakdown.merchandiseRoyalties;
        syndicationEarnedThisWeek += royaltyBreakdown.syndicationRoyalties;
        internationalEarnedThisWeek += royaltyBreakdown.internationalRoyalties;

        // Backend audit: studio statements short participations by ~8%;
        // your lawyer recovers a share of the shortfall, the rest is lost.
        // Agent/manager commission applies to backend+residuals (real).
        {
          const lawTierNow = RepresentationService.getState().lawFirm.hiredFirmTier;
          const shortfall = Math.floor((royaltyBreakdown.backend || 0) * 0.08);
          const audit = backendAudit(shortfall, lawTierNow);
          const commissionable = (royaltyBreakdown.backend || 0) + (royaltyBreakdown.residuals || 0);
          const rSplit = commissionSplit(commissionable, {
            agent: p.representation?.agent?.signed ? p.representation.agent : null,
            manager: p.representation?.manager?.signed ? p.representation.manager : null,
            lawyer: null, // lawyer already took 5% at deal papering; audit is retainer work
          });
          rSplit.lines.forEach((l) => { commissionLedger.push(l); commissionExpensesThisWeek += l.amount; });
          royaltiesEarnedThisWeek += royaltyBreakdown.totalGrossRoyalties - audit.lost;
          if (audit.recovered > 0) repLawFirm.push(`Backend audit recovered $${audit.recovered.toLocaleString()} of $${shortfall.toLocaleString()} studio shortfall on '${movie.movieTitle}'.`);
          else if (shortfall > 0 && lawTierNow === 'None') repLawFirm.push(`Studio shorted backend by $${shortfall.toLocaleString()} on '${movie.movieTitle}' — no lawyer, no audit, money lost.`);
        }

        if (movie.inCinemas && addedGross > 0) {
          boxOfficeWeeklyGrossThisWeek += addedGross;

          // Rebalanced Realistic Weekly Fan Growth
          let newFans = 0;
          if (addedGross > 100000000) {
            newFans = Math.floor(8000 + Math.random() * 15000); // Record-breaking phenomenon
          } else if (addedGross > 35000000) {
            newFans = Math.floor(2500 + Math.random() * 4500); // Blockbuster
          } else if (addedGross > 12000000) {
            newFans = Math.floor(600 + Math.random() * 1200); // Hit
          } else if (addedGross > 2000000) {
            newFans = Math.floor(150 + Math.random() * 350); // Average
          } else {
            newFans = Math.floor(20 + Math.random() * 80); // Flop / Niche
          }
          if (newFans > 0) fansGainedThisWeek += newFans;

          careerMovies.push(
            `BOX OFFICE: '${movie.movieTitle}' grossed +$${addedGross.toLocaleString()} (Rank #${chartItem.currentRank})`
          );
        }

        const nextWeeks = chartItem.weeksReleased || movie.weeksInCinemas + 1;
        const nextInCinemas = nextWeeks >= PLAYER_MAX_WEEKS ? false : (chartItem.inTheaters ?? movie.inCinemas);

        const currentWorldwide = movie.worldwideGross || movie.boxOfficeGross || 0;
        const currentDomestic = movie.domesticGross || 0;
        const chartWorldwide = chartItem.worldwideGross || 0;
        const chartDomestic = chartItem.domesticGross || 0;

        // Cap movie lifetime gross at $5 Billion
        const MAX_CAP = 5000000000;
        const finalWorldwide = Math.min(MAX_CAP, Math.max(currentWorldwide, chartWorldwide));
        const finalDomestic = Math.min(MAX_CAP * 0.45, Math.max(currentDomestic, chartDomestic));
        const finalInternational = Math.max(0, finalWorldwide - finalDomestic);

        // Theatrical conclusion report fires the week the movie ACTUALLY leaves
        // theaters — floor death or the 15-week cap, whichever comes first
        if (movie.inCinemas && !nextInCinemas) {
          newInboxMessages.unshift({
            id: `msg_theatrical_end_${movie.id}_${Date.now()}`,
            category: 'CAREER',
            sender: `${movie.studio || 'Studio'} Distribution`,
            senderRole: 'VP Theatrical Distribution',
            senderAvatar: movie.posterUrl,
            subject: `THEATRICAL RUN CONCLUDED: "${movie.movieTitle}"`,
            body: `THEATRICAL RUN CONCLUSION REPORT\n\nMovie: "${movie.movieTitle}"\nRole: ${movie.roleType}\n\nAfter a run of ${nextWeeks} weeks in cinemas, "${movie.movieTitle}" has officially concluded its theatrical exhibition run!\n\nFINAL BOX OFFICE TOTALS:\n• Lifetime Worldwide Gross: $${(finalWorldwide / 1000000).toFixed(1)}M\n• Domestic Box Office: $${(finalDomestic / 1000000).toFixed(1)}M\n• International Box Office: $${(finalInternational / 1000000).toFixed(1)}M\n• Final Rotten Tomatoes Rating: ${movie.audienceRating}%\n\nThe feature has now transitioned into permanent home streaming, digital licensing, and syndication catalogs. Weekly residuals and streaming royalties will continue to accrue automatically in your IMDb Releases tab!`,
            date: dateInfo.fullDateText,
            read: false,
          });
        }

        if (movie.inCinemas && !nextInCinemas && (chartItem as any).runState) {
          const cons = runConsequences((chartItem as any).runState);
          (p as any).quote = flopQuoteDecay({ name: `${p.firstName} ${p.lastName}`, acting: p.talents?.acting || 0, fameXp: p.fameXp || 0, quote: (p as any).quote }, finalWorldwide, movie.budget || 1500000);
          careerMovies.push(`RUN VERDICT: '${movie.movieTitle}' ${cons.verdict} — quote ${cons.quoteChangePct >= 0 ? '+' : ''}${cons.quoteChangePct}%, studio trust ${cons.studioTrustDelta >= 0 ? '+' : ''}${cons.studioTrustDelta}${cons.offerDroughtWeeks ? `, offer drought ${cons.offerDroughtWeeks}w` : ''}`);
        }
        return {
          ...movie,
          weeksInCinemas: nextWeeks,
          weeklyGross: chartItem.weeklyGross || 0,
          screens: (chartItem as any).screens,
          perScreenAverage: (chartItem as any).perScreenAverage,
          admissions: (chartItem as any).admissions,
          breakevenPct: (chartItem as any).breakevenPct,
          weeklyLog: (chartItem as any).weeklyLog,
          runStatus: (chartItem as any).runStatus,
          runState: (chartItem as any).runState,
          domesticGross: finalDomestic,
          internationalGross: finalInternational,
          worldwideGross: finalWorldwide,
          boxOfficeGross: finalWorldwide,
          boxOfficePosition: chartItem.currentRank || movie.boxOfficePosition,
          inCinemas: nextInCinemas,
        };
      }

      // Movie not on the active chart anymore — keep totals, but kill stale
      // weekly numbers so the Releases tab matches the weekly recap exactly
      const fallbackWeeks = movie.weeksInCinemas + 1;
      const fallbackGross = movie.worldwideGross || movie.boxOfficeGross || 0;
      const fallbackStillRunning = fallbackWeeks < PLAYER_MAX_WEEKS && movie.inCinemas;
      return {
        ...movie,
        weeksInCinemas: fallbackWeeks,
        inCinemas: fallbackStillRunning,
        weeklyGross: fallbackStillRunning ? ((movie as any).weeklyGross || 0) : 0,
        worldwideGross: fallbackGross,
        boxOfficeGross: fallbackGross,
        sequelCheckWeeks: movie.sequelCheckWeeks,
      };
    });

    // 7c. SEQUEL & RENEWAL GREENLIGHT TRACKER — weekly check while the movie is in the box
    // office AND up to 40 weeks after (even after it leaves theaters). No instant greenlight:
    // every release secretly rolls a 12–20 week studio watch period before any sequel or
    // season offer can arrive. Studio offers when the target is met after that week.
    // If a Manager is signed, the Manager negotiates better terms with the studio
    // and sends the full offer to your Inbox.
    const finalReleasedMovies = updatedReleasedMovies.map((movie) => {
      const isTv = movie.isTvSeries || movie.category === 'TV Series';
      const currentPart = movie.franchisePart || 1;
      const currentSeason = movie.tvSeason || 1;
      // ANY film can start a franchise: Part 1 earns Part 2 at the box office,
      // and the chain is hard-capped at Part 5 (currentPart >= 5 ends it)
      const maxPart = 5;
      const maxSeason = MAX_TV_SEASON; // Peter: series cap Season 10
      if (movie.sequelOffered || (movie as any).sequelDecisionNotified) return movie;
      if (!isTv && movie.roleType !== 'Lead' && movie.roleType !== 'Principal') return movie;
      if (!isTv && currentPart > maxPart) return movie; // Part 5 can still earn a SPIN-OFF
      // Season 10 finale still gets a studio-decision inbox (below)

      const checks = (movie.sequelCheckWeeks || 0) + 1;
      if (checks > 40) return movie; // greenlight decision window closed

      // Releases from old saves roll their studio watch period here (12–20 weeks)
      const eligibleAfter = movie.sequelEligibleAfter || 12 + Math.floor(Math.random() * 9);
      const baseBudget = movie.budget || 1500000;
      // FILMS: purely money-driven — the studio watches the full theatrical run
      // for the rolled 12–20 weeks, then greenlights Part N+1 when worldwide
      // gross clears 1.8x the budget. SERIES: same watch period plus the
      // original rating + gross target.
      const breakevenTarget = baseBudget + ((movie as any).paSpend || Math.floor(baseBudget * 0.5));
      const rentalsApprox = (movie.worldwideGross || 0) * 0.45;
      const verdict = sequelVerdict(movie, checks);
      const targetMet = verdict.kind !== 'NONE';
      if (!targetMet) {
        // STUDIO DECISION DAY (Peter): watch period over, target missed ->
        // inbox with the real flop reason, once. No silent nothing.
        if (checks >= eligibleAfter && !(movie as any).sequelDecisionNotified) {
          const demand = fanDemand(movie);
          const grossM = ((movie.worldwideGross || 0) / 1000000).toFixed(1);
          const needM = (breakevenTarget / 0.45 / 1000000).toFixed(1);
          const flopReason = isTv
            ? (movie.audienceRating || 0) < 60
              ? `Audience rating ${movie.audienceRating}% was too weak to renew — networks need 60%+ with this budget.`
              : `Viewership money ($${grossM}M) never covered the season cost (needed ~$${needM}M).`
            : `It grossed $${grossM}M worldwide; the studio needed ~$${needM}M to justify another part (budget + marketing, rentals share). ${demand >= 65 ? 'Fans wanted more, but the money said no.' : demand >= 40 ? 'Fan demand was only moderate.' : 'Fans had largely moved on.'}`;
          newInboxMessages.unshift({
            id: `msg_sequel_decision_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            category: 'CAREER',
            sender: `${movie.studio || 'Studio'} ${isTv ? 'Television' : 'Theatrical'}`,
            senderRole: isTv ? 'President of Scripted Programming' : 'Head of Franchise Development',
            senderAvatar: movie.posterUrl,
            subject: isTv ? `📺 STUDIO DECISION: "${movie.parentMovieTitle || movie.movieTitle}" not renewed` : `🎬 STUDIO DECISION: No sequel for "${movie.movieTitle}"`,
            body: `After watching the full run, the studio has made its call.\n\nVERDICT: ${isTv ? (currentSeason >= 10 ? 'Season 10 was the final season — the series ends here.' : `No Season ${currentSeason + 1}.`) : (currentPart >= 5 ? 'Part 5 completed the franchise and no spin-off was greenlit.' : `No Part ${currentPart + 1}.`)} It flopped by franchise standards.\n\nWHY: ${flopReason}\n• Worldwide gross: $${grossM}M · Audience: ${movie.audienceRating}% · Fan demand: ${demand}/100\n\nThis ${isTv ? 'series' : 'franchise'} chapter is closed. Your next hit can start a new one.`,
            date: dateInfo.fullDateText, read: false,
          });
          newTimelineEvents.push({
            id: `tl_sequel_no_${Date.now()}`, year: newYear, week: newWeek, category: 'RELEASE',
            title: isTv ? `${movie.movieTitle} not renewed` : `No sequel for ${movie.movieTitle}`,
            description: flopReason,
          });
          return { ...movie, sequelCheckWeeks: checks, sequelEligibleAfter: eligibleAfter, sequelDecisionNotified: true, fanDemand: demand } as any;
        }
        return { ...movie, sequelCheckWeeks: checks, sequelEligibleAfter: eligibleAfter };
      }

      // TARGET MET — GREENLIGHT TIME (studio offer, or manager-negotiated offer)
      const managerSigned = !!p.representation?.manager?.signed;
      const managerName = p.representation?.manager?.name || 'Your Manager';
      const managerCompany = p.representation?.manager?.company || '';

      if (isTv) {
        const nextSeason = currentSeason + 1;
        // RENEWAL PAY — no flat raise: the network pays by (a) how the season
        // performed vs target, (b) a raise that GROWS with each new season,
        // (c) real negotiation spread. Two identical shows renew differently.
        const tvRatio = ((movie.worldwideGross || 0) * 0.45) / Math.max(1, baseBudget + ((movie as any).paSpend || baseBudget * 0.5)); // 1.0 = just hit target
        const tvHeat = Math.min(2.5, Math.max(0.8, tvRatio));
        const tvRaise = 1.10 + 0.08 * nextSeason; // S2 +18%, S3 +26%, S4 +34%...
        const studioSalary = Math.max(
          Math.floor((movie.playerEarnings || 2500000) * tvRaise * tvHeat * (0.9 + Math.random() * 0.25)),
          Math.floor(baseBudget * 0.02)
        );
        const salary = managerSigned ? Math.floor(studioSalary * 1.2) : studioSalary;
        const shootWeeks = 6 + Math.floor(Math.random() * 3);
        const renewedProject: BookedProject = {
          id: `tv_season_${nextSeason}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          projectId: `proj_tv_${nextSeason}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          movieTitle: `${movie.parentMovieTitle || movie.movieTitle}: Season ${nextSeason}`,
          posterUrl: movie.posterUrl,
          roleType: movie.roleType,
          category: 'TV Series',
          salary,
          totalFilmingWeeks: shootWeeks,
          weeksRemaining: shootWeeks,
          isFilmingComplete: false,
          studio: movie.studio,
          director: movie.director,
          status: 'Pending Negotiation',
          isTvSeries: true,
          tvSeason: nextSeason,
          parentMovieTitle: movie.parentMovieTitle || movie.movieTitle,
          backendPercent: managerSigned ? 3.5 : 2.5,
          profitSharePercent: managerSigned ? 5.5 : 4.0,
          sourcedByManager: managerSigned, fanDemand: verdict.demand, maxTvSeason: MAX_TV_SEASON,
        } as BookedProject;
        updatedBookedProjects.push(renewedProject);
        newInboxMessages.unshift({
          id: `msg_renew_${nextSeason}_${Date.now()}`,
          category: 'CAREER',
          sender: managerSigned ? managerName : `${movie.studio || 'Network'} Television`,
          senderRole: managerSigned ? 'Personal Manager' : 'President of Scripted Programming',
          senderAvatar: movie.posterUrl,
          subject: managerSigned
            ? `🤝 MANAGER NEGOTIATED: "${movie.parentMovieTitle || movie.movieTitle}" Season ${nextSeason}`
            : `SERIES RENEWED! "${movie.movieTitle}" Greenlit for Season ${nextSeason}!`,
          body: managerSigned
            ? `YOUR MANAGER CLOSED THE DEAL\n\nAfter ${checks} weeks on air, "${movie.movieTitle}" met its renewal target (${movie.audienceRating}% audience rating, $${((movie.worldwideGross || 0) / 1000000).toFixed(1)}M gross), ${managerName} (${managerCompany}) negotiated directly with ${movie.studio || 'the network'}.\n\nNEGOTIATED RENEWAL TERMS:\n• Next Season Salary: $${salary.toLocaleString()}\n• Backend: ${renewedProject.backendPercent}% | Profit Share: ${renewedProject.profitSharePercent}%\n\nReview the full agreement in your Production Hub — accept, reject, or negotiate further.`
            : `CONGRATULATIONS!\n\nAfter ${checks} weeks of stellar viewership (${movie.audienceRating}% audience rating), the network has officially renewed "${movie.parentMovieTitle || movie.movieTitle}" for Season ${nextSeason}!\n\nRENEWAL CONTRACT OFFER:\n• Next Season Salary: $${salary.toLocaleString()} (+35% raise or better)\n• Residual Payouts & Syndication bonus included.\n\nOpen your Production Hub to review and accept the renewal contract!`,
          date: dateInfo.fullDateText,
          read: false,
        });
        newTimelineEvents.push({
          id: `tl_renew_${Date.now()}`,
          year: newYear,
          week: newWeek,
          category: 'RELEASE',
          title: `${movie.movieTitle} renewed for Season ${nextSeason}`,
          description: `After ${checks} weeks, ${movie.movieTitle} met its renewal target and was greenlit for Season ${nextSeason}.${managerSigned ? ` Negotiated by ${managerName}.` : ''}`,
        });
        return { ...movie, sequelOffered: true, sequelOfferedPart: nextSeason, sequelCheckWeeks: checks };
      }

      // MOVIE FRANCHISE SEQUEL
      const isSpinoff = verdict.kind === 'SPINOFF';
      const nextPart = isSpinoff ? 1 : currentPart + 1;
      const subtitle = nextPart === 2 ? 'The Sequel' : nextPart === 3 ? 'Trilogy Climax' : nextPart === 4 ? 'Resurgence' : 'The Grand Finale';
      const nextFranchiseTitle = isSpinoff
        ? `${movie.parentMovieTitle || movie.movieTitle}: Origins (Spin-Off)`
        : `${movie.parentMovieTitle || movie.movieTitle} (Part ${nextPart}: ${subtitle})`;
      const cast = castReturn(movie as any);
      const nextBudget = Math.floor(baseBudget * 1.4);
      // SEQUEL PAY — no flat raise: the studio pays by (a) box office heat
      // (gross vs greenlight target), (b) a raise that grows with each part,
      // (c) real negotiation spread. Two franchises never pay the same.
      const boxRatio = ((movie.worldwideGross || 0) * 0.45) / Math.max(1, baseBudget + ((movie as any).paSpend || baseBudget * 0.5)); // 1.0 = just hit target
      const franchiseHeat = Math.min(2.5, Math.max(0.8, boxRatio));
      const installmentRaise = 1.20 + 0.12 * nextPart; // P2 +44%, P3 +56%, P4 +68%, P5 +80%
      const studioSalary = Math.max(
        Math.floor((movie.playerEarnings || 2000000) * installmentRaise * franchiseHeat * (0.9 + Math.random() * 0.25)),
        Math.floor(nextBudget * 0.03)
      );
      const salary = Math.floor((managerSigned ? studioSalary * 1.25 : studioSalary) * verdict.salaryMultiplier);
      const shootWeeks = 6 + Math.floor(Math.random() * 4);
      const backend = managerSigned ? 5.0 : 3.5;
      const sequelProject: BookedProject = {
        id: `franchise_part_${nextPart}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        projectId: `proj_franchise_${nextPart}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        movieTitle: nextFranchiseTitle,
        posterUrl: movie.posterUrl,
        roleType: 'Lead',
        category: 'Feature Film',
        salary,
        budget: nextBudget,
        totalFilmingWeeks: shootWeeks,
        weeksRemaining: shootWeeks,
        isFilmingComplete: false,
        studio: movie.studio,
        director: movie.director,
        status: 'Pending Negotiation',
        isFranchise: true,
        franchisePart: nextPart,
        parentMovieTitle: movie.parentMovieTitle || movie.movieTitle,
        backendPercent: backend,
        profitSharePercent: backend + 1.5,
        boxOfficeBonus: Math.floor(salary * 2.5),
        sourcedByManager: managerSigned,
        fanDemand: verdict.demand, castReturning: cast.returning, castLeaving: cast.leaving,
        isSpinoff, trilogyBonus: verdict.trilogyBonus, maxFranchisePart: 5,
      } as BookedProject;
      updatedBookedProjects.push(sequelProject);
      newInboxMessages.unshift({
        id: `msg_franchise_greenlight_${nextPart}_${Date.now()}`,
        category: 'CAREER',
        sender: managerSigned ? managerName : `${movie.studio || 'Studio'} Theatrical`,
        senderRole: managerSigned ? 'Personal Manager' : 'Head of Franchise Development',
        senderAvatar: movie.posterUrl,
        subject: managerSigned
          ? `🤝 MANAGER NEGOTIATED: "${nextFranchiseTitle}" deal ready for review`
          : `FRANCHISE SEQUEL GREENLIT: "${nextFranchiseTitle}"!`,
          body: managerSigned
            ? `YOUR MANAGER CLOSED THE DEAL\n\nAfter ${checks} weeks at the box office, "${movie.movieTitle}" met its greenlight target ($${((movie.worldwideGross || 0) / 1000000).toFixed(1)}M gross vs $${((baseBudget + ((movie as any).paSpend || baseBudget*0.5)) / 1000000).toFixed(1)}M breakeven (budget+P&A, rentals)), ${managerName} (${managerCompany}) negotiated directly with ${movie.studio || 'the studio'}.\n\nNEGOTIATED TERMS:\n• Production Budget: $${(nextBudget / 1000000).toFixed(1)}M\n• Salary: $${salary.toLocaleString()} (+25% over standard studio offer)\n• Backend: ${sequelProject.backendPercent}% | Profit Share: ${sequelProject.profitSharePercent}%\n• Box Office Bonus: $${sequelProject.boxOfficeBonus.toLocaleString()}\n\nReview the full agreement in your Production Hub — accept, reject, or negotiate further.`
            : `BREAKING STUDIO GREENLIGHT!\n\nAfter ${checks} weeks at the box office, "${movie.movieTitle}" met its greenlight target ($${((movie.worldwideGross || 0) / 1000000).toFixed(1)}M worldwide gross, ${movie.audienceRating}% audience rating), ${movie.studio || 'the studio'} has officially greenlit Part ${nextPart} of the franchise!\n\nSEQUEL DEAL OFFER:\n• Production Budget: $${(nextBudget / 1000000).toFixed(1)}M\n• Upfront Lead Salary: $${salary.toLocaleString()} (+50% raise or better)\n• Backend Profit Share: ${sequelProject.profitSharePercent}%\n\nFan demand: ${verdict.demand}/100${verdict.trilogyBonus ? ' · 🏆 TRILOGY FINALE premium included' : ''}${isSpinoff ? ' · 🌟 SPIN-OFF greenlit after the Part 5 finale' : ''}${cast.returning.length ? `\nReturning cast: ${cast.returning.join(', ')}` : ''}${cast.leaving.length ? `\nNot returning: ${cast.leaving.join(', ')} — recast negotiation in the hub` : ''}\n\nVisit your Production Hub to review and accept the sequel agreement!`,
        date: dateInfo.fullDateText,
        read: false,
      });
      newTimelineEvents.push({
        id: `tl_sequel_${Date.now()}`,
        year: newYear,
        week: newWeek,
        category: 'RELEASE',
        title: `Sequel Greenlit: ${nextFranchiseTitle}`,
        description: `After ${checks} weeks, "${movie.movieTitle}" met its greenlight target ($${((movie.worldwideGross || 0) / 1000000).toFixed(1)}M gross) and Part ${nextPart} was greenlit.${managerSigned ? ` Negotiated by ${managerName}.` : ''}`,
      });
      return { ...movie, sequelOffered: true, sequelOfferedPart: nextPart, sequelCheckWeeks: checks };
    });

    // 7d. MANAGER WEEKLY ACTIVITY & VISIBILITY — real reports, visible actions
    const signedMgr = p.representation?.manager;
    if (signedMgr?.signed) {
      const mgrActivity: string[] = [];

      // Sponsorship managed this week (real payouts)
      if ((sponsorshipIncomeThisWeek || 0) > 0) {
        mgrActivity.push(`💼 Managing corporate sponsorship payouts (+$${sponsorshipIncomeThisWeek.toLocaleString()} this week)`);
      }

      // Franchise/sequel deal negotiated this week (real)
      const dealThisWeek = updatedBookedProjects.some((b) => b.sourcedByManager && b.status === 'Pending Negotiation');
      if (dealThisWeek) {
        mgrActivity.push('🤝 Negotiated a franchise/sequel offer with the studio — check Production Hub');
        signedMgr.totalDealsSourced = (signedMgr.totalDealsSourced || 0) + 1;
      }

      // TV interview booked every 6 weeks — booked ONLY via the engine on a
      // station the player has unlocked; the engine's message fires iff a
      // real offer was created (no more ghost notifications, no fake fees).
      if (p.dateWeek % 6 === 0) {
        const tvMsgs = scheduleTvInterview(p);
        tvMsgs.forEach((m) => newInboxMessages.unshift({
          ...m,
          id: `msg_tv_mgr_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'MEDIA',
          sender: p.representation?.manager?.name || 'Your Manager',
          senderRole: p.representation?.manager?.company || 'Management',
          senderAvatar: p.representation?.manager?.avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100',
        }));
        if (tvMsgs.length > 0) {
          mgrActivity.push('🎙️ Booked a real TV interview — check World → Radio & TV for the countdown');
        }
      }

      // Roadmap 4 #8: no baseline filler — engine report is the activity;
      // only prepend real money events from this week.
      signedMgr.activity = [...mgrActivity, ...((signedMgr as any).activity || [])].slice(0, 4);
      signedMgr.totalCommissionEarned = signedMgr.totalCommissionEarned || 0;
      p.representation = { ...p.representation, manager: signedMgr };
    }

    // 7e. TV + RADIO INTERVIEW WEEKLY PROCESSING (countdown, ready notifications)
    try {
      const tvMsgs = processTvOffersWeekly(p, newWeek, newYear);
      tvMsgs.forEach((m) => newInboxMessages.unshift({
        ...m,
        id: `msg_tv_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        category: 'MEDIA',
        sender: 'TV Programming Desk',
        senderRole: 'Booking Coordinator',
        senderAvatar: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=100',
      }));
      const radioMsgs = processRadioOffersWeekly(p, newWeek, newYear);
      radioMsgs.forEach((m) => newInboxMessages.unshift({
        ...m,
        id: `msg_rad_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        category: 'MEDIA',
        sender: 'Radio Programming Desk',
        senderRole: 'Booking Coordinator',
        senderAvatar: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100',
      }));
    } catch (e) {
      console.error('TV/Radio interview weekly processing error:', e);
    }

    // 7e2. INTERVIEW ECOSYSTEM AFTERMATH — clip bonus/brand money lands via
    // the interview-fee bucket (weekly reconciliation), replay fans via the
    // fan ledger, reputation direct. Idempotent per aftermath stage.
    try {
      const eco = processInterviewEcosystemWeek(p, newWeek, newYear);
      if (eco.moneyDelta > 0) interviewFeeIncomeThisWeek += eco.moneyDelta;
      if (eco.fansDelta !== 0) fansGainedThisWeek += eco.fansDelta;
      if (eco.reputationDelta) p.publicReputation = Math.max(0, Math.min(100, (p.publicReputation ?? 50) + eco.reputationDelta));
      eco.logs.forEach((l) => { worldTv.push(l); worldRadio.push(l); });
      eco.messages.forEach((m) => newInboxMessages.unshift({
        ...m,
        id: `msg_eco_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        category: 'MEDIA',
        sender: 'Interview Aftermath Desk',
        senderRole: 'Clips & Follow-Ups',
        senderAvatar: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=100',
        date: dateInfo.fullDateText,
        read: false,
        dateWeek: newWeek,
        dateYear: newYear,
      } as InboxMessage));
    } catch (e) {
      console.error('Interview ecosystem weekly processing error:', e);
    }

    // 7f2. STREAMING PLATFORM WEEKLY ROYALTIES (real viewership-based) + BID WINDOWS
    try {
      const streamState = loadStreamingState();
      const studioFin = loadStudioState();
      const royaltyResult = processStreamingRoyaltiesWeek(streamState, p, studioFin.financials, newWeek, newYear);
      if (royaltyResult.moneyDelta > 0) {
        streamingIncomeThisWeek += royaltyResult.moneyDelta; // lands via weekly reconciliation (real)
        socialReputation.push(...royaltyResult.messages);
      }
      // NPC LICENSING: for movies the player starred in, the studio and the
      // platforms negotiate streaming rights themselves — the player gets an
      // inbox report with their exact backend percentage + a real signing bonus.
      const npcLicensing = processNpcLicensingWeek(streamState, p, saveData.releasedMovies || [], newWeek, newYear);
      npcLicensing.messages.forEach((m) => {
        newInboxMessages.unshift({
          ...m,
          id: `msg_npc_stream_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'MEDIA',
          sender: 'Streaming Rights Desk',
          senderRole: 'Studio Licensing Coordinator',
          senderAvatar: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=100',
          dateWeek: newWeek,
          dateYear: newYear,
        });
      });
      const npcBonus = drainNpcSigningBonuses();
      if (npcBonus > 0) {
        p.money += npcBonus;
        streamingIncomeThisWeek += npcBonus;
      }
      // Real offer windows: platforms hold bids 3 weeks, then withdraw them
      const bidResult = processBidsWeekly(streamState, newWeek, newYear);
      bidResult.messages.forEach((m) => {
        newInboxMessages.unshift({
          ...m,
          id: `msg_bid_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'MEDIA',
          sender: 'Streaming Rights Desk',
          senderRole: 'Licensing Coordinator',
          senderAvatar: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=100',
        });
      });
      saveStreamingState(streamState);
      saveStudioState(studioFin);
    } catch (e) {
      console.error('Streaming royalty processing error:', e);
    }

    // 7f. PERSONAL STUDIO WEEKLY PROCESSING (energy drain, cast decisions, distribution/release)
    try {
      const studioState = loadStudioState();
      if (studioState.unlocked && studioState.active) {
        const studioResult = processStudioWeek(studioState, p, newWeek, newYear);
        if (studioResult.moneyDelta !== 0) {
          studioIncomeThisWeek += studioResult.moneyDelta; // rentals in, overhead/payroll/cast out — real either way
          empireBusinesses.push(studioResult.moneyDelta > 0
            ? `🏢 Personal Studio net: +$${studioResult.moneyDelta.toLocaleString()}`
            : `🏢 Personal Studio costs: -$${Math.abs(studioResult.moneyDelta).toLocaleString()} (lot, payroll, cast)`);
        }
        studioResult.messages.forEach((m) => {
          empireBusinesses.push(m);
          newInboxMessages.unshift({
            id: `msg_studio_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            category: 'BUSINESS',
            sender: studioState.name || 'Personal Studio',
            senderRole: 'Studio Operations',
            senderAvatar: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=100',
            subject: m.length > 50 ? m.slice(0, 50) + '…' : m,
            body: m,
            date: dateInfo.fullDateText,
            read: false,
          });
        });
      }
      saveStudioState(studioState);
    } catch (e) {
      console.error('Personal studio weekly processing error:', e);
    }

    // 7f4. STUDIOS & ACQUISITIONS (roadmap 8): subsidiary P&L, dividends, slate, hostile bids
    try {
      const acqState = loadAcqState();
      const studioForAcq = loadStudioState();
      const acqResult = processAcquisitionsWeek(acqState, newYear * 52 + newWeek, {
        playerCash: p.money,
        playerStudioValue: studioForAcq.unlocked && studioForAcq.active ? studioForAcq.studioValue : 0,
        scandal: RepresentationService.getActiveScandals().length > 0,
      });
      acquisitionsIncomeThisWeek = acqResult.moneyDelta;
      acqResult.messages.forEach((m) => {
        empireBusinesses.push(m);
        newInboxMessages.unshift({
          id: `msg_acq_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'BUSINESS', sender: 'Acquisitions Desk', senderRole: 'M&A',
          senderAvatar: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=100',
          subject: m.length > 50 ? m.slice(0, 50) + '…' : m, body: m,
          date: dateInfo.fullDateText, read: false,
        });
      });
      saveAcqState(acqState);
    } catch (e) { console.error('Acquisitions weekly processing error:', e); }

    // 7f3. MANAGER BANKROLL ENGINE (real deal sourcing, production countdowns, payouts)
    try {
      const bankState = loadBankrollState();
      ensureBankrollInit(bankState, p);
      const bankResult = processBankrollWeek(bankState, p, newWeek, newYear);
      bankrollIncomeThisWeek = bankResult.moneyDelta || 0;
      bankResult.messages.forEach((m) => {
        newInboxMessages.unshift({
          ...m,
          id: `msg_bank_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'BUSINESS',
          sender: m.sender,
          senderRole: 'Bankroll & Financing',
          senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100',
          date: dateInfo.fullDateText,
          read: false,
        });
      });
      saveBankrollState(bankState);
    } catch (e) {
      console.error('Bankroll weekly processing error:', e);
    }

    // 7f4. COURT (Roadmap 4 #11): NPC/player lawsuits, 1-2wk jury trials,
    // bail/probation/jail, appeals. Cases about the player from 500K fans.
    try {
      const courtState = loadCourtState();
      const courtResult = processCourtWeek(courtState, {
        absWeek: courtAbsWeek(newWeek, newYear),
        playerName: `${p.firstName} ${p.lastName}`, fans: p.fans || 0, money: p.money || 0,
      });
      if (courtResult.moneyDelta) p.money = Math.max(0, (p.money || 0) + courtResult.moneyDelta);
      if (courtResult.fanDelta) p.fans = Math.max(0, (p.fans || 0) + courtResult.fanDelta);
      if (courtResult.energyDelta) p.energy = Math.max(0, Math.min(p.maxEnergy || 100, (p.energy || 0) + courtResult.energyDelta));
      courtResult.messages.forEach((m) => {
        newInboxMessages.unshift({
          id: `msg_court_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'BUSINESS', sender: m.sender, senderRole: 'Hollywood Court',
          senderAvatar: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=100',
          subject: m.subject, body: m.body, date: dateInfo.fullDateText, read: false,
        });
      });
      saveCourtState(courtState);
    } catch (e) { console.error('Court weekly processing error:', e); }

    // 8. Refill & Age Callboard (NPC Actor Competition & Mandatory Failsafe Role Guarantee)
    const remainingCallboard: CallboardProject[] = [];
    saveData.callboard.forEach(project => {
      const remainingWeeks = (project.decisionTimeWeeks || 3) - 1;
      // 15% chance per week for older projects to be filled by competing NPC actors
      const npcClaimed = remainingWeeks <= 0 || (Math.random() < 0.15 && remainingWeeks <= 2);
      if (npcClaimed) {
        // ONLY notify when the player MANUALLY applied to THIS EXACT listing (strict projectId match).
        // Title matching is BANNED (recycled titles would spam). Agent auto-pitches are
        // silent until resolved — no expiry spam for submissions the player never chose.
        const playerAppliedToThisListing =
          saveData.auditions.some(a => a.projectId === project.id && !a.agentPitched);

        if (playerAppliedToThisListing) {
          newInboxMessages.unshift({
            id: `msg_npc_fill_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            category: 'CASTING',
            sender: `${project.studio || 'Studio'} Casting`,
            senderRole: 'Casting Director',
            senderAvatar: project.posterUrl,
            subject: `Callboard Expired: ${project.title}`,
            body: `Heads up: The ${project.roleType} role in "${project.title}" on the Callboard has expired and was filled by another actor. Your active Auditions are still pending and will be decided separately. Keep checking the Callboard for fresh opportunities!`,
            date: dateInfo.fullDateText,
            read: false,
          });
        }
      } else {
        remainingCallboard.push({
          ...project,
          decisionTimeWeeks: remainingWeeks,
        });
      }
    });

    let updatedCallboard = [...remainingCallboard];
    if (updatedCallboard.length < 10) {
      const targetCount = 10 + Math.floor(Math.random() * 16); // 10-25 endless pool, no fake simulation
      const freshBatch = generateCallboardProjects(targetCount, p.fameXp);
      updatedCallboard = [...updatedCallboard, ...freshBatch];
    }

    // MANDATORY FAILSAFE: Guarantee Minimum 2 Principal Roles, 2 Supporting Roles, 1 Minor Role EVERY WEEK
    updatedCallboard = validateAndEnforceCallboardRoster(updatedCallboard, p.fameXp);

    // 9. Relationships realistic — neglect/arguments/jealousy/cheating,
    // secret paparazzi, shipping, co-star chemistry, family economics,
    // kids aging/school, spouse career, child support, pregnancies/births.
    // Deltas feed the single-source reconciliation below (money/fans/fame).
    let relMoneyDelta = 0;
    let relFansDelta = 0;
    let relFameDelta = 0;
    const birthsThisWeek: Array<{ motherName: string; child: any }> = [];
    const filmingProjects = updatedBookedProjects.filter((b) => !b.isFilmingComplete && (b.status === 'Filming' || (b.weeksRemaining || 0) > 0));
    const isFilming = filmingProjects.length > 0;
    const socialFollowersNow = getSocialFollowers();
    const hasPartnerNow = saveData.relationships.some((r) => ['Exclusive', 'Partner', 'Engaged', 'Married', 'Family'].includes(r.stage));
    let updatedRelationships = saveData.relationships.map((rel) => {
      const tick = RelationshipEngine.tickWeek(p, rel, { filming: isFilming, socialFollowers: socialFollowersNow, yearRolled: birthdayThisWeek });
      relMoneyDelta += tick.moneyDelta;
      relFansDelta += tick.fansDelta;
      relFameDelta += tick.fameDelta;
      if (tick.energyDelta) currentEnergy = Math.max(0, currentEnergy + tick.energyDelta);
      for (const ev of tick.events) {
        worldNews.push(`💔 ${ev.title}: ${ev.description}`);
        if (['ARGUMENT', 'CHEATING', 'PAPARAZZI', 'NEGLECT', 'CHEATING_TEMPTATION', 'CHILD_BIRTHDAY'].includes(ev.kind)) {
          newInboxMessages.unshift({
            id: `msg_rel_${ev.kind}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            category: 'RELATIONSHIPS', sender: tick.npc.name, senderRole: tick.npc.occupation,
            senderAvatar: tick.npc.avatar, subject: ev.title, body: ev.description,
            date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
          });
        }
      }
      let next = tick.npc;
      if (next.pregnancy) {
        const res = RelationshipEngine.advancePregnancy(p, next);
        next = res.updatedNpc;
        if (res.bornChild) {
          birthsThisWeek.push({ motherName: next.name, child: res.bornChild });
          p.childrenCount = (p.childrenCount || 0) + 1;
        }
      }
      return next;
    });

    // Co-star romance: one fictional co-star per filming production,
    // chemistry builds on set, buzz nudges the movie's hype (honest, small).
    for (const proj of filmingProjects) {
      let coStar = proj.coStarNpcId ? updatedRelationships.find((r) => r.id === proj.coStarNpcId) : undefined;
      if (!coStar) {
        coStar = { ...generatePerson({ preference: p.datingProfile?.preference, excludeNames: updatedRelationships.map((r) => r.name), occupation: 'Actor' }), stage: 'Acquaintance' as const, relationshipLevel: 20, trustLevel: 30, coStarProjectTitle: proj.movieTitle };
        updatedRelationships = [...updatedRelationships, coStar];
        proj.coStarNpcId = coStar.id;
        worldNews.push(`🎬 You are filming "${proj.movieTitle}" opposite ${coStar.name}.`);
      }
      const cs = RelationshipEngine.coStarTick(p, coStar, proj.movieTitle, { hasPartner: hasPartnerNow, socialFollowers: socialFollowersNow });
      updatedRelationships = updatedRelationships.map((r) => (r.id === cs.npc.id ? cs.npc : r));
      proj.coStarChemistry = RelationshipEngine.chemistry(p, cs.npc);
      proj.hypeScore = Math.max(0, Math.min(100, (proj.hypeScore || 40) + cs.buzzDelta));
      proj.socialBuzz = Math.max(0, (proj.socialBuzz || 0) + cs.buzzDelta);
      if (cs.event) {
        worldNews.push(`🎬 ${cs.event.title}: ${cs.event.description}`);
        relFansDelta += cs.event.fansDelta;
        relFameDelta += cs.event.fameDelta;
      }
    }

    for (const birth of birthsThisWeek) {
      newInboxMessages.unshift({
        id: `msg_birth_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        category: 'RELATIONSHIPS',
        sender: `${birth.motherName}`,
        senderRole: 'Family',
        subject: `👶 IT'S A ${birth.child.gender === 'Male' ? 'BOY' : birth.child.gender === 'Female' ? 'GIRL' : 'BABY'}! Welcome ${birth.child.name}`,
        body: `${birth.motherName} gave birth this week!\n\n• Name: ${birth.child.name}\n• Gender: ${birth.child.gender}\n• Born: Week ${newWeek}, ${newYear}\n\nCongratulations — your family just grew. Visit Relationships → Family to watch ${birth.child.name} grow, choose schooling, and see family costs.`,
        date: dateInfo.fullDateText,
        read: false,
        dateWeek: newWeek,
        dateYear: newYear,
      });
      worldNews.push(`👶 ${p.firstName} ${p.lastName} and ${birth.motherName} welcomed baby ${birth.child.name}!`);
    }

    // Invisible Market Engine Weekly Processing
    // The player's fan token prices off REAL career state: fame momentum,
    // this week's box office performance, and fanbase scale.
    const thisWeekReleases = newReleasedMovies.filter((m) => m.releaseWeek === newWeek && m.releaseYear === newYear);
    const lastReleasePerformance = thisWeekReleases.length > 0
      ? Math.max(-1, Math.min(1, Math.max(...thisWeekReleases.map((m) => {
          const budget = Math.max(1000000, m.budget || 25000000);
          return ((m.worldwideGross || 0) - budget) / (budget * 2);
        }))))
      : 0;
    const hasLiveFanToken = MarketEngineService.getMarketState().cryptoCoins.some((c) => c.isMyCoin && (c.status === 'Active' || c.status === 'TopLeader'));
    const marketResult = MarketEngineService.processEndWeek(newWeek, newYear, p.money, hasLiveFanToken ? {
      fameXp: p.fameXp,
      fameDeltaPct: fameXpAtWeekStart > 0 ? ((p.fameXp - fameXpAtWeekStart) / fameXpAtWeekStart) * 100 : 0,
      lastReleasePerformance,
      fanCount: p.fans,
    } : undefined);
    if (marketResult && marketResult.headlineNews && marketResult.headlineNews.length > 0) {
      worldNews.push(...marketResult.headlineNews);
    }

    // ============ STUDIO MARKET BRIDGE ============
    // Real Wall Street West studios cast real NPC films — roles ship directly
    // onto the player's Callboard, tagged with the studio + ticker.
    if (marketResult?.studioCastingCalls && marketResult.studioCastingCalls.length > 0) {
      const STUDIO_BRIDGE_POSTERS = [
        'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&q=80&w=400',
        'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&q=80&w=400',
        'https://images.unsplash.com/photo-1518173946687-a4c8a383392d?auto=format&fit=crop&q=80&w=400',
        'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a0?auto=format&fit=crop&q=80&w=400',
        'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&q=80&w=400',
      ];
      const STUDIO_BRIDGE_DIRECTORS = ['Christopher Nolan', 'Greta Gerwig', 'Denis Villeneuve', 'Ava DuVernay', 'Guillermo del Toro', 'Kathryn Bigelow', 'Jordan Peele', 'Chloé Zhao'];
      const pickB = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

      const studioListings: CallboardProject[] = marketResult.studioCastingCalls
        .filter((cc) => !updatedCallboard.some((p2) => p2.productionRef === cc.productionRef && p2.roleType === cc.role.roleType))
        .map((cc) => ({
          id: `cb_studio_${cc.productionRef}_${cc.role.roleType}`,
          posterUrl: pickB(STUDIO_BRIDGE_POSTERS),
          title: cc.title,
          genre: cc.genre,
          category: cc.budget >= 80000000 ? 'Feature Film' : cc.budget >= 20000000 ? 'Feature Film' : 'Independent Film',
          productionCompany: cc.studioName,
          studio: cc.studioName,
          studioTicker: cc.studioTicker,
          productionRef: cc.productionRef,
          director: pickB(STUDIO_BRIDGE_DIRECTORS),
          producer: cc.studioName,
          budget: cc.budget,
          filmingWeeks: cc.role.filmingWeeks,
          estimatedReleaseWindow: `${['Spring', 'Summer', 'Fall', 'Holiday'][Math.floor(Math.random() * 4)]} ${newYear + (Math.random() < 0.4 ? 1 : 0)}`,
          roleType: cc.role.roleType,
          salary: cc.role.salary,
          description: `A REAL ${cc.studioName} production (${cc.studioTicker}) straight off the studio lot — "${cc.title}" is a ${cc.genre.toLowerCase()} with a $${(cc.budget / 1000000).toFixed(0)}M budget now casting its ${cc.role.roleType.toLowerCase()} role. Book it and you're working for a studio you can actually own shares in — the film's box office will move the stock.`,
          decisionTimeWeeks: 2 + Math.floor(Math.random() * 3),
          requiredFameXp: cc.role.requiredFameXp,
          requiredCourses: coursesRequiredFor(cc.budget, cc.role.roleType),
        }));
      if (studioListings.length > 0) {
        updatedCallboard = [...studioListings, ...updatedCallboard].slice(0, 35);
      }
    }

    // Studio events (new studio listings, milestone releases) → Inbox
    if (marketResult?.studioEvents && marketResult.studioEvents.length > 0) {
      for (const se of marketResult.studioEvents) {
        newInboxMessages.unshift({
          id: `msg_studio_${se.kind}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'BUSINESS',
          sender: 'Wall Street West',
          senderRole: se.kind === 'STUDIO_LISTING' ? 'New Listings Desk' : 'Studio Desk',
          subject: se.subject,
          body: se.body,
          date: dateInfo.fullDateText,
          read: false,
          dateWeek: newWeek,
          dateYear: newYear,
        });
      }
    }

    // Crypto living market — listings, delist reviews, regime shifts → Inbox.
    // Forced-liquidation proceeds from delistings are credited for real.
    if (marketResult?.cryptoEvents && marketResult.cryptoEvents.length > 0) {
      for (const ce of marketResult.cryptoEvents) {
        newInboxMessages.unshift({
          id: `msg_crypto_${ce.kind}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: ce.kind === 'REGIME' ? 'FINANCE' : ce.kind === 'COPY' ? 'FINANCE' : 'BUSINESS',
          sender: 'Star Exchange',
          senderRole: ce.kind === 'LISTING' ? 'New Listings Desk' : ce.kind === 'COPY' ? 'Whale Copy-Trade Desk' : ce.kind === 'DELISTED' || ce.kind === 'DELIST_VOTE' ? 'Delisting Committee' : 'Market Surveillance',
          subject: ce.subject,
          body: ce.body,
          date: dateInfo.fullDateText,
          read: false,
          dateWeek: newWeek,
          dateYear: newYear,
        });
      }
    }
    if (marketResult?.delistPayouts && marketResult.delistPayouts > 0) {
      const payout = marketResult.delistPayouts;
      p.money += payout;
      bankrollIncomeThisWeek += 0; // delist payout is return of capital, not income
      newInboxMessages.unshift({
        id: `msg_crypto_payout_${Date.now()}`,
        category: 'FINANCE',
        sender: 'Star Exchange Settlements',
        senderRole: 'Forced Liquidation Desk',
        subject: `Settlement complete — $${payout.toLocaleString()} credited from delist liquidation`,
        body: `Your delisted token positions were liquidated at the contractual 40% delist discount.\n\nNet proceeds credited to your cash balance: $${payout.toLocaleString()}.\n\nThe exchange is sorry for the loss — delist reviews are announced in advance precisely so holders can exit before this happens.`,
        date: dateInfo.fullDateText,
        read: false,
        dateWeek: newWeek,
        dateYear: newYear,
      });
    }

    // Quarterly stock dividends — real income, taxed as investment income
    if (marketResult?.dividendPayouts && marketResult.dividendPayouts > 0) {
      bankrollIncomeThisWeek += marketResult.dividendPayouts;
      worldNews.push(`💵 Stock dividends credited: +$${marketResult.dividendPayouts.toLocaleString()} this quarter.`);
    }

    // Whale copy-trade P&L — real cash from mirrored positions
    if (marketResult?.whaleCopyPnl && marketResult.whaleCopyPnl !== 0) {
      p.money = Math.max(0, p.money + marketResult.whaleCopyPnl);
    }

    const updatedInbox = [...newInboxMessages, ...saveData.inbox];

    // ------------------------------------------------------------------
    // FINAL CENTRALIZED LEDGER SUMMATION & SINGLE SOURCE OF TRUTH UPDATES
    // ------------------------------------------------------------------
    const fanClubDuesIncomeThisWeek = (repResult as any).fanClubDues || 0;
    const merchProfitIncomeThisWeek = (repResult as any).merchProfit || 0;

    const posBusinessIncome = businessIncomeThisWeek > 0 ? businessIncomeThisWeek : 0;
    const negBusinessLoss = businessIncomeThisWeek < 0 ? Math.abs(businessIncomeThisWeek) : 0;

    // SINGLE-SOURCE OF TRUTH: repResult.weeklyEarnings ALREADY includes
    // endorsements + sponsorships + fan club dues + merch profit. Adding
    // dues/merch again here would DOUBLE-PAY them — so they are excluded from
    // the money flow (kept only for recap/transaction display).
    const totalWeeklyIncome =
      salaryEarnedThisWeek +
      royaltiesEarnedThisWeek +
      posBusinessIncome +
      propertyIncomeThisWeek +
      fleetIncomeThisWeek +
      sponsorshipIncomeThisWeek +
      endorsementIncomeThisWeek +
      socialYoutubeIncomeThisWeek +
      streamingIncomeThisWeek +
      studioIncomeThisWeek +
      hubIncomeThisWeek +
      interviewFeeIncomeThisWeek +
      bankrollIncomeThisWeek +
      Math.max(0, acquisitionsIncomeThisWeek) +
      Math.max(0, relMoneyDelta) +
      socialBankPayoutsCredited;

    // Calculate real mid-week expenses incurred from transaction history during current week
    const midWeekExpensesThisWeek = (networkState.bankAccount?.transactionHistory || [])
      .filter((tx) => tx.type === 'EXPENSE' && tx.week === p.dateWeek)
      .reduce((sum, tx) => sum + Math.abs(tx.amount || 0), 0);

    let endOfWeekExpensesThisWeek =
      livingExpense +
      propertyExpensesThisWeek +
      vehicleExpensesThisWeek +
      securityExpensesThisWeek +
      prRetainerExpensesThisWeek +
      legalRetainerExpensesThisWeek +
      commissionExpensesThisWeek +
      writerExpensesThisWeek +
      advisorExpensesThisWeek +
      healthExpensesThisWeek +
      loanRepaymentExpensesThisWeek +
      Math.max(0, -relMoneyDelta) +
      Math.max(0, -acquisitionsIncomeThisWeek) +
      negBusinessLoss;

    const totalWeeklyExpenses = midWeekExpensesThisWeek + endOfWeekExpensesThisWeek;

    // ============ REAL TAX ENGINE — weekly withholding + year-end filing ============
    try {
      const taxIncomeByCategory = {
        acting: salaryEarnedThisWeek,
        royalties: royaltiesEarnedThisWeek,
        business: posBusinessIncome,
        property: propertyIncomeThisWeek,
        sponsorship: sponsorshipIncomeThisWeek,
        // endorsement already includes fan club dues + merch profit (single source)
        endorsement: endorsementIncomeThisWeek,
        social: socialYoutubeIncomeThisWeek,
        streaming: streamingIncomeThisWeek,
        studio: studioIncomeThisWeek,
        media: hubIncomeThisWeek + interviewFeeIncomeThisWeek,
        investment: bankrollIncomeThisWeek + MarketEngineService.consumePendingStockTax(),
        // Net realized crypto gains this week (losses offset) — taxable
        crypto: MarketEngineService.consumePendingCryptoTax(),
      };
      const empireNow = empireResult?.updatedState;
      const repNow = RepresentationService.getState();
      const studioFinTax = loadStudioState();
      // Seed deduction baselines once so historical totals never count as one-week deductions
      ensureTaxBaselines(repNow?.charities || [], studioFinTax?.financials || []);
      const taxResult = processTaxWeek({
        year: p.dateYear,
        week: p.dateWeek,
        nextYear: newYear,
        incomeByCategory: taxIncomeByCategory,
        charityDonatedThisWeek: charityDeltaThisWeek(repNow?.charities || []),
        studioExpensesThisWeek: studioExpenseDeltaThisWeek(studioFinTax?.financials || []),
        businessLossesThisWeek: negBusinessLoss,
        retainersThisWeek: legalRetainerExpensesThisWeek + prRetainerExpensesThisWeek + commissionExpensesThisWeek,
        accountantTier: empireNow?.taxState?.accountantTier || 'None',
        incorporated: !!empireNow?.holdingCompany?.isFormed,
        lawyerActive: (repNow?.lawFirm?.hiredFirmTier || 'None') !== 'None',
        currentMonth: monthOfWeek(p.dateWeek),
        monthEnd: closingMonthOfWeek(p.dateWeek, newYear > p.dateYear),
      });
      taxesPaidThisWeek = taxResult.withheld || 0;
      endOfWeekExpensesThisWeek += taxesPaidThisWeek;

      // Year-end filing: real refund / balance due / audit penalty
      if (taxResult.filing) {
        const f = taxResult.filing;
        if (f.refund && f.refund > 0) taxFilingAdjustment += f.refund;
        if (f.balanceDue && f.balanceDue > 0) taxFilingAdjustment -= f.balanceDue;
        if (f.penalty && f.penalty > 0) taxFilingAdjustment -= f.penalty;
        newInboxMessages.unshift({
          id: `msg_tax_filing_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'FINANCE',
          sender: 'Tax Authority',
          senderRole: 'Year-End Filing Office',
          senderAvatar: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=100',
          subject: f.subject,
          body: f.body,
          date: dateInfo.fullDateText,
          read: false,
        });
        empireBusinesses.push(`🏛️ ${f.subject} — ${f.auditNote}`);
        // Live dashboard popup — driven entirely by the real year-end filing
        const fileRec = getTaxRecord(loadTaxState(), p.dateYear);
        setTaxStatementData({
          type: 'filing',
          year: p.dateYear,
          week: p.dateWeek,
          refund: f.refund,
          balanceDue: f.balanceDue,
          totalIncome: fileRec.income,
          deductions: fileRec.deductions,
          taxable: fileRec.taxable,
          liability: fileRec.liability,
          effectiveRate: fileRec.effectiveRate,
          ytdWithheld: fileRec.withheld,
          audited: f.audited,
          penalty: f.penalty,
          auditNote: f.auditNote,
          monthlyHistory: (fileRec.monthly || []).map((b) => ({ month: b.month, income: b.income, withheld: b.withheld, closed: b.closed, audited: b.audited })),
          accountantTier: empireNow?.taxState?.accountantTier || 'None',
        });
      }

      // Month-end statement: real monthly close + possible field audit penalty
      if (taxResult.monthly) {
        const m = taxResult.monthly;
        if (m.penalty && m.penalty > 0) taxFilingAdjustment -= m.penalty;
        newInboxMessages.unshift({
          id: `msg_tax_month_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          category: 'FINANCE',
          sender: 'Tax Authority',
          senderRole: 'Monthly Compliance Office',
          senderAvatar: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=100',
          subject: m.subject,
          body: m.body,
          date: dateInfo.fullDateText,
          read: false,
        });
        empireBusinesses.push(`📜 ${m.month} closed: $${m.monthIncome.toLocaleString()} income / $${m.monthWithheld.toLocaleString()} withheld — ${m.auditNote}`);
        // Live dashboard popup — driven entirely by the real monthly close
        const monthRec = getTaxRecord(loadTaxState(), p.dateYear);
        setTaxStatementData({
          type: 'monthly',
          year: p.dateYear,
          week: p.dateWeek,
          month: m.month,
          monthIncome: m.monthIncome,
          monthWithheld: m.monthWithheld,
          ytdIncome: m.ytdIncome,
          ytdWithheld: m.ytdWithheld,
          ytdLiability: m.ytdLiability,
          audited: m.audited,
          penalty: m.penalty,
          auditNote: m.auditNote,
          monthlyHistory: (monthRec.monthly || []).map((b) => ({ month: b.month, income: b.income, withheld: b.withheld, closed: b.closed, audited: b.audited })),
          accountantTier: empireNow?.taxState?.accountantTier || 'None',
        });
      }

      // Keep empire taxState in sync with the REAL engine (dashboard + achievements)
      if (empireNow) {
        const taxRec = getTaxRecord(loadTaxState(), p.dateYear);
        empireNow.taxState = empireNow.taxState || ({} as any);
        empireNow.taxState.taxSaved = taxRec.deductions;
        empireNow.taxState.totalTaxDue = taxRec.liability;
        empireNow.taxState.incomeTax = Math.floor(taxRec.taxable * 0.1);
        EmpireService.saveState(empireNow);
      }
    } catch (e) {
      console.error('Tax engine error:', e);
    }

    const netWeeklyChange = totalWeeklyIncome - endOfWeekExpensesThisWeek;

    // SLOW BURN: the raw weekly pool (courses, awards) pays the global
    // fraction once; paid-tier release fame lands on top, unscaled.
    // Engine fameXpDeltas applied below are already paid amounts.
    fameGainedThisWeek = scaleFameXp(fameGainedThisWeek || 0) + famePaidThisWeek;

    fansGainedThisWeek += relFansDelta;
    if (relFameDelta > 0) fameGainedThisWeek += relFameDelta;
    // Apply exact single-source-of-truth values to Player
    p.money = Math.max(0, startMoney + netWeeklyChange);
    p.fans = Math.max(0, startFans + fansGainedThisWeek);
    p.fameXp = Math.max(0, startFame + fameGainedThisWeek + Math.min(0, relFameDelta));

    // NPC DRAMA ENGINE — arcs from real state only; effects land on real
    // fans/money/reputation/partner/box-office buzz/social followers.
    try {
      const dramaSnap = buildDramaSnapshot(p, updatedRelationships, updatedBookedProjects, finalReleasedMovies);
      const dramaRes = processDramaWeek(loadDramaState(), dramaSnap);
      saveDramaState(dramaRes.state); setDramaState(dramaRes.state);
      dramaRes.headlines.forEach((h) => { worldNews.push(h); socialTrending.push(h); });
      dramaRes.inbox.forEach((m) => updatedInbox.unshift({
        id: `msg_drama_${newYear}_${newWeek}_${Math.random().toString(36).slice(2, 6)}`,
        category: 'SOCIAL', sender: 'Hollywood Insider', senderRole: 'Drama Desk',
        senderAvatar: '', subject: m.subject, body: m.body,
        date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
      } as InboxMessage));
      const de = dramaRes.effects;
      p.fans = Math.max(0, p.fans + de.fansDelta);
      p.fameXp = Math.max(0, p.fameXp + de.fameXpDelta);
      p.money = Math.max(0, p.money + de.moneyDelta);
      p.publicReputation = Math.max(0, Math.min(100, (p.publicReputation ?? 50) + de.publicRepDelta));
      p.industryRespect = Math.max(0, Math.min(100, (p.industryRespect ?? 50) + de.industryDelta));
      p.sequelLeverage = Math.max(0, (p.sequelLeverage || 0) + de.awardsMomentumDelta);
      if (de.partnerAffectionDelta !== 0) {
        const partnerNpc = updatedRelationships.find((r) => r.id === p.activeRelationshipId)
          || updatedRelationships.find((r) => ['Exclusive', 'Engaged', 'Married'].includes(r.stage));
        if (partnerNpc) updatedRelationships = updatedRelationships.map((r) => r.id === partnerNpc.id
          ? { ...r, relationshipLevel: Math.max(0, Math.min(100, r.relationshipLevel + de.partnerAffectionDelta)) } : r);
      }
      if (de.boxOfficeBuzzDelta !== 0) {
        finalReleasedMovies.forEach((m) => { if (m.inCinemas) m.audienceRating = Math.max(0, Math.min(100, m.audienceRating + de.boxOfficeBuzzDelta)); });
      }
      if (de.socialDriftPct !== 0) {
        const hub = SocialsService.getState();
        if (hub?.followers) {
          for (const k of Object.keys(hub.followers)) hub.followers[k as keyof typeof hub.followers] = Math.max(0, Math.round((hub.followers[k as keyof typeof hub.followers] || 0) * (1 + de.socialDriftPct)));
          SocialsService.saveState(hub);
        }
      }
    } catch (e) { console.error('NPC drama tick error:', e); }

    // INVISIBLE DIRECTOR — seasons, weekly cliffhanger/pause decision,
    // pressure meters and memory, all from the real save state above.
    try {
      const directorSnap = buildDirectorSnapshot(p, updatedRelationships, updatedBookedProjects, finalReleasedMovies, remainingAuditions?.length || 0);
      const directorRes = processDirectorWeek(loadDirectorState(), directorSnap);
      saveDirectorState(directorRes.state); setDirectorState(directorRes.state);
      directorRes.headlines.forEach((h) => { worldNews.push(h); socialTrending.push(h); });
      directorRes.inbox.forEach((m) => updatedInbox.unshift({
        id: `msg_director_${newYear}_${newWeek}_${Math.random().toString(36).slice(2, 6)}`,
        category: 'SOCIAL', sender: 'Hollywood Insider', senderRole: 'Season Desk',
        senderAvatar: '', subject: m.subject, body: m.body,
        date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
      } as InboxMessage));
      const de2 = directorRes.effects;
      p.fans = Math.max(0, p.fans + de2.fansDelta);
      p.fameXp = Math.max(0, p.fameXp + de2.fameXpDelta);
      p.money = Math.max(0, p.money + de2.moneyDelta);
      p.publicReputation = Math.max(0, Math.min(100, (p.publicReputation ?? 50) + de2.publicRepDelta));
      p.industryRespect = Math.max(0, Math.min(100, (p.industryRespect ?? 50) + de2.industryDelta));
      if (de2.partnerAffectionDelta !== 0) {
        const partnerNpc = updatedRelationships.find((r) => r.id === p.activeRelationshipId)
          || updatedRelationships.find((r) => ['Exclusive', 'Engaged', 'Married'].includes(r.stage));
        if (partnerNpc) updatedRelationships = updatedRelationships.map((r) => r.id === partnerNpc.id
          ? { ...r, relationshipLevel: Math.max(0, Math.min(100, r.relationshipLevel + de2.partnerAffectionDelta)) } : r);
      }
    } catch (e) { console.error('Invisible Director tick error:', e); }

    // EVENT CHAINS (Roadmap 2.3) — multiweek cross-system consequences from
    // real state only; effects land on fans/fame/money/rep/industry/partner/
    // box-office buzz/social followers. Runs after drama + director so it
    // links their stories instead of duplicating them.
    try {
      const chainSnap = buildChainSnapshot(p, updatedRelationships, updatedBookedProjects, finalReleasedMovies);
      const chainRes = processChainWeek(loadChainState(), chainSnap);
      saveChainState(chainRes.state); setChainState(chainRes.state);
      chainRes.headlines.forEach((h) => { worldNews.push(h); socialTrending.push(h); });
      chainRes.inbox.forEach((m) => updatedInbox.unshift({
        id: `msg_chain_${newYear}_${newWeek}_${Math.random().toString(36).slice(2, 6)}`,
        category: 'SOCIAL', sender: 'Hollywood Insider', senderRole: 'Event Chains Desk',
        senderAvatar: '', subject: m.subject, body: m.body,
        date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
      } as InboxMessage));
      const ce = chainRes.effects;
      p.fans = Math.max(0, p.fans + ce.fansDelta);
      p.fameXp = Math.max(0, p.fameXp + ce.fameXpDelta);
      p.money = Math.max(0, p.money + ce.moneyDelta);
      p.publicReputation = Math.max(0, Math.min(100, (p.publicReputation ?? 50) + ce.publicRepDelta));
      p.industryRespect = Math.max(0, Math.min(100, (p.industryRespect ?? 50) + ce.industryDelta));
      if (ce.partnerAffectionDelta !== 0) {
        const partnerNpc = updatedRelationships.find((r) => r.id === p.activeRelationshipId)
          || updatedRelationships.find((r) => ['Exclusive', 'Engaged', 'Married'].includes(r.stage));
        if (partnerNpc) updatedRelationships = updatedRelationships.map((r) => r.id === partnerNpc.id
          ? { ...r, relationshipLevel: Math.max(0, Math.min(100, r.relationshipLevel + ce.partnerAffectionDelta)) } : r);
      }
      if (ce.boxOfficeBuzzDelta !== 0) {
        finalReleasedMovies.forEach((m) => { if (m.inCinemas) m.audienceRating = Math.max(0, Math.min(100, m.audienceRating + ce.boxOfficeBuzzDelta)); });
      }
      if (ce.socialDriftPct !== 0) {
        const hub = SocialsService.getState();
        if (hub?.followers) {
          for (const k of Object.keys(hub.followers)) hub.followers[k as keyof typeof hub.followers] = Math.max(0, Math.round((hub.followers[k as keyof typeof hub.followers] || 0) * (1 + ce.socialDriftPct)));
          SocialsService.saveState(hub);
        }
      }
    } catch (e) { console.error('Event Chains tick error:', e); }

    // NPC LIVES CONTINUE (Roadmap 2.4) — the town lives its own life every
    // End Week: marry/partner, flop, hit, award, retire, feud, mentor,
    // betray. Runs after drama + chains and benches their subjects, so it
    // links the town instead of duplicating their stories. Player effects
    // only from real connections (signed rep, booked co-star, earned mentor).
    try {
      const livesSnap = buildNpcLivesSnapshot(p, updatedRelationships, updatedBookedProjects);
      const livesRes = processNpcLivesWeek(loadNpcLivesState(), livesSnap);
      saveNpcLivesState(livesRes.state); setNpcLivesState(livesRes.state);
      livesRes.headlines.forEach((h) => { worldNews.push(h); socialTrending.push(h); });
      livesRes.inbox.forEach((m) => updatedInbox.unshift({
        id: `msg_npclives_${newYear}_${newWeek}_${Math.random().toString(36).slice(2, 6)}`,
        category: 'SOCIAL', sender: 'Hollywood Insider', senderRole: 'Town Lives Desk',
        senderAvatar: '', subject: m.subject, body: m.body,
        date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
      } as InboxMessage));
      applyNpcLivesWorldSide(livesRes, newWeek, newYear);
      const le = livesRes.playerEffects;
      p.fans = Math.max(0, p.fans + le.fansDelta);
      p.fameXp = Math.max(0, p.fameXp + le.fameXpDelta);
      p.publicReputation = Math.max(0, Math.min(100, (p.publicReputation ?? 50) + le.publicRepDelta));
      p.industryRespect = Math.max(0, Math.min(100, (p.industryRespect ?? 50) + le.industryDelta));
      if (le.boxOfficeBuzzDelta !== 0) {
        finalReleasedMovies.forEach((m) => { if (m.inCinemas) m.audienceRating = Math.max(0, Math.min(100, m.audienceRating + le.boxOfficeBuzzDelta)); });
      }
      if (livesRes.relationshipUpdates.length) {
        updatedRelationships = updatedRelationships.map((r) => {
          const u = livesRes.relationshipUpdates.find((x) => x.id === r.id);
          if (!u) return r;
          return {
            ...r,
            relationshipLevel: Math.max(0, Math.min(100, r.relationshipLevel + u.levelDelta)),
            ...(u.unavailableReason ? { matchStatus: 'BUSY' as const, matchDeclineReason: `${u.unavailableReason} (Town Lives, Week ${newWeek})` } : {}),
          };
        });
      }
      if (livesRes.rivalUpdates.length) {
        try {
          const empire = EmpireService.getState(p);
          let touched = false;
          empire.rivalries = (empire.rivalries || []).map((r: any) => {
            const u = livesRes.rivalUpdates.find((x) => x.name === r.name);
            if (!u || r.resolved) return r;
            touched = true;
            return {
              ...r,
              rivalryScore: Math.max(0, Math.min(100, (r.rivalryScore || 0) + u.rivalryScoreDelta)),
              lastEventDescription: u.note,
              mediaHeadlines: [u.note, ...(r.mediaHeadlines || [])].slice(0, 12),
            };
          });
          if (touched) EmpireService.saveState(empire);
        } catch { /* rivals not spawned yet */ }
      }
    } catch (e) { console.error('NPC Lives tick error:', e); }

    // INDUSTRY CYCLES (Roadmap 2.5) — genre booms/busts + phased macro
    // shocks (streaming war, strike, recession, AI actors). Bends casting
    // (above), box-office demand (above) and buzz for films in cinemas.
    // Never invents player fame/fans/money.
    try {
      const indSnap = buildIndustrySnapshot(p, updatedBookedProjects, finalReleasedMovies);
      indSnap.week = newWeek; indSnap.year = newYear;
      const indRes = processIndustryWeek(loadIndustryState(), indSnap);
      saveIndustryState(indRes.state); setIndustryState(indRes.state);
      indRes.headlines.forEach((h) => { worldNews.push(h); socialTrending.push(h); });
      indRes.inbox.forEach((m) => updatedInbox.unshift({
        id: `msg_industry_${newYear}_${newWeek}_${Math.random().toString(36).slice(2, 6)}`,
        category: 'CAREER', sender: 'Hollywood Insider', senderRole: 'Industry Desk',
        senderAvatar: '', subject: m.subject, body: m.body,
        date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
      } as InboxMessage));
      if (indRes.boxOfficeBuzzDelta !== 0) {
        finalReleasedMovies.forEach((m) => { if (m.inCinemas) m.audienceRating = Math.max(0, Math.min(100, m.audienceRating + indRes.boxOfficeBuzzDelta)); });
      }
    } catch (e) { console.error('Industry Cycles tick error:', e); }

    // FALL / COMEBACK (Roadmap 2.7) — a real flop/scandal/divorce/debt can
    // knock a working career down; only real proof (hit, award, viral
    // interview, fan campaign, debt cleared) seals the comeback.
    try {
      const fallSnap = buildFallSnapshot(p, updatedRelationships, updatedBookedProjects, finalReleasedMovies);
      fallSnap.week = newWeek; fallSnap.year = newYear;
      const fallRes = processFallWeek(loadFallState(), fallSnap);
      saveFallState(fallRes.state); setFallState(fallRes.state);
      fallRes.headlines.forEach((h) => { worldNews.push(h); socialTrending.push(h); });
      fallRes.inbox.forEach((m) => updatedInbox.unshift({
        id: `msg_fall_${newYear}_${newWeek}_${Math.random().toString(36).slice(2, 6)}`,
        category: 'CAREER', sender: 'Hollywood Insider', senderRole: 'Comeback Desk',
        senderAvatar: '', subject: m.subject, body: m.body,
        date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
      } as InboxMessage));
      const fe = fallRes.effects;
      p.fans = Math.max(0, p.fans + fe.fansDelta);
      p.fameXp = Math.max(0, p.fameXp + fe.fameXpDelta);
      p.money = Math.max(0, p.money + fe.moneyDelta);
      p.publicReputation = Math.max(0, Math.min(100, (p.publicReputation ?? 50) + fe.publicRepDelta));
      p.industryRespect = Math.max(0, Math.min(100, (p.industryRespect ?? 50) + fe.industryDelta));
      if (fe.partnerAffectionDelta !== 0) {
        const partnerNpc = updatedRelationships.find((r) => r.id === p.activeRelationshipId)
          || updatedRelationships.find((r) => ['Exclusive', 'Engaged', 'Married'].includes(r.stage));
        if (partnerNpc) updatedRelationships = updatedRelationships.map((r) => r.id === partnerNpc.id
          ? { ...r, relationshipLevel: Math.max(0, Math.min(100, r.relationshipLevel + fe.partnerAffectionDelta)) } : r);
      }
      if (fe.boxOfficeBuzzDelta !== 0) {
        finalReleasedMovies.forEach((m) => { if (m.inCinemas) m.audienceRating = Math.max(0, Math.min(100, m.audienceRating + fe.boxOfficeBuzzDelta)); });
      }
      if (fe.socialDriftPct !== 0) {
        const hub = SocialsService.getState();
        if (hub?.followers) {
          for (const k of Object.keys(hub.followers)) hub.followers[k as keyof typeof hub.followers] = Math.max(0, Math.round((hub.followers[k as keyof typeof hub.followers] || 0) * (1 + fe.socialDriftPct)));
          SocialsService.saveState(hub);
        }
      }
    } catch (e) { console.error('Fall/Comeback tick error:', e); }

    // LEGACY RECORDS (Roadmap 2.8) — town records, real player values.
    try {
      const legSnap = buildLegacySnapshot(p, updatedRelationships, finalReleasedMovies);
      legSnap.week = newWeek; legSnap.year = newYear;
      const legRes = processLegacyWeek(loadLegacyState(), legSnap);
      saveLegacyState(legRes.state); setLegacyState(legRes.state);
      legRes.headlines.forEach((h) => { worldNews.push(h); socialTrending.push(h); });
      legRes.inbox.forEach((m) => updatedInbox.unshift({
        id: `msg_legacy_${newYear}_${newWeek}_${Math.random().toString(36).slice(2, 6)}`,
        category: 'CAREER', sender: 'Hollywood Insider', senderRole: 'Legacy Desk',
        senderAvatar: '', subject: m.subject, body: m.body,
        date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
      } as InboxMessage));
      p.fans = Math.max(0, p.fans + legRes.fansDelta);
      p.fameXp = Math.max(0, p.fameXp + legRes.fameXpDelta);
    } catch (e) { console.error('Legacy Records tick error:', e); }

    // WEEKLY CHALLENGES + STREAKS (Roadmap 2.9) — evaluate the ending
    // week's real deltas, pay the modest capped reward once, stage the
    // new week's rotated set from the real new-week baseline.
    try {
      const prevAbs = challengeAbsWeek(newWeek, newYear) - 1;
      const prevWeekNum = prevAbs - Math.floor((prevAbs - 1) / 52) * 52;
      const prevYearNum = Math.floor((prevAbs - 1) / 52);
      const endingSnap = buildChallengeSnapshot(p, updatedRelationships, updatedBookedProjects, saveData.auditions);
      endingSnap.week = prevWeekNum; endingSnap.year = prevYearNum;
      const nextSnap = buildChallengeSnapshot(p, updatedRelationships, updatedBookedProjects, saveData.auditions);
      const chRes = processChallengeWeek(loadChallengeState(), endingSnap, nextSnap);
      saveChallengeState(chRes.state); setChallengeState(chRes.state);
      chRes.headlines.forEach((h) => { worldNews.push(h); socialTrending.push(h); });
      chRes.inbox.forEach((m) => updatedInbox.unshift({
        id: `msg_challenges_${newYear}_${newWeek}_${Math.random().toString(36).slice(2, 6)}`,
        category: 'CAREER', sender: 'Hollywood Insider', senderRole: 'Challenges Desk',
        senderAvatar: '', subject: m.subject, body: m.body,
        date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
      } as InboxMessage));
      p.fans = Math.max(0, p.fans + chRes.fansDelta);
      p.fameXp = Math.max(0, p.fameXp + chRes.fameXpDelta);
      p.money = Math.max(0, p.money + chRes.moneyDelta);
    } catch (e) { console.error('Weekly Challenges tick error:', e); }

    // UNLOCK LADDER (Roadmap 2.10) — doors whose real requirements
    // are newly met open with headline + inbox; open doors stay open.
    try {
      const ladSnap = buildLadderSnapshot(p);
      ladSnap.week = newWeek; ladSnap.year = newYear;
      const ladRes = processLadderWeek(loadLadderState(), ladSnap);
      saveLadderState(ladRes.state); setLadderState(ladRes.state);
      ladRes.headlines.forEach((h) => { worldNews.push(h); socialTrending.push(h); });
      ladRes.inbox.forEach((m) => updatedInbox.unshift({
        id: `msg_ladder_${newYear}_${newWeek}_${Math.random().toString(36).slice(2, 6)}`,
        category: 'CAREER', sender: 'Hollywood Insider', senderRole: 'Doors Desk',
        senderAvatar: '', subject: m.subject, body: m.body,
        date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
      } as InboxMessage));
      p.fameXp = Math.max(0, p.fameXp + ladRes.fameXpDelta);
    } catch (e) { console.error('Unlock Ladder tick error:', e); }

    // MEMORY DEEPER (Roadmap 2.11) — aged receipts resurface on a
    // rotating surface: interview trap, socials, casting, press.
    try {
      const memSnap = buildMemorySnapshot(p, updatedRelationships);
      memSnap.week = newWeek; memSnap.year = newYear;
      const memRes = processMemoryWeek(loadMemoryState(), memSnap);
      saveMemoryState(memRes.state); setMemoryState(memRes.state);
      memRes.headlines.forEach((h) => { worldNews.push(h); socialTrending.push(h); });
      memRes.inbox.forEach((m) => updatedInbox.unshift({
        id: `msg_memory_${newYear}_${newWeek}_${Math.random().toString(36).slice(2, 6)}`,
        category: 'SOCIAL', sender: 'Hollywood Insider', senderRole: 'Receipts Desk',
        senderAvatar: '', subject: m.subject, body: m.body,
        date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear,
      } as InboxMessage));
      p.fans = Math.max(0, p.fans + memRes.effects.fansDelta);
      p.fameXp = Math.max(0, p.fameXp + memRes.effects.fameXpDelta);
      p.publicReputation = Math.max(0, Math.min(100, (p.publicReputation ?? 50) + memRes.effects.publicRepDelta));
      p.industryRespect = Math.max(0, Math.min(100, (p.industryRespect ?? 50) + memRes.effects.industryDelta));
      if (memRes.effects.socialDriftPct !== 0) {
        const hub = SocialsService.getState();
        if (hub?.followers) {
          for (const k of Object.keys(hub.followers)) hub.followers[k as keyof typeof hub.followers] = Math.max(0, Math.round((hub.followers[k as keyof typeof hub.followers] || 0) * (1 + memRes.effects.socialDriftPct)));
          SocialsService.saveState(hub);
        }
      }
    } catch (e) { console.error('Memory Deeper tick error:', e); }


    // Birthday announcement on the week the year rolls over
    if (birthdayThisWeek) {
      worldNews.push(`🎂 HAPPY BIRTHDAY, ${p.firstName}! You turned ${p.age} this week.`);
    }

    // Achievement rewards are REAL income — paid on top of the weekly total,
    // at reduced rates: fame at the global slow-burn fraction, cash at half
    if (achievementRewardCash > 0) p.money = (p.money || 0) + Math.floor(achievementRewardCash * 0.5);
    if (achievementRewardXp > 0) p.fameXp = (p.fameXp || 0) + scaleFameXp(achievementRewardXp);

    // Year-end tax filing settles (refund deposited / balance due + audit penalty collected)
    if (taxFilingAdjustment !== 0) {
      p.money = Math.max(0, (p.money || 0) + taxFilingAdjustment);
    }

    // Synchronize Network Banking & Record Itemized Bank Transactions
    if (!networkState.bankAccount) {
      networkState.bankAccount = {
        checkingBalance: p.money,
        savingsBalance: 0,
        savingsApy: 0.025,
        businessBalance: 0,
        investmentBalance: 0,
        offshoreBalance: 0,
        offshoreApy: 0.04,
        activeLoans: [],
        loanHistory: [],
        preGeneratedOffers: [],
        creditScore: 320,
        bankReputation: 50,
        reputationRating: 'CCC',
        transactionHistory: [],
      };
    }
    networkState.bankAccount.checkingBalance = p.money;

    const weeklyTxList: any[] = [];
    if (salaryEarnedThisWeek > 0) {
      weeklyTxList.push({ id: `tx_sal_${Date.now()}_1`, title: 'Studio Salary Deposit', amount: salaryEarnedThisWeek, type: 'INCOME', category: 'SALARY', dateText: dateInfo.fullDateText, week: newWeek });
    }
    if (royaltiesEarnedThisWeek > 0) {
      weeklyTxList.push({ id: `tx_roy_${Date.now()}_2`, title: 'SAG Residuals & Royalties', amount: royaltiesEarnedThisWeek, type: 'INCOME', category: 'ROYALTIES', dateText: dateInfo.fullDateText, week: newWeek });
    }
    if (fanClubDuesIncomeThisWeek > 0) {
      weeklyTxList.push({ id: `tx_fan_${Date.now()}_3`, title: 'Fan Club Weekly Dues', amount: fanClubDuesIncomeThisWeek, type: 'INCOME', category: 'FAN_CLUB', dateText: dateInfo.fullDateText, week: newWeek });
    }
    if (merchProfitIncomeThisWeek > 0) {
      weeklyTxList.push({ id: `tx_mch_${Date.now()}_4`, title: 'Merchandise Net Revenue', amount: merchProfitIncomeThisWeek, type: 'INCOME', category: 'MERCHANDISE', dateText: dateInfo.fullDateText, week: newWeek });
    }
    if (propertyIncomeThisWeek > 0) {
      weeklyTxList.push({ id: `tx_prp_${Date.now()}_5`, title: 'Real Estate Rental Income', amount: propertyIncomeThisWeek, type: 'INCOME', category: 'REAL_ESTATE', dateText: dateInfo.fullDateText, week: newWeek });
    }
    if (livingExpense > 0) {
      weeklyTxList.push({ id: `tx_liv_${Date.now()}_6`, title: 'Personal Living Expenses', amount: -livingExpense, type: 'EXPENSE', category: 'LIVING', dateText: dateInfo.fullDateText, week: newWeek });
    }
    if (prRetainerExpensesThisWeek > 0) {
      weeklyTxList.push({ id: `tx_prr_${Date.now()}_7`, title: 'PR Agency Retainer', amount: -prRetainerExpensesThisWeek, type: 'EXPENSE', category: 'REPRESENTATION', dateText: dateInfo.fullDateText, week: newWeek });
    }
    if (legalRetainerExpensesThisWeek > 0) {
      weeklyTxList.push({ id: `tx_lgl_${Date.now()}_8`, title: 'Law Firm Legal Retainer', amount: -legalRetainerExpensesThisWeek, type: 'EXPENSE', category: 'REPRESENTATION', dateText: dateInfo.fullDateText, week: newWeek });
    }
    if (propertyExpensesThisWeek > 0) {
      weeklyTxList.push({ id: `tx_prpexp_${Date.now()}_9`, title: 'Property Upkeep & Mortgage', amount: -propertyExpensesThisWeek, type: 'EXPENSE', category: 'RENT_MORTGAGE', dateText: dateInfo.fullDateText, week: newWeek });
    }
    if (vehicleExpensesThisWeek > 0) {
      weeklyTxList.push({ id: `tx_vehexp_${Date.now()}_10`, title: 'Garage & Fleet Upkeep & Maintenance Staff', amount: -vehicleExpensesThisWeek, type: 'EXPENSE', category: 'VEHICLE', dateText: dateInfo.fullDateText, week: newWeek });
    }
    if (fleetIncomeThisWeek > 0) {
      weeklyTxList.push({ id: `tx_fleet_${Date.now()}_10b`, title: 'Fleet Charter Income', amount: fleetIncomeThisWeek, type: 'INCOME', category: 'VEHICLE', dateText: dateInfo.fullDateText, week: newWeek });
    }
    if (securityExpensesThisWeek > 0) {
      weeklyTxList.push({ id: `tx_secexp_${Date.now()}_11`, title: 'Personal Security Detail', amount: -securityExpensesThisWeek, type: 'EXPENSE', category: 'SECURITY', dateText: dateInfo.fullDateText, week: newWeek });
    }

    for (const [i, led] of commissionLedger.entries()) {
      weeklyTxList.push({ id: `tx_comm_${Date.now()}_${i}`, title: `${led.role} Commission — ${led.name} (${led.percent}%)`, amount: -led.amount, type: 'EXPENSE', category: 'REPRESENTATION', dateText: dateInfo.fullDateText, week: newWeek });
    }
    // Social payouts MUST appear as bank transaction lines (they used to
    // credit silently, which is why the money looked fake).
    for (const [i, led] of socialPayoutLedger.entries()) {
      weeklyTxList.push({ id: `tx_social_${Date.now()}_${i}`, title: `${led.platform} Creator Payout (gross $${led.gross.toLocaleString()}, tax -$${led.tax.toLocaleString()})`, amount: led.net, type: 'INCOME', category: 'SOCIAL_PAYOUT', dateText: dateInfo.fullDateText, week: newWeek });
    }
    if (weeklyTxList.length > 0) {
      networkState.bankAccount.transactionHistory = [...weeklyTxList, ...(networkState.bankAccount.transactionHistory || [])].slice(0, 100);
    }

    const summary = NetworkService.calculateFinancialSummary(networkState, p.money);
    p.netWorth = summary.netWorth;

    NetworkService.saveState(networkState);
    NetworkService.updateForbesAndBankableRankings(p);

    // ---- Roadmap 3 #3 LEGACY tick: retainers, achievements, snapshots ----
    let legacyNext = normalizeLegacy(saveData.legacy);
    try {
      // Migrate pre-existing lawyer/publicist hires into real contracts
      // (advisor/security/marketing are NEVER auto-hired).
      const repMig = RepresentationService.getState();
      const migrateSeat = (cat: RetainerCategory, tierName: string, fee: number) => {
        if (tierName && tierName !== 'None' && !legacyNext.retainers[cat]) {
          const offer = RETAINER_OFFERS.find((o) => o.category === cat && o.repTier === tierName)
            || RETAINER_OFFERS.find((o) => o.category === cat && o.tier === 2)!;
          legacyNext = hireRetainer(legacyNext, { ...offer, weeklyCost: fee || offer.weeklyCost }, newWeek, newYear).state;
        }
      };
      migrateSeat('LAWYER', repMig.lawFirm.hiredFirmTier, repMig.lawFirm.weeklyRetainerFee);
      migrateSeat('PUBLICIST', repMig.pr.hiredAgencyTier, repMig.pr.weeklyRetainerFee);

      const retTick = processRetainerWeek(legacyNext, p, newWeek, newYear);
      legacyNext = retTick.state;
      if (retTick.extraWeeklyCost > 0) {
        p.money = Math.max(0, p.money - retTick.extraWeeklyCost);
        for (const cat of Object.keys(legacyNext.retainers) as RetainerCategory[]) {
          const c = legacyNext.retainers[cat];
          if (c && cat !== 'LAWYER' && cat !== 'PUBLICIST' && !c.paused) {
            weeklyTxList.push({ id: `tx_ret_${cat}_${Date.now()}`, title: `${c.providerName} Retainer`, amount: -c.weeklyCost, type: 'EXPENSE', category: 'REPRESENTATION', dateText: dateInfo.fullDateText, week: newWeek });
          }
        }
      }
      if (retTick.moneyDelta !== 0) p.money = Math.max(0, p.money + retTick.moneyDelta);
      if (retTick.fansDelta !== 0) p.fans = Math.max(0, (p.fans || 0) + retTick.fansDelta);
      retTick.headlines.forEach((h) => { worldNews.push(h); repContracts.push(h); });
      for (const cat of retTick.expired) {
        if (cat === 'LAWYER' || cat === 'PUBLICIST') {
          const rep = RepresentationService.getState();
          if (cat === 'LAWYER') { rep.lawFirm.hiredFirmTier = 'None' as any; rep.lawFirm.weeklyRetainerFee = 0; }
          else { rep.pr.hiredAgencyTier = 'None' as any; rep.pr.weeklyRetainerFee = 0; }
          RepresentationService.saveState(rep);
        }
        newTimelineEvents.unshift({ id: `tl_retexp_${cat}_${newYear}_${newWeek}`, year: newYear, week: newWeek, category: 'MILESTONE', title: `${cat.charAt(0) + cat.slice(1).toLowerCase()} contract complete`, description: 'Retainer term ended with no penalty. Renew or hire a new firm in the Retainer Hub.' });
      }

      // Achievements (permanent) + real rewards
      const metrics = buildMetrics({
        player: p, released: finalReleasedMovies, booked: updatedBookedProjects,
        trophies: [...awardsTrophies, ...(saveData.trophies || [])],
        awardHistory: [...awardsRecords, ...(saveData.awardHistory || [])],
        socialFollowers: getSocialFollowers(), relationships: updatedRelationships,
        legacy: legacyNext, historyCount: (saveData.careerTimeline || []).length + newTimelineEvents.length,
      });
      let achEval = evaluateAchievements(legacyNext, metrics, newWeek, newYear);
      metrics['completion percent'] = achEval.pct;
      achEval = evaluateAchievements(achEval.state, metrics, newWeek, newYear);
      legacyNext = achEval.state;
      for (const def of achEval.newlyUnlocked) {
        p.money = Math.max(0, p.money + def.rewardCash);
        legacyAchievementCashThisWeek += def.rewardCash;
        p.fameXp = Math.max(0, (p.fameXp || 0) + scaleFameXp(def.rewardFame));
        worldNews.push(`🏆 Achievement unlocked: ${def.title} (+$${def.rewardCash.toLocaleString()})`);
        newTimelineEvents.unshift({ id: `tl_ach_${def.id}`, year: newYear, week: newWeek, category: 'MILESTONE', title: `Achievement: ${def.title}`, description: `${def.description} Reward +$${def.rewardCash.toLocaleString()}. Completion ${achEval.pct}%.` });
        updatedInbox.unshift({ id: `msg_ach_${def.id}_${Date.now()}`, category: 'CAREER', sender: 'Hollywood Legacy', senderRole: 'Achievements Desk', senderAvatar: '', subject: `🏆 Achievement unlocked: ${def.title}`, body: `${def.description}\n\nReward: +$${def.rewardCash.toLocaleString()} cash and fame. Completion is now ${achEval.pct}% — unlocks are permanent.`, date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: newYear } as InboxMessage);
      }

      legacyNext = pushSnapshot(legacyNext, {
        week: newWeek, year: newYear, money: p.money, fans: p.fans || 0,
        fameXp: p.fameXp || 0, netWorth: p.netWorth || p.money, movies: finalReleasedMovies.length,
      });
      if (networkState.bankAccount) {
        networkState.bankAccount.checkingBalance = p.money;
        if (weeklyTxList.length > 0) networkState.bankAccount.transactionHistory = [...weeklyTxList, ...(networkState.bankAccount.transactionHistory || [])].slice(0, 100);
        NetworkService.saveState(networkState);
      }
      if (!(saveData.careerTimeline || []).length && !newTimelineEvents.length) {
        newTimelineEvents.unshift({ id: 'tl_arrival', year: newYear, week: newWeek, category: 'MILESTONE', title: 'Arrived in Hollywood', description: `${p.firstName} ${p.lastName} began the climb — every major event from here is recorded.` });
      }
    } catch (e) { console.error('Legacy tick error:', e); }

    // Roadmap 3 #4 DYNASTY: invisible lifespan (80-95) ends -> heir takes
    // over the family tree; unfinalized will + kids = property fight.
    try {
      p.dynasty = RelationshipEngine.ensureDynasty(p);
      const succession = RelationshipEngine.checkSuccession(p, updatedRelationships);
      if (succession) {
        p = succession.updatedPlayer;
        updatedRelationships = succession.updatedRelationships;
        worldNews.push(succession.message);
        updatedInbox.unshift({
          id: `msg_succession_${Date.now()}`, category: 'RELATIONSHIPS', sender: 'Family Estate',
          senderRole: 'Dynasty', senderAvatar: '', subject: succession.heirName ? `🕊️ A new generation: ${succession.heirName}` : '🕊️ The dynasty ends',
          body: succession.message, date: dateInfo.fullDateText, read: false, dateWeek: newWeek, dateYear: p.dateYear,
        } as InboxMessage);
        newTimelineEvents.unshift({ id: `tl_succession_${Date.now()}`, year: p.dateYear, week: newWeek, category: 'MILESTONE', title: succession.heirName ? `Succession: ${succession.heirName} takes over` : 'Dynasty ended', description: succession.message });
      }
    } catch (e) { console.error('Dynasty succession error:', e); }

    // WEEKLY MONEY LEDGER (2026-12-25): net change = actual cash movement,
    // itemised line by line so Week Complete always reconciles exactly.
    // Tax withholding is an expense line (it used to hide: pay $1,297,
    // expenses $0, net $1,232). Achievement cash is income, shown once.
    const actualNetWeeklyChange = Math.round((p.money || 0) - startMoney);
    const weeklyLedger = buildWeeklyLedger([
      { label: 'Salary & job pay (breakdown below)', amount: salaryEarnedThisWeek },
      { label: 'Royalties & residuals', amount: royaltiesEarnedThisWeek },
      { label: 'Business income', amount: posBusinessIncome },
      { label: 'Business losses', amount: -negBusinessLoss },
      { label: 'Property rent collected', amount: propertyIncomeThisWeek },
      { label: 'Fleet charter income', amount: fleetIncomeThisWeek },
      { label: 'Endorsements & sponsorships', amount: endorsementIncomeThisWeek + sponsorshipIncomeThisWeek },
      { label: 'Streaming income', amount: streamingIncomeThisWeek },
      { label: 'Studio income', amount: studioIncomeThisWeek },
      { label: 'Hub & media income', amount: hubIncomeThisWeek + interviewFeeIncomeThisWeek },
      { label: 'Bankroll & investments', amount: bankrollIncomeThisWeek },
      { label: 'Acquisitions', amount: acquisitionsIncomeThisWeek },
      { label: 'Relationship money', amount: relMoneyDelta },
      { label: 'Social creator payouts', amount: socialBankPayoutsCredited },
      { label: 'Achievement rewards', amount: Math.floor(achievementRewardCash * 0.5) + legacyAchievementCashThisWeek },
      { label: 'Tax filing settlement', amount: taxFilingAdjustment },
      { label: 'Living expenses', amount: -livingExpense },
      { label: 'Property upkeep & mortgage', amount: -propertyExpensesThisWeek },
      { label: 'Garage & fleet upkeep', amount: -vehicleExpensesThisWeek },
      { label: 'Security', amount: -securityExpensesThisWeek },
      { label: 'PR retainer', amount: -prRetainerExpensesThisWeek },
      { label: 'Law firm retainer', amount: -legalRetainerExpensesThisWeek },
      { label: 'Commissions', amount: -commissionExpensesThisWeek },
      { label: 'Writers', amount: -writerExpensesThisWeek },
      { label: 'Advisors', amount: -advisorExpensesThisWeek },
      { label: 'Health', amount: -healthExpensesThisWeek },
      { label: 'Loan repayments', amount: -loanRepaymentExpensesThisWeek },
      { label: 'Tax withheld', amount: -taxesPaidThisWeek },
    ], actualNetWeeklyChange);

    // Construct Beast Mode Weekly Recap Data
    const recapData: WeeklyRecapData = {
      week: newWeek,
      year: newYear,
      dateRangeText: dateInfo.dateRangeText,
      energyRestored,
      expensesPaid: weeklyLedger.expenses,
      career: {
        movies: careerMovies,
        series: careerSeries,
        auditions: careerAuditions,
        castingResults: careerCastingResults,
        filmingProgress: careerFilmingProgress,
        training: careerTraining,
      },
      finance: {
        income: weeklyLedger.income,
        expenses: weeklyLedger.expenses,
        ledger: weeklyLedger.ledger,
        jobPayLines: jobPayLinesThisWeek,
        salary: salaryEarnedThisWeek,
        royalties: royaltiesEarnedThisWeek,
        residuals: residualsEarnedThisWeek,
        backend: backendEarnedThisWeek,
        streamingRoyalties: streamingEarnedThisWeek,
        merchandiseRoyalties: merchEarnedThisWeek,
        syndicationRoyalties: syndicationEarnedThisWeek,
        internationalRoyalties: internationalEarnedThisWeek,
        businessIncome: businessIncomeThisWeek,
        propertyIncome: propertyIncomeThisWeek,
        boxOfficeWeeklyGross: boxOfficeWeeklyGrossThisWeek,
        endorsementIncome: endorsementIncomeThisWeek + sponsorshipIncomeThisWeek,
        taxes: taxesPaidThisWeek,
        netWeeklyChange: weeklyLedger.net,
      },
      social: {
        followersGained: socialsResult.fanGrowth || 0,
        following: updatedRelationships.filter(r => r.relationshipLevel > 30).length,
        posts: socialPosts,
        trending: socialTrending,
        fanGrowth: fansGainedThisWeek,
        reputationChanges: socialReputation,
      },
      world: {
        news: worldNews,
        tv: worldTv,
        radio: worldRadio,
        streaming: worldStreaming,
        awards: worldAwards,
        industryEvents: worldEvents,
      },
      network: {
        bank: networkBank,
        savings: networkSavings,
        properties: networkProperties,
        vehicles: networkVehicles,
        security: networkSecurity,
        vault: networkVault,
        forbes: networkForbes,
      },
      empire: {
        businesses: empireBusinesses,
        holdingCompany: empireHolding,
        eliteClub: empireElite,
        realEstate: empireRealEstate,
        board: empireBoard,
        expansion: empireExpansion,
      },
      representation: {
        pr: repPr,
        contracts: repContracts,
        media: repMedia,
        brandDeals: repBrandDeals,
        sponsorships: repSponsorships,
        lawFirm: repLawFirm,
      },
      comingNextWeek: {
        upcomingAuditions: nextAuditions,
        moviePremieres: nextPremieres,
        awardShows: nextAwardShows,
        contractDeadlines: nextDeadlines,
        businessLaunches: nextLaunches,
        propertyPayments: nextPayments,
      },
    };

    setLastWeeklyRecap(recapData);

    p.energy = currentEnergy;

    const updatedSaveData: SaveData = {
      ...saveData,
      player: p,
      callboard: updatedCallboard,
      auditions: remainingAuditions,
      bookedProjects: updatedBookedProjects,
      releasedMovies: finalReleasedMovies,
      inbox: updatedInbox,
      relationships: updatedRelationships,
      careerTimeline: [...newTimelineEvents, ...(saveData.careerTimeline || [])],
      trophies: [...awardsTrophies, ...(saveData.trophies || [])],
      awardHistory: [...awardsRecords, ...(saveData.awardHistory || [])],
      awardsSeason: awardsSeasonNext,
      legacy: legacyNext,
    };

    updateSave(updatedSaveData);
    } catch (err) {
      console.error('Error during advanceWeek processing:', err);
    } finally {
      // After brief delay, show the Year-End Awards Night (Week 52) or the Weekly Recap
      setTimeout(() => {
        setIsProcessingWeek(false);
        if (awardNightPending) {
          setActiveModal('award_ceremony');
        } else {
          setActiveModal('weekly_recap');
        }
      }, 1400);
    }
  };

  // Boost Production in Booking
  const boostProduction = (bookingId: string) => {
    const proj = saveData.bookedProjects.find(b => b.id === bookingId);
    if (!proj) return { success: false, message: 'Project not found.' };

    if (saveData.player.energy < 2) {
      return { success: false, message: 'Not enough Energy! Boosting costs 2 Energy.' };
    }

    if (proj.weeksRemaining <= 1) {
      return { success: false, message: 'Filming is already in its final week!' };
    }

    soundService.playClick();

    const updatedBookings = saveData.bookedProjects.map(b => {
      if (b.id === bookingId) {
        return {
          ...b,
          weeksRemaining: b.weeksRemaining - 1,
          boostedThisTurn: true,
        };
      }
      return b;
    });

    const updatedPlayer = {
      ...saveData.player,
      energy: saveData.player.energy - 2,
    };

    updateSave({
      ...saveData,
      player: updatedPlayer,
      bookedProjects: updatedBookings,
    });

    return { success: true, message: 'Spent 2 Energy to boost production progress by 1 week!' };
  };

  // Join SAG-AFTRA Membership
  const joinSAGMembership = () => {
    if (saveData.player.isUnionMember) {
      return { success: false, message: 'You are already an official SAG-AFTRA member!' };
    }

    if (saveData.player.money < 2000) {
      return { success: false, message: 'Requirements not met: You need at least $2,000 in cash.' };
    }

    const totalPrincipal = (saveData.player.principalRolesCount || 0) + (saveData.player.leadRolesCount || 0);
    if (totalPrincipal < 4) {
      return { success: false, message: `Requirements not met: You need 4 Principal or Lead Roles (Current: ${totalPrincipal}/4).` };
    }

    soundService.playFanfare();

    const updatedPlayer: Player = {
      ...saveData.player,
      money: saveData.player.money - 2000,
      isUnionMember: true,
    };

    const newInboxMsg: InboxMessage = {
      id: `msg_sag_unlocked_${Date.now()}`,
      category: 'FINANCE',
      sender: 'SAG-AFTRA Guild',
      senderRole: 'Guild President',
      senderAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=150',
      subject: 'WELCOME TO SAG-AFTRA!',
      body: 'Congratulations! You are officially an active member of SAG-AFTRA. You now have access to Professional Auditions, Major Studio deals, Residual Payments, and Award eligibility.',
      date: `Week ${saveData.player.dateWeek}, ${saveData.player.dateYear}`,
      read: false,
    };

    const sagTimelineEvent = createTimelineEvent(
      saveData.player.dateYear,
      saveData.player.dateWeek,
      'EMPIRE',
      'Joined SAG-AFTRA Guild',
      'Earned official union membership card in SAG-AFTRA, unlocking major studio audition privileges and residual rights.'
    );

    // Record SAG membership fee transaction
    const netState = NetworkService.loadState(updatedPlayer);
    if (!netState.bankAccount) {
      netState.bankAccount = { checkingBalance: updatedPlayer.money, transactionHistory: [] } as any;
    }
    if (!netState.bankAccount.transactionHistory) netState.bankAccount.transactionHistory = [];
    netState.bankAccount.transactionHistory.unshift({
      id: `tx_sag_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      description: `SAG-AFTRA Guild Membership Fee`,
      amount: -2000,
      type: 'EXPENSE',
      category: 'REPRESENTATION',
      week: saveData.player.dateWeek || 1,
    });
    NetworkService.saveState(netState);

    updateSave({
      ...saveData,
      player: updatedPlayer,
      inbox: [newInboxMsg, ...saveData.inbox],
      careerTimeline: [sagTimelineEvent, ...(saveData.careerTimeline || [])],
    });

    addFameXp(35, 'Joined SAG-AFTRA Union');

    return { success: true, message: 'SAG-AFTRA Membership unlocked successfully!' };
  };

  // Movie Release Pipeline Implementation
  const releaseMovie = (projectId: string, config: ReleaseConfig): { success: boolean; message: string } => {
    let result = { success: false, message: 'Project not found or not ready for release.' };

    const proj = saveData.bookedProjects.find((b) => b.id === projectId);
    if (!proj) return result;

    const totalUpfrontCost = (config.marketingBudget || 0) + (config.screenCost || 0) + (config.premiereCost || 0);
    const playerMoney = saveData.player.money || 0;

    if (playerMoney < totalUpfrontCost) {
      return {
        success: false,
        message: `Insufficient funds! You need $${totalUpfrontCost.toLocaleString()} to launch this release package (Current balance: $${playerMoney.toLocaleString()}).`,
      };
    }

    soundService.playClick();

    // Deduct release costs from player money
    const updatedPlayer: Player = {
      ...saveData.player,
      money: playerMoney - totalUpfrontCost,
    };

    if (totalUpfrontCost > 0) {
      const netState = NetworkService.loadState(updatedPlayer);
      if (!netState.bankAccount) {
        netState.bankAccount = { checkingBalance: updatedPlayer.money, transactionHistory: [] } as any;
      }
      if (!netState.bankAccount.transactionHistory) netState.bankAccount.transactionHistory = [];
      netState.bankAccount.transactionHistory.unshift({
        id: `tx_rel_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        description: `Theatrical Release Package: ${proj.movieTitle}`,
        amount: -totalUpfrontCost,
        type: 'EXPENSE',
        category: 'PRODUCTION',
        week: saveData.player.dateWeek || 1,
      });
      NetworkService.saveState(netState);
    }

    // Calculate final accumulated Hype Score
    const baseHype = proj.hypeScore || 40;
    const finalHype = baseHype + (config.marketingHypeBonus || 0) + (config.premiereHypeBonus || 0);

    // Calculate Box Office stats
    const baseBudget = proj.budget || 25000000;
    const screenMult = config.screenMultiplier || 1.0;
    const fameBonus = (updatedPlayer.fameXp || 0) * 3000;
    const actingTalent = updatedPlayer.talents?.acting || 50;
    const dramaTalent = updatedPlayer.talents?.drama || 50;

    const audienceRating = Math.min(100, Math.max(35, Math.floor(65 + (actingTalent * 0.25) + Math.random() * 15)));
    const criticRating = Math.min(100, Math.max(30, Math.floor(60 + (dramaTalent * 0.25) + Math.random() * 20)));
    // P&A is real money (already deducted above); gross earned weekly, week 1 at debut
    const paSpend = Math.max(config.marketingBudget || 0, Math.floor(baseBudget * 0.35));
    const runState = advanceRunWeek(createRun({
      id: proj.id, title: proj.movieTitle, budget: baseBudget, paSpend,
      genre: proj.genre || 'Drama', studioPower: 75,
      awareness: Math.min(96, 18 + finalHype * 0.6 + Math.sqrt(updatedPlayer.fameXp || 0) * 0.9),
      firstChoice: Math.min(92, 14 + audienceRating * 0.6),
      cinemaScore: audienceRating, criticRating, audienceRating,
      fanRush: Math.min(1, (proj.isFranchise ? 0.62 : 0.38) + RepresentationService.fanClubPresaleBoost() / 100), franchise: !!proj.isFranchise,
      releaseWeek: saveData.player.dateWeek, releaseYear: saveData.player.dateYear,
      backendPercent: proj.backendPercent || proj.profitSharePercent || 0,
      platformRelease: baseBudget < 8000000,
    }, saveData.player.dateWeek * 137 + proj.movieTitle.length));
    const openingGross = runState.opening.actuals;
    const domesticGross = runState.cumulativeDomestic;
    const worldwideGross = runState.cumulativeWorldwide;

    const newReleasedMovie: ReleasedMovie = {
      id: `rel_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      movieTitle: proj.movieTitle,
      posterUrl: proj.posterUrl,
      roleType: proj.roleType,
      category: proj.category,
      playerEarnings: proj.salary,
      openingWeekendGross: openingGross,
      domesticGross,
      worldwideGross,
      audienceRating,
      criticRating,
      boxOfficePosition: 1,
      weeksInCinemas: 1,
      awardsWon: 0,
      awardsNominated: 0,
      inCinemas: true,
      studio: proj.studio,
      director: proj.director,
      genre: proj.genre,
      budget: proj.budget,
      sequelCheckWeeks: 0,
      sequelEligibleAfter: 12 + Math.floor(Math.random() * 9),
      sequelOffered: false,
      sequelTarget: baseBudget + paSpend,
      backendPercent: proj.backendPercent,
      profitSharePercent: proj.profitSharePercent,
      boxOfficeBonus: proj.boxOfficeBonus,
      paSpend,
      screens: runState.screens,
      perScreenAverage: runState.pta,
      weeklyLog: runState.weeklyLog,
      runStatus: runState.status,
      releaseWeek: saveData.player.dateWeek + (config.releaseWeekOffset || 0),
      releaseYear: saveData.player.dateYear,
    };

    // Remove from active bookedProjects
    const updatedBooked = saveData.bookedProjects.filter((b) => b.id !== projectId);

    // Add to releasedMovies
    (newReleasedMovie as any).runState = runState;
    const updatedReleased = [newReleasedMovie, ...(saveData.releasedMovies || [])];

    // Award Fame XP - same paid performance tiers as the weekly
    // auto-release path (flop 5 / indie 15-25 / hit 50-80 / blockbuster
    // 120-180 for a Lead, role share + sequel diminishing applied).
    const releaseFame = releaseFameXpPaid({
      roleType: proj.roleType, budget: baseBudget, openingGross,
      criticRating, audienceRating,
      installmentNo: (proj.isTvSeries || proj.category === 'TV Series') ? (proj.tvSeason || 1) : (proj.franchisePart || 1),
    });

    // Timeline event & inbox message
    const dateInfo = formatCalendarDate(saveData.player.dateYear, saveData.player.dateWeek);
    const releaseTimelineEvent: TimelineEvent = {
      id: `tl_rel_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      year: saveData.player.dateYear,
      week: saveData.player.dateWeek,
      category: 'RELEASE',
      title: `Theatrical Release: ${proj.movieTitle}`,
      description: `"${proj.movieTitle}" opened in ${config.screens.toLocaleString()} theaters with $${(openingGross / 1000000).toFixed(1)}M opening weekend! Premiere: ${config.premiereType}.`,
    };

    const releaseInboxMessage: InboxMessage = {
      id: `msg_rel_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      category: 'CAREER',
      sender: `${proj.studio || 'Studio'} Box Office Reporting`,
      senderRole: 'Box Office Analyst',
      senderAvatar: proj.posterUrl,
      subject: `BOX OFFICE REPORT: "${proj.movieTitle}" Opens at $${(openingGross / 1000000).toFixed(1)}M!`,
      body: `CONGRATULATIONS!\n\n"${proj.movieTitle}" has officially debuted in ${config.screens.toLocaleString()} theaters worldwide!\n\nOPENING WEEKEND SUMMARY:\n• Opening Weekend Gross: $${openingGross.toLocaleString()}\n• Premiere Package: ${config.premiereType}\n• Total Screens: ${config.screens.toLocaleString()} theaters\n• Critic Rating: ${criticRating}%\n• Audience Score: ${audienceRating}%\n\nView full box office performance in your IMDb Releases tab!`,
      date: dateInfo.fullDateText,
      read: false,
    };

    const updatedTimeline = [releaseTimelineEvent, ...(saveData.careerTimeline || [])];
    const updatedInbox = [releaseInboxMessage, ...saveData.inbox];

    addToast(
      'Success',
      `THEATRICAL RELEASE: ${proj.movieTitle}`,
      `Opened at $${(openingGross / 1000000).toFixed(1)}M across ${config.screens.toLocaleString()} screens! (${config.premiereType})`
    );

    // Publish Hollywood Insider Trade Article
    try {
      HollywoodInsiderService.onMovieReleased(newReleasedMovie.movieTitle, newReleasedMovie.studio || 'The studio', newReleasedMovie.budget || 0, saveData.player.dateWeek || 1, saveData.player.dateYear || 2026);
    } catch (e) {
      console.error('Error publishing Hollywood Insider release article:', e);
    }

    updateSave({
      ...saveData,
      player: updatedPlayer,
      bookedProjects: updatedBooked,
      releasedMovies: updatedReleased,
      careerTimeline: updatedTimeline,
      inbox: updatedInbox,
    });
    // After updateSave so the functional fame update lands on top of it
    // (previously it was overwritten by the direct save). Paid amount.
    addFameXp(releaseFame, `Theatrical Release: ${proj.movieTitle}`, { alreadyPaid: true });

    return {
      success: true,
      message: `Successfully released "${proj.movieTitle}"! Opening Weekend Gross: $${openingGross.toLocaleString()}.`,
    };
  };

  // Dating Profile Setup — preference filters the matchmaking pool for real:
  // stranger candidates are regenerated to match it; connections/exes stay.
  const setupDatingProfile = (gender: Gender, age: number, country: string, preference: 'Men' | 'Women' | 'Everyone') => {
    soundService.playClick();
    const kept = saveData.relationships.filter((r) => r.stage !== 'Stranger' || r.isEx);
    const fresh = generateNpcProfiles(Math.max(8, 12 - kept.length), {
      preference, excludeNames: kept.map((r) => r.name),
    });
    updateSave({
      ...saveData,
      player: { ...saveData.player, gender, datingProfile: { gender, age, country, preference, created: true } },
      relationships: [...kept, ...fresh],
    });
  };

  // Interact with NPC — Pass refreshes with a NEW person (never a clone);
  // Interested goes through the match engine (declines are real, no
  // guaranteed match, no corrupted 'Match' stage).
  const interactNpc = (npcId: string, action: 'Interested' | 'Pass') => {
    soundService.playClick();
    const target = saveData.relationships.find((n) => n.id === npcId);
    if (!target) return;
    const others = saveData.relationships.filter((n) => n.id !== npcId);
    if (action === 'Pass') {
      const fresh = generateNpcProfiles(1, {
        preference: saveData.player.datingProfile?.preference,
        excludeNames: saveData.relationships.map((n) => n.name),
      })[0];
      updateSave({ ...saveData, relationships: [...others, fresh] });
      return;
    }
    const res = RelationshipEngine.processMatchAttempt(saveData.player, target, {
      hasSpouse: saveData.relationships.some((r) => r.stage === 'Married' || r.stage === 'Family'),
      hasPartner: saveData.relationships.some((r) => ['Exclusive', 'Partner', 'Engaged'].includes(r.stage)),
    });
    if (res.status === 'ACCEPTED') {
      const msg: InboxMessage = {
        id: `msg_match_${Date.now()}`, category: 'RELATIONSHIPS', sender: target.name,
        senderRole: target.occupation, senderAvatar: target.avatar,
        subject: `It's a Match with ${target.name}!`,
        body: `Hey! I saw your profile and liked what I saw. ${res.message} Let's get to know each other — no rush, no guarantees.`,
        date: `Week ${saveData.player.dateWeek}, ${saveData.player.dateYear}`, read: false,
      };
      updateSave({ ...saveData, relationships: [...others, res.updatedNpc], inbox: [msg, ...saveData.inbox] });
    } else {
      // Declined/busy/etc: they leave the pool, a fresh candidate arrives.
      const fresh = generateNpcProfiles(1, {
        preference: saveData.player.datingProfile?.preference,
        excludeNames: saveData.relationships.map((n) => n.name),
      })[0];
      const msg: InboxMessage = {
        id: `msg_nomatch_${Date.now()}`, category: 'RELATIONSHIPS', sender: 'Star Match',
        senderRole: 'Matchmaking', senderAvatar: target.avatar,
        subject: `No match with ${target.name}`, body: res.message,
        date: `Week ${saveData.player.dateWeek}, ${saveData.player.dateYear}`, read: false,
      };
      updateSave({ ...saveData, relationships: [...others, fresh], inbox: [msg, ...saveData.inbox] });
    }
  };

  // Send Gift to NPC
  const sendGiftToNpc = (npcId: string, gift: GiftItem) => {
    if (saveData.player.money < gift.price) {
      return { success: false, message: `You need $${gift.price.toLocaleString()} to purchase ${gift.name}.` };
    }

    soundService.playGoldChime();

    const updatedPlayer = {
      ...saveData.player,
      money: saveData.player.money - gift.price,
    };

    let giftBoostApplied = gift.affinityBoost;
    const updatedRels = saveData.relationships.map(rel => {
      if (rel.id === npcId) {
        const nowAbs = (saveData.player.dateYear || 2026) * 52 + (saveData.player.dateWeek || 1);
        const repeatGift = rel.lastGiftId === gift.id && nowAbs - (rel.lastGiftAbsWeek ?? -99) <= 2;
        giftBoostApplied = Math.max(1, Math.round(gift.affinityBoost * (repeatGift ? 0.35 : 1) * 0.5));
        const newLevel = Math.min(100, rel.relationshipLevel + giftBoostApplied);
        // Gifts raise affinity ONLY — stage advancement goes exclusively
        // through RelationshipEngine.advanceStage (its gates check affinity,
        // trust, compatibility AND weeks). No more fake 'Match'/'Chatting'
        // stages corrupting the ladder.
        return {
          ...rel,
          relationshipLevel: newLevel,
          lastGiftId: gift.id,
          lastGiftAbsWeek: (saveData.player.dateYear || 2026) * 52 + (saveData.player.dateWeek || 1),
          lastInteractionAbsWeek: (saveData.player.dateYear || 2026) * 52 + (saveData.player.dateWeek || 1),
        };
      }
      return rel;
    });

    const netState = NetworkService.loadState(updatedPlayer);
    if (!netState.bankAccount) {
      netState.bankAccount = { checkingBalance: updatedPlayer.money, transactionHistory: [] } as any;
    }
    if (!netState.bankAccount.transactionHistory) netState.bankAccount.transactionHistory = [];
    netState.bankAccount.transactionHistory.unshift({
      id: `tx_gift_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      description: `Gift: ${gift.name}`,
      amount: -gift.price,
      type: 'EXPENSE',
      category: 'PERSONAL',
      week: saveData.player.dateWeek || 1,
    });
    NetworkService.saveState(netState);

    updateSave({
      ...saveData,
      player: updatedPlayer,
      relationships: updatedRels,
    });

    return { success: true, message: `Sent ${gift.name}! Affinity +${giftBoostApplied} (gifts alone never advance a stage).` };
  };

  // Propose — engine gates (stage, weeks, trust, prenup decision, one
  // spouse). Acceptance means ENGAGED; the wedding is a separate paid step.
  const proposeMarriage = (
    venue: 'Church' | 'Beach' | 'Luxury Hotel' | 'Private Estate',
    ringValue: number,
    hasPrenup: boolean
  ) => {
    const partner = saveData.relationships.find((r) => r.id === selectedNpcId)
      || saveData.relationships.find((r) => r.stage === 'Partner' || r.stage === 'Exclusive');
    if (!partner) return { success: false, message: 'No partner selected.' };
    if (saveData.player.money < ringValue) return { success: false, message: 'Not enough cash for this ring.' };
    const withPrenup = hasPrenup && partner.prenupTerms?.status !== 'AGREED'
      ? { ...partner, prenupTerms: { protectCash: true, protectSavings: true, protectBusinesses: true, protectRealEstate: true, protectInvestments: true, protectRoyalties: true, protectLuxuryAssets: false, protectFutureEarnings: true, protectInheritance: true, protectDebtResponsibility: true, status: 'AGREED' as const } }
      : !hasPrenup && !partner.prenupTerms
        ? { ...partner, prenupTerms: { protectCash: false, protectSavings: false, protectBusinesses: false, protectRealEstate: false, protectInvestments: false, protectRoyalties: false, protectLuxuryAssets: false, protectFutureEarnings: false, protectInheritance: false, protectDebtResponsibility: false, status: 'SKIPPED' as const } }
        : partner;
    const res = RelationshipEngine.evaluateProposal(saveData.player, withPrenup, ringValue, {
      hasSpouse: saveData.relationships.some((r) => r.stage === 'Married' || r.stage === 'Family'),
    });
    if (!res.accepted) return { success: false, message: res.message };
    soundService.playFanfare();
    updateSave({
      ...saveData,
      player: { ...saveData.player, money: saveData.player.money - ringValue, weddingVenue: venue, engagementRingValue: ringValue, hasPrenup: withPrenup.prenupTerms?.status === 'AGREED' },
      relationships: saveData.relationships.map((r) => r.id === partner.id
        ? { ...withPrenup, stage: 'Engaged' as const, weeksInCurrentStage: 0 }
        : r),
      inbox: [{
        id: `msg_engaged_${Date.now()}`, category: 'RELATIONSHIPS' as const, sender: partner.name,
        senderRole: 'Fiancé(e)', senderAvatar: partner.avatar,
        subject: `ENGAGED to ${partner.name}!`,
        body: `${res.message} Ring: $${ringValue.toLocaleString()}. Planned venue: ${venue} (wedding costs extra — host it after 4+ weeks engaged). Prenup: ${withPrenup.prenupTerms?.status}.`,
        date: `Week ${saveData.player.dateWeek}, ${saveData.player.dateYear}`, read: false,
      }, ...saveData.inbox],
    });
    return { success: true, message: `Engaged to ${partner.name}! Host the ${venue} wedding after 4+ weeks.` };
  };

  // Have Child — no instant baby: conception roll with your spouse, then a
  // 36-40 week pregnancy, then birth. School choice is stored as preference.
  const haveChild = (schoolType: 'Public School' | 'Private School' | 'Boarding School' | 'University') => {
    const spouse = saveData.relationships.find((r) => r.stage === 'Married' || r.stage === 'Family');
    if (!spouse) return { success: false, message: 'You need a spouse first — children follow marriage.' };
    const res = RelationshipEngine.tryConceive(saveData.player, spouse, '', Math.random() < 0.5 ? 'Female' : 'Male');
    if (!res.success || !res.updatedNpc) return { success: false, message: res.message };
    soundService.playFanfare();
    updateSave({
      ...saveData,
      player: { ...saveData.player, childrenSchoolType: schoolType },
      relationships: saveData.relationships.map((r) => (r.id === spouse.id ? res.updatedNpc! : r)),
    });
    return { success: true, message: `${res.message} Preferred schooling: ${schoolType} (costs apply weekly once born).` };
  };

  // Inbox management
  const markMessageRead = (messageId: string) => {
    const updatedInbox = saveData.inbox.map(m => (m.id === messageId ? { ...m, read: true } : m));
    updateSave({ ...saveData, inbox: updatedInbox });
  };

  const markAllMessagesRead = (category?: string) => {
    soundService.playClick();
    const updatedInbox = saveData.inbox.map(m => {
      if (!category || category === 'ALL' || m.category === category) {
        return { ...m, read: true };
      }
      return m;
    });
    updateSave({ ...saveData, inbox: updatedInbox });
  };

  const deleteMessage = (messageId: string) => {
    soundService.playClick();
    const updatedInbox = saveData.inbox.filter(m => m.id !== messageId);
    updateSave({ ...saveData, inbox: updatedInbox });
  };

  const archiveMessage = (messageId: string) => {
    soundService.playClick();
    const updatedInbox = saveData.inbox.map(m => (m.id === messageId ? { ...m, archived: !m.archived } : m));
    updateSave({ ...saveData, inbox: updatedInbox });
  };

  // Settings updates
  const updateSettings = (newSettings: Partial<GameSettings>) => {
    soundService.playClick();
    const updated = { ...saveData.settings, ...newSettings };
    updateSave({ ...saveData, settings: updated });
  };

  // Manual save
  const manualSave = () => {
    soundService.playGoldChime();
    StorageService.saveGameData(saveData, activeSlot);
    addToast('Information', 'Game Saved', 'Your Hollywood career progress has been saved.');
  };

  // Reset current slot
  const resetGame = () => {
    soundService.playClick();
    const fresh = StorageService.resetSaveData(activeSlot);
    // Reset = fresh town too: no leftover marriages/retirements from the old save.
    stageNpcLives(fresh.player, fresh.relationships, fresh.bookedProjects, emptyNpcLivesState());
    stageIndustry(fresh.player, fresh.bookedProjects, fresh.releasedMovies, emptyIndustryState());
    saveFallState(emptyFallState()); setFallState(emptyFallState());
    saveLegacyState(emptyLegacyState()); setLegacyState(emptyLegacyState());
    saveChallengeState(emptyChallengeState()); setChallengeState(emptyChallengeState());
    saveLadderState(emptyLadderState()); setLadderState(emptyLadderState());
    saveMemoryState(emptyMemoryState()); setMemoryState(emptyMemoryState());
    setSaveData(fresh);
    setCurrentScreen('main_menu');
    setActiveModal('none');
  };

  return (
    <GameContext.Provider
      value={{
        currentScreen,
        setCurrentScreen,
        activeMainTab,
        setActiveMainTab,
        activeModal,
        setActiveModal,
        isProcessingWeek,
        lastWeeklyRecap,
        selectedNpcId,
        setSelectedNpcId,
        saveData,
        player: saveData.player,
        callboard: saveData.callboard,
        auditions: saveData.auditions,
        bookedProjects: saveData.bookedProjects,
        releasedMovies: saveData.releasedMovies,
        inbox: saveData.inbox,
        relationships: saveData.relationships,
        settings: saveData.settings,
        trophies: saveData.trophies || [],
        awardHistory: saveData.awardHistory || [],
        careerTimeline: saveData.careerTimeline || [],
        selectedFycMovieId,
        setSelectedFycMovieId,
        awardCeremonyData,
        setAwardCeremonyData,
        taxStatementData,
        setTaxStatementData,
        launchFycCampaign,
        awardsSeason: awardsSeasonValue,
        socialFollowers: socialFollowersValue,
        dramaState,
        directorState,
        chainState,
        npcLivesState,
        industryState,
        fallState,
        legacyState,
        legacySnapshot: buildLegacySnapshot(saveData.player, saveData.relationships, saveData.releasedMovies),
        challengeState,
        challengeSnapshot: buildChallengeSnapshot(saveData.player, saveData.relationships, saveData.bookedProjects, saveData.auditions),
        ladderState,
        ladderSnapshot: buildLadderSnapshot(saveData.player),
        memoryState,
        chooseFall,
        chooseChain,
        chooseDirector,
        chooseDrama,
        launchAwardCampaign,
        chooseAwardMoment,
        addTimelineEvent,
        legacy: normalizeLegacy(saveData.legacy),
        hireLegacyRetainer,
        cancelLegacyRetainer,
        renewLegacyRetainer,
        saveLegacyPhoto,
        postLegacyPhoto,
        enrollInCourse,
        updatePlayer,
        signAgentContract,
        hireManager,
        terminateRepresentation,
        createNewCharacter,
        applyToCallboard,
        advanceWeek,
        boostProduction,
        joinSAGMembership,
        releaseMovie,
        setupDatingProfile,
        interactNpc,
        sendGiftToNpc,
        proposeMarriage,
        haveChild,
        markMessageRead,
        markAllMessagesRead,
        deleteMessage,
        archiveMessage,
        switchSaveSlot,
        changeTheme,
        updateSettings,
        updateSave,
        persistNow,
        resetGame,
        manualSave,
        addFameXp,
        toasts,
        addToast,
        dismissToast,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};
