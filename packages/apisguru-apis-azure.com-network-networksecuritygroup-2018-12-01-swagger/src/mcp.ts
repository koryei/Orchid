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

/** Semantic MCP server exposing every operation of the Azure Network Security Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_NSG = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const networkSecurityGroupNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The name of the network security group");

const securityRuleNameSchema = z.string().min(1).max(80).describe("The name of the security rule");

const defaultSecurityRuleNameSchema = z.string().min(1).max(80).describe("The name of the default security rule");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-12-01)");

const tagsSchema = z.record(z.string()).describe("Resource tags as string key/value pairs");

const applicationSecurityGroupSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const securityRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).optional().describe("The network traffic is allowed or denied"),
    description: z.string().max(140).optional().describe("A description for this rule"),
    destinationAddressPrefix: z.string().optional(),
    destinationAddressPrefixes: z.array(z.string()).optional(),
    destinationApplicationSecurityGroups: z.array(applicationSecurityGroupSchema).optional(),
    destinationPortRange: z.string().optional(),
    destinationPortRanges: z.array(z.string()).optional(),
    direction: z.enum(["Inbound", "Outbound"]).optional(),
    priority: z.number().int().min(100).max(4096).optional(),
    protocol: z.enum(["Tcp", "Udp", "*"]).optional(),
    provisioningState: z.string().optional(),
    sourceAddressPrefix: z.string().optional(),
    sourceAddressPrefixes: z.array(z.string()).optional(),
    sourceApplicationSecurityGroups: z.array(applicationSecurityGroupSchema).optional(),
    sourcePortRange: z.string().optional(),
    sourcePortRanges: z.array(z.string()).optional(),
  })
  .strict();

const securityRuleSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: securityRulePropertiesSchema.optional(),
  })
  .strict();

const networkSecurityGroupPropertiesSchema = z
  .object({
    defaultSecurityRules: z.array(securityRuleSchema).optional(),
    securityRules: z.array(securityRuleSchema).optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
  })
  .strict();

const networkSecurityGroupSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    etag: z.string().optional(),
    properties: networkSecurityGroupPropertiesSchema.optional(),
  })
  .strict();

const tagsObjectSchema = z.object({ tags: tagsSchema.optional() }).strict();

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

const nsgSchemaInput = z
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
    networkSecurityGroup: networkSecurityGroupSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nsgTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    parameters: tagsObjectSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const defaultRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    defaultSecurityRuleName: defaultSecurityRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const securityRuleSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const securityRuleBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
    securityRule: securityRuleSchema,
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
      name: "network_security_groups_list_all",
      description: "Gets all network security groups in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_NSG,
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.networkSecurityGroupsListAll({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.networkSecurityGroupsList(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group (long running operation).",
      method: "DELETE",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgSchemaInput,
      handler: (input) =>
        run(nsgSchemaInput, input, async (parsed): Promise<null> => {
          await client.networkSecurityGroupsDelete(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "network_security_groups_get",
      description: "Gets the specified network security group.",
      method: "GET",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: nsgGetSchema,
      handler: (input) =>
        run(nsgGetSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsGet(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            },
            parsed.expand,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description: "Updates a network security group tags (long running operation).",
      method: "PATCH",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: nsgTagsSchema,
      handler: (input) =>
        run(nsgTagsSchema, input, async (parsed): Promise<NetworkSecurityGroup> => {
          const body: TagsObject = parsed.parameters;
          return client.networkSecurityGroupsUpdateTags(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "network_security_groups_create_or_update",
      description: "Creates or updates a network security group in the specified resource group (long running operation).",
      method: "PUT",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: nsgBodySchema,
      handler: (input) =>
        run(nsgBodySchema, input, async (parsed): Promise<NetworkSecurityGroup> => {
          const body: NetworkSecurityGroup = parsed.networkSecurityGroup;
          return client.networkSecurityGroupsCreateOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "default_security_rules_list",
      description: "Gets all default security rules in a network security group.",
      method: "GET",
      path: `${NSG_PATH}/defaultSecurityRules`,
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgSchemaInput,
      handler: (input) =>
        run(nsgSchemaInput, input, async (parsed): Promise<SecurityRuleListResult> =>
          client.defaultSecurityRulesList(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "default_security_rules_get",
      description: "Get the specified default network security rule.",
      method: "GET",
      path: `${NSG_PATH}/defaultSecurityRules/{defaultSecurityRuleName}`,
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleSchema,
      handler: (input) =>
        run(defaultRuleSchema, input, async (parsed): Promise<SecurityRule> =>
          client.defaultSecurityRulesGet(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              defaultSecurityRuleName: parsed.defaultSecurityRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: `${NSG_PATH}/securityRules`,
      operationId: "SecurityRules_List",
      inputSchema: nsgSchemaInput,
      handler: (input) =>
        run(nsgSchemaInput, input, async (parsed): Promise<SecurityRuleListResult> =>
          client.securityRulesList(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule (long running operation).",
      method: "DELETE",
      path: `${NSG_PATH}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Delete",
      inputSchema: securityRuleSchemaInput,
      handler: (input) =>
        run(securityRuleSchemaInput, input, async (parsed): Promise<null> => {
          await client.securityRulesDelete(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              securityRuleName: parsed.securityRuleName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "security_rules_get",
      description: "Get the specified network security rule.",
      method: "GET",
      path: `${NSG_PATH}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Get",
      inputSchema: securityRuleSchemaInput,
      handler: (input) =>
        run(securityRuleSchemaInput, input, async (parsed): Promise<SecurityRule> =>
          client.securityRulesGet(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              securityRuleName: parsed.securityRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "security_rules_create_or_update",
      description: "Creates or updates a security rule in the specified network security group (long running operation).",
      method: "PUT",
      path: `${NSG_PATH}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: securityRuleBodySchema,
      handler: (input) =>
        run(securityRuleBodySchema, input, async (parsed): Promise<SecurityRule> => {
          const body: SecurityRule = parsed.securityRule;
          return client.securityRulesCreateOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              securityRuleName: parsed.securityRuleName,
            },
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
