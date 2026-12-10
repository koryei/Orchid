/**
 * Semantic MCP server for the Adyen Payment API (v67).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PaymentClient,
  type AuthenticationResultRequest,
  type AuthenticationResultResponse,
  type CancelOrRefundRequest,
  type DonationRequest,
  type ModificationRequest,
  type ModificationResult,
  type PaymentRequest,
  type PaymentRequest3d,
  type PaymentRequest3ds2,
  type PaymentResult,
  type SDKConfig,
  type ThreeDS2ResultRequest,
  type ThreeDS2ResultResponse,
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
    challengeCancel: z.enum(["01", "02", "03", "04", "05", "06", "07"]).optional(),
    directoryResponse: z.enum(["A", "C", "D", "I", "N", "R", "U", "Y"]).optional(),
    dsTransID: z.string().optional(),
    eci: z.string().optional(),
    riskScore: z.string().optional(),
    threeDSVersion: z.string().optional(),
    transStatusReason: z.string().optional(),
    xid: z.string().optional(),
  })
  .strict();

const threeDS2ResultSchema = z
  .object({
    authenticationValue: z.string().optional(),
    cavvAlgorithm: z.string().optional(),
    challengeCancel: z.enum(["01", "02", "03", "04", "05", "06", "07"]).optional(),
    dsTransID: z.string().optional(),
    eci: z.string().optional(),
    exemptionIndicator: z.enum(["lowValue", "secureCorporate", "trustedBeneficiary", "transactionRiskAnalysis"]).optional(),
    messageVersion: z.string().optional(),
    riskScore: z.string().optional(),
    threeDSServerTransID: z.string().optional(),
    timestamp: z.string().optional(),
    transStatus: z.string().optional(),
    transStatusReason: z.string().optional(),
    whiteListStatus: z.string().optional(),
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

const modificationInput = z
  .object({
    ...modificationFields,
    modificationAmount: amountSchema.optional(),
  })
  .strict();

const captureLikeInput = z
  .object({
    ...modificationFields,
    modificationAmount: amountSchema.describe("The amount to capture or refund."),
  })
  .strict();

const cancelOrRefundInput = z
  .object({
    ...modificationFields,
    originalReference: z.string().min(1),
  })
  .strict();

const donateInput = z
  .object({
    donationAccount: z.string().min(1).describe("The Adyen account name of the charity."),
    merchantAccount: z.string().min(1),
    modificationAmount: amountSchema,
    originalReference: z.string().optional(),
    reference: z.string().max(80).optional(),
  })
  .strict();

const pspReferenceInput = z
  .object({
    merchantAccount: z.string().min(1),
    pspReference: z.string().min(1),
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

const addressSchema = z
  .object({
    city: z.string(),
    country: z.string().length(2),
    houseNumberOrName: z.string(),
    postalCode: z.string(),
    stateOrProvince: z.string().optional(),
    street: z.string(),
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

const installmentsSchema = z
  .object({
    plan: z.enum(["regular", "revolving"]).optional(),
    value: z.number().int(),
  })
  .strict();

const threeDS2RequestDataSchema = z
  .object({
    acquirerBIN: z.string().optional(),
    acquirerMerchantID: z.string().optional(),
    challengeIndicator: z
      .enum(["noPreference", "requestNoChallenge", "requestChallenge", "requestChallengeAsMandate"])
      .optional(),
    deviceChannel: z.string().min(1),
    mcc: z.string().optional(),
    merchantName: z.string().optional(),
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

const paymentFields = {
  additionalAmount: amountSchema.optional(),
  additionalData: additionalDataSchema.optional(),
  amount: amountSchema.describe("The amount for the transaction."),
  bankAccount: bankAccountSchema.optional(),
  billingAddress: addressSchema.optional(),
  browserInfo: browserInfoSchema.optional(),
  captureDelayHours: z.number().int().optional(),
  card: cardSchema.optional(),
  dateOfBirth: z.string().optional(),
  deliveryAddress: addressSchema.optional(),
  deliveryDate: z.string().optional(),
  deviceFingerprint: z.string().max(5000).optional(),
  entityType: z.enum(["NaturalPerson", "CompanyName"]).optional(),
  fraudOffset: z.number().int().optional(),
  fundingSource: z.enum(["credit", "debit"]).optional(),
  installments: installmentsSchema.optional(),
  mcc: z.string().optional(),
  merchantAccount: z.string().min(1),
  merchantOrderReference: z.string().optional(),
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
  shopperReference: z.string().optional(),
  shopperStatement: z.string().optional(),
  splits: z.array(splitSchema).optional(),
  store: z.string().optional(),
  telephoneNumber: z.string().optional(),
  threeDS2RequestData: threeDS2RequestDataSchema.optional(),
  threeDSAuthenticationOnly: z.boolean().optional(),
  totalsGroup: z.string().optional(),
  trustedShopper: z.boolean().optional(),
};

const authoriseInput = z.object({ ...paymentFields }).strict();

const authorise3dInput = z
  .object({
    ...paymentFields,
    md: z.string().min(1).describe("The payment session identifier returned by the card issuer."),
    paResponse: z.string().min(1).describe("The PaRes value received from the card issuer."),
  })
  .strict();

const authorise3ds2Input = z
  .object({
    ...paymentFields,
    threeDS2Result: threeDS2ResultSchema.optional(),
    threeDS2Token: z.string().optional().describe("The ThreeDS2Token returned by /authorise."),
  })
  .strict();

export const adjustAuthorisationInput = modificationInput;
export const authoriseInputSchema = authoriseInput;
export const authorise3dInputSchema = authorise3dInput;
export const authorise3ds2InputSchema = authorise3ds2Input;
export const cancelInput = modificationInput;
export const cancelOrRefundInputSchema = cancelOrRefundInput;
export const captureInput = captureLikeInput;
export const donateInputSchema = donateInput;
export const authenticationResultInput = pspReferenceInput;
export const refundInput = captureLikeInput;
export const retrieve3ds2ResultInput = pspReferenceInput;
export const technicalCancelInput = z
  .object({
    ...modificationFields,
    originalMerchantReference: z.string().min(1),
  })
  .strict();
export const voidPendingRefundInput = modificationInput;

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ModificationPayload {
  additionalData?: Record<string, string>;
  merchantAccount: string;
  modificationAmount?: { currency: string; value: number };
  mpiData?: z.infer<typeof threeDSecureDataSchema>;
  originalMerchantReference?: string;
  originalReference?: string;
  reference?: string;
  splits?: z.infer<typeof splitSchema>[];
  tenderReference?: string;
  uniqueTerminalId?: string;
}

function toModification(parsed: ModificationPayload): ModificationRequest {
  return {
    merchantAccount: parsed.merchantAccount,
    ...(parsed.additionalData ? { additionalData: parsed.additionalData } : {}),
    ...(parsed.modificationAmount ? { modificationAmount: parsed.modificationAmount } : {}),
    ...(parsed.mpiData ? { mpiData: parsed.mpiData } : {}),
    ...(parsed.originalMerchantReference ? { originalMerchantReference: parsed.originalMerchantReference } : {}),
    ...(parsed.originalReference ? { originalReference: parsed.originalReference } : {}),
    ...(parsed.reference ? { reference: parsed.reference } : {}),
    ...(parsed.splits ? { splits: parsed.splits } : {}),
    ...(parsed.tenderReference ? { tenderReference: parsed.tenderReference } : {}),
    ...(parsed.uniqueTerminalId ? { uniqueTerminalId: parsed.uniqueTerminalId } : {}),
  };
}

function toPayment(parsed: z.infer<typeof authoriseInput>): PaymentRequest {
  return {
    amount: parsed.amount,
    merchantAccount: parsed.merchantAccount,
    reference: parsed.reference,
    ...(parsed.additionalAmount ? { additionalAmount: parsed.additionalAmount } : {}),
    ...(parsed.additionalData ? { additionalData: parsed.additionalData } : {}),
    ...(parsed.bankAccount ? { bankAccount: parsed.bankAccount } : {}),
    ...(parsed.billingAddress ? { billingAddress: parsed.billingAddress } : {}),
    ...(parsed.browserInfo ? { browserInfo: parsed.browserInfo } : {}),
    ...(parsed.captureDelayHours !== undefined ? { captureDelayHours: parsed.captureDelayHours } : {}),
    ...(parsed.card ? { card: parsed.card } : {}),
    ...(parsed.dateOfBirth ? { dateOfBirth: parsed.dateOfBirth } : {}),
    ...(parsed.deliveryAddress ? { deliveryAddress: parsed.deliveryAddress } : {}),
    ...(parsed.deliveryDate ? { deliveryDate: parsed.deliveryDate } : {}),
    ...(parsed.deviceFingerprint ? { deviceFingerprint: parsed.deviceFingerprint } : {}),
    ...(parsed.entityType ? { entityType: parsed.entityType } : {}),
    ...(parsed.fraudOffset !== undefined ? { fraudOffset: parsed.fraudOffset } : {}),
    ...(parsed.fundingSource ? { fundingSource: parsed.fundingSource } : {}),
    ...(parsed.installments ? { installments: parsed.installments } : {}),
    ...(parsed.mcc ? { mcc: parsed.mcc } : {}),
    ...(parsed.merchantOrderReference ? { merchantOrderReference: parsed.merchantOrderReference } : {}),
    ...(parsed.metadata ? { metadata: parsed.metadata } : {}),
    ...(parsed.mpiData ? { mpiData: parsed.mpiData } : {}),
    ...(parsed.nationality ? { nationality: parsed.nationality } : {}),
    ...(parsed.orderReference ? { orderReference: parsed.orderReference } : {}),
    ...(parsed.recurring ? { recurring: parsed.recurring } : {}),
    ...(parsed.recurringProcessingModel ? { recurringProcessingModel: parsed.recurringProcessingModel } : {}),
    ...(parsed.selectedBrand ? { selectedBrand: parsed.selectedBrand } : {}),
    ...(parsed.selectedRecurringDetailReference
      ? { selectedRecurringDetailReference: parsed.selectedRecurringDetailReference }
      : {}),
    ...(parsed.sessionId ? { sessionId: parsed.sessionId } : {}),
    ...(parsed.shopperEmail ? { shopperEmail: parsed.shopperEmail } : {}),
    ...(parsed.shopperIP ? { shopperIP: parsed.shopperIP } : {}),
    ...(parsed.shopperInteraction ? { shopperInteraction: parsed.shopperInteraction } : {}),
    ...(parsed.shopperLocale ? { shopperLocale: parsed.shopperLocale } : {}),
    ...(parsed.shopperReference ? { shopperReference: parsed.shopperReference } : {}),
    ...(parsed.shopperStatement ? { shopperStatement: parsed.shopperStatement } : {}),
    ...(parsed.splits ? { splits: parsed.splits } : {}),
    ...(parsed.store ? { store: parsed.store } : {}),
    ...(parsed.telephoneNumber ? { telephoneNumber: parsed.telephoneNumber } : {}),
    ...(parsed.threeDS2RequestData ? { threeDS2RequestData: parsed.threeDS2RequestData } : {}),
    ...(parsed.threeDSAuthenticationOnly !== undefined
      ? { threeDSAuthenticationOnly: parsed.threeDSAuthenticationOnly }
      : {}),
    ...(parsed.totalsGroup ? { totalsGroup: parsed.totalsGroup } : {}),
    ...(parsed.trustedShopper !== undefined ? { trustedShopper: parsed.trustedShopper } : {}),
  };
}

/** Build the MCP tool list bound to a client configuration. */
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
      inputSchema: authoriseInput,
      handler: async (input: unknown): Promise<PaymentResult> => client.authorise(toPayment(authoriseInput.parse(input))),
    },
    {
      name: "authorise3d",
      description: "Complete a 3D Secure 1 authorisation using the md and paResponse from the issuer.",
      method: "POST",
      path: "/authorise3d",
      inputSchema: authorise3dInput,
      handler: async (input: unknown): Promise<PaymentResult> => {
        const parsed = authorise3dInput.parse(input);
        const body: PaymentRequest3d = { ...toPayment(parsed), md: parsed.md, paResponse: parsed.paResponse };
        return client.authorise3d(body);
      },
    },
    {
      name: "authorise3ds2",
      description: "Complete a 3D Secure 2 authorisation using the threeDS2Token and threeDS2Result.",
      method: "POST",
      path: "/authorise3ds2",
      inputSchema: authorise3ds2Input,
      handler: async (input: unknown): Promise<PaymentResult> => {
        const parsed = authorise3ds2Input.parse(input);
        const body: PaymentRequest3ds2 = {
          ...toPayment(parsed),
          ...(parsed.threeDS2Token ? { threeDS2Token: parsed.threeDS2Token } : {}),
          ...(parsed.threeDS2Result ? { threeDS2Result: parsed.threeDS2Result } : {}),
        };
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
      inputSchema: cancelOrRefundInput,
      handler: async (input: unknown): Promise<ModificationResult> => {
        const parsed = cancelOrRefundInput.parse(input);
        const body: CancelOrRefundRequest = { ...toModification(parsed), originalReference: parsed.originalReference };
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
      inputSchema: donateInput,
      handler: async (input: unknown): Promise<ModificationResult> => {
        const parsed = donateInput.parse(input);
        const body: DonationRequest = {
          donationAccount: parsed.donationAccount,
          merchantAccount: parsed.merchantAccount,
          modificationAmount: parsed.modificationAmount,
          ...(parsed.originalReference ? { originalReference: parsed.originalReference } : {}),
          ...(parsed.reference ? { reference: parsed.reference } : {}),
        };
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

/** Look up a tool by name. */
export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
