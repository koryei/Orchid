import { z } from "zod";
import {
  ApiError,
  DATABASE_BASE_PATH,
  OrchidClient,
  POLICY_BASE_PATH,
  type ClientOptions,
  type DatabaseSecurityAlertListResult,
  type DatabaseSecurityAlertPolicy,
  type SecurityAlertPolicyProperties,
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

/** Semantic MCP server exposing every operation of the Azure SQL security alert policies API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-databasesecurityalertpolicies-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe(
    "The name of the resource group that contains the resource. You can obtain this value from the Azure Resource Manager API or the portal"
  );

const serverNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-z0-9][a-z0-9-]*$/)
  .describe("The name of the server");

const databaseNameSchema = z.string().min(1).max(128).describe("The name of the database");

const securityAlertPolicyNameSchema = z
  .enum(["default"])
  .describe("The name of the security alert policy");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-06-01-preview)");

const propertiesSchema = z
  .object({
    state: z.enum(["New", "Enabled", "Disabled"]).describe("State of the policy"),
    disabledAlerts: z.array(z.string()).optional().describe("Array of alerts that are disabled"),
    emailAccountAdmins: z.boolean().optional().describe("Whether the alert is sent to account administrators"),
    emailAddresses: z.array(z.string()).optional().describe("Array of e-mail addresses to which the alert is sent"),
    retentionDays: z.number().int().optional().describe("Number of days to keep the Threat Detection audit logs"),
    storageAccountAccessKey: z
      .string()
      .optional()
      .describe("Identifier key of the Threat Detection audit storage account"),
    storageEndpoint: z.string().optional().describe("Blob storage endpoint holding Threat Detection audit logs"),
  })
  .strict();

const policyBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: propertiesSchema.optional(),
  })
  .strict();

const databaseSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    securityAlertPolicyName: securityAlertPolicyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    securityAlertPolicyName: securityAlertPolicyNameSchema,
    parameters: policyBodySchema,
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
      name: "database_security_alert_policies_list_by_database",
      description: "Gets a list of database's security alert policies.",
      method: "GET",
      path: DATABASE_BASE_PATH,
      operationId: "DatabaseSecurityAlertPolicies_ListByDatabase",
      inputSchema: databaseSchema,
      handler: (input) =>
        run(databaseSchema, input, async (parsed): Promise<DatabaseSecurityAlertListResult> =>
          client.listByDatabase(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "database_security_alert_policies_get",
      description: "Gets a database's security alert policy.",
      method: "GET",
      path: POLICY_BASE_PATH,
      operationId: "DatabaseSecurityAlertPolicies_Get",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<DatabaseSecurityAlertPolicy> =>
          client.get(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              securityAlertPolicyName: parsed.securityAlertPolicyName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "database_security_alert_policies_create_or_update",
      description: "Creates or updates a database's security alert policy.",
      method: "PUT",
      path: POLICY_BASE_PATH,
      operationId: "DatabaseSecurityAlertPolicies_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<DatabaseSecurityAlertPolicy> => {
          const body: DatabaseSecurityAlertPolicy = {
            id: parsed.parameters.id,
            name: parsed.parameters.name,
            type: parsed.parameters.type,
            properties: parsed.parameters.properties as SecurityAlertPolicyProperties | undefined,
          };
          return client.createOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              securityAlertPolicyName: parsed.securityAlertPolicyName,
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
