/**
 * HOLLYWOOD RISING — Roadmap 3 #16 Commercial Ventures engine (pure, offline).
 * Restaurant / Fashion / Tech App / Gym, each with its real operating detail.
 * Player funds the venture, hires a manager, and weekly profit goes DIRECTLY
 * to the player's bank (ownerDraw). Losses eat the operating cash pool —
 * distress, then bankruptcy. Expand/franchise scales capacity and rent.
 */
import type { BusinessVenture, VentureDetail, VentureKind, VentureLineItem, VentureManager } from '../types/empire';
import { seededRng, scandalDemandFactor, type EmpireContext, type Rng } from './empireRealisticService';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const fmtMoney = (n: number) => {
  const a = Math.abs(n); const s = n < 0 ? '−' : '';
  if (a >= 1e12) return `${s}$${(a / 1e12).toFixed(2)}T`;
  if (a >= 1e9) return `${s}$${(a / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `${s}$${(a / 1e3).toFixed(1)}K`;
  return `${s}$${Math.round(a)}`;
};

// ---------------------------------------------------------------- catalogs
export const RESTAURANT_CUISINES: Record<string, string[]> = {
  Italian: ['Truffle Arancini','Burrata & Heirloom Tomato','Handmade Tagliatelle','Wood-Fired Margherita','Osso Buco','Seafood Linguine','Chicken Parmigiana','Wild Mushroom Risotto','Grilled Branzino','Beef Carpaccio','Pesto Gnocchi','Lamb Ragù Pappardelle','Tiramisu','Panna Cotta','Affogato','House Chianti Glass'],
  Japanese: ['Toro Nigiri','Salmon Sashimi','Spicy Tuna Roll','Dragon Roll','Miso Black Cod','Chicken Katsu','Tonkotsu Ramen','Vegetable Tempura','Wagyu Tataki','Hamachi Crudo','Unagi Don','Pork Gyoza','Miso Soup','Edamame Sea Salt','Matcha Cheesecake','Sake Flight'],
  Mexican: ['Guacamole & Chips','Baja Fish Tacos','Birria Tacos','Chicken Enchiladas','Carne Asada','Shrimp Ceviche','Elote Street Corn','Pork Carnitas','Chile Relleno','Quesabirria','Tuna Tostada','Chicken Mole','Churros & Chocolate','Tres Leches','Agua Fresca','Margarita Clásica'],
  French: ['French Onion Soup','Escargots Bourguignon','Duck Confit','Beef Bourguignon','Sole Meunière','Coq au Vin','Steak Frites','Ratatouille','Lobster Bisque','Croque Monsieur','Salade Niçoise','Chicken Liver Pâté','Crème Brûlée','Tarte Tatin','Chocolate Soufflé','Bordeaux Glass'],
  American: ['Smash Burger','Ribeye Steak','BBQ Short Rib','Fried Chicken','Lobster Roll','Caesar Salad','Mac & Cheese','Clam Chowder','Grilled Salmon','Pork Chop','Chicken Wings','Truffle Fries','Apple Pie','Cheesecake','Milkshake','Craft Lemonade'],
  Indian: ['Butter Chicken','Chicken Tikka Masala','Lamb Rogan Josh','Palak Paneer','Vegetable Biryani','Chicken Biryani','Samosa Plate','Garlic Naan','Tandoori Prawns','Dal Makhani','Chana Masala','Seekh Kebab','Mango Lassi','Gulab Jamun','Kulfi','Masala Chai'],
  Mediterranean: ['Hummus & Pita','Greek Salad','Grilled Octopus','Lamb Shawarma','Chicken Souvlaki','Falafel Plate','Sea Bass Fillet','Moussaka','Spanakopita','Tabbouleh','Grilled Halloumi','Beef Kofta','Baklava','Greek Yogurt & Honey','Turkish Coffee','House Assyrtiko'],
  Steakhouse: ['Dry-Aged Ribeye','Filet Mignon','Porterhouse for Two','Wagyu Strip','Bone-In Tomahawk','Lamb Chops','Grilled Prawns','Oysters Rockefeller','Wedge Salad','Creamed Spinach','Truffle Mac','Baked Potato','Chocolate Lava Cake','Key Lime Pie','Espresso Martini','Cabernet Reserve'],
};
export const FASHION_LINES: Array<{ category: string; items: string[]; price: number }> = [
  { category: 'Clothes', items: ['Tailored Blazer','Silk Slip Dress','Cashmere Knit','Wide-Leg Trouser'], price: 420 },
  { category: 'Wristwatches', items: ['Chronograph 41mm','Gold Dress Watch','Diver Automatic'], price: 2400 },
  { category: 'Eyeglasses', items: ['Acetate Sunglasses','Titanium Frames','Oversized Shades'], price: 260 },
  { category: 'Shoes', items: ['Leather Sneakers','Suede Loafers','Stiletto Heels'], price: 380 },
  { category: 'Bags', items: ['Structured Tote','Mini Crossbody','Weekender Duffel'], price: 890 },
  { category: 'Perfume', items: ['Noir Oud 50ml','Citrus Vetiver 50ml','Rose Santal 50ml'], price: 180 },
];
export const TECH_APP_TYPES = [
  'Social Network','Streaming Video','Fitness Coach','Dating','Personal Finance','Food Delivery',
  'Music Player','Photo Editor','Language Learning','Meditation','Ride Booking','Shopping Deals',
  'News Reader','Sleep Tracker',
];
export const GYM_TYPES = ['Luxury Wellness Club','Strength & Iron Gym','Boutique Fitness Studio','24/7 Budget Gym','Boxing & MMA Club','Yoga & Pilates House'];
export const VENTURE_KINDS: Array<{ kind: VentureKind; label: string; emoji: string; blurb: string; minFunding: number }> = [
  { kind: 'RESTAURANT', label: 'Restaurant', emoji: '🍽️', blurb: 'Cuisine, 16-item menu, chef, customers & reviews', minFunding: 120000 },
  { kind: 'FASHION', label: 'Fashion House', emoji: '👗', blurb: 'Clothes, watches, eyeglasses, shoes, bags, perfume', minFunding: 150000 },
  { kind: 'TECH', label: 'Tech App', emoji: '📱', blurb: 'Launch an app — users, downloads & subscriptions', minFunding: 200000 },
  { kind: 'GYM', label: 'Gym', emoji: '🏋️', blurb: 'Equipment, trainers, memberships & classes', minFunding: 140000 },
];
export const subtypesFor = (kind: VentureKind): string[] =>
  kind === 'RESTAURANT' ? Object.keys(RESTAURANT_CUISINES)
  : kind === 'FASHION' ? ['Luxury Couture','Streetwear Label','Minimalist Essentials','Athleisure Brand','Red-Carpet Glamour']
  : kind === 'TECH' ? TECH_APP_TYPES : GYM_TYPES;

const STAFF_TEMPLATES: Record<VentureKind, Array<{ role: string; count: number; wage: number; duty: string }>> = {
  RESTAURANT: [
    { role: 'Head Chef', count: 1, wage: 2000, duty: 'Runs the kitchen — quality drives ratings & reviews' },
    { role: 'Line Cooks', count: 4, wage: 750, duty: 'Cook the menu — capacity for covers' },
    { role: 'Waiters', count: 6, wage: 550, duty: 'Serve tables — service speed & tips' },
    { role: 'Host & Bar', count: 2, wage: 650, duty: 'Bookings, bar sales, first impressions' },
  ],
  FASHION: [
    { role: 'Creative Designer', count: 1, wage: 2200, duty: 'Designs each collection — trend heat' },
    { role: 'Pattern & Production', count: 4, wage: 1100, duty: 'Makes the pieces — stock capacity' },
    { role: 'Retail Stylists', count: 4, wage: 850, duty: 'Sell in store — conversion & service' },
    { role: 'Marketing', count: 2, wage: 1200, duty: 'Campaigns that bring shoppers in' },
  ],
  TECH: [
    { role: 'Lead Developer', count: 1, wage: 2600, duty: 'Ships updates — stability & features' },
    { role: 'Developers', count: 4, wage: 1600, duty: 'Build & fix — user growth capacity' },
    { role: 'Product Designer', count: 2, wage: 1400, duty: 'UX that converts free users to subscribers' },
    { role: 'Support', count: 3, wage: 700, duty: 'Answers users — churn control' },
  ],
  GYM: [
    { role: 'Head Trainer', count: 1, wage: 1500, duty: 'Programs & classes — member results' },
    { role: 'Personal Trainers', count: 5, wage: 900, duty: 'Sessions & classes — retention' },
    { role: 'Front Desk', count: 3, wage: 700, duty: 'Sign-ups, tours, member care' },
    { role: 'Cleaners & Maintenance', count: 2, wage: 650, duty: 'Equipment condition & hygiene' },
  ],
};

function itemsFor(kind: VentureKind, subtype: string, scale: number, rng: Rng): VentureLineItem[] {
  const mk = (name: string, category: string, price: number, costRatio: number, i: number): VentureLineItem => ({
    id: `vi_${i}_${Math.floor(rng() * 1e6)}`, name, category,
    price: Math.round(price), cost: Math.round(price * costRatio),
    popularity: Math.round(35 + rng() * 60), active: true, soldLastWeek: 0, revenueLastWeek: 0,
  });
  if (kind === 'RESTAURANT') {
    const menu = RESTAURANT_CUISINES[subtype] || RESTAURANT_CUISINES.Italian;
    return menu.map((name, i) => mk(name, i < 4 ? 'Starters' : i < 12 ? 'Mains' : 'Desserts & Drinks', (19 + i * 3.1) * (0.85 + scale * 0.14), 0.32, i));
  }
  if (kind === 'FASHION') {
    const lux = subtype.includes('Luxury') || subtype.includes('Glamour') ? 1.7 : subtype.includes('Streetwear') ? 0.75 : 1;
    let i = 0;
    return FASHION_LINES.flatMap((l) => l.items.map((name) => mk(name, l.category, l.price * lux * (0.85 + rng() * 0.4), 0.42, i++)));
  }
  if (kind === 'TECH') {
    return [
      mk('Free Plan (ads)', 'Subscription', 2.4, 0.55, 0),
      mk('Premium Monthly', 'Subscription', 12.99, 0.18, 1),
      mk('Premium Yearly', 'Subscription', 79.99, 0.15, 2),
      mk('Pro / Family Plan', 'Subscription', 24.99, 0.2, 3),
    ];
  }
  const lux = subtype.includes('Luxury') ? 2.2 : subtype.includes('Budget') ? 0.55 : 1;
  return [
    mk('Basic Membership', 'Membership', 19 * lux, 0.3, 0),
    mk('Standard Membership', 'Membership', 39 * lux, 0.28, 1),
    mk('Premium + Classes', 'Membership', 79 * lux, 0.26, 2),
    mk('Personal Training Pack', 'Training', 240 * lux, 0.45, 3),
  ];
}

export function launchCommercialVenture(
  kind: VentureKind, subtype: string, name: string, funding: number, week: number, year: number, rng: Rng = Math.random,
): BusinessVenture {
  const scale = Math.sqrt(Math.max(0.4, funding / 150000));
  const staffRoles = STAFF_TEMPLATES[kind].map((s) => ({
    role: s.role, count: Math.max(1, Math.round(s.count * Math.min(2.2, scale))), weeklyCostPerPerson: s.wage, duty: s.duty,
  }));
  const detail: VentureDetail = {
    kind, subtype, staffRoles, items: itemsFor(kind, subtype, scale, rng),
    priceLevel: 1, fundingInjected: funding, lifetimeProfit: 0, lifetimeToBank: 0,
    reviewsCount: 0, lastReview: 'No reviews yet — first customers decide your reputation.',
    franchiseCount: 1, marketingWeeks: 0,
    chefQuality: kind === 'RESTAURANT' ? Math.round(55 + rng() * 35) : undefined,
    seats: kind === 'RESTAURANT' ? Math.round(45 * scale) : undefined,
    collectionName: kind === 'FASHION' ? `${subtype.split(' ')[0]} Debut Collection` : undefined,
    collectionWeek: 0, trendHeat: kind === 'FASHION' ? 70 : undefined,
    users: kind === 'TECH' ? Math.round(2600 * scale) : undefined,
    subscribers: kind === 'TECH' ? Math.round(220 * scale) : undefined,
    downloadsLastWeek: 0, churnPct: kind === 'TECH' ? 6 : undefined, appVersion: 1,
    members: kind === 'GYM' ? Math.round(480 * scale) : undefined,
    equipmentLevel: kind === 'GYM' ? 2 : undefined, equipmentCondition: 92, classesPerWeek: 14,
  };
  const industry = kind === 'RESTAURANT' ? `${subtype} Restaurant` : kind === 'FASHION' ? `Fashion — ${subtype}` : kind === 'TECH' ? `Tech App — ${subtype}` : `Gym — ${subtype}`;
  return {
    id: `biz_${kind.toLowerCase()}_${Date.now()}_${Math.floor(rng() * 1e6)}`,
    name, industry, logo: kind, cashPool: Math.floor(funding * 0.5),
    weeklyRevenue: 0, weeklyExpenses: 0, netProfit: 0, totalValuation: funding,
    marketShare: 1.5, customerRating: 3.8, isPublic: false, totalShares: 1000000, sharePrice: funding / 1000000,
    performanceTrend: 'Stable', branchesCount: 1, employeeBonusPercent: 0,
    branches: [{ id: 'br_1', locationName: kind === 'TECH' ? 'App Store / Play Store' : 'Los Angeles Flagship', staffCount: staffRoles.reduce((a, s) => a + s.count, 0), weeklyRevenue: 0, weeklyRent: kind === 'TECH' ? Math.round(900 * scale) : Math.round(2600 * scale), status: 'Active' }],
    products: [], staff: [], executives: [], competitors: [], status: 'Active',
    fundingRaised: funding, foundedWeek: week, foundedYear: year, debt: 0, distressedWeeks: 0,
    venture: detail,
  };
}

/** Migrate a legacy generic venture in the four kinds into detailed form. */
export function ensureVentureDetail(biz: BusinessVenture): BusinessVenture {
  if (biz.venture) return biz;
  const ind = (biz.industry || '').toLowerCase();
  const kind: VentureKind | null =
    ind.includes('restaurant') || ind.includes('coffee') || ind.includes('foods') ? 'RESTAURANT'
    : ind.includes('fashion') || ind.includes('eyewear') || ind.includes('cosmetics') || ind.includes('jewelry') ? 'FASHION'
    : ind.includes('technology') || ind.includes('saas') || ind.includes('cybersecurity') || ind.includes('smartphone') || ind.includes('robotics') || ind.includes('game studio') ? 'TECH'
    : ind.includes('fitness') || ind.includes('gym') ? 'GYM' : null;
  if (!kind) return biz;
  const fresh = launchCommercialVenture(kind, subtypesFor(kind)[0], biz.name, Math.max(120000, biz.totalValuation || 150000), biz.foundedWeek, biz.foundedYear, seededRng(biz.id));
  return { ...biz, venture: fresh.venture, branches: biz.branches?.length ? biz.branches : fresh.branches };
}

// ---------------------------------------------------------------- manager
const MANAGER_NAMES = ['Adrian Vale','Sofia Marchetti','Marcus Chen','Priya Nair','Diego Fuentes','Amara Okafor','Lena Fischer','Omar Haddad','Grace Liu','Victor Petrov','Nadia Rahman','Tomás Rivera'];
export function managerCandidates(biz: BusinessVenture): VentureManager[] {
  const rng = seededRng(`mgr_${biz.id}_${biz.venture?.kind || ''}`);
  const duty = biz.venture?.kind === 'RESTAURANT' ? 'Runs service, staff rotas, suppliers & reviews'
    : biz.venture?.kind === 'FASHION' ? 'Runs the store, stock, collections & campaigns'
    : biz.venture?.kind === 'TECH' ? 'Runs roadmap, growth, churn & support'
    : 'Runs memberships, trainers, classes & equipment';
  return [0, 1, 2].map((i) => {
    const quality = [58, 74, 89][i] + Math.floor(rng() * 6);
    return {
      id: `mgr_${biz.id}_${i}`, name: MANAGER_NAMES[Math.floor(rng() * MANAGER_NAMES.length)],
      quality, weeklyWage: Math.round(650 + quality * quality * 0.2), duty,
    };
  }).sort((a, b) => a.quality - b.quality);
}
export const managerFactor = (biz: BusinessVenture) => biz.venture?.manager ? 0.82 + (biz.venture.manager.quality / 100) * 0.45 : 0.78;

export function hireManager(biz: BusinessVenture, cand: VentureManager, absWeek: number): BusinessVenture {
  if (!biz.venture) return biz;
  return { ...biz, venture: { ...biz.venture, manager: { ...cand, hiredAbsWeek: absWeek } } };
}
export const fireManagerSeverance = (biz: BusinessVenture) => biz.venture?.manager ? biz.venture.manager.weeklyWage * 2 : 0;
export function fireManager(biz: BusinessVenture): BusinessVenture {
  if (!biz.venture) return biz;
  const { manager, ...rest } = biz.venture;
  return { ...biz, venture: rest as VentureDetail };
}
export function injectFunds(biz: BusinessVenture, amount: number): BusinessVenture {
  if (!biz.venture || amount <= 0) return biz;
  return {
    ...biz, cashPool: biz.cashPool + amount, fundingRaised: biz.fundingRaised + amount,
    status: biz.status === 'Distressed' && biz.cashPool + amount > 25000 ? 'Active' : biz.status,
    venture: { ...biz.venture, fundingInjected: biz.venture.fundingInjected + amount },
  };
}
export const expandCost = (biz: BusinessVenture) => Math.round(90000 * Math.pow(1.55, (biz.venture?.franchiseCount || 1) - 1) * (biz.venture?.kind === 'TECH' ? 0.7 : 1));
export function expandVenture(biz: BusinessVenture): BusinessVenture {
  if (!biz.venture) return biz;
  const n = biz.venture.franchiseCount + 1;
  const cities = ['New York','London','Miami','Chicago','Paris','Dubai','Toronto','Sydney','Lagos','Tokyo'];
  const branch = {
    id: `br_${n}_${biz.id}`, locationName: biz.venture.kind === 'TECH' ? `New Market ${n}` : `${cities[(n - 2) % cities.length]} ${biz.venture.kind === 'GYM' ? 'Club' : biz.venture.kind === 'FASHION' ? 'Boutique' : 'Branch'}`,
    staffCount: 6, weeklyRevenue: 0, weeklyRent: biz.venture.kind === 'TECH' ? 1200 : 3200, status: 'Active' as const,
  };
  return {
    ...biz, branches: [...(biz.branches || []), branch], branchesCount: n,
    venture: {
      ...biz.venture, franchiseCount: n,
      seats: biz.venture.seats ? biz.venture.seats + 40 : undefined,
      members: biz.venture.members, // new club fills from demand, not invented members
      staffRoles: biz.venture.staffRoles.map((s) => ({ ...s, count: s.count + Math.max(1, Math.round(s.count * 0.5)) })),
    },
  };
}
export const sellQuote = (biz: BusinessVenture) => biz.status === 'Bankrupt' ? 0 : Math.max(0, Math.floor(biz.totalValuation * 0.82 + Math.max(0, biz.cashPool) * 0.5));

// ---------------------------------------------------------------- weekly
export interface VentureWeekResult { business: BusinessVenture; revenue: number; expenses: number; profit: number; customers: number; ownerDraw: number; log?: string; }

const REVIEWS: Record<VentureKind, { good: string[]; bad: string[] }> = {
  RESTAURANT: { good: ['“Best meal in the city right now — booked again.” ★★★★★','“Service was flawless, the chef is a star.” ★★★★★'], bad: ['“Waited 40 minutes, food arrived cold.” ★★','“Beautiful room, average plates.” ★★★'] },
  FASHION: { good: ['“The new collection sold out in my size.” ★★★★★','“Quality feels true luxury.” ★★★★★'], bad: ['“Pretty, but stitching let it down.” ★★★','“Prices up, quality flat.” ★★'] },
  TECH: { good: ['“Update fixed everything — five stars.” ★★★★★','“Use it every single day.” ★★★★★'], bad: ['“Crashes since the last update.” ★★','“Too many paywalls now.” ★★★'] },
  GYM: { good: ['“Trainers actually coach you here.” ★★★★★','“Clean, new kit, great classes.” ★★★★★'], bad: ['“Peak hours are chaos, machines broken.” ★★','“Cancelled — too crowded.” ★★★'] },
};

export function ventureWeek(bizIn: BusinessVenture, ctx: EmpireContext, rng: Rng = Math.random): VentureWeekResult {
  const biz = ensureVentureDetail(bizIn);
  const d = biz.venture!;
  if (biz.status === 'Bankrupt' || biz.status === 'Sold') return { business: biz, revenue: 0, expenses: 0, profit: 0, customers: 0, ownerDraw: 0 };
  const fameFactor = 0.55 + Math.min(1.15, Math.log10(1 + Math.max(0, ctx.fameXp)) / 4);
  const repFactor = 0.6 + (clamp(ctx.publicReputation, 0, 100) / 100) * 0.7;
  const ratingFactor = 0.55 + (clamp(biz.customerRating || 3.8, 1, 5) / 5) * 0.9;
  const priceFactor = clamp(1.55 - d.priceLevel * 0.55, 0.45, 1.3);
  const marketing = d.marketingWeeks > 0 ? 1.28 : 1;
  const demand = fameFactor * repFactor * ratingFactor * priceFactor * marketing * managerFactor(biz) * scandalDemandFactor(ctx.scandal);
  const staffCount = d.staffRoles.reduce((a, s) => a + s.count, 0);
  const staffCost = d.staffRoles.reduce((a, s) => a + s.count * s.weeklyCostPerPerson, 0);
  const managerWage = d.manager?.weeklyWage || 0;
  const rent = (biz.branches || []).reduce((a, b) => a + (b.weeklyRent || 0), 0);
  const noise = () => 0.82 + rng() * 0.36;

  let revenue = 0, cogs = 0, customers = 0;
  let items = d.items.map((it) => ({ ...it, soldLastWeek: 0, revenueLastWeek: 0 }));
  const active = items.filter((i) => i.active);
  const detail: VentureDetail = { ...d, marketingWeeks: Math.max(0, d.marketingWeeks - 1) };

  if (d.kind === 'RESTAURANT') {
    const chef = (d.chefQuality || 65) / 100;
    const capacity = Math.min((d.seats || 50) * 14, staffCount * 95) * d.franchiseCount;
    customers = Math.floor(capacity * clamp(0.46 * demand * (0.7 + chef * 0.5), 0.05, 1) * noise());
    const popTotal = active.reduce((a, i) => a + i.popularity, 0) || 1;
    items = items.map((it) => {
      if (!it.active) return it;
      const sold = Math.floor(customers * 1.9 * (it.popularity / popTotal) * noise());
      const rev = Math.floor(sold * it.price * d.priceLevel);
      revenue += rev; cogs += Math.floor(sold * it.cost);
      return { ...it, soldLastWeek: sold, revenueLastWeek: rev };
    });
  } else if (d.kind === 'FASHION') {
    detail.collectionWeek = (d.collectionWeek || 0) + 1;
    detail.trendHeat = clamp((d.trendHeat ?? 70) - 2.2 + (d.manager ? d.manager.quality / 40 : 0), 8, 100);
    const shoppers = Math.floor((80 + staffCount * 20) * d.franchiseCount * demand * ((detail.trendHeat || 50) / 65) * noise());
    customers = shoppers;
    const popTotal = active.reduce((a, i) => a + i.popularity, 0) || 1;
    items = items.map((it) => {
      if (!it.active) return it;
      const sold = Math.floor(shoppers * 0.2 * (it.popularity / popTotal) * (it.price > 1500 ? 0.12 : it.price > 500 ? 0.4 : 1) * noise());
      const rev = Math.floor(sold * it.price * d.priceLevel);
      revenue += rev; cogs += Math.floor(sold * it.cost);
      return { ...it, soldLastWeek: sold, revenueLastWeek: rev };
    });
  } else if (d.kind === 'TECH') {
    const devs = d.staffRoles.filter((s) => /developer/i.test(s.role)).reduce((a, s) => a + s.count, 0);
    const growthRate = clamp(0.035 + demand * 0.07 + devs * 0.006 - (d.priceLevel - 1) * 0.03, -0.04, 0.22);
    const churn = clamp((d.churnPct ?? 6) - (d.manager ? d.manager.quality / 30 : 0) + (biz.customerRating < 3.4 ? 2.5 : 0), 1.5, 16);
    const downloads = Math.floor(Math.max(40, (d.users || 800) * growthRate * noise() * d.franchiseCount));
    const lost = Math.floor((d.users || 800) * (churn / 100));
    const users = Math.max(0, (d.users || 800) + downloads - lost);
    const conversion = clamp(0.085 + (biz.customerRating - 3) * 0.02 + (d.manager ? d.manager.quality / 2500 : 0), 0.02, 0.16);
    const subscribers = Math.floor(users * conversion);
    detail.users = users; detail.subscribers = subscribers; detail.downloadsLastWeek = downloads; detail.churnPct = Math.round(churn * 10) / 10;
    customers = users;
    const freeUsers = Math.max(0, users - subscribers);
    const mix = [freeUsers, subscribers * 0.62, subscribers * 0.23 / 4.33, subscribers * 0.15];
    items = items.map((it, i) => {
      const sold = Math.floor(mix[i] || 0);
      const rev = Math.floor(sold * it.price * (i === 0 ? 1 : d.priceLevel));
      revenue += rev; cogs += Math.floor(sold * it.cost);
      return { ...it, soldLastWeek: sold, revenueLastWeek: rev };
    });
    cogs += Math.floor(users * 0.35); // servers / bandwidth
  } else {
    const trainers = d.staffRoles.filter((s) => /trainer/i.test(s.role)).reduce((a, s) => a + s.count, 0);
    const capacity = d.franchiseCount * (520 + (d.equipmentLevel || 2) * 190 + trainers * 55);
    detail.equipmentCondition = clamp((d.equipmentCondition ?? 92) - 1.6 + (d.staffRoles.some((s) => /maintenance/i.test(s.role) && s.count > 0) ? 1.1 : 0), 5, 100);
    const joinRate = clamp(0.035 * demand * ((detail.equipmentCondition || 80) / 85), 0.002, 0.09);
    const churnRate = clamp(0.028 - trainers * 0.0012 + ((detail.equipmentCondition || 80) < 45 ? 0.02 : 0) + (d.priceLevel - 1) * 0.015, 0.006, 0.08);
    const joins = Math.floor(Math.max(0, capacity - (d.members || 0)) * joinRate * noise()) + Math.floor(18 * demand * noise());
    const leaves = Math.floor((d.members || 0) * churnRate);
    const members = clamp((d.members || 0) + joins - leaves, 0, capacity);
    detail.members = members; customers = members;
    const mix = [0.42, 0.36, 0.22];
    items = items.map((it, i) => {
      const sold = i < 3 ? Math.floor(members * mix[i] / 4.33) : Math.floor(members * 0.045 * clamp(trainers / 6, 0.3, 1.4));
      const rev = Math.floor(sold * it.price * d.priceLevel);
      revenue += rev; cogs += Math.floor(sold * it.cost);
      return { ...it, soldLastWeek: sold, revenueLastWeek: rev };
    });
  }

  const overhead = Math.floor(revenue * 0.07) + 900;
  const interest = Math.floor((biz.debt || 0) * 0.0016);
  const expenses = cogs + staffCost + managerWage + rent + overhead + interest;
  const profit = revenue - expenses;

  // Peter's rule: profit goes DIRECTLY to the player's bank. Losses eat the
  // operating cash pool the player funded — inject more or it folds.
  let cashPool = biz.cashPool;
  let ownerDraw = 0;
  if (profit > 0) ownerDraw = profit;
  else cashPool += profit;

  let status: BusinessVenture['status'] = biz.status;
  let distressedWeeks = biz.distressedWeeks || 0;
  let log: string | undefined;
  if (cashPool < 0) {
    distressedWeeks += 1;
    if (status === 'Active') { status = 'Distressed'; log = `⚠️ ${biz.name} is distressed — operating cash ${fmtMoney(cashPool)}. Inject funds or it folds.`; }
    if (distressedWeeks >= 8 || cashPool < -Math.max(150000, (biz.totalValuation || 0) * 0.6)) {
      status = 'Bankrupt'; log = `🚨 ${biz.name} folded after ${distressedWeeks} distressed weeks. The venture is gone.`;
    }
  } else {
    if (status === 'Distressed' && cashPool > 25000) { status = 'Active'; log = `✅ ${biz.name} recovered to Active.`; }
    distressedWeeks = 0;
  }

  const profitHistory = [...(biz.profitHistory || []), profit].slice(-26);
  const avgProfit = profitHistory.reduce((a, b) => a + b, 0) / Math.max(1, profitHistory.length);
  const marketShare = clamp((biz.marketShare || 1.5) + (profit > 0 ? 0.14 : -0.2), 0.2, 45);
  const qualitySignal = d.kind === 'RESTAURANT' ? (d.chefQuality || 65) / 100
    : d.kind === 'FASHION' ? (detail.trendHeat || 50) / 100
    : d.kind === 'GYM' ? (detail.equipmentCondition || 80) / 100
    : clamp(0.45 + staffCount * 0.03, 0, 1);
  const customerRating = clamp((biz.customerRating || 3.8) + (qualitySignal - 0.62) * 0.12 + (d.manager ? 0.015 : -0.02) + (ctx.scandal === 'CRITICAL' ? -0.12 : 0), 1, 5);
  const reviews = REVIEWS[d.kind];
  const lastReview = customers > 0 ? (customerRating >= 3.9 ? reviews.good[Math.floor(rng() * reviews.good.length)] : reviews.bad[Math.floor(rng() * reviews.bad.length)]) : d.lastReview;
  const multiple = avgProfit > 0 ? 4 + Math.min(4, marketShare / 8) : 0;
  const valuation = status === 'Bankrupt' ? 0 : Math.max(0, Math.floor(avgProfit * 52 * multiple + Math.max(0, cashPool) - (biz.debt || 0)));
  const revenueHistory = [...(biz.revenueHistory || []), revenue].slice(-26);

  return {
    business: {
      ...biz, cashPool, weeklyRevenue: revenue, weeklyExpenses: expenses, netProfit: profit,
      totalValuation: valuation, marketShare: Math.round(marketShare * 10) / 10,
      customerRating: Math.round(customerRating * 10) / 10, status, distressedWeeks,
      customersLastWeek: customers, profitHistory, revenueHistory,
      performanceTrend: status === 'Distressed' ? 'Recovering' : profit > 0 ? 'Growing' : 'Losing Market Share',
      ownerDrawTotal: (biz.ownerDrawTotal || 0) + ownerDraw,
      venture: {
        ...detail, items, reviewsCount: d.reviewsCount + Math.floor(customers / 18),
        lastReview, lifetimeProfit: d.lifetimeProfit + profit, lifetimeToBank: d.lifetimeToBank + ownerDraw,
      },
    },
    revenue, expenses, profit, customers, ownerDraw, log,
  };
}

// ---------------------------------------------------------------- actions
export const ACTION_COSTS = { newCollection: 60000, appUpdate: 45000, equipmentUpgrade: 55000, chefUpgrade: 40000, marketing: 25000, addClass: 12000 };
export function ventureAction(biz: BusinessVenture, action: string): { business: BusinessVenture; cost: number; message: string } {
  const d = biz.venture;
  if (!d) return { business: biz, cost: 0, message: 'Not a detailed venture.' };
  const rng = seededRng(`${biz.id}_${action}_${d.collectionWeek || 0}_${d.appVersion || 0}_${d.equipmentLevel || 0}`);
  switch (action) {
    case 'NEW_COLLECTION': {
      const names = ['Midnight Atelier','Golden Hour','Scarlet Muse','Ivory Coast','Neon Dynasty','Velvet Empire'];
      const name = names[Math.floor(rng() * names.length)] + ' Collection';
      return { cost: ACTION_COSTS.newCollection, message: `👗 ${name} launched — trend heat reset.`, business: { ...biz, venture: { ...d, collectionName: name, collectionWeek: 0, trendHeat: 88, items: d.items.map((i) => ({ ...i, popularity: Math.round(40 + rng() * 58) })) } } };
    }
    case 'APP_UPDATE':
      return { cost: ACTION_COSTS.appUpdate, message: `📱 ${biz.name} v${(d.appVersion || 1) + 1} shipped — churn down, rating up.`, business: { ...biz, customerRating: clamp(biz.customerRating + 0.15, 1, 5), venture: { ...d, appVersion: (d.appVersion || 1) + 1, churnPct: clamp((d.churnPct ?? 6) - 1.2, 0.8, 16) } } };
    case 'EQUIPMENT_UPGRADE':
      return { cost: ACTION_COSTS.equipmentUpgrade, message: `🏋️ New equipment installed — level ${(d.equipmentLevel || 2) + 1}, condition restored.`, business: { ...biz, venture: { ...d, equipmentLevel: Math.min(8, (d.equipmentLevel || 2) + 1), equipmentCondition: 100 } } };
    case 'CHEF_UPGRADE':
      return { cost: ACTION_COSTS.chefUpgrade, message: `👨‍🍳 Star chef signed — kitchen quality up.`, business: { ...biz, venture: { ...d, chefQuality: clamp((d.chefQuality || 65) + 14, 0, 99), staffRoles: d.staffRoles.map((s) => s.role === 'Head Chef' ? { ...s, weeklyCostPerPerson: s.weeklyCostPerPerson + 700 } : s) } } };
    case 'ADD_CLASS':
      return { cost: ACTION_COSTS.addClass, message: `🧘 New weekly classes added (${(d.classesPerWeek || 14) + 4}/week).`, business: { ...biz, customerRating: clamp(biz.customerRating + 0.06, 1, 5), venture: { ...d, classesPerWeek: (d.classesPerWeek || 14) + 4 } } };
    case 'MARKETING':
      return { cost: ACTION_COSTS.marketing, message: `📣 Marketing push — demand boosted for 4 weeks.`, business: { ...biz, venture: { ...d, marketingWeeks: 4 } } };
    default:
      return { business: biz, cost: 0, message: 'Unknown action.' };
  }
}
export const kindEmoji = (k?: VentureKind) => VENTURE_KINDS.find((v) => v.kind === k)?.emoji || '🏢';
