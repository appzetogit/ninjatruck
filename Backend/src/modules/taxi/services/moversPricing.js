/**
 * Packers & Movers add-ons: what the customer chose, and what it costs on top
 * of the distance fare.
 */
const LIFTS = ['no', 'both', 'pickup', 'drop'];
const MAX_FLOOR = 50;
const MAX_HELPERS = 20;
const MAX_ITEMS = 40;

const wholeNumber = (value, max) => Math.min(max, Math.max(0, Math.trunc(Number(value) || 0)));

/** Cleans client input. Returns null when this is not a movers booking. */
export const normalizeMovers = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return {
    shiftingType: value.shiftingType === 'office' ? 'office' : 'home',
    houseType: String(value.houseType || '').trim().slice(0, 40),
    pickupFloor: wholeNumber(value.pickupFloor, MAX_FLOOR),
    dropFloor: wholeNumber(value.dropFloor, MAX_FLOOR),
    liftAvailable: LIFTS.includes(value.liftAvailable) ? value.liftAvailable : 'no',
    laborSupport: wholeNumber(value.laborSupport, MAX_HELPERS),
    packingMaterial: value.packingMaterial === true,
    inventory: (Array.isArray(value.inventory) ? value.inventory : [])
      .map((item) => ({
        itemName: String(item?.itemName || '').trim().slice(0, 60),
        quantity: wholeNumber(item?.quantity, 99),
      }))
      .filter((item) => item.itemName && item.quantity > 0)
      .slice(0, MAX_ITEMS),
  };
};

/** Cost of the add-ons in rupees, at the admin's [rates]. */
export const moversCharge = (value, rates) => {
  const movers = normalizeMovers(value);
  if (!movers) return 0;

  // Only floors at an end without a lift are climbed by stairs.
  const stairs =
    (['no', 'drop'].includes(movers.liftAvailable) ? movers.pickupFloor : 0) +
    (['no', 'pickup'].includes(movers.liftAvailable) ? movers.dropFloor : 0);

  return (
    (movers.shiftingType === 'office' ? rates.officeSurcharge : 0) +
    movers.laborSupport * rates.perHelper +
    stairs * rates.perFloorWithoutLift +
    (movers.packingMaterial ? rates.packingMaterial : 0)
  );
};
