import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NetworkSecurityGroup,
  type NetworkSecurityGroupListResult,
  type SecurityRule,
  type SecurityRuleListResult,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the Network Security Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_PATH = `${GROUP_PATH}/{networkSecurityGroupName}`;
const DEFAULT_RULES_PATH = `${NSG_PATH}/defaultSecurityRules`;
const DEFAULT_RULE_PATH = `${DEFAULT_RULES_PATH}/{defaultSecurityRuleName}`;
const RULES_PATH = `${NSG_PATH}/securityRules`;
const RULE_PATH = `${RULES_PATH}/{securityRuleName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const networkSecurityGroupNameSchema = z.string().min(1).describe("The name of the network security group");

const expandSchema = z.string().min(1).optional().describe("Expands referenced resources");

const subscriptionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nsgSchema = resourceGroupSchema
  .extend({
    networkSecurityGroupName: networkSecurityGroupNameSchema,
  })
  .strict();

const nsgGetSchema = nsgSchema
  .extend({
    expand: expandSchema,
  })
  .strict();

const defaultRuleSchema = nsgSchema
  .extend({
    defaultSecurityRuleName: z.string().min(1).describe("The name of the default security rule"),
  })
  .strict();

const ruleSchema = nsgSchema
  .extend({
    securityRuleName: z.string().min(1).describe("The name of the security rule"),
  })
  .strict();

const tagsSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const resourceIdentitySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const securityRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]),
    description: z.string().optional(),
    destinationAddressPrefix: z.string().optional(),
    destinationAddressPrefixes: z.array(z.string()).optional(),
    destinationPortRange: z.string().optional(),
    destinationPortRanges: z.array(z.string()).optional(),
    direction: z.enum(["Inbound", "Outbound"]),
    priority: z.number().int().optional(),
    protocol: z.enum(["Tcp", "Udp", "Icmp", "Esp", "*"]),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
    sourceAddressPrefix: z.string().optional(),
    sourceAddressPrefixes: z.array(z.string()).optional(),
    sourcePortRange: z.string().optional(),
    sourcePortRanges: z.array(z.string()).optional(),
  })
  .strict();

const securityRuleBodySchema = resourceIdentitySchema
  .extend({
    etag: z.string().optional(),
    properties: securityRulePropertiesSchema.optional(),
  })
  .strict();

const nsgBodySchema = resourceIdentitySchema
  .extend({
    etag: z.string().optional(),
    properties: z
      .object({
        defaultSecurityRules: z.array(securityRuleBodySchema).optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
        resourceGuid: z.string().optional(),
        securityRules: z.array(securityRuleBodySchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const nsgCreateSchema = nsgSchema
  .extend({
    body: nsgBodySchema.describe("Parameters supplied to the create or update network security group operation"),
  })
  .strict();

const nsgUpdateTagsSchema = nsgSchema
  .extend({
    body: tagsSchema.describe("Parameters supplied to update network security group tags"),
  })
  .strict();

const ruleCreateSchema = ruleSchema
  .extend({
    body: securityRuleBodySchema.describe("Parameters supplied to the create or update network security rule operation"),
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
      description: `Gets all network security groups in a subscription from GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.networkSecurityGroupsListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_security_groups_list",
      description: `Gets all network security groups in a resource group from GET ${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "NetworkSecurityGroups_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.networkSecurityGroupsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_security_groups_get",
      description: `Gets the specified network security group from GET ${NSG_PATH}.`,
      method: "GET",
      path: NSG_PATH,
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
      name: "network_security_groups_create_or_update",
      description: `Creates or updates a network security group in the specified resource group from PUT ${NSG_PATH}.`,
      method: "PUT",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: nsgCreateSchema,
      handler: (input) =>
        run(nsgCreateSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as NetworkSecurityGroup
          )
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description: `Updates a network security group tags from PATCH ${NSG_PATH}.`,
      method: "PATCH",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: nsgUpdateTagsSchema,
      handler: (input) =>
        run(nsgUpdateTagsSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "network_security_groups_delete",
      description: `Deletes the specified network security group from DELETE ${NSG_PATH}.`,
      method: "DELETE",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed): Promise<undefined> =>
          client.networkSecurityGroupsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "default_security_rules_list",
      description: `Gets all default security rules in a network security group from GET ${DEFAULT_RULES_PATH}.`,
      method: "GET",
      path: DEFAULT_RULES_PATH,
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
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
      description: `Gets the specified default network security rule from GET ${DEFAULT_RULE_PATH}.`,
      method: "GET",
      path: DEFAULT_RULE_PATH,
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
      description: `Gets all security rules in a network security group from GET ${RULES_PATH}.`,
      method: "GET",
      path: RULES_PATH,
      operationId: "SecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
          client.securityRulesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "security_rules_get",
      description: `Gets the specified network security rule from GET ${RULE_PATH}.`,
      method: "GET",
      path: RULE_PATH,
      operationId: "SecurityRules_Get",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed): Promise<SecurityRule> =>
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
      description: `Creates or updates a security rule in the specified network security group from PUT ${RULE_PATH}.`,
      method: "PUT",
      path: RULE_PATH,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: ruleCreateSchema,
      handler: (input) =>
        run(ruleCreateSchema, input, async (parsed): Promise<SecurityRule> =>
          client.securityRulesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              securityRuleName: parsed.securityRuleName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as SecurityRule
          )
        ),
    },
    {
      name: "security_rules_delete",
      description: `Deletes the specified network security rule from DELETE ${RULE_PATH}.`,
      method: "DELETE",
      path: RULE_PATH,
      operationId: "SecurityRules_Delete",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed): Promise<undefined> =>
          client.securityRulesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            securityRuleName: parsed.securityRuleName,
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
