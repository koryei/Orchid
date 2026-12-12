/**
 * Zero-dependency TypeScript SDK for the Opto 22 PAC Control REST API
 * (`apisguru-apis-opto22.com-pac-r1.0a-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController` and
 * `btoa`. The endpoint table, the request engine, the MCP surface and the
 * hardening guards all live in `@factory/core`.
 */
import { PacClient } from "@factory/core/kits/apisguru-apis-opto22.com-pac-r1.0a-swagger/transport";
import { SDK_ENDPOINTS as CORE_ENDPOINTS } from "@factory/core/kits/apisguru-apis-opto22.com-pac-r1.0a-swagger/endpoints";
import type {
  ClientOptions,
  EndpointSpec as Spec,
} from "@factory/core/kits/apisguru-apis-opto22.com-pac-r1.0a-swagger/types";

export { ApiError } from "@factory/core/kits/apisguru-apis-opto22.com-pac-r1.0a-swagger/transport";
export type { ClientOptions } from "@factory/core/kits/apisguru-apis-opto22.com-pac-r1.0a-swagger/types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly Spec[] = CORE_ENDPOINTS;

/** Operation ids of the endpoint table, as a literal union. */
export type OrchidOperation =
  | "readDeviceDetails"
  | "readStrategyDetails"
  | "readAnalogInputs"
  | "readAnalogInputEu"
  | "readAnalogOutputs"
  | "readAnalogOutputEu"
  | "writeAnalogOutputEu"
  | "readDigitalInputs"
  | "readDigitalInputState"
  | "readDigitalOutputs"
  | "readDigitalOutputState"
  | "writeDigitalOutputState"
  | "readFloatTables"
  | "readFloatTable"
  | "writeFloatTable"
  | "readFloatTableElement"
  | "writeFloatTableElement"
  | "readInt32Tables"
  | "readInt32Table"
  | "writeInt32Table"
  | "readInt32TableElement"
  | "writeInt32TableElement"
  | "readInt64Tables"
  | "readInt64Table"
  | "writeInt64Table"
  | "readInt64TableAsString"
  | "writeInt64TableAsString"
  | "readInt64TableElement"
  | "writeInt64TableElement"
  | "readInt64TableElementAsString"
  | "writeInt64TableElementAsString"
  | "readStringTables"
  | "readStringTable"
  | "writeStringTable"
  | "readStringTableElement"
  | "writeStringTableElement"
  | "readDownTimerVars"
  | "readDownTimerValue"
  | "readFloatVars"
  | "readFloatVar"
  | "writeFloatVar"
  | "readInt32Vars"
  | "readInt32Var"
  | "writeInt32Var"
  | "readInt64Vars"
  | "readInt64VarsAsStrings"
  | "readInt64Var"
  | "writeInt64Var"
  | "readInt64VarAsString"
  | "writeInt64VarAsString"
  | "readStringVars"
  | "readStringVar"
  | "writeStringVar"
  | "readUpTimerVars"
  | "readUpTimerValue";

/**
 * Typed client for the Opto 22 PAC Control REST API. Every operation method is
 * installed from the endpoint table, so the table stays the source of truth.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://1.2.3.4/api/v1", keyId, keyValue });
 * const device = await client.readDeviceDetails();
 */
export class OrchidClient extends PacClient {}

/** Operation methods installed on {@link OrchidClient} from the table. */
export interface OrchidClient
  extends Record<OrchidOperation, (...args: unknown[]) => Promise<unknown>> {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export type {
  ControllerResponse,
  DigitalPointStateObject,
  DigitalPointStateVar,
  EndpointSpec,
  ErrorResponse,
  FetchLike,
  FloatValueObject,
  FloatVar,
  Int32ValueObject,
  Int32Var,
  Int64StringValueObject,
  Int64ValueObject,
  Int64Var,
  Int64VarAsString,
  QueryValue,
  RequestOptions,
  StrategyResponse,
  StringValueObject,
  StringVar,
  TableDef,
  TableRange,
} from "@factory/core/kits/apisguru-apis-opto22.com-pac-r1.0a-swagger/types";
