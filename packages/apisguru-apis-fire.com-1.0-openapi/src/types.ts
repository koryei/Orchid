/**
 * TypeScript shapes for the Fire Financial Services Business API v1.
 *
 * Request interfaces mirror the OpenAPI `requestBody` schemas; response
 * interfaces mirror the documented `200`/`201` payloads.
 */

/** The two settlement currencies supported by fire.com. */
export type CurrencyCode = "EUR" | "GBP";

/** Currency descriptor embedded in many responses. */
export interface Currency {
  code?: CurrencyCode;
  description?: string;
}

/** Country descriptor used by the ASPSP listing. */
export interface Country {
  code?: string;
  description?: string;
}

// ---- accounts -------------------------------------------------------------

/** A fire.com business account. */
export interface Account {
  balance?: number;
  cbic?: string;
  ccan?: string;
  ciban?: string;
  cnsc?: string;
  colour?: string;
  currency?: Currency;
  defaultAccount?: boolean;
  directDebitsAllowed?: boolean;
  fopOnly?: boolean;
  ican?: number;
  name?: string;
  status?: "LIVE" | "BREXIT_MIGRATED";
}

/** Envelope returned by `GET /v1/accounts`. */
export interface AccountsResponse {
  accounts?: Account[];
}

/** Payload for `POST /v1/accounts`. */
export interface NewAccountRequest {
  acceptFeesAndCharges?: boolean;
  accountName?: string;
  currency?: CurrencyCode;
}

// ---- transactions ---------------------------------------------------------

/** A single ledger line, shared by the v1 and v3 transaction endpoints. */
export interface Transaction {
  amountAfterCharges?: number;
  amountBeforeCharges?: number;
  balance?: number;
  currency?: Currency;
  date?: string;
  dateAcknowledged?: string;
  eventUuid?: string;
  feeAmount?: number;
  ican?: number;
  myRef?: string;
  paymentRequestPublicCode?: string;
  refId?: number;
  taxAmount?: number;
  txnId?: number;
  type?: string;
  yourRef?: string;
}

/** Envelope returned by the v1 transaction endpoints. */
export interface TransactionsV1Response {
  dateRangeTo?: number;
  total?: number;
  transactions?: Transaction[];
}

/** Pagination link returned by the v3 transaction endpoint. */
export interface TransactionLink {
  href?: string;
  rel?: string;
}

/** Envelope returned by `GET /v3/accounts/{ican}/transactions`. */
export interface TransactionsV3Response {
  content?: Transaction[];
  links?: TransactionLink[];
}

/** Query parameters shared by the v1 transaction endpoints. */
export interface TransactionsV1Query {
  limit: number;
  offset: number;
}

/** Query parameters for the filtered v1 transaction endpoint. */
export interface TransactionsFilterQuery {
  dateRangeFrom: number;
  dateRangeTo: number;
  searchKeyword: string;
  transactionTypes: string[];
  offset: number;
}

/** Query parameters for the v3 transaction endpoint. */
export interface TransactionsV3Query {
  limit?: number;
  dateRangeFrom?: number;
  dateRangeTo?: number;
  startAfter?: string;
}

// ---- authentication & applications ---------------------------------------

/** Payload for `POST /v1/apps/accesstokens`. */
export interface AuthenticationRequest {
  clientId?: string;
  clientSecret?: string;
  grantType?: "AccessToken";
  nonce?: number;
  refreshToken?: string;
}

/** Response of `POST /v1/apps/accesstokens`. */
export interface AccessTokenResponse {
  accessToken?: string;
  apiApplicationId?: number;
  businessId?: number;
  expiry?: string;
  permissions?: string[];
}

/** Payload for `POST /v1/apps`. */
export interface NewApiApplicationRequest {
  applicationName?: string;
  enabled?: boolean;
  expiry?: string;
  ican?: number;
  numberOfPayeeApprovalsRequired?: number;
  numberOfPaymentApprovalsRequired?: number;
  permissions?: string[];
}

/** Response of `POST /v1/apps`. */
export interface ApiApplicationResponse {
  applicationId?: number;
  clientId?: string;
  clientKey?: string;
  enabled?: boolean;
  expiry?: string;
  ican?: number;
  numberOfPayeeApprovalsRequired?: number;
  numberOfPaymentApprovalsRequired?: number;
  refreshToken?: string;
}

// ---- open banking ---------------------------------------------------------

/** A bank participating in Open Banking. */
export interface Aspsp {
  alias?: string;
  aspspUuid?: string;
  country?: Country;
  currency?: Currency;
  dateCreated?: string;
  lastUpdated?: string;
  logoUrl?: string;
}

/** Response of `GET /v1/aspsps`. */
export interface AspspsResponse {
  aspsps?: Aspsp[];
  total?: number;
}

/** Order details attached to a Fire Open Payment request. */
export interface OrderDetails {
  comment1?: string;
  comment2?: string;
  customerNumber?: string;
  deliveryAddressLine1?: string;
  deliveryAddressLine2?: string;
  deliveryCity?: string;
  deliveryCountry?: string;
  deliveryPostCode?: string;
  merchantCustomerIdentification?: string;
  merchantNumber?: string;
  orderId?: string;
  productId?: string;
  variableReference?: string;
}

/** Payload for `POST /v1/paymentrequests`. */
export interface NewPaymentRequest {
  additionalFields?: string;
  amount?: number;
  collectFields?: string;
  currency?: CurrencyCode;
  description?: string;
  expiry?: string;
  icanTo?: number;
  mandatoryFields?: string;
  maxNumberPayments?: number;
  myRef?: string;
  orderDetails?: OrderDetails;
  returnUrl?: string;
  type?: "OTHER";
}

/** Response of `POST /v1/paymentrequests`. */
export interface NewPaymentRequestResponse {
  code?: string;
  type?: "OTHER";
}

/** Payment status values documented for Fire Open Payments. */
export type PaymentStatus =
  | "AWAITING_AUTHORISATION"
  | "AUTHORISED"
  | "AWAITING_MULTI_AUTHORISATION"
  | "NOT_AUTHORISED"
  | "PAID"
  | "REJECTED"
  | "ACCEPTED"
  | "RECEIVED";

/** Response of `GET /v1/payments/{paymentUuid}`. */
export interface PaymentRequestDetails {
  additionalFields?: string;
  amount?: number;
  collectFields?: string;
  currency?: Currency;
  description?: string;
  expiry?: string;
  icanTo?: number;
  mandatoryFields?: string;
  maxNumberPayments?: number;
  myRef?: string;
  orderDetails?: OrderDetails;
  paymentRequestCode?: string;
  paymentUuid?: string;
  returnUrl?: string;
  status?: PaymentStatus;
  transactionType?: "REFUND_REQUEST" | "PAYMENT";
  type?: "OTHER";
  webhookUrl?: string;
}

// ---- payment batches ------------------------------------------------------

/** The three batch flavours that can be opened. */
export type BatchType = "BANK_TRANSFER" | "INTERNAL_TRANSFER" | "INTERNATIONAL_TRANSFER";

/** Status of a batch item. */
export type BatchItemStatus = "SUBMITTED" | "REMOVED" | "SUCCEEDED" | "FAILED";

/** Outcome of an attempted batch item. */
export interface BatchItemResult {
  code?: number;
  message?: string;
}

/** A single payment inside a batch. */
export interface BatchItem {
  amount?: number;
  amountAfterCharges?: number;
  batchItemUuid?: string;
  dateCreated?: string;
  feeAmount?: number;
  icanFrom?: number;
  icanTo?: number;
  lastUpdated?: string;
  ref?: string;
  refId?: number;
  result?: BatchItemResult;
  status?: BatchItemStatus;
  taxAmount?: number;
}

/** Envelope for batch item listings. */
export interface BatchItemsResponse {
  items?: BatchItem[];
  total?: number;
}

/** Payload for `POST /v1/batches`. */
export interface NewBatchRequest {
  batchName?: string;
  callbackUrl?: string;
  currency?: string;
  jobNumber?: string;
  type?: BatchType;
}

/** Response of `POST /v1/batches`. */
export interface NewBatchResponse {
  batchUuid?: string;
}

/** Response of the batch item creation endpoints. */
export interface NewBatchItemResponse {
  batchItemUuid?: string;
}

/** Status of a batch. */
export type BatchStatus =
  | "PENDING_APPROVAL"
  | "REJECTED"
  | "COMPLETE"
  | "OPEN"
  | "CANCELLED"
  | "PENDING_PARENT_BATCH_APPROVAL"
  | "READY_FOR_PROCESSING"
  | "PROCESSING";

/** Response of `GET /v1/batches/{batchUuid}`. */
export interface Batch {
  batchName?: string;
  batchUuid?: string;
  callbackUrl?: string;
  currency?: string;
  dateCreated?: string;
  jobNumber?: string;
  lastUpdated?: string;
  numberOfItemsFailed?: number;
  numberOfItemsSubmitted?: number;
  numberOfItemsSucceeded?: number;
  sourceName?: string;
  status?: BatchStatus;
  type?: "INTERNAL_TRANSFER" | "BANK_TRANSFER" | "INTERNATIONAL_TRANSFER" | "NEW_PAYEE";
  valueOfItemsFailed?: number;
  valueOfItemsSubmitted?: number;
  valueOfItemsSucceeded?: number;
}

/** Query filters for `GET /v1/batches`. */
export interface BatchesQuery {
  batchStatus?: "SUBMITTED" | "REMOVED" | "SUCCEEDED" | "FAILED";
  batchTypes?: BatchType | "NEW_PAYEE";
  orderBy?: "DATE";
  order?: "DESC" | "ASC";
}

/** An approver of a batch. */
export interface BatchApproval {
  emailAddress?: string;
  firstName?: string;
  lastName?: string;
  lastUpdated?: string;
  mobileNumber?: string;
  status?: string;
  userId?: number;
}

/** Response of `GET /v1/batches/{batchUuid}/approvals`. */
export interface BatchApproversResponse {
  approvals?: BatchApproval[];
}

/** Mode 1 bank transfer item: pay an existing payee by id. */
export interface BankTransferMode1Request {
  amount?: number;
  icanFrom?: number;
  myRef?: string;
  payeeId?: number;
  payeeType?: "PAYEE_ID";
  yourRef?: string;
}

/** Mode 2 bank transfer item: pay raw account details. */
export interface BankTransferMode2Request {
  amount?: number;
  destAccountHolderName?: string;
  destAccountNumber?: string;
  destIban?: string;
  destNsc?: string;
  icanFrom?: number;
  myRef?: string;
  payeeType?: "ACCOUNT_DETAILS";
  yourRef?: string;
}

/** Internal transfer item payload. */
export interface InternalTransferItemRequest {
  amount?: number;
  icanFrom?: number;
  icanTo?: number;
  ref?: string;
}

/** International transfer item payload. */
export interface InternationalTransferItemRequest {
  amount?: number;
  icanFrom?: number;
  myRef?: string;
  payeeId?: number;
  paymentReason?: string;
  yourRef?: string;
}

// ---- cards ----------------------------------------------------------------

/** A debit card linked to fire.com accounts. */
export interface Card {
  blocked?: boolean;
  cardId?: number;
  dateCreated?: string;
  emailAddress?: string;
  eurIcan?: number;
  expiryDate?: string;
  firstName?: string;
  gbpIcan?: number;
  lastName?: string;
  maskedPan?: string;
  provider?: "MASTERCARD";
  status?: "LIVE" | "CREATED_ACTIVE" | "CREATED_INACTIVE" | "DEACTIVATED";
  statusReason?: "LOST_CARD" | "STOLEN_CARD" | "CARD_DESTROYED";
  userId?: number;
}

/** Response of `GET /v1/cards`. */
export interface CardsResponse {
  cards?: Card[];
}

/** Payload for `POST /v1/cards`. */
export interface NewCardRequest {
  acceptFeesAndCharges?: boolean;
  addressType?: "HOME" | "BUSINESS";
  cardPin?: string;
  eurIcan?: number;
  gbpIcan?: number;
  userId?: number;
}

/** Response of `POST /v1/cards`. */
export interface NewCardResponse {
  cardId?: number;
  expiryDate?: string;
  maskedPan?: string;
  status?: "CREATED_ACTIVE" | "CREATED_INACTIVE";
}

// ---- direct debits --------------------------------------------------------

/** A direct debit payment. */
export interface DirectDebit {
  amount?: number;
  currency?: Currency;
  dateCreated?: string;
  directDebitReference?: string;
  directDebitUuid?: string;
  isDDIC?: boolean;
  lastUpdated?: string;
  mandateUUid?: string;
  originatorAlias?: string;
  originatorName?: string;
  originatorReference?: string;
  schemeRejectReason?: string;
  schemeRejectReasonCode?: string;
  status?: string;
  targetIcan?: number;
  targetPayeeId?: number;
  type?: "FIRST_COLLECTION" | "ONGOING_COLLECTION" | "REPRESENTED_COLLECTION" | "FINAL_COLLECTION";
}

/** Response of the direct debit listing endpoints. */
export interface DirectDebitsResponse {
  directdebits?: DirectDebit[];
  total?: number;
}

/** A direct debit mandate. */
export interface Mandate {
  alias?: string;
  currency?: Currency;
  dateCancelled?: string;
  dateCompleted?: string;
  dateCreated?: string;
  fireRejectionReason?: string;
  lastUpdated?: string;
  latestDirectDebitAmount?: number;
  latestDirectDebitDate?: string;
  mandateReference?: string;
  mandateUuid?: string;
  numberOfDirectDebitCollected?: number;
  originatorAlias?: string;
  originatorLogoUrlLarge?: string;
  originatorLogoUrlSmall?: string;
  originatorName?: string;
  originatorReference?: string;
  schemeCancelReason?: string;
  schemeCancelReasonCode?: string;
  status?: string;
  targetIcan?: number;
  valueOfDirectDebitCollected?: number;
}

/** Response of `GET /v1/mandates`. */
export interface MandatesResponse {
  mandates?: Mandate[];
  total?: number;
}

// ---- payees ---------------------------------------------------------------

/** A payee bank account. */
export interface Payee {
  accountHolderName?: string;
  accountName?: string;
  accountNumber?: string;
  bic?: string;
  createdBy?: "CUSTOMER" | "LODGEMENT" | "DIRECT DEBIT" | "OPEN BANKING" | "FIRE OPEN PAYMENT" | "FIRE DIRECT";
  currency?: Currency;
  dateCreated?: string;
  iban?: string;
  id?: number;
  nsc?: string;
  status?: "CREATED" | "LIVE" | "CLOSED" | "ARCHIVED";
}

/** Response of `GET /v1/payees`. */
export interface PayeeBankAccountsResponse {
  fundingSources?: Payee[];
  total?: number;
}

// ---- users ----------------------------------------------------------------

/** Mobile application binding of a user. */
export interface MobileApplication {
  OS?: "Android" | "IOS" | "OTHER";
  businessUserId?: number;
  clientID?: string;
  deviceName?: "iPhone" | "Android" | "Other";
  deviceOSVersion?: string;
  mobileApplicationId?: number;
  status?: "LIVE" | "CLOSED" | "LOCKED" | "SMS_SENT";
}

/** A fire.com user. */
export interface User {
  emailAddress?: string;
  firstName?: string;
  id?: number;
  lastName?: string;
  lastlogin?: string;
  mobileApplicationDetails?: MobileApplication;
  mobileNumber?: string;
  role?: "ADMIN" | "FULL_USER" | "READ_ONLY" | "CARD_ONLY";
  status?: "LIVE" | "CLOSED" | "FROZEN" | "INVITE_SENT" | "SMS_CODE_SENT";
  userCvl?: string;
}
