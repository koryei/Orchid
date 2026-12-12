/**
 * Electricity vocabulary of the IoE² API: the flow names understood by the
 * electricity endpoints and the timespan granularity they accept.
 */

/** Names of the electricity flows understood by the API. */
export const ELECTRICITY_FLOWS = [
  "battery_charge",
  "battery_discharge",
  "battery_grid",
  "elec_total_gen",
  "elec_total_usage",
  "elec_feed_in",
  "elec_drawn",
  "elec_local",
  "elec_from_household",
  "elec_to_pv",
  "elec_usage",
] as const;

/** A known electricity flow name. */
export type ElectricityFlowName = (typeof ELECTRICITY_FLOWS)[number];

/** Time span granularity accepted by the electricity endpoints. */
export type Span = "H" | "D" | "Wmo" | "Wsu" | "M" | "Y";
