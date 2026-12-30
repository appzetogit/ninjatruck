/**
 * Apply the owner's outstation delivery rates of 26 Dec 2026.
 *
 *   node scripts/seedNinjaTruckOutstationRates.js            # dry run
 *   node scripts/seedNinjaTruckOutstationRates.js --apply    # write
 *
 * Fare is the base price plus the rate for every km; tolls and parking are
 * extra. Only these eight vehicles are offered outstation. Changes nothing but
 * the outstation rates and that vehicle list. Refuses zicab databases.
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Vehicle } from '../src/modules/taxi/admin/models/Vehicle.js';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../.env') });
const APPLY = process.argv.includes('--apply');
const { MONGODB_URI, MONGODB_DB_NAME } = process.env;
if (!MONGODB_URI || !MONGODB_DB_NAME || /zicab/i.test(MONGODB_DB_NAME)) {
  console.error(`Refusing to run against "${MONGODB_DB_NAME || ''}"`);
  process.exit(1);
}

// _id, name, normal route [base, per km], hills (Gangtok / Darjeeling) [base, per km]
const RATES = [
  ['6a1e891656c9abd26412f51a', 'Bike Parcel', [400, 15], [500, 20]],
  ['6a5b57bb594f94306cf93088', 'Scooty Parcel', [400, 20], [500, 25]],
  ['6a51d660fa443da2af1f2257', 'Tata Ace', [700, 25], [800, 40]],
  ['6a51d660fa443da2af1f225b', '8ft Pickup', [850, 35], [900, 50]],
  ['6a51d660fa443da2af1f225a', '9ft Pickup', [1000, 40], [1000, 60]],
  ['6a5b57bc594f94306cf9308d', '10ft Pickup', [1000, 45], [1200, 70]],
  ['6a5b65789ae46f1c9905006b', '12ft Truck', [1500, 50], [1500, 80]],
  ['6a51d660fa443da2af1f2258', '14ft Truck', [2000, 55], [2000, 100]],
];

const rate = ([base_price, distance_price]) => ({ base_price, distance_price });

const main = async () => {
  await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME, autoIndex: false });
  console.log(`${APPLY ? 'Writing' : 'Dry run'}: ${MONGODB_DB_NAME}`);

  // Check everything first, so a wrong record stops the run before any write.
  for (const [id, name] of RATES) {
    if (!(await Vehicle.exists({ _id: id, name }))) throw new Error(`${name}: record ${id} is missing or renamed`);
  }
  const settings = mongoose.connection.db.collection('taxiadminappsettings');
  const outstation = { scope: 'default', 'service_settings.services.flow': 'outstation' };
  if (!(await settings.findOne(outstation))) throw new Error('The outstation service is missing from the settings');

  for (const [id, name, normal, hills] of RATES) {
    console.log(`  ${name}: normal ${normal.join(' + ')}/km, hills ${hills.join(' + ')}/km`);
    if (APPLY) {
      await Vehicle.updateOne(
        { _id: id },
        { $set: { delivery_outstation_pricing: { normal: rate(normal), hills: rate(hills) } } },
        { runValidators: true },
      );
    }
  }
  if (APPLY) {
    await settings.updateOne(outstation, { $set: { 'service_settings.services.$.vehicleIds': RATES.map(([id]) => id) } });
  }
  console.log(APPLY ? 'Done. Restart the backend.' : 'Nothing written. Re-run with --apply.');
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
