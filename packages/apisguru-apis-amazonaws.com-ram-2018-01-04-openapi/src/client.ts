/**
 * Zero-dependency TypeScript SDK for the AWS Resource Access Manager (RAM)
 * API, version 2018-01-04.
 *
 * Pure Web Standards only: fetch, URL, URLSearchParams, Headers and
 * AbortController. The service speaks the AWS JSON 1.1 protocol, so every
 * operation is a request to a dedicated path with a JSON body. One generic
 * request function drives every endpoint, and each operation is one row of
 * the table in `@factory/core` (see `RAM_ENDPOINTS`).
 */
import type { JsonObject } from "@factory/core/kits/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/models";
import {
  bodyParams,
  methodName,
  operationPath,
  RAM_ENDPOINTS,
  RAM_OPERATIONS,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/endpoints";
import {
  requestOperation,
  type RamTransportConfig,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/transport";
import { resolveSameOrigin, stripFragment } from "./url";

export { RamApiError } from "@factory/core/kits/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/transport";
export type { RequestOptions };
export type { JsonObject };

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ram.${DEFAULT_REGION}.amazonaws.com`;

/** Configuration for {@link RamClient}. */
export interface RamClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** One operation of the public surface. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = RAM_ENDPOINTS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

/** Response shapes of the operations used with a typed result. */
interface RamResponses {
  CreateResourceShare: JsonObject & {
    resourceShare?: { resourceShareArn?: string; name?: string };
  };
  DeletePermission: JsonObject & { returnValue?: boolean; permissionStatus?: string };
  DeletePermissionVersion: JsonObject & { returnValue?: boolean; permissionStatus?: string };
  DeleteResourceShare: JsonObject & { returnValue?: boolean };
  EnableSharingWithAwsOrganization: JsonObject & { returnValue?: boolean };
  GetPermission: JsonObject & { permission?: { arn?: string; name?: string } };
  GetResourcePolicies: JsonObject & { policies?: string[]; nextToken?: string };
  GetResourceShares: JsonObject & {
    resourceShares?: Array<{ name?: string; status?: string }>;
    nextToken?: string;
  };
  ListPermissions: JsonObject & { permissions?: Array<{ arn?: string }>; nextToken?: string };
  ListPrincipals: JsonObject & {
    principals?: Array<{ id?: string; external?: boolean }>;
    nextToken?: string;
  };
  ListResourceTypes: JsonObject & {
    resourceTypes?: Array<{ resourceType?: string }>;
    nextToken?: string;
  };
  ListResources: JsonObject & { resources?: Array<{ arn?: string }>; nextToken?: string };
  PromoteResourceShareCreatedFromPolicy: JsonObject & { returnValue?: boolean };
  TagResource: JsonObject;
}

type RamOperations = {
  [K in keyof RamResponses as Uncapitalize<K>]: (
    input?: JsonObject,
    options?: RequestOptions
  ) => Promise<RamResponses[K]>;
};

/**
 * Client for the AWS Resource Access Manager API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin wrapper around {@link RamClient.call}.
 */
export class RamClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RamClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://ram.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, stripFragment(path));
  }

  /** Sends one operation request described by the endpoint table. */
  call(
    operationId: (typeof RAM_ENDPOINTS)[number][2],
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    const spec = RAM_OPERATIONS.get(operationId);
    if (spec === undefined) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    const transport: RamTransportConfig = {
      baseUrl: this.baseUrl,
      headers: this.defaultHeaders,
      fetch: this.fetchImpl,
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      signal: this.signal,
    };
    const path = operationPath(spec.path, spec.fields, input);
    const body = spec.method === "DELETE" ? undefined : bodyParams(spec.fields, input);
    return requestOperation<JsonObject>(transport, operationId, spec.method, path, body, options);
  }
}

/** Typed endpoint methods, one per operation of the table. */
export interface RamClient extends RamOperations {}

for (const [, , operationId] of RAM_ENDPOINTS) {
  Object.defineProperty(RamClient.prototype, methodName(operationId), {
    value: function (this: RamClient, input: JsonObject = {}, options?: RequestOptions) {
      return this.call(operationId, input, options);
    },
    configurable: true,
    writable: true,
  });
}

/** Creates a client with the given configuration. */
export function createClient(config: RamClientConfig = {}): RamClient {
  return new RamClient(config);
}

let sharedClient: RamClient | null = null;

/** Lazily created default client used when an MCP handler gets no explicit one. */
export function getSharedClient(): RamClient {
  if (sharedClient === null) {
    sharedClient = new RamClient();
  }
  return sharedClient;
}
