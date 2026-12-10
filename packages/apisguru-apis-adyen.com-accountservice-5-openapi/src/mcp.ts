/**
 * Semantic MCP server for the Adyen Account API (v5).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { AccountServiceClient, type JsonObject } from "./client";

const optStr = z.string().optional();
const metadataSchema = z.record(z.string());

const payoutScheduleSchema = z.enum([
  "BIWEEKLY_ON_1ST_AND_15TH_AT_MIDNIGHT",
  "DAILY",
  "DAILY_AU",
  "DAILY_EU",
  "DAILY_SG",
  "DAILY_US",
  "HOLD",
  "MONTHLY",
  "WEEKLY",
  "WEEKLY_MON_TO_FRI_AU",
  "WEEKLY_MON_TO_FRI_EU",
  "WEEKLY_MON_TO_FRI_US",
  "WEEKLY_ON_TUE_FRI_MIDNIGHT",
  "WEEKLY_SUN_TO_THU_AU",
  "WEEKLY_SUN_TO_THU_US",
]);

const accountStateTypeSchema = z.enum([
  "LimitedPayout",
  "LimitedProcessing",
  "LimitlessPayout",
  "LimitlessProcessing",
  "Payout",
  "Processing",
]);

const payoutSpeedSchema = z.enum(["INSTANT", "SAME_DAY", "STANDARD"]);
const legalEntitySchema = z.enum(["Business", "Individual", "NonProfit"]);

const viasAddressSchema = z.object({
  country: z.string().min(2).max(2).describe("Two-character ISO-3166-1 alpha-2 country code."),
  city: optStr,
  houseNumberOrName: optStr,
  postalCode: optStr,
  stateOrProvince: optStr,
  street: optStr,
});

const viasNameSchema = z.object({
  firstName: z.string().max(80).optional(),
  gender: z.enum(["MALE", "FEMALE", "UNKNOWN"]).optional(),
  infix: z.string().max(20).optional(),
  lastName: z.string().max(80).optional(),
});

const viasPhoneNumberSchema = z.object({
  phoneCountryCode: optStr,
  phoneNumber: optStr,
  phoneType: z.enum(["Fax", "Landline", "Mobile", "SIP"]).optional(),
});

const personalDocumentDataSchema = z.object({
  type: z.enum(["DRIVINGLICENSE", "ID", "PASSPORT", "SOCIALSECURITY", "VISA"]),
  expirationDate: optStr,
  issuerCountry: z.string().min(2).max(2).optional(),
  issuerState: optStr,
  number: optStr,
});

const viasPersonalDataSchema = z.object({
  dateOfBirth: optStr,
  documentData: z.array(personalDocumentDataSchema).optional(),
  nationality: z.string().min(2).max(2).optional(),
});

const individualDetailsSchema = z.object({
  name: viasNameSchema.optional(),
  personalData: viasPersonalDataSchema.optional(),
});

const bankAccountDetailSchema = z.object({
  accountNumber: optStr,
  accountType: optStr,
  bankAccountName: optStr,
  bankAccountReference: optStr,
  bankAccountUUID: optStr,
  bankBicSwift: optStr,
  bankCity: optStr,
  bankCode: optStr,
  bankName: optStr,
  branchCode: optStr,
  checkCode: optStr,
  countryCode: optStr,
  currencyCode: optStr,
  iban: optStr,
  ownerCity: optStr,
  ownerCountryCode: optStr,
  ownerDateOfBirth: optStr,
  ownerHouseNumberOrName: optStr,
  ownerName: optStr,
  ownerNationality: optStr,
  ownerPostalCode: optStr,
  ownerState: optStr,
  ownerStreet: optStr,
  primaryAccount: z.boolean().optional(),
  taxId: optStr,
  urlForVerification: optStr,
});

const shareholderContactSchema = z.object({
  address: viasAddressSchema.optional(),
  email: optStr,
  fullPhoneNumber: optStr,
  jobTitle: optStr,
  name: viasNameSchema.optional(),
  personalData: viasPersonalDataSchema.optional(),
  phoneNumber: viasPhoneNumberSchema.optional(),
  shareholderCode: optStr,
  shareholderReference: optStr,
  shareholderType: z.enum(["Controller", "Owner", "Signatory"]).optional(),
  webAddress: optStr,
});

const signatoryContactSchema = z.object({
  address: viasAddressSchema.optional(),
  email: optStr,
  fullPhoneNumber: optStr,
  jobTitle: optStr,
  name: viasNameSchema.optional(),
  personalData: viasPersonalDataSchema.optional(),
  phoneNumber: viasPhoneNumberSchema.optional(),
  signatoryCode: optStr,
  signatoryReference: optStr,
  webAddress: optStr,
});

const ultimateParentCompanyBusinessDetailsSchema = z.object({
  legalBusinessName: optStr,
  registrationNumber: optStr,
  stockExchange: optStr,
  stockNumber: optStr,
  stockTicker: optStr,
});

const ultimateParentCompanySchema = z.object({
  address: viasAddressSchema.optional(),
  businessDetails: ultimateParentCompanyBusinessDetailsSchema.optional(),
  ultimateParentCompanyCode: optStr,
});

const businessDetailsSchema = z.object({
  doingBusinessAs: optStr,
  legalBusinessName: optStr,
  listedUltimateParentCompany: z.array(ultimateParentCompanySchema).optional(),
  registrationNumber: optStr,
  shareholders: z.array(shareholderContactSchema).optional(),
  signatories: z.array(signatoryContactSchema).optional(),
  taxId: optStr,
});

const payoutMethodSchema = z.object({
  merchantAccount: z.string().min(1),
  shopperReference: z.string().min(1),
  recurringDetailReference: z.string().min(1),
  payoutMethodCode: optStr,
  payoutMethodReference: optStr,
});

const storeDetailSchema = z.object({
  merchantCategoryCode: z.string().min(1),
  address: viasAddressSchema,
  merchantAccount: z.string().min(1),
  fullPhoneNumber: optStr,
  logo: optStr,
  merchantHouseNumber: optStr,
  phoneNumber: viasPhoneNumberSchema.optional(),
  shopperInteraction: z.enum(["Ecommerce", "POS"]).optional(),
  splitConfigurationUUID: optStr,
  status: z
    .enum(["Active", "Closed", "Inactive", "InactiveWithModifications", "Pending"])
    .optional(),
  store: optStr,
  storeName: optStr,
  storeReference: optStr,
  virtualAccount: optStr,
  webAddress: optStr,
});

const accountHolderDetailsSchema = z.object({
  address: viasAddressSchema.optional(),
  bankAccountDetails: z.array(bankAccountDetailSchema).optional(),
  bankAggregatorDataReference: optStr,
  businessDetails: businessDetailsSchema.optional(),
  email: optStr,
  fullPhoneNumber: optStr,
  individualDetails: individualDetailsSchema.optional(),
  lastReviewDate: optStr,
  merchantCategoryCode: optStr,
  metadata: metadataSchema.optional(),
  payoutMethods: z.array(payoutMethodSchema).optional(),
  principalBusinessAddress: viasAddressSchema.optional(),
  storeDetails: z.array(storeDetailSchema).optional(),
  webAddress: optStr,
});

const legalArrangementRequestSchema = z.object({
  legalArrangementCode: z.string().min(1),
  legalArrangementEntityCodes: z.array(z.string()).optional(),
});

const documentDetailSchema = z.object({
  documentType: z.enum([
    "BANK_STATEMENT",
    "BSN",
    "COMPANY_REGISTRATION_SCREENING",
    "DRIVING_LICENCE",
    "DRIVING_LICENCE_BACK",
    "DRIVING_LICENCE_FRONT",
    "ID_CARD",
    "ID_CARD_BACK",
    "ID_CARD_FRONT",
    "PASSPORT",
    "PROOF_OF_RESIDENCY",
    "SSN",
    "SUPPORTING_DOCUMENTS",
  ]),
  accountHolderCode: optStr,
  bankAccountUUID: optStr,
  description: optStr,
  filename: optStr,
  shareholderCode: optStr,
  signatoryCode: optStr,
});

const updatePayoutScheduleSchema = z.object({
  schedule: payoutScheduleSchema,
  action: z.enum(["CLOSE", "NOTHING", "UPDATE"]).optional(),
  reason: optStr,
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AccountServiceClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AccountServiceClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: AccountServiceClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: AccountServiceClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AccountServiceClient {
  if (sharedClient === null) {
    sharedClient = new AccountServiceClient();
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
    handler: (input: unknown, client?: AccountServiceClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "checkAccountHolder",
    description:
      "Triggers verification of an account holder even if checks are not yet required at their volume.",
    method: "POST",
    path: "/checkAccountHolder",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      accountStateType: accountStateTypeSchema,
      tier: z.number().int(),
    }),
    handler: (input, client) => client.checkAccountHolder(input),
  }),
  defineTool({
    name: "closeAccount",
    description: "Closes an account. Closed accounts cannot process transactions or be reopened.",
    method: "POST",
    path: "/closeAccount",
    inputSchema: z.object({ accountCode: z.string().min(1) }),
    handler: (input, client) => client.closeAccount(input),
  }),
  defineTool({
    name: "closeAccountHolder",
    description: "Changes the status of an account holder to Closed. This state is final.",
    method: "POST",
    path: "/closeAccountHolder",
    inputSchema: z.object({ accountHolderCode: z.string().min(1) }),
    handler: (input, client) => client.closeAccountHolder(input),
  }),
  defineTool({
    name: "closeStores",
    description: "Closes stores associated with an account holder.",
    method: "POST",
    path: "/closeStores",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      stores: z.array(z.string()).min(1),
    }),
    handler: (input, client) => client.closeStores(input),
  }),
  defineTool({
    name: "createAccount",
    description: "Creates an account under an account holder.",
    method: "POST",
    path: "/createAccount",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      bankAccountUUID: optStr,
      description: optStr,
      metadata: metadataSchema.optional(),
      payoutMethodCode: optStr,
      payoutSchedule: payoutScheduleSchema.optional(),
      payoutScheduleReason: optStr,
      payoutSpeed: payoutSpeedSchema.optional(),
    }),
    handler: (input, client) => client.createAccount(input),
  }),
  defineTool({
    name: "createAccountHolder",
    description:
      "Creates an account holder representing the sub-merchant's entity in your platform.",
    method: "POST",
    path: "/createAccountHolder",
    inputSchema: z.object({
      accountHolderCode: z.string().min(3).max(50),
      legalEntity: legalEntitySchema,
      accountHolderDetails: accountHolderDetailsSchema,
      createDefaultAccount: z.boolean().optional(),
      description: optStr,
      primaryCurrency: optStr,
      processingTier: z.number().int().optional(),
    }),
    handler: (input, client) => client.createAccountHolder(input),
  }),
  defineTool({
    name: "deleteBankAccounts",
    description: "Deletes bank accounts associated with an account holder.",
    method: "POST",
    path: "/deleteBankAccounts",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      bankAccountUUIDs: z.array(z.string()).min(1),
    }),
    handler: (input, client) => client.deleteBankAccounts(input),
  }),
  defineTool({
    name: "deleteLegalArrangements",
    description:
      "Deletes legal arrangements and/or legal arrangement entities of an account holder.",
    method: "POST",
    path: "/deleteLegalArrangements",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      legalArrangements: z.array(legalArrangementRequestSchema).min(1),
    }),
    handler: (input, client) => client.deleteLegalArrangements(input),
  }),
  defineTool({
    name: "deletePayoutMethods",
    description: "Deletes payout methods associated with an account holder.",
    method: "POST",
    path: "/deletePayoutMethods",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      payoutMethodCodes: z.array(z.string()).min(1),
    }),
    handler: (input, client) => client.deletePayoutMethods(input),
  }),
  defineTool({
    name: "deleteShareholders",
    description: "Deletes shareholders associated with an account holder.",
    method: "POST",
    path: "/deleteShareholders",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      shareholderCodes: z.array(z.string()).min(1),
    }),
    handler: (input, client) => client.deleteShareholders(input),
  }),
  defineTool({
    name: "deleteSignatories",
    description: "Deletes signatories associated with an account holder.",
    method: "POST",
    path: "/deleteSignatories",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      signatoryCodes: z.array(z.string()).min(1),
    }),
    handler: (input, client) => client.deleteSignatories(input),
  }),
  defineTool({
    name: "getAccountHolder",
    description: "Returns the details of an account holder.",
    method: "POST",
    path: "/getAccountHolder",
    inputSchema: z
      .object({
        accountCode: optStr,
        accountHolderCode: optStr,
        showDetails: z.boolean().optional(),
      })
      .refine((value) => value.accountCode !== undefined || value.accountHolderCode !== undefined, {
        message: "Either accountCode or accountHolderCode is required",
      }),
    handler: (input, client) => client.getAccountHolder(input),
  }),
  defineTool({
    name: "getTaxForm",
    description: "Generates a tax form for account holders operating in the US.",
    method: "POST",
    path: "/getTaxForm",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      formType: z.string().min(1),
      year: z.number().int().min(1900).max(2999),
    }),
    handler: (input, client) => client.getTaxForm(input),
  }),
  defineTool({
    name: "getUploadedDocuments",
    description: "Returns documents previously uploaded for an account holder.",
    method: "POST",
    path: "/getUploadedDocuments",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      bankAccountUUID: optStr,
      shareholderCode: optStr,
    }),
    handler: (input, client) => client.getUploadedDocuments(input),
  }),
  defineTool({
    name: "suspendAccountHolder",
    description: "Changes the status of an account holder to Suspended.",
    method: "POST",
    path: "/suspendAccountHolder",
    inputSchema: z.object({ accountHolderCode: z.string().min(1) }),
    handler: (input, client) => client.suspendAccountHolder(input),
  }),
  defineTool({
    name: "unSuspendAccountHolder",
    description: "Changes the status of an account holder from Suspended to Inactive.",
    method: "POST",
    path: "/unSuspendAccountHolder",
    inputSchema: z.object({ accountHolderCode: z.string().min(1) }),
    handler: (input, client) => client.unSuspendAccountHolder(input),
  }),
  defineTool({
    name: "updateAccount",
    description: "Updates the description, payout schedule or payout method of an account.",
    method: "POST",
    path: "/updateAccount",
    inputSchema: z.object({
      accountCode: z.string().min(1),
      bankAccountUUID: optStr,
      description: optStr,
      metadata: metadataSchema.optional(),
      payoutMethodCode: optStr,
      payoutSchedule: updatePayoutScheduleSchema.optional(),
      payoutSpeed: payoutSpeedSchema.optional(),
    }),
    handler: (input, client) => client.updateAccount(input),
  }),
  defineTool({
    name: "updateAccountHolder",
    description:
      "Updates the details, processing tier, bank accounts and shareholders of an account holder.",
    method: "POST",
    path: "/updateAccountHolder",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      accountHolderDetails: accountHolderDetailsSchema.optional(),
      description: optStr,
      legalEntity: legalEntitySchema.optional(),
      primaryCurrency: optStr,
      processingTier: z.number().int().optional(),
    }),
    handler: (input, client) => client.updateAccountHolder(input),
  }),
  defineTool({
    name: "updateAccountHolderState",
    description: "Disables or enables the processing or payout state of an account holder.",
    method: "POST",
    path: "/updateAccountHolderState",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      stateType: accountStateTypeSchema,
      disable: z.boolean(),
      reason: optStr,
    }),
    handler: (input, client) => client.updateAccountHolderState(input),
  }),
  defineTool({
    name: "uploadDocument",
    description: "Uploads a verification document for an account holder.",
    method: "POST",
    path: "/uploadDocument",
    inputSchema: z.object({
      documentDetail: documentDetailSchema,
      documentContent: z.string().min(1).describe("Base64-encoded document content."),
    }),
    handler: (input, client) => client.uploadDocument(input),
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
  client?: AccountServiceClient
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
