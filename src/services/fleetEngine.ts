/**
 * HOLLYWOOD RISING — Roadmap 3 #12 Garage & Fleet engine.
 * Cars, boats/yachts, airplanes and ships in Small/Medium/High/Highest
 * tiers. Maintenance staff on monthly or yearly contracts keep condition
 * up; without them condition decays and breakdowns bite. Kept for personal
 * use, some assets restore weekly energy and add prestige; chartered out,
 * they earn instead (and wear faster). Pure + deterministic under rng.
 */
import { FleetKind, MaintenancePlan, VehicleItem, VehicleTier } from '../types/network';

export type Rng = () => number;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const fleetTierLabel = (t: VehicleTier): string => (t === 'Elite' ? 'Highest' : t);
export const KIND_LABEL: Record<FleetKind, string> = {
  CAR: 'Cars', BOAT: 'Boats & Yachts', PLANE: 'Airplanes', SHIP: 'Ships',
};
export const CREW_LABEL: Record<FleetKind, string> = {
  CAR: 'Mechanic & detailer', BOAT: 'Captain & deck crew',
  PLANE: 'Pilot & ground crew', SHIP: 'Captain & ship crew',
};

/** Offline Pexels photos (see FLEET-PHOTO-CREDITS.md), 4 per kind. */
export const FLEET_PHOTOS: Record<FleetKind, string[]> = {
  CAR: [1, 2, 3, 4].map((n) => `/assets/fleet/car-0${n}.svg`),
  BOAT: [1, 2, 3, 4].map((n) => `/assets/fleet/boat-0${n}.svg`),
  PLANE: [1, 2, 3, 4].map((n) => `/assets/fleet/plane-0${n}.svg`),
  SHIP: [1, 2, 3, 4].map((n) => `/assets/fleet/ship-0${n}.svg`),
};
export function fleetPhotoFor(v: Pick<VehicleItem, 'id' | 'kind'>): string {
  const pool = FLEET_PHOTOS[v.kind || 'CAR'];
  const n = parseInt(String(v.id).replace(/\D/g, ''), 10) || 1;
  return pool[(n - 1) % pool.length];
}

type Row = [string, string, VehicleTier, number, number, number, string, string, string, boolean?];
// name, brand, tier, price, energy/wk, clout, speed, capacity, description, appreciates
const CATALOG: Record<FleetKind, Row[]> = {
  CAR: [
    ['Civique Sport', 'Hondra', 'Small', 28000, 1, 2, '130 mph', '5 seats', 'Reliable daily driver for audition calls.'],
    ['Voltara Model 3', 'Voltara', 'Small', 48000, 2, 10, '145 mph', '5 seats', 'Sleek electric sedan all over studio lots.'],
    ['M4 Competizione', 'Bavaria Motors', 'Medium', 95000, 2, 24, '180 mph', '4 seats', 'High-performance coupe for Wilshire nights.'],
    ['G63 Wagon', 'Mercurio', 'Medium', 185000, 3, 52, '149 mph', '5 seats', 'The paparazzi-magnet luxury SUV.'],
    ['Huracano EVO', 'Lamborvino', 'High', 320000, 3, 90, '202 mph', '2 seats', 'V10 supercar for red-carpet arrivals.'],
    ['Phantom Regal', 'Royce Regal', 'High', 520000, 4, 125, '155 mph', '5 seats', 'Starlight headliner, chauffeur optional.'],
    ['Chiron Super Sport', 'Buggato', 'Highest', 3800000, 4, 360, '273 mph', '2 seats', 'Hypercar royalty, 1,578 horsepower.'],
    ['1962 250 GT Vintage', 'Ferraro', 'Highest', 14000000, 2, 820, '174 mph', '2 seats', 'Collector grail — appreciates every week.', true],
  ],
  BOAT: [
    ['Bay Runner 24', 'Solseeker', 'Small', 65000, 4, 8, '42 knots', '8 guests', 'Weekend speedboat for Malibu runs.'],
    ['Cabin Cruiser 32', 'Azimara', 'Small', 145000, 5, 16, '34 knots', '10 guests', 'Overnight cabin, sunset dinners aboard.'],
    ['Marina Yacht 55', 'Azimara', 'Medium', 680000, 7, 60, '30 knots', '12 guests', 'Flybridge yacht, crew of two.'],
    ['Solseeker 76', 'Solseeker', 'Medium', 1500000, 8, 110, '32 knots', '14 guests', 'Party deck and jet-ski garage.'],
    ['Feadshipp 120', 'Feadshipp', 'High', 6500000, 10, 260, '24 knots', '16 guests', 'Superyacht with cinema and spa deck.'],
    ['Lurssenova 160', 'Lurssenova', 'High', 15000000, 11, 420, '22 knots', '20 guests', 'Helipad, beach club, full crew.'],
    ['Oceano Mega 260', 'Oceano', 'Highest', 48000000, 13, 900, '20 knots', '30 guests', 'A floating palace with a submarine bay.'],
    ['Sovereign 340', 'Oceano', 'Highest', 125000000, 15, 1600, '21 knots', '40 guests', 'Among the largest private yachts afloat.'],
  ],
  PLANE: [
    ['Skyhawk Tourer', 'Cesna Sky', 'Small', 460000, 3, 30, '160 mph', '4 seats', 'Prop plane for weekend escapes.'],
    ['Kingair Turboprop', 'Beechcraftia', 'Small', 1250000, 4, 55, '310 mph', '8 seats', 'Turboprop workhorse, short runways.'],
    ['Citation Light Jet', 'Cesna Sky', 'Medium', 4600000, 6, 150, '480 mph', '7 seats', 'Your first real private jet.'],
    ['Challengero 350', 'Bombardeer', 'Medium', 9200000, 7, 240, '540 mph', '10 seats', 'Coast-to-coast without refuelling.'],
    ['Gulfstreem G650', 'Gulfstreem', 'High', 29000000, 9, 520, '610 mph', '16 seats', 'The Hollywood long-haul standard.'],
    ['Globalo 7500', 'Bombardeer', 'High', 56000000, 10, 760, '620 mph', '19 seats', 'Bedroom suite at 51,000 feet.'],
    ['Airbusia ACJ VIP', 'Airbusia', 'Highest', 98000000, 12, 1300, '560 mph', '40 seats', 'Airliner body, palace interior.'],
    ['Boeingia 747 VIP', 'Boeingia', 'Highest', 185000000, 14, 2100, '570 mph', '80 seats', 'A flying mansion with a boardroom.'],
  ],
  SHIP: [
    ['Harbor Expedition', 'Oceana Lines', 'Small', 12000000, 8, 300, '16 knots', '120 guests', 'Expedition ship for private voyages.'],
    ['Coastal Voyager', 'Oceana Lines', 'Small', 26000000, 9, 460, '18 knots', '300 guests', 'Boutique coastal cruiser.'],
    ['Azure Meridian', 'Meridian Cruises', 'Medium', 62000000, 11, 850, '20 knots', '900 guests', 'Full cruise ship, charter favourite.'],
    ['Pacific Crown', 'Meridian Cruises', 'Medium', 115000000, 12, 1250, '21 knots', '1,600 guests', 'Theatre, casino deck, three pools.'],
    ['Sovereign Seas', 'Sovereign Cruises', 'High', 225000000, 14, 2200, '22 knots', '2,800 guests', 'A resort city that sails.'],
    ['Empress of Waves', 'Sovereign Cruises', 'High', 385000000, 15, 3100, '22 knots', '3,900 guests', 'Water park, ice rink, headline shows.'],
    ['Titan of Oceans', 'Titan Lines', 'Highest', 660000000, 18, 5200, '23 knots', '5,600 guests', 'One of the largest ships ever built.'],
    ['Wonder Sovereign', 'Titan Lines', 'Highest', 1100000000, 20, 8000, '23 knots', '7,000 guests', 'A floating city bearing your name.'],
  ],
};

const upkeepFor = (price: number) => Math.max(35, Math.round(price * 0.00045));
const charterFor = (kind: FleetKind, price: number) =>
  kind === 'CAR' ? 0 : Math.round(price * (kind === 'SHIP' ? 0.0016 : 0.0011));

export const FLEET_CATALOG: VehicleItem[] = (Object.keys(CATALOG) as FleetKind[]).flatMap((kind) =>
  CATALOG[kind].map((r, i) => {
    const v: VehicleItem = {
      id: `fleet_${kind.toLowerCase()}_${i + 1}`,
      name: r[0], brand: r[1], tier: r[2], kind, price: r[3], basePrice: r[3],
      weeklyUpkeep: upkeepFor(r[3]), energyBonus: r[4], cloutBonus: r[5],
      topSpeed: r[6], capacity: r[7], description: r[8], appreciates: !!r[9],
      imageUrl: '', isOwned: false, condition: 92,
      charterWeekly: charterFor(kind, r[3]), isChartered: false, maintenance: null,
      weeksOwned: 0, totalMaintenancePaid: 0, totalCharterEarned: 0,
    };
    v.imageUrl = fleetPhotoFor(v);
    return v;
  }),
);

/** Twisted names for legacy real-brand cars already in old saves. */
const LEGACY_RENAME: Record<string, [string, string]> = {
  'Honda Civic Sport': ['Civique Sport', 'Hondra'], 'Toyota Prius Prime': ['Priora Prime', 'Toyoda'],
  'Ford Mustang GT V8': ['Mustango GT V8', 'Forde'], 'Tesla Model 3 Long Range': ['Voltara Model 3', 'Voltara'],
  'BMW M4 Competition': ['M4 Competizione', 'Bavaria Motors'], 'Porsche 911 Carrera S': ['911 Carrero S', 'Porscha'],
  'Mercedes-AMG G 63 (G-Wagon)': ['G63 Wagon', 'Mercurio'], 'Range Rover Autobiography': ['Range Rovaro', 'Land Rovaro'],
  'Lamborghini Huracán EVO': ['Huracano EVO', 'Lamborvino'], 'Ferrari F8 Tributo': ['F8 Tributo', 'Ferraro'],
  'Rolls-Royce Phantom VII': ['Phantom Regal', 'Royce Regal'], 'Bugatti Chiron Super Sport': ['Chiron Super Sport', 'Buggato'],
  '1962 Ferrari 250 GTO Vintage': ['1962 250 GT Vintage', 'Ferraro'],
};

/** Fill #12 fields on legacy saves; never invents ownership. */
export function ensureVehicle(v: VehicleItem): VehicleItem {
  const out: VehicleItem = { ...v };
  const rename = LEGACY_RENAME[out.name];
  if (rename) { out.name = rename[0]; out.brand = rename[1]; }
  out.kind = out.kind || 'CAR';
  if (out.tier === 'Elite') out.tier = 'Highest';
  out.basePrice = out.basePrice || out.price;
  out.condition = clamp(out.condition ?? 85, 0, 100);
  out.energyBonus = out.energyBonus ?? (out.tier === 'Highest' ? 4 : out.tier === 'High' ? 3 : 2);
  out.charterWeekly = out.charterWeekly ?? charterFor(out.kind, out.basePrice);
  out.isChartered = !!out.isChartered;
  out.maintenance = out.maintenance || null;
  out.weeksOwned = out.weeksOwned || 0;
  out.totalMaintenancePaid = out.totalMaintenancePaid || 0;
  out.totalCharterEarned = out.totalCharterEarned || 0;
  out.appreciates = out.appreciates ?? /Vintage/.test(out.name);
  out.imageUrl = fleetPhotoFor(out); // offline, never the old Unsplash hotlink
  return out;
}

/** Saved fleet + any catalogue assets the save predates. */
export function mergeFleet(saved: VehicleItem[] | undefined): VehicleItem[] {
  const list = (saved || []).map(ensureVehicle);
  const ids = new Set(list.map((v) => v.id));
  FLEET_CATALOG.forEach((c) => { if (!ids.has(c.id)) list.push({ ...c }); });
  return list;
}

/** Weekly maintenance-staff fee; yearly contract is 20% cheaper per week. */
export function maintenanceWeeklyFee(v: VehicleItem, plan: MaintenancePlan): number {
  const base = Math.max(60, Math.round((v.basePrice || v.price) * 0.00035));
  return plan === 'YEARLY' ? Math.round(base * 0.8) : base;
}
export function hireMaintenance(v: VehicleItem, plan: MaintenancePlan): VehicleItem {
  return {
    ...v,
    maintenance: {
      plan, weeksLeft: plan === 'YEARLY' ? 52 : 4,
      weeklyFee: maintenanceWeeklyFee(v, plan), crewLabel: CREW_LABEL[v.kind || 'CAR'],
    },
  };
}
export const maintenanceContractCost = (v: VehicleItem, plan: MaintenancePlan) =>
  maintenanceWeeklyFee(v, plan) * (plan === 'YEARLY' ? 52 : 4);

/** Resale: condition is money. A neglected asset sells for far less. */
export function resaleValue(v: VehicleItem): number {
  return Math.round(v.price * (0.45 + 0.45 * ((v.condition ?? 85) / 100)));
}

/** Prestige from the owned, personally-kept fleet (chartered = working). */
export function fleetPrestige(vehicles: VehicleItem[]): number {
  return Math.round((vehicles || [])
    .filter((v) => v.isOwned && !v.isChartered)
    .reduce((s, v) => s + v.cloutBonus * ((v.condition ?? 85) / 100), 0));
}
export const fleetWeeklyCosts = (vehicles: VehicleItem[]) => (vehicles || [])
  .filter((v) => v.isOwned)
  .reduce((s, v) => s + v.weeklyUpkeep + (v.maintenance?.weeklyFee || 0), 0);

const DECAY: Record<FleetKind, number> = { CAR: 1.2, BOAT: 1.7, PLANE: 1.4, SHIP: 1.0 };

export interface FleetWeekResult {
  vehicles: VehicleItem[]; cashDelta: number; expenses: number; income: number;
  energyBonus: number; logs: string[];
}

/** One End Week for the whole fleet. Single source of fleet cash/energy. */
export function processFleetWeek(vehicles: VehicleItem[], rng: Rng = Math.random): FleetWeekResult {
  const logs: string[] = [];
  let expenses = 0; let income = 0; let energy = 0;
  const next = (vehicles || []).map((raw) => {
    const v = ensureVehicle(raw);
    if (!v.isOwned) return v;
    v.weeksOwned = (v.weeksOwned || 0) + 1;
    expenses += v.weeklyUpkeep;
    if (v.maintenance && v.maintenance.weeksLeft > 0) {
      expenses += v.maintenance.weeklyFee;
      v.totalMaintenancePaid = (v.totalMaintenancePaid || 0) + v.maintenance.weeklyFee;
      v.condition = clamp((v.condition ?? 85) + 2.5, 0, 100);
      v.maintenance = { ...v.maintenance, weeksLeft: v.maintenance.weeksLeft - 1 };
      if (v.maintenance.weeksLeft <= 0) {
        logs.push(`🔧 ${v.maintenance.crewLabel} contract ended for ${v.name} — renew monthly or yearly.`);
        v.maintenance = null;
      }
    } else {
      v.condition = clamp((v.condition ?? 85) - DECAY[v.kind || 'CAR'], 0, 100);
    }
    if (v.isChartered && (v.charterWeekly || 0) > 0) {
      if ((v.condition ?? 0) > 35) {
        const earn = Math.round((v.charterWeekly || 0) * (0.75 + rng() * 0.5));
        income += earn;
        v.totalCharterEarned = (v.totalCharterEarned || 0) + earn;
        v.condition = clamp((v.condition ?? 85) - 1.5, 0, 100);
        logs.push(`💸 ${v.name} chartered out: +$${earn.toLocaleString()}.`);
      } else {
        logs.push(`⚠️ ${v.name} too worn to charter (condition ${Math.round(v.condition ?? 0)}) — no charter income.`);
      }
    } else {
      energy += (v.energyBonus || 0) * ((v.condition ?? 85) / 100);
    }
    if ((v.condition ?? 100) < 30 && rng() < 0.35) {
      const bill = Math.max(500, Math.round((v.basePrice || v.price) * 0.004));
      expenses += bill;
      v.condition = clamp((v.condition ?? 0) + 8, 0, 100);
      logs.push(`🛠️ Breakdown: ${v.name} needed emergency repairs -$${bill.toLocaleString()}.`);
    }
    v.price = v.appreciates
      ? Math.round(v.price * 1.0015)
      : Math.max(Math.round((v.basePrice || v.price) * 0.35), Math.round(v.price * 0.9988));
    return v;
  });
  return {
    vehicles: next, cashDelta: income - expenses, expenses, income,
    energyBonus: Math.min(25, Math.round(energy)), logs,
  };
}
