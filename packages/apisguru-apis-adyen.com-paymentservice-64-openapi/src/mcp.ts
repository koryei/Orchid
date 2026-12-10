/**
 * Semantic MCP server for the Adyen Payment API (v64).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PaymentClient,
  type AccountInfo,
  type Address,
  type AuthenticationResultRequest,
  type AuthenticationResultResponse,
  type BrowserInfo,
  type CancelOrRefundRequest,
  type Card,
  type DonationRequest,
  type Installments,
  type Mandate,
  type MerchantRiskIndicator,
  type ModificationRequest,
  type ModificationResult,
  type PaymentRequest,
  type PaymentRequest3d,
  type PaymentRequest3ds2,
  type PaymentResult,
  type Recurring,
  type SDKConfig,
  type Split,
  type ThreeDS2RequestData,
  type ThreeDS2Result,
  type ThreeDS2ResultRequest,
  type ThreeDS2ResultResponse,
  type ThreeDSecureData,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("Three-character ISO currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const additionalDataSchema = z.record(z.string());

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

const splitSchema = z
  .object({
    account: z.string().optional(),
    amount: z.object({ currency: z.string().length(3).optional(), value: z.number().int() }).strict().optional(),
    description: z.string().optional(),
    reference: z.string().optional(),
    type: z.enum([
      "BalanceAccount",
      "Commission",
      "Default",
      "MarketPlace",
      "PaymentFee",
      "Remainder",
      "Surcharge",
      "Tip",
      "VAT",
    ]),
  })
  .strict();

const addressSchema = z
  .object({
    city: z.string().max(3000),
    country: z.string().length(2),
    houseNumberOrName: z.string().max(3000),
    postalCode: z.string(),
    stateOrProvince: z.string().optional(),
    street: z.string().max(3000),
  })
  .strict();

const cardSchema = z
  .object({
    cvc: z.string().max(20).optional(),
    expiryMonth: z.string().max(2).optional(),
    expiryYear: z.string().length(4).optional(),
    holderName: z.string().max(50).optional(),
    issueNumber: z.string().max(2).optional(),
    number: z.string().min(4).max(19).optional(),
    startMonth: z.string().max(2).optional(),
    startYear: z.string().length(4).optional(),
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

const recurringSchema = z
  .object({
    contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional(),
    recurringDetailName: z.string().optional(),
    recurringExpiry: z.string().optional(),
    recurringFrequency: z.string().optional(),
    tokenService: z.enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"]).optional(),
  })
  .strict();

const accountInfoSchema = z
  .object({
    accountAgeIndicator: z
      .enum(["notApplicable", "thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
      .optional(),
    accountChangeDate: z.string().optional(),
    accountChangeIndicator: z
      .enum(["thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
      .optional(),
    accountCreationDate: z.string().optional(),
    accountType: z.enum(["notApplicable", "credit", "debit"]).optional(),
    addCardAttemptsDay: z.number().int().optional(),
    deliveryAddressUsageDate: z.string().optional(),
    deliveryAddressUsageIndicator: z
      .enum(["thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
      .optional(),
    homePhone: z.string().optional(),
    mobilePhone: z.string().optional(),
    passwordChangeDate: z.string().optional(),
    passwordChangeIndicator: z
      .enum(["notApplicable", "thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
      .optional(),
    pastTransactionsDay: z.number().int().optional(),
    pastTransactionsYear: z.number().int().optional(),
    paymentAccountAge: z.string().optional(),
    paymentAccountIndicator: z
      .enum(["notApplicable", "thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
      .optional(),
    purchasesLast6Months: z.number().int().optional(),
    suspiciousActivity: z.boolean().optional(),
    workPhone: z.string().optional(),
  })
  .strict();

const installmentsSchema = z
  .object({
    plan: z.enum(["regular", "revolving"]).optional(),
    value: z.number().int().positive(),
  })
  .strict();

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

const threeDS2RequestDataSchema = z
  .object({
    acquirerBIN: z.string().optional(),
    acquirerMerchantID: z.string().optional(),
    authenticationOnly: z.boolean().optional(),
    challengeIndicator: z
      .enum(["noPreference", "requestNoChallenge", "requestChallenge", "requestChallengeAsMandate"])
      .optional(),
    deviceChannel: z.enum(["app", "browser"]),
    deviceRenderOptions: z
      .object({
        sdkInterface: z.enum(["native", "html", "both"]).optional(),
        sdkUiType: z.array(z.enum(["multiSelect", "otherHtml", "outOfBand", "singleSelect", "text"])).optional(),
      })
      .strict()
      .optional(),
    mcc: z.string().optional(),
    merchantName: z.string().max(40).optional(),
    messageVersion: z.string().optional(),
    notificationURL: z.string().optional(),
    sdkAppID: z.string().optional(),
    sdkEncData: z.string().optional(),
    sdkEphemPubKey: z
      .object({
        crv: z.string().optional(),
        kty: z.string().optional(),
        x: z.string().optional(),
        y: z.string().optional(),
      })
      .strict()
      .optional(),
    sdkMaxTimeout: z.number().int().optional(),
    sdkReferenceNumber: z.string().optional(),
    sdkTransID: z.string().optional(),
    sdkVersion: z.string().optional(),
    threeDSCompInd: z.string().optional(),
    threeDSRequestorID: z.string().optional(),
    threeDSRequestorName: z.string().optional(),
    threeDSRequestorURL: z.string().optional(),
    transactionType: z
      .enum([
        "goodsOrServicePurchase",
        "checkAcceptance",
        "accountFunding",
        "quasiCashTransaction",
        "prepaidActivationAndLoad",
      ])
      .optional(),
    whiteListStatus: z.string().optional(),
  })
  .strict();

const threeDS2ResultSchema = z
  .object({
    authenticationValue: z.string().optional(),
    cavvAlgorithm: z.string().optional(),
    dsTransID: z.string().optional(),
    eci: z.string().optional(),
    messageVersion: z.string().optional(),
    threeDSServerTransID: z.string().optional(),
    timestamp: z.string().optional(),
    transStatus: z.string().optional(),
    transStatusReason: z.string().optional(),
    whiteListStatus: z.string().optional(),
  })
  .strict();

const modificationFields = {
  additionalData: additionalDataSchema.optional(),
  merchantAccount: z.string().min(1).describe("The merchant account that processes the payment."),
  mpiData: threeDSecureDataSchema.optional(),
  originalMerchantReference: z.string().optional(),
  originalReference: z.string().optional(),
  reference: z.string().max(80).optional(),
  splits: z.array(splitSchema).optional(),
  tenderReference: z.string().optional(),
  uniqueTerminalId: z.string().optional(),
};

const modificationSchema = z
  .object({
    ...modificationFields,
    modificationAmount: amountSchema.optional(),
  })
  .strict();

const captureLikeSchema = z
  .object({
    ...modificationFields,
    modificationAmount: amountSchema.describe("The amount to capture or refund."),
  })
  .strict();

const cancelOrRefundSchema = z
  .object({
    ...modificationFields,
    originalReference: z.string().min(1),
  })
  .strict();

const technicalCancelSchema = z
  .object({
    ...modificationFields,
    originalMerchantReference: z.string().min(1),
  })
  .strict();

const donateSchema = z
  .object({
    donationAccount: z.string().min(1).describe("The Adyen account name of the charity."),
    merchantAccount: z.string().min(1),
    modificationAmount: amountSchema,
    originalReference: z.string().optional(),
    reference: z.string().max(80).optional(),
  })
  .strict();

const pspReferenceSchema = z
  .object({
    merchantAccount: z.string().min(1),
    pspReference: z.string().min(1),
  })
  .strict();

const paymentFields = {
  accountInfo: accountInfoSchema.optional(),
  additionalAmount: amountSchema.optional(),
  additionalData: additionalDataSchema.optional(),
  amount: amountSchema.describe("The amount for the transaction."),
  billingAddress: addressSchema.optional(),
  browserInfo: browserInfoSchema.optional(),
  captureDelayHours: z.number().int().optional(),
  card: cardSchema.optional(),
  dateOfBirth: z.string().optional(),
  deliveryAddress: addressSchema.optional(),
  deliveryDate: z.string().optional(),
  deviceFingerprint: z.string().max(5000).optional(),
  enableRealTimeUpdate: z.boolean().optional(),
  entityType: z.enum(["NaturalPerson", "CompanyName"]).optional(),
  fraudOffset: z.number().int().optional(),
  fundingSource: z.enum(["credit", "debit"]).optional(),
  installments: installmentsSchema.optional(),
  mandate: mandateSchema.optional(),
  mcc: z.string().optional(),
  merchantAccount: z.string().min(1),
  merchantOrderReference: z.string().optional(),
  merchantRiskIndicator: merchantRiskIndicatorSchema.optional(),
  metadata: z.record(z.string()).optional(),
  mpiData: threeDSecureDataSchema.optional(),
  nationality: z.string().length(2).optional(),
  orderReference: z.string().optional(),
  recurring: recurringSchema.optional(),
  recurringProcessingModel: z.enum(["CardOnFile", "Subscription", "UnscheduledCardOnFile"]).optional(),
  reference: z.string().max(80),
  selectedBrand: z.string().optional(),
  selectedRecurringDetailReference: z.string().optional(),
  sessionId: z.string().optional(),
  shopperEmail: z.string().optional(),
  shopperIP: z.string().optional(),
  shopperInteraction: z.enum(["Ecommerce", "ContAuth", "Moto", "POS"]).optional(),
  shopperLocale: z.string().optional(),
  shopperName: z.object({ firstName: z.string(), lastName: z.string() }).strict().optional(),
  shopperReference: z.string().min(3).optional(),
  shopperStatement: z.string().optional(),
  socialSecurityNumber: z.string().optional(),
  splits: z.array(splitSchema).optional(),
  store: z.string().min(1).max(16).optional(),
  telephoneNumber: z.string().optional(),
  threeDS2RequestData: threeDS2RequestDataSchema.optional(),
  threeDSAuthenticationOnly: z.boolean().optional(),
  totalsGroup: z.string().min(1).max(16).optional(),
  trustedShopper: z.boolean().optional(),
};

const authoriseSchema = z.object({ ...paymentFields }).strict();

const authorise3dSchema = z
  .object({
    ...paymentFields,
    md: z.string().min(1).describe("The payment session identifier returned by the issuer."),
    paResponse: z.string().min(1).describe("The PaRes value received from the issuer."),
  })
  .strict();

const authorise3ds2Schema = z
  .object({
    ...paymentFields,
    threeDS2Result: threeDS2ResultSchema.optional(),
    threeDS2Token: z.string().optional().describe("The ThreeDS2Token returned by /authorise."),
  })
  .strict();

export const adjustAuthorisationInput = modificationSchema;
export const authoriseInputSchema = authoriseSchema;
export const authorise3dInputSchema = authorise3dSchema;
export const authorise3ds2InputSchema = authorise3ds2Schema;
export const cancelInput = modificationSchema;
export const cancelOrRefundInputSchema = cancelOrRefundSchema;
export const captureInput = captureLikeSchema;
export const donateInputSchema = donateSchema;
export const authenticationResultInput = pspReferenceSchema;
export const refundInput = captureLikeSchema;
export const retrieve3ds2ResultInput = pspReferenceSchema;
export const technicalCancelInput = technicalCancelSchema;
export const voidPendingRefundInput = modificationSchema;

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

type ModificationInput = z.infer<typeof modificationSchema>;
type AuthoriseInput = z.infer<typeof authoriseSchema>;

function toModification(parsed: ModificationInput): ModificationRequest {
  const body: ModificationRequest = { merchantAccount: parsed.merchantAccount };
  if (parsed.additionalData) body.additionalData = parsed.additionalData;
  if (parsed.modificationAmount) body.modificationAmount = parsed.modificationAmount;
  if (parsed.mpiData) body.mpiData = parsed.mpiData as ThreeDSecureData;
  if (parsed.originalMerchantReference) body.originalMerchantReference = parsed.originalMerchantReference;
  if (parsed.originalReference) body.originalReference = parsed.originalReference;
  if (parsed.reference) body.reference = parsed.reference;
  if (parsed.splits) body.splits = parsed.splits as Split[];
  if (parsed.tenderReference) body.tenderReference = parsed.tenderReference;
  if (parsed.uniqueTerminalId) body.uniqueTerminalId = parsed.uniqueTerminalId;
  return body;
}

function toPayment(parsed: AuthoriseInput): PaymentRequest {
  const body: PaymentRequest = {
    amount: parsed.amount,
    merchantAccount: parsed.merchantAccount,
    reference: parsed.reference,
  };
  if (parsed.accountInfo) body.accountInfo = parsed.accountInfo as AccountInfo;
  if (parsed.additionalAmount) body.additionalAmount = parsed.additionalAmount;
  if (parsed.additionalData) body.additionalData = parsed.additionalData;
  if (parsed.billingAddress) body.billingAddress = parsed.billingAddress as Address;
  if (parsed.browserInfo) body.browserInfo = parsed.browserInfo as BrowserInfo;
  if (parsed.captureDelayHours !== undefined) body.captureDelayHours = parsed.captureDelayHours;
  if (parsed.card) body.card = parsed.card as Card;
  if (parsed.dateOfBirth) body.dateOfBirth = parsed.dateOfBirth;
  if (parsed.deliveryAddress) body.deliveryAddress = parsed.deliveryAddress as Address;
  if (parsed.deliveryDate) body.deliveryDate = parsed.deliveryDate;
  if (parsed.deviceFingerprint) body.deviceFingerprint = parsed.deviceFingerprint;
  if (parsed.enableRealTimeUpdate !== undefined) body.enableRealTimeUpdate = parsed.enableRealTimeUpdate;
  if (parsed.entityType) body.entityType = parsed.entityType;
  if (parsed.fraudOffset !== undefined) body.fraudOffset = parsed.fraudOffset;
  if (parsed.fundingSource) body.fundingSource = parsed.fundingSource;
  if (parsed.installments) body.installments = parsed.installments as Installments;
  if (parsed.mandate) body.mandate = parsed.mandate as Mandate;
  if (parsed.mcc) body.mcc = parsed.mcc;
  if (parsed.merchantOrderReference) body.merchantOrderReference = parsed.merchantOrderReference;
  if (parsed.merchantRiskIndicator)
    body.merchantRiskIndicator = parsed.merchantRiskIndicator as MerchantRiskIndicator;
  if (parsed.metadata) body.metadata = parsed.metadata;
  if (parsed.mpiData) body.mpiData = parsed.mpiData as ThreeDSecureData;
  if (parsed.nationality) body.nationality = parsed.nationality;
  if (parsed.orderReference) body.orderReference = parsed.orderReference;
  if (parsed.recurring) body.recurring = parsed.recurring as Recurring;
  if (parsed.recurringProcessingModel) body.recurringProcessingModel = parsed.recurringProcessingModel;
  if (parsed.selectedBrand) body.selectedBrand = parsed.selectedBrand;
  if (parsed.selectedRecurringDetailReference)
    body.selectedRecurringDetailReference = parsed.selectedRecurringDetailReference;
  if (parsed.sessionId) body.sessionId = parsed.sessionId;
  if (parsed.shopperEmail) body.shopperEmail = parsed.shopperEmail;
  if (parsed.shopperIP) body.shopperIP = parsed.shopperIP;
  if (parsed.shopperInteraction) body.shopperInteraction = parsed.shopperInteraction;
  if (parsed.shopperLocale) body.shopperLocale = parsed.shopperLocale;
  if (parsed.shopperName) body.shopperName = parsed.shopperName;
  if (parsed.shopperReference) body.shopperReference = parsed.shopperReference;
  if (parsed.shopperStatement) body.shopperStatement = parsed.shopperStatement;
  if (parsed.socialSecurityNumber) body.socialSecurityNumber = parsed.socialSecurityNumber;
  if (parsed.splits) body.splits = parsed.splits as Split[];
  if (parsed.store) body.store = parsed.store;
  if (parsed.telephoneNumber) body.telephoneNumber = parsed.telephoneNumber;
  if (parsed.threeDS2RequestData)
    body.threeDS2RequestData = parsed.threeDS2RequestData as ThreeDS2RequestData;
  if (parsed.threeDSAuthenticationOnly !== undefined)
    body.threeDSAuthenticationOnly = parsed.threeDSAuthenticationOnly;
  if (parsed.totalsGroup) body.totalsGroup = parsed.totalsGroup;
  if (parsed.trustedShopper !== undefined) body.trustedShopper = parsed.trustedShopper;
  return body;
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
        client.adjustAuthorisation(toModification(adjustAuthorisationInput.parse(input))),
    },
    {
      name: "authorise",
      description: "Create a payment with a unique reference and attempt to obtain an authorisation hold.",
      method: "POST",
      path: "/authorise",
      inputSchema: authoriseSchema,
      handler: async (input: unknown): Promise<PaymentResult> =>
        client.authorise(toPayment(authoriseSchema.parse(input))),
    },
    {
      name: "authorise3d",
      description: "Complete a 3D Secure 1 authorisation using the md and paResponse from the issuer.",
      method: "POST",
      path: "/authorise3d",
      inputSchema: authorise3dSchema,
      handler: async (input: unknown): Promise<PaymentResult> => {
        const parsed = authorise3dSchema.parse(input);
        const body: PaymentRequest3d = { ...toPayment(parsed), md: parsed.md, paResponse: parsed.paResponse };
        return client.authorise3d(body);
      },
    },
    {
      name: "authorise3ds2",
      description: "Complete a 3D Secure 2 authorisation using the threeDS2Token and threeDS2Result.",
      method: "POST",
      path: "/authorise3ds2",
      inputSchema: authorise3ds2Schema,
      handler: async (input: unknown): Promise<PaymentResult> => {
        const parsed = authorise3ds2Schema.parse(input);
        const body: PaymentRequest3ds2 = toPayment(parsed);
        if (parsed.threeDS2Result) body.threeDS2Result = parsed.threeDS2Result as ThreeDS2Result;
        if (parsed.threeDS2Token) body.threeDS2Token = parsed.threeDS2Token;
        return client.authorise3ds2(body);
      },
    },
    {
      name: "cancel",
      description: "Cancel the authorisation hold on a payment and return a modification reference.",
      method: "POST",
      path: "/cancel",
      inputSchema: cancelInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.cancel(toModification(cancelInput.parse(input))),
    },
    {
      name: "cancelOrRefund",
      description: "Cancel a payment that is not captured yet, or refund it when it already was captured.",
      method: "POST",
      path: "/cancelOrRefund",
      inputSchema: cancelOrRefundSchema,
      handler: async (input: unknown): Promise<ModificationResult> => {
        const parsed = cancelOrRefundSchema.parse(input);
        const body: CancelOrRefundRequest = {
          ...toModification(parsed),
          originalReference: parsed.originalReference,
        };
        return client.cancelOrRefund(body);
      },
    },
    {
      name: "capture",
      description: "Capture the authorisation hold on a payment, fully or partially.",
      method: "POST",
      path: "/capture",
      inputSchema: captureInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.capture(toModification(captureInput.parse(input))),
    },
    {
      name: "donate",
      description: "Schedule a donation using the payment details of the original payment.",
      method: "POST",
      path: "/donate",
      inputSchema: donateSchema,
      handler: async (input: unknown): Promise<ModificationResult> => {
        const parsed = donateSchema.parse(input);
        const body: DonationRequest = {
          donationAccount: parsed.donationAccount,
          merchantAccount: parsed.merchantAccount,
          modificationAmount: parsed.modificationAmount,
        };
        if (parsed.originalReference) body.originalReference = parsed.originalReference;
        if (parsed.reference) body.reference = parsed.reference;
        return client.donate(body);
      },
    },
    {
      name: "getAuthenticationResult",
      description: "Return the authentication result after performing a 3D Secure authentication only.",
      method: "POST",
      path: "/getAuthenticationResult",
      inputSchema: authenticationResultInput,
      handler: async (input: unknown): Promise<AuthenticationResultResponse> => {
        const parsed = authenticationResultInput.parse(input);
        const body: AuthenticationResultRequest = {
          merchantAccount: parsed.merchantAccount,
          pspReference: parsed.pspReference,
        };
        return client.getAuthenticationResult(body);
      },
    },
    {
      name: "refund",
      description: "Refund a payment that has previously been captured, fully or partially.",
      method: "POST",
      path: "/refund",
      inputSchema: refundInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.refund(toModification(refundInput.parse(input))),
    },
    {
      name: "retrieve3ds2Result",
      description: "Retrieve the threeDS2Result after performing a 3D Secure 2 authentication only.",
      method: "POST",
      path: "/retrieve3ds2Result",
      inputSchema: retrieve3ds2ResultInput,
      handler: async (input: unknown): Promise<ThreeDS2ResultResponse> => {
        const parsed = retrieve3ds2ResultInput.parse(input);
        const body: ThreeDS2ResultRequest = {
          merchantAccount: parsed.merchantAccount,
          pspReference: parsed.pspReference,
        };
        return client.retrieve3ds2Result(body);
      },
    },
    {
      name: "technicalCancel",
      description: "Cancel a payment without the PSP reference of the original request, using your reference.",
      method: "POST",
      path: "/technicalCancel",
      inputSchema: technicalCancelInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.technicalCancel(toModification(technicalCancelInput.parse(input))),
    },
    {
      name: "voidPendingRefund",
      description: "Cancel an unreferenced refund request before it has been completed.",
      method: "POST",
      path: "/voidPendingRefund",
      inputSchema: voidPendingRefundInput,
      handler: async (input: unknown): Promise<ModificationResult> =>
        client.voidPendingRefund(toModification(voidPendingRefundInput.parse(input))),
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
