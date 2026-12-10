import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure NSG API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION = "subscriptionId";
const RESOURCE_GROUP = "resourceGroupName";
const NSG = "networkSecurityGroupName";
const RULE = "securityRuleName";
const DEFAULT_RULE = "defaultSecurityRuleName";

const NSG_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";

const subscriptionSchema = z.object({
  subscriptionId: z.string().min(1).describe("The Azure subscription ID that forms part of the URI"),
});

const resourceGroupSchema = z.object({
  subscriptionId: z.string().min(1).describe("The Azure subscription ID that forms part of the URI"),
  resourceGroupName: z.string().min(1).describe("The name of the resource group"),
});

const nsgSchema = z.object({
  subscriptionId: z.string().min(1).describe("The Azure subscription ID that forms part of the URI"),
  resourceGroupName: z.string().min(1).describe("The name of the resource group"),
  networkSecurityGroupName: z.string().min(1).describe("The name of the network security group"),
});

const nsgGetSchema = nsgSchema.extend({
  expand: z.string().min(1).optional().describe("Expands referenced resources"),
});

const tagsBody = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags") })
  .describe("Tags object for patch operations");

const nsgTagsSchema = nsgSchema.extend({ body: tagsBody });

const azureResourceBody = z
  .record(z.unknown())
  .describe("Azure resource payload (location, tags and properties)");

const nsgBodySchema = nsgSchema.extend({ body: azureResourceBody });

const ruleSchema = nsgSchema.extend({
  securityRuleName: z.string().min(1).describe("The name of the security rule"),
});

const ruleBodySchema = ruleSchema.extend({ body: azureResourceBody });

const defaultRuleSchema = nsgSchema.extend({
  defaultSecurityRuleName: z.string().min(1).describe("The name of the default security rule"),
});

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "network_security_groups_list_all",
      description: "Gets all network security groups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed) => client.listAllNetworkSecurityGroups(parsed.subscriptionId)),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: NSG_ROOT,
      operationId: "NetworkSecurityGroups_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed) =>
          client.listNetworkSecurityGroups(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group.",
      method: "DELETE",
      path: `${NSG_ROOT}/{${NSG}}`,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, (parsed) =>
          client.deleteNetworkSecurityGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName
          )
        ),
    },
    {
      name: "network_security_groups_get",
      description: "Gets the specified network security group.",
      method: "GET",
      path: `${NSG_ROOT}/{${NSG}}`,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: nsgGetSchema,
      handler: (input) =>
        run(nsgGetSchema, input, (parsed) =>
          client.getNetworkSecurityGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            { expand: parsed.expand }
          )
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description: "Updates a network security group tags.",
      method: "PATCH",
      path: `${NSG_ROOT}/{${NSG}}`,
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: nsgTagsSchema,
      handler: (input) =>
        run(nsgTagsSchema, input, (parsed) =>
          client.updateNetworkSecurityGroupTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.body
          )
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description: "Creates or updates a network security group in the specified resource group.",
      method: "PUT",
      path: `${NSG_ROOT}/{${NSG}}`,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: nsgBodySchema,
      handler: (input) =>
        run(nsgBodySchema, input, (parsed) =>
          client.createOrUpdateNetworkSecurityGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.body as JsonObject
          )
        ),
    },
    {
      name: "default_security_rules_list",
      description: "Gets all default security rules in a network security group.",
      method: "GET",
      path: `${NSG_ROOT}/{${NSG}}/defaultSecurityRules`,
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, (parsed) =>
          client.listDefaultSecurityRules(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName
          )
        ),
    },
    {
      name: "default_security_rules_get",
      description: "Get the specified default network security rule.",
      method: "GET",
      path: `${NSG_ROOT}/{${NSG}}/defaultSecurityRules/{${DEFAULT_RULE}}`,
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleSchema,
      handler: (input) =>
        run(defaultRuleSchema, input, (parsed) =>
          client.getDefaultSecurityRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.defaultSecurityRuleName
          )
        ),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: `${NSG_ROOT}/{${NSG}}/securityRules`,
      operationId: "SecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, (parsed) =>
          client.listSecurityRules(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkSecurityGroupName)
        ),
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule.",
      method: "DELETE",
      path: `${NSG_ROOT}/{${NSG}}/securityRules/{${RULE}}`,
      operationId: "SecurityRules_Delete",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, (parsed) =>
          client.deleteSecurityRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName
          )
        ),
    },
    {
      name: "security_rules_get",
      description: "Get the specified network security rule.",
      method: "GET",
      path: `${NSG_ROOT}/{${NSG}}/securityRules/{${RULE}}`,
      operationId: "SecurityRules_Get",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, (parsed) =>
          client.getSecurityRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName
          )
        ),
    },
    {
      name: "security_rules_create_or_update",
      description: "Creates or updates a security rule in the specified network security group.",
      method: "PUT",
      path: `${NSG_ROOT}/{${NSG}}/securityRules/{${RULE}}`,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: ruleBodySchema,
      handler: (input) =>
        run(ruleBodySchema, input, (parsed) =>
          client.createOrUpdateSecurityRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName,
            parsed.body as JsonObject
          )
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

export type { ClientOptions, JsonObject };
