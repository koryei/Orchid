import { z } from "zod";
import {
  ApiError,
  CognitiveServicesClient,
  type CognitiveServicesAccount,
  type CognitiveServicesAccountEnumerateSkusResult,
  type CognitiveServicesAccountKeys,
  type CognitiveServicesAccountListResult,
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

/** Semantic MCP server exposing every operation of the Cognitive Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-2016-02-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("Azure Subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the user's subscription.");
const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/)
  .describe("The name of the cognitive services account within the specified resource group.");

const skuSchema = z
  .object({
    name: z.string().optional().describe("The SKU name."),
    tier: z.string().optional().describe("The SKU tier."),
  })
  .strict();

const accountPropertiesSchema = z
  .object({
    endpoint: z.string().optional().describe("Endpoint of the created account."),
    provisioningState: z.string().optional().describe("Status of the account at call time."),
  })
  .strict();

const tagsSchema = z.record(z.string()).describe("Resource tags as key/value pairs.");

const accountCreateSchema = z
  .object({
    kind: z.string().min(1).describe("The type of cognitive service account."),
    location: z.string().min(1).describe("The Azure geo region of the resource."),
    properties: z
      .object({})
      .describe("Required empty properties object.") as z.ZodType<Readonly<Record<string, never>>>,
    sku: skuSchema.describe("The SKU of the account."),
    tags: tagsSchema.optional(),
  })
  .strict();

const accountUpdateSchema = z
  .object({
    sku: skuSchema.optional().describe("The SKU of the account."),
    tags: tagsSchema.optional(),
  })
  .strict();

const regenerateKeySchema = z
  .object({
    keyName: z.enum(["Key1", "Key2"]).optional().describe("Key name to regenerate."),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const accountKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
  })
  .strict();

const createAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    body: accountCreateSchema.describe("The parameters to provide for the created account."),
  })
  .strict();

const updateAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    body: accountUpdateSchema.describe("The parameters to provide for the updated account."),
  })
  .strict();

const regenerateKeyToolSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    body: regenerateKeySchema.describe("Regenerate key parameters."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CognitiveServicesClient): readonly McpTool[] {
  return [
    {
      name: "accounts_list",
      description:
        "Returns all the Cognitive Services accounts of a particular type belonging to a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/accounts",
      operationId: "CognitiveServicesAccounts_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<CognitiveServicesAccountListResult> =>
            client.listAccounts(parsed.subscriptionId)
        ),
    },
    {
      name: "accounts_list_by_resource_group",
      description:
        "Returns all the Cognitive Services accounts belonging to a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts",
      operationId: "CognitiveServicesAccounts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<CognitiveServicesAccountListResult> =>
            client.listAccountsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "accounts_get",
      description: "Returns a Cognitive Services account specified by the parameters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
      operationId: "CognitiveServicesAccounts_GetProperties",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(
          accountKeySchema,
          input,
          async (parsed): Promise<CognitiveServicesAccount> =>
            client.getAccount(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
    {
      name: "accounts_create",
      description:
        "Creates a Cognitive Services account, the resource holding the keys for developer access to intelligent APIs.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
      operationId: "CognitiveServicesAccounts_Create",
      inputSchema: createAccountSchema,
      handler: (input) =>
        run(
          createAccountSchema,
          input,
          async (parsed): Promise<CognitiveServicesAccount> =>
            client.createAccount(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.accountName,
              parsed.body
            )
        ),
    },
    {
      name: "accounts_update",
      description: "Updates a Cognitive Services account.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
      operationId: "CognitiveServicesAccounts_Update",
      inputSchema: updateAccountSchema,
      handler: (input) =>
        run(
          updateAccountSchema,
          input,
          async (parsed): Promise<CognitiveServicesAccount> =>
            client.updateAccount(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.accountName,
              parsed.body
            )
        ),
    },
    {
      name: "accounts_delete",
      description: "Deletes a Cognitive Services account from the resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
      operationId: "CognitiveServicesAccounts_Delete",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(accountKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAccount(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName
          );
          return null;
        }),
    },
    {
      name: "accounts_list_keys",
      description: "Lists the account keys for the specified Cognitive Services account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/listKeys",
      operationId: "CognitiveServicesAccounts_ListKeys",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(
          accountKeySchema,
          input,
          async (parsed): Promise<CognitiveServicesAccountKeys> =>
            client.listKeys(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
    {
      name: "accounts_regenerate_key",
      description: "Regenerates the specified account key for the specified Cognitive Services account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/regenerateKey",
      operationId: "CognitiveServicesAccounts_RegenerateKey",
      inputSchema: regenerateKeyToolSchema,
      handler: (input) =>
        run(
          regenerateKeyToolSchema,
          input,
          async (parsed): Promise<CognitiveServicesAccountKeys> =>
            client.regenerateKey(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.accountName,
              parsed.body
            )
        ),
    },
    {
      name: "accounts_list_skus",
      description: "List available SKUs for the requested Cognitive Services account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/skus",
      operationId: "CognitiveServicesAccounts_ListSkus",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(
          accountKeySchema,
          input,
          async (parsed): Promise<CognitiveServicesAccountEnumerateSkusResult> =>
            client.listSkus(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CognitiveServicesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CognitiveServicesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CognitiveServicesClient());
