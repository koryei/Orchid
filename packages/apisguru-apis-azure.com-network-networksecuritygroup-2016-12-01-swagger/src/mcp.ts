import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the Azure NSG API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2016-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PREFIX = "/subscriptions/{subscriptionId}";
const GROUP_COLLECTION =
  `${SUBSCRIPTION_PREFIX}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups`;
const GROUP_ITEM = `${GROUP_COLLECTION}/{networkSecurityGroupName}`;
const RULE_COLLECTION = `${GROUP_ITEM}/securityRules`;
const RULE_ITEM = `${RULE_COLLECTION}/{securityRuleName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2016-12-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const networkSecurityGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the network security group");

const securityRuleNameSchema = z.string().min(1).describe("The name of the security rule");

const securityRuleSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        access: z.enum(["Allow", "Deny"]),
        description: z.string().optional(),
        destinationAddressPrefix: z.string(),
        destinationPortRange: z.string().optional(),
        direction: z.enum(["Inbound", "Outbound"]),
        priority: z.number().int().optional(),
        protocol: z.enum(["Tcp", "Udp", "*"]),
        provisioningState: z.string().optional(),
        sourceAddressPrefix: z.string(),
        sourcePortRange: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Network security rule payload");

const networkSecurityGroupSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        securityRules: z.array(securityRuleSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Network security group payload");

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

const groupGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    apiVersion: apiVersionSchema,
    expand: z.string().optional().describe("Expands referenced resources"),
  })
  .strict();

const groupDeleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    apiVersion: apiVersionSchema,
    body: networkSecurityGroupSchema,
  })
  .strict();

const ruleListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ruleGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const rulePutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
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
      description:
        `Gets all network security groups in a subscription from GET ${SUBSCRIPTION_PREFIX}` +
        "/providers/Microsoft.Network/networkSecurityGroups.",
      method: "GET",
      path: `${SUBSCRIPTION_PREFIX}/providers/Microsoft.Network/networkSecurityGroups`,
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.networkSecurityGroupsListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_security_groups_list",
      description: `Gets all network security groups in a resource group from GET ${GROUP_COLLECTION}.`,
      method: "GET",
      path: GROUP_COLLECTION,
      operationId: "NetworkSecurityGroups_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.networkSecurityGroupsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_security_groups_get",
      description: `Gets the specified network security group from GET ${GROUP_ITEM}.`,
      method: "GET",
      path: GROUP_ITEM,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: groupGetSchema,
      handler: (input) =>
        run(groupGetSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description: `Creates or updates a network security group from PUT ${GROUP_ITEM}.`,
      method: "PUT",
      path: GROUP_ITEM,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: groupPutSchema,
      handler: (input) =>
        run(groupPutSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "network_security_groups_delete",
      description: `Deletes the specified network security group from DELETE ${GROUP_ITEM}.`,
      method: "DELETE",
      path: GROUP_ITEM,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: groupDeleteSchema,
      handler: (input) =>
        run(groupDeleteSchema, input, async (parsed): Promise<undefined> =>
          client.networkSecurityGroupsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "security_rules_list",
      description: `Gets all security rules in a network security group from GET ${RULE_COLLECTION}.`,
      method: "GET",
      path: RULE_COLLECTION,
      operationId: "SecurityRules_List",
      inputSchema: ruleListSchema,
      handler: (input) =>
        run(ruleListSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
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
      description: `Gets the specified network security rule from GET ${RULE_ITEM}.`,
      method: "GET",
      path: RULE_ITEM,
      operationId: "SecurityRules_Get",
      inputSchema: ruleGetSchema,
      handler: (input) =>
        run(ruleGetSchema, input, async (parsed): Promise<SecurityRule> =>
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
      description: `Creates or updates a security rule in the specified network security group from PUT ${RULE_ITEM}.`,
      method: "PUT",
      path: RULE_ITEM,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: rulePutSchema,
      handler: (input) =>
        run(rulePutSchema, input, async (parsed): Promise<SecurityRule> =>
          client.securityRulesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            securityRuleName: parsed.securityRuleName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "security_rules_delete",
      description: `Deletes the specified network security rule from DELETE ${RULE_ITEM}.`,
      method: "DELETE",
      path: RULE_ITEM,
      operationId: "SecurityRules_Delete",
      inputSchema: ruleGetSchema,
      handler: (input) =>
        run(ruleGetSchema, input, async (parsed): Promise<undefined> =>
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
