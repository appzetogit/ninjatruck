/**
 * Apply the owner's two lists of 26 Dec 2026: Rental Without Driver prices,
 * and seven more Packers & Movers items.
 *
 *   node scripts/seedNinjaTruckSelfDriveAndMovers.js            # dry run
 *   node scripts/seedNinjaTruckSelfDriveAndMovers.js --apply    # write
 *
 * The owner gave one "Pickup" price, used for the 8ft, 9ft and 10ft pickups.
 * Gave no km limit, so includedKm is 0 and none is shown. Changes nothing else.
 * Refuses zicab databases.
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RentalVehicleType } from '../src/modules/taxi/admin/models/RentalVehicleType.js';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../.env') });
const APPLY = process.argv.includes('--apply');
const { MONGODB_URI, MONGODB_DB_NAME } = process.env;
if (!MONGODB_URI || !MONGODB_DB_NAME || /zicab/i.test(MONGODB_DB_NAME)) {
  console.error(`Refusing to run against "${MONGODB_DB_NAME || ''}"`);
  process.exit(1);
}

const PERIODS = [[24, 'Daily'], [168, 'Weekly'], [720, 'Monthly']];
const PICKUP = [1000, 6300, 25000];
const PRICES = {
  Scooty: [350, 1400, 6000],
  'E 3 Wheeler': [450, 2800, 10500],
  Paggio: [600, 3500, 14000],
  'Tata Ace': [700, 4200, 16000],
  '8ft Pickup': PICKUP,
  '9ft Pickup': PICKUP,
  '10ft Pickup': PICKUP,
  '12ft Truck': [1500, 9000, 36000],
  '14ft Truck': [2500, 14000, 56000],
};
const ITEMS = ['Cooler', 'Almirah', 'Suitcase', 'Dining Table', 'Bike', 'Car', 'Scooty'];

const main = async () => {
  await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME, autoIndex: false });
  console.log(`${APPLY ? 'Writing' : 'Dry run'}: ${MONGODB_DB_NAME}`);

  // Check everything first, so a wrong record stops the run before any write.
  for (const name of Object.keys(PRICES)) {
    const count = await RentalVehicleType.countDocuments({ name });
    if (count !== 1) throw new Error(`${name}: expected 1 rental vehicle, found ${count}`);
  }
  const settings = mongoose.connection.db.collection('taxiadminappsettings');
  const movers = (await settings.findOne({ scope: 'default' }))?.service_settings?.movers;
  if (!movers) throw new Error('The Packers & Movers settings are missing');

  for (const [name, prices] of Object.entries(PRICES)) {
    console.log(`  ${name}: ${prices.map((price, i) => `${PERIODS[i][1]} ${price}`).join(', ')}`);
    if (!APPLY) continue;
    const selfDrivePricing = prices.map((price, i) => ({
      id: `self-${PERIODS[i][0]}h`,
      label: PERIODS[i][1],
      durationHours: PERIODS[i][0],
      price,
      includedKm: 0,
      extraHourPrice: 0,
      extraKmPrice: 0,
      active: true,
    }));
    await RentalVehicleType.updateOne({ name }, { $set: { selfDriveEnabled: true, selfDrivePricing } }, { runValidators: true });
  }

  const set = {};
  for (const key of ['homeItems', 'officeItems']) {
    set[`service_settings.movers.${key}`] = [...new Set([...(movers[key] || []), ...ITEMS])];
    console.log(`  ${key}: ${set[`service_settings.movers.${key}`].join(', ')}`);
  }
  if (APPLY) await settings.updateOne({ scope: 'default' }, { $set: set });
  console.log(APPLY ? 'Done. Restart the backend.' : 'Nothing written. Re-run with --apply.');
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
