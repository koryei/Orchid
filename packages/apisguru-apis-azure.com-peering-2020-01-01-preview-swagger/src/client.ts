import { CONTROL_CHARS, encodeSegment, fail, sanitizeHeaderName, sanitizeHeaderValue, sanitizeQuery } from "./_header";
import { redactSecrets, reviveSafely, sanitizeJsonValue, sleep } from "./_payload";
import { BY_ID } from "./endpoints";
import type { FetchLike, PeerAsn, PeerAsnListResult, Peering, PeeringListResult, QueryValue, ServiceProviderAvailability } from "./types";
import type {
  CallArgs,
  CheckServiceProviderAvailabilityInput,
  ClientOptions,
  ListLegacyPeeringsParams,
  OperationListResult,
  PeeringRegisteredAsn,
  PeeringRegisteredPrefix,
  PeeringServicePrefix,
  PeeringServicePrefixListResult,
  PrefixReadParams,
  RequestOptions,
} from "./types-2";

export * from "./types";
export * from "./types-2";
export { SDK_ENDPOINTS } from "./endpoints";
export { redactSecrets, sanitizeJsonValue };

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2020-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEFAULT_MAX_DEPTH = 24;
const DEFAULT_MAX_REQUEST_BYTES = 4 * 1024 * 1024;
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

function parseBody(text: string, ok: boolean, maxResponseBytes: number, maxDepth: number): unknown {
  if (text.length > maxResponseBytes) {
    throw new ApiError("Response payload too large", 0, undefined);
  }
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text, reviveSafely);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, undefined);
    }
    return text.slice(0, 1024);
  }
  try {
    return sanitizeJsonValue(parsed, maxDepth);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unsafe JSON response";
    throw new ApiError(reason, ok ? 200 : 400, undefined);
  }
}

/**
 * Typed client for the Azure Peering Management API: one generic request
 * pipeline, a table of the 35 OpenAPI operations, and thin named wrappers.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const peerings = await client.call("Peerings_ListBySubscription");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly maxResponseBytes: number;
  private readonly maxRequestBytes: number;
  private readonly maxDepth: number;
  private cachedToken: string | null = null;
  private tokenInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.getAccessToken;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.maxRequestBytes = options.maxRequestBytes ?? DEFAULT_MAX_REQUEST_BYTES;
    this.maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\") || CONTROL_CHARS.test(relative)) {
      fail("Unsafe request path");
    }
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      fail(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      fail("Credentials must not be embedded in the base URL");
    }
    const url = new URL(`${baseUrl.origin}${relative}`);
    if (url.origin !== baseUrl.origin) {
      fail("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of sanitizeQuery(query ?? {})) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** Drop any cached access token so the next request performs a refresh. */
  invalidateAccessToken(): void {
    this.cachedToken = null;
    this.tokenInFlight = null;
  }

  /** Fill `{param}` placeholders of a table path, rejecting unsafe values. */
  private resolvePath(template: string, params: Record<string, string | number | boolean | undefined> = {}): string {
    return template.replace(/\{(\w+)\}/g, (_match: string, name: string): string => {
      const value = params[name] ?? (name === "subscriptionId" ? this.subscriptionId : undefined);
      if (value === undefined) {
        fail(`Missing required path parameter: ${name}`);
      }
      return encodeSegment(value);
    });
  }

  /** Dispatch one operation of the `SDK_ENDPOINTS` table by operation id. */
  async call<T = unknown>(operationId: string, args: CallArgs = {}): Promise<T> {
    const row = BY_ID.get(operationId);
    if (!row) {
      fail(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(row[0], this.resolvePath(row[1], args.path), args.query ?? {}, args.body, args.signal);
  }

  /** `GET /providers/Microsoft.Peering/operations` */
  listOperations(o?: RequestOptions): Promise<OperationListResult> {
    return this.call("Operations_List", { signal: o?.signal });
  }

  /** `POST .../CheckServiceProviderAvailability` */
  checkServiceProviderAvailability(body: CheckServiceProviderAvailabilityInput, sub?: string, o?: RequestOptions): Promise<ServiceProviderAvailability> {
    return this.call("CheckServiceProviderAvailability", { path: { subscriptionId: sub }, body, signal: o?.signal });
  }

  /** `GET .../legacyPeerings` */
  listLegacyPeerings(params: ListLegacyPeeringsParams, o?: RequestOptions): Promise<PeeringListResult> {
    const q = { peeringLocation: params.peeringLocation, kind: params.kind, asn: params.asn };
    return this.call("LegacyPeerings_List", { path: { subscriptionId: params.subscriptionId }, query: q, signal: o?.signal });
  }

  /** `GET .../peerAsns` */
  listPeerAsns(sub?: string, o?: RequestOptions): Promise<PeerAsnListResult> {
    return this.call("PeerAsns_ListBySubscription", { path: { subscriptionId: sub }, signal: o?.signal });
  }

  /** `PUT .../peerAsns/{peerAsnName}` */
  createOrUpdatePeerAsn(peerAsnName: string, body: PeerAsn, sub?: string, o?: RequestOptions): Promise<PeerAsn> {
    return this.call("PeerAsns_CreateOrUpdate", { path: { peerAsnName, subscriptionId: sub }, body, signal: o?.signal });
  }

  /** `GET .../peeringServices/{peeringServiceName}/prefixes` */
  listPrefixesByPeeringService(rg: string, svc: string, params: PrefixReadParams = {}, o?: RequestOptions): Promise<PeeringServicePrefixListResult> {
    const path = { resourceGroupName: rg, peeringServiceName: svc, subscriptionId: params.subscriptionId };
    return this.call("Prefixes_ListByPeeringService", { path, query: { $expand: params.expand }, signal: o?.signal });
  }

  /** `GET .../prefixes/{prefixName}` */
  getPrefix(rg: string, svc: string, prefixName: string, params: PrefixReadParams = {}, o?: RequestOptions): Promise<PeeringServicePrefix> {
    const path = { resourceGroupName: rg, peeringServiceName: svc, prefixName, subscriptionId: params.subscriptionId };
    return this.call("Prefixes_Get", { path, query: { $expand: params.expand }, signal: o?.signal });
  }

  /** `GET .../peerings/{peeringName}` */
  getPeering(rg: string, peeringName: string, sub?: string, o?: RequestOptions): Promise<Peering> {
    return this.call("Peerings_Get", { path: { resourceGroupName: rg, peeringName, subscriptionId: sub }, signal: o?.signal });
  }

  /** `GET .../peerings` scoped to one resource group. */
  listPeeringsByResourceGroup(rg: string, sub?: string, o?: RequestOptions): Promise<PeeringListResult> {
    return this.call("Peerings_ListByResourceGroup", { path: { resourceGroupName: rg, subscriptionId: sub }, signal: o?.signal });
  }

  /** `PUT .../peerings/{peeringName}` */
  createOrUpdatePeering(rg: string, peeringName: string, body: Peering, sub?: string, o?: RequestOptions): Promise<Peering> {
    return this.call("Peerings_CreateOrUpdate", { path: { resourceGroupName: rg, peeringName, subscriptionId: sub }, body, signal: o?.signal });
  }

  /** `PATCH .../peerings/{peeringName}` */
  updatePeering(rg: string, peeringName: string, body: { tags?: Record<string, string> }, sub?: string, o?: RequestOptions): Promise<Peering> {
    return this.call("Peerings_Update", { path: { resourceGroupName: rg, peeringName, subscriptionId: sub }, body, signal: o?.signal });
  }

  /** `DELETE .../peerings/{peeringName}` */
  deletePeering(rg: string, peeringName: string, sub?: string, o?: RequestOptions): Promise<void> {
    return this.call<void>("Peerings_Delete", { path: { resourceGroupName: rg, peeringName, subscriptionId: sub }, signal: o?.signal });
  }

  /** `GET .../peerings/{peeringName}/registeredAsns/{registeredAsnName}` */
  getRegisteredAsn(rg: string, peeringName: string, registeredAsnName: string, sub?: string, o?: RequestOptions): Promise<PeeringRegisteredAsn> {
    return this.call("RegisteredAsns_Get", { path: { resourceGroupName: rg, peeringName, registeredAsnName, subscriptionId: sub }, signal: o?.signal });
  }

  /** `GET .../registeredPrefixes/{registeredPrefixName}` */
  getRegisteredPrefix(rg: string, peeringName: string, registeredPrefixName: string, sub?: string, o?: RequestOptions): Promise<PeeringRegisteredPrefix> {
    return this.call("RegisteredPrefixes_Get", { path: { resourceGroupName: rg, peeringName, registeredPrefixName, subscriptionId: sub }, signal: o?.signal });
  }

  private async accessToken(): Promise<string> {
    const provider = this.tokenProvider;
    if (!provider) {
      return "";
    }
    if (this.cachedToken !== null) {
      return this.cachedToken;
    }
    if (this.tokenInFlight === null) {
      const pending = (async (): Promise<string> => {
        const token = await provider();
        this.cachedToken = token;
        return token;
      })();
      this.tokenInFlight = pending;
      pending.catch(() => {
        this.tokenInFlight = null;
      });
    }
    try {
      return await this.tokenInFlight;
    } catch {
      fail("Failed to acquire access token");
    }
  }

  private async request<T>(method: string, path: string, query: Record<string, QueryValue>, body: unknown, signal: AbortSignal | undefined): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const headerEntries: [string, string][] = Object.entries(this.headers).map(([key, value]) => [
      sanitizeHeaderName(key),
      sanitizeHeaderValue(key, value),
    ]);
    let payload: string | undefined;
    if (body !== undefined) {
      payload = JSON.stringify(sanitizeJsonValue(body, this.maxDepth));
      if (payload.length > this.maxRequestBytes) {
        fail("Request payload too large");
      }
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted) {
        fail("The operation was aborted");
      }
      const deadline = AbortSignal.timeout(this.timeoutMs);
      const composed = signal ? AbortSignal.any([signal, deadline]) : deadline;
      try {
        const headers = new Headers();
        const token = await this.accessToken();
        if (token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue("Authorization", token)}`);
        }
        for (const [key, value] of headerEntries) {
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: composed });
        const parsed = parseBody(await response.text(), response.ok, this.maxResponseBytes, this.maxDepth);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.invalidateAccessToken();
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries && !signal?.aborted) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(`${redactSecrets(error instanceof Error ? error.message : "Request failed")} (${method} ${path})`);
      }
    }

    throw new Error(`${redactSecrets(lastError instanceof Error ? lastError.message : "Request failed")} (${method} ${path})`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
