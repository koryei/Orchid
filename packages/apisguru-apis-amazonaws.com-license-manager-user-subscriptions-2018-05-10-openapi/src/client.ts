/**
 * Zero-dependency TypeScript SDK for the AWS License Manager User
 * Subscriptions API (2018-05-10).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON POST whose path selects the operation, matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-license-manager-user-subscriptions-2018-05-10-openapi.json`.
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

/** Configuration for {@link LicenseManagerUserSubscriptionsClient}. */
export interface LicenseManagerUserSubscriptionsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class LicenseManagerUserSubscriptionsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(message: string, status: number, body: unknown, operationId: string) {
    super(message);
    this.name = "LicenseManagerUserSubscriptionsApiError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

/** Default regional endpoint, matching the `us-east-1` server default. */
export const DEFAULT_BASE_URL =
  "https://license-manager-user-subscriptions.us-east-1.amazonaws.com";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Generic string alias used across the API. */
export type String_ = string;
/** Integer alias used for page sizes. */
export type BoxInteger = number;
/** An EC2 instance ID providing user-based subscriptions. */
export type InstanceId = string;
/** The user name from the identity provider. */
export type Username = string;
/** A security group ID allowing inbound TCP 1688. */
export type SecurityGroup = string;
/** A subnet ID, e.g. `subnet-0123456789abcdef0`. */
export type Subnet = string;

/** Details about an Active Directory identity provider. */
export interface ActiveDirectoryIdentityProvider extends JsonObject {
  DirectoryId?: String_;
}

/** Details about an identity provider. */
export interface IdentityProvider extends JsonObject {
  ActiveDirectoryIdentityProvider?: ActiveDirectoryIdentityProvider;
}

/** A filter name and value pair. */
export interface Filter extends JsonObject {
  Attribute?: String_;
  Operation?: String_;
  Value?: String_;
}

/** Product configuration settings for a registered identity provider. */
export interface Settings extends JsonObject {
  SecurityGroupId: SecurityGroup;
  Subnets: Subnet[];
}

/** Product configuration updates for a registered identity provider. */
export interface UpdateSettings extends JsonObject {
  AddSubnets: Subnet[];
  RemoveSubnets: Subnet[];
  SecurityGroupId?: SecurityGroup;
}

/** Describes users of an EC2 instance providing user-based subscriptions. */
export interface InstanceUserSummary extends JsonObject {
  AssociationDate?: String_;
  DisassociationDate?: String_;
  Domain?: String_;
  IdentityProvider: IdentityProvider;
  InstanceId: String_;
  Status: String_;
  StatusMessage?: String_;
  Username: String_;
}

/** Describes an identity provider. */
export interface IdentityProviderSummary extends JsonObject {
  FailureMessage?: String_;
  IdentityProvider: IdentityProvider;
  Product: String_;
  Settings: Settings;
  Status: String_;
}

/** Describes an EC2 instance providing user-based subscriptions. */
export interface InstanceSummary extends JsonObject {
  InstanceId: String_;
  LastStatusCheckDate?: String_;
  Products: String[];
  Status: String_;
  StatusMessage?: String_;
}

/** The summary of user-based subscription products for a user. */
export interface ProductUserSummary extends JsonObject {
  Domain?: String_;
  IdentityProvider: IdentityProvider;
  Product: String_;
  Status: String_;
  StatusMessage?: String_;
  SubscriptionEndDate?: String_;
  SubscriptionStartDate?: String_;
  Username: String_;
}

/** Error payload returned with a 480 `ServiceQuotaExceededException`. */
export interface ServiceQuotaExceededException extends JsonObject {
  message?: string;
}

/** Error payload returned with a 481 `ConflictException`. */
export interface ConflictException extends JsonObject {
  message?: string;
}

/** Error payload returned with a 482 `ValidationException`. */
export interface ValidationException extends JsonObject {
  message?: string;
}

/** Error payload returned with a 483 `ThrottlingException`. */
export interface ThrottlingException extends JsonObject {
  message?: string;
}

/** Error payload returned with a 484 `InternalServerException`. */
export interface InternalServerException extends JsonObject {
  message?: string;
}

/** Error payload returned with a 485 `ResourceNotFoundException`. */
export interface ResourceNotFoundException extends JsonObject {
  message?: string;
}

/** Error payload returned with a 486 `AccessDeniedException`. */
export interface AccessDeniedException extends JsonObject {
  message?: string;
}

/** Shared pagination fields for the list operations. */
export interface PaginationInput extends JsonObject {
  MaxResults?: BoxInteger;
  NextToken?: String_;
}

/** Body of the `AssociateUser` operation. */
export interface AssociateUserInput extends JsonObject {
  Domain?: String_;
  IdentityProvider: IdentityProvider;
  InstanceId: String_;
  Username: String_;
}

/** Result of the `AssociateUser` operation. */
export interface AssociateUserOutput extends JsonObject {
  InstanceUserSummary: InstanceUserSummary;
}

/** Body of the `DeregisterIdentityProvider` operation. */
export interface DeregisterIdentityProviderInput extends JsonObject {
  IdentityProvider: IdentityProvider;
  Product: String_;
}

/** Result of the `DeregisterIdentityProvider` operation. */
export interface DeregisterIdentityProviderOutput extends JsonObject {
  IdentityProviderSummary: IdentityProviderSummary;
}

/** Body of the `DisassociateUser` operation. */
export interface DisassociateUserInput extends JsonObject {
  Domain?: String_;
  IdentityProvider: IdentityProvider;
  InstanceId: String_;
  Username: String_;
}

/** Result of the `DisassociateUser` operation. */
export interface DisassociateUserOutput extends JsonObject {
  InstanceUserSummary: InstanceUserSummary;
}

/** Body of the `ListIdentityProviders` operation. */
export interface ListIdentityProvidersInput extends PaginationInput {}

/** Result of the `ListIdentityProviders` operation. */
export interface ListIdentityProvidersOutput extends JsonObject {
  IdentityProviderSummaries: IdentityProviderSummary[];
  NextToken?: String_;
}

/** Body of the `ListInstances` operation. */
export interface ListInstancesInput extends PaginationInput {
  Filters?: Filter[];
}

/** Result of the `ListInstances` operation. */
export interface ListInstancesOutput extends JsonObject {
  InstanceSummaries?: InstanceSummary[];
  NextToken?: String_;
}

/** Body of the `ListProductSubscriptions` operation. */
export interface ListProductSubscriptionsInput extends PaginationInput {
  Filters?: Filter[];
  IdentityProvider: IdentityProvider;
  Product: String_;
}

/** Result of the `ListProductSubscriptions` operation. */
export interface ListProductSubscriptionsOutput extends JsonObject {
  NextToken?: String_;
  ProductUserSummaries?: ProductUserSummary[];
}

/** Body of the `ListUserAssociations` operation. */
export interface ListUserAssociationsInput extends PaginationInput {
  Filters?: Filter[];
  IdentityProvider: IdentityProvider;
  InstanceId: String_;
}

/** Result of the `ListUserAssociations` operation. */
export interface ListUserAssociationsOutput extends JsonObject {
  InstanceUserSummaries?: InstanceUserSummary[];
  NextToken?: String_;
}

/** Body of the `RegisterIdentityProvider` operation. */
export interface RegisterIdentityProviderInput extends JsonObject {
  IdentityProvider: IdentityProvider;
  Product: String_;
  Settings?: Settings;
}

/** Result of the `RegisterIdentityProvider` operation. */
export interface RegisterIdentityProviderOutput extends JsonObject {
  IdentityProviderSummary: IdentityProviderSummary;
}

/** Body of the `StartProductSubscription` operation. */
export interface StartProductSubscriptionInput extends JsonObject {
  Domain?: String_;
  IdentityProvider: IdentityProvider;
  Product: String_;
  Username: String_;
}

/** Result of the `StartProductSubscription` operation. */
export interface StartProductSubscriptionOutput extends JsonObject {
  ProductUserSummary: ProductUserSummary;
}

/** Body of the `StopProductSubscription` operation. */
export interface StopProductSubscriptionInput extends JsonObject {
  Domain?: String_;
  IdentityProvider: IdentityProvider;
  Product: String_;
  Username: String_;
}

/** Result of the `StopProductSubscription` operation. */
export interface StopProductSubscriptionOutput extends JsonObject {
  ProductUserSummary: ProductUserSummary;
}

/** Body of the `UpdateIdentityProviderSettings` operation. */
export interface UpdateIdentityProviderSettingsInput extends JsonObject {
  IdentityProvider: IdentityProvider;
  Product: String_;
  UpdateSettings: UpdateSettings;
}

/** Result of the `UpdateIdentityProviderSettings` operation. */
export interface UpdateIdentityProviderSettingsOutput extends JsonObject {
  IdentityProviderSummary: IdentityProviderSummary;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/user/AssociateUser", operationId: "AssociateUser" },
  {
    method: "POST",
    path: "/identity-provider/DeregisterIdentityProvider",
    operationId: "DeregisterIdentityProvider",
  },
  { method: "POST", path: "/user/DisassociateUser", operationId: "DisassociateUser" },
  {
    method: "POST",
    path: "/identity-provider/ListIdentityProviders",
    operationId: "ListIdentityProviders",
  },
  { method: "POST", path: "/instance/ListInstances", operationId: "ListInstances" },
  {
    method: "POST",
    path: "/user/ListProductSubscriptions",
    operationId: "ListProductSubscriptions",
  },
  { method: "POST", path: "/user/ListUserAssociations", operationId: "ListUserAssociations" },
  {
    method: "POST",
    path: "/identity-provider/RegisterIdentityProvider",
    operationId: "RegisterIdentityProvider",
  },
  {
    method: "POST",
    path: "/user/StartProductSubscription",
    operationId: "StartProductSubscription",
  },
  { method: "POST", path: "/user/StopProductSubscription", operationId: "StopProductSubscription" },
  {
    method: "POST",
    path: "/identity-provider/UpdateIdentityProviderSettings",
    operationId: "UpdateIdentityProviderSettings",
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
 * Client for the AWS License Manager User Subscriptions API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class LicenseManagerUserSubscriptionsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: LicenseManagerUserSubscriptionsClientConfig = {}) {
    const region = config.region;
    const fallback =
      region === undefined
        ? DEFAULT_BASE_URL
        : `https://license-manager-user-subscriptions.${region}.amazonaws.com`;
    this.baseUrl = (config.baseUrl ?? fallback).replace(/\/+$/, "");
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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new LicenseManagerUserSubscriptionsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          operationId
        );
      } catch (error) {
        lastError = error;
        if (error instanceof LicenseManagerUserSubscriptionsApiError) {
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

  /** Associates the user to an EC2 instance to utilize user-based subscriptions. */
  associateUser(
    body: AssociateUserInput,
    options?: RequestOptions
  ): Promise<AssociateUserOutput> {
    return this.request<AssociateUserOutput>("AssociateUser", "/user/AssociateUser", body, options);
  }

  /** Deregisters the identity provider from providing user-based subscriptions. */
  deregisterIdentityProvider(
    body: DeregisterIdentityProviderInput,
    options?: RequestOptions
  ): Promise<DeregisterIdentityProviderOutput> {
    return this.request<DeregisterIdentityProviderOutput>(
      "DeregisterIdentityProvider",
      "/identity-provider/DeregisterIdentityProvider",
      body,
      options
    );
  }

  /** Disassociates the user from an EC2 instance providing user-based subscriptions. */
  disassociateUser(
    body: DisassociateUserInput,
    options?: RequestOptions
  ): Promise<DisassociateUserOutput> {
    return this.request<DisassociateUserOutput>(
      "DisassociateUser",
      "/user/DisassociateUser",
      body,
      options
    );
  }

  /** Lists the identity providers for user-based subscriptions. */
  listIdentityProviders(
    body: ListIdentityProvidersInput = {},
    options?: RequestOptions
  ): Promise<ListIdentityProvidersOutput> {
    const path = appendQuery("/identity-provider/ListIdentityProviders", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListIdentityProvidersOutput>(
      "ListIdentityProviders",
      path,
      body,
      options
    );
  }

  /** Lists the EC2 instances providing user-based subscriptions. */
  listInstances(
    body: ListInstancesInput = {},
    options?: RequestOptions
  ): Promise<ListInstancesOutput> {
    const path = appendQuery("/instance/ListInstances", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListInstancesOutput>("ListInstances", path, body, options);
  }

  /** Lists the user-based subscription products available from an identity provider. */
  listProductSubscriptions(
    body: ListProductSubscriptionsInput,
    options?: RequestOptions
  ): Promise<ListProductSubscriptionsOutput> {
    const path = appendQuery("/user/ListProductSubscriptions", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListProductSubscriptionsOutput>(
      "ListProductSubscriptions",
      path,
      body,
      options
    );
  }

  /** Lists user associations for an identity provider. */
  listUserAssociations(
    body: ListUserAssociationsInput,
    options?: RequestOptions
  ): Promise<ListUserAssociationsOutput> {
    const path = appendQuery("/user/ListUserAssociations", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListUserAssociationsOutput>(
      "ListUserAssociations",
      path,
      body,
      options
    );
  }

  /** Registers an identity provider for user-based subscriptions. */
  registerIdentityProvider(
    body: RegisterIdentityProviderInput,
    options?: RequestOptions
  ): Promise<RegisterIdentityProviderOutput> {
    return this.request<RegisterIdentityProviderOutput>(
      "RegisterIdentityProvider",
      "/identity-provider/RegisterIdentityProvider",
      body,
      options
    );
  }

  /** Starts a product subscription for a user with the specified identity provider. */
  startProductSubscription(
    body: StartProductSubscriptionInput,
    options?: RequestOptions
  ): Promise<StartProductSubscriptionOutput> {
    return this.request<StartProductSubscriptionOutput>(
      "StartProductSubscription",
      "/user/StartProductSubscription",
      body,
      options
    );
  }

  /** Stops a product subscription for a user with the specified identity provider. */
  stopProductSubscription(
    body: StopProductSubscriptionInput,
    options?: RequestOptions
  ): Promise<StopProductSubscriptionOutput> {
    return this.request<StopProductSubscriptionOutput>(
      "StopProductSubscription",
      "/user/StopProductSubscription",
      body,
      options
    );
  }

  /** Updates additional product configuration settings for the registered identity provider. */
  updateIdentityProviderSettings(
    body: UpdateIdentityProviderSettingsInput,
    options?: RequestOptions
  ): Promise<UpdateIdentityProviderSettingsOutput> {
    return this.request<UpdateIdentityProviderSettingsOutput>(
      "UpdateIdentityProviderSettings",
      "/identity-provider/UpdateIdentityProviderSettings",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: LicenseManagerUserSubscriptionsClientConfig = {}
): LicenseManagerUserSubscriptionsClient {
  return new LicenseManagerUserSubscriptionsClient(config);
}
