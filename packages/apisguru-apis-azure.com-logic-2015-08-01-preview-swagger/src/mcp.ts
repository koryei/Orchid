import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type CallbackUrl,
  type ClientOptions,
  type IntegrationAccount,
  type IntegrationAccountAgreement,
  type IntegrationAccountAgreementListResult,
  type IntegrationAccountCertificate,
  type IntegrationAccountCertificateListResult,
  type IntegrationAccountListResult,
  type IntegrationAccountMap,
  type IntegrationAccountMapListResult,
  type IntegrationAccountPartner,
  type IntegrationAccountPartnerListResult,
  type IntegrationAccountSchema,
  type IntegrationAccountSchemaListResult,
} from "./client";
import { redactSecrets, toSafeJson } from "./guard";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Logic Apps RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-logic-2015-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum accepted length of a resource name or identifier. */
const MAX_NAME_LENGTH = 512;

/** Control characters (including CRLF) are never valid inside a name. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

/** Pre-encoded traversal payloads such as `%2e%2e%2f`. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%252e/i;

type NameSchema = z.ZodType<string, z.ZodTypeDef, string>;

function safeNameSchema(label: string): NameSchema {
  return z
    .string()
    .min(1)
    .max(MAX_NAME_LENGTH)
    .refine((value) => !CONTROL_CHARS.test(value), { message: `${label} contains a control character` })
    .refine((value) => !value.includes("..") && !ENCODED_TRAVERSAL.test(value), {
      message: `${label} contains a path traversal sequence`,
    });
}

/**
 * Arbitrary JSON bag validated against prototype-pollution, cycle, depth and
 * size attacks before it can reach the SDK.
 */
const safeRecordSchema = z.unknown().transform((value, ctx): Record<string, unknown> => {
  try {
    const safe = toSafeJson(value);
    if (safe === null || typeof safe !== "object" || Array.isArray(safe)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "expected a JSON object" });
      return {};
    }
    return safe as Record<string, unknown>;
  } catch (error) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: error instanceof Error ? error.message : "unsafe JSON payload",
    });
    return {};
  }
});

const subscriptionIdSchema = safeNameSchema("subscriptionId").describe(
  "The subscription id that uniquely identifies the Microsoft Azure subscription"
);

const resourceGroupNameSchema = safeNameSchema("resourceGroupName").describe(
  "The resource group name that contains the integration account"
);

const integrationAccountNameSchema = safeNameSchema("integrationAccountName").describe(
  "The integration account name"
);

const topSchema = z
  .number()
  .int()
  .min(0)
  .max(1000)
  .optional()
  .describe("The number of items to be included in the result");

const filterSchema = z
  .string()
  .max(1024)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "filter contains a control character" })
  .optional()
  .describe("The filter to apply on the operation");

const metadataSchema = safeRecordSchema.optional().describe("An open metadata bag");

const resourceFields = {
  id: z.string().max(2048).optional().describe("The resource id"),
  location: z.string().max(256).optional().describe("The resource location"),
  name: z.string().max(MAX_NAME_LENGTH).optional().describe("The resource name"),
  tags: z.record(z.string().max(1024)).optional().describe("The resource tags"),
  type: z.string().max(256).optional().describe("The resource type"),
};

const businessIdentitySchema = z
  .object({
    Qualifier: z.string().max(256).optional().describe("The business identity qualifier"),
    Value: z.string().max(256).optional().describe("The business identity value"),
  })
  .strict();

const integrationAccountBodySchema = z
  .object({
    ...resourceFields,
    properties: z.record(z.never()).optional().describe("The integration account properties"),
    sku: z
      .object({
        name: z
          .enum(["NotSpecified", "Free", "Shared", "Basic", "Standard", "Premium"])
          .optional()
          .describe("The SKU name"),
      })
      .strict()
      .optional(),
  })
  .strict();

const agreementBodySchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        agreementType: z.enum(["NotSpecified", "AS2", "X12", "Edifact"]).optional(),
        content: safeRecordSchema.optional().describe("The agreement content"),
        guestIdentity: businessIdentitySchema.optional(),
        guestPartner: z.string().max(256).optional().describe("The guest partner"),
        hostIdentity: businessIdentitySchema.optional(),
        hostPartner: z.string().max(256).optional().describe("The host partner"),
        metadata: metadataSchema,
      })
      .strict()
      .optional(),
  })
  .strict();

const certificateBodySchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        key: z
          .object({
            keyName: z.string().max(256).optional().describe("The private key name in key vault"),
            keyVault: z
              .object({
                id: z.string().max(2048).optional(),
                name: z.string().max(256).optional(),
                type: z.string().max(256).optional(),
              })
              .strict()
              .optional(),
            keyVersion: z.string().max(256).optional().describe("The private key version in key vault"),
          })
          .strict()
          .optional(),
        metadata: metadataSchema,
        publicCertificate: z.string().max(65536).optional().describe("The public certificate"),
      })
      .strict()
      .optional(),
  })
  .strict();

const mapBodySchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        content: metadataSchema,
        contentType: z.string().max(256).optional().describe("The content type"),
        mapType: z.enum(["NotSpecified", "Xslt"]).optional(),
        metadata: metadataSchema,
      })
      .strict()
      .optional(),
  })
  .strict();

const partnerBodySchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        content: z
          .object({
            b2b: z
              .object({
                businessIdentities: z.array(businessIdentitySchema).max(256).optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
        metadata: metadataSchema,
        partnerType: z.enum(["NotSpecified", "B2B"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const schemaBodySchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        content: metadataSchema,
        contentType: z.string().max(256).optional().describe("The content type"),
        metadata: metadataSchema,
        schemaType: z.enum(["NotSpecified", "Xml"]).optional(),
        targetNamespace: z.string().max(2048).optional().describe("The target namespace"),
      })
      .strict()
      .optional(),
  })
  .strict();

const listCallbackUrlBodySchema = z
  .object({
    NotAfter: z.string().max(128).optional().describe("The expiry time"),
  })
  .strict();

const subscriptionParamsSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupParamsSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const accountParamsSchema = resourceGroupParamsSchema
  .extend({ integrationAccountName: integrationAccountNameSchema })
  .strict();

const accountListSchema = accountParamsSchema.extend({ top: topSchema, filter: filterSchema }).strict();

const agreementParamsSchema = accountParamsSchema
  .extend({ agreementName: safeNameSchema("agreementName").describe("The integration account agreement name") })
  .strict();

const certificateParamsSchema = accountParamsSchema
  .extend({
    certificateName: safeNameSchema("certificateName").describe("The integration account certificate name"),
  })
  .strict();

const mapParamsSchema = accountParamsSchema
  .extend({ mapName: safeNameSchema("mapName").describe("The integration account map name") })
  .strict();

const partnerParamsSchema = accountParamsSchema
  .extend({ partnerName: safeNameSchema("partnerName").describe("The integration account partner name") })
  .strict();

const schemaParamsSchema = accountParamsSchema
  .extend({ schemaName: safeNameSchema("schemaName").describe("The integration account schema name") })
  .strict();

/** Path parameters shared by every integration account scoped call. */
interface AccountInput {
  subscriptionId: string;
  resourceGroupName: string;
  integrationAccountName: string;
}

function accountInput(parsed: AccountInput): AccountInput {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    integrationAccountName: parsed.integrationAccountName,
  };
}

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(toSafeJson(data));
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function makeTool<Schema extends z.ZodTypeAny, Out>(
  name: string,
  description: string,
  operationId: string,
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  const { method, path } = endpoint(operationId);
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(
      "integration_accounts_list_by_subscription",
      "Gets a list of integration accounts by subscription.",
      "IntegrationAccounts_ListBySubscription",
      subscriptionParamsSchema.extend({ top: topSchema }).strict(),
      async (parsed): Promise<IntegrationAccountListResult> =>
        client.integrationAccountsListBySubscription({
          subscriptionId: parsed.subscriptionId,
          top: parsed.top,
        })
    ),
    makeTool(
      "integration_accounts_list_by_resource_group",
      "Gets a list of integration accounts by resource group.",
      "IntegrationAccounts_ListByResourceGroup",
      resourceGroupParamsSchema.extend({ top: topSchema }).strict(),
      async (parsed): Promise<IntegrationAccountListResult> =>
        client.integrationAccountsListByResourceGroup({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          top: parsed.top,
        })
    ),
    makeTool(
      "integration_accounts_delete",
      "Deletes an integration account.",
      "IntegrationAccounts_Delete",
      accountParamsSchema,
      async (parsed): Promise<void> => client.integrationAccountsDelete(accountInput(parsed))
    ),
    makeTool(
      "integration_accounts_get",
      "Gets an integration account.",
      "IntegrationAccounts_Get",
      accountParamsSchema,
      async (parsed): Promise<IntegrationAccount> => client.integrationAccountsGet(accountInput(parsed))
    ),
    makeTool(
      "integration_accounts_update",
      "Updates an integration account.",
      "IntegrationAccounts_Update",
      accountParamsSchema.extend({ body: integrationAccountBodySchema }).strict(),
      async (parsed): Promise<IntegrationAccount> =>
        client.integrationAccountsUpdate(accountInput(parsed), parsed.body)
    ),
    makeTool(
      "integration_accounts_create_or_update",
      "Creates or updates an integration account.",
      "IntegrationAccounts_CreateOrUpdate",
      accountParamsSchema.extend({ body: integrationAccountBodySchema }).strict(),
      async (parsed): Promise<IntegrationAccount> =>
        client.integrationAccountsCreateOrUpdate(accountInput(parsed), parsed.body)
    ),
    makeTool(
      "integration_account_agreements_list",
      "Gets a list of integration account agreements.",
      "IntegrationAccountAgreements_List",
      accountListSchema,
      async (parsed): Promise<IntegrationAccountAgreementListResult> =>
        client.integrationAccountAgreementsList({
          ...accountInput(parsed),
          top: parsed.top,
          filter: parsed.filter,
        })
    ),
    makeTool(
      "integration_account_agreements_delete",
      "Deletes an integration account agreement.",
      "IntegrationAccountAgreements_Delete",
      agreementParamsSchema,
      async (parsed): Promise<void> =>
        client.integrationAccountAgreementsDelete({
          ...accountInput(parsed),
          agreementName: parsed.agreementName,
        })
    ),
    makeTool(
      "integration_account_agreements_get",
      "Gets an integration account agreement.",
      "IntegrationAccountAgreements_Get",
      agreementParamsSchema,
      async (parsed): Promise<IntegrationAccountAgreement> =>
        client.integrationAccountAgreementsGet({
          ...accountInput(parsed),
          agreementName: parsed.agreementName,
        })
    ),
    makeTool(
      "integration_account_agreements_create_or_update",
      "Creates or updates an integration account agreement.",
      "IntegrationAccountAgreements_CreateOrUpdate",
      agreementParamsSchema.extend({ body: agreementBodySchema }).strict(),
      async (parsed): Promise<IntegrationAccountAgreement> =>
        client.integrationAccountAgreementsCreateOrUpdate(
          { ...accountInput(parsed), agreementName: parsed.agreementName },
          parsed.body
        )
    ),
    makeTool(
      "integration_account_certificates_list",
      "Gets a list of integration account certificates.",
      "IntegrationAccountCertificates_List",
      accountParamsSchema.extend({ top: topSchema }).strict(),
      async (parsed): Promise<IntegrationAccountCertificateListResult> =>
        client.integrationAccountCertificatesList({ ...accountInput(parsed), top: parsed.top })
    ),
    makeTool(
      "integration_account_certificates_delete",
      "Deletes an integration account certificate.",
      "IntegrationAccountCertificates_Delete",
      certificateParamsSchema,
      async (parsed): Promise<void> =>
        client.integrationAccountCertificatesDelete({
          ...accountInput(parsed),
          certificateName: parsed.certificateName,
        })
    ),
    makeTool(
      "integration_account_certificates_get",
      "Gets an integration account certificate.",
      "IntegrationAccountCertificates_Get",
      certificateParamsSchema,
      async (parsed): Promise<IntegrationAccountCertificate> =>
        client.integrationAccountCertificatesGet({
          ...accountInput(parsed),
          certificateName: parsed.certificateName,
        })
    ),
    makeTool(
      "integration_account_certificates_create_or_update",
      "Creates or updates an integration account certificate.",
      "IntegrationAccountCertificates_CreateOrUpdate",
      certificateParamsSchema.extend({ body: certificateBodySchema }).strict(),
      async (parsed): Promise<IntegrationAccountCertificate> =>
        client.integrationAccountCertificatesCreateOrUpdate(
          { ...accountInput(parsed), certificateName: parsed.certificateName },
          parsed.body
        )
    ),
    makeTool(
      "integration_accounts_list_callback_url",
      "Lists the integration account callback URL.",
      "IntegrationAccounts_ListCallbackUrl",
      accountParamsSchema.extend({ body: listCallbackUrlBodySchema }).strict(),
      async (parsed): Promise<CallbackUrl> =>
        client.integrationAccountsListCallbackUrl(accountInput(parsed), parsed.body)
    ),
    makeTool(
      "integration_account_maps_list",
      "Gets a list of integration account maps.",
      "IntegrationAccountMaps_List",
      accountListSchema,
      async (parsed): Promise<IntegrationAccountMapListResult> =>
        client.integrationAccountMapsList({
          ...accountInput(parsed),
          top: parsed.top,
          filter: parsed.filter,
        })
    ),
    makeTool(
      "integration_account_maps_delete",
      "Deletes an integration account map.",
      "IntegrationAccountMaps_Delete",
      mapParamsSchema,
      async (parsed): Promise<void> =>
        client.integrationAccountMapsDelete({ ...accountInput(parsed), mapName: parsed.mapName })
    ),
    makeTool(
      "integration_account_maps_get",
      "Gets an integration account map.",
      "IntegrationAccountMaps_Get",
      mapParamsSchema,
      async (parsed): Promise<IntegrationAccountMap> =>
        client.integrationAccountMapsGet({ ...accountInput(parsed), mapName: parsed.mapName })
    ),
    makeTool(
      "integration_account_maps_create_or_update",
      "Creates or updates an integration account map.",
      "IntegrationAccountMaps_CreateOrUpdate",
      mapParamsSchema.extend({ body: mapBodySchema }).strict(),
      async (parsed): Promise<IntegrationAccountMap> =>
        client.integrationAccountMapsCreateOrUpdate(
          { ...accountInput(parsed), mapName: parsed.mapName },
          parsed.body
        )
    ),
    makeTool(
      "integration_account_partners_list",
      "Gets a list of integration account partners.",
      "IntegrationAccountPartners_List",
      accountListSchema,
      async (parsed): Promise<IntegrationAccountPartnerListResult> =>
        client.integrationAccountPartnersList({
          ...accountInput(parsed),
          top: parsed.top,
          filter: parsed.filter,
        })
    ),
    makeTool(
      "integration_account_partners_delete",
      "Deletes an integration account partner.",
      "IntegrationAccountPartners_Delete",
      partnerParamsSchema,
      async (parsed): Promise<void> =>
        client.integrationAccountPartnersDelete({
          ...accountInput(parsed),
          partnerName: parsed.partnerName,
        })
    ),
    makeTool(
      "integration_account_partners_get",
      "Gets an integration account partner.",
      "IntegrationAccountPartners_Get",
      partnerParamsSchema,
      async (parsed): Promise<IntegrationAccountPartner> =>
        client.integrationAccountPartnersGet({
          ...accountInput(parsed),
          partnerName: parsed.partnerName,
        })
    ),
    makeTool(
      "integration_account_partners_create_or_update",
      "Creates or updates an integration account partner.",
      "IntegrationAccountPartners_CreateOrUpdate",
      partnerParamsSchema.extend({ body: partnerBodySchema }).strict(),
      async (parsed): Promise<IntegrationAccountPartner> =>
        client.integrationAccountPartnersCreateOrUpdate(
          { ...accountInput(parsed), partnerName: parsed.partnerName },
          parsed.body
        )
    ),
    makeTool(
      "integration_account_schemas_list",
      "Gets a list of integration account schemas.",
      "IntegrationAccountSchemas_List",
      accountListSchema,
      async (parsed): Promise<IntegrationAccountSchemaListResult> =>
        client.integrationAccountSchemasList({
          ...accountInput(parsed),
          top: parsed.top,
          filter: parsed.filter,
        })
    ),
    makeTool(
      "integration_account_schemas_delete",
      "Deletes an integration account schema.",
      "IntegrationAccountSchemas_Delete",
      schemaParamsSchema,
      async (parsed): Promise<void> =>
        client.integrationAccountSchemasDelete({
          ...accountInput(parsed),
          schemaName: parsed.schemaName,
        })
    ),
    makeTool(
      "integration_account_schemas_get",
      "Gets an integration account schema.",
      "IntegrationAccountSchemas_Get",
      schemaParamsSchema,
      async (parsed): Promise<IntegrationAccountSchema> =>
        client.integrationAccountSchemasGet({
          ...accountInput(parsed),
          schemaName: parsed.schemaName,
        })
    ),
    makeTool(
      "integration_account_schemas_create_or_update",
      "Creates or updates an integration account schema.",
      "IntegrationAccountSchemas_CreateOrUpdate",
      schemaParamsSchema.extend({ body: schemaBodySchema }).strict(),
      async (parsed): Promise<IntegrationAccountSchema> =>
        client.integrationAccountSchemasCreateOrUpdate(
          { ...accountInput(parsed), schemaName: parsed.schemaName },
          parsed.body
        )
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
