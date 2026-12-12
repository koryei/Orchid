/**
 * Semantic MCP server for the Adyen Terminal API (v1).
 *
 * Every OpenAPI operation is one row of {@link MCP_TOOLS}: a name, a
 * description and a strict Zod schema. The framework that validates hostile
 * input and dispatches to the SDK lives in `@factory/core`, so this file only
 * declares the tool table.
 */
import { z } from "zod";
import {
  buildTools,
  callTool as callToolIn,
  findTool as findToolIn,
  listTools as listToolsIn,
  type McpTool,
  type ToolRow,
} from "@factory/core/kits/apisguru-apis-adyen.com-terminalapi-v1-1-openapi/mcp";
import * as S from "@factory/core/kits/apisguru-apis-adyen.com-terminalapi-v1-1-openapi/mcp-schemas";
import type {
  JsonObject,
  TerminalApiClient,
} from "@factory/core/kits/apisguru-apis-adyen.com-terminalapi-v1-1-openapi/client";

/** One tool row: POST to the lower-cased tool name, exactly like the SDK. */
function row(name: string, description: string, schema: z.ZodTypeAny): ToolRow {
  return { name, description, method: "POST", path: `/${name.toLowerCase()}`, schema };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = buildTools([
  row(
    "admin",
    "Sends a custom administrative request to the payment terminal and returns its response.",
    z.object({
      ServiceIdentification: z
        .string()
        .min(1)
        .max(64)
        .describe("Identification of the administrative service to process.")
        .optional(),
    })
  ),
  row(
    "balanceInquiry",
    "Asks the terminal for the balance of a payment, loyalty or stored value account.",
    z.object({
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
          CardAcquisitionReference: S.transactionIdSchema.optional(),
          PaymentInstrumentData: S.paymentInstrumentDataSchema.optional(),
        })
        .optional(),
      LoyaltyAccountReq: z
        .object({
          CardAcquisitionReference: S.transactionIdSchema.optional(),
          LoyaltyAccountID: S.loyaltyAccountIdSchema.optional(),
        })
        .optional(),
    })
  ),
  row(
    "cardAcquisition",
    "Reads and analyses the payment and loyalty cards presented to the terminal before a payment or loyalty message.",
    z.object({
      SaleData: S.saleDataSchema,
      CardAcquisitionTransaction: z.object({
        AllowedLoyaltyBrand: S.listSchema(z.string().min(1).max(64)).optional(),
        AllowedPaymentBrand: S.listSchema(z.string().min(1).max(64)).optional(),
        CashBackFlag: z.boolean().optional(),
        CustomerLanguage: S.languageSchema.optional(),
        ForceCustomerSelectionFlag: z.boolean().optional(),
        ForceEntryMode: S.listSchema(S.forceEntryModeSchema).optional(),
        LoyaltyHandling: S.loyaltyHandlingSchema.optional(),
        PaymentType: S.paymentTypeSchema.optional(),
        TotalAmount: S.amountSchema.optional(),
      }),
    })
  ),
  row(
    "cardReaderAPDU",
    "Sends a raw APDU command to the chip of the card inserted in the terminal card reader.",
    z.object({
      APDUClass: z.string().length(1).describe("Class field of the APDU command (CLA)."),
      APDUInstruction: z.string().length(1).describe("Instruction field of the APDU command (INS)."),
      APDUPar1: z.string().length(1).describe("Parameter 1 field of the APDU command (P1)."),
      APDUPar2: z.string().length(1).describe("Parameter 2 field of the APDU command (P2)."),
      APDUData: z
        .string()
        .min(1)
        .max(1024)
        .optional()
        .describe("Data field of the APDU command (Lc + Data)."),
      APDUExpectedLength: z
        .string()
        .length(1)
        .optional()
        .describe("Expected length of the data field of the APDU response (Le)."),
    })
  ),
  row(
    "diagnosis",
    "Requests a diagnosis of the terminal, its hosts and its logical devices.",
    z.object({
      AcquirerID: S.listSchema(z.number().int()).optional(),
      HostDiagnosisFlag: z.boolean().optional(),
      POIID: z
        .string()
        .min(1)
        .max(32)
        .optional()
        .describe("Terminal identification (MessageHeader.POIID)."),
    })
  ),
  row(
    "display",
    "Displays or prints content on the cashier or customer display of the terminal.",
    z.object({ DisplayOutput: S.listSchema(S.displayOutputSchema).min(1) })
  ),
  row(
    "enableService",
    "Enables services on the terminal without a request from the sale system and invites the customer to start them.",
    z.object({
      TransactionAction: z.enum(["AbortTransaction", "StartTransaction"]),
      DisplayOutput: S.displayOutputSchema.optional(),
      ServicesEnabled: S.listSchema(z.enum(["CardAcquisition", "Loyalty", "Payment"])).optional(),
    })
  ),
  row(
    "getTotals",
    "Computes transaction totals on the terminal for the requested scope and format.",
    z.object({
      TotalDetails: S.listSchema(
        z.enum(["OperatorID", "POIID", "SaleID", "ShiftNumber", "TotalsGroupID"])
      ).optional(),
      TotalFilter: z
        .object({
          OperatorID: z.string().min(1).max(64).optional(),
          POIID: z.string().min(1).max(32).optional(),
          SaleID: z.string().min(1).max(32).optional(),
          ShiftNumber: z.string().min(1).max(16).optional(),
          TotalsGroupID: z.string().min(1).max(16).optional(),
        })
        .optional(),
    })
  ),
  row(
    "input",
    "Asks the customer or the cashier to enter data on the terminal input device.",
    z.object({
      InputData: z.object({
        Device: S.deviceSchema,
        InfoQualify: S.infoQualifySchema,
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
        DefaultInputString: z.string().min(1).max(256).optional(),
        DefaultLayoutString: z.string().min(1).max(256).optional(),
        DisableCancelFlag: z.boolean().optional(),
        DisableCorrectFlag: z.boolean().optional(),
        DisableValidFlag: z.boolean().optional(),
        FromRightToLeftFlag: z.boolean().optional(),
        GlobalCorrectionFlag: z.boolean().optional(),
        ImmediateResponseFlag: z.boolean().optional(),
        MaskCharactersFlag: z.boolean().optional(),
        MaxDecimalLength: z.number().int().min(0).max(32).optional(),
        MaxInputTime: z.number().int().min(0).max(86400).optional(),
        MaxLength: z.number().int().min(0).max(4096).optional(),
        MenuBackFlag: z.boolean().optional(),
        MinLength: z.number().int().min(0).max(4096).optional(),
        NotifyCardInputFlag: z.boolean().optional(),
        StringMask: z.string().min(1).max(256).optional(),
        WaitUserValidationFlag: z.boolean().optional(),
      }),
      DisplayOutput: S.displayOutputSchema.optional(),
    })
  ),
  row(
    "login",
    "Opens a session between the sale system and the terminal, conveying the sale software and operator details.",
    z.object({
      DateTime: z.string().min(1).max(64).describe("ISO 8601 date-time of the login."),
      SaleSoftware: S.saleSoftwareSchema,
      OperatorLanguage: S.languageSchema,
      CustomerOrderReq: S.listSchema(z.enum(["Both", "Closed", "Open"])).optional(),
      OperatorID: z.string().min(1).max(64).optional(),
      POISerialNumber: z.string().min(1).max(64).optional(),
      SaleTerminalData: S.saleTerminalDataSchema.optional(),
      ShiftNumber: z.string().min(1).max(16).optional(),
      TokenRequestedType: z.enum(["Customer", "Transaction"]).optional(),
      TrainingModeFlag: z.boolean().optional(),
    })
  ),
  row(
    "logout",
    "Closes the session between the sale system and the terminal.",
    z.object({ MaintenanceAllowed: z.boolean().optional() })
  ),
  row(
    "loyalty",
    "Processes a loyalty transaction (award, rebate or redemption) on the terminal.",
    z.object({
      SaleData: S.saleDataSchema,
      LoyaltyTransaction: z.object({
        LoyaltyTransactionType: z.enum([
          "Award",
          "AwardRefund",
          "Rebate",
          "RebateRefund",
          "Redemption",
          "RedemptionRefund",
        ]),
        Currency: S.currencySchema.optional(),
        OriginalPOITransaction: S.originalPoiTransactionSchema.optional(),
        SaleItem: S.listSchema(S.saleItemSchema).optional(),
        TotalAmount: S.amountSchema.optional(),
        TransactionConditions: S.transactionConditionsSchema.optional(),
      }),
      LoyaltyData: S.loyaltyDataSchema,
    })
  ),
  row(
    "payment",
    "Initiates a payment, refund or reservation transaction on the terminal.",
    z.object({
      SaleData: S.saleDataSchema,
      PaymentTransaction: z.object({
        AmountsReq: S.amountsReqSchema,
        OriginalPOITransaction: S.originalPoiTransactionSchema.optional(),
        SaleItem: S.listSchema(S.saleItemSchema).optional(),
        TransactionConditions: S.transactionConditionsSchema.optional(),
      }),
      PaymentData: z
        .object({
          CardAcquisitionReference: S.transactionIdSchema.optional(),
          CustomerOrder: S.customerOrderSchema.optional(),
          Instalment: z
            .object({
              Charges: S.amountSchema.optional(),
              CumulativeAmount: S.amountSchema.optional(),
              FirstAmount: S.amountSchema.optional(),
              FirstPaymentDate: z.string().min(1).max(64).optional(),
              InstalmentType: z
                .enum(["DeferredInstalments", "EqualInstalments", "InequalInstalments"])
                .optional(),
              Period: z.number().int().min(0).max(1200).optional(),
              PeriodUnit: z.enum(["Annual", "Daily", "Monthly", "Weekly"]).optional(),
              PlanID: z.string().min(1).max(64).optional(),
              SequenceNumber: z.number().int().min(0).max(1000).optional(),
              TotalNbOfPayments: z.number().int().min(0).max(1000).optional(),
            })
            .optional(),
          PaymentInstrumentData: S.paymentInstrumentDataSchema.optional(),
          PaymentType: S.paymentTypeSchema.optional(),
          RequestedValidityDate: z.string().min(1).max(64).optional(),
          SplitPaymentFlag: z.boolean().optional(),
        })
        .optional(),
      LoyaltyData: S.listSchema(S.loyaltyDataSchema).optional(),
    })
  ),
  row(
    "print",
    "Prints a document on the terminal printer.",
    z.object({
      PrintOutput: z.object({
        DocumentQualifier: S.documentQualifierSchema,
        ResponseMode: z.enum(["Immediate", "NotRequired", "PrintEnd", "SoundEnd"]),
        OutputContent: S.outputContentSchema,
        IntegratedPrintFlag: z.boolean().optional(),
        RequiredSignatureFlag: z.boolean().optional(),
      }),
    })
  ),
  row(
    "reconciliation",
    "Performs a reconciliation of the transactions stored on the terminal.",
    z.object({
      ReconciliationType: z.enum([
        "AcquirerReconciliation",
        "AcquirerSynchronisation",
        "PreviousReconciliation",
        "SaleReconciliation",
      ]),
      AcquirerID: S.listSchema(z.number().int()).optional(),
      POIReconciliationID: z.number().int().min(0).max(999999).optional(),
    })
  ),
  row(
    "reversal",
    "Reverses a previous payment or loyalty transaction.",
    z.object({
      OriginalPOITransaction: S.originalPoiTransactionSchema,
      ReversalReason: z.enum(["CustCancel", "Malfunction", "MerchantCancel", "Unable2Compl"]),
      CustomerOrder: S.customerOrderSchema.optional(),
      ReversedAmount: S.amountSchema.optional(),
      SaleData: S.saleDataSchema.optional(),
    })
  ),
  row(
    "storedValue",
    "Loads, unloads or activates stored value cards (gift cards) on the terminal.",
    z.object({
      SaleData: S.saleDataSchema,
      StoredValueData: S.listSchema(
        z.object({
          StoredValueTransactionType: z.enum([
            "Activate",
            "Duplicate",
            "Load",
            "Reserve",
            "Reverse",
            "Unload",
          ]),
          Currency: S.currencySchema.optional(),
          EanUpc: z.number().int().optional(),
          ItemAmount: S.amountSchema.optional(),
          OriginalPOITransaction: S.originalPoiTransactionSchema.optional(),
          ProductCode: z.number().int().min(1).max(20).optional(),
          StoredValueAccountID: S.storedValueAccountIdSchema.optional(),
          StoredValueProvider: z.string().min(1).max(64).optional(),
        })
      ).min(1),
      CustomerLanguage: S.languageSchema.optional(),
    })
  ),
  row(
    "transactionStatus",
    "Requests the status of the last or current payment, loyalty or reversal transaction.",
    z.object({
      DocumentQualifier: S.listSchema(S.documentQualifierSchema).optional(),
      MessageReference: S.messageReferenceSchema.optional(),
      ReceiptReprintFlag: z.boolean().optional(),
    })
  ),
]);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return findToolIn(MCP_TOOLS, name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export function callTool(
  name: string,
  input: JsonObject,
  client?: TerminalApiClient
): Promise<unknown> {
  return callToolIn(MCP_TOOLS, name, input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return listToolsIn(MCP_TOOLS);
}
