/**
 * Apply the owner's Rental Without Driver security deposits of 29 Dec 2026.
 *
 *   node scripts/seedNinjaTruckDeposits.js            # dry run
 *   node scripts/seedNinjaTruckDeposits.js --apply    # write
 *
 * Changes nothing else. Refuses zicab databases.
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

const DEPOSITS = {
  Scooty: 2500,
  'E 3 Wheeler': 30000,
  Paggio: 40000,
  'Tata Ace': 50000,
  '8ft Pickup': 80000,
  '9ft Pickup': 80000,
  '10ft Pickup': 80000,
  '12ft Truck': 100000,
  '14ft Truck': 150000,
};

const main = async () => {
  await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME, autoIndex: false });
  console.log(`${APPLY ? 'Writing' : 'Dry run'}: ${MONGODB_DB_NAME}`);

  // Check everything first, so a wrong record stops the run before any write.
  for (const name of Object.keys(DEPOSITS)) {
    const count = await RentalVehicleType.countDocuments({ name });
    if (count !== 1) throw new Error(`${name}: expected 1 rental vehicle, found ${count}`);
  }
  for (const [name, selfDriveDeposit] of Object.entries(DEPOSITS)) {
    console.log(`  ${name}: ${selfDriveDeposit}`);
    if (APPLY) await RentalVehicleType.updateOne({ name }, { $set: { selfDriveDeposit } }, { runValidators: true });
  }
  console.log(APPLY ? 'Done.' : 'Nothing written. Re-run with --apply.');
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
