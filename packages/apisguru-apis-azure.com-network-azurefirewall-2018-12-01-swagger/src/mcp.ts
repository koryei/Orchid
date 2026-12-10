import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  PATHS,
  type AzureFirewall,
  type AzureFirewallListResult,
  type AzureFirewallThreatIntelMode,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-azurefirewall-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-12-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const azureFirewallNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Azure Firewall");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .strict()
  .describe("Reference to another subresource");

const provisioningStateSchema = z
  .enum(["Succeeded", "Updating", "Deleting", "Failed"])
  .optional()
  .describe("The current provisioning state");

const rcActionSchema = z
  .object({
    type: z.enum(["Allow", "Deny", "Alert"]).optional().describe("The action type of a rule collection"),
  })
  .strict()
  .describe("Properties of the rule collection action");

const natRcActionSchema = z
  .object({
    type: z.enum(["Snat", "Dnat"]).optional().describe("The action type of a NAT rule collection"),
  })
  .strict()
  .describe("Azure Firewall NAT rule collection action");

const networkRuleProtocolSchema = z.enum(["TCP", "UDP", "Any", "ICMP"]);

const applicationRuleSchema = z
  .object({
    description: z.string().optional(),
    fqdnTags: z.array(z.string()).optional(),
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
    targetFqdns: z.array(z.string()).optional(),
  })
  .strict()
  .describe("Properties of an application rule");

const natRuleSchema = z
  .object({
    description: z.string().optional(),
    destinationAddresses: z.array(z.string()).optional(),
    destinationPorts: z.array(z.string()).optional(),
    name: z.string().optional(),
    protocols: z.array(networkRuleProtocolSchema).optional(),
    sourceAddresses: z.array(z.string()).optional(),
    translatedAddress: z.string().optional(),
    translatedPort: z.string().optional(),
  })
  .strict()
  .describe("Properties of a NAT rule");

const networkRuleSchema = z
  .object({
    description: z.string().optional(),
    destinationAddresses: z.array(z.string()).optional(),
    destinationPorts: z.array(z.string()).optional(),
    name: z.string().optional(),
    protocols: z.array(networkRuleProtocolSchema).optional(),
    sourceAddresses: z.array(z.string()).optional(),
  })
  .strict()
  .describe("Properties of a network rule");

const applicationRuleCollectionSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        action: rcActionSchema.optional(),
        priority: z.number().int().min(100).max(65000).optional(),
        provisioningState: provisioningStateSchema,
        rules: z.array(applicationRuleSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Application rule collection resource");

const natRuleCollectionSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        action: natRcActionSchema.optional(),
        priority: z.number().int().min(100).max(65000).optional(),
        provisioningState: provisioningStateSchema,
        rules: z.array(natRuleSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("NAT rule collection resource");

const networkRuleCollectionSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        action: rcActionSchema.optional(),
        priority: z.number().int().min(100).max(65000).optional(),
        provisioningState: provisioningStateSchema,
        rules: z.array(networkRuleSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Network rule collection resource");

const ipConfigurationSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        privateIPAddress: z.string().optional(),
        provisioningState: provisioningStateSchema,
        publicIPAddress: subResourceSchema.optional(),
        subnet: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("IP configuration of an Azure Firewall");

const threatIntelModeSchema: z.ZodType<AzureFirewallThreatIntelMode> = z.enum(["Alert", "Deny", "Off"]);

const azureFirewallSchema: z.ZodType<AzureFirewall> = z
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
        provisioningState: provisioningStateSchema,
        threatIntelMode: threatIntelModeSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Azure Firewall resource");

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
    body: azureFirewallSchema.describe("Parameters supplied to the create or update Azure Firewall operation"),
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
      name: "azure_firewalls_list_all",
      description: `Gets all the Azure Firewalls in a subscription from GET ${PATHS.listAll}.`,
      method: "GET",
      path: PATHS.listAll,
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
      description: `Lists all Azure Firewalls in a resource group from GET ${PATHS.list}.`,
      method: "GET",
      path: PATHS.list,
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
      description: `Gets the specified Azure Firewall from GET ${PATHS.firewall}.`,
      method: "GET",
      path: PATHS.firewall,
      operationId: "AzureFirewalls_Get",
      inputSchema: firewallSchema,
      handler: (input) =>
        run(firewallSchema, input, async (parsed): Promise<AzureFirewall> =>
          client.azureFirewallsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            azureFirewallName: parsed.azureFirewallName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "azure_firewalls_create_or_update",
      description: `Creates or updates the specified Azure Firewall from PUT ${PATHS.firewall}.`,
      method: "PUT",
      path: PATHS.firewall,
      operationId: "AzureFirewalls_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<AzureFirewall> =>
          client.azureFirewallsCreateOrUpdate({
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
      description: `Deletes the specified Azure Firewall from DELETE ${PATHS.firewall}.`,
      method: "DELETE",
      path: PATHS.firewall,
      operationId: "AzureFirewalls_Delete",
      inputSchema: firewallSchema,
      handler: (input) =>
        run(firewallSchema, input, async (parsed): Promise<AzureFirewall | undefined> =>
          client.azureFirewallsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            azureFirewallName: parsed.azureFirewallName,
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
