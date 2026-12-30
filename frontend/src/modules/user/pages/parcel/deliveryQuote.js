// The server's quote is the only price a parcel books at, and it alone knows
// the zone prices and the outstation rates (normal and hill routes). These
// pages therefore ask it for every price instead of working one out.

export const isOutstationDelivery = (state = {}) =>
  Boolean(state?.isOutstation) || String(state?.deliveryScope || '').trim().toLowerCase() === 'outstation';

/** Vehicles with no outstation rate are refused by the server for these trips. */
export const hasOutstationRate = (vehicle = {}) => {
  const rate = vehicle?.delivery_outstation_pricing?.normal;
  return Number(rate?.base_price || 0) > 0 || Number(rate?.distance_price || 0) > 0;
};

export const isPoint = (coords) =>
  Array.isArray(coords) && coords.length === 2 && coords.every((value) => Number.isFinite(Number(value)));

export const deliveryQuoteRequest = ({ vehicleTypeId, pickup, drop, isOutstation, category }) => ({
  vehicleTypeId,
  pickup,
  drop,
  parcel: {
    category,
    deliveryScope: isOutstation ? 'outstation' : 'city',
    isOutstation: Boolean(isOutstation),
  },
});

/**
 * The server's quote in the shape these pages show, or null when it has no
 * price. Copied field by field: the result goes into the router's state, which
 * cannot hold the wrapped response object.
 */
export const fareFromQuote = (quote) => {
  const total = Number(quote?.total);
  if (!Number.isFinite(total) || total <= 0) {
    return null;
  }

  return {
    min: total,
    max: total,
    approx: Math.round(total),
    dynamic: true,
    subtotal: Number(quote.subtotal || 0),
    serviceTaxPercentage: Number(quote.serviceTaxPercentage || 0),
    serviceTaxAmount: Number(quote.serviceTaxAmount || 0),
    distanceKm: Number(quote.distanceKm || 0),
    isRoadDistance: quote.distanceSource === 'road',
    tollParkingExtra: quote.tollParkingExtra === true,
  };
};
