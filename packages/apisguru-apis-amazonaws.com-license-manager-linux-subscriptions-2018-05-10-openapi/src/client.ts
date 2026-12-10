/**
 * Zero-dependency TypeScript SDK for the AWS License Manager Linux
 * Subscriptions API (2018-05-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-license-manager-linux-subscriptions-2018-05-10-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link LinuxSubscriptionsClient}. */
export interface LinuxSubscriptionsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class LinuxSubscriptionsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LinuxSubscriptionsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_NAME = "license-manager-linux-subscriptions";
export const DEFAULT_BASE_URL = `https://${SERVICE_NAME}.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Pagination token. Length must be between 1 and 16384. */
export type NextToken = string;
/** Discovered Linux subscription name, e.g. `RHEL`. */
export type SubscriptionName = string;
/** One or more string values used by a filter. */
export type StringList = string[];
/** Enumerates whether a feature is turned on or off. */
export type LinuxSubscriptionsDiscovery = "Enabled" | "Disabled";
/** Enumerates whether Organizations integration is turned on or off. */
export type OrganizationIntegration = "Enabled" | "Disabled";
/** Status of the Linux subscriptions settings being applied. */
export type Status = "InProgress" | "Completed" | "Successful" | "Failed";
/** Operator applied to a filter's values. */
export type Operator = "Equal" | "NotEqual" | "Contains";

/** A filter used to narrow list results. */
export interface Filter {
  Name?: string;
  Operator?: Operator;
  Values?: StringList;
}

/** Details discovered about a running instance using Linux subscriptions. */
export interface Instance {
  AccountID?: string;
  AmiId?: string;
  InstanceID?: string;
  InstanceType?: string;
  LastUpdatedTime?: string;
  ProductCode?: string[];
  Region?: string;
  Status?: string;
  SubscriptionName?: string;
  UsageOperation?: string;
}

/** An object which details a discovered Linux subscription. */
export interface Subscription {
  InstanceCount?: number;
  Name?: string;
  Type?: string;
}

/** Settings defined for discovering Linux subscriptions. */
export interface LinuxSubscriptionsDiscoverySettings {
  OrganizationIntegration: OrganizationIntegration;
  SourceRegions: StringList;
}

/** Maps strings to strings, used for status detail messages. */
export interface StringMap {
  [key: string]: string;
}

export interface GetServiceSettingsRequest extends JsonObject {
  MaxResults?: number;
  NextToken?: NextToken;
}

export interface GetServiceSettingsResponse extends JsonObject {
  HomeRegions?: StringList;
  LinuxSubscriptionsDiscovery?: LinuxSubscriptionsDiscovery;
  LinuxSubscriptionsDiscoverySettings?: LinuxSubscriptionsDiscoverySettings;
  Status?: Status;
  StatusMessage?: StringMap;
}

export interface ListLinuxSubscriptionInstancesRequest extends JsonObject {
  Filters?: Filter[];
  MaxResults?: number;
  NextToken?: NextToken;
}

export interface ListLinuxSubscriptionInstancesResponse extends JsonObject {
  Instances?: Instance[];
  NextToken?: NextToken;
}

export interface ListLinuxSubscriptionsRequest extends JsonObject {
  Filters?: Filter[];
  MaxResults?: number;
  NextToken?: NextToken;
}

export interface ListLinuxSubscriptionsResponse extends JsonObject {
  NextToken?: NextToken;
  Subscriptions?: Subscription[];
}

export interface UpdateServiceSettingsRequest extends JsonObject {
  AllowUpdate?: boolean;
  LinuxSubscriptionsDiscovery: LinuxSubscriptionsDiscovery;
  LinuxSubscriptionsDiscoverySettings: LinuxSubscriptionsDiscoverySettings;
}

export interface UpdateServiceSettingsResponse extends JsonObject {
  HomeRegions?: StringList;
  LinuxSubscriptionsDiscovery?: LinuxSubscriptionsDiscovery;
  LinuxSubscriptionsDiscoverySettings?: LinuxSubscriptionsDiscoverySettings;
  Status?: Status;
  StatusMessage?: StringMap;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/subscription/GetServiceSettings", operationId: "GetServiceSettings" },
  {
    method: "POST",
    path: "/subscription/ListLinuxSubscriptionInstances",
    operationId: "ListLinuxSubscriptionInstances",
  },
  {
    method: "POST",
    path: "/subscription/ListLinuxSubscriptions",
    operationId: "ListLinuxSubscriptions",
  },
  {
    method: "POST",
    path: "/subscription/UpdateServiceSettings",
    operationId: "UpdateServiceSettings",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS License Manager Linux Subscriptions API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class LinuxSubscriptionsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: LinuxSubscriptionsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://${SERVICE_NAME}.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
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
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `AWSLicenseManagerLinuxSubscriptionsService.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new LinuxSubscriptionsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof LinuxSubscriptionsApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Lists the Linux subscriptions service settings. */
  getServiceSettings(
    body: GetServiceSettingsRequest = {},
    options?: RequestOptions
  ): Promise<GetServiceSettingsResponse> {
    const path = appendQuery("/subscription/GetServiceSettings", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<GetServiceSettingsResponse>(
      "GetServiceSettings",
      path,
      body,
      options
    );
  }

  /** Lists the running EC2 instances discovered with commercial Linux subscriptions. */
  listLinuxSubscriptionInstances(
    body: ListLinuxSubscriptionInstancesRequest = {},
    options?: RequestOptions
  ): Promise<ListLinuxSubscriptionInstancesResponse> {
    const path = appendQuery("/subscription/ListLinuxSubscriptionInstances", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListLinuxSubscriptionInstancesResponse>(
      "ListLinuxSubscriptionInstances",
      path,
      body,
      options
    );
  }

  /** Lists the Linux subscriptions that have been discovered. */
  listLinuxSubscriptions(
    body: ListLinuxSubscriptionsRequest = {},
    options?: RequestOptions
  ): Promise<ListLinuxSubscriptionsResponse> {
    const path = appendQuery("/subscription/ListLinuxSubscriptions", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListLinuxSubscriptionsResponse>(
      "ListLinuxSubscriptions",
      path,
      body,
      options
    );
  }

  /** Updates the service settings for Linux subscriptions. */
  updateServiceSettings(
    body: UpdateServiceSettingsRequest,
    options?: RequestOptions
  ): Promise<UpdateServiceSettingsResponse> {
    return this.request<UpdateServiceSettingsResponse>(
      "UpdateServiceSettings",
      "/subscription/UpdateServiceSettings",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: LinuxSubscriptionsClientConfig = {}
): LinuxSubscriptionsClient {
  return new LinuxSubscriptionsClient(config);
}
