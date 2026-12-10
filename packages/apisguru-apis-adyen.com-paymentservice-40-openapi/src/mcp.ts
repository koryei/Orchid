/**
 * Semantic MCP server for the Adyen Payment API (v40).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PaymentClient,
  type AdjustAuthorisationRequest,
  type CancelOrRefundRequest,
  type CancelRequest,
  type CaptureRequest,
  type DonationRequest,
  type ModificationResult,
  type PaymentRequest,
  type PaymentRequest3d,
  type PaymentRequest3ds2,
  type PaymentResult,
  type RefundRequest,
  type SDKConfig,
  type TechnicalCancelRequest,
  type ThreeDS2ResultRequest,
  type ThreeDS2ResultResponse,
  type VoidPendingRefundRequest,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("The three-character ISO currency code."),
    value: z.number().int().describe("The amount in minor units."),
  })
  .strict();

const splitSchema = z
  .object({
    account: z.string().optional().describe("The unique identifier of the account the split amount is booked to."),
    amount: z
      .object({
        currency: z.string().length(3).optional(),
        value: z.number().int(),
      })
      .strict()
      .optional()
      .describe("The amount of the split item."),
    description: z.string().optional().describe("Your description for the split item."),
    reference: z.string().optional().describe("Your unique reference for the split item."),
    type: z
      .enum(["BalanceAccount", "Commission", "Default", "MarketPlace", "PaymentFee", "Remainder", "Surcharge", "Tip", "VAT"])
      .describe("The type of the split item."),
  })
  .strict();

const additionalDataSchema = z
  .record(z.string())
  .describe("Key/value additional data for the request, for example additionalData.manualCapture.");

const addressSchema = z
  .object({
    city: z.string(),
    country: z.string(),
    houseNumberOrName: z.string(),
    postalCode: z.string(),
    stateOrProvince: z.string().optional(),
    street: z.string(),
  })
  .strict();

const cardSchema = z
  .object({
    cvc: z.string().optional(),
    expiryMonth: z.string().optional(),
    expiryYear: z.string().optional(),
    holderName: z.string().optional(),
    issueNumber: z.string().optional(),
    number: z.string().optional(),
    startMonth: z.string().optional(),
    startYear: z.string().optional(),
  })
  .strict();

const bankAccountSchema = z
  .object({
    bankAccountNumber: z.string().optional(),
    bankCity: z.string().optional(),
    bankLocationId: z.string().optional(),
    bankName: z.string().optional(),
    bic: z.string().optional(),
    countryCode: z.string().optional(),
    iban: z.string().optional(),
    ownerName: z.string().optional(),
    taxId: z.string().optional(),
  })
  .strict();

const browserInfoSchema = z
  .object({
    acceptHeader: z.string(),
    colorDepth: z.number().int(),
    javaEnabled: z.boolean(),
    javaScriptEnabled: z.boolean().optional(),
    language: z.string(),
    screenHeight: z.number().int(),
    screenWidth: z.number().int(),
    timeZoneOffset: z.number().int(),
    userAgent: z.string(),
  })
  .strict();

const nameSchema = z.object({ firstName: z.string(), lastName: z.string() }).strict();

const recurringSchema = z
  .object({
    contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional(),
    recurringDetailName: z.string().optional(),
    recurringExpiry: z.string().optional(),
    recurringFrequency: z.string().optional(),
    tokenService: z.enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"]).optional(),
  })
  .strict();

const threeDSecureDataSchema = z
  .object({
    authenticationResponse: z.enum(["Y", "N", "U", "A"]).optional(),
    cavv: z.string().optional(),
    cavvAlgorithm: z.string().optional(),
    directoryResponse: z.enum(["A", "C", "D", "I", "N", "R", "U", "Y"]).optional(),
    dsTransID: z.string().optional(),
    eci: z.string().optional(),
    threeDSVersion: z.string().optional(),
    xid: z.string().optional(),
  })
  .strict();

const threeDS2ResultSchema = z
  .object({
    authenticationValue: z.string().optional(),
    dsTransID: z.string().optional(),
    eci: z.string().optional(),
    threeDSServerTransID: z.string().optional(),
    timestamp: z.string().optional(),
    transStatus: z.string().optional(),
    transStatusReason: z.string().optional(),
  })
  .strict();

const threeDS2RequestDataSchema = z
  .object({
    authenticationOnly: z.boolean().optional(),
    challengeIndicator: z
      .enum(["noPreference", "requestNoChallenge", "requestChallenge", "requestChallengeAsMandate"])
      .optional(),
    deviceChannel: z.string().describe("The environment of the shopper: app or browser."),
    messageVersion: z.string().optional(),
    notificationURL: z.string().optional(),
    sdkAppID: z.string().optional(),
    sdkEncData: z.string().optional(),
    sdkMaxTimeout: z.number().int().optional(),
    sdkReferenceNumber: z.string().optional(),
    sdkTransID: z.string().optional(),
    sdkVersion: z.string().optional(),
    threeDSCompInd: z.string().optional(),
    threeDSRequestorID: z.string().optional(),
    threeDSRequestorName: z.string().optional(),
    threeDSRequestorURL: z.string().optional(),
  })
  .strict();

const accountInfoSchema = z
  .object({
    accountAgeIndicator: z.string().optional(),
    accountChangeDate: z.string().optional(),
    accountChangeIndicator: z.string().optional(),
    accountCreationDate: z.string().optional(),
    addCardAttemptsDay: z.number().int().optional(),
    deliveryAddressUsageDate: z.string().optional(),
    deliveryAddressUsageIndicator: z.string().optional(),
    homePhone: z.string().optional(),
    mobilePhone: z.string().optional(),
    passwordChangeDate: z.string().optional(),
    passwordChangeIndicator: z.string().optional(),
    pastTransactionsDay: z.number().int().optional(),
    pastTransactionsYear: z.number().int().optional(),
    paymentAccountAge: z.string().optional(),
    paymentAccountIndicator: z.string().optional(),
    purchasesLast6Months: z.number().int().optional(),
    suspiciousActivity: z.boolean().optional(),
    workPhone: z.string().optional(),
  })
  .strict();

const commonFieldSchema = z.object({ name: z.string().optional(), version: z.string().optional() }).strict();

const applicationInfoSchema = z
  .object({
    adyenLibrary: commonFieldSchema.optional(),
    adyenPaymentSource: commonFieldSchema.optional(),
    externalPlatform: z
      .object({ integrator: z.string().optional(), name: z.string().optional(), version: z.string().optional() })
      .strict()
      .optional(),
    merchantApplication: commonFieldSchema.optional(),
    merchantDevice: z
      .object({ os: z.string().optional(), osVersion: z.string().optional(), reference: z.string().optional() })
      .strict()
      .optional(),
    shopperInteractionDevice: z
      .object({ locale: z.string().optional(), os: z.string().optional(), osVersion: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const forexQuoteSchema = z
  .object({
    account: z.string().optional(),
    accountType: z.string().optional(),
    baseAmount: amountSchema.optional(),
    basePoints: z.number().int(),
    buy: amountSchema.optional(),
    interbank: amountSchema.optional(),
    reference: z.string().optional(),
    sell: amountSchema.optional(),
    signature: z.string().optional(),
    source: z.string().optional(),
    type: z.string().optional(),
    validTill: z.string(),
  })
  .strict();

const installmentsSchema = z.object({ value: z.number().int() }).strict();

const mandateSchema = z
  .object({
    amount: z.string(),
    amountRule: z.enum(["max", "exact"]).optional(),
    billingAttemptsRule: z.enum(["on", "before", "after"]).optional(),
    billingDay: z.string().optional(),
    endsAt: z.string(),
    frequency: z.enum(["adhoc", "daily", "weekly", "biWeekly", "monthly", "quarterly", "halfYearly", "yearly"]),
    remarks: z.string().optional(),
    startsAt: z.string().optional(),
  })
  .strict();

const merchantRiskIndicatorSchema = z
  .object({
    addressMatch: z.boolean().optional(),
    deliveryAddressIndicator: z
      .enum([
        "shipToBillingAddress",
        "shipToVerifiedAddress",
        "shipToNewAddress",
        "shipToStore",
        "digitalGoods",
        "goodsNotShipped",
        "other",
      ])
      .optional(),
    deliveryEmail: z.string().optional(),
    deliveryTimeframe: z
      .enum(["electronicDelivery", "sameDayShipping", "overnightShipping", "twoOrMoreDaysShipping"])
      .optional(),
    giftCardAmount: amountSchema.optional(),
    giftCardCount: z.number().int().optional(),
    preOrderDate: z.string().optional(),
    preOrderPurchase: z.boolean().optional(),
    reorderItems: z.boolean().optional(),
  })
  .strict();

const paymentFieldsShape = {
  accountInfo: accountInfoSchema.optional().describe("Shopper account information for 3D Secure 2."),
  additionalAmount: amountSchema.optional().describe("Amount used for BIN or card verification requests."),
  additionalData: additionalDataSchema.optional(),
  applicationInfo: applicationInfoSchema.optional().describe("Information about your application."),
  bankAccount: bankAccountSchema.optional().describe("The bank account the payment is made from."),
  billingAddress: addressSchema.optional().describe("The address where to send the invoice."),
  browserInfo: browserInfoSchema.optional().describe("The shopper's browser information."),
  captureDelayHours: z.number().int().optional().describe("Delay between authorisation and auto-capture, in hours."),
  card: cardSchema.optional().describe("A container for card data."),
  dateOfBirth: z.string().optional().describe("The shopper's date of birth (YYYY-MM-DD)."),
  dccQuote: forexQuoteSchema.optional(),
  deliveryAddress: addressSchema.optional(),
  deliveryDate: z.string().optional(),
  deviceFingerprint: z.string().max(5000).optional(),
  fraudOffset: z.number().int().optional(),
  installments: installmentsSchema.optional(),
  mandate: mandateSchema.optional(),
  mcc: z.string().optional(),
  merchantOrderReference: z.string().optional(),
  merchantRiskIndicator: merchantRiskIndicatorSchema.optional(),
  metadata: z.record(z.string()).optional(),
  mpiData: threeDSecureDataSchema.optional(),
  nationality: z.string().max(2).optional(),
  orderReference: z.string().optional(),
  recurring: recurringSchema.optional(),
  recurringProcessingModel: z.enum(["CardOnFile", "Subscription", "UnscheduledCardOnFile"]).optional(),
  selectedBrand: z.string().optional(),
  selectedRecurringDetailReference: z.string().optional(),
  sessionId: z.string().optional(),
  shopperEmail: z.string().optional(),
  shopperIP: z.string().optional(),
  shopperInteraction: z.enum(["Ecommerce", "ContAuth", "Moto", "POS"]).optional(),
  shopperLocale: z.string().optional(),
  shopperName: nameSchema.optional(),
  shopperReference: z.string().optional(),
  shopperStatement: z.string().optional(),
  socialSecurityNumber: z.string().optional(),
  splits: z.array(splitSchema).optional(),
  store: z.string().min(1).max(16).optional(),
  telephoneNumber: z.string().optional(),
  threeDS2RequestData: threeDS2RequestDataSchema.optional(),
  totalsGroup: z.string().min(1).max(16).optional(),
  trustedShopper: z.boolean().optional(),
};

const modificationFieldsShape = {
  additionalData: additionalDataSchema.optional(),
  originalMerchantReference: z.string().optional().describe("The original merchant reference to cancel."),
  reference: z.string().max(80).optional().describe("Your reference for the payment modification."),
  splits: z.array(splitSchema).optional(),
  tenderReference: z.string().optional().describe("The transaction reference provided by the PED."),
  uniqueTerminalId: z.string().optional().describe("Unique terminal ID for the PED."),
};

export const adjustAuthorisationInput = z
  .object({
    ...modificationFieldsShape,
    merchantAccount: z.string().min(1).describe("The merchant account that processes the payment."),
    modificationAmount: amountSchema.describe("The amount that needs to be adjusted."),
    originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
  })
  .strict();

export const authoriseInput = z
  .object({
    ...paymentFieldsShape,
    amount: amountSchema.describe("The amount information for the transaction."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    reference: z.string().max(80).describe("The reference to uniquely identify a payment."),
  })
  .strict();

export const authorise3dInput = z
  .object({
    ...paymentFieldsShape,
    amount: amountSchema.optional(),
    md: z.string().describe("The payment session identifier returned by the card issuer."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    paResponse: z.string().describe("Payment authorisation response returned by the card issuer."),
    reference: z.string().max(80).optional(),
  })
  .strict();

export const authorise3ds2Input = z
  .object({
    ...paymentFieldsShape,
    amount: amountSchema.describe("The amount information for the transaction."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    reference: z.string().max(80).describe("The reference to uniquely identify a payment."),
    threeDS2Result: threeDS2ResultSchema.optional(),
    threeDS2Token: z.string().optional().describe("The ThreeDS2Token returned in the /authorise call."),
  })
  .strict();

export const cancelInput = z
  .object({
    ...modificationFieldsShape,
    merchantAccount: z.string().min(1).describe("The merchant account that processes the payment."),
    originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
  })
  .strict();

export const cancelOrRefundInput = z
  .object({
    ...modificationFieldsShape,
    merchantAccount: z.string().min(1).describe("The merchant account that processes the payment."),
    originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
  })
  .strict();

export const captureInput = z
  .object({
    ...modificationFieldsShape,
    merchantAccount: z.string().min(1).describe("The merchant account that processes the payment."),
    modificationAmount: amountSchema.describe("The amount that needs to be captured."),
    originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
  })
  .strict();

export const donateInput = z
  .object({
    ...modificationFieldsShape,
    donationAccount: z.string().min(1).describe("The Adyen account name of the charity."),
    merchantAccount: z.string().min(1).describe("The merchant account that processes the payment."),
    modificationAmount: amountSchema.describe("The amount to be donated."),
  })
  .strict();

export const refundInput = z
  .object({
    ...modificationFieldsShape,
    merchantAccount: z.string().min(1).describe("The merchant account that processes the payment."),
    modificationAmount: amountSchema.describe("The amount that needs to be refunded."),
    originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
  })
  .strict();

export const retrieve3ds2ResultInput = z
  .object({
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    pspReference: z.string().min(1).describe("The pspReference returned in the /authorise call."),
  })
  .strict();

export const technicalCancelInput = z
  .object({
    ...modificationFieldsShape,
    merchantAccount: z.string().min(1).describe("The merchant account that processes the payment."),
    originalMerchantReference: z.string().min(1).describe("The original merchant reference to cancel."),
  })
  .strict();

export const voidPendingRefundInput = z
  .object({
    ...modificationFieldsShape,
    merchantAccount: z.string().min(1).describe("The merchant account that processes the payment."),
    originalReference: z.string().optional().describe("The original pspReference of the refund to void."),
  })
  .strict();

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new PaymentClient(config);
  return [
    {
      name: "adjustAuthorisation",
      description: "Increase or decrease the authorised amount of an existing payment authorisation.",
      method: "POST",
      path: "/adjustAuthorisation",
      inputSchema: adjustAuthorisationInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.adjustAuthorisation(adjustAuthorisationInput.parse(input) as AdjustAuthorisationRequest),
    },
    {
      name: "authorise",
      description: "Create a payment with a unique reference and attempt to obtain an authorisation hold.",
      method: "POST",
      path: "/authorise",
      inputSchema: authoriseInput,
      handler: async (input: unknown): Promise<PaymentResult> =>
        client.authorise(authoriseInput.parse(input) as PaymentRequest),
    },
    {
      name: "authorise3d",
      description: "Complete a 3D Secure 1 authorisation using the md and paResponse from the card issuer.",
      method: "POST",
      path: "/authorise3d",
      inputSchema: authorise3dInput,
      handler: async (input: unknown): Promise<PaymentResult> =>
        client.authorise3d(authorise3dInput.parse(input) as PaymentRequest3d),
    },
    {
      name: "authorise3ds2",
      description: "Complete a 3D Secure 2 authorisation using the threeDS2Token and threeDS2Result.",
      method: "POST",
      path: "/authorise3ds2",
      inputSchema: authorise3ds2Input,
      handler: async (input: unknown): Promise<PaymentResult> =>
        client.authorise3ds2(authorise3ds2Input.parse(input) as PaymentRequest3ds2),
    },
    {
      name: "cancel",
      description: "Cancel the authorisation hold on a payment and return a unique reference for the request.",
      method: "POST",
      path: "/cancel",
      inputSchema: cancelInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.cancel(cancelInput.parse(input) as CancelRequest),
    },
    {
      name: "cancelOrRefund",
      description: "Cancel a payment that is not captured yet, or refund it when it has already been captured.",
      method: "POST",
      path: "/cancelOrRefund",
      inputSchema: cancelOrRefundInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.cancelOrRefund(cancelOrRefundInput.parse(input) as CancelOrRefundRequest),
    },
    {
      name: "capture",
      description: "Capture the authorisation hold on a payment, fully or partially.",
      method: "POST",
      path: "/capture",
      inputSchema: captureInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.capture(captureInput.parse(input) as CaptureRequest),
    },
    {
      name: "donate",
      description: "Schedule a new donation payment for the specified charity donation account.",
      method: "POST",
      path: "/donate",
      inputSchema: donateInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.donate(donateInput.parse(input) as DonationRequest),
    },
    {
      name: "refund",
      description: "Refund a payment that has previously been captured, fully or partially.",
      method: "POST",
      path: "/refund",
      inputSchema: refundInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.refund(refundInput.parse(input) as RefundRequest),
    },
    {
      name: "retrieve3ds2Result",
      description: "Retrieve the threeDS2Result after a 3D Secure 2 authentication only.",
      method: "POST",
      path: "/retrieve3ds2Result",
      inputSchema: retrieve3ds2ResultInput,
      handler: async (input: unknown): Promise<ThreeDS2ResultResponse> =>
        client.retrieve3ds2Result(retrieve3ds2ResultInput.parse(input) as ThreeDS2ResultRequest),
    },
    {
      name: "technicalCancel",
      description: "Cancel a payment using the original merchant reference when the PSP reference is unknown.",
      method: "POST",
      path: "/technicalCancel",
      inputSchema: technicalCancelInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.technicalCancel(technicalCancelInput.parse(input) as TechnicalCancelRequest),
    },
    {
      name: "voidPendingRefund",
      description: "Cancel an unreferenced refund request before it has been completed.",
      method: "POST",
      path: "/voidPendingRefund",
      inputSchema: voidPendingRefundInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.voidPendingRefund(voidPendingRefundInput.parse(input) as VoidPendingRefundRequest),
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
