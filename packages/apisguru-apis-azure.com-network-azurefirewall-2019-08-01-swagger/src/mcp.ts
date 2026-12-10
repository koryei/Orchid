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

/** Semantic MCP server exposing every operation of the Azure Firewall RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-azurefirewall-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls";
const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls";
const ITEM_PATH = `${LIST_PATH}/{azureFirewallName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const azureFirewallNameSchema = z.string().min(1).describe("The name of the Azure Firewall");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .describe("Reference to another subresource");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags as a map of string values");

const firewallSkuSchema = z
  .object({
    name: z.enum(["AZFW_VNet", "AZFW_Hub"]).optional().describe("Name of an Azure Firewall SKU"),
    tier: z.enum(["Standard"]).optional().describe("Tier of an Azure Firewall"),
  })
  .describe("SKU of an Azure Firewall");

const provisioningStateSchema = z
  .enum(["Succeeded", "Updating", "Deleting", "Failed"])
  .optional()
  .describe("The current provisioning state");

const applicationRuleSchema = z
  .object({
    description: z.string().optional().describe("Description of the rule"),
    fqdnTags: z.array(z.string()).optional().describe("List of FQDN Tags for this rule"),
    name: z.string().optional().describe("Name of the application rule"),
    protocols: z
      .array(
        z.object({
          port: z.number().int().min(0).max(64000).optional(),
          protocolType: z.enum(["Http", "Https", "Mssql"]).optional(),
        })
      )
      .optional()
      .describe("Array of ApplicationRuleProtocols"),
    sourceAddresses: z.array(z.string()).optional().describe("List of source IP addresses for this rule"),
    targetFqdns: z.array(z.string()).optional().describe("List of FQDNs for this rule"),
  })
  .describe("Properties of an application rule");

const networkRuleSchema = z
  .object({
    description: z.string().optional().describe("Description of the rule"),
    destinationAddresses: z.array(z.string()).optional().describe("List of destination IP addresses"),
    destinationPorts: z.array(z.string()).optional().describe("List of destination ports"),
    name: z.string().optional().describe("Name of the network rule"),
    protocols: z.array(z.enum(["TCP", "UDP", "Any", "ICMP"])).optional(),
    sourceAddresses: z.array(z.string()).optional().describe("List of source IP addresses for this rule"),
  })
  .describe("Properties of a network rule");

const natRuleSchema = z
  .object({
    description: z.string().optional().describe("Description of the rule"),
    destinationAddresses: z.array(z.string()).optional().describe("List of destination IP addresses"),
    destinationPorts: z.array(z.string()).optional().describe("List of destination ports"),
    name: z.string().optional().describe("Name of the NAT rule"),
    protocols: z.array(z.enum(["TCP", "UDP", "Any", "ICMP"])).optional(),
    sourceAddresses: z.array(z.string()).optional().describe("List of source IP addresses for this rule"),
    translatedAddress: z.string().optional().describe("The translated address for this NAT rule"),
    translatedPort: z.string().optional().describe("The translated port for this NAT rule"),
  })
  .describe("Properties of a NAT rule");

const firewallSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema,
    properties: z
      .object({
        applicationRuleCollections: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              properties: z
                .object({
                  action: z.object({ type: z.enum(["Allow", "Deny"]).optional() }).optional(),
                  priority: z.number().int().min(100).max(65000).optional(),
                  provisioningState: provisioningStateSchema,
                  rules: z.array(applicationRuleSchema).optional(),
                })
                .optional(),
            })
          )
          .optional()
          .describe("Collection of application rule collections used by Azure Firewall"),
        firewallPolicy: subResourceSchema.optional(),
        hubIpAddresses: z
          .object({
            privateIPAddress: z.string().optional(),
            publicIPAddresses: z.array(z.object({ address: z.string().optional() })).optional(),
          })
          .optional(),
        ipConfigurations: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              properties: z
                .object({
                  privateIPAddress: z.string().optional(),
                  provisioningState: provisioningStateSchema,
                  publicIPAddress: subResourceSchema.optional(),
                  subnet: subResourceSchema.optional(),
                })
                .optional(),
            })
          )
          .optional()
          .describe("IP configuration of the Azure Firewall resource"),
        natRuleCollections: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              properties: z
                .object({
                  action: z.object({ type: z.enum(["Snat", "Dnat"]).optional() }).optional(),
                  priority: z.number().int().min(100).max(65000).optional(),
                  provisioningState: provisioningStateSchema,
                  rules: z.array(natRuleSchema).optional(),
                })
                .optional(),
            })
          )
          .optional()
          .describe("Collection of NAT rule collections used by Azure Firewall"),
        networkRuleCollections: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              properties: z
                .object({
                  action: z.object({ type: z.enum(["Allow", "Deny"]).optional() }).optional(),
                  priority: z.number().int().min(100).max(65000).optional(),
                  provisioningState: provisioningStateSchema,
                  rules: z.array(networkRuleSchema).optional(),
                })
                .optional(),
            })
          )
          .optional()
          .describe("Collection of network rule collections used by Azure Firewall"),
        provisioningState: provisioningStateSchema,
        sku: firewallSkuSchema.optional(),
        threatIntelMode: z.enum(["Alert", "Deny", "Off"]).optional(),
        virtualHub: subResourceSchema.optional(),
      })
      .optional()
      .describe("Properties of the Azure Firewall"),
    zones: z.array(z.string()).optional().describe("Availability zones for the resource"),
  })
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

const itemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    azureFirewallName: azureFirewallNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const writeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    azureFirewallName: azureFirewallNameSchema,
    apiVersion: apiVersionSchema,
    parameters: firewallSchema,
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
      description: `Gets all the Azure Firewalls in a subscription from GET ${LIST_ALL_PATH}.`,
      method: "GET",
      path: LIST_ALL_PATH,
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
      description: `Lists all Azure Firewalls in a resource group from GET ${LIST_PATH}.`,
      method: "GET",
      path: LIST_PATH,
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
      description: `Gets the specified Azure Firewall from GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "AzureFirewalls_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<AzureFirewall> =>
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
      description: `Creates or updates the specified Azure Firewall from PUT ${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "AzureFirewalls_CreateOrUpdate",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed): Promise<AzureFirewall> =>
          client.azureFirewallsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            azureFirewallName: parsed.azureFirewallName,
            apiVersion: parsed.apiVersion,
            parameters: parsed.parameters,
          })
        ),
    },
    {
      name: "azure_firewalls_update_tags",
      description: `Updates tags for an Azure Firewall resource from PATCH ${ITEM_PATH}.`,
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "AzureFirewalls_UpdateTags",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed): Promise<AzureFirewall> =>
          client.azureFirewallsUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            azureFirewallName: parsed.azureFirewallName,
            apiVersion: parsed.apiVersion,
            parameters: parsed.parameters,
          })
        ),
    },
    {
      name: "azure_firewalls_delete",
      description: `Deletes the specified Azure Firewall from DELETE ${ITEM_PATH}.`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "AzureFirewalls_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<void> =>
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
