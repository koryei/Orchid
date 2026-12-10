import { z } from "zod";
import {
  ApiError,
  SpatialAnchorsClient,
  type AccountKeys,
  type RegenerateKeyRequest,
  type SpatialAnchorsAccount,
  type SpatialAnchorsAccountPage,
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

/** Semantic MCP server exposing every operation of the Spatial Anchors API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-mixedreality-spatial-anchors-2019-12-02-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the Azure resource group.");
const accountNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the Mixed Reality Spatial Anchors account.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const spatialAnchorsAccountSchema: z.ZodType<SpatialAnchorsAccount> = z
  .object({
    id: z.string().optional().describe("Fully qualified resource ID."),
    location: z.string().min(1).describe("The geo-location where the resource lives."),
    name: z.string().optional().describe("The name of the resource."),
    properties: z
      .object({
        accountDomain: z.string().optional().describe("Domain name of the account."),
        accountId: z.string().optional().describe("Unique ID of the account."),
      })
      .optional()
      .describe("Common properties shared by Mixed Reality accounts."),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("The resource type."),
  })
  .strict();

const regenerateKeysSchemaBody: z.ZodType<RegenerateKeyRequest> = z
  .object({
    serial: z
      .union([z.literal(1), z.literal(2)])
      .optional()
      .describe("The key serial to regenerate: 1 = primary, 2 = secondary."),
  })
  .strict();

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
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
    body: spatialAnchorsAccountSchema.describe("Spatial Anchors Account parameter."),
  })
  .strict();

const regenerateKeysSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    body: regenerateKeysSchemaBody.describe("Required information for key regeneration."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
export function createMcpTools(client: SpatialAnchorsClient): readonly McpTool[] {
  return [
    {
      name: "spatial_anchors_accounts_list_by_subscription",
      description: "Lists all Spatial Anchors accounts in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/spatialAnchorsAccounts",
      operationId: "SpatialAnchorsAccounts_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<SpatialAnchorsAccountPage> =>
            client.listBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "spatial_anchors_accounts_list_by_resource_group",
      description: "Lists Spatial Anchors accounts inside one resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts",
      operationId: "SpatialAnchorsAccounts_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<SpatialAnchorsAccountPage> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "spatial_anchors_accounts_delete",
      description: "Deletes a Spatial Anchors account.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
      operationId: "SpatialAnchorsAccounts_Delete",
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
      name: "spatial_anchors_accounts_get",
      description: "Retrieves one Spatial Anchors account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
      operationId: "SpatialAnchorsAccounts_Get",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(
          accountKeySchema,
          input,
          async (parsed): Promise<SpatialAnchorsAccount> =>
            client.getAccount(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
    {
      name: "spatial_anchors_accounts_update",
      description: "Updates the tags of a Spatial Anchors account.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
      operationId: "SpatialAnchorsAccounts_Update",
      inputSchema: createAccountSchema,
      handler: (input) =>
        run(
          createAccountSchema,
          input,
          async (parsed): Promise<SpatialAnchorsAccount> =>
            client.updateAccount(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.accountName,
              parsed.body
            )
        ),
    },
    {
      name: "spatial_anchors_accounts_create",
      description: "Creates or replaces a Spatial Anchors account.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
      operationId: "SpatialAnchorsAccounts_Create",
      inputSchema: createAccountSchema,
      handler: (input) =>
        run(
          createAccountSchema,
          input,
          async (parsed): Promise<SpatialAnchorsAccount> =>
            client.createAccount(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.accountName,
              parsed.body
            )
        ),
    },
    {
      name: "spatial_anchors_accounts_get_keys",
      description: "Gets both developer keys of a Spatial Anchors account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}/keys",
      operationId: "SpatialAnchorsAccounts_GetKeys",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(
          accountKeySchema,
          input,
          async (parsed): Promise<AccountKeys> =>
            client.getKeys(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
    {
      name: "spatial_anchors_accounts_regenerate_keys",
      description: "Regenerates the specified developer key of a Spatial Anchors account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}/keys",
      operationId: "SpatialAnchorsAccounts_RegenerateKeys",
      inputSchema: regenerateKeysSchema,
      handler: (input) =>
        run(
          regenerateKeysSchema,
          input,
          async (parsed): Promise<AccountKeys> =>
            client.regenerateKeys(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.accountName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SpatialAnchorsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SpatialAnchorsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SpatialAnchorsClient());
