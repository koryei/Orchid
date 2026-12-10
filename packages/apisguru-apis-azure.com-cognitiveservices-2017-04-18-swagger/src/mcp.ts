import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckDomainAvailabilityResult,
  type CheckSkuAvailabilityResultList,
  type ClientOptions,
  type CognitiveServicesAccount,
  type CognitiveServicesAccountEnumerateSkusResult,
  type CognitiveServicesAccountKeys,
  type CognitiveServicesAccountListResult,
  type OperationEntityListResult,
  type ResourceSkusResult,
  type UsagesResult,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Cognitive Services RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-2017-04-18-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.CognitiveServices/operations";
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts";
const ACCOUNT_BASE = `${GROUP_BASE}/{accountName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-04-18");
const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure Subscription ID that uniquely identifies the Microsoft Azure subscription");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the user's subscription");
const accountNameSchema = z
  .string()
  .min(2)
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/, "Must match ^[a-zA-Z0-9][a-zA-Z0-9_.-]*$")
  .describe("The name of the Cognitive Services account");
const locationSchema = z.string().min(1).describe("Azure resource location, e.g. westus");
const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter on the usage metric name, e.g. name.value eq 'Face.Transactions'");
const skuSchema = z
  .object({
    name: z.string().min(1).describe("The SKU name, e.g. F0, S0, P2"),
    tier: z.enum(["Free", "Standard", "Premium"]).optional().describe("The SKU tier"),
  })
  .strict();
const accountBodySchema = z
  .object({
    location: z.string().min(1).describe("The location of the resource"),
    kind: z.string().min(1).optional().describe("The kind of the Cognitive Services account"),
    sku: skuSchema.optional().describe("The SKU of the account"),
    tags: z.record(z.string()).optional().describe("Key/value tags describing the resource"),
    properties: z
      .object({
        customSubDomainName: z.string().min(1).optional().describe("Subdomain used for token authentication"),
      })
      .strict()
      .optional()
      .describe("Properties of the Cognitive Services account"),
  })
  .strict();

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();
const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();
const checkDomainAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    subdomainName: z.string().min(1).describe("The subdomain name to check"),
    type: z.string().min(1).describe("The type of the resource, e.g. Microsoft.CognitiveServices/accounts"),
    apiVersion: apiVersionSchema,
  })
  .strict();
const checkSkuAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    kind: z.string().min(1).describe("The kind of the Cognitive Services account"),
    skus: z.array(z.string().min(1)).min(1).describe("The SKUs to check"),
    type: z.string().min(1).describe("The type of the resource"),
    apiVersion: apiVersionSchema,
  })
  .strict();
const resourceGroupParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const accountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const accountBodyParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    account: accountBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const regenerateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    keyName: z.enum(["Key1", "Key2"]).describe("The key to regenerate"),
    apiVersion: apiVersionSchema,
  })
  .strict();
const accountUsagesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all the available Cognitive Services account operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationEntityListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_list",
      description: "Returns all the Cognitive Services accounts belonging to a subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/accounts`,
      operationId: "Accounts_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<CognitiveServicesAccountListResult> =>
          client.accountsList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "check_domain_availability",
      description: "Checks whether a Cognitive Services account subdomain name is available.",
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/checkDomainAvailability`,
      operationId: "CheckDomainAvailability",
      inputSchema: checkDomainAvailabilitySchema,
      handler: (input) =>
        run(checkDomainAvailabilitySchema, input, async (parsed): Promise<CheckDomainAvailabilityResult> =>
          client.checkDomainAvailability({
            subscriptionId: parsed.subscriptionId,
            body: { subdomainName: parsed.subdomainName, type: parsed.type },
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "check_sku_availability",
      description: "Checks which Cognitive Services SKUs are available in a location.",
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/locations/{location}/checkSkuAvailability`,
      operationId: "CheckSkuAvailability",
      inputSchema: checkSkuAvailabilitySchema,
      handler: (input) =>
        run(checkSkuAvailabilitySchema, input, async (parsed): Promise<CheckSkuAvailabilityResultList> =>
          client.checkSkuAvailability({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            body: { kind: parsed.kind, skus: parsed.skus, type: parsed.type },
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "resource_skus_list",
      description: "Gets the list of Microsoft.CognitiveServices SKUs available for a subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/skus`,
      operationId: "ResourceSkus_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ResourceSkusResult> =>
          client.resourceSkusList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_list_by_resource_group",
      description: "Returns all the Cognitive Services accounts belonging to a resource group.",
      method: "GET",
      path: GROUP_BASE,
      operationId: "Accounts_ListByResourceGroup",
      inputSchema: resourceGroupParamsSchema,
      handler: (input) =>
        run(resourceGroupParamsSchema, input, async (parsed): Promise<CognitiveServicesAccountListResult> =>
          client.accountsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_delete",
      description: "Deletes a Cognitive Services account from the resource group.",
      method: "DELETE",
      path: ACCOUNT_BASE,
      operationId: "Accounts_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<void> =>
          client.accountsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_get_properties",
      description: "Returns one Cognitive Services account specified by the parameters.",
      method: "GET",
      path: ACCOUNT_BASE,
      operationId: "Accounts_GetProperties",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<CognitiveServicesAccount> =>
          client.accountsGetProperties({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_update",
      description: "Updates a Cognitive Services account.",
      method: "PATCH",
      path: ACCOUNT_BASE,
      operationId: "Accounts_Update",
      inputSchema: accountBodyParamsSchema,
      handler: (input) =>
        run(accountBodyParamsSchema, input, async (parsed): Promise<CognitiveServicesAccount> =>
          client.accountsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            body: parsed.account,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_create",
      description: "Creates a Cognitive Services account, the resource that holds the API access keys.",
      method: "PUT",
      path: ACCOUNT_BASE,
      operationId: "Accounts_Create",
      inputSchema: accountBodyParamsSchema,
      handler: (input) =>
        run(accountBodyParamsSchema, input, async (parsed): Promise<CognitiveServicesAccount> =>
          client.accountsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            body: parsed.account,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_list_keys",
      description: "Lists the account keys for the specified Cognitive Services account.",
      method: "POST",
      path: `${ACCOUNT_BASE}/listKeys`,
      operationId: "Accounts_ListKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<CognitiveServicesAccountKeys> =>
          client.accountsListKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_regenerate_key",
      description: "Regenerates the specified account key for the specified Cognitive Services account.",
      method: "POST",
      path: `${ACCOUNT_BASE}/regenerateKey`,
      operationId: "Accounts_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<CognitiveServicesAccountKeys> =>
          client.accountsRegenerateKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            body: { keyName: parsed.keyName },
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_list_skus",
      description: "Lists the available SKUs for the requested Cognitive Services account.",
      method: "GET",
      path: `${ACCOUNT_BASE}/skus`,
      operationId: "Accounts_ListSkus",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<CognitiveServicesAccountEnumerateSkusResult> =>
          client.accountsListSkus({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_get_usages",
      description: "Gets the quota usages for the requested Cognitive Services account.",
      method: "GET",
      path: `${ACCOUNT_BASE}/usages`,
      operationId: "Accounts_GetUsages",
      inputSchema: accountUsagesSchema,
      handler: (input) =>
        run(accountUsagesSchema, input, async (parsed): Promise<UsagesResult> =>
          client.accountsGetUsages({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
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
