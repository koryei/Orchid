/**
 * Hand-written TypeScript types for the Up Banking API v1.
 *
 * They mirror `specs/valid/apisguru-apis-up.com.au-v1-openapi.json` and are
 * intentionally structural: every response shape is modelled as an interface
 * so consumers can narrow fields without a runtime schema dependency.
 */

/** ISO 4217 money value as returned by Up. */
export interface MoneyObject {
  /** The ISO 4217 currency code. */
  currencyCode: string;
  /** The amount formatted as a decimal string, e.g. `"10.56"`. */
  value: string;
  /** The amount in the currency's smallest denomination, e.g. `1056`. */
  valueInBaseUnits: number;
}

/** Bank account kind. */
export type AccountTypeEnum = "SAVER" | "TRANSACTIONAL";

/** Account ownership structure. */
export type OwnershipTypeEnum = "INDIVIDUAL" | "JOINT";

/** Transaction processing stage. */
export type TransactionStatusEnum = "HELD" | "SETTLED";

/** Webhook event kinds delivered to subscribed URLs. */
export type WebhookEventTypeEnum = "TRANSACTION_CREATED" | "TRANSACTION_SETTLED" | "TRANSACTION_DELETED" | "PING";

/** Outcome of a webhook delivery attempt. */
export type WebhookDeliveryStatusEnum = "DELIVERED" | "UNDELIVERABLE" | "BAD_RESPONSE_CODE";

/** Pagination links shared by every list response. */
export interface PaginationLinks {
  /** Link to the previous page, or `null` when this is the first page. */
  prev: string | null;
  /** Link to the next page, or `null` when this is the last page. */
  next: string | null;
}

/** A single related resource reference. */
export interface ResourceIdentifier {
  type: string;
  id: string;
}

/** An Up bank account. */
export interface AccountResource {
  type: string;
  id: string;
  attributes: {
    displayName: string;
    accountType: AccountTypeEnum;
    ownershipType: OwnershipTypeEnum;
    balance: MoneyObject;
    createdAt: string;
  };
  links: { self: string };
  relationships: { transactions: { links: { related: string } } };
}

/** An Up category, including its ancestry. */
export interface CategoryResource {
  type: string;
  id: string;
  attributes: { name: string };
  links: { self: string };
  relationships: {
    parent: { data: ResourceIdentifier | null; links: { related: string } };
    children: { data: ResourceIdentifier[]; links: { related: string } };
  };
}

/** A tag, whose label doubles as its identifier. */
export interface TagResource {
  type: string;
  id: string;
  relationships: { transactions: { links: { related: string } } };
}

/** Cashback reimbursement attached to a transaction. */
export interface CashbackObject {
  description: string;
  amount: MoneyObject;
}

/** Amount a transaction was held at while pending. */
export interface HoldInfoObject {
  amount: MoneyObject;
  foreignAmount: MoneyObject | null;
}

/** Round Up details for a transaction. */
export interface RoundUpObject {
  amount: MoneyObject;
  boostPortion: MoneyObject | null;
}

/** An Up transaction. */
export interface TransactionResource {
  type: string;
  id: string;
  attributes: {
    status: TransactionStatusEnum;
    rawText: string | null;
    description: string;
    message: string | null;
    isCategorizable: boolean;
    holdInfo: HoldInfoObject | null;
    roundUp: RoundUpObject | null;
    cashback: CashbackObject | null;
    amount: MoneyObject;
    foreignAmount: MoneyObject | null;
    settledAt: string | null;
    createdAt: string;
  };
  links: { self: string };
  relationships: {
    account: { data: ResourceIdentifier; links: { related: string } };
    category: { data: ResourceIdentifier | null; links: { self: string } };
    parentCategory: { data: ResourceIdentifier | null };
    tags: { data: ResourceIdentifier[]; links: { self: string } };
    transferAccount: { data: ResourceIdentifier | null; links: { related: string } };
  };
}

/** A configured webhook. */
export interface WebhookResource {
  type: string;
  id: string;
  attributes: {
    url: string;
    description: string | null;
    createdAt: string;
    secretKey?: string;
  };
  links: { self: string };
  relationships: { logs: { links: { related: string } } };
}

/** A single webhook delivery attempt. */
export interface WebhookDeliveryLogResource {
  type: string;
  id: string;
  attributes: {
    request: { body: string };
    response: { statusCode: number; body: string } | null;
    deliveryStatus: WebhookDeliveryStatusEnum;
    createdAt: string;
  };
  relationships: { webhookEvent: { data: ResourceIdentifier } };
}

/** Async webhook event payload. */
export interface WebhookEventResource {
  type: string;
  id: string;
  attributes: { eventType: WebhookEventTypeEnum; createdAt: string };
  relationships: {
    webhook: { data: ResourceIdentifier; links: { related: string } };
    transaction?: { data: ResourceIdentifier; links: { related: string } };
  };
}

/** Body posted to a subscribed webhook URL. */
export interface WebhookEventCallback {
  data: WebhookEventResource;
}

/** A single API error. */
export interface ErrorObject {
  status: string;
  title: string;
  detail: string;
  source?: { pointer?: string; parameter?: string };
}

/** Generic error envelope. */
export interface ErrorResponse {
  errors: ErrorObject[];
}

/** Response of `GET /util/ping`. */
export interface PingResponse {
  meta: { id: string; statusEmoji: string };
}

/** Response of `GET /accounts`. */
export interface ListAccountsResponse {
  data: AccountResource[];
  links: PaginationLinks;
}

/** Response of `GET /accounts/{id}`. */
export interface GetAccountResponse {
  data: AccountResource;
}

/** Response of `GET /accounts/{accountId}/transactions`. */
export interface ListTransactionsResponse {
  data: TransactionResource[];
  links: PaginationLinks;
}

/** Response of `GET /transactions/{id}`. */
export interface GetTransactionResponse {
  data: TransactionResource;
}

/** Response of `GET /categories`. */
export interface ListCategoriesResponse {
  data: CategoryResource[];
}

/** Response of `GET /categories/{id}`. */
export interface GetCategoryResponse {
  data: CategoryResource;
}

/** Response of `GET /tags`. */
export interface ListTagsResponse {
  data: TagResource[];
  links: PaginationLinks;
}

/** Response of `GET /webhooks`. */
export interface ListWebhooksResponse {
  data: WebhookResource[];
  links: PaginationLinks;
}

/** Response of `GET /webhooks/{id}`. */
export interface GetWebhookResponse {
  data: WebhookResource;
}

/** Response of `POST /webhooks`. */
export interface CreateWebhookResponse {
  data: WebhookResource;
}

/** Response of `GET /webhooks/{webhookId}/logs`. */
export interface ListWebhookDeliveryLogsResponse {
  data: WebhookDeliveryLogResource[];
  links: PaginationLinks;
}

/** Body of `PATCH /transactions/{transactionId}/relationships/category`. */
export interface UpdateTransactionCategoryRequest {
  data: { type: string; id: string } | null;
}

/** Body of `POST`/`DELETE /transactions/{transactionId}/relationships/tags`. */
export interface UpdateTransactionTagsRequest {
  data: { type: string; id: string }[];
}

/** Body of `POST /webhooks`. */
export interface CreateWebhookRequest {
  data: { attributes: { url: string; description?: string | null } };
}

/** Query filters accepted by the account list endpoint. */
export type ListAccountsQuery = {
  "page[size]"?: number;
  "filter[accountType]"?: AccountTypeEnum;
  "filter[ownershipType]"?: OwnershipTypeEnum;
};

/** Query filters accepted by `GET /transactions` and account transactions. */
export type ListTransactionsQuery = {
  "page[size]"?: number;
  "filter[status]"?: TransactionStatusEnum;
  "filter[since]"?: string;
  "filter[until]"?: string;
  "filter[category]"?: string;
  "filter[tag]"?: string;
};

/** Query accepted by paginated tag and webhook listings. */
export type PageQuery = {
  "page[size]"?: number;
};
