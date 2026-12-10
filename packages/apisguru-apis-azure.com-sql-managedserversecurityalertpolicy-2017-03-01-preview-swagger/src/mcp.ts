import { z } from "zod";
import {
  ApiError,
  SqlManagedServerSecurityAlertPolicyClient,
  type ManagedServerSecurityAlertPolicy,
  type ManagedServerSecurityAlertPolicyListResult,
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

/** Semantic MCP server exposing every operation of the managed server policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-sql-managedserversecurityalertpolicy-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/securityAlertPolicies";
const POLICY_PATH = `${POLICIES_PATH}/{securityAlertPolicyName}`;

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The resource group name containing the managed instance.");
const managedInstanceNameSchema = z.string().min(1).describe("The name of the managed instance.");
const securityAlertPolicyNameSchema = z
  .enum(["Default"])
  .describe("The name of the security alert policy.");

const instanceRefShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  managedInstanceName: managedInstanceNameSchema,
} as const;

const policyPropertiesSchema = z
  .object({
    creationTime: z.string().optional().describe("UTC creation time of the policy."),
    disabledAlerts: z.array(z.string()).optional().describe("Array of disabled alerts."),
    emailAccountAdmins: z
      .boolean()
      .optional()
      .describe("Whether the alert is sent to account administrators."),
    emailAddresses: z.array(z.string()).optional().describe("E-mail addresses receiving alerts."),
    retentionDays: z
      .number()
      .int()
      .optional()
      .describe("Number of days to keep in the Threat Detection audit logs."),
    state: z
      .enum(["New", "Enabled", "Disabled"])
      .describe("State of the policy, enabled, disabled or not applied yet."),
    storageAccountAccessKey: z
      .string()
      .optional()
      .describe("Identifier key of the Threat Detection audit storage account."),
    storageEndpoint: z
      .string()
      .optional()
      .describe("Blob storage endpoint holding Threat Detection audit logs."),
  })
  .strict();

const policySchema: z.ZodType<ManagedServerSecurityAlertPolicy> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: policyPropertiesSchema.optional().describe("Properties of the policy."),
  })
  .strict();

const listByInstanceSchema = z.object({ ...instanceRefShape }).strict();

const getSchema = z
  .object({
    ...instanceRefShape,
    securityAlertPolicyName: securityAlertPolicyNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...instanceRefShape,
    securityAlertPolicyName: securityAlertPolicyNameSchema,
    body: policySchema.describe("The managed server security alert policy."),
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
export function createMcpTools(
  client: SqlManagedServerSecurityAlertPolicyClient
): readonly McpTool[] {
  return [
    {
      name: "managed_server_security_alert_policies_list_by_instance",
      description: "Get the managed server's threat detection policies.",
      method: "GET",
      path: POLICIES_PATH,
      operationId: "ManagedServerSecurityAlertPolicies_ListByInstance",
      inputSchema: listByInstanceSchema,
      handler: (input) =>
        run(
          listByInstanceSchema,
          input,
          async (parsed): Promise<ManagedServerSecurityAlertPolicyListResult> =>
            client.listByInstance(parsed)
        ),
    },
    {
      name: "managed_server_security_alert_policies_get",
      description: "Get a managed server's threat detection policy.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "ManagedServerSecurityAlertPolicies_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<ManagedServerSecurityAlertPolicy> =>
            client.get(parsed, parsed.securityAlertPolicyName)
        ),
    },
    {
      name: "managed_server_security_alert_policies_create_or_update",
      description: "Creates or updates a threat detection policy.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "ManagedServerSecurityAlertPolicies_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ManagedServerSecurityAlertPolicy> =>
            client.createOrUpdate(parsed, parsed.securityAlertPolicyName, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(
  client: SqlManagedServerSecurityAlertPolicyClient
): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(
  new SqlManagedServerSecurityAlertPolicyClient()
);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(
  new SqlManagedServerSecurityAlertPolicyClient()
);
