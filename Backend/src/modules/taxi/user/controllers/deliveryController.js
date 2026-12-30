import { ApiError } from '../../../../utils/ApiError.js';
import { getServiceSettings } from '../../services/serviceSettingsService.js';
import {
  createDeliveryRecord,
  getActiveDeliveryForIdentity,
  getDeliveryById,
  getDeliveryQuote as getDeliveryQuoteBreakdown,
  listDeliveriesForIdentity,
} from '../services/deliveryService.js';

export const createDelivery = async (req, res) => {
  const { pickup, drop, pickupAddress, dropAddress, fare, vehicleTypeId, vehicleTypeIds, vehicleIconType, vehicleIconUrl, paymentMethod, parcel, scheduledAt } = req.body;

  if (scheduledAt) {
    const { minNoticeMinutes, maxAdvanceDays } = (await getServiceSettings()).delivery;
    const waitMinutes = (new Date(scheduledAt).getTime() - Date.now()) / 60_000;
    // A minute's grace for the time the booking takes to arrive.
    if (!(waitMinutes > 0 && waitMinutes >= minNoticeMinutes - 1 && waitMinutes <= (maxAdvanceDays + 1) * 1440)) {
      throw new ApiError(400, `Choose a pickup time from ${minNoticeMinutes} minutes to ${maxAdvanceDays} days ahead`);
    }
  }

  const delivery = await createDeliveryRecord({
    userId: req.auth.sub,
    pickup,
    drop,
    pickupAddress,
    dropAddress,
    fare,
    vehicleTypeId,
    vehicleTypeIds,
    vehicleIconType,
    vehicleIconUrl,
    paymentMethod,
    parcel,
    scheduledAt,
  });

  res.status(201).json({
    success: true,
    data: delivery,
  });
};

export const getDeliveryQuote = async (req, res) => {
  const { vehicleTypeId, pickup, drop, parcel } = req.body;

  const quote = await getDeliveryQuoteBreakdown({ vehicleTypeId, pickup, drop, parcel });

  res.json({
    success: true,
    data: quote,
  });
};

export const getMyActiveDelivery = async (req, res) => {
  const delivery = await getActiveDeliveryForIdentity({
    role: req.auth.role,
    entityId: req.auth.sub,
  });

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  res.json({
    success: true,
    data: delivery,
  });
};

export const getDelivery = async (req, res) => {
  const delivery = await getDeliveryById({
    deliveryId: req.params.deliveryId,
    role: req.auth.role,
    entityId: req.auth.sub,
  });

  res.json({
    success: true,
    data: delivery,
  });
};

export const listMyDeliveries = async (req, res) => {
  const deliveries = await listDeliveriesForIdentity({
    role: req.auth.role,
    entityId: req.auth.sub,
    limit: req.query.limit,
  });

  res.json({
    success: true,
    data: {
      results: deliveries,
      total: deliveries.length,
    },
  });
};
