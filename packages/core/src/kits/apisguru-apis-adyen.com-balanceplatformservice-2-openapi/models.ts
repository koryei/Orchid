/** Shared model and option types for the Balance Platform SDK. */

/** Loose JSON object shape used for free-form Adyen payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint manifest. */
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

/** Values of the `method` field of one operation, as declared by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** A single OpenAPI operation descriptor. */
export interface OperationDescriptor extends EndpointSpec {
  readonly method: HttpMethod;
  /** Name of the SDK method that implements this operation. */
  readonly sdkMethod: string;
}

/** Configuration for the balance platform client. */
export interface BalancePlatformClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /** Access token source; concurrent callers share a single refresh. */
  accessToken?: () => Promise<string>;
  /** Lifetime of a cached access token in milliseconds. */
  tokenTtlMs?: number;
}

export interface Amount extends JsonObject {
  currency: string;
  value: number;
}

export interface Balance extends JsonObject {
  currency: string;
  balance: number;
  reserved: number;
  available: number;
  pending?: number;
}

export interface AccountHolder extends JsonObject {
  id: string;
  legalEntityId: string;
  balancePlatform?: string;
  description?: string;
  reference?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  timeZone?: string;
  metadata?: Record<string, string>;
  primaryBalanceAccount?: string;
  capabilities?: Record<string, JsonObject>;
}

export interface AccountHolderInfo extends JsonObject {
  legalEntityId: string;
  balancePlatform?: string;
  description?: string;
  reference?: string;
  timeZone?: string;
  metadata?: Record<string, string>;
  capabilities?: Record<string, JsonObject>;
}

export interface AccountHolderUpdateRequest extends JsonObject {
  balancePlatform?: string;
  description?: string;
  reference?: string;
  timeZone?: string;
  metadata?: Record<string, string>;
  primaryBalanceAccount?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  capabilities?: Record<string, JsonObject>;
}

export interface BalanceAccount extends JsonObject {
  id: string;
  accountHolderId: string;
  defaultCurrencyCode?: string;
  description?: string;
  reference?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  timeZone?: string;
  balances?: Balance[];
  metadata?: Record<string, string>;
}

export interface BalanceAccountInfo extends JsonObject {
  accountHolderId: string;
  defaultCurrencyCode?: string;
  description?: string;
  reference?: string;
  timeZone?: string;
  metadata?: Record<string, string>;
}

export interface BalanceAccountUpdateRequest extends JsonObject {
  accountHolderId?: string;
  description?: string;
  reference?: string;
  timeZone?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  metadata?: Record<string, string>;
}

export interface BalancePlatform extends JsonObject {
  id: string;
  description?: string;
  status?: string;
}

export interface PaginatedAccountHoldersResponse extends JsonObject {
  accountHolders: AccountHolder[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface PaginatedBalanceAccountsResponse extends JsonObject {
  balanceAccounts: JsonObject[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface PaginatedPaymentInstrumentsResponse extends JsonObject {
  paymentInstruments: JsonObject[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface PaginatedGetCardOrderResponse extends JsonObject {
  hasPrevious: boolean;
  hasNext: boolean;
  cardOrders?: JsonObject[];
}

export interface PaginatedGetCardOrderItemResponse extends JsonObject {
  data: JsonObject[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface GetTaxFormResponse extends JsonObject {
  content: string;
  contentType?: "application/pdf";
}

export interface SweepSchedule extends JsonObject {
  type: "daily" | "weekly" | "monthly" | "balance" | "cron";
  cronExpression?: string;
}

export interface SweepCounterparty extends JsonObject {
  balanceAccountId?: string;
  transferInstrumentId?: string;
  merchantAccount?: string;
}

export interface SweepConfigurationV2 extends JsonObject {
  id: string;
  schedule: SweepSchedule;
  currency: string;
  counterparty: SweepCounterparty;
  category?: "bank" | "internal" | "platformPayment";
  description?: string;
  priorities?: Array<"crossBorder" | "fast" | "instant" | "internal" | "regular" | "wire">;
  status?: "active" | "inactive";
  sweepAmount?: Amount;
  targetAmount?: Amount;
  triggerAmount?: Amount;
  type?: "pull" | "push";
}

export interface CreateSweepConfigurationV2 extends JsonObject {
  schedule: SweepSchedule;
  currency: string;
  counterparty: SweepCounterparty;
  category?: "bank" | "internal" | "platformPayment";
  description?: string;
  priorities?: Array<"crossBorder" | "fast" | "instant" | "internal" | "regular" | "wire">;
  status?: "active" | "inactive";
  sweepAmount?: Amount;
  targetAmount?: Amount;
  triggerAmount?: Amount;
  type?: "pull" | "push";
}

export interface UpdateSweepConfigurationV2 extends JsonObject {
  schedule?: SweepSchedule;
  currency?: string;
  counterparty?: SweepCounterparty;
  description?: string;
  priorities?: Array<"crossBorder" | "fast" | "instant" | "internal" | "regular" | "wire">;
  status?: "active" | "inactive";
  sweepAmount?: Amount;
  targetAmount?: Amount;
  triggerAmount?: Amount;
  type?: "pull" | "push";
}

export interface BalanceSweepConfigurationsResponse extends JsonObject {
  sweeps: SweepConfigurationV2[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface PaymentInstrumentGroup extends JsonObject {
  balancePlatform: string;
  txVariant: string;
  id?: string;
  description?: string;
  reference?: string;
  properties?: Record<string, string>;
}

export interface PaymentInstrumentGroupInfo extends JsonObject {
  balancePlatform: string;
  txVariant: string;
  description?: string;
  reference?: string;
  properties?: Record<string, string>;
}
