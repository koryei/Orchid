/**
 * Endpoint table rows for the NetBox API &mdash; part 4 (circuits).
 */
import type { EndpointRow } from "./types";

export const CIRCUIT_ROWS: readonly EndpointRow[] = [
  ["GET", "/circuits/circuit-terminations/", "circuits_circuit-terminations_list"],
  ["POST", "/circuits/circuit-terminations/", "circuits_circuit-terminations_create"],
  ["DELETE", "/circuits/circuit-terminations/{id}/", "circuits_circuit-terminations_delete"],
  ["GET", "/circuits/circuit-terminations/{id}/", "circuits_circuit-terminations_read"],
  ["PATCH", "/circuits/circuit-terminations/{id}/", "circuits_circuit-terminations_partial_update"],
  ["PUT", "/circuits/circuit-terminations/{id}/", "circuits_circuit-terminations_update"],
  ["GET", "/circuits/circuit-types/", "circuits_circuit-types_list"],
  ["POST", "/circuits/circuit-types/", "circuits_circuit-types_create"],
  ["DELETE", "/circuits/circuit-types/{id}/", "circuits_circuit-types_delete"],
  ["GET", "/circuits/circuit-types/{id}/", "circuits_circuit-types_read"],
  ["PATCH", "/circuits/circuit-types/{id}/", "circuits_circuit-types_partial_update"],
  ["PUT", "/circuits/circuit-types/{id}/", "circuits_circuit-types_update"],
  ["GET", "/circuits/circuits/", "circuits_circuits_list"],
  ["POST", "/circuits/circuits/", "circuits_circuits_create"],
  ["DELETE", "/circuits/circuits/{id}/", "circuits_circuits_delete"],
  ["GET", "/circuits/circuits/{id}/", "circuits_circuits_read"],
  ["PATCH", "/circuits/circuits/{id}/", "circuits_circuits_partial_update"],
  ["PUT", "/circuits/circuits/{id}/", "circuits_circuits_update"],
  ["GET", "/circuits/providers/", "circuits_providers_list"],
  ["POST", "/circuits/providers/", "circuits_providers_create"],
  ["DELETE", "/circuits/providers/{id}/", "circuits_providers_delete"],
  ["GET", "/circuits/providers/{id}/", "circuits_providers_read"],
  ["PATCH", "/circuits/providers/{id}/", "circuits_providers_partial_update"],
  ["PUT", "/circuits/providers/{id}/", "circuits_providers_update"],
  ["GET", "/circuits/providers/{id}/graphs/", "circuits_providers_graphs"],
];
