import type { EndpointRow } from "./types.ts";

/** Weatherbit operations, part 2: remaining history routes. */
export const ENDPOINTS_PART_2: readonly EndpointRow[] = [
  ["GET", "/history/daily?station={station}"],
  ["GET", "/history/energy?lat={lat}&lon={lon}"],
  ["GET", "/history/hourly?city={city}&country={country}"],
  ["GET", "/history/hourly?city_id={city_id}"],
  ["GET", "/history/hourly?lat={lat}&lon={lon}"],
  ["GET", "/history/hourly?postal_code={postal_code}"],
  ["GET", "/history/hourly?station={station}"],
  ["GET", "/history/subhourly?city={city}&country={country}"],
  ["GET", "/history/subhourly?city_id={city_id}"],
  ["GET", "/history/subhourly?lat={lat}&lon={lon}"],
  ["GET", "/history/subhourly?postal_code={postal_code}"],
  ["GET", "/history/subhourly?station={station}"],
];
