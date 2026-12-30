/**
 * Apply the owner's vehicle, rate and commission list of 21 Dec 2026.
 *
 *   node scripts/seedNinjaTruckRates.js            # dry run
 *   node scripts/seedNinjaTruckRates.js --apply    # write
 *
 * - Delivery: exactly these 11 vehicles, in this order. Fare is base price plus
 *   the rate for every km. Older duplicates are switched off, not deleted.
 * - Rentals: Scooty to 14ft. Without-driver prices are not touched.
 * - "3 Wheeler" is called "E 3 Wheeler" everywhere.
 *
 * Existing records are matched by _id, because bookings and the service
 * settings point at them. Safe to re-run: it resets these vehicles to this list.
 * Replaces the rental prices in seedNinjaTruckFleet.js. Refuses zicab databases.
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Vehicle } from '../src/modules/taxi/admin/models/Vehicle.js';
import { RentalVehicleType } from '../src/modules/taxi/admin/models/RentalVehicleType.js';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../.env') });
const APPLY = process.argv.includes('--apply');
const { MONGODB_URI, MONGODB_DB_NAME } = process.env;
if (!MONGODB_URI || !MONGODB_DB_NAME || /zicab/i.test(MONGODB_DB_NAME)) {
  console.error(`Refusing to run against "${MONGODB_DB_NAME || ''}"`);
  process.exit(1);
}

const E3 = '6a51d65ffa443da2af1f2256';
const TRUCK_12 = '6a5b65789ae46f1c9905006b';
const TRUCK_14 = '6a51d660fa443da2af1f2258';
// The owner's own photo, uploaded on 26 Dec 2026.
const PAGGIO_PHOTO = '/uploads/vehicle-types/paggio-20261226.webp';

// _id (null: new), name, kg, size, base price, per km, commission %
const DELIVERY = [
  ['6a1e891656c9abd26412f51a', 'Bike Parcel', 25, '1.5ft × 1.5ft × 1.5ft', 20, 10, 5],
  ['6a5b57bb594f94306cf93088', 'Scooty Parcel', 20, '1.5ft × 1.5ft × 1.5ft', 20, 12, 5],
  ['6a1e899a56c9abd26412f51b', 'Auto Parcel', 100, '3ft × 2ft × 1.5ft', 50, 25, 5],
  [E3, 'E 3 Wheeler', 500, '5ft × 5ft × 3ft', 100, 50, 5],
  [null, 'Paggio', 600, '6.5ft × 5.5ft × 3ft', 200, 40, 5],
  ['6a51d660fa443da2af1f2257', 'Tata Ace', 750, '7ft × 5ft × 4ft', 300, 50, 5],
  ['6a51d660fa443da2af1f225b', '8ft Pickup', 1300, '8ft × 5.5ft × 3.5ft', 400, 75, 5],
  ['6a51d660fa443da2af1f225a', '9ft Pickup', 1700, '9ft × 6ft × 3.5ft', 500, 85, 5],
  ['6a5b57bc594f94306cf9308d', '10ft Pickup', 2000, '10ft × 6ft × 4ft', 800, 100, 5],
  [TRUCK_12, '12ft Truck', 2500, '12ft × 6.5ft × 5ft', 800, 150, 10],
  [TRUCK_14, '14ft Truck', 4000, '14ft × 7ft × 5ft', 1000, 200, 10],
];

// Second copies of vehicles above.
const DUPLICATES = {
  '6a51d660fa443da2af1f2259': 'Scooter',
  '6a5b57bb594f94306cf93089': 'Three Wheeler',
  '6a5b57bb594f94306cf9308a': '7ft Mini truck',
  '6a5b57bb594f94306cf9308b': '8ft Mini truck',
  '6a5b57bb594f94306cf9308c': '9ft Pickup',
};

const PACKAGES = { 1: [10, 'Hourly'], 6: [50, '6 Hours'], 12: [100, '12 Hours'] };

// _id (null: new), name, category, kg, size, { hours: price }, photo for a new one.
// On 26 Dec 2026 the owner confirmed 3.5ft for Tata Ace and 8ft Pickup, and
// changed the 12ft Truck's middle package from 8 hours to 6.
const RENTALS = [
  ['6b0536ce9f3be826a02d90d0', 'Scooty', 'Bike'],
  ['6b0536ce9f3be826a02d90d1', 'E 3 Wheeler', 'Auto', 500, '5ft × 4ft × 2ft'],
  [null, 'Paggio', 'Auto', 650, '6.5ft × 5.5ft × 3.5ft', { 1: 500, 6: 1200, 12: 1600 }, PAGGIO_PHOTO],
  ['6b0536ce9f3be826a02d90d2', 'Tata Ace', 'Truck', 750, '7ft × 5ft × 3.5ft', { 1: 600, 6: 1400, 12: 2000 }],
  ['6b0536ce9f3be826a02d90d3', '8ft Pickup', 'Truck', 1300, '8ft × 5.5ft × 3.5ft', { 1: 800, 6: 1800, 12: 2400 }],
  ['6b0536ce9f3be826a02d90d4', '9ft Pickup', 'Truck', 1500, '9ft × 6ft × 4ft', { 1: 900, 6: 2000, 12: 2500 }],
  ['6b0536ce9f3be826a02d90d5', '10ft Pickup', 'Truck', 2000, '10ft × 6ft × 4ft', { 1: 1000, 6: 2200, 12: 2800 }],
  [null, '12ft Truck', 'Truck', 2500, '12ft × 6.5ft × 4ft', { 1: 1500, 6: 2500, 12: 3500 }, TRUCK_12],
  [null, '14ft Truck', 'Truck', 4000, '14ft × 7ft × 5ft', { 1: 1800, 6: 3000, 12: 4500 }, TRUCK_14],
];

// Updates by _id, or by name for a vehicle this script created.
const save = async (Model, id, scope, name, set, onInsert) => {
  const filter = id ? { _id: id } : { ...scope, name };
  const before = await Model.findOne(filter).lean();
  if (id && !before) throw new Error(`${name}: record ${id} is missing`);
  console.log(`  ${before ? (before.name === name ? 'update' : `rename "${before.name}" ->`) : 'create'} ${name}`);
  if (!APPLY) return;
  if (before) await Model.updateOne({ _id: before._id }, { $set: set }, { runValidators: true });
  else await Model.create({ ...onInsert, ...set });
};

const main = async () => {
  await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME, autoIndex: false });
  console.log(`${APPLY ? 'Writing' : 'Dry run'}: ${MONGODB_DB_NAME}`);

  // Check everything first, so a missing record stops the run before any write.
  const needed = [...DELIVERY.map((d) => d[0]).filter(Boolean), ...Object.keys(DUPLICATES)];
  if ((await Vehicle.countDocuments({ _id: { $in: needed } })) !== needed.length) throw new Error('A delivery vehicle is missing');
  const neededRentals = RENTALS.map((r) => r[0]).filter(Boolean);
  if ((await RentalVehicleType.countDocuments({ _id: { $in: neededRentals } })) !== neededRentals.length) {
    throw new Error('A rental vehicle is missing');
  }

  const pictures = new Map(
    (await Vehicle.find({ _id: { $in: [E3, TRUCK_12, TRUCK_14] } }).lean()).map((v) => [String(v._id), v]),
  );
  const e3 = pictures.get(E3);

  console.log('Delivery');
  for (const [i, [id, name, kg, size, base, perKm, commission]] of DELIVERY.entries()) {
    const line = `${kg} kg • ${size}`;
    const set = {
      name,
      short_description: line,
      description: `Commercial vehicle: ${line}`,
      capacity: kg,
      size,
      delivery_distance_pricing: { enabled: true, base_price: base, free_distance: 0, distance_price: perKm, free_time: 0, time_price: 0 },
      admin_commission_type_from_driver: 1,
      admin_commission_from_driver: commission,
      admin_commission_type_for_owner: 1,
      admin_commission_for_owner: commission,
      sort_order: i + 1,
      status: 1,
      active: true,
    };
    await save(Vehicle, id, { transport_type: 'delivery' }, name, set, {
      transport_type: 'delivery',
      is_taxi: 'delivery',
      dispatch_type: 'normal',
      icon_types: e3.icon_types,
      delivery_category: 'trucks',
      image: PAGGIO_PHOTO,
      icon: PAGGIO_PHOTO,
      map_icon: e3.map_icon,
    });
  }

  for (const [id, name] of Object.entries(DUPLICATES)) {
    console.log(`  switch off duplicate ${name}`);
    if (APPLY) await Vehicle.updateOne({ _id: id }, { $set: { status: 0, active: false } });
  }

  console.log('Rentals');
  for (const [i, [id, name, vehicleCategory, kg, size, prices, photoFrom]] of RENTALS.entries()) {
    const set = { name, vehicleCategory, sort_order: i + 1, status: 'active', active: true };
    if (kg) {
      const line = `${kg} kg • ${size}`;
      Object.assign(set, { short_description: line, amenities: [`Up to ${kg} kg`] });
    }
    if (prices) {
      set.pricing = Object.entries(prices).map(([hours, price]) => ({
        id: `driver-${hours}h`,
        label: PACKAGES[hours][1],
        durationHours: Number(hours),
        price,
        includedKm: PACKAGES[hours][0],
        extraHourPrice: 0,
        extraKmPrice: 0,
        active: true,
      }));
    }
    const image = photoFrom === PAGGIO_PHOTO ? PAGGIO_PHOTO : pictures.get(photoFrom)?.image || '';
    await save(RentalVehicleType, id, {}, name, set, {
      description: 'Rental vehicle.',
      image,
      coverImage: image,
      capacity: 1,
      luggageCapacity: 0,
    });
  }

  if (APPLY) {
    await mongoose.connection.db.collection('taxiadminbusinesssettings').updateOne(
      { scope: 'default', 'user_home_settings.goPlaces.id': 'fleet_mini-ev' },
      { $set: { 'user_home_settings.goPlaces.$.title': 'E 3 Wheeler' } },
    );
  }
  console.log(APPLY ? 'Done. Restart the backend.' : 'Nothing written. Re-run with --apply.');
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
