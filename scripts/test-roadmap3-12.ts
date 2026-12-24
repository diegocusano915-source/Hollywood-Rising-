// Roadmap 3 #12: Garage & Fleet — cars/boats/planes/ships, tiers,
// maintenance staff monthly/yearly, energy back, prestige, charter.
import { readFileSync, existsSync } from 'fs';
import {
  FLEET_CATALOG, ensureVehicle, fleetPrestige, hireMaintenance, maintenanceContractCost,
  maintenanceWeeklyFee, mergeFleet, processFleetWeek, resaleValue,
} from '../src/services/fleetEngine';
import { VehicleItem } from '../src/types/network';

let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const own = (id: string, over: Partial<VehicleItem> = {}): VehicleItem =>
  ensureVehicle({ ...FLEET_CATALOG.find((v) => v.id === id)!, isOwned: true, ...over });

// Catalogue: 4 kinds x 4 tiers x 2, prices climb, twisted brands, offline
ok(FLEET_CATALOG.length === 32, '32 assets');
for (const kind of ['CAR', 'BOAT', 'PLANE', 'SHIP'] as const) {
  const rows = FLEET_CATALOG.filter((v) => v.kind === kind);
  ok(rows.length === 8 && ['Small', 'Medium', 'High', 'Highest'].every((t) => rows.filter((v) => v.tier === t).length === 2), `${kind} 8 across 4 tiers`);
  ok(Math.max(...rows.filter((v) => v.tier === 'Small').map((v) => v.price)) <
     Math.min(...rows.filter((v) => v.tier === 'Highest').map((v) => v.price)), `${kind} prices climb by tier`);
  ok(rows.every((v) => v.imageUrl.startsWith(`/assets/fleet/${kind.toLowerCase()}-`)), `${kind} offline photos`);
}
ok(!FLEET_CATALOG.some((v) => /Lamborghini|Ferrari|Bugatti|Rolls-Royce|Mercedes|Tesla|Honda|Toyota/.test(v.name + v.brand)), 'twisted brands only');
ok(FLEET_CATALOG.filter((v) => v.kind !== 'CAR').every((v) => (v.charterWeekly || 0) > 0), 'boats/planes/ships charterable');
ok(FLEET_CATALOG.every((v) => (v.energyBonus || 0) > 0 && v.cloutBonus > 0 && v.weeklyUpkeep > 0), 'energy/prestige/upkeep on all');
for (const kind of ['car', 'boat', 'plane', 'ship']) for (let n = 1; n <= 4; n++) {
  const f = `public/assets/fleet/${kind}-0${n}.svg`;
  ok(existsSync(f) && readFileSync(f, 'utf8').includes('data:image/jpeg;base64') && readFileSync(f, 'utf8').includes('Pexels License'), `${f} embedded Pexels jpeg`);
}
ok(readFileSync('FLEET-PHOTO-CREDITS.md', 'utf8').match(/\.svg/g)!.length >= 16, 'credits list all 16');

// Legacy save: real brand renamed, Elite->Highest, hotlink gone, catalog merged
const legacy = ensureVehicle({ id: 'veh_09', name: 'Lamborghini Huracán EVO', brand: 'Lamborghini', tier: 'Elite', price: 290000, weeklyUpkeep: 550, cloutBonus: 85, topSpeed: '202 mph', imageUrl: 'https://images.unsplash.com/x', description: 'x', isOwned: true } as VehicleItem);
ok(legacy.brand === 'Lamborvino' && legacy.tier === 'Highest' && legacy.kind === 'CAR' && !legacy.imageUrl.includes('unsplash'), 'legacy renamed/offline');
const merged = mergeFleet([legacy]);
ok(merged.length === 33 && merged.find((v) => v.id === 'veh_09')!.isOwned, 'merge keeps owned + adds catalog');

// Maintenance staff: monthly 4w, yearly 52w at 20% cheaper/week, crew by kind
const yacht = own('fleet_boat_5');
ok(maintenanceWeeklyFee(yacht, 'YEARLY') < maintenanceWeeklyFee(yacht, 'MONTHLY'), 'yearly cheaper per week');
ok(maintenanceContractCost(yacht, 'MONTHLY') === maintenanceWeeklyFee(yacht, 'MONTHLY') * 4, 'monthly = 4 weeks');
const hired = hireMaintenance(yacht, 'YEARLY');
ok(hired.maintenance!.weeksLeft === 52 && /Captain/.test(hired.maintenance!.crewLabel), 'yearly captain & crew');
ok(/Mechanic/.test(hireMaintenance(own('fleet_car_1'), 'MONTHLY').maintenance!.crewLabel), 'car mechanic');
ok(/Pilot/.test(hireMaintenance(own('fleet_plane_1'), 'MONTHLY').maintenance!.crewLabel), 'plane pilot');
ok(/ship crew/.test(hireMaintenance(own('fleet_ship_1'), 'MONTHLY').maintenance!.crewLabel), 'ship crew');

// Weekly: no staff decays, staff holds/restores + charges fee once
const neglected = processFleetWeek([own('fleet_boat_5', { condition: 80 })], () => 0.9);
ok(neglected.vehicles[0].condition! < 80 && neglected.expenses === neglected.vehicles[0].weeklyUpkeep, 'no staff: decay + upkeep only');
const kept = processFleetWeek([hireMaintenance(own('fleet_boat_5', { condition: 80 }), 'MONTHLY')], () => 0.9);
ok(kept.vehicles[0].condition! > 80 && kept.vehicles[0].maintenance!.weeksLeft === 3, 'staff restores condition, contract counts down');
ok(kept.expenses === kept.vehicles[0].weeklyUpkeep + maintenanceWeeklyFee(yacht, 'MONTHLY'), 'staff fee charged once');

// Energy back for personal use, capped; chartered earns instead, no energy
const personal = processFleetWeek([own('fleet_boat_7', { condition: 100 }), own('fleet_ship_8', { condition: 100 })], () => 0.9);
ok(personal.energyBonus === 25, 'energy capped at 25/wk');
const chartered = processFleetWeek([own('fleet_ship_5', { condition: 90, isChartered: true })], () => 0.5);
ok(chartered.income > 0 && chartered.energyBonus === 0 && chartered.vehicles[0].totalCharterEarned === chartered.income, 'charter earns, no energy');
const worn = processFleetWeek([own('fleet_ship_5', { condition: 30, isChartered: true })], () => 0.9);
ok(worn.income === 0 && worn.logs.some((l) => /too worn/.test(l)), 'worn asset cannot charter');

// Breakdown + depreciation/appreciation + resale by condition + prestige
const broke = processFleetWeek([own('fleet_car_5', { condition: 20 })], () => 0.1);
ok(broke.logs.some((l) => /Breakdown/.test(l)) && broke.expenses > broke.vehicles[0].weeklyUpkeep, 'breakdown bill when neglected');
const vintage = processFleetWeek([own('fleet_car_8')], () => 0.9);
ok(vintage.vehicles[0].price > FLEET_CATALOG.find((v) => v.id === 'fleet_car_8')!.price, 'vintage appreciates');
ok(resaleValue(own('fleet_car_5', { condition: 100 })) > resaleValue(own('fleet_car_5', { condition: 20 })), 'resale follows condition');
ok(fleetPrestige([own('fleet_ship_8', { condition: 100 })]) === 8000 &&
   fleetPrestige([own('fleet_ship_8', { condition: 100, isChartered: true })]) === 0, 'prestige only when kept personally');
const unowned = processFleetWeek(FLEET_CATALOG.map((v) => ({ ...v })), () => 0.5);
ok(unowned.cashDelta === 0 && unowned.energyBonus === 0, 'unowned fleet costs/gives nothing');

console.log(`roadmap3-12: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
