import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AzureFirewall,
  type AzureFirewallListResult,
  type ClientOptions,
  type FirewallParams,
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

/** Semantic MCP server exposing every operation of the Azure Firewall RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-azurefirewall-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const FIREWALLS_BY_SUBSCRIPTION =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls";
const FIREWALLS_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls";
const FIREWALL_BY_NAME = `${FIREWALLS_BY_RESOURCE_GROUP}/{azureFirewallName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const azureFirewallNameSchema = z.string().min(1).describe("The name of the Azure Firewall");

const provisioningStateSchema = z
  .enum(["Succeeded", "Updating", "Deleting", "Failed"])
  .describe("The current provisioning state");

const subResourceSchema = z
  .object({ id: z.string().optional() })
  .passthrough()
  .describe("Reference to another subresource");

const applicationRuleProtocolSchema = z
  .object({
    port: z.number().int().min(0).max(64000).optional(),
    protocolType: z.enum(["Http", "Https"]).optional(),
  })
  .passthrough();

const applicationRuleSchema = z
  .object({
    description: z.string().optional(),
    fqdnTags: z.array(z.string()).optional(),
    name: z.string().optional(),
    protocols: z.array(applicationRuleProtocolSchema).optional(),
    sourceAddresses: z.array(z.string()).optional(),
    targetFqdns: z.array(z.string()).optional(),
  })
  .passthrough();

const ruleCollectionActionSchema = z
  .object({ type: z.enum(["Allow", "Deny"]).optional() })
  .passthrough();

const natRuleCollectionActionSchema = z
  .object({ type: z.enum(["Snat", "Dnat"]).optional() })
  .passthrough();

const applicationRuleCollectionSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        action: ruleCollectionActionSchema.optional(),
        priority: z.number().int().min(100).max(65000).optional(),
        provisioningState: provisioningStateSchema.optional(),
        rules: z.array(applicationRuleSchema).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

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
  .passthrough();

const natRuleCollectionSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        action: natRuleCollectionActionSchema.optional(),
        priority: z.number().int().min(100).max(65000).optional(),
        provisioningState: provisioningStateSchema.optional(),
        rules: z.array(natRuleSchema).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

const networkRuleSchema = z
  .object({
    description: z.string().optional(),
    destinationAddresses: z.array(z.string()).optional(),
    destinationPorts: z.array(z.string()).optional(),
    name: z.string().optional(),
    protocols: z.array(z.enum(["TCP", "UDP", "Any", "ICMP"])).optional(),
    sourceAddresses: z.array(z.string()).optional(),
  })
  .passthrough();

const networkRuleCollectionSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        action: ruleCollectionActionSchema.optional(),
        priority: z.number().int().min(100).max(65000).optional(),
        provisioningState: provisioningStateSchema.optional(),
        rules: z.array(networkRuleSchema).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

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
      .passthrough()
      .optional(),
  })
  .passthrough();

const firewallBodySchema = z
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
        natRuleCollections: z.array(natRuleCollectionSchema).optional(),
        networkRuleCollections: z.array(networkRuleCollectionSchema).optional(),
        provisioningState: provisioningStateSchema.optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("Azure Firewall resource to create or update");

const listAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const firewallSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    azureFirewallName: azureFirewallNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    azureFirewallName: azureFirewallNameSchema,
    apiVersion: apiVersionSchema,
    body: firewallBodySchema,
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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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

function firewallParams(parsed: z.infer<typeof firewallSchema>): FirewallParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    azureFirewallName: parsed.azureFirewallName,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "azure_firewalls_list_all",
      description: `Gets all the Azure Firewalls in a subscription from GET ${FIREWALLS_BY_SUBSCRIPTION}.`,
      method: "GET",
      path: FIREWALLS_BY_SUBSCRIPTION,
      operationId: "AzureFirewalls_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<AzureFirewallListResult> =>
          client.azureFirewallsListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "azure_firewalls_list",
      description: `Lists all Azure Firewalls in a resource group from GET ${FIREWALLS_BY_RESOURCE_GROUP}.`,
      method: "GET",
      path: FIREWALLS_BY_RESOURCE_GROUP,
      operationId: "AzureFirewalls_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AzureFirewallListResult> =>
          client.azureFirewallsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "azure_firewalls_get",
      description: `Gets the specified Azure Firewall from GET ${FIREWALL_BY_NAME}.`,
      method: "GET",
      path: FIREWALL_BY_NAME,
      operationId: "AzureFirewalls_Get",
      inputSchema: firewallSchema,
      handler: (input) =>
        run(firewallSchema, input, async (parsed): Promise<AzureFirewall> =>
          client.azureFirewallsGet(firewallParams(parsed))
        ),
    },
    {
      name: "azure_firewalls_create_or_update",
      description: `Creates or updates the specified Azure Firewall from PUT ${FIREWALL_BY_NAME}.`,
      method: "PUT",
      path: FIREWALL_BY_NAME,
      operationId: "AzureFirewalls_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<AzureFirewall> =>
          client.azureFirewallsCreateOrUpdate({
            ...firewallParams({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              azureFirewallName: parsed.azureFirewallName,
              apiVersion: parsed.apiVersion,
            }),
            body: parsed.body,
          })
        ),
    },
    {
      name: "azure_firewalls_delete",
      description: `Deletes the specified Azure Firewall from DELETE ${FIREWALL_BY_NAME}.`,
      method: "DELETE",
      path: FIREWALL_BY_NAME,
      operationId: "AzureFirewalls_Delete",
      inputSchema: firewallSchema,
      handler: (input) =>
        run(firewallSchema, input, async (parsed): Promise<undefined> =>
          client.azureFirewallsDelete(firewallParams(parsed))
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
