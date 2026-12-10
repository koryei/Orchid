import { z } from "zod";
import {
  ApiError,
  ManagedDatabaseSecurityAlertPoliciesClient,
  type ManagedDatabaseSecurityAlertPolicy,
  type ManagedDatabaseSecurityAlertPolicyListResult,
  type SecurityAlertPolicyState,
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

const SERVER_NAME =
  "apisguru-apis-azure.com-sql-manageddatabasesecurityalertpolicies-2017-03-01-preview-swagge";
const SERVER_VERSION = "0.0.1";

const DATABASE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/securityAlertPolicies";
const POLICY_PATH = `${DATABASE_BASE}/{securityAlertPolicyName}`;

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const managedInstanceNameSchema = z.string().min(1).describe("The name of the managed instance.");
const databaseNameSchema = z
  .string()
  .min(1)
  .describe("The name of the managed database for which the security alert policy is defined.");
const securityAlertPolicyNameSchema = z
  .string()
  .min(1)
  .describe("The name of the security alert policy (currently only `default` is supported).");

const databaseScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  managedInstanceName: managedInstanceNameSchema,
  databaseName: databaseNameSchema,
};

const policyScopeShape = {
  ...databaseScopeShape,
  securityAlertPolicyName: securityAlertPolicyNameSchema,
};

const securityAlertPolicyStateSchema: z.ZodType<SecurityAlertPolicyState> = z
  .enum(["New", "Enabled", "Disabled"])
  .describe("Specifies the state of the policy.");

const securityAlertPolicyPropertiesSchema = z
  .object({
    creationTime: z.string().optional().describe("Specifies the UTC creation time of the policy."),
    disabledAlerts: z
      .array(z.string())
      .optional()
      .describe("Specifies an array of alerts that are disabled."),
    emailAccountAdmins: z
      .boolean()
      .optional()
      .describe("Specifies that the alert is sent to the account administrators."),
    emailAddresses: z
      .array(z.string())
      .optional()
      .describe("Specifies an array of e-mail addresses to which the alert is sent."),
    retentionDays: z
      .number()
      .int()
      .optional()
      .describe("Specifies the number of days to keep in the Threat Detection audit logs."),
    state: securityAlertPolicyStateSchema,
    storageAccountAccessKey: z
      .string()
      .optional()
      .describe("Specifies the identifier key of the Threat Detection audit storage account."),
    storageEndpoint: z
      .string()
      .optional()
      .describe("Specifies the blob storage endpoint."),
  })
  .strict()
  .describe("Properties of a security alert policy.");

const managedDatabaseSecurityAlertPolicySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: securityAlertPolicyPropertiesSchema
      .optional()
      .describe("The policy properties."),
  })
  .strict()
  .describe("A managed database security alert policy.");

const listByDatabaseSchema = z.object(databaseScopeShape).strict();

const getSchema = z.object(policyScopeShape).strict();

const createOrUpdateSchema = z
  .object({
    ...policyScopeShape,
    body: managedDatabaseSecurityAlertPolicySchema.describe("The database security alert policy."),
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
  client: ManagedDatabaseSecurityAlertPoliciesClient
): readonly McpTool[] {
  return [
    {
      name: "managed_database_security_alert_policies_list_by_database",
      description: "Gets a list of managed database's security alert policies.",
      method: "GET",
      path: DATABASE_BASE,
      operationId: "ManagedDatabaseSecurityAlertPolicies_ListByDatabase",
      inputSchema: listByDatabaseSchema,
      handler: (input) =>
        run(
          listByDatabaseSchema,
          input,
          async (parsed): Promise<ManagedDatabaseSecurityAlertPolicyListResult> =>
            client.listByDatabase({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              managedInstanceName: parsed.managedInstanceName,
              databaseName: parsed.databaseName,
            })
        ),
    },
    {
      name: "managed_database_security_alert_policies_get",
      description: "Gets a managed database's security alert policy.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "ManagedDatabaseSecurityAlertPolicies_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<ManagedDatabaseSecurityAlertPolicy> =>
            client.get({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              managedInstanceName: parsed.managedInstanceName,
              databaseName: parsed.databaseName,
              securityAlertPolicyName: parsed.securityAlertPolicyName,
            })
        ),
    },
    {
      name: "managed_database_security_alert_policies_create_or_update",
      description: "Creates or updates a database's security alert policy.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "ManagedDatabaseSecurityAlertPolicies_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ManagedDatabaseSecurityAlertPolicy> =>
            client.createOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                managedInstanceName: parsed.managedInstanceName,
                databaseName: parsed.databaseName,
                securityAlertPolicyName: parsed.securityAlertPolicyName,
              },
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ManagedDatabaseSecurityAlertPoliciesClient): McpServer {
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
  new ManagedDatabaseSecurityAlertPoliciesClient()
);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(
  new ManagedDatabaseSecurityAlertPoliciesClient()
);
