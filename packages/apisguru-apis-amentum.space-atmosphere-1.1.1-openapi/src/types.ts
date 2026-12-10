/**
 * Typed response models for the Amentum Atmosphere API 1.1.1.
 *
 * All quantities are returned as objects carrying a numeric `value` and the
 * SI `units` string used by the upstream atmospheric models.
 */

/** A single physical quantity with its unit of measure. */
export interface Quantity {
  readonly value: number;
  readonly units?: string;
}

/** A quantity that is always dimensionless (e.g. the Ap index). */
export interface UnitlessQuantity {
  readonly value: number;
}

/** Response of `GET /jb2008` (Jacchia-Bowman 2008 model). */
export interface Jb2008Response {
  readonly at_alt_temp?: Quantity;
  readonly exospheric_temp?: Quantity;
  readonly total_mass_density?: Quantity;
}

/** Response of `GET /nrlmsise00` (NRLMSISE-00 model). */
export interface Nrlmsise00Response {
  readonly Ar_density?: Quantity;
  readonly H_density?: Quantity;
  readonly He_density?: Quantity;
  readonly N2_density?: Quantity;
  readonly N_density?: Quantity;
  readonly O2_density?: Quantity;
  readonly O_density?: Quantity;
  readonly anomalous_O_density?: Quantity;
  readonly ap?: UnitlessQuantity;
  readonly at_alt_temp?: Quantity;
  readonly exospheric_temp?: Quantity;
  readonly f107?: Quantity;
  readonly f107a?: Quantity;
  readonly total_mass_density?: Quantity;
}

/** The requested point echoed back by the WAM-IPE endpoint. */
export interface WamIpePoint {
  readonly altitude?: number;
  readonly latitude?: number;
  readonly longitude?: number;
}

/** Response of `GET /wam-ipe` (WAM-IPE forecast model). */
export interface WamIpeResponse {
  readonly N2_density?: Quantity;
  readonly O2_density?: Quantity;
  readonly O_density?: Quantity;
  readonly eastward_wind_neutral?: Quantity;
  readonly northward_wind_neutral?: Quantity;
  readonly point?: WamIpePoint;
  readonly temp_neutral?: Quantity;
  readonly total_mass_density?: Quantity;
  readonly upward_wind_neutral?: Quantity;
}

/** Shared date-time and position query parameters of the density endpoints. */
export interface AtmosphereQuery {
  /** Year in YYYY format. */
  readonly year: number;
  /** Month in MM format. */
  readonly month: number;
  /** Day in DD format. */
  readonly day: number;
  /** Altitude in kilometres. */
  readonly altitude: number;
  /** Geodetic latitude in degrees, -90 to 90. */
  readonly geodetic_latitude: number;
  /** Geodetic longitude in degrees, 0 to 360. */
  readonly geodetic_longitude: number;
  /** Coordinated Universal Time in hours. */
  readonly utc: number;
}

/** Query parameters of `GET /nrlmsise00`: {@link AtmosphereQuery} plus solar indices. */
export interface Nrlmsise00Query extends AtmosphereQuery {
  /** 81 day average of the F10.7 cm radio flux (SFU). */
  readonly f107a?: number;
  /** Daily F10.7 cm radio flux for the previous day (SFU). */
  readonly f107?: number;
  /** Daily average Ap geomagnetic index. */
  readonly ap?: number;
}

/** Query parameters of `GET /wam-ipe`. */
export interface WamIpeQuery {
  /** Latitude in degrees, -90 to 90. */
  readonly latitude: number;
  /** Longitude in degrees, 0 to 360 or -180 to 180. */
  readonly longitude: number;
  /** Altitude in kilometres. */
  readonly altitude: number;
  /** Year in YYYY format. */
  readonly year: number;
  /** Month in MM format. */
  readonly month: number;
  /** Day in DD format. */
  readonly day: number;
  /** UTC hour of the day, 24 hour format. */
  readonly hour: number;
  /** Minute of the given hour. */
  readonly minute: number;
}
