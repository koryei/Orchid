import { z } from "zod";
import {
  ApiError,
  ServerSecurityAlertPoliciesClient,
  type LogicalServerSecurityAlertPolicyListResult,
  type SecurityAlertPolicyState,
  type ServerSecurityAlertPolicy,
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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-serversecurityalertpolicies-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/securityAlertPolicies";

const subscriptionIdSchema = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");
const securityAlertPolicyNameSchema = z
  .enum(["Default"])
  .describe("The name of the security alert policy.");

const policyStateSchema = z
  .enum(["New", "Enabled", "Disabled"])
  .describe("The state of the policy: enabled, disabled, or not yet applied.");

const securityAlertPolicyPropertiesSchema: z.ZodType<ServerSecurityAlertPolicy["properties"]> = z
  .object({
    creationTime: z.string().optional().describe("The UTC creation time of the policy."),
    disabledAlerts: z
      .array(z.string())
      .optional()
      .describe(
        "Alerts that are disabled. Allowed values: Sql_Injection, Sql_Injection_Vulnerability, Access_Anomaly, Data_Exfiltration, Unsafe_Action."
      ),
    emailAccountAdmins: z.boolean().optional().describe("Whether the alert is sent to account administrators."),
    emailAddresses: z.array(z.string()).optional().describe("E-mail addresses the alert is sent to."),
    retentionDays: z
      .number()
      .int()
      .optional()
      .describe("Number of days to keep the Threat Detection audit logs."),
    state: policyStateSchema,
    storageAccountAccessKey: z
      .string()
      .optional()
      .describe("Identifier key of the Threat Detection audit storage account."),
    storageEndpoint: z
      .string()
      .optional()
      .describe("Blob storage endpoint holding the Threat Detection audit logs."),
  })
  .strict();

const serverSecurityAlertPolicySchema: z.ZodType<ServerSecurityAlertPolicy> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: securityAlertPolicyPropertiesSchema.optional().describe("The policy properties."),
  })
  .strict();

const listByServerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    securityAlertPolicyName: securityAlertPolicyNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    securityAlertPolicyName: securityAlertPolicyNameSchema,
    body: serverSecurityAlertPolicySchema.describe("The server security alert policy."),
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
export function createMcpTools(client: ServerSecurityAlertPoliciesClient): readonly McpTool[] {
  return [
    {
      name: "server_security_alert_policies_list_by_server",
      description: "Get the server's threat detection policies.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "ServerSecurityAlertPolicies_ListByServer",
      inputSchema: listByServerSchema,
      handler: (input) =>
        run(
          listByServerSchema,
          input,
          async (parsed): Promise<LogicalServerSecurityAlertPolicyListResult> =>
            client.listByServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "server_security_alert_policies_get",
      description: "Get a server's security alert policy.",
      method: "GET",
      path: `${POLICY_PATH}/{securityAlertPolicyName}`,
      operationId: "ServerSecurityAlertPolicies_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<ServerSecurityAlertPolicy> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.securityAlertPolicyName
            )
        ),
    },
    {
      name: "server_security_alert_policies_create_or_update",
      description: "Creates or updates a threat detection policy.",
      method: "PUT",
      path: `${POLICY_PATH}/{securityAlertPolicyName}`,
      operationId: "ServerSecurityAlertPolicies_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ServerSecurityAlertPolicy> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.securityAlertPolicyName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServerSecurityAlertPoliciesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ServerSecurityAlertPoliciesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServerSecurityAlertPoliciesClient());

export type { SecurityAlertPolicyState };
