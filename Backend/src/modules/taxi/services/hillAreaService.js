/**
 * The hill area with its own outstation delivery rates: Sikkim, and the
 * Darjeeling and Kalimpong hills. Siliguri and the plains below are outside.
 *
 * [longitude, latitude]. The southern edge follows the foothills, so Mirik,
 * Kurseong and Sevoke are hills while Sukna, Odlabari and Malbazar are plains.
 */
const HILL_AREA = [
  [88.0, 27.0],
  [88.09, 26.86],
  [88.25, 26.835],
  [88.36, 26.82],
  [88.45, 26.865],
  [88.53, 26.88],
  [88.64, 26.9],
  [88.72, 26.935],
  [88.83, 26.965],
  [88.9, 27.01],
  [88.93, 28.15],
  [88.0, 28.15],
];

export const isInHills = ([lng, lat] = []) => {
  let inside = false;
  for (let i = 0, j = HILL_AREA.length - 1; i < HILL_AREA.length; j = i, i += 1) {
    const [xi, yi] = HILL_AREA[i];
    const [xj, yj] = HILL_AREA[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

/** A trip is a hill trip when it starts or ends in the hills. */
export const isHillTrip = (pickupCoords, dropCoords) => isInHills(pickupCoords) || isInHills(dropCoords);
