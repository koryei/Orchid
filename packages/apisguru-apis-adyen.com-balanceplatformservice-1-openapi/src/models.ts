/**
 * Resource models and shared types of the Adyen Configuration API SDK
 * (Balance Platform Service v1).
 *
 * Every declaration in this file is a TypeScript type: it erases completely at
 * build time and therefore contributes nothing to the runtime bundle.
 */

/** Free-form JSON object used by the Adyen request and response bodies. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of the `SDK_ENDPOINTS` manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** HTTP verbs used by the Configuration API. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** A single OpenAPI operation descriptor. */
export interface OperationDescriptor extends EndpointSpec {
  readonly method: HttpMethod;
  /** Name of the SDK method implementing this operation. */
  readonly sdkMethod: string;
}

/** Values accepted in a query string. */
export type QueryValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | readonly (string | number)[];

/** Query string parameters of one request. */
export type QueryParams = Record<string, QueryValue>;

/** Offset/limit pagination shared by the list endpoints. */
export interface PaginationQuery {
  /** The number of items to skip. */
  offset?: number;
  /** The number of items returned per page, maximum 100. */
  limit?: number;
  [key: string]: QueryValue;
}

/** Configuration of the SDK client. */
export interface BalancePlatformClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Response shape of endpoints that answer with an empty JSON object. */
export type VoidResponse = JsonObject;

export interface Amount extends JsonObject {
  currency: string;
  value: number;
}

export interface Balance extends JsonObject {
  currency: string;
  balance: number;
  reserved: number;
  available: number;
}

export interface Address extends JsonObject {
  city?: string;
  country: string;
  houseNumberOrName?: string;
  postalCode?: string;
  stateOrProvince?: string;
  street?: string;
  street2?: string;
}

export interface Phone extends JsonObject {
  number: string;
  type: "Landline" | "Mobile" | string;
}

export interface ContactDetails extends JsonObject {
  email: string;
  phone: Phone;
  address: Address;
  webAddress?: string;
}

export interface AccountHolderCapability extends JsonObject {
  allowed?: boolean;
  allowedLevel?: "high" | "low" | "medium" | "notApplicable";
  enabled?: boolean;
  requested?: boolean;
  requestedLevel?: "high" | "low" | "medium" | "notApplicable";
  verificationStatus?: "invalid" | "pending" | "rejected" | "valid";
}

export interface AccountHolder extends JsonObject {
  id: string;
  legalEntityId: string;
  balancePlatform?: string;
  capabilities?: Record<string, AccountHolderCapability>;
  contactDetails?: ContactDetails;
  description?: string;
  primaryBalanceAccount?: string;
  reference?: string;
  status?: "Active" | "Closed" | "Inactive" | "Suspended";
  timeZone?: string;
}

export interface AccountHolderInfo extends JsonObject {
  legalEntityId: string;
  balancePlatform?: string;
  capabilities?: Record<string, AccountHolderCapability>;
  contactDetails?: ContactDetails;
  description?: string;
  reference?: string;
  timeZone?: string;
}

export interface AccountHolderUpdateRequest extends JsonObject {
  id?: string;
  legalEntityId?: string;
  balancePlatform?: string;
  capabilities?: Record<string, AccountHolderCapability>;
  contactDetails?: ContactDetails;
  description?: string;
  primaryBalanceAccount?: string;
  reference?: string;
  status?: "Active" | "Closed" | "Inactive" | "Suspended";
  timeZone?: string;
}

export interface BalanceAccount extends JsonObject {
  id: string;
  accountHolderId: string;
  balances?: Balance[];
  defaultCurrencyCode?: string;
  description?: string;
  reference?: string;
  status?: "Active" | "Closed" | "Inactive" | "Suspended";
  timeZone?: string;
}

export interface BalanceAccountInfo extends JsonObject {
  accountHolderId: string;
  defaultCurrencyCode?: string;
  description?: string;
  reference?: string;
  timeZone?: string;
}

export interface BalanceAccountUpdateRequest extends JsonObject {
  accountHolderId?: string;
  defaultCurrencyCode?: string;
  description?: string;
  reference?: string;
  status?: "Active" | "Closed" | "Inactive" | "Suspended";
  timeZone?: string;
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
  balanceAccounts: BalanceAccount[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface PaginatedPaymentInstrumentsResponse extends JsonObject {
  paymentInstruments: PaymentInstrument[];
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

export interface PaymentInstrument extends JsonObject {
  id: string;
  balanceAccountId: string;
  issuingCountryCode: string;
  type: "bankAccount" | "card";
  card?: JsonObject;
  bankAccount?: JsonObject;
  description?: string;
  paymentInstrumentGroupId?: string;
  reference?: string;
  status?: string;
}

export interface PaymentInstrumentInfo extends JsonObject {
  balanceAccountId: string;
  issuingCountryCode: string;
  type: "bankAccount" | "card";
  card?: JsonObject;
  description?: string;
  paymentInstrumentGroupId?: string;
  reference?: string;
  status?: string;
}

export interface PaymentInstrumentUpdateRequest extends JsonObject {
  balanceAccountId?: string;
  card?: JsonObject;
  status?: string;
  statusComment?: string;
}

export interface UpdatePaymentInstrument extends PaymentInstrument {}

export interface PaymentInstrumentRevealInfo extends JsonObject {
  pan: string;
  expiration: { month?: string; year?: string };
  cvc: string;
}

export interface TransactionRule extends JsonObject {
  id?: string;
  type: "allowList" | "blockList" | "maxUsage" | "velocity";
  description: string;
  reference: string;
  amount?: Amount;
  countries?: string[];
  interval?: JsonObject;
  status?: "active" | "inactive";
  startDate?: string;
  endDate?: string;
  maxTransactions?: number;
  paymentInstrumentId?: string;
  paymentInstrumentGroupId?: string;
}

export interface TransactionRuleInfo extends JsonObject {
  type: "allowList" | "blockList" | "maxUsage" | "velocity";
  description: string;
  reference: string;
  amount?: Amount;
  countries?: string[];
  interval?: JsonObject;
  status?: "active" | "inactive";
  startDate?: string;
  endDate?: string;
  maxTransactions?: number;
  paymentInstrumentId?: string;
  paymentInstrumentGroupId?: string;
}

export interface TransactionRuleResponse extends JsonObject {
  transactionRule?: TransactionRule;
}

export interface TransactionRulesResponse extends JsonObject {
  transactionRules?: TransactionRule[];
}

export interface TransferInstrument extends JsonObject {
  id: string;
  legalEntityId: string;
  type: "bankAccount" | "recurringDetail";
  bankAccount: BankAccountInfo;
}

export interface TransferInstrumentInfo extends JsonObject {
  legalEntityId: string;
  type: "bankAccount" | "recurringDetail";
  bankAccount: BankAccountInfo;
}

export interface BankAccountInfo extends JsonObject {
  currencyCode: string;
  accountNumber?: string;
  accountType?: string;
  bankBicSwift?: string;
  bankCity?: string;
  bankCode?: string;
  bankName?: string;
  branchCode?: string;
  checkCode?: string;
  countryCode?: string;
  iban?: string;
}

export interface Document extends JsonObject {
  id?: string;
  type: string;
  description: string;
  owner?: JsonObject;
  attachments?: JsonObject[];
  fileName?: string;
  creationDate?: string;
  modificationDate?: string;
  number?: string;
}

export interface LegalEntity extends JsonObject {
  id: string;
  type?: "individual" | "organization";
  capabilities?: Record<string, JsonObject>;
  entityAssociations?: JsonObject[];
  individual?: JsonObject;
  organization?: JsonObject;
  reference?: string;
  transferInstruments?: JsonObject[];
}

export interface LegalEntityInfoRequiredType extends JsonObject {
  type: "individual" | "organization";
  capabilities?: Record<string, JsonObject>;
  entityAssociations?: JsonObject[];
  individual?: JsonObject;
  organization?: JsonObject;
  reference?: string;
}

export interface LegalEntityInfo extends JsonObject {
  type?: "individual" | "organization";
  capabilities?: Record<string, JsonObject>;
  entityAssociations?: JsonObject[];
  individual?: JsonObject;
  organization?: JsonObject;
  reference?: string;
}

export interface BankAccountIdentificationValidationRequest extends JsonObject {
  accountIdentification: JsonObject;
}

export interface RestServiceError extends JsonObject {
  type: string;
  errorCode: string;
  title: string;
  detail: string;
  status: number;
  instance?: string;
  requestId?: string;
  invalidFields?: JsonObject[];
}
