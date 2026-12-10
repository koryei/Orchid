import { z } from "zod";
import {
  ApiError,
  AzureFirewallClient,
  type AzureFirewall,
  type AzureFirewallListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-azurefirewall-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const azureFirewallNameSchema = z.string().min(1).describe("The name of the Azure Firewall.");

const subResourceSchema: z.ZodType<{ id?: string }> = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .strict();

const ruleActionSchema = z
  .object({
    type: z.enum(["Allow", "Deny"]).optional().describe("The action type of a rule collection."),
  })
  .strict();

const natActionSchema = z
  .object({
    type: z.enum(["Snat", "Dnat"]).optional().describe("The action type of a NAT rule collection."),
  })
  .strict();

const applicationProtocolSchema = z
  .object({
    port: z.number().int().min(0).max(64000).optional().describe("Port number for the protocol."),
    protocolType: z.enum(["Http", "Https"]).optional().describe("The protocol type."),
  })
  .strict();

const applicationRuleSchema = z
  .object({
    description: z.string().optional().describe("Description of the rule."),
    fqdnTags: z.array(z.string()).optional().describe("List of FQDN Tags for this rule."),
    name: z.string().optional().describe("Name of the application rule."),
    protocols: z.array(applicationProtocolSchema).optional().describe("Array of protocols."),
    sourceAddresses: z.array(z.string()).optional().describe("List of source IP addresses."),
    targetFqdns: z.array(z.string()).optional().describe("List of FQDNs for this rule."),
  })
  .strict();

const applicationRuleCollectionSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("A unique read-only string."),
    name: z.string().optional().describe("Name of the resource."),
    properties: z
      .object({
        action: ruleActionSchema.optional(),
        priority: z.number().int().min(100).max(65000).optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
        rules: z.array(applicationRuleSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const ipConfigurationSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("A unique read-only string."),
    name: z.string().optional().describe("Name of the resource."),
    properties: z
      .object({
        privateIPAddress: z.string().optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
        publicIPAddress: subResourceSchema.optional(),
        subnet: subResourceSchema.optional(),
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
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("A unique read-only string."),
    name: z.string().optional().describe("Name of the resource."),
    properties: z
      .object({
        action: natActionSchema.optional(),
        priority: z.number().int().min(100).max(65000).optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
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
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("A unique read-only string."),
    name: z.string().optional().describe("Name of the resource."),
    properties: z
      .object({
        action: ruleActionSchema.optional(),
        priority: z.number().int().min(100).max(65000).optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
        rules: z.array(networkRuleSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const azureFirewallSchema: z.ZodType<AzureFirewall> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string."),
    properties: z
      .object({
        applicationRuleCollections: z.array(applicationRuleCollectionSchema).optional(),
        ipConfigurations: z.array(ipConfigurationSchema).optional(),
        natRuleCollections: z.array(natRuleCollectionSchema).optional(),
        networkRuleCollections: z.array(networkRuleCollectionSchema).optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const firewallKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    azureFirewallName: azureFirewallNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    azureFirewallName: azureFirewallNameSchema,
    body: azureFirewallSchema.describe("Parameters supplied to the create or update operation."),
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
export function createMcpTools(client: AzureFirewallClient): readonly McpTool[] {
  return [
    {
      name: "azure_firewalls_list_all",
      description: "Gets all the Azure Firewalls in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls",
      operationId: "AzureFirewalls_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<AzureFirewallListResult> =>
            client.listAllAzureFirewalls(parsed.subscriptionId)
        ),
    },
    {
      name: "azure_firewalls_list",
      description: "Lists all Azure Firewalls in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls",
      operationId: "AzureFirewalls_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<AzureFirewallListResult> =>
            client.listAzureFirewalls(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "azure_firewalls_get",
      description: "Gets the specified Azure Firewall.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      operationId: "AzureFirewalls_Get",
      inputSchema: firewallKeySchema,
      handler: (input) =>
        run(
          firewallKeySchema,
          input,
          async (parsed): Promise<AzureFirewall> =>
            client.getAzureFirewall(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.azureFirewallName
            )
        ),
    },
    {
      name: "azure_firewalls_create_or_update",
      description: "Creates or updates the specified Azure Firewall.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      operationId: "AzureFirewalls_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<AzureFirewall> =>
            client.createOrUpdateAzureFirewall(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.azureFirewallName,
              parsed.body
            )
        ),
    },
    {
      name: "azure_firewalls_delete",
      description: "Deletes the specified Azure Firewall.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      operationId: "AzureFirewalls_Delete",
      inputSchema: firewallKeySchema,
      handler: (input) =>
        run(firewallKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAzureFirewall(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.azureFirewallName
          );
          return null;
        }),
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
