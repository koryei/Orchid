/**
 * Strict, bounded Zod schemas for the Adyen Terminal API (v1) MCP tools.
 *
 * Every schema treats input as hostile: strings, lists and numbers are bounded
 * so a payload can never make validation expensive, and no schema echoes a
 * rejected value in its message.
 */
import { z } from "zod";

/** Longest free-text string accepted by any schema. */
const MAX_TEXT_LENGTH = 4096;

/** Longest list accepted by any schema. */
const MAX_LIST_LENGTH = 256;

/** Bounded free text: caps the work a hostile string can cause. */
const textSchema = z.string().max(MAX_TEXT_LENGTH);

/** Bounded list: caps the work a hostile array can cause. */
function listSchema<T extends z.ZodTypeAny>(item: T): z.ZodArray<T> {
  return z.array(item).max(MAX_LIST_LENGTH);
}

const currencySchema = z
  .string()
  .regex(/^[A-Z]{3}$/)
  .describe("ISO 4217 three-letter currency code, for example EUR.");

const languageSchema = z.string().regex(/^[a-z]{2}$/).describe("ISO 639-1 lowercase language code.");

const amountSchema = z.number().min(0).max(99999999.999999);

const transactionIdSchema = z.object({
  TransactionID: z.string().min(1).max(64).describe("Unique identification of the transaction."),
  TimeStamp: z.string().min(1).max(64).describe("ISO 8601 date-time of the transaction."),
});

const saleTerminalDataSchema = z.object({
  TotalsGroupID: z.string().min(1).max(16).optional(),
});

const saleToIssuerDataSchema = z.object({
  StatementReference: z.string().min(1).max(256).optional(),
});

const saleDataSchema = z.object({
  SaleTransactionID: transactionIdSchema,
  OperatorID: z.string().min(1).max(64).optional(),
  OperatorLanguage: languageSchema.optional(),
  SaleReferenceID: z.string().min(1).max(64).optional(),
  SaleToAcquirerData: textSchema.optional(),
  SaleToPOIData: textSchema.optional(),
  CustomerOrderID: z.string().min(1).max(64).optional(),
  CustomerOrderReq: listSchema(z.enum(["Both", "Closed", "Open"])).optional(),
  ShiftNumber: z.string().min(1).max(16).optional(),
  TokenRequestedType: z.enum(["Customer", "Transaction"]).optional(),
  SaleTerminalData: saleTerminalDataSchema.optional(),
  SaleToIssuerData: saleToIssuerDataSchema.optional(),
});

const amountsReqSchema = z.object({
  Currency: currencySchema,
  RequestedAmount: amountSchema,
  CashBackAmount: amountSchema.optional(),
  MaximumCashBackAmount: amountSchema.optional(),
  MinimumAmountToDeliver: amountSchema.optional(),
  MinimumSplitAmount: amountSchema.optional(),
  PaidAmount: amountSchema.optional(),
  TipAmount: amountSchema.optional(),
});

const paymentTypeSchema = z.enum([
  "CashAdvance",
  "CashDeposit",
  "Completion",
  "FirstReservation",
  "Instalment",
  "IssuerInstalment",
  "Normal",
  "OneTimeReservation",
  "PaidOut",
  "Recurring",
  "Refund",
  "UpdateReservation",
]);

const entryModeSchema = z.enum([
  "Contactless",
  "File",
  "ICC",
  "Keyed",
  "MagStripe",
  "Manual",
  "Mobile",
  "RFID",
  "Scanned",
  "SynchronousICC",
  "Tapped",
]);

const forceEntryModeSchema = z.enum([
  "CheckReader",
  "Contactless",
  "File",
  "ICC",
  "Keyed",
  "MagStripe",
  "Manual",
  "RFID",
  "Scanned",
  "SynchronousICC",
  "Tapped",
]);

const loyaltyHandlingSchema = z.enum(["Allowed", "Forbidden", "Processed", "Proposed", "Required"]);

const loyaltyUnitSchema = z.enum(["Monetary", "Point"]);

const identificationTypeSchema = z.enum([
  "AccountNumber",
  "BarCode",
  "ISOTrack2",
  "PAN",
  "PhoneNumber",
]);

const loyaltyAccountIdSchema = z.object({
  EntryMode: listSchema(entryModeSchema).min(1),
  IdentificationType: identificationTypeSchema,
  LoyaltyID: z.string().min(1).max(64),
  IdentificationSupport: z.enum(["HybridCard", "LinkedCard", "LoyaltyCard", "NoCard"]).optional(),
});

const loyaltyAmountSchema = z.object({
  AmountValue: amountSchema,
  Currency: currencySchema.optional(),
  LoyaltyUnit: loyaltyUnitSchema.optional(),
});

const loyaltyDataSchema = z.object({
  CardAcquisitionReference: transactionIdSchema.optional(),
  LoyaltyAccountID: loyaltyAccountIdSchema.optional(),
  LoyaltyAmount: loyaltyAmountSchema.optional(),
});

const trackDataSchema = z.object({
  TrackValue: z.string().min(1).max(104),
  TrackFormat: z.enum(["AAMVA", "ISO"]).optional(),
  TrackNumb: z.number().int().min(1).max(3).optional(),
});

const sensitiveCardDataSchema = z.object({
  PAN: z.number().int().min(8).max(28).optional(),
  CardSeqNumb: z.number().int().min(2).max(3).optional(),
  ExpiryDate: z.number().int().min(4).max(4).optional(),
  TrackData: listSchema(trackDataSchema).optional(),
});

const geolocationSchema = z.object({
  GeographicCoordinates: z
    .object({ Latitude: z.string().min(1).max(32), Longitude: z.string().min(1).max(32) })
    .optional(),
  UTMCoordinates: z
    .object({
      UTMZone: z.string().min(1).max(8),
      UTMEastward: z.string().min(1).max(32),
      UTMNorthward: z.string().min(1).max(32),
    })
    .optional(),
});

const storedValueAccountIdSchema = z.object({
  StoredValueAccountType: z.enum(["GiftCard", "Other", "PhoneCard"]),
  EntryMode: listSchema(entryModeSchema).min(1),
  IdentificationType: identificationTypeSchema,
  StoredValueID: z.string().min(1).max(64),
  ExpiryDate: z.number().int().min(4).max(4).optional(),
  OwnerName: z.string().min(1).max(128).optional(),
  StoredValueProvider: z.string().min(1).max(64).optional(),
});

const paymentInstrumentDataSchema = z.object({
  PaymentInstrumentType: z.enum(["Card", "Cash", "Check", "Mobile", "StoredValue"]),
  CardData: z
    .object({
      PaymentBrand: z.string().min(1).max(64).optional(),
      MaskedPan: z.string().min(1).max(32).optional(),
      PaymentAccountRef: z.string().min(1).max(64).optional(),
      EntryMode: listSchema(entryModeSchema).optional(),
      ProtectedCardData: textSchema.optional(),
      AllowedProductCode: listSchema(z.number().int().min(1).max(20)).optional(),
      CardCountryCode: z.number().int().min(3).max(3).optional(),
      SensitiveCardData: sensitiveCardDataSchema.optional(),
      PaymentToken: z
        .object({
          TokenRequestedType: z.enum(["Customer", "Transaction"]),
          TokenValue: z.string().min(1).max(512),
          ExpiryDateTime: z.string().min(1).max(64).optional(),
        })
        .optional(),
    })
    .optional(),
  CheckData: z
    .object({
      AccountNumber: z.string().min(1).max(64).optional(),
      BankID: z.string().min(1).max(64).optional(),
      CheckCardNumber: z.string().min(1).max(64).optional(),
      CheckNumber: z.string().min(1).max(64).optional(),
      Country: currencySchema.optional(),
      TrackData: trackDataSchema.optional(),
      TypeCode: z.enum(["Company", "Personal"]).optional(),
    })
    .optional(),
  MobileData: z
    .object({
      MaskedMSISDN: z.number().int().optional(),
      MobileCountryCode: z.number().int().min(3).max(3).optional(),
      MobileNetworkCode: z.number().int().min(2).max(3).optional(),
      ProtectedMobileData: textSchema.optional(),
      Geolocation: geolocationSchema.optional(),
      SensitiveMobileData: z
        .object({
          MSISDN: z.number().int(),
          IMEI: z.number().int().optional(),
          ISMI: z.number().int().optional(),
        })
        .optional(),
    })
    .optional(),
  ProtectedCardData: textSchema.optional(),
  StoredValueAccountID: storedValueAccountIdSchema.optional(),
});

const originalPoiTransactionSchema = z.object({
  POITransactionID: transactionIdSchema.optional(),
  HostTransactionID: transactionIdSchema.optional(),
  AcquirerID: z.number().int().optional(),
  AmountValue: amountSchema.optional(),
  ApprovalCode: z.string().min(1).max(32).optional(),
  CustomerLanguage: languageSchema.optional(),
  POIID: z.string().min(1).max(32).optional(),
  SaleID: z.string().min(1).max(32).optional(),
  ReuseCardDataFlag: z.boolean().optional(),
});

const saleItemSchema = z.object({
  ItemID: z.number().int(),
  ProductCode: z.number().int().min(1).max(20),
  ItemAmount: amountSchema,
  AdditionalProductInfo: z.string().min(1).max(256).optional(),
  EanUpc: z.number().int().optional(),
  ProductLabel: z.string().min(1).max(256).optional(),
  Quantity: z.string().min(1).max(32).optional(),
  SaleChannel: z.number().int().optional(),
  TaxCode: z.number().int().optional(),
  UnitOfMeasure: z
    .enum([
      "Case",
      "Centilitre",
      "Centimetre",
      "Foot",
      "Gram",
      "Inch",
      "Kilogram",
      "Kilometre",
      "Litre",
      "Meter",
      "Mile",
      "Other",
      "Ounce",
      "Pint",
      "Pound",
      "Quart",
      "UKGallon",
      "USGallon",
      "Yard",
    ])
    .optional(),
  UnitPrice: amountSchema.optional(),
});

const transactionConditionsSchema = z.object({
  AcquirerID: listSchema(z.number().int()).optional(),
  AllowedLoyaltyBrand: listSchema(z.string().min(1).max(64)).optional(),
  AllowedPaymentBrand: listSchema(z.string().min(1).max(64)).optional(),
  CustomerLanguage: languageSchema.optional(),
  DebitPreferredFlag: z.boolean().optional(),
  ForceEntryMode: listSchema(forceEntryModeSchema).optional(),
  ForceOnlineFlag: z.boolean().optional(),
  LoyaltyHandling: loyaltyHandlingSchema.optional(),
  MerchantCategoryCode: z.string().min(3).max(4).optional(),
});

const outputTextSchema = z.object({
  Text: textSchema,
  Alignment: z.enum(["Centred", "Justified", "Left", "Right"]).optional(),
  CharacterHeight: z.enum(["DoubleHeight", "HalfHeight", "SingleHeight"]).optional(),
  CharacterStyle: z.enum(["Bold", "Italic", "Normal", "Underline"]).optional(),
  CharacterWidth: z.enum(["DoubleWidth", "SingleWidth"]).optional(),
  CharacterSet: z.number().int().optional(),
  Color: z
    .enum(["Black", "Blue", "Cyan", "Green", "Magenta", "Red", "White", "Yellow"])
    .optional(),
  EndOfLineFlag: z.boolean().optional(),
  Font: z.string().min(1).max(64).optional(),
  StartColumn: z.number().int().min(1).max(500).optional(),
  StartRow: z.number().int().min(1).max(500).optional(),
});

const predefinedContentSchema = z.object({
  ReferenceID: z.string().min(1).max(64),
  Language: languageSchema.optional(),
});

const outputContentSchema = z.object({
  OutputFormat: z.enum(["BarCode", "MessageRef", "Text", "XHTML"]),
  OutputText: listSchema(outputTextSchema).optional(),
  OutputXHTML: textSchema.optional(),
  OutputBarcode: z
    .object({
      BarcodeValue: z.string().min(1).max(256),
      BarcodeType: z
        .enum(["Code128", "Code25", "EAN13", "EAN8", "PDF417", "QRCode", "UPCA"])
        .optional(),
    })
    .optional(),
  PredefinedContent: predefinedContentSchema.optional(),
});

const menuEntrySchema = z.object({
  OutputFormat: z.enum(["BarCode", "MessageRef", "Text", "XHTML"]),
  OutputText: listSchema(outputTextSchema).optional(),
  OutputXHTML: textSchema.optional(),
  PredefinedContent: predefinedContentSchema.optional(),
  MenuEntryTag: z.enum(["NonSelectable", "NonSelectableSubMenu", "Selectable", "SubMenu"]).optional(),
  DefaultSelectedFlag: z.boolean().optional(),
});

const deviceSchema = z.enum(["CashierDisplay", "CashierInput", "CustomerDisplay", "CustomerInput"]);

const infoQualifySchema = z.enum([
  "CustomerAssistance",
  "Display",
  "Document",
  "Error",
  "Input",
  "POIReplication",
  "Receipt",
  "Sound",
  "Status",
  "Voucher",
]);

const displayOutputSchema = z.object({
  Device: deviceSchema,
  InfoQualify: infoQualifySchema,
  OutputContent: outputContentSchema,
  ResponseRequiredFlag: z.boolean().optional(),
  MinimumDisplayTime: z.number().int().min(0).max(999).optional(),
  MenuEntry: listSchema(menuEntrySchema).optional(),
  OutputSignature: textSchema.optional(),
});

const documentQualifierSchema = z.enum([
  "CashierReceipt",
  "CustomerReceipt",
  "Document",
  "Journal",
  "SaleReceipt",
  "Voucher",
]);

const customerOrderSchema = z.object({
  SaleReferenceID: z.string().min(1).max(64),
  StartDate: z.string().min(1).max(64),
  ForecastedAmount: amountSchema,
  CurrentAmount: amountSchema,
  AccessedBy: z.string().min(1).max(64).optional(),
  AdditionalInformation: z.string().min(1).max(256).optional(),
  Currency: currencySchema.optional(),
  CustomerOrderID: z.string().min(1).max(64).optional(),
  EndDate: z.string().min(1).max(64).optional(),
  OpenOrderState: z.boolean().optional(),
});

const messageReferenceSchema = z.object({
  MessageCategory: z
    .enum([
      "Abort",
      "Admin",
      "BalanceInquiry",
      "CardAcquisition",
      "CardReaderAPDU",
      "Diagnosis",
      "Display",
      "EnableService",
      "Event",
      "GetTotals",
      "Input",
      "InputUpdate",
      "Login",
      "Logout",
      "Loyalty",
      "Payment",
      "Print",
      "Reconciliation",
      "Reversal",
      "StoredValue",
      "TransactionStatus",
    ])
    .optional(),
  SaleID: z.string().min(1).max(32).optional(),
  POIID: z.string().min(1).max(32).optional(),
  ServiceID: z.string().min(1).max(10).optional(),
  DeviceID: z.string().min(1).max(10).optional(),
});

const saleSoftwareSchema = z.object({
  ManufacturerID: z.string().min(1).max(64),
  ApplicationName: z.string().min(1).max(64),
  SoftwareVersion: z.string().min(1).max(32),
  CertificationCode: z.string().min(1).max(64),
});

export {
  amountSchema,
  amountsReqSchema,
  currencySchema,
  customerOrderSchema,
  deviceSchema,
  displayOutputSchema,
  documentQualifierSchema,
  entryModeSchema,
  forceEntryModeSchema,
  identificationTypeSchema,
  infoQualifySchema,
  languageSchema,
  listSchema,
  loyaltyAccountIdSchema,
  loyaltyDataSchema,
  loyaltyHandlingSchema,
  messageReferenceSchema,
  outputContentSchema,
  paymentInstrumentDataSchema,
  paymentTypeSchema,
  saleDataSchema,
  saleItemSchema,
  saleSoftwareSchema,
  saleTerminalDataSchema,
  storedValueAccountIdSchema,
  textSchema,
  trackDataSchema,
  transactionConditionsSchema,
  transactionIdSchema,
  originalPoiTransactionSchema,
};
