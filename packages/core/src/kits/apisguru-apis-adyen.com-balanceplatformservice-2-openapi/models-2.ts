/** Payment instrument, network token, transaction rule and grant models. */
import type { Amount, JsonObject } from "./models";

export interface PaymentInstrument extends JsonObject {
  id: string;
  balanceAccountId: string;
  issuingCountryCode: string;
  type: "bankAccount" | "card";
  description?: string;
  reference?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  statusReason?: string;
  paymentInstrumentGroupId?: string;
  card?: JsonObject;
  bankAccount?: JsonObject;
}

export interface PaymentInstrumentInfo extends JsonObject {
  balanceAccountId: string;
  issuingCountryCode: string;
  type: "bankAccount" | "card";
  description?: string;
  reference?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  statusReason?: string;
  paymentInstrumentGroupId?: string;
  card?: JsonObject;
  bankAccount?: JsonObject;
}

export interface PaymentInstrumentUpdateRequest extends JsonObject {
  balanceAccountId?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  statusComment?: string;
  statusReason?: string;
  card?: JsonObject;
}

export interface UpdatePaymentInstrument extends JsonObject {
  id?: string;
  balanceAccountId?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
}

export interface PaymentInstrumentRevealRequest extends JsonObject {
  paymentInstrumentId: string;
  encryptedKey: string;
}

export interface PaymentInstrumentRevealResponse extends JsonObject {
  encryptedData: string;
}

export interface PaymentInstrumentRevealInfo extends JsonObject {
  pan: string;
  expiration: JsonObject;
  cvc: string;
}

export interface NetworkToken extends JsonObject {
  id?: string;
  paymentInstrumentId?: string;
  status?: "active" | "inactive" | "suspended" | "closed";
  brandVariant?: string;
  creationDate?: string;
  device?: JsonObject;
  tokenLastFour?: string;
  type?: string;
}

export interface ListNetworkTokensResponse extends JsonObject {
  networkTokens?: NetworkToken[];
}

export interface GetNetworkTokenResponse extends JsonObject {
  token: NetworkToken;
}

export interface UpdateNetworkTokenRequest extends JsonObject {
  status?: "active" | "inactive" | "suspended" | "closed";
}

export interface TransactionRulesResponse extends JsonObject {
  transactionRules?: JsonObject[];
}

export interface TransactionRuleResponse extends JsonObject {
  transactionRule?: JsonObject;
}

export interface TransactionRule extends JsonObject {
  id?: string;
  type: "allowList" | "blockList" | "maxUsage" | "velocity";
  description: string;
  reference: string;
  status?: "active" | "inactive";
  outcomeType?: "enforceSCA" | "hardBlock" | "scoreBased";
  aggregationLevel?: string;
  score?: number;
  startDate?: string;
  endDate?: string;
  interval?: JsonObject;
  entityKey?: JsonObject;
  ruleRestrictions?: JsonObject;
  requestType?: "authentication" | "authorization" | "bankTransfer" | "tokenization";
}

export interface TransactionRuleInfo extends JsonObject {
  type: "allowList" | "blockList" | "maxUsage" | "velocity";
  description: string;
  reference: string;
  status?: "active" | "inactive";
  outcomeType?: "enforceSCA" | "hardBlock" | "scoreBased";
  aggregationLevel?: string;
  score?: number;
  startDate?: string;
  endDate?: string;
  interval?: JsonObject;
  entityKey?: JsonObject;
  ruleRestrictions?: JsonObject;
  requestType?: "authentication" | "authorization" | "bankTransfer" | "tokenization";
}

export interface PinChangeRequest extends JsonObject {
  paymentInstrumentId: string;
  encryptedKey: string;
  token: string;
  encryptedPinBlock: string;
}

export interface PinChangeResponse extends JsonObject {
  status: "completed" | "pending" | "unavailable";
}

export interface RevealPinRequest extends JsonObject {
  paymentInstrumentId: string;
  encryptedKey: string;
}

export interface RevealPinResponse extends JsonObject {
  encryptedPinBlock: string;
  token: string;
}

export interface PublicKeyResponse extends JsonObject {
  publicKey: string;
  publicKeyExpiryDate: string;
}

export interface TransferRouteRequest extends JsonObject {
  balancePlatform?: string;
  category?: string;
  country?: string;
  currency: string;
  counterparty?: JsonObject;
  priorities?: string[];
}

export interface TransferRouteResponse extends JsonObject {
  transferRoutes?: JsonObject[];
}

export interface BankAccountIdentificationValidationRequest extends JsonObject {
  accountIdentification: JsonObject;
}

export interface CapitalBalance extends JsonObject {
  currency: string;
  principal: number;
  fee: number;
  total: number;
}

export interface GrantLimit extends JsonObject {
  amount?: Amount;
}

export interface CapitalGrantAccount extends JsonObject {
  balances?: CapitalBalance[];
  fundingBalanceAccountId?: string;
  id?: string;
  limits?: GrantLimit[];
}

export interface GrantOffer extends JsonObject {
  accountHolderId: string;
  amount?: Amount;
  contractType?: "cashAdvance" | "loan";
  expiresAt?: string;
  fee?: JsonObject;
  id?: string;
  repayment?: JsonObject;
  startsAt?: string;
}

export interface GrantOffers extends JsonObject {
  grantOffers: GrantOffer[];
}

export interface RestServiceError extends JsonObject {
  type: string;
  errorCode: string;
  title: string;
  detail: string;
  status: number;
  instance?: string;
  requestId?: string;
  invalidFields?: Array<JsonObject>;
}
