/**
 * Zero-dependency TypeScript SDK for the Azure Peering Management API
 * (`apisguru-apis-azure.com-peering-2019-08-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * The 26 OpenAPI operations are described once in a compact route table and
 * every typed method is generated from it, so the shipped code contains a
 * single request path instead of one hand-written body per operation.
 */

import {
  assertHeaderName,
  encodePayload,
  headerValue,
  redactSecret,
  scrubSecrets,
} from "./security";
import type {
  CallInit,
  CheckServiceProviderAvailabilityInput,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  LegacyPeeringsQuery,
  OperationListResult,
  Peering,
  PeeringListResult,
  PeeringLocationsQuery,
  PeeringLocationListResult,
  PeeringService,
  PeeringServiceListResult,
  PeeringServiceLocationListResult,
  PeeringServicePrefix,
  PeeringServicePrefixListResult,
  PeeringServiceProviderListResult,
  PeerAsn,
  PeerAsnListResult,
  QueryRecord,
  RawResponse,
  RequestOptions,
  ResourceTags,
} from "./types";

export * from "./types";

interface Op extends EndpointSpec {
  readonly name: string;
  readonly query: boolean;
  readonly body: boolean;
  readonly void: boolean;
}

/** Matches a `{param}` placeholder inside a path template. */
const PARAM_PATTERN = /\{([^{}]+)\}/g;
const UNSAFE_SEGMENT = /[/\\?#\s%]|[\u0000-\u001f\u007f]/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01-preview";

const P = "/subscriptions/{subscriptionId}/providers/Microsoft.Peering";
const G =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering";
const S = `${G}/peeringServices/{peeringServiceName}`;
const F = `${S}/prefixes/{prefixName}`;
const E = `${G}/peerings/{peeringName}`;
const A = `${P}/peerAsns/{peerAsnName}`;

/** `name METHOD path operationId [q]`; `q` marks an operation taking a query object. */
const ROUTES: readonly string[] = [
  `listOperations GET /providers/Microsoft.Peering/operations Operations_List`,
  `checkServiceProviderAvailability POST ${P}/CheckServiceProviderAvailability CheckServiceProviderAvailability`,
  `listLegacyPeerings GET ${P}/legacyPeerings LegacyPeerings_List q`,
  `listPeerAsns GET ${P}/peerAsns PeerAsns_ListBySubscription`,
  `deletePeerAsn DELETE ${A} PeerAsns_Delete`,
  `getPeerAsn GET ${A} PeerAsns_Get`,
  `createOrUpdatePeerAsn PUT ${A} PeerAsns_CreateOrUpdate`,
  `listPeeringLocations GET ${P}/peeringLocations PeeringLocations_List q`,
  `listPeeringServiceLocations GET ${P}/peeringServiceLocations PeeringServiceLocations_List`,
  `listPeeringServiceProviders GET ${P}/peeringServiceProviders PeeringServiceProviders_List`,
  `listPeeringServices GET ${P}/peeringServices PeeringServices_ListBySubscription`,
  `listPeerings GET ${P}/peerings Peerings_ListBySubscription`,
  `listPeeringServicesByResourceGroup GET ${G}/peeringServices PeeringServices_ListByResourceGroup`,
  `deletePeeringService DELETE ${S} PeeringServices_Delete`,
  `getPeeringService GET ${S} PeeringServices_Get`,
  `updatePeeringService PATCH ${S} PeeringServices_Update`,
  `createOrUpdatePeeringService PUT ${S} PeeringServices_CreateOrUpdate`,
  `listPrefixes GET ${S}/prefixes Prefixes_ListByPeeringService`,
  `deletePrefix DELETE ${F} PeeringServicePrefixes_Delete`,
  `getPrefix GET ${F} PeeringServicePrefixes_Get`,
  `createOrUpdatePrefix PUT ${F} PeeringServicePrefixes_CreateOrUpdate`,
  `listPeeringsByResourceGroup GET ${G}/peerings Peerings_ListByResourceGroup`,
  `deletePeering DELETE ${E} Peerings_Delete`,
  `getPeering GET ${E} Peerings_Get`,
  `updatePeering PATCH ${E} Peerings_Update`,
  `createOrUpdatePeering PUT ${E} Peerings_CreateOrUpdate`,
];

const OPS: readonly Op[] = ROUTES.map((row) => {
  const [name = "", method = "", path = "", operationId = "", flag = ""] = row.split(" ");
  return {
    name,
    method,
    path,
    operationId,
    query: flag === "q",
    body: !/^[GD]/.test(method),
    void: method === "DELETE",
  };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

/** Validate and percent-encode one path parameter. */
function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || UNSAFE_SEGMENT.test(value)) {
    throw new Error(`Invalid ${label}`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded.includes("%")) {
    throw new Error(`Invalid ${label}`);
  }
  return encoded;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse a JSON body; an empty body yields `undefined` (covers 204 responses). */
function parseBody(text: string, ok: boolean): unknown {
  if (text.trim().length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Milliseconds requested by a `Retry-After` header (delta seconds or HTTP date). */
function retryAfterMs(header: string | null): number | undefined {
  if (header === null || header.trim().length === 0) {
    return undefined;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : undefined;
  }
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(date - Date.now(), 0);
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Typed surface of the client.
 *
 * These are declarations only: the implementations are generated from the
 * route table and installed on the prototype, so every operation shares one
 * request path instead of 26 hand-written bodies.
 */
export interface OrchidClient {
  /** `GET /providers/Microsoft.Peering/operations` */
  listOperations(options?: RequestOptions): Promise<OperationListResult>;
  /** `POST .../CheckServiceProviderAvailability` */
  checkServiceProviderAvailability(
    subscriptionId: string,
    input: CheckServiceProviderAvailabilityInput,
    options?: RequestOptions
  ): Promise<string>;
  /** `GET .../legacyPeerings` */
  listLegacyPeerings(
    subscriptionId: string,
    query: LegacyPeeringsQuery,
    options?: RequestOptions
  ): Promise<PeeringListResult>;
  /** `GET .../peerAsns` */
  listPeerAsns(subscriptionId: string, options?: RequestOptions): Promise<PeerAsnListResult>;
  /** `GET .../peerAsns/{peerAsnName}` */
  getPeerAsn(subscriptionId: string, peerAsnName: string, options?: RequestOptions): Promise<PeerAsn>;
  /** `PUT .../peerAsns/{peerAsnName}` */
  createOrUpdatePeerAsn(
    subscriptionId: string,
    peerAsnName: string,
    body: PeerAsn,
    options?: RequestOptions
  ): Promise<PeerAsn>;
  /** `DELETE .../peerAsns/{peerAsnName}` */
  deletePeerAsn(subscriptionId: string, peerAsnName: string, options?: RequestOptions): Promise<void>;
  /** `GET .../peeringLocations` */
  listPeeringLocations(
    subscriptionId: string,
    query: PeeringLocationsQuery,
    options?: RequestOptions
  ): Promise<PeeringLocationListResult>;
  /** `GET .../peeringServiceLocations` */
  listPeeringServiceLocations(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<PeeringServiceLocationListResult>;
  /** `GET .../peeringServiceProviders` */
  listPeeringServiceProviders(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<PeeringServiceProviderListResult>;
  /** `GET .../peeringServices` */
  listPeeringServices(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<PeeringServiceListResult>;
  /** `GET .../peerings` */
  listPeerings(subscriptionId: string, options?: RequestOptions): Promise<PeeringListResult>;
  /** `GET .../resourceGroups/.../peeringServices` */
  listPeeringServicesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<PeeringServiceListResult>;
  /** `GET .../peeringServices/{peeringServiceName}` */
  getPeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    options?: RequestOptions
  ): Promise<PeeringService>;
  /** `PUT .../peeringServices/{peeringServiceName}` */
  createOrUpdatePeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    body: PeeringService,
    options?: RequestOptions
  ): Promise<PeeringService>;
  /** `PATCH .../peeringServices/{peeringServiceName}` */
  updatePeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    body: ResourceTags,
    options?: RequestOptions
  ): Promise<PeeringService>;
  /** `DELETE .../peeringServices/{peeringServiceName}` */
  deletePeeringService(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../peeringServices/{peeringServiceName}/prefixes` */
  listPrefixes(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    options?: RequestOptions
  ): Promise<PeeringServicePrefixListResult>;
  /** `GET .../prefixes/{prefixName}` */
  getPrefix(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    options?: RequestOptions
  ): Promise<PeeringServicePrefix>;
  /** `PUT .../prefixes/{prefixName}` */
  createOrUpdatePrefix(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    body: PeeringServicePrefix,
    options?: RequestOptions
  ): Promise<PeeringServicePrefix>;
  /** `DELETE .../prefixes/{prefixName}` */
  deletePrefix(
    subscriptionId: string,
    resourceGroupName: string,
    peeringServiceName: string,
    prefixName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../resourceGroups/.../peerings` */
  listPeeringsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<PeeringListResult>;
  /** `GET .../peerings/{peeringName}` */
  getPeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    options?: RequestOptions
  ): Promise<Peering>;
  /** `PUT .../peerings/{peeringName}` */
  createOrUpdatePeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    body: Peering,
    options?: RequestOptions
  ): Promise<Peering>;
  /** `PATCH .../peerings/{peeringName}` */
  updatePeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    body: ResourceTags,
    options?: RequestOptions
  ): Promise<Peering>;
  /** `DELETE .../peerings/{peeringName}` */
  deletePeering(
    subscriptionId: string,
    resourceGroupName: string,
    peeringName: string,
    options?: RequestOptions
  ): Promise<void>;
}

/**
 * Typed client for the Azure Peering Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const asns = await client.listPeerAsns(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryRecord): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        if (/[\r\n\u0000]/.test(key)) {
          throw new Error("Invalid query parameter name");
        }
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one request and unwrap its parsed body. */
  async request(method: string, path: string, init: CallInit = {}): Promise<unknown> {
    const raw = await this.call(method, path, init);
    return typeof raw.body === "string" ? raw.body : (raw.body ?? {});
  }

  /** Strip the configured credential from any text that may reach a log or error. */
  private redact(text: string): string {
    return scrubSecrets(redactSecret(text, this.accessToken));
  }

  /**
   * Execute one request with retries.
   *
   * Retries cover 429/502/503/504 and network failures; a server supplied
   * `Retry-After` wins over the exponential backoff, and an abort requested by
   * the caller is never retried.
   */
  private async call(method: string, path: string, init: CallInit = {}): Promise<RawResponse> {
    const options = init.options ?? {};
    const url = this.buildUrl(path, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...init.query,
    });
    const payload = encodePayload(init.body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), headerValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const retryAfter = retryAfterMs(response.headers.get("Retry-After"));
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag"), body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.delay(retryAfter, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted === true) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          if (
            controller.signal.aborted &&
            !(error instanceof Error && /timed out/.test(error.message))
          ) {
            throw new Error(`Request timed out after ${this.timeoutMs}ms: ${method} ${path}`);
          }
          throw error;
        }
        await sleep(this.delay(undefined, attempt));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Backoff for one attempt: server hint first, then capped exponential growth. */
  private delay(retryAfter: number | undefined, attempt: number): number {
    if (retryAfter !== undefined) {
      return Math.min(retryAfter, this.maxDelayMs);
    }
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }
}

/** Shape of one generated operation method. */
type OpMethod = (this: OrchidClient, ...args: readonly unknown[]) => Promise<unknown>;

/** Positional layout: `[...pathParams, payload?, options?]`. */
function layout(op: Op, args: readonly unknown[]): { path: string; init: CallInit } {
  let index = 0;
  const path = op.path.replace(PARAM_PATTERN, (_match: string, name: string) => {
    const value = segment(String(args[index]), name);
    index += 1;
    return value;
  });
  const payload = args[index] as QueryRecord | undefined;
  const options = args[index + (op.query || op.body ? 1 : 0)] as RequestOptions | undefined;
  return { path, init: op.body ? { body: payload, options } : { query: payload, options } };
}

const PROTO = OrchidClient.prototype as unknown as Record<string, OpMethod>;

for (const op of OPS) {
  PROTO[op.name] = async function (this: OrchidClient, ...args: readonly unknown[]) {
    const { path, init } = layout(op, args);
    const body = await this.request(op.method, path, init);
    return op.void ? undefined : body;
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
