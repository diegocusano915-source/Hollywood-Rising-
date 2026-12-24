/**
 * HOLLYWOOD RISING - Network System Data Models (Phase 4)
 * Complete TypeScript interfaces for all 13 Network features.
 */

export type NetworkFeatureId =
  | 'JOB_BOARD'
  | 'HEALTH'
  | 'PROPERTIES'
  | 'VEHICLES'
  | 'NET_WORTH'
  | 'BANK'
  | 'VAULT'
  | 'SECURITY'
  | 'SYNDICATION'
  | 'BANKABLE_100'
  | 'FORBES_LIST'
  | 'FINANCIAL_ADVISOR'
  | 'ESTATE_PLANNING'
  | 'FINANCIAL_REPUTATION'
  | 'FUTURE_EXPANSION';

// 1. JOB BOARD
export interface JobItem {
  id: string;
  title: string;
  company: string;
  category: 'Part-Time' | 'Entertainment' | 'Corporate' | 'Luxury';
  weeklySalary: number;
  energyCost: number;
  maxWeeks: number;
  currentWeek: number;
  isEntertainment: boolean;
  networkingBonus: number; // entertainment jobs: small capped fame/week
  description: string;
  // Roadmap 3 #10
  shiftsPerWeek?: number;
  bossName?: string;
  bossStyle?: 'Warm' | 'Fair' | 'Strict';
  minTalent?: number;
  talentKey?: 'acting' | 'voice' | 'comedy' | 'drama' | 'action' | 'dancing';
  minFameXp?: number;
  tipsPct?: number;
  promotionTitle?: string;
}

export interface ActiveJob extends JobItem {
  weeksRemaining: number;
  totalEarned: number;
  // Roadmap 3 #10 employment state
  bossRelationship?: number; // 0-100
  performance?: number; // 0-100
  warnings?: number; // 3 = fired
  weeksWorked?: number;
  level?: number; // promotion ladder index
  shiftPattern?: 'LIGHT' | 'STANDARD' | 'OVERTIME';
  startedAbsWeek?: number;
  lastRaiseAbsWeek?: number;
  lastReviewAbsWeek?: number;
  missedShifts?: number;
}

export interface JobHistoryEntry {
  jobId: string; title: string; company: string;
  outcome: 'CONTRACT_COMPLETE' | 'QUIT_NOTICE' | 'QUIT_WALKOUT' | 'FIRED' | 'PROMOTED_OUT';
  weeksWorked: number; totalEarned: number; level: number; endedAbsWeek: number;
}
export interface JobOffer {
  jobId: string; offeredAbsWeek: number; negotiatedPct: number; negotiated: boolean;
}

// 2. HEALTH & WELLNESS
export interface HealthService {
  id: string;
  name: string;
  category: 'Gym' | 'Spa' | 'Therapy' | 'Medical' | 'Cosmetic';
  cost: number;
  weeklyCost?: number;
  energyBonus: number;
  actingBonus?: number;
  relationshipBonus?: number;
  description: string;
  isSubscription?: boolean;
}

export interface HealthInsurancePlan {
  id: string;
  providerName: string;
  tier: 'Basic' | 'Standard' | 'Premium' | 'Elite' | 'Executive';
  weeklyCost: number;
  coveragePercent: number; // 20% to 95%
  recoverySpeedBonusPercent: number;
  treatmentQualityBonusPercent: number;
  description: string;
}

export interface MedicalRecordEntry {
  id: string;
  week: number;
  year: number;
  type:
    | 'Checkup'
    | 'Consultation'
    | 'Specialist'
    | 'Emergency'
    | 'Therapy'
    | 'Dental'
    | 'Vision'
    | 'Vaccination'
    | 'Screening'
    | 'Injury'
    | 'Insurance Claim';
  title: string;
  doctorNotes: string;
  cost: number;
  insuranceCoveredAmount: number;
  outOfPocket: number;
}

export interface AnnualHealthReportData {
  year: number;
  overallScore: number;
  physicalScore: number;
  mentalScore: number;
  fitnessScore: number;
  sleepScore: number;
  stressScore: number;
  lifestyleRating: 'Elite Athlete' | 'Optimal Mogul' | 'Healthy' | 'Moderate Risk' | 'Critical Burnout';
  doctorRecommendations: string[];
}

export interface HealthEventEntry {
  id: string;
  week: number;
  year: number;
  title: string;
  category: 'Cold' | 'Food Poisoning' | 'Injury' | 'Strain' | 'Fatigue' | 'Burnout Warning' | 'Exhaustion';
  severity: 'Mild' | 'Moderate' | 'Severe';
  description: string;
  activeImpact: string;
  resolved: boolean;
}

export interface PlayerHealthState {
  // Core Metrics (0-100)
  healthScore: number; // Overall Health
  physicalHealth: number;
  mentalHealth: number;
  energy: number;
  stress: number;
  happiness: number;
  burnoutRisk: number;
  fitnessLevel: number;
  sleepQuality: number;
  nutritionLevel: number;

  // Sleep Specs
  sleepHours: number;
  fatigueLevel: number;

  // Active Insurance & Diet
  activeInsurancePlanId: string | null;
  activeDietId: string | null;
  weeklyDietCost: number;

  // Active Subscriptions
  activeGymId: string | null;
  weeklyHealthExpense: number;

  // Bonuses & Legacy Compatibility
  energyMaxBonus: number;
  cosmeticAppealBonus: number;

  // History & Records
  treatmentHistory: { name: string; week: number; cost: number }[];
  medicalRecords: MedicalRecordEntry[];
  annualReports: AnnualHealthReportData[];
  activeHealthEvents: HealthEventEntry[];
}

// 3. PROPERTIES
/** Peter's tiers. 'Elite' is the legacy save value for Highest. */
export type PropertyTier = 'Small' | 'Medium' | 'High' | 'Highest' | 'Elite';

export type PropertyStaffRole =
  | 'GARDENER' | 'CLEANER' | 'SECURITY' | 'MANAGER' | 'CHEF'
  | 'DRIVER' | 'POOL' | 'MAINTENANCE' | 'NANNY' | 'DESIGNER';

export interface PropertyStaffMember {
  name: string;
  quality: number; // 15-100
  weeklyWage: number;
  hiredWeek: number;
}

export interface PropertyTenant {
  name: string;
  quality: number; // reliability / care 15-100
  weeklyRent: number;
  weeksRemaining: number;
  missedPayments: number;
  satisfaction: number; // 0-100
}

export interface PropertyLease {
  weeklyRent: number;
  weeksRemaining: number;
  depositPaid: number;
  startedWeek: number;
}

export interface PropertyAgentContract {
  name: string;
  quality: number; // 15-100
  plan: 'MONTHLY' | 'YEARLY';
  feePaid: number;
  weeksRemaining: number;
  commissionPct: number; // of rent collected
  hiredWeek: number;
}

export interface PropertyItem {
  id: string;
  name: string;
  location: string;
  tier: PropertyTier;
  price: number;
  downPayment: number; // 20%
  weeklyMortgage: number;
  weeklyUpkeep: number;
  weeklyRentIncome: number;
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  imageUrl: string;
  description: string;
  isOwned: boolean;
  isMortgaged?: boolean;
  mortgageRemaining?: number;
  isPrimaryResidence?: boolean;
  isRentedOut?: boolean;
  /** Empire realistic engine */
  mortgageRatePct?: number;
  occupancyRate?: number;
  renovationsDone?: number;
  purchasePrice?: number;
  /** Roadmap 3 #11 real estate */
  condition?: number; // 0-100 structure & systems
  cleanliness?: number; // 0-100
  grounds?: number; // 0-100 garden / exterior
  prestige?: number; // 0-100 presentation
  staff?: Partial<Record<PropertyStaffRole, PropertyStaffMember>>;
  tenant?: PropertyTenant | null;
  isListedForRent?: boolean;
  askingRentPct?: number; // 90 / 100 / 110 of market rent
  vacancyWeeks?: number;
  lease?: PropertyLease | null; // player leasing this home to live in
  marketStatus?: 'AVAILABLE' | 'NPC_BIDDING' | 'NPC_OWNED';
  npcBidder?: string;
  npcBid?: number;
  npcBidWeeksLeft?: number;
  npcReturnWeek?: number; // abs week an NPC-owned home relists
  totalRentCollected?: number;
  totalStaffWages?: number;
}

// 4. GARAGE & FLEET (Roadmap 3 #12)
export type VehicleTier = 'Small' | 'Medium' | 'High' | 'Highest' | 'Elite';
export type FleetKind = 'CAR' | 'BOAT' | 'PLANE' | 'SHIP';
export type MaintenancePlan = 'MONTHLY' | 'YEARLY';

export interface FleetMaintenance {
  plan: MaintenancePlan;
  weeksLeft: number;
  weeklyFee: number;
  crewLabel: string; // mechanic / captain & crew / pilot & crew / ship crew
}

export interface VehicleItem {
  id: string;
  name: string;
  brand: string;
  tier: VehicleTier;
  kind?: FleetKind;
  price: number; // current market value
  basePrice?: number;
  weeklyUpkeep: number; // insurance, fuel, storage / berth / hangar
  cloutBonus: number; // prestige points when owned & in good condition
  energyBonus?: number; // weekly energy restored when kept for personal use
  charterWeekly?: number; // income when chartered out instead
  topSpeed: string;
  capacity?: string;
  imageUrl: string;
  description: string;
  isOwned: boolean;
  isPrimaryDrive?: boolean;
  condition?: number; // 0-100
  isChartered?: boolean;
  maintenance?: FleetMaintenance | null;
  weeksOwned?: number;
  totalMaintenancePaid?: number;
  totalCharterEarned?: number;
  appreciates?: boolean; // vintage / collector pieces gain value
}

// 5. NET WORTH
export interface FinancialSummary {
  cash: number;
  checkingBalance: number;
  savingsBalance: number;
  businessBalance: number;
  investmentBalance: number;
  propertyValue: number;
  propertyDebt: number;
  vehicleValue: number;
  vaultValue: number;
  bankLoans: number;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  weeklyIncome: number;
  weeklyExpenses: number;
  weeklyNetChange: number;
  /** Empire realistic engine: honest balance sheet */
  stockHoldings?: number;
  cryptoHoldings?: number;
  businessEquity?: number;
  businessDebt?: number;
  commercialRealEstateValue?: number;
  commercialMortgageDebt?: number;
  liquidAssets?: number;
  illiquidAssets?: number;
  liquidityRatio?: number;
  careerHighNetWorth: number;
  history: { week: number; netWorth: number }[];
}

// 6. BANK & FINANCIAL REPUTATION
export type FinancialReputationRating = 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'B' | 'CCC';

export type LoanKind = 'PERSONAL' | 'MORTGAGE' | 'FLEET' | 'BUSINESS' | 'PRODUCTION' | 'CREDIT_CARD' | 'ACQUISITION';
export interface GeneratedLoanOffer {
  id: string;
  kind?: LoanKind;
  lender?: string;
  lenderTagline?: string;
  originationFee?: number;
  collateralRequired?: boolean;
  maxDtiPct?: number;
  title: string; // 'Starter Loan', 'Business Expansion Loan', 'Studio Growth Loan', 'Luxury Investment Loan', 'Corporate Acquisition Loan'
  type: 'Personal Loan' | 'Business Line' | 'Mortgage' | 'Fleet Loan' | 'Emergency Credit' | 'Studio Growth' | 'Acquisition';
  principal: number;
  interestRatePct: number;
  weeklyPayment: number;
  weeksLength: number;
  totalRepayment: number;
  riskRating: 'Low' | 'Moderate' | 'High' | 'Extreme';
  requirements: {
    minCreditScore: number;
    minNetWorth: number;
    minWeeklyIncome: number;
    minReputationScore?: number;
  };
  description: string;
}

export interface BankLoan {
  id: string;
  kind?: LoanKind;
  lender?: string;
  principalOriginal?: number;
  originationFee?: number;
  collateralId?: string;
  collateralName?: string;
  collateralValue?: number;
  missedStreak?: number;
  lateFeesAccrued?: number;
  totalPaid?: number;
  totalInterestPaid?: number;
  refinancedFromId?: string;
  type: 'Personal Loan' | 'Business Line' | 'Mortgage' | 'Fleet Loan' | 'Emergency Credit' | 'Studio Growth' | 'Acquisition';
  title?: string;
  principal: number;
  balanceRemaining: number;
  weeklyPayment: number;
  interestRatePct: number;
  weeksRemaining: number;
  weeksLength?: number;
  approvalWeek?: number;
  status: 'ACTIVE' | 'PAID_OFF' | 'REFINANCED' | 'DEFAULTED' | 'DELINQUENT' | 'DISCHARGED';
}

export interface TransactionRecord {
  id: string;
  description: string;
  title?: string;
  amount: number;
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER';
  category: string;
  week: number;
}

export interface FinancialReport {
  id: string;
  period: 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
  week: number;
  year: number;
  totalIncome: number;
  totalExpenses: number;
  netCashFlow: number;
  incomeBreakdown: {
    movieRoyalties: number;
    actingJobs: number;
    businessProfit: number;
    dividends: number;
    propertyRent: number;
    other: number;
  };
  expenseBreakdown: {
    taxes: number;
    loanRepayments: number;
    propertyUpkeep: number;
    vehicleUpkeep: number;
    securityCosts: number;
    advisorRetainers: number;
    productionCosts: number;
    marketingCosts: number;
    other: number;
  };
  netWorth: number;
  creditScore: number;
}

export interface BankAccount {
  checkingBalance: number;
  savingsBalance: number;
  savingsApy: number; // weekly interest
  businessBalance: number;
  investmentBalance: number;
  offshoreBalance: number;
  offshoreApy: number;
  creditScore: number; // 300 - 850 (starts at 320)
  loansRepaidCount?: number; // Multiple successfully repaid loans
  onTimePaymentsCount?: number; // On-time weekly repayments
  missedPaymentsCount?: number; // Missed or late repayments
  loanDefaultsCount?: number; // Total defaulted loans
  creditAgeWeeks?: number; // Long repayment history (weeks)
  bankReputation: number; // 0-100
  reputationRating: FinancialReputationRating;
  activeLoans: BankLoan[];
  loanHistory: BankLoan[];
  preGeneratedOffers: GeneratedLoanOffer[];
  transactionHistory: TransactionRecord[];
  financialReports?: FinancialReport[];
  creditCards?: string[]; // card names owned
  autoSaveEnabled?: boolean;
  savingsGoal?: number;
  lifetimeInterestEarned?: number;
  taxComplianceScore?: number; // 0-100
  auditRiskPct?: number; // 0-100
  taxRetainerPaid?: boolean;
  // CREDIT SCORE MULTI-FACTOR (v2)
  cardUsageCount?: number; // times card used
  cardOnTimeCount?: number; // card payments on time
  cardMaxedCount?: number; // times card usage maxed (penalty)
  wealthFactorEarned?: boolean; // already got wealth boost
  weeklyIncomeHistory?: number[]; // last 8 weeks income for stability
  lastCreditBoostWeek?: number;
  creditBreakdown?: { factor: string; points: number }[];
  // BANK REBUILD (roadmap 3)
  accountNumber?: string;
  cardBalances?: Record<string, number>;
  cardLimits?: Record<string, number>;
  savingsGoals?: SavingsGoal[];
  bankAlerts?: BankAlert[];
  bankruptcy?: { filedWeek: number; dischargedDebt: number; untilWeek: number } | null;
  lastBankWeek?: number;
  weeklyCashflowHistory?: { week: number; income: number; expenses: number; net: number }[];
  cardCashbackPending?: Record<string, number>; // roadmap 9: accrued, paid as statement credit every 4 wks
  cardCashbackEarned?: number; // lifetime cashback actually credited
  // ROADMAP 3 #13 — Crown Private Bank
  privateTier?: BankPrivateTier;
  certificates?: BankCertificate[];
  investments?: BankInvestment[];
  bankStaff?: Partial<Record<BankStaffRole, BankStaffMember>>;
  taxWithheldLifetime?: number;
  capitalGainsLifetime?: number;
}

export type BankPrivateTier = 'Standard' | 'Gold' | 'Platinum' | 'Private' | 'Diamond';
export interface BankCertificate {
  id: string; principal: number; apyPct: number; termWeeks: number;
  openedWeek: number; maturesWeek: number; accruedInterest: number; status: 'ACTIVE' | 'MATURED' | 'BROKEN';
}
export type BankInvestmentKind = 'EQUITY' | 'BOND' | 'FUND';
export interface BankInvestment {
  id: string; kind: BankInvestmentKind; catalogId: string; name: string;
  invested: number; value: number; openedWeek: number; totalReturn: number;
}
export type BankStaffRole = 'MANAGER' | 'ADVISOR' | 'OFFICER';
export interface BankStaffMember {
  candidateId: string; name: string; role: BankStaffRole; quality: number; // 1-3 stars
  weeklyFee: number; hiredWeek: number; weeksServed?: number;
}

export interface SavingsGoal {
  id: string; name: string; target: number; saved: number; weeklyContribution: number; createdWeek: number; completedWeek?: number;
}
export interface BankAlert {
  id: string; week: number; kind: 'PAYMENT_DUE' | 'MISSED' | 'DEFAULT' | 'LOW_BALANCE' | 'BIG_PAYMENT' | 'GOAL' | 'CREDIT' | 'BANKRUPTCY' | 'INFO';
  title: string; detail: string; read?: boolean;
}

// 7. VAULT & AUCTIONS
export type VaultCategory =
  | 'Awards'
  | 'Watches'
  | 'Jewelry'
  | 'Gold'
  | 'Scripts & Props'
  | 'Art'
  | 'Collectibles';

export interface VaultItem {
  id: string;
  name: string;
  category: VaultCategory;
  estimatedValue: number;
  purchasePrice: number;
  acquiredWeek: number;
  rarity: 'Rare' | 'Very Rare' | 'Exquisite' | 'Legendary' | 'One-of-a-Kind';
  description: string;
  imageUrl?: string;
}

export interface AuctionLot {
  id: string;
  title: string;
  category: VaultCategory;
  startingBid: number;
  currentBid: number;
  highBidder: string;
  item: VaultItem;
  isPlayerItem?: boolean;
  bidsCount: number;
  status: 'UPCOMING' | 'LIVE' | 'SOLD';
}

// 8. SECURITY
export type SecurityRole =
  | 'Bodyguards'
  | 'Drivers'
  | 'Residence Guards'
  | 'Travel Guards'
  | 'Studio Guards'
  | 'Vault Guards'
  | 'Cyber Specialists'
  | 'Private Investigators'
  | 'Medical Response Team'
  | 'K9 Unit';

export interface SecurityPersonnelItem {
  id: string;
  name: string;
  role: SecurityRole;
  weeklySalary: number;
  trainingLevel: 'Standard' | 'Tactical' | 'Elite' | 'Special Forces';
  isHired: boolean;
  contractWeeksRemaining: number;
  equipment: string[];
}

export interface SecurityPackage {
  id: string;
  name: string;
  category: 'Bodyguards' | 'Home Defense' | 'Cyber Security' | 'Executive Protection' | 'Travel Security' | 'Property Security' | 'Vault Security';
  weeklyCost: number;
  protectionRatingBonus: number; // %
  description: string;
  isHired: boolean;
}

export interface SecurityReport {
  week: number;
  incidentName: string;
  status: 'THWARTED' | 'WARNING' | 'BREACHED';
  details: string;
}

// 9. SYNDICATION
export interface RoyaltySource {
  id: string;
  title: string;
  type: 'Movie' | 'TV Series';
  releaseYear: number;
  weeklyRoyaltyAmount: number;
  totalRoyaltiesEarned: number;
  syndicationTier: 'Local TV' | 'Cable Network' | 'Global Streaming' | 'Worldwide Broadcast';
  isHit: boolean;
  // Roadmap 10 syndication engine
  movieId?: string; gross?: number; audienceRating?: number; criticRating?: number; awardsWon?: number;
  status?: 'AVAILABLE'|'ACTIVE'|'EXPIRED'|'SOLD'; buyer?: string; window?: string;
  offerUpfront?: number; offerWeekly?: number; offerTermWeeks?: number; offerExpiresAbsWeek?: number;
  dealStartAbsWeek?: number; dealEndAbsWeek?: number; demandPct?: number; exclusivity?: boolean;
  backendPct?: number; libraryValue?: number; lastPaidAbsWeek?: number;
}

// 10. BANKABLE 100
export interface BankableStar {
  rank: number;
  name: string;
  starRating: '5 Stars' | '4.5 Stars' | '4 Stars' | '3.5 Stars' | '3 Stars' | '2 Stars' | '1 Star';
  avgBoxOfficeGross: string;
  quotePerFilm: string;
  primaryGenre: string;
  isPlayer: boolean;
  score: number;
}

// 11. FORBES LIST
export interface ForbesCelebrity {
  rank: number;
  name: string;
  category: 'Actor' | 'Director' | 'Producer' | 'Musician' | 'Mogul';
  netWorth: number;
  /** Last week's net worth — powers the ▲/▼ movement arrows */
  prevNetWorth?: number;
  topAsset: string;
  isPlayer: boolean;
  /** This week's headline event (mega-deal, scandal, IPO) from the world drift */
  event?: string;
}

/** Persistent NPC entry of the living Forbes world — drifts every week */
export interface ForbesNpc {
  id: string;
  name: string;
  category: ForbesCelebrity['category'];
  topAsset: string;
  netWorth: number;
  prevNetWorth: number;
  /** Base weekly growth drift (can be negative — declining fortunes) */
  growthRate: number;
  /** Headline event rolled this week (cleared on next update) */
  event?: string;
}

// 12. FINANCIAL ADVISOR
export type AdvisorTier = 'Small' | 'Medium' | 'High' | 'Elite';

export interface FinancialAdvisor {
  skill?: number; integrity?: number; specialty?: string; minNetWorth?: number;
  id: string;
  name: string;
  firm: string;
  tier: AdvisorTier;
  weeklyRetainer: number;
  taxReductionPct: number; // reduces weekly expenses
  loanDiscountPct: number; // lowers loan interest rates
  description: string;
  avatar: string;
}

export interface AdvisorWeeklyReport {
  week: number;
  summary: string;
  recommendations: string[];
  taxSaved: number;
  feeCharged?: number; portfolioGain?: number; fraudLoss?: number; riskScore?: number;
}

// 13. ESTATE PLANNING
export type EstateWillStatus =
  | 'NOT_STARTED'
  | 'WRITTEN_DRAFT'
  | 'SENT_TO_LAWYER'
  | 'LAWYER_REVIEWED'
  | 'CORRECTIONS_PENDING'
  | 'PLAYER_APPROVED'
  | 'OFFICIALLY_REGISTERED';

export interface HeirItem {
  id: string;
  name: string;
  relation: string; // 'Spouse' | 'Child' | 'Parent' | 'Sibling' | 'Friend' | 'Business Partner' | 'Manager' | 'Charity' | 'Foundation' | 'Studio'
  percentage: number;
  condition?: string;
}

export interface EstatePlan {
  willCreated: boolean;
  status: EstateWillStatus;
  spousePct: number;
  childrenPct: number;
  charityPct: number;
  trustFundBalance: number;
  foundationName: string;
  foundationBalance: number;
  foundationImpactScore: number;
  lawyerReviewNotes?: string;
  contestedByFamily?: boolean;
  legalChallengeDetails?: string;
  heirAllocations?: HeirItem[];
  trustWeeklyContribution?: number; foundationWeeklyContribution?: number;
  estateTaxEstimate?: number; probateRiskPct?: number; legacyScore?: number;
  disputeRiskPct?: number; lastEstateWeek?: number; totalContributed?: number;
  selectedLawyerId?: string;
  /** Roadmap 3 #14 estate: assetId -> heirId, heir who carries the name,
   *  family-lawyer review clock + discrepancies, finalized seal. */
  assetAssignments?: Record<string, string>;
  heirChildId?: string;
  lawyerSubmittedAbsWeek?: number;
  lawyerReviewDays?: number;
  lawyerDiscrepancies?: string[];
  lawyerFixApplied?: boolean;
  discrepanciesIgnored?: boolean;
  willFinalized?: boolean;
  lastUpdatedWeek?: number;
  willHistory?: { week: number; event: string }[];
}

// COMBINED NETWORK STATE PERSISTED IN LOCALSTORAGE
export interface NetworkFullState {
  migrationVersion?: number;
  lastProcessedWeek: number;
  lastProcessedYear: number;
  activeJobs: ActiveJob[];
  jobHistory?: JobHistoryEntry[];
  jobOffers?: JobOffer[];
  jobCooldowns?: Record<string, number>; // jobId -> absWeek can reapply
  jobAttempts?: Record<string, number>;
  healthState: PlayerHealthState;
  properties: PropertyItem[];
  propertyAgent?: PropertyAgentContract | null;
  vehicles: VehicleItem[];
  bankAccount: BankAccount;
  vaultItems: VaultItem[];
  auctionLots: AuctionLot[];
  securityPackages: SecurityPackage[];
  securityPersonnel?: SecurityPersonnelItem[];
  securityLogs: SecurityReport[];
  syndicationSources: RoyaltySource[];
  hiredAdvisorId: string | null;
  advisorPaused?: boolean; advisorSinceWeek?: number;
  financialReputation?: { score:number; rating:FinancialReputationRating; factors:{label:string;points:number}[]; updatedAbsWeek:number; loanRateAdjustmentPct:number; dealTrustPct:number };
  securityThreat?: { level:number; protection:number; coverage:Record<string,number>; updatedAbsWeek:number; incidents:number; breaches:number; insuranceWeekly?:number; insured?:boolean };
  lastWealthWeek?: number;
  advisorReports: AdvisorWeeklyReport[];
  estatePlan: EstatePlan;
  watchlist: string[];
  forbesList?: ForbesCelebrity[];
  bankableStarsList?: BankableStar[];
  /** Living Forbes world — NPCs drift weekly, rankings reshuffle */
  forbesWorld?: ForbesNpc[];
  /** Player's net worth as recorded at last week's Forbes update */
  forbesPlayerPrevNet?: number;
  /** How many times the #1 spot changed hands this year */
  forbesLeaderChanges?: number;
  /** id of the NPC currently at #1 (leader-change tracking) */
  forbesLastLeaderId?: string;
}
