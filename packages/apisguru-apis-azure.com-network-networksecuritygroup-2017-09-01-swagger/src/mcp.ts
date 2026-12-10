import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NetworkSecurityGroup,
  type NetworkSecurityGroupListResult,
  type SecurityRule,
  type SecurityRuleListResult,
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

/** Semantic MCP server exposing every operation of the Azure Network Security Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const NSG_COLLECTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_IN_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_RESOURCE = `${NSG_IN_GROUP}/{networkSecurityGroupName}`;
const DEFAULT_RULES = `${NSG_RESOURCE}/defaultSecurityRules`;
const DEFAULT_RULE = `${DEFAULT_RULES}/{defaultSecurityRuleName}`;
const SECURITY_RULES = `${NSG_RESOURCE}/securityRules`;
const SECURITY_RULE = `${SECURITY_RULES}/{securityRuleName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-09-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const networkSecurityGroupNameSchema = z.string().min(1).describe("The name of the network security group");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags as a map of tag name to tag value");

const securityRuleAccessSchema = z.enum(["Allow", "Deny"]).describe("Whether traffic is allowed or denied");

const securityRuleDirectionSchema = z.enum(["Inbound", "Outbound"]).describe("Direction the rule is evaluated for");

const securityRuleProtocolSchema = z.enum(["Tcp", "Udp", "*"]).describe("Network protocol this rule applies to");

const securityRulePropertiesSchema = z
  .object({
    access: securityRuleAccessSchema,
    description: z.string().optional().describe("A description for this rule"),
    destinationAddressPrefix: z.string().optional().describe("CIDR or destination IP range"),
    destinationAddressPrefixes: z.array(z.string()).optional().describe("Destination address prefixes"),
    destinationPortRange: z.string().optional().describe("Destination port or range"),
    destinationPortRanges: z.array(z.string()).optional().describe("Destination port ranges"),
    direction: securityRuleDirectionSchema,
    priority: z.number().int().optional().describe("Rule priority between 100 and 4096"),
    protocol: securityRuleProtocolSchema,
    provisioningState: z.string().optional().describe("Provisioning state of the rule"),
    sourceAddressPrefix: z.string().optional().describe("CIDR or source IP range"),
    sourceAddressPrefixes: z.array(z.string()).optional().describe("Source address prefixes"),
    sourcePortRange: z.string().optional().describe("Source port or range"),
    sourcePortRanges: z.array(z.string()).optional().describe("Source port ranges"),
  })
  .strict()
  .describe("Security rule resource properties");

const securityRuleSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    type: z.string().optional().describe("Resource type"),
    properties: securityRulePropertiesSchema.optional(),
  })
  .strict()
  .describe("Network security rule resource");

const networkSecurityGroupSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: tagsSchema,
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: z
      .object({
        provisioningState: z.string().optional().describe("Provisioning state of the resource"),
        resourceGuid: z.string().optional().describe("The resource GUID property of the resource"),
        securityRules: z.array(securityRuleSchema).optional().describe("Security rules of the group"),
        defaultSecurityRules: z.array(securityRuleSchema).optional().describe("Default security rules"),
      })
      .strict()
      .optional()
      .describe("Network security group properties"),
  })
  .strict()
  .describe("Network security group resource");

const tagsBodySchema = z
  .object({ tags: tagsSchema })
  .strict()
  .describe("Tags object for patch operations");

const subscriptionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nsgScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nsgGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    expand: z.string().optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const nsgBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    apiVersion: apiVersionSchema,
    body: networkSecurityGroupSchema,
  })
  .strict();

const nsgTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    apiVersion: apiVersionSchema,
    body: tagsBodySchema,
  })
  .strict();

const defaultRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    defaultSecurityRuleName: z.string().min(1).describe("The name of the default security rule"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const securityRuleSchemaScope = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: z.string().min(1).describe("The name of the security rule"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const securityRuleBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: z.string().min(1).describe("The name of the security rule"),
    apiVersion: apiVersionSchema,
    body: securityRuleSchema,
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
      name: "network_security_groups_list_all",
      description: "Gets all network security groups in a subscription.",
      method: "GET",
      path: NSG_COLLECTION,
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.networkSecurityGroupsListAll({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: NSG_IN_GROUP,
      operationId: "NetworkSecurityGroups_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.networkSecurityGroupsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group.",
      method: "DELETE",
      path: NSG_RESOURCE,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgScopeSchema,
      handler: (input) =>
        run(nsgScopeSchema, input, async (parsed): Promise<void> =>
          client.networkSecurityGroupsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_security_groups_get",
      description: "Gets the specified network security group.",
      method: "GET",
      path: NSG_RESOURCE,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: nsgGetSchema,
      handler: (input) =>
        run(nsgGetSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description: "Updates a network security group tags.",
      method: "PATCH",
      path: NSG_RESOURCE,
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: nsgTagsSchema,
      handler: (input) =>
        run(nsgTagsSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              apiVersion: parsed.apiVersion,
            },
            { tags: parsed.body.tags }
          )
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description: "Creates or updates a network security group in the specified resource group.",
      method: "PUT",
      path: NSG_RESOURCE,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: nsgBodySchema,
      handler: (input) =>
        run(nsgBodySchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "default_security_rules_list",
      description: "Gets all default security rules in a network security group.",
      method: "GET",
      path: DEFAULT_RULES,
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgScopeSchema,
      handler: (input) =>
        run(nsgScopeSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
          client.defaultSecurityRulesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "default_security_rules_get",
      description: "Get the specified default network security rule.",
      method: "GET",
      path: DEFAULT_RULE,
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleSchema,
      handler: (input) =>
        run(defaultRuleSchema, input, async (parsed): Promise<SecurityRule> =>
          client.defaultSecurityRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            defaultSecurityRuleName: parsed.defaultSecurityRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: SECURITY_RULES,
      operationId: "SecurityRules_List",
      inputSchema: nsgScopeSchema,
      handler: (input) =>
        run(nsgScopeSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
          client.securityRulesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule.",
      method: "DELETE",
      path: SECURITY_RULE,
      operationId: "SecurityRules_Delete",
      inputSchema: securityRuleSchemaScope,
      handler: (input) =>
        run(securityRuleSchemaScope, input, async (parsed): Promise<void> =>
          client.securityRulesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            securityRuleName: parsed.securityRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "security_rules_get",
      description: "Get the specified network security rule.",
      method: "GET",
      path: SECURITY_RULE,
      operationId: "SecurityRules_Get",
      inputSchema: securityRuleSchemaScope,
      handler: (input) =>
        run(securityRuleSchemaScope, input, async (parsed): Promise<SecurityRule> =>
          client.securityRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            securityRuleName: parsed.securityRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "security_rules_create_or_update",
      description: "Creates or updates a security rule in the specified network security group.",
      method: "PUT",
      path: SECURITY_RULE,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: securityRuleBodySchema,
      handler: (input) =>
        run(securityRuleBodySchema, input, async (parsed): Promise<SecurityRule> =>
          client.securityRulesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              securityRuleName: parsed.securityRuleName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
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

export type { ClientOptions };
