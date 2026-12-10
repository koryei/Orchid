import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AzureFirewall,
  type AzureFirewallListResult,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-azurefirewall-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls";
const ITEM_PATH = `${GROUP_PATH}/{azureFirewallName}`;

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
  .describe("Client API version. Defaults to the client api version (2018-07-01).");

const subResourceSchema = z.object({ id: z.string().optional() }).strict();

const rcActionSchema = z
  .object({ type: z.enum(["Allow", "Deny"]).optional() })
  .strict()
  .describe("Action applied by a rule collection.");

const provisioningStateSchema = z.enum(["Succeeded", "Updating", "Deleting", "Failed"]);

const applicationRuleSchema = z
  .object({
    description: z.string().optional(),
    name: z.string().optional(),
    protocols: z
      .array(
        z
          .object({
            port: z.number().int().min(0).max(64000).optional(),
            protocolType: z.enum(["Http", "Https"]).optional(),
          })
          .strict()
      )
      .optional(),
    sourceAddresses: z.array(z.string()).optional(),
    targetUrls: z.array(z.string()).optional(),
  })
  .strict();

const applicationRuleCollectionSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        action: rcActionSchema.optional(),
        priority: z.number().int().min(100).max(65000).optional(),
        provisioningState: provisioningStateSchema.optional(),
        rules: z.array(applicationRuleSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const ipConfigurationSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        internalPublicIpAddress: subResourceSchema.optional(),
        privateIPAddress: z.string().optional(),
        provisioningState: provisioningStateSchema.optional(),
        publicIPAddress: subResourceSchema.optional(),
        subnet: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const networkRuleSchema = z
  .object({
    description: z.string().optional(),
    destinationAddresses: z.array(z.string()).optional(),
    destinationPorts: z.array(z.string()).optional(),
    name: z.string().optional(),
    protocols: z.array(z.enum(["TCP", "UDP", "Any", "ICMP"])).optional(),
    sourceAddresses: z.array(z.string()).optional(),
  })
  .strict();

const networkRuleCollectionSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        action: rcActionSchema.optional(),
        priority: z.number().int().min(100).max(65000).optional(),
        provisioningState: provisioningStateSchema.optional(),
        rules: z.array(networkRuleSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const firewallSchema: z.ZodType<AzureFirewall> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        applicationRuleCollections: z.array(applicationRuleCollectionSchema).optional(),
        ipConfigurations: z.array(ipConfigurationSchema).optional(),
        networkRuleCollections: z.array(networkRuleCollectionSchema).optional(),
        provisioningState: provisioningStateSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Azure Firewall resource payload.");

const listAllSchema = z.object({ subscriptionId, apiVersion }).strict();
const listSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const itemSchema = z.object({ subscriptionId, resourceGroupName, azureFirewallName, apiVersion }).strict();
const createOrUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, azureFirewallName, apiVersion, body: firewallSchema })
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
      name: "azure_firewalls_list_all",
      description: `Gets all the Azure Firewalls in a subscription. ${COLLECTION_PATH} (GET)`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "AzureFirewalls_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<AzureFirewallListResult> =>
          client.listAllAzureFirewalls({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "azure_firewalls_list",
      description: `Lists all Azure Firewalls in a resource group. ${GROUP_PATH} (GET)`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "AzureFirewalls_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AzureFirewallListResult> =>
          client.listAzureFirewalls({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "azure_firewalls_get",
      description: `Gets the specified Azure Firewall. ${ITEM_PATH} (GET)`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "AzureFirewalls_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<AzureFirewall> =>
          client.getAzureFirewall({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            azureFirewallName: parsed.azureFirewallName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "azure_firewalls_create_or_update",
      description: `Creates or updates the specified Azure Firewall. ${ITEM_PATH} (PUT)`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "AzureFirewalls_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<AzureFirewall> =>
          client.createOrUpdateAzureFirewall({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            azureFirewallName: parsed.azureFirewallName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "azure_firewalls_delete",
      description: `Deletes the specified Azure Firewall. ${ITEM_PATH} (DELETE)`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "AzureFirewalls_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed) => {
          await client.deleteAzureFirewall({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            azureFirewallName: parsed.azureFirewallName,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true, azureFirewallName: parsed.azureFirewallName };
        }),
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
