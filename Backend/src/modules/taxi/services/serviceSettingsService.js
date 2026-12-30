import { getOrLoadCachedValue } from '../../../utils/cache.js';
import { AdminAppSetting } from '../admin/models/AdminAppSetting.js';

/**
 * Everything about the home services that the admin manages: the tiles, the
 * vehicles each one offers, delivery limits, and Packers & Movers choices and
 * charges. Edited at /service-settings.html, read by the user app.
 */

/** The booking flows the app knows how to open. */
export const SERVICE_FLOWS = [
  'delivery',
  'outstation',
  'movers',
  'courier',
  'rental_self_drive',
  'rental_with_driver',
];

/** Dispatch waits on one timer, and timers cannot hold more than 24 days. */
const MAX_ADVANCE_DAYS = 20;

const text = (value, max) => String(value ?? '').trim().slice(0, max);

const number = (value, fallback, min, max) => {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
};

const textList = (value) =>
  [...new Set((Array.isArray(value) ? value : []).map((item) => text(item, 40)).filter(Boolean))].slice(0, 40);

const colour = (value) => (/^#[0-9a-f]{6}$/i.test(String(value ?? '')) ? String(value) : '#F1F5F9');

const vehicleId = (value) => (/^[0-9a-f]{24}$/i.test(String(value ?? '')) ? String(value) : '');

/** Cleans what the admin page sends, and fills in anything missing. */
export const normalizeServiceSettings = (value) => {
  const input = value && typeof value === 'object' ? value : {};
  const { delivery = {}, movers = {}, rental = {} } = input;
  const rates = movers.rates || {};

  return {
    services: (Array.isArray(input.services) ? input.services : [])
      .filter((service) => SERVICE_FLOWS.includes(service?.flow) && text(service.label, 40))
      .slice(0, 12)
      .map((service) => ({
        label: text(service.label, 40),
        flow: service.flow,
        image: text(service.image, 500),
        colorFrom: colour(service.colorFrom),
        colorTo: colour(service.colorTo),
        active: service.active !== false,
        // Empty offers every priced vehicle of that kind.
        vehicleIds: [...new Set((Array.isArray(service.vehicleIds) ? service.vehicleIds : []).map(vehicleId).filter(Boolean))],
        defaultVehicleId: vehicleId(service.defaultVehicleId),
      })),
    delivery: {
      cityLimitKm: number(delivery.cityLimitKm, 30, 1, 500),
      minNoticeMinutes: Math.round(number(delivery.minNoticeMinutes, 30, 0, 1440)),
      maxAdvanceDays: Math.round(number(delivery.maxAdvanceDays, 19, 1, MAX_ADVANCE_DAYS)),
    },
    movers: {
      rates: {
        officeSurcharge: number(rates.officeSurcharge, 0, 0, 100000),
        perHelper: number(rates.perHelper, 0, 0, 100000),
        perFloorWithoutLift: number(rates.perFloorWithoutLift, 0, 0, 100000),
        packingMaterial: number(rates.packingMaterial, 0, 0, 100000),
      },
      homeSizes: textList(movers.homeSizes),
      officeSizes: textList(movers.officeSizes),
      homeItems: textList(movers.homeItems),
      officeItems: textList(movers.officeItems),
    },
    rental: {
      requestPackages: textList(rental.requestPackages),
    },
  };
};

export const readServiceSettings = async () => {
  const stored = await AdminAppSetting.findOne({ scope: 'default' }, { service_settings: 1, _id: 0 }).lean();
  return normalizeServiceSettings(stored?.service_settings);
};

/** Shares the public endpoint's cache entry, which saving clears. */
export const getServiceSettings = async () => {
  const { settings } = await getOrLoadCachedValue('cache:public:general_settings:service-settings', {
    ttlMs: 30_000,
    load: async () => ({ settings: await readServiceSettings() }),
  });
  return settings;
};
