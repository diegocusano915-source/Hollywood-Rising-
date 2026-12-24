/**
 * HOLLYWOOD RISING - Empire System Types
 * Complete Phase 5 Empire Architecture Interface Definitions
 */

export type EmpireFeatureId =
  | 'HOLDING_COMPANY'
  | 'BUSINESS_VENTURES'
  | 'REAL_ESTATE'
  | 'RIVALRIES'
  | 'ELITE_CLUB'
  | 'ACTING_ACADEMY'
  | 'TAX_REVENUE'
  | 'ACHIEVEMENTS'
  | 'LEGACY'
  | 'CORPORATE_BOARD'
  | 'GLOBAL_EXPANSION'
  | 'FOUNDATION'
  | 'EMPIRE_DASHBOARD'
  | 'SECURITY'
  | 'INVESTMENTS'
  | 'REPORTS'
  | 'ACQUISITIONS'
  | 'TAX_PLANNER';

export type ExecutiveRole =
  | 'CEO'
  | 'COO'
  | 'CFO'
  | 'Marketing Director'
  | 'Creative Director'
  | 'Legal Counsel'
  | 'HR Director'
  | 'Studio President'
  | 'Operations Director'
  | 'Board Director'
  | 'Subsidiary Manager'
  | 'Tax & Offshore Advisor'
  | 'Auditor'
  | 'PR Director';

export interface Executive {
  id: string;
  name: string;
  role: ExecutiveRole;
  salary: number;
  bonus: number;
  efficiency: number; // 1 - 100
  morale: number; // 1 - 100
  leadership: number; // 1 - 100
  experience: number; // 1 - 100
  negotiation: number; // 1 - 100
  creativity: number; // 1 - 100
  loyalty: number; // 1 - 100
  performance: number; // 1 - 100
  avatarUrl: string;
  background: string;
  yearsEmployed: number;
  /** Roadmap 3 #15 holding staff */
  division?: HoldingDivision;
  duty?: string;
  hiredAbsWeek?: number;
  weeksEmployed?: number;
}

export type HoldingDivision = 'Media' | 'Studio' | 'Property' | 'Group';
export type HoldingTaxStrategy = 'DOMESTIC' | 'BALANCED_OFFSHORE' | 'AGGRESSIVE_OFFSHORE';
export type HoldingPlayerRole = 'CHAIRMAN_CEO' | 'RETIRED_INVESTOR';

export interface HoldingCompany {
  isFormed: boolean;
  name: string;
  logo: string; // Icon or Emblem identifier
  headquarters: string; // 'Beverly Hills' | 'Manhattan' | 'London' | 'Tokyo' | 'Paris' | 'Dubai'
  industryFocus: string;
  ceoName: string;
  executives: Executive[];
  equitySharePercent: number;
  dividendPayoutRate: number; // Percent
  totalValuation: number;
  /** Weekly total-valuation snapshots (newest last, 26 weeks) */
  valuationHistory?: number[];
  /** Roadmap 3 #15 */
  playerRole?: HoldingPlayerRole;
  actingCeoId?: string;
  retireWeeksRemaining?: number;
  retireTotalWeeks?: number;
  taxStrategy?: HoldingTaxStrategy;
  boardConfidence?: number;
  lastWeeklyProfit?: number;
  lastWeeklyDistribution?: number;
  lastWeeklyTax?: number;
  lastWeeklyPayroll?: number;
  lifetimeDistributions?: number;
  lifetimeTaxPaid?: number;
  auditRiskPercent?: number;
  lastAuditAbsWeek?: number;
  holdingLog?: string[];
}

export interface BusinessProduct {
  id: string;
  name: string;
  price: number;
  productionCost: number;
  weeklySales: number;
  rating: number; // 1.0 - 5.0
  reviewsCount: number;
  weeklyRevenue: number;
  launchWeek: number;
  launchYear: number;
}

export type BusinessEmployeeRole =
  | 'CEO'
  | 'Manager'
  | 'Engineer'
  | 'Developer'
  | 'Designer'
  | 'Marketing'
  | 'HR'
  | 'Security'
  | 'Lawyer'
  | 'Accountant'
  | 'Support'
  | 'Warehouse';

export interface BusinessStaffGroup {
  role: BusinessEmployeeRole;
  count: number;
  weeklyCostPerPerson: number;
}

export interface BusinessCompetitor {
  id: string;
  name: string;
  marketShare: number;
  priceLevel: 'Budget' | 'Standard' | 'Premium' | 'Luxury';
  rating: number;
  recentAction: string;
}

export interface BusinessBranch {
  id: string;
  locationName: string;
  staffCount: number;
  weeklyRevenue: number;
  weeklyRent: number;
  status: 'Active' | 'Under Renovation' | 'Closing';
}

export type BusinessPerformanceTrend =
  | 'Growing'
  | 'Declining'
  | 'Industry Leader'
  | 'Losing Market Share'
  | 'Recovering'
  | 'Bankrupt'
  | 'Stable';

/** Roadmap 3 #16 Commercial Ventures */
export type VentureKind = 'RESTAURANT' | 'FASHION' | 'TECH' | 'GYM';
export interface VentureManager { id: string; name: string; quality: number; weeklyWage: number; duty: string; hiredAbsWeek?: number; }
export interface VentureStaffRole { role: string; count: number; weeklyCostPerPerson: number; duty: string; }
export interface VentureLineItem {
  id: string; name: string; category: string; price: number; cost: number;
  popularity: number; active: boolean; soldLastWeek: number; revenueLastWeek: number;
}
export interface VentureDetail {
  kind: VentureKind;
  subtype: string; // cuisine / fashion focus / app type / gym type
  manager?: VentureManager;
  staffRoles: VentureStaffRole[];
  items: VentureLineItem[]; // menu / collection / app tiers / membership tiers
  priceLevel: number; // 0.7 budget .. 1.6 luxury multiplier
  fundingInjected: number;
  lifetimeProfit: number;
  lifetimeToBank: number;
  reviewsCount: number;
  lastReview: string;
  franchiseCount: number;
  marketingWeeks: number;
  // restaurant
  chefQuality?: number; seats?: number;
  // fashion
  collectionName?: string; collectionWeek?: number; trendHeat?: number;
  // tech
  users?: number; subscribers?: number; downloadsLastWeek?: number; churnPct?: number; appVersion?: number;
  // gym
  members?: number; equipmentLevel?: number; equipmentCondition?: number; classesPerWeek?: number;
}
export interface BusinessVenture {
  id: string;
  name: string;
  industry: string; // 30+ choices
  logo: string;
  cashPool: number;
  weeklyRevenue: number;
  weeklyExpenses: number;
  netProfit: number;
  totalValuation: number;
  marketShare: number; // percent
  customerRating: number; // 1.0 - 5.0
  isPublic: boolean;
  totalShares: number;
  sharePrice: number;
  products: BusinessProduct[];
  staff: BusinessStaffGroup[];
  branches?: BusinessBranch[];
  branchesCount?: number;
  employeeBonusPercent?: number;
  salaryMultiplier?: number;
  performanceTrend?: BusinessPerformanceTrend;
  executives: Executive[];
  competitors: BusinessCompetitor[];
  status: 'Active' | 'Distressed' | 'Bankrupt' | 'Acquired' | 'Sold';
  fundingRaised: number;
  foundedWeek: number;
  foundedYear: number;
  /** Weekly revenue snapshots (newest last, 26 weeks) for trend charts */
  revenueHistory?: number[];
  /** Empire realistic engine: business debt, distress clock, real customers */
  debt?: number;
  distressedWeeks?: number;
  customersLastWeek?: number;
  profitHistory?: number[];
  ownerDrawTotal?: number;
  venture?: VentureDetail;
}

export type RealEstateType =
  | 'Hotel'
  | 'Office Tower'
  | 'Shopping Mall'
  | 'Film Lot'
  | 'Apartment Complex'
  | 'Resort'
  | 'Industrial Building'
  | 'Warehouse';

export type PropertyOccupancyStatus =
  | 'Owned'
  | 'Occupied'
  | 'Vacant'
  | 'Rented'
  | 'Under Renovation';

export interface CommercialRealEstate {
  id: string;
  name: string;
  type: RealEstateType;
  location: string;
  purchasePrice: number;
  currentValuation: number;
  weeklyRentalIncome: number;
  weeklyMaintenanceCost: number;
  occupancyRate: number; // percent
  occupancyStatus?: PropertyOccupancyStatus;
  tierLevel: number; // 1 - 5
  isLeased: boolean;
  imageUrl: string;
  /** Weekly valuation snapshots (newest last, 26 weeks) for the sparkline */
  valuationHistory?: number[];
  /** Renovations applied over the property's life */
  upgradesDone?: number;
  /** Empire realistic engine: commercial mortgage */
  mortgageBalance?: number;
  mortgageRatePct?: number;
  weeklyMortgagePayment?: number;
}

export type RealEstatePhase = 'Hot' | 'Stable' | 'Cooling' | 'Slump';

/** Living commercial property market — phase shifts every 3-4 weeks */
export interface RealEstateMarketState {
  phase: RealEstatePhase;
  weeksUntilShift: number;
}

// SECURITY TYPES
export type SecurityCategory =
  | 'Personal Bodyguards'
  | 'Executive Protection'
  | 'Home Security'
  | 'Office Security'
  | 'Cyber Security'
  | 'Travel Security'
  | 'Family Security'
  | 'Event Security';

export interface SecurityPackage {
  id: string;
  name: string;
  category: SecurityCategory;
  weeklyCost: number;
  protectionRating: number; // 1 - 100
  description: string;
  isHired: boolean;
}

export interface SecurityIncident {
  id: string;
  title: string;
  category: SecurityCategory;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  prevented: boolean;
  week: number;
  year: number;
  description: string;
}

export interface SecurityState {
  activePackages: SecurityPackage[];
  incidents: SecurityIncident[];
  overallSecurityScore: number;
}

// INVESTMENT TYPES
export type InvestmentSector =
  | 'Film Studios'
  | 'Technology'
  | 'Retail'
  | 'Healthcare'
  | 'Media'
  | 'Hospitality'
  | 'Real Estate'
  | 'Sports';

export interface InvestmentOpportunity {
  id: string;
  title: string;
  companyName: string;
  sector: InvestmentSector;
  sharePrice: number;
  totalSharesAvailable: number;
  volatility: 'Low' | 'Medium' | 'High' | 'Extreme';
  dividendYieldPercent: number;
  description: string;
  historicalReturnPercent: number;
}

export interface InvestmentPortfolioItem {
  id: string;
  opportunityId: string;
  companyName: string;
  sector: InvestmentSector;
  sharesOwned: number;
  averageBuyPrice: number;
  currentSharePrice: number;
  totalInvested: number;
  currentValue: number;
  totalDividendsEarned: number;
}

export interface InvestmentState {
  portfolio: InvestmentPortfolioItem[];
  totalInvested: number;
  totalCurrentValue: number;
  weeklyDividendYield: number;
}

// REPORT TYPES
export type ReportPeriod = 'Weekly' | 'Monthly' | 'Quarterly' | 'Annual';

export interface BusinessReport {
  id: string;
  period: ReportPeriod;
  week: number;
  year: number;
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  activeBusinessesCount: number;
  topPerformingBusiness: string;
  executiveSummary: string;
  growthRatePercent: number;
  /** Real segment P&L recorded by the weekly tick (newest first entries use this) */
  segments?: { business: number; realEstate: number; hubs: number; academy: number; dividends: number };
}

export interface ReportsState {
  reportsHistory: BusinessReport[];
}

// CORPORATE BOARD & ACQUISITIONS
export interface AcquisitionRequirement {
  minCash: number;
  minBusinessRep: number;
  minStudioRep: number;
  minInvestorConfidence: number;
  minOwnerRelation: number;
  minIndustryRep: number;
  minFinancialStability: number;
}

export interface AcquisitionTargetCompany {
  id: string;
  companyName: string;
  industry: string;
  valuation: number;
  askingPrice: number;
  weeklyRevenue: number;
  weeklyExpenses: number;
  debtLevel: number;
  growthPotential: number; // 1-100
  requirements: AcquisitionRequirement;
  description: string;
  isAcquired?: boolean;
}

export type RivalryLevel =
  | 'Calm'
  | 'Tension'
  | 'Rival'
  | 'Feud'
  | 'Arch Rival'
  | 'Legendary Rival';

export interface RivalryTimelineEvent {
  id: string;
  week: number;
  year: number;
  eventText: string;
  category?: 'Award' | 'Audition' | 'Social Media' | 'Legal' | 'Business' | 'Interview' | 'Peace' | 'General';
}

/**
 * Rival power block — every number is generated RELATIVE to the player's real
 * career stats at spawn time (fame XP, fans, social followers, best box office,
 * awards won) so head-to-head comparisons always reflect the actual save file.
 */
export interface RivalPower {
  fame: number; // comparable to player.fameXp
  fans: number; // comparable to player.fans
  followers: number; // comparable to the player's real total social followers
  boxOffice: number; // comparable to the player's best real worldwide gross
  awards: number; // comparable to player.awardsWon
}

export type RivalPersonalityKind =
  | 'Ruthless' | 'Showman' | 'Method Purist' | 'Corporate Shark'
  | 'Beloved Veteran' | 'Chaos Agent' | 'Quiet Assassin' | 'Legacy Guardian';

export interface RivalPersonality {
  kind: RivalPersonalityKind;
  tagline: string;
  aggression: number;      // 0-100: strikes / stealing appetite
  ego: number;             // 0-100: trash-talk sensitivity
  respectfulness: number;  // 0-100: how fast respect arc can grow
  volatility: number;      // 0-100: career swing size
  workEthic: number;       // 0-100: release cadence / growth
  mediaSavvy: number;      // 0-100: showdown / social edge
}

export type RivalRespectArc = 'Hostile' | 'Grudging' | 'Professional' | 'Mutual Respect' | "Legends' Circle";

export interface RivalCareerState {
  filmsReleased: number;
  hits: number;
  flops: number;
  totalGross: number;       // simulated lifetime gross, grows only on release weeks
  quote: number;            // $ salary quote, moves on hits/flops like the player's
  momentum: number;         // -50..+50
  status: 'Rising' | 'Peak' | 'Steady' | 'Fading' | 'Comeback' | 'Retired';
  lastReleaseWeek?: number;
  nextReleaseWeek: number;
  lastCareerWeek?: number;  // idempotency guard for the weekly sim
  lastFilmTitle?: string;
  lastFilmGross?: number;
}

export interface RivalShowdown {
  kind: 'Opening Weekend' | 'Awards Night' | 'Social War' | 'Premiere Clash';
  scheduledWeek: number;
  resolveWeek: number;
  hype: number;             // builds each week until resolution
  resolved?: boolean;
  winner?: 'player' | 'rival' | 'draw';
  playerScore?: number;
  rivalScore?: number;
}

export interface RivalLegacyVerdict {
  playerPoints: number;
  rivalPoints: number;
  verdict: string;
  lines: string[];
  finalized: boolean;
  week?: number;
  year?: number;
}

// --- Roadmap 2.2: Rival Race (always-on lanes + scheduled clashes) ---
export type RivalRaceLaneKind = 'OPENING' | 'ROLE' | 'BRAND' | 'AWARDS' | 'FOLLOWERS';

export interface RivalRaceLaneState {
  pointsYou: number;
  pointsThem: number;
  streakYou: number;
  streakThem: number;
  lastLeader?: 'you' | 'them' | 'tied';
  lastNote?: string;
}

export interface RivalRaceClash {
  kind: RivalRaceLaneKind;
  title: string;
  scheduledWeek: number; // absolute week
  resolveWeek: number;   // absolute week
  sameWeekend?: boolean; // rival release lands on your opening weekend
  resolved?: boolean;
  winner?: 'player' | 'rival' | 'draw';
  note?: string;
}

export interface RivalRaceState {
  seasonYear: number;
  pointsYou: number;
  pointsThem: number;
  lanes: Record<RivalRaceLaneKind, RivalRaceLaneState>;
  clash: RivalRaceClash | null;
  clashIndex: number;
  clashesWon: number;
  clashesLost: number;
  clashesDrawn: number;
  lastTickWeek?: number; // absolute week idempotency guard
  lastClashWeek?: number;
  history: string[];     // newest first, capped
  seasonTitlesYou: number;
  seasonTitlesThem: number;
}

export interface RivalryNPC {
  id: string;
  name: string;
  role: 'Actor' | 'Director' | 'Producer' | 'Studio Executive' | 'Tech Billionaire' | 'Pop Star';
  avatarUrl: string;
  relationshipLevel: RivalryLevel;
  heatLevel: RivalryLevel;
  rivalryScore: number; // 0 - 100
  cause: string;
  weekStarted: number;
  yearStarted: number;
  career: string;
  moviesTogether: string[];
  awardsCompared: { playerWon: number; rivalWon: number };
  socialMediaActivity: {
    followersCount: number;
    sentiment: 'Aggressive' | 'Passive-Aggressive' | 'Mocking' | 'Respectful';
    trendingHashtag: string;
  };
  timeline: RivalryTimelineEvent[];
  fansCount: number;
  legalHistory: string[];
  businessHistory: string[];
  lastEventDescription: string;
  mediaHeadlines: string[];
  directorSupport: string;
  studioReaction: string;
  peaceProposed?: boolean;
  isBlocked?: boolean;
  // --- War Room engine fields (all optional: old saves migrate lazily) ---
  power?: RivalPower; // fixed at spawn, never re-rolled per render
  playerWins?: number; // head-to-head record
  rivalWins?: number;
  draws?: number;
  cooldownUntilWeek?: number; // one strategic action per rival per cooldown window
  nextStrikeWeek?: number; // when the rival strikes back next (real weeks only)
  lastEventWeek?: number; // for heat decay when a feud goes quiet
  resolved?: boolean; // feud finished (peace or burnout)
  resolution?: string; // how it ended
  // --- Roadmap 14 fields (optional: old saves migrate deterministically) ---
  personality?: RivalPersonality;
  respect?: number;               // 0-100 respect arc meter
  respectArc?: RivalRespectArc;
  trashTalkCount?: number;
  respectMoves?: number;
  stolenRolesByPlayer?: number;
  stolenBrandsByPlayer?: number;
  stolenRolesByRival?: number;
  stolenBrandsByRival?: number;
  nextStealWeek?: number;
  careerSim?: RivalCareerState;
  showdown?: RivalShowdown | null;
  showdownsWon?: number;
  showdownsLost?: number;
  legacyVerdict?: RivalLegacyVerdict;
  saidLines?: string[];           // anti-repetition memory for trash/respect lines
  race?: RivalRaceState;          // Roadmap 2.2 rival race (optional: old saves migrate)
}

export type EliteCategory =
  | 'Actor'
  | 'Musician'
  | 'Athlete'
  | 'Billionaire'
  | 'Tech CEO'
  | 'Director'
  | 'Fashion Icon'
  | 'Luxury Mogul'
  | 'Royal Family'
  | 'Politician';

export interface EliteNPC {
  id: string;
  name: string;
  title: string;
  gender: 'Male' | 'Female';
  category: EliteCategory;
  avatarUrl: string;
  age: number;
  nationality: string;
  netWorth: number;
  companyName: string;
  socialHandle: string;
  relationshipScore: number; // -100 to +100
  status: 'Acquaintance' | 'Member' | 'Close VIP' | 'Business Partner' | 'Rival' | 'Romantic Interest';
}

export interface EliteEventOption {
  id: string;
  title: string;
  category:
    | 'Charity Gala'
    | 'Movie Premiere'
    | 'Private Party'
    | 'Business Summit'
    | 'Luxury Auction'
    | 'Casino Night'
    | 'Yacht Weekend'
    | 'Award After Party'
    | 'Fashion Show'
    | 'Tech Summit'
    | 'Island Retreat'
    | 'Investor Meeting';
  cost: number;
  minFameRequired: number;
  description: string;
}

export interface EliteEventLog {
  id: string;
  eventTitle: string;
  week: number;
  year: number;
  attendeesCount: number;
  outcome: string;
  impactText: string;
}

export interface EliteClubState {
  isMember: boolean;
  joinedWeek?: number;
  joinedYear?: number;
  yearlyDuesPaid: boolean;
  eliteNpcs: EliteNPC[];
  eventHistory: EliteEventLog[];
  // ---- BLACK CARD SOCIETY (v2) ----
  /** Realms the player has unlocked (others hidden until fame/event gates) */
  unlockedRealms?: string[];
  /** Relationship score per contact id (0-100) */
  relationships?: Record<string, number>;
  /** DM threads: contact id → message log */
  threads?: Record<string, Array<{ who: 'them' | 'me' | 'system'; text: string; dealId?: string }>>;
  /** Unread flags per contact id */
  unread?: Record<string, boolean>;
  /** Open deals (accepted contracts pay real money; pending await reply) */
  deals?: SocietyDeal[];
  /** Week the yearly dues were last charged (absolute year*52+week) */
  duesLastChargedWeek?: number;
  blackCard?: import('../services/blackCardEngine').BlackCardState;
}

/** A real-outcome deal generated inside a DM thread */
export interface SocietyDeal {
  id: string;
  contactId: string;
  contactName: string;
  kind: 'BRAND' | 'INVEST' | 'FAVOR';
  title: string;
  /** BRAND: cashOut flat + fans. INVEST: player pays cashIn, earns weeklyPayout. FAVOR: effect only. */
  cashOut?: number;
  cashIn?: number;
  fansBonus?: number;
  fameXp?: number;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  createdWeek: number;
  createdYear: number;
  weeklyPayout?: number;
  weeksRemaining?: number;
}

export interface AcademyStudent {
  id: string;
  name: string;
  talentType: string;
  skillRating: number;
  tuitionPaid: number;
  status: 'Enrolled' | 'Graduated' | 'Star Actor' | 'Applicant' | 'Dropped Out';
  currentFilmCredit?: string;
  // Roadmap 4 #4 — real student record
  gender?: 'Female' | 'Male';
  portrait?: string;
  age?: number;
  classId?: string;
  skills?: { acting: number; voice: number; movement: number; comedy: number; drama: number; screen: number };
  weeksEnrolled?: number;
  scholarship?: boolean;
  morale?: number;
  showcaseWins?: number;
  royaltyPerWeek?: number;
}

export interface AcademyCoach {
  id: string; name: string; gender: 'Female' | 'Male'; portrait: string;
  specialty: string; quality: number; wage: number; duty: string;
}
export interface AcademyManager { name: string; gender: 'Female' | 'Male'; portrait: string; quality: number; wage: number }
export interface AcademyShowcase { absWeek: number; headline: string; ticketIncome: number; fansGained: number; starStudent?: string; gigsWon: number }

export interface ActingAcademyState {
  isOpen: boolean;
  name: string;
  campusLevel: number;
  teachersCount: number;
  students: AcademyStudent[];
  totalGraduates: number;
  weeklyTuitionIncome: number;
  weeklyOperationalCost: number;
  scholarshipsAwarded: number;
  // Roadmap 4 #4
  coaches?: AcademyCoach[];
  manager?: AcademyManager | null;
  applicants?: AcademyStudent[];
  tuitionLevel?: 'Affordable' | 'Standard' | 'Premium';
  prestige?: number;
  lifetimeTuition?: number;
  lifetimeProfit?: number;
  showcases?: AcademyShowcase[];
  lastShowcaseAbsWeek?: number;
  lastAcademyTick?: number;
  academyLog?: string[];
}

export interface AuditRecord {
  week: number;
  year: number;
  passed: boolean;
  penaltyOrSavings: number;
  note: string;
}

export interface TaxBreakdown {
  incomeTax: number;
  corporateTax: number;
  propertyTax: number;
  luxuryTax: number;
  internationalTax: number;
  capitalGainsTax: number;
  accountantTier: 'None' | 'Standard CPA' | 'Boutique Firm' | 'Elite Offshore Tax Attorneys';
  totalTaxDue: number;
  taxSaved: number;
  auditRiskPercent: number;
  auditHistory: AuditRecord[];
}

export interface EmpireAchievement {
  id: string;
  title: string;
  description: string;
  category: 'Career' | 'Business' | 'Awards' | 'Empire' | 'Social Media' | 'Money' | 'Secret';
  rewardCash: number;
  rewardFameXp: number;
  isUnlocked: boolean;
  unlockedWeek?: number;
  unlockedYear?: number;
  progress: number;
  maxProgress: number;
}

export interface LegacyMilestone {
  id: string;
  title: string;
  category: 'Career' | 'Movie' | 'Business' | 'Award' | 'Empire' | 'Philanthropy';
  week: number;
  year: number;
  dateText: string;
  description: string;
  statValue?: string;
}

export interface LegacyState {
  hallOfFameRank: string;
  hallOfFameScore: number;
  museumName?: string;
  greatestMovie?: string;
  peakNetWorth: number;
  lifetimeEarnings: number;
  lifetimeBoxOffice: number;
  businessEmpireValuation: number;
  realEstateValuation: number;
  philanthropyDonatedTotal: number;
  walkOfFameStar: boolean;
  autobiographyPublished: boolean;
  milestones: LegacyMilestone[];
  highestGrossingFilm?: { title: string; gross: number };
  mostAwardedFilm?: { title: string; awardsCount: number };
  awardsWonCount: number;
  totalMoviesActed: number;
  totalMoviesDirected: number;
  totalBusinessesCreated: number;
  totalGlobalHubsBuilt: number;
  worldRecordsCount: number;
}

export interface BoardResolution {
  week: number;
  year: number;
  title: string;
  passed: boolean;
  votesFor: number;
  votesAgainst: number;
}

export interface CorporateBoardState {
  chairmanName: string;
  boardMembers: Executive[];
  quarterlyApprovalRate: number;
  recentResolutions: BoardResolution[];
}

export interface GlobalRegion {
  id: 'north_america' | 'south_america' | 'europe' | 'africa' | 'asia' | 'australia';
  name: string;
  flagEmoji: string;
  taxRate: number;
  marketDemand: 'Explosive' | 'High' | 'Moderate' | 'Emerging';
  regulatoryFriction: 'Low' | 'Medium' | 'Strict';
  officesBuilt: number;
  regionalRevenue: number;
  localCompetitorsCount: number;
}

export interface FoundationCause {
  id: string;
  name: string;
  category: string;
  totalDonated: number;
  impactRating: number;
  publicGoodwillBonus: number;
}

export interface BoardSeatOption {
  companyName: string;
  industry: string;
  annualCompensation: number;
  stockOptionsGrant: number;
  minFameRequired: number;
}

export interface GlobalHubOption {
  cityName: string;
  country: string;
  cost: number;
  weeklyExpense: number;
  regionalBonus: string;
}

export interface GlobalOffice {
  id: string;
  cityName: string;
  country: string;
  regionalBonus: string;
  establishmentCost: number;
  weeklyOperatingExpense: number;
  weeklyRegionalRevenue: number;
  localStaffCount: number;
  establishedWeek: number;
  establishedYear: number;
  /** Regional demand factor 60-150 (drifts weekly; drives revenue) */
  regionDemandPct?: number;
  /** Weekly net snapshots (newest last, 26 weeks) */
  revenueHistory?: number[];
  /** Roadmap 13 global team: 0 skeleton, 1 standard, 2 expanded, 3 flagship */
  staffTier?: number;
  /** Roadmap 13: regional manager level 0-3 (salary in weekly expense) */
  managerLevel?: number;
  officeLevel?: number;
  morale?: number;
}

export interface FoundationCauseOption {
  name: string;
  category: string;
  goodwillBoost: number;
  description: string;
}

export interface BoardSeat {
  id: string;
  companyName: string;
  industry: string;
  annualCompensation: number;
  stockOptionsGrant: number;
  votingPowerSharesPercent: number;
  boardMeetingFrequency: 'Quarterly' | 'Annual';
  status: 'Active' | 'Resigned';
  joinedWeek: number;
  joinedYear: number;
}

export interface FoundationStaff { role:string; name:string; quality:number; wage:number; duty:string; hiredAbsWeek:number }
export interface FoundationProject { id:string; defId:string; name:string; cause:string; country:string; icon:string; cost:number; weeksTotal:number; weeksLeft:number; livesPerWeek:number; livesSoFar:number; status:'ACTIVE'|'COMPLETED' }
export interface FoundationReport { absWeek:number; lives:number; countries:number; donated:number; activeProjects:number; clean:boolean; headline:string }
export interface FoundationState {
  isEstablished: boolean;
  name: string;
  endowmentPool: number;
  totalDonated: number;
  goodwillScore: number;
  taxDeductionsClaimed: number;
  causes: FoundationCause[];
  /** Weekly endowment snapshots (newest last, 26 weeks) — real compounding */
  endowmentHistory?: number[];
  /** Roadmap 13: annual grant payout rate % of endowment (0/3/5/8) */
  payoutRatePct?: number;
  grantsDisbursedTotal?: number;
  galaCount?: number;
  lastGalaAbsWeek?: number;
  hoardingRisk?: number;
  staff?: FoundationStaff[]; projects?: FoundationProject[]; reports?: FoundationReport[];
  livesImpacted?: number; countriesServed?: string[]; misuseRisk?: number;
  donationsRaised?: number; lastFoundationTick?: number; legacyCharityMigrated?: boolean;
}

export interface EmpireFullState {
  lastProcessedWeek: number;
  lastProcessedYear: number;
  migrationVersion?: number;
  holdingCompany: HoldingCompany;
  businesses: BusinessVenture[];
  realEstate: CommercialRealEstate[];
  realEstateMarket?: RealEstateMarketState;
  rivalries: RivalryNPC[];
  eliteClub: EliteClubState;
  actingAcademy: ActingAcademyState;
  taxState: TaxBreakdown;
  achievements: EmpireAchievement[];
  legacy: LegacyState;
  corporateBoard: CorporateBoardState;
  boardSeats: BoardSeat[];
  globalRegions: GlobalRegion[];
  globalHubs: GlobalOffice[];
  foundation: FoundationState;
  security?: SecurityState;
  investments?: InvestmentState;
  reports?: ReportsState;
  roadmap13?: Roadmap13State;
  acquisitionsCatalog?: AcquisitionTargetCompany[];
  empireLogs: { id: string; title: string; description: string; week: number; year: number }[];
  achievementPayoutVersion?: number;
}

// ROADMAP 13 — financial reports filings, corporate board confidence,
// career analytics snapshots, foundation/global-team bookkeeping.
export interface QuarterlyFiling {
  id: string; week: number; year: number; weeksCovered: number;
  revenue: number; expenses: number; net: number; marginPct: number;
  netWorth: number; netWorthDelta: number;
  mix: { business: number; realEstate: number; hubs: number; academy: number };
  headline: string;
}
export interface CareerSnapshot { absWeek: number; week: number; year: number; fameXp: number; fans: number; netWorth: number; legacyScore: number }
export interface Roadmap13State {
  lastAbsWeek: number;
  filings: QuarterlyFiling[];
  boardConfidence: number; // 0-100, from trailing real P&L
  activistPressure: number; // 0-100
  boardMeetingsHeld: number;
  dividendsPaidTotal: number;
  careerHistory: CareerSnapshot[];
  legacyBreakdown: Array<{ label: string; points: number }>;
  milestonesUnlocked: string[];
}
