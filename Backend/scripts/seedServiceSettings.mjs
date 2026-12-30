/**
 * Fills the admin's service settings with the values the app used to hard-code.
 * Run from the Backend folder. Shows what it would write; pass --write to save.
 * Leaves settings that already have services alone. Rental vehicles described
 * only by load also get the size of the delivery vehicle with the same name.
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { AdminAppSetting } from '../src/modules/taxi/admin/models/AdminAppSetting.js';
import { RentalVehicleType } from '../src/modules/taxi/admin/models/RentalVehicleType.js';
import { Vehicle } from '../src/modules/taxi/admin/models/Vehicle.js';
import { normalizeServiceSettings } from '../src/modules/taxi/services/serviceSettingsService.js';

const tile = (label, flow, file, colorFrom, colorTo) => ({
  label, flow, image: `/home-services/${file}.webp`, colorFrom, colorTo, active: true,
});

await mongoose.connect(env.mongoUri, { dbName: env.mongoDbName, autoIndex: false });
try {
  const current = await AdminAppSetting.findOne({ scope: 'default' }, { service_settings: 1 }).lean();
  if (!current) throw new Error('The app settings record is missing; open the admin settings once first');
  if (current.service_settings?.services?.length) {
    console.log('Already set up; nothing changed');
  } else {
    const trucks = await Vehicle.find({ transport_type: 'delivery' }, { name: 1, short_description: 1 }).lean();
    const idOf = (name) => String(trucks.find((v) => v.name.trim().toLowerCase() === name)?._id || '');
    const defaultVehicleId = idOf('tata ace');
    const settings = normalizeServiceSettings({
      services: [
        { ...tile('Delivery', 'delivery', 'delivery', '#FFF7ED', '#FED7AA'), defaultVehicleId },
        tile('Courier', 'courier', 'courier', '#FEFCE8', '#FDE68A'),
        tile('Rental Without Driver', 'rental_self_drive', 'rental-without-driver', '#EFF6FF', '#BFDBFE'),
        tile('Rental With Driver', 'rental_with_driver', 'rental-with-driver', '#FAF5FF', '#E9D5FF'),
        { ...tile('Delivery Outstation', 'outstation', 'outstation', '#ECFDF5', '#A7F3D0'), defaultVehicleId },
        {
          ...tile('Packers & Movers', 'movers', 'packers-movers', '#FFF1F2', '#FECDD3'),
          defaultVehicleId,
          vehicleIds: ['3 wheeler', 'tata ace', 'pickup 8ft', 'pickup 14ft'].map(idOf),
        },
      ],
      delivery: { cityLimitKm: 30, minNoticeMinutes: 30, maxAdvanceDays: 19 },
      movers: {
        rates: { officeSurcharge: 500, perHelper: 400, perFloorWithoutLift: 100, packingMaterial: 500 },
        homeSizes: ['1BHK', '2BHK', '3BHK', '4BHK+', 'Villa / House', 'Few Items'],
        officeSizes: ['Office / Commercial', 'Few Items'],
        homeItems: ['Sofa', 'Bed', 'Fridge', 'Washing Machine', 'TV', 'Boxes / Cartons'],
        officeItems: ['TV', 'Office Desk', 'Office Chair', 'Boxes / Cartons'],
      },
      rental: { requestPackages: ['Daily', 'Weekly', 'Monthly'] },
    });
    console.log(JSON.stringify(settings, null, 1));

    const key = (name) => name.trim().toLowerCase();
    const rentals = [];
    for (const rental of await RentalVehicleType.find({}, { name: 1, short_description: 1 }).lean()) {
      const twin = trucks.find((v) => key(v.name) === key(rental.name));
      if (!twin?.short_description?.includes('•') || rental.short_description?.includes('•')) continue;
      rentals.push({ id: rental._id, text: twin.short_description });
      console.log(`${rental.name}: "${rental.short_description}" -> "${twin.short_description}"`);
    }
    if (process.argv.includes('--write')) {
      await AdminAppSetting.updateOne({ scope: 'default' }, { $set: { service_settings: settings } });
      for (const { id, text } of rentals) {
        await RentalVehicleType.updateOne({ _id: id }, { $set: { short_description: text } });
      }
      console.log('Saved');
    } else {
      console.log('Not saved; pass --write to save');
    }
  }
} finally {
  await mongoose.disconnect();
}
