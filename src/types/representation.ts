/**
 * HOLLYWOOD RISING - Representation System Data Models
 * Defines data structures for the 13 Representation features:
 * 1. Public Relations
 * 2. Law Firm
 * 3. Brand Partnerships
 * 4. Sponsorships
 * 5. Media Center
 * 6. Fan Club
 * 7. Merchandise
 * 8. Image & Reputation
 * 9. Contract Archive
 * 10. International Representation
 * 11. Official Website
 * 12. Media Gallery
 * 13. Charity & Public Causes
 */

export type RepresentationFeatureId =
  | 'TALENT_AGENTS'
  | 'PERSONAL_MANAGERS'
  | 'HOLLYWOOD_INSIDER'
  | 'PUBLIC_RELATIONS'
  | 'LAW_FIRM'
  | 'BRAND_PARTNERSHIPS'
  | 'SPONSORSHIPS'
  | 'MEDIA_CENTER'
  | 'FAN_CLUB'
  | 'MERCHANDISE'
  | 'IMAGE_REPUTATION'
  | 'CONTRACT_ARCHIVE'
  | 'INTERNATIONAL_REP'
  | 'OFFICIAL_WEBSITE'
  | 'MEDIA_GALLERY'
  | 'CHARITY_CAUSES'
  | 'VIP_TAX';

// 1. PUBLIC RELATIONS
export type PRAgencyTier = 'None' | 'Specialist' | 'Boutique Agency' | 'A-List PR Firm';

export interface PRCampaign {
  id: string;
  type: 'PRESS_RELEASE' | 'CRISIS_MANAGEMENT' | 'PUBLIC_STATEMENT' | 'MEDIA_TRAINING' | 'INTERVIEW_PREP';
  title: string;
  description: string;
  cost: number;
  reputationImpact: number;
  trustImpact: number;
  weeksDuration: number;
  weeksRemaining: number;
  status: 'ACTIVE' | 'COMPLETED';
}

export interface ScandalItem {
  id: string;
  title: string;
  cause: string;
  severity: 'MINOR' | 'MODERATE' | 'CRITICAL';
  reputationDamage: number;
  weekOccurred: number;
  yearOccurred: number;
  resolved: boolean;
  resolutionStrategy?: string;
  story?: string;
  source?: 'EVENT' | 'NPC_ATTACK' | 'PLAYER_ACTION' | 'INTERVIEW';
  instigator?: string;
  fansLost?: number;
  resolutionNote?: string;
}

export type FanClubTierId = 'backstage' | 'frontRow' | 'redCarpet' | 'directorSuite' | 'legendCircle';

export interface FanClubFeedItem {
  id: string;
  author: string;
  tier: FanClubTierId | 'Staff';
  text: string;
  likes: number;
  week: number;
  year: number;
  isPlayer?: boolean;
}

export interface PRState {
  hiredAgencyTier: PRAgencyTier;
  weeklyRetainerFee: number;
  activeCampaigns: PRCampaign[];
  scandals: ScandalItem[];
  mediaTrainingLevel: number; // 0 - 100
  pressReleasesIssued: number;
}

// 2. LAW FIRM
export type LawFirmTier = 'None' | 'Solo Attorney' | 'Entertainment Law Boutique' | 'Beverly Hills Elite Legal';

export interface LawsuitItem {
  id: string;
  title: string;
  claimant: string;
  type: 'CONTRACT_DISPUTE' | 'COPYRIGHT_DISPUTE' | 'SLANDER_DEFAMATION' | 'ACQUISITION_DISPUTE';
  demandedAmount: number;
  status: 'ACTIVE' | 'SETTLED' | 'WON' | 'LOST';
  resolutionNote?: string;
  weekFiled: number;
  yearFiled: number;
}

export interface TrademarkItem {
  id: string;
  name: string;
  category: 'FILM_TITLE' | 'BRAND_NAME' | 'CHARACTER_NAME' | 'MERCH_LINE';
  registeredDate: string;
  registrationCost: number;
}

export type LawSpecialty = 'WILL'|'ENTERTAINMENT'|'SOCIAL'|'FAMILY'|'CRIMINAL'|'IP'|'OFFSHORE_TAX'|'PARALEGAL'|'INVESTIGATOR';
export interface LawStaffMember { id:string; name:string; gender:'Male'|'Female'; portrait:string; specialty:LawSpecialty; quality:number; weeklyWage:number; casesWon:number; hiredAbsWeek:number; }
export interface LegalCaseFile { id:string; kind:'CONTRACT'|'DEFAMATION'|'FAMILY'|'CRIMINAL'|'IP'|'WILL'|'TAX'|'LAWSUIT_DEFENCE'; title:string; specialty:LawSpecialty; assignedName:string; status:'INTAKE'|'EVIDENCE'|'FILED'|'COURT_READY'|'WON'|'SETTLED'|'LOST'; evidence:number; strength:number; openedAbsWeek:number; potentialRecovery:number; costPaid:number; courtReady:boolean; resolutionNote?:string; }
export interface LegalInvestigation { id:string; kind:'SCANDAL'|'SMEAR'|'IP_THEFT'|'IMPERSONATION'|'BACKEND_FRAUD'|'STALKER'|'TAX_AUDIT'|'CUSTODY'|'ALIBI'; subject:string; investigatorName:string; status:'ACTIVE'|'COMPLETE'; evidence:number; startedAbsWeek:number; costPaid:number; finding?:'FALSE'|'EXAGGERATED'|'TRUE'|'EVIDENCE_FOUND'|'INCONCLUSIVE'; recovery?:number; }
export interface LawFirmState {
  hiredFirmTier: LawFirmTier;
  weeklyRetainerFee: number;
  trademarks: TrademarkItem[];
  lawsuits: LawsuitItem[];
  contractsReviewedCount: number;
  willsReviewed: boolean;
  // Roadmap 4 #6
  staff?: LawStaffMember[];
  caseFiles?: LegalCaseFile[];
  investigations?: LegalInvestigation[];
  totalLegalSpend?: number;
  totalRecovered?: number;
  casesWonTotal?: number;
  lastTickAbsWeek?: number;
}

// 3. BRAND PARTNERSHIPS
export type BrandCategory = 'Fashion' | 'Beauty' | 'Tech' | 'Beverage' | 'Automotive' | 'Luxury Watch' | 'Athletics';

export interface BrandDealOffer {
  id: string;
  brandName: string;
  brandCategory: BrandCategory;
  brandLogoUrl: string;
  contractLengthWeeks: number;
  weeklyPayment: number;
  totalValue: number;
  requiredFame: number;
  requiredReputation: number;
  status: 'OFFER_PENDING' | 'ACTIVE' | 'COMPLETED' | 'DECLINED' | 'EXPIRED' | 'TERMINATED';
  weeksRemaining: number;
  dateSigned?: string;
  deliverables: string;
  // Roadmap 7: endorsements + sponsorships are ONE deals system.
  kind?: 'ENDORSEMENT' | 'SPONSORSHIP';
  tier?: 'Local' | 'Regional' | 'National' | 'Luxury' | 'Global';
  requiredFans?: number;
  signingBonus?: number;
  bonusTargetFans?: number;
  bonusAmount?: number;
  bonusPaid?: boolean;
  deliverablesPerMonth?: number;
  deliverablesDoneThisMonth?: number;
  deliverableDueAbsWeek?: number;
  missedDeliverables?: number;
  moralsClause?: boolean;
  pausedWeeks?: number;
  totalPaid?: number;
  signedAbsWeek?: number;
  isRenewal?: boolean;
  isPoach?: boolean;
  endReason?: string;
  negotiationRounds?: number; // Roadmap 3 #8: counter-offer rounds used (max 2)
}

// 4. SPONSORSHIPS
export type SponsorshipCategory =
  | 'Sports Brands'
  | 'Luxury Brands'
  | 'Technology'
  | 'Fashion'
  | 'Cars'
  | 'Streaming'
  | 'Food';

export interface MajorSponsorship {
  id: string;
  sponsorName: string;
  category: SponsorshipCategory;
  annualValue: number;
  weeklyValue: number;
  perksDescription: string;
  requiredFameXp: number;
  requiredMoviesCount: number;
  status: 'OFFER' | 'ACTIVE' | 'EXPIRED';
  weeksRemaining: number;
}

// 5. MEDIA CENTER
export type MediaItemType =
  | 'Article'
  | 'TV Interview'
  | 'Radio Interview'
  | 'Magazine Cover'
  | 'Podcast'
  | 'News Report'
  | 'Press Conference'
  | 'Movie Promotion';

export interface MediaCenterItem {
  id: string;
  type: MediaItemType;
  title: string;
  source: string;
  dateText: string;
  snippet: string;
  fameGained: number;
  reputationImpact: number;
  imageUrl?: string;
}

// Roadmap 4 #7: Media Center hub (press room on top of the archive)
export type MediaStaffRole = 'PRESS_SECRETARY'|'MEDIA_MANAGER'|'PHOTOGRAPHER'|'VIDEOGRAPHER'|'CRISIS_LEAD'|'GOSSIP_LIAISON'|'RED_CARPET_STYLIST';
export interface MediaStaffMember { id:string; name:string; gender:'Male'|'Female'; portrait:string; role:MediaStaffRole; quality:number; weeklyWage:number; hiredAbsWeek:number; }
export type MediaBookingKind = 'TALK_SHOW'|'PODCAST'|'MAGAZINE_COVER'|'PRESS_CONFERENCE'|'RED_CARPET'|'TV_INTERVIEW'|'RADIO'|'EXCLUSIVE';
export interface MediaBooking { id:string; kind:MediaBookingKind; outlet:string; title:string; fee:number; fanGain:number; fameGain:number; repGain:number;
  status:'OFFER'|'BOOKED'|'DONE'|'DECLINED'|'EXPIRED'|'WITHDRAWN'; createdAbsWeek:number; expiresAbsWeek:number; negotiateRounds:number; exclusiveLockWeeks?:number; }
export interface PaparazziMoment { id:string; scene:string; absWeek:number; choice?:'POSE'|'IGNORE'|'CONFRONT'|'STAGED'; headline:string; fanDelta:number; repDelta:number; }
export interface MediaOutlet { id:string; name:string; kind:'TRADE'|'MAGAZINE'|'TV'|'PODCAST'|'GOSSIP'|'NEWS'; reach:number; relationship:number; }
export interface CrisisPlay { id:string; scandalTitle:string; strategy:'STATEMENT'|'PRESS_CONFERENCE'|'SILENCE'|'TELL_ALL'; absWeek:number; cost:number; outcome:string; }
export interface MediaHubState {
  staff: MediaStaffMember[]; bookings: MediaBooking[]; paparazzi: PaparazziMoment[];
  outlets: MediaOutlet[]; crisisPlays: CrisisPlay[];
  mediaScore: number; totalFeesEarned: number; totalSpend: number;
  coversCount: number; appearancesCount: number; exclusiveUntilAbsWeek: number;
  lastPaparazziAbsWeek?: number; lastTickAbsWeek?: number;
}

// 6. FAN CLUB
export interface FanClubState {
  isCreated: boolean;
  name: string;
  createdWeek?: number;
  createdYear?: number;
  membersCount: number;
  freeMembers: number;
  silverMembers: number;
  goldVipMembers: number;
  weeklyDuesRevenue: number;
  announcements: { id: string; title: string; content: string; date: string }[];
  hostedEventsCount: number;
  tierCounts: Record<FanClubTierId, number>;
  feed: FanClubFeedItem[];
  // Roadmap 11: loyalty/churn/president/projects/presale/conventions
  loyalty?: number; churnRate?: number; lastEngagedAbsWeek?: number;
  president?: { name: string; gender: string; portrait: string; sinceAbsWeek: number; approval: number; termWeeks: number; drama: string | null } | null;
  projects?: { id: string; kind: 'CHARITY' | 'BILLBOARD' | 'SCREENING'; title: string; goal: number; raised: number; weeksLeft: number; totalWeeks: number; status: 'ACTIVE' | 'COMPLETED' | 'FAILED'; startedAbsWeek: number }[];
  conventions?: { name: string; absWeek: number; attendance: number; revenue: number; cost: number; profit: number }[];
  presaleBoostPct?: number; totalDuesEarned?: number; totalPerkCosts?: number;
  // Roadmap 4 #5: libraries, demands, polls, drops, leaderboard, rival clubs
  library?: FanLibraryItem[]; demands?: FanDemand[]; polls?: FanPoll[];
  drops?: FanDrop[]; leaderboard?: FanLeader[]; rivalClubs?: RivalFanClub[];
  battles?: FanBattle[]; clubScore?: number; totalLaunchRevenue?: number;
  demandsDone?: number; demandsIgnored?: number; lastTickAbsWeek?: number;
}
export interface FanLibraryItem { id:string; kind:'PHOTO'|'VIDEO'|'FILM'|'BEHIND'|'ART'; title:string; absWeek:number; views:number; likes:number; revenue:number }
export interface FanDemand { id:string; kind:string; title:string; detail:string; createdAbsWeek:number; deadlineAbsWeek:number; status:'PENDING'|'DONE'|'IGNORED'|'EXPIRED'; cost:number; fanReward:number; fanPenalty:number; moneyReward:number }
export interface FanPoll { id:string; question:string; options:{label:string;votes:number}[]; status:'OPEN'|'CLOSED'; createdAbsWeek:number; endsAbsWeek:number; endorsed?:number }
export interface FanDrop { id:string; kind:'MERCH'|'TICKETS'|'EXCLUSIVE'|'FUNDRAISER'|'QNA'; title:string; price:number; cost:number; unitsSold:number; revenue:number; weeksLeft:number; status:'LIVE'|'ENDED'; createdAbsWeek:number }
export interface FanLeader { name:string; gender:string; portrait:string; tier:FanClubTierId; points:number }
export interface RivalFanClub { id:string; name:string; star:string; members:number; heat:number; wins:number; losses:number }
export interface FanBattle { id:string; rival:string; absWeek:number; won:boolean; prize:number; fansDelta:number; headline:string }

// 7. MERCHANDISE
export type MerchProductCategory = 'Shirts' | 'Hoodies' | 'Caps' | 'Posters' | 'Accessories' | 'Movie Memorabilia';

export interface MerchProduct {
  id: string;
  name: string;
  category: MerchProductCategory;
  unitCost: number;
  sellingPrice: number;
  inventory: number;
  totalSold: number;
  weeklySales: number;
  totalRevenue: number;
  totalProfit: number;
  vipOnly?: boolean; // Legend Circle fans only
  movieTied?: string; // movie title it's tied to
  limitedDrop?: boolean; // limited-time drop (buzz)
  dropWeeksLeft?: number;
}

// 8. IMAGE & REPUTATION
export interface ReputationMetrics {
  publicReputation: number; // 0 - 100
  industryReputation: number; // 0 - 100
  professionalism: number; // 0 - 100
  publicTrust: number; // 0 - 100
  controversyIndex: number; // 0 - 100
  worldwidePopularity: number; // 0 - 100
}

// 9. CONTRACT ARCHIVE
export type ContractType = 'MOVIE' | 'SERIES' | 'ENDORSEMENT' | 'SPONSORSHIP' | 'BUSINESS' | 'LEGAL';

export interface ArchivedContract {
  id: string;
  title: string;
  contractType: ContractType;
  counterparty: string;
  valueText: string;
  dateSigned: string;
  status: 'ACTIVE' | 'COMPLETED' | 'TERMINATED';
  details: string;
}

// 10. INTERNATIONAL REPRESENTATION
export type GlobalRegionId = 'NORTH_AMERICA' | 'EUROPE' | 'ASIA' | 'AFRICA' | 'SOUTH_AMERICA' | 'AUSTRALIA';

export interface RegionalAgency {
  id: GlobalRegionId;
  regionName: string;
  headquarters: string;
  minFameXpRequired: number;
  isUnlocked: boolean;
  signedAgencyName?: string;
  commissionPercent: number;
  perks: string;
}

// 11. OFFICIAL WEBSITE — Roadmap 4 #1 Player Website
export type WebsitePostKind = 'NEWS' | 'PHOTO' | 'VIDEO' | 'TICKETS' | 'MERCH' | 'FANCLUB';
export interface WebsitePost {
  id: string; kind: WebsitePostKind; title: string; body: string;
  absWeek: number; views: number; likes: number; comments: number;
}
export type WebsiteAdSize = 'SMALL' | 'BIG' | 'BIGGER';
export interface WebsiteAdPitch {
  id: string; brand: string; category: string; size: WebsiteAdSize;
  placement: string; weeklyRate: number; weeks: number;
  status: 'PENDING' | 'ACTIVE' | 'DECLINED' | 'EXPIRED' | 'COMPLETED';
  negotiateRounds: number; createdAbsWeek: number; expiresAbsWeek: number;
  weeksLeft?: number; totalPaid?: number;
}
export interface WebsiteBookingInquiry {
  id: string; from: string; kind: string; fee: number;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';
  createdAbsWeek: number; expiresAbsWeek: number;
}
export interface WebsiteIncomeBreakdown {
  houseAds: number; brandAds: number; merch: number; tickets: number; fanClub: number; total: number;
}
export interface WebsiteState {
  isLaunched: boolean;
  domainName: string;
  designTier: 'Basic' | 'Sleek Modern' | 'Custom Luxury Portal';
  weeklyVisitors: number;
  hasBio: boolean;
  hasFilmography: boolean;
  hasAwards: boolean;
  hasUpcomingProjects: boolean;
  hasBusinessPortfolio: boolean;
  launchWeek?: number;
  launchYear?: number;
  // Website v2
  weeklyIncome?: number;
  totalIncome?: number;
  adEnabled?: boolean;
  merchEnabled?: boolean;
  boostLevel?: number; // paid marketing boosts (1-5)
  visitsHistory?: number[];
  // Roadmap 4 #1: public site + admin
  tagline?: string;
  bioText?: string;
  sections?: { bio: boolean; films: boolean; gallery: boolean; merch: boolean; tickets: boolean; fanClub: boolean; booking: boolean };
  posts?: WebsitePost[];
  adPitches?: WebsiteAdPitch[];
  bookingInquiries?: WebsiteBookingInquiry[];
  registeredUsers?: number;
  totalVisitors?: number;
  weeklyUsers?: number;
  weeklyPageviews?: number;
  bounceRate?: number;
  lastIncome?: WebsiteIncomeBreakdown;
  incomeBySource?: WebsiteIncomeBreakdown;
  hostingPaidTotal?: number;
  lastTickAbsWeek?: number;
}

// 12. MEDIA GALLERY
export type MediaGalleryCategory =
  | 'Movie Poster'
  | 'Magazine Cover'
  | 'Award Photo'
  | 'Red Carpet'
  | 'Interview'
  | 'Promotional';

export interface GalleryPhoto {
  id: string;
  title: string;
  category: MediaGalleryCategory;
  imageUrl: string;
  caption: string;
  dateEarned: string;
}

// 13. CHARITY & PUBLIC CAUSES
export interface CharityCause {
  id: string;
  name: string;
  category: 'Hospitals' | 'Schools' | 'Foundations' | 'Scholarships' | 'Disaster Relief' | 'Film Education' | 'Community Projects';
  description: string;
  totalDonated: number;
  isFoundationEstablished: boolean;
  foundationName?: string;
  reputationBonus: number;
  trustBonus: number;
  legacyScoreBonus: number;
}


// Roadmap 12: law matters, international markets, PR crisis, VIP, tax planning
export interface LegalMatter { id:string; kind:'CONTRACT'|'DEFAMATION'|'INJUNCTION'|'SETTLEMENT'; title:string; status:'ACTIVE'|'WON'|'SETTLED'|'LOST'; weeksLeft:number; hourlyWeekly:number; potentialRecovery:number; startedAbsWeek:number; note?:string }
export interface IntlMarket { region:string; fame:number; signed:boolean; commissionPct:number; tours:number; lastTourAbsWeek?:number }
export interface Roadmap12State {
  lastTickAbsWeek?:number;
  legalMatters:LegalMatter[]; legalSpendTotal:number; legalRecoveredTotal:number;
  markets:IntlMarket[]; intlIncomeTotal:number;
  crisisResponses:{scandalTitle:string; strategy:string; absWeek:number; outcome:string}[]; mediaTraining:number;
  vipTier:'None'|'Insider'|'Black Card'|'Legend'; vipSinceAbsWeek?:number; vipDuesTotal:number; vipEventsAttended:number;
  taxResidency:'California'|'Nevada'|'Texas'|'New York'|'Offshore'; taxReserve:number; taxCompliance:number; offshoreRisk:number;
}

// FULL REPRESENTATION STATE
export interface RepresentationFullState {
  pr: PRState;
  lawFirm: LawFirmState;
  brandOffers: BrandDealOffer[];
  sponsorships: MajorSponsorship[];
  mediaCenter: MediaCenterItem[];
  mediaHub?: MediaHubState;
  fanClub: FanClubState;
  merchandise: MerchProduct[];
  reputation: ReputationMetrics;
  contractsArchive: ArchivedContract[];
  regionalAgencies: RegionalAgency[];
  website: WebsiteState;
  mediaGallery: GalleryPhoto[];
  charities: CharityCause[];
  // Weekly rotating agent/manager marketplace (talent representation)
  offersWeek?: number;
  weeklyAgentIds?: string[];
  weeklyManagerIds?: string[];
  pendingAgentPitches?: string[];
  pendingManagerPitches?: string[];
  roadmap12?: Roadmap12State;
}

