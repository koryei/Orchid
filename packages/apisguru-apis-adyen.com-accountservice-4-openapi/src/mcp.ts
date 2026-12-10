/**
 * Semantic MCP server for the Adyen Account API (v4).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AccountServiceClient,
  type CreateAccountHolderRequest,
  type DeleteLegalArrangementRequest,
  type DocumentDetail,
  type JsonObject,
} from "./client";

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

const viasAddressSchema = z.object({
  country: z.string().describe("Two-character ISO-3166-1 alpha-2 country code."),
  city: z.string().optional(),
  houseNumberOrName: z.string().optional(),
  postalCode: z.string().optional(),
  stateOrProvince: z.string().optional(),
  street: z.string().optional(),
});

const viasNameSchema = z.object({
  firstName: z.string().max(80).optional(),
  gender: z.enum(["MALE", "FEMALE", "UNKNOWN"]).optional(),
  infix: z.string().max(20).optional(),
  lastName: z.string().max(80).optional(),
});

const viasPhoneNumberSchema = z.object({
  phoneCountryCode: z.string().optional(),
  phoneNumber: z.string().optional(),
  phoneType: z.enum(["Fax", "Landline", "Mobile", "SIP"]).optional(),
});

const personalDocumentDataSchema = z.object({
  type: z.enum(["DRIVINGLICENSE", "ID", "PASSPORT", "SOCIALSECURITY", "VISA"]),
  expirationDate: z.string().optional(),
  issuerCountry: z.string().min(2).max(2).optional(),
  issuerState: z.string().optional(),
  number: z.string().optional(),
});

const personalDocumentDataWrapperSchema = z.object({
  PersonalDocumentData: personalDocumentDataSchema.optional(),
});

const viasPersonalDataSchema = z.object({
  dateOfBirth: z.string().optional(),
  documentData: z.array(personalDocumentDataWrapperSchema).optional(),
  idNumber: z.string().optional(),
  nationality: z.string().min(2).max(2).optional(),
});

const individualDetailsSchema = z.object({
  name: viasNameSchema.optional(),
  personalData: viasPersonalDataSchema.optional(),
});

const bankAccountDetailSchema = z.object({
  accountNumber: z.string().optional(),
  accountType: z.string().optional(),
  bankAccountName: z.string().optional(),
  bankAccountUUID: z.string().optional(),
  bankBicSwift: z.string().optional(),
  bankCity: z.string().optional(),
  bankCode: z.string().optional(),
  bankName: z.string().optional(),
  branchCode: z.string().optional(),
  checkCode: z.string().optional(),
  countryCode: z.string().optional(),
  currencyCode: z.string().optional(),
  iban: z.string().optional(),
  ownerCity: z.string().optional(),
  ownerCountryCode: z.string().optional(),
  ownerDateOfBirth: z.string().optional(),
  ownerHouseNumberOrName: z.string().optional(),
  ownerName: z.string().optional(),
  ownerNationality: z.string().optional(),
  ownerPostalCode: z.string().optional(),
  ownerState: z.string().optional(),
  ownerStreet: z.string().optional(),
  primaryAccount: z.boolean().optional(),
  taxId: z.string().optional(),
  urlForVerification: z.string().optional(),
});

const bankAccountDetailWrapperSchema = z.object({
  BankAccountDetail: bankAccountDetailSchema.optional(),
});

const shareholderContactSchema = z.object({
  address: viasAddressSchema.optional(),
  email: z.string().optional(),
  fullPhoneNumber: z.string().optional(),
  jobTitle: z.string().optional(),
  name: viasNameSchema.optional(),
  personalData: viasPersonalDataSchema.optional(),
  phoneNumber: viasPhoneNumberSchema.optional(),
  shareholderCode: z.string().optional(),
  shareholderType: z.enum(["Controller", "Owner", "Signatory"]).optional(),
  webAddress: z.string().optional(),
});

const shareholderContactWrapperSchema = z.object({
  ShareholderContact: shareholderContactSchema.optional(),
});

const signatoryContactSchema = z.object({
  address: viasAddressSchema.optional(),
  email: z.string().optional(),
  fullPhoneNumber: z.string().optional(),
  jobTitle: z.string().optional(),
  name: viasNameSchema.optional(),
  personalData: viasPersonalDataSchema.optional(),
  phoneNumber: viasPhoneNumberSchema.optional(),
  signatoryCode: z.string().optional(),
  signatoryReference: z.string().optional(),
  webAddress: z.string().optional(),
});

const signatoryContactWrapperSchema = z.object({
  SignatoryContact: signatoryContactSchema.optional(),
});

const ultimateParentCompanyBusinessDetailsSchema = z.object({
  legalBusinessName: z.string().optional(),
  registrationNumber: z.string().optional(),
  stockExchange: z.string().optional(),
  stockNumber: z.string().optional(),
  stockTicker: z.string().optional(),
});

const ultimateParentCompanySchema = z.object({
  address: viasAddressSchema.optional(),
  businessDetails: ultimateParentCompanyBusinessDetailsSchema.optional(),
  ultimateParentCompanyCode: z.string().optional(),
});

const ultimateParentCompanyWrapperSchema = z.object({
  UltimateParentCompany: ultimateParentCompanySchema.optional(),
});

const businessDetailsSchema = z.object({
  doingBusinessAs: z.string().optional(),
  legalBusinessName: z.string().optional(),
  listedUltimateParentCompany: z.array(ultimateParentCompanyWrapperSchema).optional(),
  registrationNumber: z.string().optional(),
  shareholders: z.array(shareholderContactWrapperSchema).optional(),
  signatories: z.array(signatoryContactWrapperSchema).optional(),
  taxId: z.string().optional(),
});

const accountHolderDetailsSchema = z.object({
  address: viasAddressSchema.optional(),
  bankAccountDetails: z.array(bankAccountDetailWrapperSchema).optional(),
  businessDetails: businessDetailsSchema.optional(),
  email: z.string().optional(),
  fullPhoneNumber: z.string().optional(),
  individualDetails: individualDetailsSchema.optional(),
  lastReviewDate: z.string().optional(),
  merchantCategoryCode: z.string().optional(),
  metadata: z.record(z.string()).optional(),
  principalBusinessAddress: viasAddressSchema.optional(),
  webAddress: z.string().optional(),
});

const legalArrangementRequestWrapperSchema = z.object({
  LegalArrangementRequest: z
    .object({
      legalArrangementCode: z.string().min(1),
      legalArrangementEntityCodes: z.array(z.string()).optional(),
    })
    .optional(),
});

const documentDetailSchema = z.object({
  documentType: z.enum([
    "BANK_STATEMENT",
    "BSN",
    "DRIVING_LICENCE",
    "DRIVING_LICENCE_BACK",
    "DRIVING_LICENCE_FRONT",
    "ID_CARD",
    "ID_CARD_BACK",
    "ID_CARD_FRONT",
    "PASSPORT",
    "PROOF_OF_RESIDENCY",
    "SSN",
  ]),
  accountHolderCode: z.string().optional(),
  bankAccountUUID: z.string().optional(),
  description: z.string().optional(),
  filename: z.string().optional(),
  shareholderCode: z.string().optional(),
  signatoryCode: z.string().optional(),
});

const updatePayoutScheduleSchema = z.object({
  schedule: payoutScheduleSchema,
  action: z.enum(["CLOSE", "NOTHING", "UPDATE"]).optional(),
  reason: z.string().optional(),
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
  readonly handler: (input: z.infer<S>, client: AccountServiceClient, ctx: McpToolContext) => Promise<unknown>;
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

/**
 * Every MCP tool exposed by this server, one per OpenAPI operation.
 */
export const MCP_TOOLS: McpTool[] = [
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
    name: "createAccount",
    description: "Creates an account under an account holder.",
    method: "POST",
    path: "/createAccount",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      description: z.string().optional(),
      payoutSchedule: payoutScheduleSchema.optional(),
      payoutScheduleReason: z.string().optional(),
    }),
    handler: (input, client) => client.createAccount(input),
  }),
  defineTool({
    name: "createAccountHolder",
    description: "Creates an account holder representing the sub-merchant's entity in your platform.",
    method: "POST",
    path: "/createAccountHolder",
    inputSchema: z.object({
      accountHolderCode: z.string().min(3).max(50),
      legalEntity: z.enum(["Business", "Individual", "NonProfit"]),
      accountHolderDetails: accountHolderDetailsSchema,
      createDefaultAccount: z.boolean().optional(),
      description: z.string().optional(),
      primaryCurrency: z.string().optional(),
      processingTier: z.number().int().optional(),
    }),
    handler: (input, client) => client.createAccountHolder(input as CreateAccountHolderRequest),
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
    description: "Deletes legal arrangements and/or legal arrangement entities of an account holder.",
    method: "POST",
    path: "/deleteLegalArrangements",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      legalArrangements: z.array(legalArrangementRequestWrapperSchema).min(1),
    }),
    handler: (input, client) =>
      client.deleteLegalArrangements(input as DeleteLegalArrangementRequest),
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
        accountCode: z.string().optional(),
        accountHolderCode: z.string().optional(),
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
      bankAccountUUID: z.string().optional(),
      shareholderCode: z.string().optional(),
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
    description: "Updates the description or payout schedule of an account.",
    method: "POST",
    path: "/updateAccount",
    inputSchema: z.object({
      accountCode: z.string().min(1),
      description: z.string().optional(),
      payoutSchedule: updatePayoutScheduleSchema.optional(),
    }),
    handler: (input, client) => client.updateAccount(input),
  }),
  defineTool({
    name: "updateAccountHolder",
    description: "Updates the details, processing tier, bank accounts and shareholders of an account holder.",
    method: "POST",
    path: "/updateAccountHolder",
    inputSchema: z.object({
      accountHolderCode: z.string().min(1),
      accountHolderDetails: accountHolderDetailsSchema.optional(),
      description: z.string().optional(),
      primaryCurrency: z.string().optional(),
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
      reason: z.string().optional(),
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
      accountHolderCode: z.string().optional(),
      bankAccountUUID: z.string().optional(),
      shareholderCode: z.string().optional(),
    }),
    handler: (input, client) =>
      client.uploadDocument({
        ...input,
        documentDetail: input.documentDetail as DocumentDetail,
      }),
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
