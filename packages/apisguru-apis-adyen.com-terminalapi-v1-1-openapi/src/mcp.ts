/**
 * Semantic MCP server for the Adyen Terminal API (v1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  TerminalApiClient,
  type CardAcquisitionRequest,
  type JsonObject,
  type LoyaltyRequest,
  type PaymentRequest,
  type StoredValueRequest,
} from "./client";

const currencySchema = z
  .string()
  .regex(/^[A-Z]{3}$/)
  .describe("ISO 4217 three-letter currency code, for example EUR.");

const languageSchema = z.string().regex(/^[a-z]{2}$/).describe("ISO 639-1 lowercase language code.");

const amountSchema = z.number().min(0).max(99999999.999999);

const transactionIdSchema = z.object({
  TransactionID: z.string().min(1).describe("Unique identification of the transaction."),
  TimeStamp: z.string().min(1).describe("ISO 8601 date-time of the transaction."),
});

const saleTerminalDataSchema = z.object({
  TotalsGroupID: z.string().min(1).max(16).optional(),
});

const saleToIssuerDataSchema = z.object({
  StatementReference: z.string().min(1).optional(),
});

const saleDataSchema = z.object({
  SaleTransactionID: transactionIdSchema,
  OperatorID: z.string().min(1).optional(),
  OperatorLanguage: languageSchema.optional(),
  SaleReferenceID: z.string().min(1).optional(),
  SaleToAcquirerData: z.string().min(1).optional(),
  SaleToPOIData: z.string().min(1).optional(),
  CustomerOrderID: z.string().min(1).optional(),
  CustomerOrderReq: z.array(z.enum(["Both", "Closed", "Open"])).optional(),
  ShiftNumber: z.string().min(1).optional(),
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
  EntryMode: z.array(entryModeSchema).min(1),
  IdentificationType: identificationTypeSchema,
  LoyaltyID: z.string().min(1),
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
  TrackData: z.array(trackDataSchema).optional(),
});

const geolocationSchema = z.object({
  GeographicCoordinates: z
    .object({ Latitude: z.string().min(1), Longitude: z.string().min(1) })
    .optional(),
  UTMCoordinates: z
    .object({
      UTMZone: z.string().min(1),
      UTMEastward: z.string().min(1),
      UTMNorthward: z.string().min(1),
    })
    .optional(),
});

const storedValueAccountIdSchema = z.object({
  StoredValueAccountType: z.enum(["GiftCard", "Other", "PhoneCard"]),
  EntryMode: z.array(entryModeSchema).min(1),
  IdentificationType: identificationTypeSchema,
  StoredValueID: z.string().min(1),
  ExpiryDate: z.number().int().min(4).max(4).optional(),
  OwnerName: z.string().min(1).optional(),
  StoredValueProvider: z.string().min(1).optional(),
});

const paymentInstrumentDataSchema = z.object({
  PaymentInstrumentType: z.enum(["Card", "Cash", "Check", "Mobile", "StoredValue"]),
  CardData: z
    .object({
      PaymentBrand: z.string().min(1).optional(),
      MaskedPan: z.string().min(1).optional(),
      PaymentAccountRef: z.string().min(1).optional(),
      EntryMode: z.array(entryModeSchema).optional(),
      ProtectedCardData: z.string().min(1).optional(),
      AllowedProductCode: z.array(z.number().int().min(1).max(20)).optional(),
      CardCountryCode: z.number().int().min(3).max(3).optional(),
      SensitiveCardData: sensitiveCardDataSchema.optional(),
      PaymentToken: z
        .object({
          TokenRequestedType: z.enum(["Customer", "Transaction"]),
          TokenValue: z.string().min(1),
          ExpiryDateTime: z.string().min(1).optional(),
        })
        .optional(),
    })
    .optional(),
  CheckData: z
    .object({
      AccountNumber: z.string().min(1).optional(),
      BankID: z.string().min(1).optional(),
      CheckCardNumber: z.string().min(1).optional(),
      CheckNumber: z.string().min(1).optional(),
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
      ProtectedMobileData: z.string().min(1).optional(),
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
  ProtectedCardData: z.string().min(1).optional(),
  StoredValueAccountID: storedValueAccountIdSchema.optional(),
});

const originalPoiTransactionSchema = z.object({
  POITransactionID: transactionIdSchema.optional(),
  HostTransactionID: transactionIdSchema.optional(),
  AcquirerID: z.number().int().optional(),
  AmountValue: amountSchema.optional(),
  ApprovalCode: z.string().min(1).optional(),
  CustomerLanguage: languageSchema.optional(),
  POIID: z.string().min(1).optional(),
  SaleID: z.string().min(1).optional(),
  ReuseCardDataFlag: z.boolean().optional(),
});

const saleItemSchema = z.object({
  ItemID: z.number().int(),
  ProductCode: z.number().int().min(1).max(20),
  ItemAmount: amountSchema,
  AdditionalProductInfo: z.string().min(1).optional(),
  EanUpc: z.number().int().optional(),
  ProductLabel: z.string().min(1).optional(),
  Quantity: z.string().min(1).optional(),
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
  AcquirerID: z.array(z.number().int()).optional(),
  AllowedLoyaltyBrand: z.array(z.string().min(1)).optional(),
  AllowedPaymentBrand: z.array(z.string().min(1)).optional(),
  CustomerLanguage: languageSchema.optional(),
  DebitPreferredFlag: z.boolean().optional(),
  ForceEntryMode: z.array(forceEntryModeSchema).optional(),
  ForceOnlineFlag: z.boolean().optional(),
  LoyaltyHandling: loyaltyHandlingSchema.optional(),
  MerchantCategoryCode: z.string().min(3).max(4).optional(),
});

const outputTextSchema = z.object({
  Text: z.string(),
  Alignment: z.enum(["Centred", "Justified", "Left", "Right"]).optional(),
  CharacterHeight: z.enum(["DoubleHeight", "HalfHeight", "SingleHeight"]).optional(),
  CharacterStyle: z.enum(["Bold", "Italic", "Normal", "Underline"]).optional(),
  CharacterWidth: z.enum(["DoubleWidth", "SingleWidth"]).optional(),
  CharacterSet: z.number().int().optional(),
  Color: z
    .enum(["Black", "Blue", "Cyan", "Green", "Magenta", "Red", "White", "Yellow"])
    .optional(),
  EndOfLineFlag: z.boolean().optional(),
  Font: z.string().min(1).optional(),
  StartColumn: z.number().int().min(1).max(500).optional(),
  StartRow: z.number().int().min(1).max(500).optional(),
});

const predefinedContentSchema = z.object({
  ReferenceID: z.string().min(1),
  Language: languageSchema.optional(),
});

const outputContentSchema = z.object({
  OutputFormat: z.enum(["BarCode", "MessageRef", "Text", "XHTML"]),
  OutputText: z.array(outputTextSchema).optional(),
  OutputXHTML: z.string().optional(),
  OutputBarcode: z
    .object({
      BarcodeValue: z.string().min(1),
      BarcodeType: z
        .enum(["Code128", "Code25", "EAN13", "EAN8", "PDF417", "QRCode", "UPCA"])
        .optional(),
    })
    .optional(),
  PredefinedContent: predefinedContentSchema.optional(),
});

const menuEntrySchema = z.object({
  OutputFormat: z.enum(["BarCode", "MessageRef", "Text", "XHTML"]),
  OutputText: z.array(outputTextSchema).optional(),
  OutputXHTML: z.string().optional(),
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
  MenuEntry: z.array(menuEntrySchema).optional(),
  OutputSignature: z.string().min(1).optional(),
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
  SaleReferenceID: z.string().min(1),
  StartDate: z.string().min(1),
  ForecastedAmount: amountSchema,
  CurrentAmount: amountSchema,
  AccessedBy: z.string().min(1).optional(),
  AdditionalInformation: z.string().min(1).optional(),
  Currency: currencySchema.optional(),
  CustomerOrderID: z.string().min(1).optional(),
  EndDate: z.string().min(1).optional(),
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
  SaleID: z.string().min(1).optional(),
  POIID: z.string().min(1).optional(),
  ServiceID: z.string().min(1).max(10).optional(),
  DeviceID: z.string().min(1).max(10).optional(),
});

const saleSoftwareSchema = z.object({
  ManufacturerID: z.string().min(1),
  ApplicationName: z.string().min(1),
  SoftwareVersion: z.string().min(1),
  CertificationCode: z.string().min(1),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TerminalApiClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TerminalApiClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: TerminalApiClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: TerminalApiClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TerminalApiClient {
  if (sharedClient === null) {
    sharedClient = new TerminalApiClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: TerminalApiClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "admin",
    description:
      "Sends a custom administrative request to the payment terminal and returns its response.",
    method: "POST",
    path: "/admin",
    inputSchema: z.object({
      ServiceIdentification: z
        .string()
        .min(1)
        .describe("Identification of the administrative service to process.")
        .optional(),
    }),
    handler: (input, client) => client.admin(input),
  }),
  defineTool({
    name: "balanceInquiry",
    description:
      "Asks the terminal for the balance of a payment, loyalty or stored value account.",
    method: "POST",
    path: "/balanceinquiry",
    inputSchema: z.object({
      PaymentAccountReq: z
        .object({
          AccountType: z
            .enum([
              "CardTotals",
              "Checking",
              "CreditCard",
              "Default",
              "EpurseCard",
              "Investment",
              "Savings",
              "Universal",
            ])
            .optional(),
          CardAcquisitionReference: transactionIdSchema.optional(),
          PaymentInstrumentData: paymentInstrumentDataSchema.optional(),
        })
        .optional(),
      LoyaltyAccountReq: z
        .object({
          CardAcquisitionReference: transactionIdSchema.optional(),
          LoyaltyAccountID: loyaltyAccountIdSchema.optional(),
        })
        .optional(),
    }),
    handler: (input, client) => client.balanceInquiry(input),
  }),
  defineTool({
    name: "cardAcquisition",
    description:
      "Reads and analyses the payment and loyalty cards presented to the terminal before a payment or loyalty message.",
    method: "POST",
    path: "/cardacquisition",
    inputSchema: z.object({
      SaleData: saleDataSchema,
      CardAcquisitionTransaction: z.object({
        AllowedLoyaltyBrand: z.array(z.string().min(1)).optional(),
        AllowedPaymentBrand: z.array(z.string().min(1)).optional(),
        CashBackFlag: z.boolean().optional(),
        CustomerLanguage: languageSchema.optional(),
        ForceCustomerSelectionFlag: z.boolean().optional(),
        ForceEntryMode: z.array(forceEntryModeSchema).optional(),
        LoyaltyHandling: loyaltyHandlingSchema.optional(),
        PaymentType: paymentTypeSchema.optional(),
        TotalAmount: amountSchema.optional(),
      }),
    }),
    handler: (input, client) => client.cardAcquisition(input as CardAcquisitionRequest),
  }),
  defineTool({
    name: "cardReaderAPDU",
    description:
      "Sends a raw APDU command to the chip of the card inserted in the terminal card reader.",
    method: "POST",
    path: "/cardreaderapdu",
    inputSchema: z.object({
      APDUClass: z.string().length(1).describe("Class field of the APDU command (CLA)."),
      APDUInstruction: z.string().length(1).describe("Instruction field of the APDU command (INS)."),
      APDUPar1: z.string().length(1).describe("Parameter 1 field of the APDU command (P1)."),
      APDUPar2: z.string().length(1).describe("Parameter 2 field of the APDU command (P2)."),
      APDUData: z.string().min(1).optional().describe("Data field of the APDU command (Lc + Data)."),
      APDUExpectedLength: z
        .string()
        .length(1)
        .optional()
        .describe("Expected length of the data field of the APDU response (Le)."),
    }),
    handler: (input, client) => client.cardReaderAPDU(input),
  }),
  defineTool({
    name: "diagnosis",
    description: "Requests a diagnosis of the terminal, its hosts and its logical devices.",
    method: "POST",
    path: "/diagnosis",
    inputSchema: z.object({
      AcquirerID: z.array(z.number().int()).optional(),
      HostDiagnosisFlag: z.boolean().optional(),
      POIID: z.string().min(1).optional().describe("Terminal identification (MessageHeader.POIID)."),
    }),
    handler: (input, client) => client.diagnosis(input),
  }),
  defineTool({
    name: "display",
    description: "Displays or prints content on the cashier or customer display of the terminal.",
    method: "POST",
    path: "/display",
    inputSchema: z.object({
      DisplayOutput: z.array(displayOutputSchema).min(1),
    }),
    handler: (input, client) => client.display(input),
  }),
  defineTool({
    name: "enableService",
    description:
      "Enables services on the terminal without a request from the sale system and invites the customer to start them.",
    method: "POST",
    path: "/enableservice",
    inputSchema: z.object({
      TransactionAction: z.enum(["AbortTransaction", "StartTransaction"]),
      DisplayOutput: displayOutputSchema.optional(),
      ServicesEnabled: z.array(z.enum(["CardAcquisition", "Loyalty", "Payment"])).optional(),
    }),
    handler: (input, client) => client.enableService(input),
  }),
  defineTool({
    name: "getTotals",
    description: "Computes transaction totals on the terminal for the requested scope and format.",
    method: "POST",
    path: "/gettotals",
    inputSchema: z.object({
      TotalDetails: z
        .array(z.enum(["OperatorID", "POIID", "SaleID", "ShiftNumber", "TotalsGroupID"]))
        .optional(),
      TotalFilter: z
        .object({
          OperatorID: z.string().min(1).optional(),
          POIID: z.string().min(1).optional(),
          SaleID: z.string().min(1).optional(),
          ShiftNumber: z.string().min(1).optional(),
          TotalsGroupID: z.string().min(1).max(16).optional(),
        })
        .optional(),
    }),
    handler: (input, client) => client.getTotals(input),
  }),
  defineTool({
    name: "input",
    description: "Asks the customer or the cashier to enter data on the terminal input device.",
    method: "POST",
    path: "/input",
    inputSchema: z.object({
      InputData: z.object({
        Device: deviceSchema,
        InfoQualify: infoQualifySchema,
        InputCommand: z.enum([
          "DecimalString",
          "DigitString",
          "GetAnyKey",
          "GetConfirmation",
          "GetFunctionKey",
          "GetMenuEntry",
          "Password",
          "SiteManager",
          "TextString",
        ]),
        BeepKeyFlag: z.boolean().optional(),
        DefaultInputString: z.string().min(1).optional(),
        DefaultLayoutString: z.string().min(1).optional(),
        DisableCancelFlag: z.boolean().optional(),
        DisableCorrectFlag: z.boolean().optional(),
        DisableValidFlag: z.boolean().optional(),
        FromRightToLeftFlag: z.boolean().optional(),
        GlobalCorrectionFlag: z.boolean().optional(),
        ImmediateResponseFlag: z.boolean().optional(),
        MaskCharactersFlag: z.boolean().optional(),
        MaxDecimalLength: z.number().int().optional(),
        MaxInputTime: z.number().int().optional(),
        MaxLength: z.number().int().optional(),
        MenuBackFlag: z.boolean().optional(),
        MinLength: z.number().int().optional(),
        NotifyCardInputFlag: z.boolean().optional(),
        StringMask: z.string().min(1).optional(),
        WaitUserValidationFlag: z.boolean().optional(),
      }),
      DisplayOutput: displayOutputSchema.optional(),
    }),
    handler: (input, client) => client.input(input),
  }),
  defineTool({
    name: "login",
    description:
      "Opens a session between the sale system and the terminal, conveying the sale software and operator details.",
    method: "POST",
    path: "/login",
    inputSchema: z.object({
      DateTime: z.string().min(1).describe("ISO 8601 date-time of the login."),
      SaleSoftware: saleSoftwareSchema,
      OperatorLanguage: languageSchema,
      CustomerOrderReq: z.array(z.enum(["Both", "Closed", "Open"])).optional(),
      OperatorID: z.string().min(1).optional(),
      POISerialNumber: z.string().min(1).optional(),
      SaleTerminalData: saleTerminalDataSchema.optional(),
      ShiftNumber: z.string().min(1).optional(),
      TokenRequestedType: z.enum(["Customer", "Transaction"]).optional(),
      TrainingModeFlag: z.boolean().optional(),
    }),
    handler: (input, client) => client.login(input),
  }),
  defineTool({
    name: "logout",
    description: "Closes the session between the sale system and the terminal.",
    method: "POST",
    path: "/logout",
    inputSchema: z.object({
      MaintenanceAllowed: z.boolean().optional(),
    }),
    handler: (input, client) => client.logout(input),
  }),
  defineTool({
    name: "loyalty",
    description: "Processes a loyalty transaction (award, rebate or redemption) on the terminal.",
    method: "POST",
    path: "/loyalty",
    inputSchema: z.object({
      SaleData: saleDataSchema,
      LoyaltyTransaction: z.object({
        LoyaltyTransactionType: z.enum([
          "Award",
          "AwardRefund",
          "Rebate",
          "RebateRefund",
          "Redemption",
          "RedemptionRefund",
        ]),
        Currency: currencySchema.optional(),
        OriginalPOITransaction: originalPoiTransactionSchema.optional(),
        SaleItem: z.array(saleItemSchema).optional(),
        TotalAmount: amountSchema.optional(),
        TransactionConditions: transactionConditionsSchema.optional(),
      }),
      LoyaltyData: loyaltyDataSchema,
    }),
    handler: (input, client) => client.loyalty(input as LoyaltyRequest),
  }),
  defineTool({
    name: "payment",
    description: "Initiates a payment, refund or reservation transaction on the terminal.",
    method: "POST",
    path: "/payment",
    inputSchema: z.object({
      SaleData: saleDataSchema,
      PaymentTransaction: z.object({
        AmountsReq: amountsReqSchema,
        OriginalPOITransaction: originalPoiTransactionSchema.optional(),
        SaleItem: z.array(saleItemSchema).optional(),
        TransactionConditions: transactionConditionsSchema.optional(),
      }),
      PaymentData: z
        .object({
          CardAcquisitionReference: transactionIdSchema.optional(),
          CustomerOrder: customerOrderSchema.optional(),
          Instalment: z
            .object({
              Charges: amountSchema.optional(),
              CumulativeAmount: amountSchema.optional(),
              FirstAmount: amountSchema.optional(),
              FirstPaymentDate: z.string().min(1).optional(),
              InstalmentType: z
                .enum(["DeferredInstalments", "EqualInstalments", "InequalInstalments"])
                .optional(),
              Period: z.number().int().optional(),
              PeriodUnit: z.enum(["Annual", "Daily", "Monthly", "Weekly"]).optional(),
              PlanID: z.string().min(1).optional(),
              SequenceNumber: z.number().int().optional(),
              TotalNbOfPayments: z.number().int().optional(),
            })
            .optional(),
          PaymentInstrumentData: paymentInstrumentDataSchema.optional(),
          PaymentType: paymentTypeSchema.optional(),
          RequestedValidityDate: z.string().min(1).optional(),
          SplitPaymentFlag: z.boolean().optional(),
        })
        .optional(),
      LoyaltyData: z.array(loyaltyDataSchema).optional(),
    }),
    handler: (input, client) => client.payment(input as PaymentRequest),
  }),
  defineTool({
    name: "print",
    description: "Prints a document on the terminal printer.",
    method: "POST",
    path: "/print",
    inputSchema: z.object({
      PrintOutput: z.object({
        DocumentQualifier: documentQualifierSchema,
        ResponseMode: z.enum(["Immediate", "NotRequired", "PrintEnd", "SoundEnd"]),
        OutputContent: outputContentSchema,
        IntegratedPrintFlag: z.boolean().optional(),
        RequiredSignatureFlag: z.boolean().optional(),
      }),
    }),
    handler: (input, client) => client.print(input),
  }),
  defineTool({
    name: "reconciliation",
    description: "Performs a reconciliation of the transactions stored on the terminal.",
    method: "POST",
    path: "/reconciliation",
    inputSchema: z.object({
      ReconciliationType: z.enum([
        "AcquirerReconciliation",
        "AcquirerSynchronisation",
        "PreviousReconciliation",
        "SaleReconciliation",
      ]),
      AcquirerID: z.array(z.number().int()).optional(),
      POIReconciliationID: z.number().int().optional(),
    }),
    handler: (input, client) => client.reconciliation(input),
  }),
  defineTool({
    name: "reversal",
    description: "Reverses a previous payment or loyalty transaction.",
    method: "POST",
    path: "/reversal",
    inputSchema: z.object({
      OriginalPOITransaction: originalPoiTransactionSchema,
      ReversalReason: z.enum(["CustCancel", "Malfunction", "MerchantCancel", "Unable2Compl"]),
      CustomerOrder: customerOrderSchema.optional(),
      ReversedAmount: amountSchema.optional(),
      SaleData: saleDataSchema.optional(),
    }),
    handler: (input, client) => client.reversal(input),
  }),
  defineTool({
    name: "storedValue",
    description: "Loads, unloads or activates stored value cards (gift cards) on the terminal.",
    method: "POST",
    path: "/storedvalue",
    inputSchema: z.object({
      SaleData: saleDataSchema,
      StoredValueData: z
        .array(
          z.object({
            StoredValueTransactionType: z.enum([
              "Activate",
              "Duplicate",
              "Load",
              "Reserve",
              "Reverse",
              "Unload",
            ]),
            Currency: currencySchema.optional(),
            EanUpc: z.number().int().optional(),
            ItemAmount: amountSchema.optional(),
            OriginalPOITransaction: originalPoiTransactionSchema.optional(),
            ProductCode: z.number().int().min(1).max(20).optional(),
            StoredValueAccountID: storedValueAccountIdSchema.optional(),
            StoredValueProvider: z.string().min(1).optional(),
          })
        )
        .min(1),
      CustomerLanguage: languageSchema.optional(),
    }),
    handler: (input, client) => client.storedValue(input as StoredValueRequest),
  }),
  defineTool({
    name: "transactionStatus",
    description:
      "Requests the status of the last or current payment, loyalty or reversal transaction.",
    method: "POST",
    path: "/transactionstatus",
    inputSchema: z.object({
      DocumentQualifier: z.array(documentQualifierSchema).optional(),
      MessageReference: messageReferenceSchema.optional(),
      ReceiptReprintFlag: z.boolean().optional(),
    }),
    handler: (input, client) => client.transactionStatus(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: TerminalApiClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
