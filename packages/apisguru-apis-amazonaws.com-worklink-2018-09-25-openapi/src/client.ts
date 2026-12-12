/**
 * Zero-dependency TypeScript SDK for Amazon WorkLink (2018-09-25).
 *
 * Uses only Web Standards: fetch, URL, Headers, URLSearchParams and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: operations are
 * REST-style paths on the service endpoint with JSON request bodies.
 *
 * The endpoint table, the transport (origin locking, payload hardening,
 * timeouts, abort signals, retry with backoff) and the input guards are shared
 * through @factory/core, so this package keeps only its typed surface.
 */
import {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  WorklinkApiError,
  WorklinkTransport,
  type CallOptions,
  type ClientConfig,
  type JsonObject,
  type OperationCaller,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi/transport";
import type {
  OperationMethod,
  OperationResult,
  WorklinkMethods,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi/methods";
import {
  DEPRECATED_OPERATION_IDS,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  type EndpointSpec,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi/routes";

export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  DEPRECATED_OPERATION_IDS,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  WorklinkApiError,
};
export type {
  CallOptions,
  EndpointSpec,
  JsonObject,
  OperationCaller,
  OperationMethod,
  RequestOptions,
  WorklinkMethods,
};

/** Configuration for {@link WorklinkClient}. */
export type WorklinkClientConfig = ClientConfig;

/** Response of any operation: a free-form JSON object with the documented fields. */
export type OperationResponse = OperationResult;

/** Result of an operation whose response carries no meaningful body. */
export type EmptyResult = OperationResult;

/** Request body of CreateFleet. */
export type CreateFleetRequest = JsonObject & { FleetName?: string; DisplayName?: string };
/** Request body of TagResource. */
export type TagResourceRequest = JsonObject & { Tags?: Record<string, string> };
/** Request body of DeleteFleet. */
export type DeleteFleetRequest = JsonObject & { FleetArn?: string };

/** Identifier of one operation. */
export type OperationId = string;

/** Client type: the shared transport plus one method per operation. */
export type WorklinkClient = WorklinkTransport & WorklinkMethods;

class Worklink extends WorklinkTransport {
  constructor(config: WorklinkClientConfig = {}) {
    super(config);
    this.installOperationMethods(this as unknown as Record<string, unknown>);
  }
}

/** Client for Amazon WorkLink, constructed like a class. */
export const WorklinkClient = Worklink as unknown as new (
  config?: WorklinkClientConfig
) => WorklinkClient;

/** Creates a client with the given configuration. */
export function createClient(config: WorklinkClientConfig = {}): WorklinkClient {
  return new WorklinkClient(config);
}
