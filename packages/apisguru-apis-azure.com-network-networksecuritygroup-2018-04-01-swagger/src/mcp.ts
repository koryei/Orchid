import { z } from "zod";
import {
  ApiError,
  NetworkSecurityGroupsClient,
  type ApiVersionParams,
  type ClientOptions,
  type DefaultSecurityRuleScope,
  type ListResult,
  type NetworkSecurityGroupResource,
  type NetworkSecurityGroupScope,
  type ResourceGroupScope,
  type SecurityRuleResource,
  type SecurityRuleScope,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2018-04-01-swagger";
const SERVER_VERSION = "2018-04-01";

const NSG_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2018-04-01"),
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Name of the resource group"),
    apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2018-04-01"),
  })
  .strict();

const nsgScopeFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Name of the resource group"),
  networkSecurityGroupName: z.string().min(1).describe("Name of the network security group"),
  apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2018-04-01"),
};

const nsgSchema = z.object(nsgScopeFields).strict();

const nsgGetSchema = z
  .object({
    ...nsgScopeFields,
    expand: z.string().min(1).optional().describe("Expands referenced resources"),
  })
  .strict();

const nsgUpdateTagsSchema = z
  .object({
    ...nsgScopeFields,
    tags: z.record(z.string()).describe("Resource tags to apply"),
  })
  .strict();

const nsgPutSchema = z
  .object({
    ...nsgScopeFields,
    body: z.record(z.unknown()).describe("NetworkSecurityGroup resource payload"),
  })
  .strict();

const defaultRuleSchema = z
  .object({
    ...nsgScopeFields,
    defaultSecurityRuleName: z.string().min(1).describe("Name of the default security rule"),
  })
  .strict();

const securityRuleSchema = z
  .object({
    ...nsgScopeFields,
    securityRuleName: z.string().min(1).describe("Name of the security rule"),
  })
  .strict();

const securityRulePutSchema = z
  .object({
    ...nsgScopeFields,
    securityRuleName: z.string().min(1).describe("Name of the security rule"),
    body: z.record(z.unknown()).describe("SecurityRule resource payload"),
  })
  .strict();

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

function apiParams(parsed: ApiVersionParams): { apiVersion?: string } {
  return parsed.apiVersion === undefined ? {} : { apiVersion: parsed.apiVersion };
}

function scopeParams(parsed: ResourceGroupScope & ApiVersionParams): ResourceGroupScope & ApiVersionParams {
  return { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName, ...apiParams(parsed) };
}

function nsgParams(
  parsed: NetworkSecurityGroupScope & ApiVersionParams
): NetworkSecurityGroupScope & ApiVersionParams {
  return { ...scopeParams(parsed), networkSecurityGroupName: parsed.networkSecurityGroupName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkSecurityGroupsClient): readonly McpTool[] {
  return [
    {
      name: "network_security_groups_list_all",
      description: "Gets all network security groups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ListResult<NetworkSecurityGroupResource>> =>
            client.networkSecurityGroups_listAll({ subscriptionId: parsed.subscriptionId, ...apiParams(parsed) })
        ),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ListResult<NetworkSecurityGroupResource>> =>
            client.networkSecurityGroups_list(scopeParams(parsed))
        ),
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group.",
      method: "DELETE",
      path: `${NSG_PATH}/{networkSecurityGroupName}`,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed): Promise<void> => {
          await client.networkSecurityGroups_delete(nsgParams(parsed));
        }),
    },
    {
      name: "network_security_groups_get",
      description: "Gets the specified network security group.",
      method: "GET",
      path: `${NSG_PATH}/{networkSecurityGroupName}`,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: nsgGetSchema,
      handler: (input) =>
        run(
          nsgGetSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupResource> =>
            client.networkSecurityGroups_get({
              ...nsgParams(parsed),
              ...(parsed.expand === undefined ? {} : { expand: parsed.expand }),
            })
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description: "Updates a network security group tags.",
      method: "PATCH",
      path: `${NSG_PATH}/{networkSecurityGroupName}`,
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: nsgUpdateTagsSchema,
      handler: (input) =>
        run(
          nsgUpdateTagsSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupResource> =>
            client.networkSecurityGroups_updateTags({ ...nsgParams(parsed), body: { tags: parsed.tags } })
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description: "Creates or updates a network security group in the specified resource group.",
      method: "PUT",
      path: `${NSG_PATH}/{networkSecurityGroupName}`,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: nsgPutSchema,
      handler: (input) =>
        run(
          nsgPutSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupResource> =>
            client.networkSecurityGroups_createOrUpdate({
              ...nsgParams(parsed),
              body: parsed.body as NetworkSecurityGroupResource,
            })
        ),
    },
    {
      name: "default_security_rules_list",
      description: "Gets all default security rules in a network security group.",
      method: "GET",
      path: `${NSG_PATH}/{networkSecurityGroupName}/defaultSecurityRules`,
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(
          nsgSchema,
          input,
          async (parsed): Promise<ListResult<SecurityRuleResource>> =>
            client.defaultSecurityRules_list(nsgParams(parsed))
        ),
    },
    {
      name: "default_security_rules_get",
      description: "Get the specified default network security rule.",
      method: "GET",
      path: `${NSG_PATH}/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}`,
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleSchema,
      handler: (input) =>
        run(
          defaultRuleSchema,
          input,
          async (parsed): Promise<SecurityRuleResource> => {
            const scope: DefaultSecurityRuleScope & ApiVersionParams = {
              ...nsgParams(parsed),
              defaultSecurityRuleName: parsed.defaultSecurityRuleName,
            };
            return client.defaultSecurityRules_get(scope);
          }
        ),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: `${NSG_PATH}/{networkSecurityGroupName}/securityRules`,
      operationId: "SecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(
          nsgSchema,
          input,
          async (parsed): Promise<ListResult<SecurityRuleResource>> => client.securityRules_list(nsgParams(parsed))
        ),
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule.",
      method: "DELETE",
      path: `${NSG_PATH}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Delete",
      inputSchema: securityRuleSchema,
      handler: (input) =>
        run(securityRuleSchema, input, async (parsed): Promise<void> => {
          const scope: SecurityRuleScope & ApiVersionParams = {
            ...nsgParams(parsed),
            securityRuleName: parsed.securityRuleName,
          };
          await client.securityRules_delete(scope);
        }),
    },
    {
      name: "security_rules_get",
      description: "Get the specified network security rule.",
      method: "GET",
      path: `${NSG_PATH}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Get",
      inputSchema: securityRuleSchema,
      handler: (input) =>
        run(
          securityRuleSchema,
          input,
          async (parsed): Promise<SecurityRuleResource> => {
            const scope: SecurityRuleScope & ApiVersionParams = {
              ...nsgParams(parsed),
              securityRuleName: parsed.securityRuleName,
            };
            return client.securityRules_get(scope);
          }
        ),
    },
    {
      name: "security_rules_create_or_update",
      description: "Creates or updates a security rule in the specified network security group.",
      method: "PUT",
      path: `${NSG_PATH}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: securityRulePutSchema,
      handler: (input) =>
        run(
          securityRulePutSchema,
          input,
          async (parsed): Promise<SecurityRuleResource> => {
            const scope: SecurityRuleScope & ApiVersionParams & { body: SecurityRuleResource } = {
              ...nsgParams(parsed),
              securityRuleName: parsed.securityRuleName,
              body: parsed.body as SecurityRuleResource,
            };
            return client.securityRules_createOrUpdate(scope);
          }
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkSecurityGroupsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkSecurityGroupsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkSecurityGroupsClient());

export type { ClientOptions };
