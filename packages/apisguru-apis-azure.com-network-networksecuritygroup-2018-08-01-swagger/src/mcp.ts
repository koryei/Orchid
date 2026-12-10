import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2018-08-01-swagger";
const SERVER_VERSION = "2018-08-01";

const subscriptionFields = {
  subscriptionId: z
    .string()
    .min(1)
    .optional()
    .describe("Azure subscription id; falls back to the client default"),
  apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2018-08-01"),
};

const resourceGroupFields = {
  ...subscriptionFields,
  resourceGroupName: z.string().min(1).describe("The name of the resource group"),
};

const nsgFields = {
  ...resourceGroupFields,
  networkSecurityGroupName: z.string().min(1).describe("The name of the network security group"),
};

const tagsShape = z.record(z.string()).describe("Resource tags to apply");

const subscriptionSchema = z.object(subscriptionFields).strict();
const resourceGroupSchema = z.object(resourceGroupFields).strict();
const nsgSchema = z.object(nsgFields).strict();
const nsgGetSchema = z
  .object({ ...nsgFields, expand: z.string().min(1).optional().describe("Expands referenced resources") })
  .strict();
const nsgUpsertSchema = z
  .object({ ...nsgFields, body: z.record(z.unknown()).describe("NetworkSecurityGroup resource payload") })
  .strict();
const nsgTagsSchema = z.object({ ...nsgFields, tags: tagsShape }).strict();
const defaultRuleSchema = z
  .object({ ...nsgFields, defaultSecurityRuleName: z.string().min(1).describe("The name of the default security rule") })
  .strict();
const ruleSchema = z
  .object({ ...nsgFields, securityRuleName: z.string().min(1).describe("The name of the security rule") })
  .strict();
const ruleUpsertSchema = z
  .object({
    ...nsgFields,
    securityRuleName: z.string().min(1).describe("The name of the security rule"),
    body: z.record(z.unknown()).describe("SecurityRule resource payload"),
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

const NSG_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_PATH = `${NSG_RG_PATH}/{networkSecurityGroupName}`;

function emptyResult(): JsonObject {
  return { status: "ok" };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "network_security_groups_list_all",
      description: "Gets all network security groups in a subscription.",
      method: "GET",
      path: NSG_ALL_PATH,
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed) => client.networkSecurityGroupsListAll(parsed)),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: NSG_RG_PATH,
      operationId: "NetworkSecurityGroups_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed) => client.networkSecurityGroupsList(parsed)),
    },
    {
      name: "network_security_groups_get",
      description: "Gets the specified network security group.",
      method: "GET",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: nsgGetSchema,
      handler: (input) =>
        run(nsgGetSchema, input, (parsed) => client.networkSecurityGroupsGet(parsed)),
    },
    {
      name: "network_security_groups_create_or_update",
      description: "Creates or updates a network security group in the specified resource group.",
      method: "PUT",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: nsgUpsertSchema,
      handler: (input) =>
        run(nsgUpsertSchema, input, (parsed) => client.networkSecurityGroupsCreateOrUpdate(parsed)),
    },
    {
      name: "network_security_groups_update_tags",
      description: "Updates a network security group tags.",
      method: "PATCH",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: nsgTagsSchema,
      handler: (input) =>
        run(nsgTagsSchema, input, (parsed) => client.networkSecurityGroupsUpdateTags(parsed)),
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group.",
      method: "DELETE",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed) => {
          await client.networkSecurityGroupsDelete(parsed);
          return emptyResult();
        }),
    },
    {
      name: "default_security_rules_list",
      description: "Gets all default security rules in a network security group.",
      method: "GET",
      path: `${NSG_PATH}/defaultSecurityRules`,
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, (parsed) => client.defaultSecurityRulesList(parsed)),
    },
    {
      name: "default_security_rules_get",
      description: "Get the specified default network security rule.",
      method: "GET",
      path: `${NSG_PATH}/defaultSecurityRules/{defaultSecurityRuleName}`,
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleSchema,
      handler: (input) =>
        run(defaultRuleSchema, input, (parsed) => client.defaultSecurityRulesGet(parsed)),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: `${NSG_PATH}/securityRules`,
      operationId: "SecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, (parsed) => client.securityRulesList(parsed)),
    },
    {
      name: "security_rules_get",
      description: "Get the specified network security rule.",
      method: "GET",
      path: `${NSG_PATH}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Get",
      inputSchema: ruleSchema,
      handler: (input) => run(ruleSchema, input, (parsed) => client.securityRulesGet(parsed)),
    },
    {
      name: "security_rules_create_or_update",
      description: "Creates or updates a security rule in the specified network security group.",
      method: "PUT",
      path: `${NSG_PATH}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: ruleUpsertSchema,
      handler: (input) =>
        run(ruleUpsertSchema, input, (parsed) => client.securityRulesCreateOrUpdate(parsed)),
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule.",
      method: "DELETE",
      path: `${NSG_PATH}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Delete",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed) => {
          await client.securityRulesDelete(parsed);
          return emptyResult();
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
