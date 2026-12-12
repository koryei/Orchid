/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API
 * (`2015-06-15`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Path parameters, header values, query names and JSON payloads are all
 * validated and sanitized before they reach the network.
 *
 * The request engine, the input guards and the operation table live in the
 * shared `@factory/core` kit so this package only declares its surface.
 */
import {
  ArmClient,
  endpointSpecs,
} from "@factory/core/kits/apisguru-apis-azure.com-compute-2015-06-15-swagger/arm-client";
import { installMethods } from "@factory/core/kits/apisguru-apis-azure.com-compute-2015-06-15-swagger/install";
import type { ClientOptions, EndpointSpec } from "@factory/core/kits/apisguru-apis-azure.com-compute-2015-06-15-swagger/types";
import { ROWS } from "./endpoints";
import type { OrchidMethods } from "./endpoints/methods";

export {
  ApiError,
  DEFAULT_BASE_URL,
} from "@factory/core/kits/apisguru-apis-azure.com-compute-2015-06-15-swagger/arm-client";
export {
  MAX_BODY_DEPTH,
  MAX_BODY_NODES,
  MAX_QUERY_LENGTH,
  MAX_SEGMENT_LENGTH,
  decodeRepeatedly,
  hasUnsafeKey,
  jsonDepth,
  jsonNodes,
  pathParam,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonValue,
} from "@factory/core/kits/apisguru-apis-azure.com-compute-2015-06-15-swagger/guards";
export type {
  CallOptions,
  CallParams,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  HttpMethod,
  JsonObject,
  JsonValue,
  ListResult,
  QueryValue,
  RequestOptions,
  Resource,
} from "@factory/core/kits/apisguru-apis-azure.com-compute-2015-06-15-swagger/types";

/** API version of the Compute Management plane implemented here. */
export const DEFAULT_API_VERSION = "2015-06-15";

/** ARM resource envelope. */
export type ResourceEnvelope = {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: Record<string, unknown>;
};

/** Long-running operation status payload. */
export type OperationStatusResponse = {
  name?: string;
  status?: string;
  startTime?: string;
  endTime?: string;
  error?: Record<string, unknown>;
};

/** Virtual machine image metadata resource. */
export type VirtualMachineImageResource = ResourceEnvelope & { name?: string; location?: string };

/** Virtual machine extension image metadata. */
export type VirtualMachineExtensionImage = VirtualMachineImageResource;

/** Full virtual machine image document. */
export type VirtualMachineImage = VirtualMachineImageResource;

/** A VM size offering for a region. */
export type VirtualMachineSize = {
  name?: string;
  numberOfCores?: number;
  osDiskSizeInMB?: number;
  resourceDiskSizeInMB?: number;
  memoryInMB?: number;
  maxDataDiskCount?: number;
};

/** Compute resource usage record. */
export type Usage = {
  unit?: string;
  currentValue?: number;
  limit?: number;
  name?: { value?: string; localizedValue?: string };
};

/** Availability set resource. */
export type AvailabilitySet = ResourceEnvelope;

/** Virtual machine resource. */
export type VirtualMachine = ResourceEnvelope;

/** Virtual machine scale set resource. */
export type VirtualMachineScaleSet = ResourceEnvelope;

/** Virtual machine inside a scale set. */
export type VirtualMachineScaleSetVM = ResourceEnvelope;

/** Virtual machine extension resource. */
export type VirtualMachineExtension = ResourceEnvelope;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = endpointSpecs(ROWS);

/** Typed operation methods merged onto the {@link OrchidClient} class type. */
export interface OrchidClient extends OrchidMethods {}

/**
 * Typed client for the Azure Compute Management API (2015-06-15).
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const vms = await client.listVirtualMachines("my-rg");
 */
export class OrchidClient extends ArmClient {
  constructor(options: ClientOptions = {}) {
    super(ROWS, DEFAULT_API_VERSION, options);
  }
}

installMethods(OrchidClient, ROWS);

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
