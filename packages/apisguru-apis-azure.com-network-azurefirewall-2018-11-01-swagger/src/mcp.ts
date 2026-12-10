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

/** Semantic MCP server exposing every operation of the Azure Firewall management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-azurefirewall-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_COLLECTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls";
const RESOURCE_GROUP_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls";
const FIREWALL_PATH = `${RESOURCE_GROUP_COLLECTION}/{azureFirewallName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-11-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const firewallNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
  .describe("The name of the Azure Firewall");

const provisioningStateSchema = z.enum(["Succeeded", "Updating", "Deleting", "Failed"]);

const subResourceSchema = z
  .object({
    id: z.string().min(1).optional().describe("Resource ID"),
  })
  .strict();

const applicationRuleProtocolSchema = z
  .object({
    port: z.number().int().min(0).max(64000).optional().describe("Port number for the protocol"),
    protocolType: z.enum(["Http", "Https"]).optional(),
  })
  .strict();

const applicationRuleSchema = z
  .object({
    description: z.string().optional(),
    fqdnTags: z.array(z.string()).optional(),
    name: z.string().optional(),
    protocols: z.array(applicationRuleProtocolSchema).optional(),
    sourceAddresses: z.array(z.string()).optional(),
    targetFqdns: z.array(z.string()).optional(),
  })
  .strict();

const rcActionSchema = z
  .object({
    type: z.enum(["Allow", "Deny"]).optional(),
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

const natRuleSchema = z
  .object({
    description: z.string().optional(),
    destinationAddresses: z.array(z.string()).optional(),
    destinationPorts: z.array(z.string()).optional(),
    name: z.string().optional(),
    protocols: z.array(z.enum(["TCP", "UDP", "Any", "ICMP"])).optional(),
    sourceAddresses: z.array(z.string()).optional(),
    translatedAddress: z.string().optional(),
    translatedPort: z.string().optional(),
  })
  .strict();

const natRuleCollectionSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        action: z.object({ type: z.enum(["Snat", "Dnat"]).optional() }).strict().optional(),
        priority: z.number().int().min(100).max(65000).optional(),
        provisioningState: provisioningStateSchema.optional(),
        rules: z.array(natRuleSchema).optional(),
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

const ipConfigurationSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        privateIPAddress: z.string().optional(),
        provisioningState: provisioningStateSchema.optional(),
        publicIPAddress: subResourceSchema.optional(),
        subnet: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const firewallBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        applicationRuleCollections: z.array(applicationRuleCollectionSchema).optional(),
        ipConfigurations: z.array(ipConfigurationSchema).optional(),
        natRuleCollections: z.array(natRuleCollectionSchema).optional(),
        networkRuleCollections: z.array(networkRuleCollectionSchema).optional(),
        provisioningState: provisioningStateSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const firewallSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    azureFirewallName: firewallNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    azureFirewallName: firewallNameSchema,
    parameters: firewallBodySchema.describe("Parameters supplied to the create or update Azure Firewall operation"),
    apiVersion: apiVersionSchema,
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
      description: "Gets all the Azure Firewalls in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_COLLECTION,
      operationId: "AzureFirewalls_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<AzureFirewallListResult> =>
          client.listAll({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "azure_firewalls_list",
      description: "Lists all Azure Firewalls in a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_COLLECTION,
      operationId: "AzureFirewalls_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<AzureFirewallListResult> =>
          client.list(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "azure_firewalls_delete",
      description: "Deletes the specified Azure Firewall (long running operation).",
      method: "DELETE",
      path: FIREWALL_PATH,
      operationId: "AzureFirewalls_Delete",
      inputSchema: firewallSchemaInput,
      handler: (input) =>
        run(firewallSchemaInput, input, async (parsed): Promise<null> => {
          await client.delete(
            { resourceGroupName: parsed.resourceGroupName, azureFirewallName: parsed.azureFirewallName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "azure_firewalls_get",
      description: "Gets the specified Azure Firewall.",
      method: "GET",
      path: FIREWALL_PATH,
      operationId: "AzureFirewalls_Get",
      inputSchema: firewallSchemaInput,
      handler: (input) =>
        run(firewallSchemaInput, input, async (parsed): Promise<AzureFirewall> =>
          client.get(
            { resourceGroupName: parsed.resourceGroupName, azureFirewallName: parsed.azureFirewallName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "azure_firewalls_create_or_update",
      description: "Creates or updates the specified Azure Firewall (long running operation).",
      method: "PUT",
      path: FIREWALL_PATH,
      operationId: "AzureFirewalls_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<AzureFirewall> => {
          const body: AzureFirewall = parsed.parameters;
          return client.createOrUpdate(
            { resourceGroupName: parsed.resourceGroupName, azureFirewallName: parsed.azureFirewallName },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
