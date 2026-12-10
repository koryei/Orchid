/**
 * Zero-dependency TypeScript SDK for the Adyen Terminal API (v1).
 *
 * The Terminal API is a Sale-to-POI message protocol: every operation is a
 * POST of a request message that answers with the matching response message.
 * Transport uses only Web Standards: fetch, URL, Headers and AbortController.
 */
import {
  SecurityError,
  assertSafeBaseUrl,
  resolveUrl,
  sanitizeHeaders,
  sanitizeJson,
  summarizeBody,
} from "./security";

/** Loose JSON object shape used for free-form terminal payloads. */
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

/** Configuration for {@link TerminalApiClient}. */
export interface TerminalApiClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class TerminalApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TerminalApiError";
    this.status = status;
    this.body = body;
  }
}

export { SecurityError };

export const DEFAULT_BASE_URL = "https://terminal-api-test.adyen.com/sync";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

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

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

export type Result = "Failure" | "Partial" | "Success";

export type ErrorCondition =
  | "Aborted"
  | "Busy"
  | "Cancel"
  | "DeviceOut"
  | "InProgress"
  | "InsertedCard"
  | "InvalidCard"
  | "LoggedOut"
  | "MessageFormat"
  | "NotAllowed"
  | "NotFound"
  | "PaymentRestriction"
  | "Refusal"
  | "UnavailableDevice"
  | "UnavailableService"
  | "UnreachableHost"
  | "WrongPIN";

export type MessageClass = "Device" | "Event" | "Service";

export type MessageCategory =
  | "Abort"
  | "Admin"
  | "BalanceInquiry"
  | "CardAcquisition"
  | "CardReaderAPDU"
  | "Diagnosis"
  | "Display"
  | "EnableService"
  | "Event"
  | "GetTotals"
  | "Input"
  | "InputUpdate"
  | "Login"
  | "Logout"
  | "Loyalty"
  | "Payment"
  | "Print"
  | "Reconciliation"
  | "Reversal"
  | "StoredValue"
  | "TransactionStatus";

export type MessageType = "Notification" | "Request" | "Response";

export type Device = "CashierDisplay" | "CashierInput" | "CustomerDisplay" | "CustomerInput";

export type InfoQualify =
  | "CustomerAssistance"
  | "Display"
  | "Document"
  | "Error"
  | "Input"
  | "POIReplication"
  | "Receipt"
  | "Sound"
  | "Status"
  | "Voucher";

export type OutputFormat = "BarCode" | "MessageRef" | "Text" | "XHTML";

export type DocumentQualifier =
  | "CashierReceipt"
  | "CustomerReceipt"
  | "Document"
  | "Journal"
  | "SaleReceipt"
  | "Voucher";

export type InputCommand =
  | "DecimalString"
  | "DigitString"
  | "GetAnyKey"
  | "GetConfirmation"
  | "GetFunctionKey"
  | "GetMenuEntry"
  | "Password"
  | "SiteManager"
  | "TextString";

export type PaymentType =
  | "CashAdvance"
  | "CashDeposit"
  | "Completion"
  | "FirstReservation"
  | "Instalment"
  | "IssuerInstalment"
  | "Normal"
  | "OneTimeReservation"
  | "PaidOut"
  | "Recurring"
  | "Refund"
  | "UpdateReservation";

export type PaymentInstrumentType = "Card" | "Cash" | "Check" | "Mobile" | "StoredValue";

export type ReconciliationType =
  | "AcquirerReconciliation"
  | "AcquirerSynchronisation"
  | "PreviousReconciliation"
  | "SaleReconciliation";

export type ReversalReason = "CustCancel" | "Malfunction" | "MerchantCancel" | "Unable2Compl";

export type StoredValueTransactionType =
  | "Activate"
  | "Duplicate"
  | "Load"
  | "Reserve"
  | "Reverse"
  | "Unload";

export type LoyaltyTransactionType =
  | "Award"
  | "AwardRefund"
  | "Rebate"
  | "RebateRefund"
  | "Redemption"
  | "RedemptionRefund";

export type TerminalEnvironment = "Attended" | "SemiAttended" | "Unattended";

export type TransactionAction = "AbortTransaction" | "StartTransaction";

export type ServicesEnabled = "CardAcquisition" | "Loyalty" | "Payment";

export type GlobalStatus = "Busy" | "Maintenance" | "OK" | "Unreachable";

export type EventToNotify =
  | "Abort"
  | "BeginMaintenance"
  | "CardInserted"
  | "CardRemoved"
  | "Completed"
  | "CustomerLanguage"
  | "EndMaintenance"
  | "Initialised"
  | "KeyPressed"
  | "OutOfOrder"
  | "Reject"
  | "SaleAdmin"
  | "SaleWakeUp"
  | "SecurityAlarm"
  | "Shutdown"
  | "StopAssistance";

// ---------------------------------------------------------------------------
// Shared structures
// ---------------------------------------------------------------------------

/** Result of a message request processing. */
export interface Response extends JsonObject {
  Result: Result;
  ErrorCondition?: ErrorCondition;
  AdditionalResponse?: string;
}

/** Message header of the Sale to POI protocol message. */
export interface MessageHeader extends JsonObject {
  MessageClass: MessageClass;
  MessageCategory: MessageCategory;
  MessageType: MessageType;
  SaleID: string;
  POIID: string;
  ServiceID?: string;
  DeviceID?: string;
  ProtocolVersion?: string;
}

/** Identification of a previous POI transaction. */
export interface MessageReference extends JsonObject {
  MessageCategory?: MessageCategory;
  SaleID?: string;
  POIID?: string;
  ServiceID?: string;
  DeviceID?: string;
}

/** Identification of a transaction for the Sale System or the POI System. */
export interface TransactionIDType extends JsonObject {
  TransactionID: string;
  TimeStamp: string;
}

/** Data related to the POI System. */
export interface POIData extends JsonObject {
  POITransactionID: TransactionIDType;
  POIReconciliationID?: number;
}

/** Data related to the Sale System. */
export interface SaleData extends JsonObject {
  SaleTransactionID: TransactionIDType;
  OperatorID?: string;
  OperatorLanguage?: string;
  SaleReferenceID?: string;
  SaleToAcquirerData?: string;
  SaleToPOIData?: string;
  CustomerOrderID?: string;
  CustomerOrderReq?: Array<"Both" | "Closed" | "Open">;
  ShiftNumber?: string;
  TokenRequestedType?: "Customer" | "Transaction";
  SaleTerminalData?: SaleTerminalData;
  SaleToIssuerData?: SaleToIssuerData;
}

/** Information related to the software and hardware feature of the Sale Terminal. */
export interface SaleTerminalData extends JsonObject {
  TotalsGroupID?: string;
}

/** Sale information intended for the Issuer. */
export interface SaleToIssuerData extends JsonObject {
  StatementReference?: string;
}

/** Content of text message to display or print. */
export interface OutputText extends JsonObject {
  Text: string;
  Alignment?: "Centred" | "Justified" | "Left" | "Right";
  CharacterHeight?: "DoubleHeight" | "HalfHeight" | "SingleHeight";
  CharacterStyle?: "Bold" | "Italic" | "Normal" | "Underline";
  CharacterWidth?: "DoubleWidth" | "SingleWidth";
  CharacterSet?: number;
  Color?: "Black" | "Blue" | "Cyan" | "Green" | "Magenta" | "Red" | "White" | "Yellow";
  EndOfLineFlag?: boolean;
  Font?: string;
  StartColumn?: number;
  StartRow?: number;
}

/** Reference of a predefined message to display or print. */
export interface PredefinedContent extends JsonObject {
  ReferenceID: string;
  Language?: string;
}

/** Content to display or print. */
export interface OutputContent extends JsonObject {
  OutputFormat: OutputFormat;
  OutputText?: OutputText[];
  OutputXHTML?: string;
  OutputBarcode?: OutputBarcode;
  PredefinedContent?: PredefinedContent;
}

export interface OutputBarcode extends JsonObject {
  BarcodeValue: string;
  BarcodeType?: "Code128" | "Code25" | "EAN13" | "EAN8" | "PDF417" | "QRCode" | "UPCA";
}

/** An entry of the menu to present to the Cashier. */
export interface MenuEntry extends JsonObject {
  OutputFormat: OutputFormat;
  OutputText?: OutputText[];
  OutputXHTML?: string;
  PredefinedContent?: PredefinedContent;
  MenuEntryTag?: "NonSelectable" | "NonSelectableSubMenu" | "Selectable" | "SubMenu";
  DefaultSelectedFlag?: boolean;
}

/** Information to display and the way to process the display. */
export interface DisplayOutput extends JsonObject {
  Device: Device;
  InfoQualify: InfoQualify;
  OutputContent: OutputContent;
  ResponseRequiredFlag?: boolean;
  MinimumDisplayTime?: number;
  MenuEntry?: MenuEntry[];
  OutputSignature?: string;
}

/** Information related to the result of an output. */
export interface OutputResult extends JsonObject {
  Device: Device;
  InfoQualify: InfoQualify;
  Response: Response;
}

/** Amounts of a payment. */
export interface AmountsReq extends JsonObject {
  Currency: string;
  RequestedAmount: number;
  CashBackAmount?: number;
  MaximumCashBackAmount?: number;
  MinimumAmountToDeliver?: number;
  MinimumSplitAmount?: number;
  PaidAmount?: number;
  TipAmount?: number;
}

/** Amounts of the payment response. */
export interface AmountsResp extends JsonObject {
  AuthorizedAmount: number;
  CashBackAmount?: number;
  Currency?: string;
  TipAmount?: number;
  TotalFeesAmount?: number;
  TotalRebatesAmount?: number;
}

/** Conditions on which the transaction must be processed. */
export interface TransactionConditions extends JsonObject {
  AcquirerID?: number[];
  AllowedLoyaltyBrand?: string[];
  AllowedPaymentBrand?: string[];
  CustomerLanguage?: string;
  DebitPreferredFlag?: boolean;
  ForceEntryMode?: string[];
  ForceOnlineFlag?: boolean;
  LoyaltyHandling?: "Allowed" | "Forbidden" | "Processed" | "Proposed" | "Required";
  MerchantCategoryCode?: string;
}

/** Identification of a previous POI transaction. */
export interface OriginalPOITransaction extends JsonObject {
  POITransactionID?: TransactionIDType;
  HostTransactionID?: TransactionIDType;
  AcquirerID?: number;
  AmountValue?: number;
  ApprovalCode?: string;
  CustomerLanguage?: string;
  POIID?: string;
  SaleID?: string;
  ReuseCardDataFlag?: boolean;
}

/** Sale items of a transaction. */
export interface SaleItem extends JsonObject {
  ItemID: number;
  ProductCode: number;
  ItemAmount: number;
  AdditionalProductInfo?: string;
  EanUpc?: number;
  ProductLabel?: string;
  Quantity?: string;
  SaleChannel?: number;
  TaxCode?: number;
  UnitOfMeasure?: string;
  UnitPrice?: number;
}

/** Data related to the instrument of payment for the transaction. */
export interface PaymentInstrumentData extends JsonObject {
  PaymentInstrumentType: PaymentInstrumentType;
  CardData?: CardData;
  CheckData?: CheckData;
  MobileData?: MobileData;
  ProtectedCardData?: string;
  StoredValueAccountID?: StoredValueAccountID;
}

/** Information related to the payment card used for the transaction. */
export interface CardData extends JsonObject {
  PaymentBrand?: string;
  MaskedPan?: string;
  PaymentAccountRef?: string;
  EntryMode?: string[];
  ProtectedCardData?: string;
  AllowedProduct?: AllowedProduct[];
  AllowedProductCode?: number[];
  CardCountryCode?: number;
  CustomerOrder?: CustomerOrder[];
  PaymentToken?: PaymentToken;
  SensitiveCardData?: SensitiveCardData;
}

export interface AllowedProduct extends JsonObject {
  ProductCode: number;
  AdditionalProductInfo?: string;
  EanUpc?: number;
  ProductLabel?: string;
}

export interface PaymentToken extends JsonObject {
  TokenRequestedType: "Customer" | "Transaction";
  TokenValue: string;
  ExpiryDateTime?: string;
}

export interface SensitiveCardData extends JsonObject {
  PAN?: number;
  CardSeqNumb?: number;
  ExpiryDate?: number;
  TrackData?: TrackData[];
}

export interface TrackData extends JsonObject {
  TrackValue: string;
  TrackFormat?: "AAMVA" | "ISO";
  TrackNumb?: number;
}

export interface CheckData extends JsonObject {
  AccountNumber?: string;
  BankID?: string;
  CheckCardNumber?: string;
  CheckNumber?: string;
  Country?: string;
  TrackData?: TrackData;
  TypeCode?: "Company" | "Personal";
}

export interface MobileData extends JsonObject {
  MaskedMSISDN?: number;
  MobileCountryCode?: number;
  MobileNetworkCode?: number;
  ProtectedMobileData?: string;
  Geolocation?: Geolocation;
  SensitiveMobileData?: SensitiveMobileData;
}

export interface SensitiveMobileData extends JsonObject {
  MSISDN: number;
  IMEI?: number;
  ISMI?: number;
}

export interface Geolocation extends JsonObject {
  GeographicCoordinates?: GeographicCoordinates;
  UTMCoordinates?: UTMCoordinates;
}

export interface GeographicCoordinates extends JsonObject {
  Latitude: string;
  Longitude: string;
}

export interface UTMCoordinates extends JsonObject {
  UTMZone: string;
  UTMEastward: string;
  UTMNorthward: string;
}

export interface StoredValueAccountID extends JsonObject {
  StoredValueAccountType: "GiftCard" | "Other" | "PhoneCard";
  EntryMode: string[];
  IdentificationType: "AccountNumber" | "BarCode" | "ISOTrack2" | "PAN" | "PhoneNumber";
  StoredValueID: string;
  ExpiryDate?: number;
  OwnerName?: string;
  StoredValueProvider?: string;
}

/** Customer order attached to a customer, recorded in the POI system. */
export interface CustomerOrder extends JsonObject {
  SaleReferenceID: string;
  StartDate: string;
  ForecastedAmount: number;
  CurrentAmount: number;
  AccessedBy?: string;
  AdditionalInformation?: string;
  Currency?: string;
  CustomerOrderID?: string;
  EndDate?: string;
  OpenOrderState?: boolean;
}

/** Customer or merchant payment receipt. */
export interface PaymentReceipt extends JsonObject {
  DocumentQualifier: DocumentQualifier;
  OutputContent: OutputContent;
  IntegratedPrintFlag?: boolean;
  RequiredSignatureFlag?: boolean;
}

/** Data related to the response from the payment Acquirer. */
export interface PaymentAcquirerData extends JsonObject {
  MerchantID: string;
  AcquirerPOIID: string;
  AcquirerID?: number;
  AcquirerTransactionID?: TransactionIDType;
  ApprovalCode?: string;
  HostReconciliationID?: string;
}

export interface Instalment extends JsonObject {
  Charges?: number;
  CumulativeAmount?: number;
  FirstAmount?: number;
  FirstPaymentDate?: string;
  InstalmentType?: "DeferredInstalments" | "EqualInstalments" | "InequalInstalments";
  Period?: number;
  PeriodUnit?: "Annual" | "Daily" | "Monthly" | "Weekly";
  PlanID?: string;
  SequenceNumber?: number;
  TotalNbOfPayments?: number;
}

export interface CurrencyConversion extends JsonObject {
  ConvertedAmount: ConvertedAmount;
  Commission?: number;
  CustomerApprovedFlag?: boolean;
  Declaration?: string;
  Markup?: string;
  Rate?: string;
}

export interface ConvertedAmount extends JsonObject {
  AmountValue: number;
  Currency: string;
}

export interface CapturedSignature extends JsonObject {
  AreaSize?: AreaSize;
  SignaturePoint?: Point[];
}

export interface AreaSize extends JsonObject {
  X: string;
  Y: string;
}

export interface Point extends JsonObject {
  X: string;
  Y: string;
}

export interface LoyaltyAccountID extends JsonObject {
  EntryMode: string[];
  IdentificationType: "AccountNumber" | "BarCode" | "ISOTrack2" | "PAN" | "PhoneNumber";
  LoyaltyID: string;
  IdentificationSupport?: "HybridCard" | "LinkedCard" | "LoyaltyCard" | "NoCard";
}

export interface LoyaltyAccount extends JsonObject {
  LoyaltyAccountID: LoyaltyAccountID;
  LoyaltyBrand?: string;
}

export interface LoyaltyAmount extends JsonObject {
  AmountValue: number;
  Currency?: string;
  LoyaltyUnit?: "Monetary" | "Point";
}

export interface LoyaltyData extends JsonObject {
  CardAcquisitionReference?: TransactionIDType;
  LoyaltyAccountID?: LoyaltyAccountID;
  LoyaltyAmount?: LoyaltyAmount;
}

export interface LoyaltyResult extends JsonObject {
  LoyaltyAccount: LoyaltyAccount;
  CurrentBalance?: number;
  LoyaltyAcquirerData?: LoyaltyAcquirerData;
  LoyaltyAmount?: LoyaltyAmount;
  Rebates?: Rebates;
}

export interface LoyaltyAcquirerData extends JsonObject {
  ApprovalCode?: string;
  HostReconciliationID?: string;
  LoyaltyAcquirerID?: string;
  LoyaltyTransactionID?: TransactionIDType;
}

export interface Rebates extends JsonObject {
  RebateLabel?: string;
  SaleItemRebate?: SaleItemRebate[];
  TotalRebate?: number;
}

export interface SaleItemRebate extends JsonObject {
  ItemID: number;
  ProductCode: number;
  EanUpc?: number;
  ItemAmount?: number;
  Quantity?: string;
  RebateLabel?: string;
  UnitOfMeasure?: string;
}

export interface StoredValueData extends JsonObject {
  StoredValueTransactionType: StoredValueTransactionType;
  Currency?: string;
  EanUpc?: number;
  ItemAmount?: number;
  OriginalPOITransaction?: OriginalPOITransaction;
  ProductCode?: number;
  StoredValueAccountID?: StoredValueAccountID;
  StoredValueProvider?: string;
}

export interface StoredValueResult extends JsonObject {
  StoredValueTransactionType: StoredValueTransactionType;
  Currency?: string;
  EanUpc?: number;
  HostTransactionID?: TransactionIDType;
  ItemAmount?: number;
  ProductCode?: number;
  StoredValueAccountStatus?: StoredValueAccountStatus;
}

export interface StoredValueAccountStatus extends JsonObject {
  StoredValueAccountID: StoredValueAccountID;
  CurrentBalance?: number;
}

export interface HostStatus extends JsonObject {
  AcquirerID: number;
  IsReachableFlag?: boolean;
}

export interface CashHandlingDevice extends JsonObject {
  CashHandlingOKFlag: boolean;
  Currency: string;
  CoinsOrBills: CoinsOrBills[];
}

export interface CoinsOrBills extends JsonObject {
  UnitValue: number;
  Number: number;
}

export interface POIStatus extends JsonObject {
  GlobalStatus: GlobalStatus;
  CardReaderOKFlag?: boolean;
  CashHandlingDevice?: CashHandlingDevice[];
  CommunicationOKFlag?: boolean;
  FraudPreventionFlag?: boolean;
  PEDOKFlag?: boolean;
  PrinterStatus?: "NoPaper" | "OK" | "OutOfOrder" | "PaperJam" | "PaperLow";
  SecurityOKFlag?: boolean;
}

export interface POISoftware extends JsonObject {
  ManufacturerID: string;
  ApplicationName: string;
  SoftwareVersion: string;
  CertificationCode: string;
}

export interface POIProfile extends JsonObject {
  GenericProfile?: "Basic" | "Extended" | "Standard";
  ServiceProfiles?: string[];
}

export interface POITerminalData extends JsonObject {
  TerminalEnvironment: TerminalEnvironment;
  POICapabilities: string[];
  POISerialNumber: string;
  POIProfile?: POIProfile;
}

export interface POISystemData extends JsonObject {
  DateTime: string;
  POISoftware: POISoftware;
  POIStatus?: POIStatus;
  POITerminalData?: POITerminalData;
}

export interface SaleSoftware extends JsonObject {
  ManufacturerID: string;
  ApplicationName: string;
  SoftwareVersion: string;
  CertificationCode: string;
}

export interface PaymentTotals extends JsonObject {
  TransactionType: string;
  TransactionCount: number;
  TransactionAmount: number;
}

export interface LoyaltyTotals extends JsonObject {
  TransactionType: string;
  TransactionCount: number;
  TransactionAmount: number;
}

export interface TransactionTotals extends JsonObject {
  PaymentInstrumentType: PaymentInstrumentType;
  AcquirerID?: number;
  CardBrand?: string;
  HostReconciliationID?: string;
  LoyaltyCurrency?: string;
  LoyaltyTotals?: LoyaltyTotals[];
  LoyaltyUnit?: "Monetary" | "Point";
  OperatorID?: string;
  POIID?: string;
  PaymentCurrency?: string;
  PaymentTotals?: PaymentTotals[];
  SaleID?: string;
  ShiftNumber?: string;
  TotalsGroupID?: string;
}

export interface TotalFilter extends JsonObject {
  OperatorID?: string;
  POIID?: string;
  SaleID?: string;
  ShiftNumber?: string;
  TotalsGroupID?: string;
}

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export interface AdminRequest extends JsonObject {
  ServiceIdentification?: string;
}

export interface BalanceInquiryRequest extends JsonObject {
  PaymentAccountReq?: JsonObject;
  LoyaltyAccountReq?: JsonObject;
}

export interface CardAcquisitionTransaction extends JsonObject {
  AllowedLoyaltyBrand?: string[];
  AllowedPaymentBrand?: string[];
  CashBackFlag?: boolean;
  CustomerLanguage?: string;
  ForceCustomerSelectionFlag?: boolean;
  ForceEntryMode?: string[];
  LoyaltyHandling?: "Allowed" | "Forbidden" | "Processed" | "Proposed" | "Required";
  PaymentType?: PaymentType;
  TotalAmount?: number;
}

export interface CardAcquisitionRequest extends JsonObject {
  SaleData: SaleData;
  CardAcquisitionTransaction: CardAcquisitionTransaction;
}

export interface CardReaderAPDURequest extends JsonObject {
  APDUClass: string;
  APDUInstruction: string;
  APDUPar1: string;
  APDUPar2: string;
  APDUData?: string;
  APDUExpectedLength?: string;
}

export interface DiagnosisRequest extends JsonObject {
  AcquirerID?: number[];
  HostDiagnosisFlag?: boolean;
  POIID?: string;
}

export interface DisplayRequest extends JsonObject {
  DisplayOutput: DisplayOutput[];
}

export interface EnableServiceRequest extends JsonObject {
  TransactionAction: TransactionAction;
  DisplayOutput?: DisplayOutput;
  ServicesEnabled?: ServicesEnabled[];
}

export interface GetTotalsRequest extends JsonObject {
  TotalDetails?: Array<"OperatorID" | "POIID" | "SaleID" | "ShiftNumber" | "TotalsGroupID">;
  TotalFilter?: TotalFilter;
}

export interface InputData extends JsonObject {
  Device: Device;
  InfoQualify: InfoQualify;
  InputCommand: InputCommand;
  BeepKeyFlag?: boolean;
  DefaultInputString?: string;
  DefaultLayoutString?: string;
  DisableCancelFlag?: boolean;
  DisableCorrectFlag?: boolean;
  DisableValidFlag?: boolean;
  FromRightToLeftFlag?: boolean;
  GlobalCorrectionFlag?: boolean;
  ImmediateResponseFlag?: boolean;
  MaskCharactersFlag?: boolean;
  MaxDecimalLength?: number;
  MaxInputTime?: number;
  MaxLength?: number;
  MenuBackFlag?: boolean;
  MinLength?: number;
  NotifyCardInputFlag?: boolean;
  StringMask?: string;
  WaitUserValidationFlag?: boolean;
}

export interface InputRequest extends JsonObject {
  InputData: InputData;
  DisplayOutput?: DisplayOutput;
}

export interface LoginRequest extends JsonObject {
  DateTime: string;
  SaleSoftware: SaleSoftware;
  OperatorLanguage: string;
  CustomerOrderReq?: Array<"Both" | "Closed" | "Open">;
  OperatorID?: string;
  POISerialNumber?: string;
  SaleTerminalData?: SaleTerminalData;
  ShiftNumber?: string;
  TokenRequestedType?: "Customer" | "Transaction";
  TrainingModeFlag?: boolean;
}

export interface LogoutRequest extends JsonObject {
  MaintenanceAllowed?: boolean;
}

export interface LoyaltyTransaction extends JsonObject {
  LoyaltyTransactionType: LoyaltyTransactionType;
  Currency?: string;
  OriginalPOITransaction?: OriginalPOITransaction;
  SaleItem?: SaleItem[];
  TotalAmount?: number;
  TransactionConditions?: TransactionConditions;
}

export interface LoyaltyRequest extends JsonObject {
  SaleData: SaleData;
  LoyaltyTransaction: LoyaltyTransaction;
  LoyaltyData: LoyaltyData;
}

export interface PaymentData extends JsonObject {
  CardAcquisitionReference?: TransactionIDType;
  CustomerOrder?: CustomerOrder;
  Instalment?: Instalment;
  PaymentInstrumentData?: PaymentInstrumentData;
  PaymentType?: PaymentType;
  RequestedValidityDate?: string;
  SplitPaymentFlag?: boolean;
}

export interface PaymentTransaction extends JsonObject {
  AmountsReq: AmountsReq;
  OriginalPOITransaction?: OriginalPOITransaction;
  SaleItem?: SaleItem[];
  TransactionConditions?: TransactionConditions;
}

export interface PaymentRequest extends JsonObject {
  SaleData: SaleData;
  PaymentTransaction: PaymentTransaction;
  PaymentData?: PaymentData;
  LoyaltyData?: LoyaltyData[];
}

export interface PrintOutput extends JsonObject {
  DocumentQualifier: DocumentQualifier;
  ResponseMode: "Immediate" | "NotRequired" | "PrintEnd" | "SoundEnd";
  OutputContent: OutputContent;
  IntegratedPrintFlag?: boolean;
  RequiredSignatureFlag?: boolean;
}

export interface PrintRequest extends JsonObject {
  PrintOutput: PrintOutput;
}

export interface ReconciliationRequest extends JsonObject {
  ReconciliationType: ReconciliationType;
  AcquirerID?: number[];
  POIReconciliationID?: number;
}

export interface ReversalRequest extends JsonObject {
  OriginalPOITransaction: OriginalPOITransaction;
  ReversalReason: ReversalReason;
  CustomerOrder?: CustomerOrder;
  ReversedAmount?: number;
  SaleData?: SaleData;
}

export interface StoredValueRequest extends JsonObject {
  SaleData: SaleData;
  StoredValueData: StoredValueData[];
  CustomerLanguage?: string;
}

export interface TransactionStatusRequest extends JsonObject {
  DocumentQualifier?: DocumentQualifier[];
  MessageReference?: MessageReference;
  ReceiptReprintFlag?: boolean;
}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export interface AdminResponse extends JsonObject {
  Response: Response;
}

export interface BalanceInquiryResponse extends JsonObject {
  Response: Response;
  LoyaltyAccountStatus?: JsonObject;
  PaymentAccountStatus?: JsonObject;
  PaymentReceipt?: PaymentReceipt[];
}

export interface CardAcquisitionResponse extends JsonObject {
  Response: Response;
  SaleData: SaleData;
  POIData: POIData;
  CustomerLanguage?: string;
  LoyaltyAccount?: LoyaltyAccount[];
  PaymentBrand?: string[];
  PaymentInstrumentData?: PaymentInstrumentData;
}

export interface CardReaderAPDUResponse extends JsonObject {
  Response: Response;
  CardStatusWords: string;
  APDUData?: string;
}

export interface DiagnosisResponse extends JsonObject {
  Response: Response;
  HostStatus?: HostStatus[];
  LoggedSaleID?: string[];
  POIStatus?: POIStatus;
}

export interface DisplayResponse extends JsonObject {
  OutputResult: OutputResult[];
}

export interface EnableServiceResponse extends JsonObject {
  Response: Response;
}

export interface GetTotalsResponse extends JsonObject {
  Response: Response;
  POIReconciliationID: number;
  TransactionTotals?: TransactionTotals[];
}

export interface InputResult extends JsonObject {
  Device: Device;
  InfoQualify: InfoQualify;
  Response: Response;
  Input?: JsonObject;
}

export interface InputResponse extends JsonObject {
  InputResult: InputResult;
  OutputResult?: OutputResult;
}

export interface LoginResponse extends JsonObject {
  Response: Response;
  CustomerOrderStatus?: boolean;
  POISystemData?: POISystemData;
  TokenRequestStatus?: boolean;
}

export interface LogoutResponse extends JsonObject {
  Response: Response;
}

export interface LoyaltyResponse extends JsonObject {
  Response: Response;
  SaleData: SaleData;
  POIData: POIData;
  LoyaltyResult?: LoyaltyResult[];
  PaymentReceipt?: PaymentReceipt[];
}

export interface PaymentResult extends JsonObject {
  AmountsResp?: AmountsResp;
  AuthenticationMethod?: string[];
  CapturedSignature?: CapturedSignature;
  CurrencyConversion?: CurrencyConversion[];
  CustomerLanguage?: string;
  Instalment?: Instalment;
  MerchantOverrideFlag?: boolean;
  OnlineFlag?: boolean;
  PaymentAcquirerData?: PaymentAcquirerData;
  PaymentInstrumentData?: PaymentInstrumentData;
  PaymentType?: PaymentType;
  ProtectedSignature?: string;
  ValidityDate?: string;
}

export interface PaymentResponse extends JsonObject {
  Response: Response;
  SaleData: SaleData;
  POIData: POIData;
  CustomerOrder?: CustomerOrder[];
  LoyaltyResult?: LoyaltyResult[];
  PaymentReceipt?: PaymentReceipt[];
  PaymentResult?: PaymentResult;
}

export interface PrintResponse extends JsonObject {
  DocumentQualifier: DocumentQualifier;
  Response: Response;
}

export interface ReconciliationResponse extends JsonObject {
  Response: Response;
  ReconciliationType: ReconciliationType;
  POIReconciliationID?: number;
  TransactionTotals?: TransactionTotals[];
}

export interface ReversalResponse extends JsonObject {
  Response: Response;
  CustomerOrder?: CustomerOrder[];
  OriginalPOITransaction?: OriginalPOITransaction;
  POIData?: POIData;
  PaymentReceipt?: PaymentReceipt[];
  ReversedAmount?: number;
}

export interface StoredValueResponse extends JsonObject {
  Response: Response;
  SaleData: SaleData;
  POIData: POIData;
  PaymentReceipt?: PaymentReceipt[];
  StoredValueResult?: StoredValueResult[];
}

export interface RepeatedMessageResponse extends JsonObject {
  MessageHeader: MessageHeader;
  RepeatedResponseMessageBody: JsonObject;
}

export interface TransactionStatusResponse extends JsonObject {
  Response: Response;
  MessageReference?: MessageReference;
  RepeatedMessageResponse?: RepeatedMessageResponse;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/admin", operationId: "post-admin" },
  { method: "POST", path: "/balanceinquiry", operationId: "post-balanceinquiry" },
  { method: "POST", path: "/cardacquisition", operationId: "post-cardacquisition" },
  { method: "POST", path: "/cardreaderapdu", operationId: "post-cardreaderapdu" },
  { method: "POST", path: "/diagnosis", operationId: "post-diagnosis" },
  { method: "POST", path: "/display", operationId: "post-display" },
  { method: "POST", path: "/enableservice", operationId: "post-enableservice" },
  { method: "POST", path: "/gettotals", operationId: "post-gettotals" },
  { method: "POST", path: "/input", operationId: "post-input" },
  { method: "POST", path: "/login", operationId: "post-login" },
  { method: "POST", path: "/logout", operationId: "post-logout" },
  { method: "POST", path: "/loyalty", operationId: "post-loyalty" },
  { method: "POST", path: "/payment", operationId: "post-payment" },
  { method: "POST", path: "/print", operationId: "post-print" },
  { method: "POST", path: "/reconciliation", operationId: "post-reconciliation" },
  { method: "POST", path: "/reversal", operationId: "post-reversal" },
  { method: "POST", path: "/storedvalue", operationId: "post-storedvalue" },
  { method: "POST", path: "/transactionstatus", operationId: "post-transactionstatus" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Adyen Terminal API v1.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * one place so each endpoint method stays a one-liner. Hostile input is
 * rejected up front: headers are checked for injection, paths are normalized
 * against the configured origin, and payloads are bounded and pollution-free.
 */
export class TerminalApiClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: TerminalApiClientConfig = {}) {
    const rawBase = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.baseUrl = assertSafeBaseUrl(rawBase).toString().replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...sanitizeHeaders(config.headers ?? {}),
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveUrl(this.baseUrl, path);
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const safePath = resolveUrl(this.baseUrl, path).slice(this.baseUrl.length) || "/";
    const url = this.buildUrl(path);
    const payload = JSON.stringify(sanitizeJson(body));
    const extraHeaders = sanitizeHeaders(options?.headers ?? {});
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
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
        const detail = summarizeBody(parsed);
        throw new TerminalApiError(
          `HTTP ${response.status} for ${method} ${safePath}${detail ? `: ${detail}` : ""}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof TerminalApiError || error instanceof SecurityError) {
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

  admin(body: AdminRequest, options?: RequestOptions): Promise<AdminResponse> {
    return this.request<AdminResponse>("POST", "/admin", body, options);
  }

  balanceInquiry(
    body: BalanceInquiryRequest,
    options?: RequestOptions
  ): Promise<BalanceInquiryResponse> {
    return this.request<BalanceInquiryResponse>("POST", "/balanceinquiry", body, options);
  }

  cardAcquisition(
    body: CardAcquisitionRequest,
    options?: RequestOptions
  ): Promise<CardAcquisitionResponse> {
    return this.request<CardAcquisitionResponse>("POST", "/cardacquisition", body, options);
  }

  cardReaderAPDU(
    body: CardReaderAPDURequest,
    options?: RequestOptions
  ): Promise<CardReaderAPDUResponse> {
    return this.request<CardReaderAPDUResponse>("POST", "/cardreaderapdu", body, options);
  }

  diagnosis(body: DiagnosisRequest, options?: RequestOptions): Promise<DiagnosisResponse> {
    return this.request<DiagnosisResponse>("POST", "/diagnosis", body, options);
  }

  display(body: DisplayRequest, options?: RequestOptions): Promise<DisplayResponse> {
    return this.request<DisplayResponse>("POST", "/display", body, options);
  }

  enableService(
    body: EnableServiceRequest,
    options?: RequestOptions
  ): Promise<EnableServiceResponse> {
    return this.request<EnableServiceResponse>("POST", "/enableservice", body, options);
  }

  getTotals(body: GetTotalsRequest, options?: RequestOptions): Promise<GetTotalsResponse> {
    return this.request<GetTotalsResponse>("POST", "/gettotals", body, options);
  }

  input(body: InputRequest, options?: RequestOptions): Promise<InputResponse> {
    return this.request<InputResponse>("POST", "/input", body, options);
  }

  login(body: LoginRequest, options?: RequestOptions): Promise<LoginResponse> {
    return this.request<LoginResponse>("POST", "/login", body, options);
  }

  logout(body: LogoutRequest, options?: RequestOptions): Promise<LogoutResponse> {
    return this.request<LogoutResponse>("POST", "/logout", body, options);
  }

  loyalty(body: LoyaltyRequest, options?: RequestOptions): Promise<LoyaltyResponse> {
    return this.request<LoyaltyResponse>("POST", "/loyalty", body, options);
  }

  payment(body: PaymentRequest, options?: RequestOptions): Promise<PaymentResponse> {
    return this.request<PaymentResponse>("POST", "/payment", body, options);
  }

  print(body: PrintRequest, options?: RequestOptions): Promise<PrintResponse> {
    return this.request<PrintResponse>("POST", "/print", body, options);
  }

  reconciliation(
    body: ReconciliationRequest,
    options?: RequestOptions
  ): Promise<ReconciliationResponse> {
    return this.request<ReconciliationResponse>("POST", "/reconciliation", body, options);
  }

  reversal(body: ReversalRequest, options?: RequestOptions): Promise<ReversalResponse> {
    return this.request<ReversalResponse>("POST", "/reversal", body, options);
  }

  storedValue(body: StoredValueRequest, options?: RequestOptions): Promise<StoredValueResponse> {
    return this.request<StoredValueResponse>("POST", "/storedvalue", body, options);
  }

  transactionStatus(
    body: TransactionStatusRequest,
    options?: RequestOptions
  ): Promise<TransactionStatusResponse> {
    return this.request<TransactionStatusResponse>("POST", "/transactionstatus", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: TerminalApiClientConfig = {}): TerminalApiClient {
  return new TerminalApiClient(config);
}
