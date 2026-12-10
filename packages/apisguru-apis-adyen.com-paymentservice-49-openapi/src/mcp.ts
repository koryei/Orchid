/**
 * Semantic MCP server for the Adyen Payment API v49.
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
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
  type TechnicalCancelRequest,
  type ThreeDS2ResultResponse,
  type VoidPendingRefundRequest,
} from "./client.js";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("Three-character ISO currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const addressSchema = z
  .object({
    city: z.string().min(1).describe("The name of the city."),
    country: z.string().length(2).describe("Two-character ISO-3166-1 alpha-2 country code."),
    houseNumberOrName: z.string().min(1).describe("The number or name of the house."),
    postalCode: z.string().min(1).describe("The postal code."),
    stateOrProvince: z.string().optional().describe("Two-character ISO 3166-2 state or province code."),
    street: z.string().min(1).describe("The name of the street, without the house number."),
  })
  .strict();

const cardSchema = z
  .object({
    cvc: z.string().min(1).max(20).optional().describe("Card verification code."),
    expiryMonth: z.string().min(1).max(2).optional().describe("Card expiry month, zero padded."),
    expiryYear: z.string().length(4).optional().describe("Card expiry year, four digits."),
    holderName: z.string().min(1).max(50).optional().describe("Name of the cardholder."),
    issueNumber: z.string().optional().describe("Issue number for some UK debit cards."),
    number: z.string().min(4).max(19).optional().describe("Card number without separators."),
    startMonth: z.string().optional().describe("Month component of the start date."),
    startYear: z.string().optional().describe("Year component of the start date."),
  })
  .strict();

const browserInfoSchema = z
  .object({
    acceptHeader: z.string().min(1).describe("Accept header value of the shopper's browser."),
    colorDepth: z.number().int().describe("Color depth of the shopper's browser in bits per pixel."),
    javaEnabled: z.boolean().describe("Whether the shopper's browser can execute Java."),
    javaScriptEnabled: z.boolean().optional().describe("Whether the shopper's browser can execute JavaScript."),
    language: z.string().min(1).describe("Navigator language value of the shopper's browser."),
    screenHeight: z.number().int().describe("Total height of the shopper's device screen in pixels."),
    screenWidth: z.number().int().describe("Total width of the shopper's device screen in pixels."),
    timeZoneOffset: z.number().int().describe("Time difference between UTC and browser local time, in minutes."),
    userAgent: z.string().min(1).describe("User agent value of the shopper's browser."),
  })
  .strict();

const nameSchema = z
  .object({
    firstName: z.string().min(1).describe("The first name."),
    lastName: z.string().min(1).describe("The last name."),
  })
  .strict();

const recurringSchema = z
  .object({
    contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional().describe("Type of recurring contract."),
    recurringDetailName: z.string().optional().describe("Descriptive name for this recurring detail."),
    recurringExpiry: z.string().optional().describe("Date after which no further authorisations are performed."),
    recurringFrequency: z.string().optional().describe("Minimum number of days between authorisations."),
    tokenService: z
      .enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"])
      .optional()
      .describe("Name of the token service."),
  })
  .strict();

const splitSchema = z
  .object({
    account: z.string().optional().describe("Unique identifier of the account the split amount is booked to."),
    amount: z
      .object({
        currency: z.string().length(3).optional().describe("ISO currency code of the split amount."),
        value: z.number().int().describe("Split amount in minor units."),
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

const threeDSecureDataSchema = z
  .object({
    authenticationResponse: z.enum(["Y", "N", "U", "A"]).optional().describe("Authentication response from the shopper."),
    cavv: z.string().optional().describe("Cardholder authentication value, base64 encoded."),
    cavvAlgorithm: z.string().optional().describe("CAVV algorithm used."),
    directoryResponse: z
      .enum(["A", "C", "D", "I", "N", "R", "U", "Y"])
      .optional()
      .describe("Enrollment or transStatus response from the directory server."),
    dsTransID: z.string().optional().describe("Directory Server transaction identifier."),
    eci: z.string().optional().describe("The electronic commerce indicator."),
    threeDSVersion: z.string().optional().describe("The version of the 3D Secure protocol."),
    xid: z.string().optional().describe("3D Secure 1 transaction identifier, base64 encoded."),
  })
  .strict();

const deviceRenderOptionsSchema = z
  .object({
    sdkInterface: z.enum(["native", "html", "both"]).optional().describe("Supported SDK interface types."),
    sdkUiType: z
      .array(z.enum(["multiSelect", "otherHtml", "outOfBand", "singleSelect", "text"]))
      .optional()
      .describe("UI types supported for displaying challenges."),
  })
  .strict();

const threeDS2RequestDataSchema = z
  .object({
    acquirerBIN: z.string().optional().describe("Acquiring BIN enrolled for 3D Secure 2."),
    acquirerMerchantID: z.string().optional().describe("Merchant ID enrolled for 3D Secure 2 by the acquirer."),
    authenticationOnly: z.boolean().optional().describe("Only perform 3D Secure 2 authentication, not authorisation."),
    challengeIndicator: z
      .enum(["noPreference", "requestNoChallenge", "requestChallenge", "requestChallengeAsMandate"])
      .optional()
      .describe("Preference for receiving a challenge from the issuer."),
    deviceChannel: z.string().min(1).describe("The environment of the shopper: app or browser."),
    deviceRenderOptions: deviceRenderOptionsSchema
      .optional()
      .describe("Display options for the 3D Secure 2 SDK."),
    mcc: z.string().optional().describe("Four-digit merchant category code."),
    merchantName: z.string().max(40).optional().describe("Merchant name presented to the shopper."),
    messageVersion: z.string().optional().describe("3D Secure 2 protocol version."),
    notificationURL: z.string().optional().describe("URL where the issuer sends the CRes."),
    sdkAppID: z.string().optional().describe("sdkAppID value received from the 3D Secure 2 SDK."),
    sdkEncData: z.string().optional().describe("sdkEncData value received from the 3D Secure 2 SDK."),
    sdkEphemPubKey: z
      .object({
        crv: z.string().optional(),
        kty: z.string().optional(),
        x: z.string().optional(),
        y: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("Ephemeral public key received from the 3D Secure 2 SDK."),
    sdkMaxTimeout: z.number().int().optional().describe("Maximum time in minutes for the authentication process."),
    sdkReferenceNumber: z.string().optional().describe("sdkReferenceNumber from the 3D Secure 2 SDK."),
    sdkTransID: z.string().optional().describe("sdkTransID from the 3D Secure 2 SDK."),
    sdkVersion: z.string().optional().describe("Version of the 3D Secure 2 mobile SDK."),
    threeDSCompInd: z.string().optional().describe("Completion indicator for device fingerprinting."),
    threeDSRequestorID: z.string().optional().describe("3D Secure requestor identifier."),
    threeDSRequestorName: z.string().optional().describe("3D Secure requestor name."),
    threeDSRequestorURL: z.string().optional().describe("URL shown to the shopper on technical errors."),
    whiteListStatus: z.string().optional().describe("whiteListStatus from a previous 3D Secure 2 transaction."),
  })
  .strict();

const accountInfoSchema = z
  .object({
    accountAgeIndicator: z
      .enum(["notApplicable", "thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
      .optional()
      .describe("Length of time since the shopper account was created."),
    accountChangeDate: z.string().optional().describe("Date the shopper's account was last changed."),
    accountChangeIndicator: z
      .enum(["thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
      .optional()
      .describe("Length of time since the shopper's account was updated."),
    accountCreationDate: z.string().optional().describe("Date the shopper's account was created."),
    addCardAttemptsDay: z.number().int().optional().describe("Card add attempts in the last day."),
    deliveryAddressUsageDate: z.string().optional().describe("Date the delivery address was first used."),
    deliveryAddressUsageIndicator: z
      .enum(["thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
      .optional()
      .describe("Length of time since the delivery address was first used."),
    homePhone: z.string().optional().describe("Shopper's home phone number."),
    mobilePhone: z.string().optional().describe("Shopper's mobile phone number."),
    passwordChangeDate: z.string().optional().describe("Date the shopper last changed their password."),
    passwordChangeIndicator: z
      .enum(["notApplicable", "thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
      .optional()
      .describe("When the shopper last changed their password."),
    pastTransactionsDay: z.number().int().optional().describe("Transactions from this shopper in the past 24 hours."),
    pastTransactionsYear: z.number().int().optional().describe("Transactions from this shopper in the past year."),
    paymentAccountAge: z.string().optional().describe("Date this payment method was added to the account."),
    paymentAccountIndicator: z
      .enum(["notApplicable", "thisTransaction", "lessThan30Days", "from30To60Days", "moreThan60Days"])
      .optional()
      .describe("Length of time since the payment method was added."),
    purchasesLast6Months: z.number().int().optional().describe("Successful purchases in the last six months."),
    suspiciousActivity: z.boolean().optional().describe("Whether suspicious activity was recorded."),
    workPhone: z.string().optional().describe("Shopper's work phone number."),
  })
  .strict();

const applicationInfoSchema = z
  .object({
    adyenLibrary: z.object({ name: z.string().optional(), version: z.string().optional() }).strict().optional(),
    adyenPaymentSource: z.object({ name: z.string().optional(), version: z.string().optional() }).strict().optional(),
    externalPlatform: z
      .object({
        integrator: z.string().optional(),
        name: z.string().optional(),
        version: z.string().optional(),
      })
      .strict()
      .optional(),
    merchantApplication: z.object({ name: z.string().optional(), version: z.string().optional() }).strict().optional(),
    merchantDevice: z
      .object({
        os: z.string().optional(),
        osVersion: z.string().optional(),
        reference: z.string().optional(),
      })
      .strict()
      .optional(),
    shopperInteractionDevice: z
      .object({
        locale: z.string().optional(),
        os: z.string().optional(),
        osVersion: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const merchantRiskIndicatorSchema = z
  .object({
    addressMatch: z.boolean().optional().describe("Whether the delivery address is identical to the billing address."),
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
      .optional()
      .describe("Indicator regarding the delivery address."),
    deliveryEmail: z.string().optional().describe("Delivery email address for digital goods."),
    deliveryTimeframe: z
      .enum(["electronicDelivery", "sameDayShipping", "overnightShipping", "twoOrMoreDaysShipping"])
      .optional()
      .describe("Estimated delivery timeframe."),
    giftCardAmount: amountSchema.optional().describe("Purchase amount total of prepaid or gift cards."),
    giftCardCount: z.number().int().optional().describe("Total count of prepaid gift cards purchased."),
    preOrderDate: z.string().optional().describe("Expected availability date for a pre-order."),
    preOrderPurchase: z.boolean().optional().describe("Whether the transaction is a pre-order."),
    reorderItems: z.boolean().optional().describe("Whether the shopper purchased the same items before."),
  })
  .strict();

const bankAccountSchema = z
  .object({
    bankAccountNumber: z.string().optional().describe("Bank account number without separators."),
    bankCity: z.string().optional().describe("The bank city."),
    bankLocationId: z.string().optional().describe("Location id of the bank."),
    bankName: z.string().optional().describe("The name of the bank."),
    bic: z.string().optional().describe("Business Identifier Code (SWIFT address)."),
    countryCode: z.string().optional().describe("ISO two-character country code of the bank."),
    iban: z.string().optional().describe("International Bank Account Number."),
    ownerName: z.string().optional().describe("Name of the bank account holder."),
    taxId: z.string().optional().describe("Bank account holder's tax ID."),
  })
  .strict();

const basePaymentFields = {
  accountInfo: accountInfoSchema.optional().describe("Shopper account information for 3D Secure 2."),
  additionalAmount: amountSchema.optional().describe("Amount used for BIN or card verification requests."),
  additionalData: z.record(z.string()).optional().describe("Additional data entries required for the request."),
  amount: amountSchema.describe("The amount information for the transaction."),
  applicationInfo: applicationInfoSchema.optional().describe("Information about your application."),
  bankAccount: bankAccountSchema.optional().describe("Bank account from which the payment should be made."),
  billingAddress: addressSchema.optional().describe("The address where to send the invoice."),
  browserInfo: browserInfoSchema.optional().describe("The shopper's browser information."),
  captureDelayHours: z.number().int().optional().describe("Delay between authorisation and auto-capture, in hours."),
  dateOfBirth: z.string().optional().describe("The shopper's date of birth, ISO-8601."),
  deliveryAddress: addressSchema.optional().describe("The address where the goods are delivered."),
  deliveryDate: z.string().optional().describe("The date and time the goods should be delivered."),
  deviceFingerprint: z.string().max(5000).optional().describe("The shopper's device fingerprint."),
  fraudOffset: z.number().int().optional().describe("Integer added to the normal fraud score."),
  installments: z
    .object({ value: z.number().int().positive().describe("Number of installments.") })
    .strict()
    .optional()
    .describe("Installment settings."),
  mandate: z
    .object({
      amount: z.string().describe("Billing amount in minor units of the recurring transactions."),
      amountRule: z.enum(["max", "exact"]).optional().describe("Limitation rule of the billing amount."),
      billingAttemptsRule: z.enum(["on", "before", "after"]).optional().describe("Rule for the period of debits."),
      billingDay: z.string().optional().describe("Day on which the recurring debit can happen."),
      endsAt: z.string().describe("End date of the billing plan, YYYY-MM-DD."),
      frequency: z
        .enum(["adhoc", "daily", "weekly", "biWeekly", "monthly", "quarterly", "halfYearly", "yearly"])
        .describe("Frequency with which the shopper is charged."),
      remarks: z.string().optional().describe("Message shown to the shopper on the approval screen."),
      startsAt: z.string().optional().describe("Start date of the billing plan, YYYY-MM-DD."),
    })
    .strict()
    .optional()
    .describe("Mandate details to initiate a recurring transaction."),
  mcc: z.string().optional().describe("Merchant category code."),
  merchantAccount: z.string().min(1).describe("The merchant account identifier."),
  merchantOrderReference: z.string().optional().describe("Reference linking multiple transactions of an order."),
  merchantRiskIndicator: merchantRiskIndicatorSchema.optional().describe("Additional risk fields for 3D Secure 2."),
  metadata: z.record(z.string()).optional().describe("Metadata key-value pairs."),
  mpiData: threeDSecureDataSchema.optional().describe("Authentication data produced by an MPI."),
  nationality: z.string().length(2).optional().describe("Two-character country code of the shopper's nationality."),
  orderReference: z.string().optional().describe("pspReference of the first partial payment."),
  recurring: recurringSchema.optional().describe("Recurring settings for the payment."),
  recurringProcessingModel: z
    .enum(["CardOnFile", "Subscription", "UnscheduledCardOnFile"])
    .optional()
    .describe("Defines a recurring payment type."),
  reference: z.string().min(1).describe("The reference that uniquely identifies the payment."),
  selectedBrand: z.string().optional().describe("Brand to process the transaction with."),
  selectedRecurringDetailReference: z
    .string()
    .optional()
    .describe("Recurring detail to use, or LATEST for the most recent one."),
  sessionId: z.string().optional().describe("A session ID used to identify a payment session."),
  shopperEmail: z.string().optional().describe("The shopper's email address."),
  shopperIP: z.string().optional().describe("The shopper's IP address."),
  shopperInteraction: z
    .enum(["Ecommerce", "ContAuth", "Moto", "POS"])
    .optional()
    .describe("Sales channel through which the shopper gives card details."),
  shopperLocale: z.string().optional().describe("Language and country code combination for the payment."),
  shopperName: nameSchema.optional().describe("The shopper's full name."),
  shopperReference: z.string().optional().describe("Your reference that uniquely identifies the shopper."),
  shopperStatement: z.string().optional().describe("Text shown on the shopper's bank statement."),
  socialSecurityNumber: z.string().optional().describe("The shopper's social security number."),
  splits: z.array(splitSchema).optional().describe("How the payment is split between accounts."),
  store: z.string().min(1).max(16).optional().describe("The store processing the payment."),
  telephoneNumber: z.string().optional().describe("The shopper's telephone number."),
  totalsGroup: z.string().min(1).max(16).optional().describe("Reference value to aggregate sales totals in reporting."),
  trustedShopper: z.boolean().optional().describe("Set to true to route the payment to a trusted MID."),
};

const paymentRequestSchema = z
  .object({
    ...basePaymentFields,
    card: cardSchema.optional().describe("A container for card data."),
    dccQuote: z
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
      .strict()
      .optional()
      .describe("Forex quote returned by the forex service."),
    entityType: z.enum(["NaturalPerson", "CompanyName"]).optional().describe("Type of the entity the payment is for."),
    threeDS2RequestData: threeDS2RequestDataSchema.optional().describe("Request fields for 3D Secure 2."),
  })
  .strict();

const paymentRequest3dSchema = z
  .object({
    ...basePaymentFields,
    dccQuote: z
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
      .strict()
      .optional()
      .describe("Forex quote returned by the forex service."),
    md: z.string().min(1).describe("The payment session identifier returned by the card issuer."),
    paResponse: z.string().min(1).describe("Payment authorisation response returned by the card issuer."),
    threeDS2RequestData: threeDS2RequestDataSchema.optional().describe("Request fields for 3D Secure 2."),
  })
  .strict();

const paymentRequest3ds2Schema = z
  .object({
    ...basePaymentFields,
    threeDS2RequestData: threeDS2RequestDataSchema.optional().describe("Request fields for 3D Secure 2."),
    threeDS2Result: z
      .object({
        authenticationValue: z.string().optional(),
        dsTransID: z.string().optional(),
        eci: z.string().optional(),
        messageVersion: z.string().optional(),
        threeDSServerTransID: z.string().optional(),
        timestamp: z.string().optional(),
        transStatus: z.string().optional(),
        transStatusReason: z.string().optional(),
        whiteListStatus: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("The ThreeDS2Result returned in the final CRes."),
    threeDS2Token: z.string().optional().describe("The ThreeDS2Token returned in the /authorise call."),
  })
  .strict();

const modificationFields = {
  additionalData: z.record(z.string()).optional().describe("Additional data entries for the modification request."),
  merchantAccount: z.string().min(1).describe("The merchant account used to process the payment."),
  mpiData: threeDSecureDataSchema.optional().describe("Authentication data produced by an MPI."),
  originalMerchantReference: z.string().optional().describe("The original merchant reference to cancel."),
  originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
  reference: z.string().optional().describe("Your reference for the payment modification."),
  splits: z.array(splitSchema).optional().describe("How the amount is split between accounts."),
  tenderReference: z.string().optional().describe("Transaction reference provided by the PED."),
  uniqueTerminalId: z.string().optional().describe("Unique terminal ID for the PED."),
};

const adjustAuthorisationSchema = z
  .object({
    ...modificationFields,
    modificationAmount: amountSchema.describe("The amount that needs to be adjusted."),
  })
  .strict();

const cancelSchema = z.object({ ...modificationFields }).strict();

const cancelOrRefundSchema = z.object({ ...modificationFields }).strict();

const captureSchema = z
  .object({
    ...modificationFields,
    modificationAmount: amountSchema.describe("The amount that needs to be captured."),
  })
  .strict();

const donateSchema = z
  .object({
    donationAccount: z.string().min(1).describe("The Adyen account name of the charity."),
    merchantAccount: z.string().min(1).describe("The merchant account used to process the payment."),
    modificationAmount: amountSchema.describe("The amount to be donated."),
    originalReference: z.string().optional().describe("The original pspReference of the payment to modify."),
    reference: z.string().optional().describe("Your reference for the payment modification."),
  })
  .strict();

const refundSchema = z
  .object({
    ...modificationFields,
    modificationAmount: amountSchema.describe("The amount that needs to be refunded."),
  })
  .strict();

const retrieve3ds2ResultSchema = z
  .object({
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    pspReference: z.string().min(1).describe("The pspReference returned in the /authorise call."),
  })
  .strict();

const technicalCancelSchema = z
  .object({
    ...modificationFields,
    originalMerchantReference: z.string().min(1).describe("The original merchant reference to cancel."),
    originalReference: z.string().optional().describe("The original pspReference of the payment to modify."),
  })
  .strict();

const voidPendingRefundSchema = z
  .object({
    ...modificationFields,
    originalReference: z.string().optional().describe("The original pspReference of the payment to modify."),
  })
  .strict();

/** A tool exposed by the MCP server. */
export interface McpTool<Input> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<Input>;
  handler: (input: Input, client?: PaymentClient) => Promise<unknown>;
}

/** Tool for POST /adjustAuthorisation. */
export const adjustAuthorisationTool: McpTool<z.infer<typeof adjustAuthorisationSchema>> = {
  name: "payment_adjustAuthorisation",
  description: "Increases or decreases the authorised amount after the initial authorisation has taken place.",
  method: "POST",
  path: "/adjustAuthorisation",
  operationId: "post-adjustAuthorisation",
  inputSchema: adjustAuthorisationSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.adjustAuthorisation(input as AdjustAuthorisationRequest),
};

/** Tool for POST /authorise. */
export const authoriseTool: McpTool<z.infer<typeof paymentRequestSchema>> = {
  name: "payment_authorise",
  description: "Creates a payment with a unique pspReference and attempts to obtain an authorisation hold.",
  method: "POST",
  path: "/authorise",
  operationId: "post-authorise",
  inputSchema: paymentRequestSchema,
  handler: async (input, client = new PaymentClient()): Promise<PaymentResult> =>
    client.authorise(input as PaymentRequest),
};

/** Tool for POST /authorise3d. */
export const authorise3dTool: McpTool<z.infer<typeof paymentRequest3dSchema>> = {
  name: "payment_authorise3d",
  description: "Completes the payment authorisation for an authenticated 3D Secure 1 session using md and paResponse.",
  method: "POST",
  path: "/authorise3d",
  operationId: "post-authorise3d",
  inputSchema: paymentRequest3dSchema,
  handler: async (input, client = new PaymentClient()): Promise<PaymentResult> =>
    client.authorise3d(input as PaymentRequest3d),
};

/** Tool for POST /authorise3ds2. */
export const authorise3ds2Tool: McpTool<z.infer<typeof paymentRequest3ds2Schema>> = {
  name: "payment_authorise3ds2",
  description: "Completes the payment authorisation for an authenticated 3D Secure 2 session using threeDS2Token.",
  method: "POST",
  path: "/authorise3ds2",
  operationId: "post-authorise3ds2",
  inputSchema: paymentRequest3ds2Schema,
  handler: async (input, client = new PaymentClient()): Promise<PaymentResult> =>
    client.authorise3ds2(input as PaymentRequest3ds2),
};

/** Tool for POST /cancel. */
export const cancelTool: McpTool<z.infer<typeof cancelSchema>> = {
  name: "payment_cancel",
  description: "Cancels the authorisation hold on a payment and returns a unique reference for the request.",
  method: "POST",
  path: "/cancel",
  operationId: "post-cancel",
  inputSchema: cancelSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.cancel(input as CancelRequest),
};

/** Tool for POST /cancelOrRefund. */
export const cancelOrRefundTool: McpTool<z.infer<typeof cancelOrRefundSchema>> = {
  name: "payment_cancelOrRefund",
  description: "Cancels a payment if it has not been captured yet, or refunds it if it has already been captured.",
  method: "POST",
  path: "/cancelOrRefund",
  operationId: "post-cancelOrRefund",
  inputSchema: cancelOrRefundSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.cancelOrRefund(input as CancelOrRefundRequest),
};

/** Tool for POST /capture. */
export const captureTool: McpTool<z.infer<typeof captureSchema>> = {
  name: "payment_capture",
  description: "Captures the authorisation hold on a payment, fully or partially.",
  method: "POST",
  path: "/capture",
  operationId: "post-capture",
  inputSchema: captureSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.capture(input as CaptureRequest),
};

/** Tool for POST /donate. */
export const donateTool: McpTool<z.infer<typeof donateSchema>> = {
  name: "payment_donate",
  description: "Schedules a donation payment using the payment details of the original payment.",
  method: "POST",
  path: "/donate",
  operationId: "post-donate",
  inputSchema: donateSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.donate(input as DonationRequest),
};

/** Tool for POST /refund. */
export const refundTool: McpTool<z.infer<typeof refundSchema>> = {
  name: "payment_refund",
  description: "Refunds a payment that has previously been captured, fully or partially.",
  method: "POST",
  path: "/refund",
  operationId: "post-refund",
  inputSchema: refundSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.refund(input as RefundRequest),
};

/** Tool for POST /retrieve3ds2Result. */
export const retrieve3ds2ResultTool: McpTool<z.infer<typeof retrieve3ds2ResultSchema>> = {
  name: "payment_retrieve3ds2Result",
  description: "Retrieves the threeDS2Result after a 3D Secure 2 authentication without authorisation.",
  method: "POST",
  path: "/retrieve3ds2Result",
  operationId: "post-retrieve3ds2Result",
  inputSchema: retrieve3ds2ResultSchema,
  handler: async (input, client = new PaymentClient()): Promise<ThreeDS2ResultResponse> =>
    client.retrieve3ds2Result(input),
};

/** Tool for POST /technicalCancel. */
export const technicalCancelTool: McpTool<z.infer<typeof technicalCancelSchema>> = {
  name: "payment_technicalCancel",
  description: "Cancels a payment using the original merchant reference instead of the PSP reference.",
  method: "POST",
  path: "/technicalCancel",
  operationId: "post-technicalCancel",
  inputSchema: technicalCancelSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.technicalCancel(input as TechnicalCancelRequest),
};

/** Tool for POST /voidPendingRefund. */
export const voidPendingRefundTool: McpTool<z.infer<typeof voidPendingRefundSchema>> = {
  name: "payment_voidPendingRefund",
  description: "Cancels an unreferenced refund request before it has been completed.",
  method: "POST",
  path: "/voidPendingRefund",
  operationId: "post-voidPendingRefund",
  inputSchema: voidPendingRefundSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.voidPendingRefund(input as VoidPendingRefundRequest),
};

/** All tools exposed by the Payment MCP server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool<unknown>[] = [
  adjustAuthorisationTool as McpTool<unknown>,
  authoriseTool as McpTool<unknown>,
  authorise3dTool as McpTool<unknown>,
  authorise3ds2Tool as McpTool<unknown>,
  cancelTool as McpTool<unknown>,
  cancelOrRefundTool as McpTool<unknown>,
  captureTool as McpTool<unknown>,
  donateTool as McpTool<unknown>,
  refundTool as McpTool<unknown>,
  retrieve3ds2ResultTool as McpTool<unknown>,
  technicalCancelTool as McpTool<unknown>,
  voidPendingRefundTool as McpTool<unknown>,
];

/** Looks up a tool by its MCP name. */
export function getTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Executes a tool by name after validating its input against the strict schema. */
export async function callTool(name: string, rawInput: unknown, client?: PaymentClient): Promise<unknown> {
  const tool = getTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = tool.inputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(`Invalid input for ${name}: ${parsed.error.message}`);
  }
  return tool.handler(parsed.data, client);
}
