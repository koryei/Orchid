import { z } from "zod";
import {
  ApiError,
  AzureFirewallClient,
  type ClientOptions,
  type OperationResult,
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

/** Semantic MCP server exposing every operation of the Azure Firewall API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-azurefirewall-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const azureFirewallName = z.string().min(1).describe("The name of the Azure Firewall.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version; defaults to 2019-02-01.");

const subResourceSchema = z.object({ id: z.string().optional() }).strict();

const firewallBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        threatIntelMode: z.enum(["Alert", "Deny", "Off"]).optional(),
        applicationRuleCollections: z
          .array(
            z
              .object({
                id: z.string().optional(),
                name: z.string().optional(),
                etag: z.string().optional(),
                properties: z
                  .object({
                    priority: z.number().int().min(100).max(65000).optional(),
                    action: z.object({ type: z.enum(["Allow", "Deny"]).optional() }).strict().optional(),
                    rules: z
                      .array(
                        z
                          .object({
                            name: z.string().optional(),
                            description: z.string().optional(),
                            sourceAddresses: z.array(z.string()).optional(),
                            targetFqdns: z.array(z.string()).optional(),
                            fqdnTags: z.array(z.string()).optional(),
                            protocols: z
                              .array(
                                z
                                  .object({
                                    protocolType: z.enum(["Http", "Https"]).optional(),
                                    port: z.number().int().min(0).max(64000).optional(),
                                  })
                                  .strict()
                              )
                              .optional(),
                          })
                          .strict()
                      )
                      .optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
        natRuleCollections: z
          .array(
            z
              .object({
                id: z.string().optional(),
                name: z.string().optional(),
                etag: z.string().optional(),
                properties: z
                  .object({
                    priority: z.number().int().min(100).max(65000).optional(),
                    action: z.object({ type: z.enum(["Snat", "Dnat"]).optional() }).strict().optional(),
                    rules: z
                      .array(
                        z
                          .object({
                            name: z.string().optional(),
                            description: z.string().optional(),
                            sourceAddresses: z.array(z.string()).optional(),
                            destinationAddresses: z.array(z.string()).optional(),
                            destinationPorts: z.array(z.string()).optional(),
                            protocols: z.array(z.enum(["TCP", "UDP", "Any", "ICMP"])).optional(),
                            translatedAddress: z.string().optional(),
                            translatedPort: z.string().optional(),
                          })
                          .strict()
                      )
                      .optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
        networkRuleCollections: z
          .array(
            z
              .object({
                id: z.string().optional(),
                name: z.string().optional(),
                etag: z.string().optional(),
                properties: z
                  .object({
                    priority: z.number().int().min(100).max(65000).optional(),
                    action: z.object({ type: z.enum(["Allow", "Deny"]).optional() }).strict().optional(),
                    rules: z
                      .array(
                        z
                          .object({
                            name: z.string().optional(),
                            description: z.string().optional(),
                            sourceAddresses: z.array(z.string()).optional(),
                            destinationAddresses: z.array(z.string()).optional(),
                            destinationPorts: z.array(z.string()).optional(),
                            protocols: z.array(z.enum(["TCP", "UDP", "Any", "ICMP"])).optional(),
                          })
                          .strict()
                      )
                      .optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
        ipConfigurations: z
          .array(
            z
              .object({
                id: z.string().optional(),
                name: z.string().optional(),
                etag: z.string().optional(),
                properties: z
                  .object({
                    publicIPAddress: subResourceSchema.optional(),
                    subnet: subResourceSchema.optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listAllSchema = z.object({ subscriptionId, apiVersion }).strict();
const listSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const getSchema = z.object({ subscriptionId, resourceGroupName, azureFirewallName, apiVersion }).strict();
const createSchema = z
  .object({ subscriptionId, resourceGroupName, azureFirewallName, apiVersion, body: firewallBodySchema })
  .strict();
const deleteSchema = getSchema;

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "Operation completed." }] };
  }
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

/** Serializable summary of an Azure long-running operation response. */
interface OperationSummary {
  readonly status: number;
  readonly location: string | null;
  readonly retryAfterMs: number | null;
  readonly body: unknown;
}

function summarize<T>(result: OperationResult<T>): OperationSummary {
  return {
    status: result.status,
    location: result.location ?? null,
    retryAfterMs: result.retryAfterMs ?? null,
    body: result.body ?? null,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(`Invalid input: ${parsed.error.issues.map((issue) => issue.message).join(", ")}`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AzureFirewallClient): readonly McpTool[] {
  return [
    {
      name: "azure_firewalls_list_all",
      description:
        "Gets all the Azure Firewalls in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls",
      operationId: "AzureFirewalls_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed) =>
          client.listAll({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "azure_firewalls_list",
      description:
        "Lists all Azure Firewalls in a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls",
      operationId: "AzureFirewalls_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.list({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "azure_firewalls_get",
      description:
        "Gets the specified Azure Firewall (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      operationId: "AzureFirewalls_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            azureFirewallName: parsed.azureFirewallName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "azure_firewalls_create_or_update",
      description:
        "Creates or updates the specified Azure Firewall (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      operationId: "AzureFirewalls_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          summarize(
            await client.createOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              azureFirewallName: parsed.azureFirewallName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
          )
        ),
    },
    {
      name: "azure_firewalls_delete",
      description:
        "Deletes the specified Azure Firewall (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      operationId: "AzureFirewalls_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          summarize(
            await client.remove({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              azureFirewallName: parsed.azureFirewallName,
              apiVersion: parsed.apiVersion,
            })
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AzureFirewallClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AzureFirewallClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AzureFirewallClient());

export type { ClientOptions };
