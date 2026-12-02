import { customType } from 'drizzle-orm/pg-core';

/**
 * `data` is an EWKT string: "SRID=4326;POINT(76.7 10.95)".
 * Reads of the raw column are avoided; queries select ST_X/ST_Y.
 */
export const geographyPoint = customType<{
  data: string;
  driverData: string;
}>({
  dataType() {
    return 'geography(Point,4326)';
  },
  toDriver(value) {
    return value;
  },
});

export const point = (lon: number, lat: number) =>
  `SRID=4326;POINT(${lon} ${lat})`;