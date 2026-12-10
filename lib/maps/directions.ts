export type MapsPoint = { lat: number; lon: number };

export type MapsTravelMode = 'driving' | 'walking' | 'bicycling' | 'transit';

/**
 * Google Maps URL API directions link.
 *
 * Google does not expose a two-wheeler travel mode in this API, so `driving` is
 * the correct default for the Western Ghats corridor. When an origin is known we
 * send it explicitly: on mobile this opens the native app already navigating
 * from the rider's current position rather than asking for a start point.
 */
export const googleMapsDirectionsUrl = (input: {
  origin?: MapsPoint | null;
  destination: MapsPoint;
  travelMode?: MapsTravelMode;
  navigate?: boolean;
}): string => {
  const params = new URLSearchParams({
    api: '1',
    destination: `${input.destination.lat},${input.destination.lon}`,
    travelmode: input.travelMode ?? 'driving',
  });
  if (input.origin) {
    params.set('origin', `${input.origin.lat},${input.origin.lon}`);
  }
  if (input.navigate !== false) {
    params.set('dir_action', 'navigate');
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
};

/** A plain pin link, used when routing is not appropriate (e.g. restricted access). */
export const googleMapsPinUrl = (point: MapsPoint): string =>
  `https://www.google.com/maps/search/?api=1&query=${point.lat},${point.lon}`;
