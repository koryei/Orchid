import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type GeoBackupPolicy,
  type GeoBackupPolicyListResult,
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

/** Semantic MCP server exposing every operation of the geo backup policies API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-geobackuppolicies-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const DATABASE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}";
const POLICY_BASE = `${DATABASE_BASE}/geoBackupPolicies`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription ID that identifies an Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe(
    "The name of the resource group that contains the resource. You can obtain this value from the Azure Resource Manager API or the portal."
  );

const serverNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-z0-9-]+$/)
  .describe("The name of the server.");

const databaseNameSchema = z.string().min(1).max(128).describe("The name of the database.");

const geoBackupPolicyNameSchema = z
  .enum(["Default"])
  .describe("The name of the geo backup policy.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2014-04-01).");

const policyPropertiesSchema = z
  .object({
    state: z
      .enum(["Disabled", "Enabled"])
      .describe("The state of the geo backup policy."),
    storageType: z.string().optional().describe("The storage type of the geo backup policy."),
  })
  .strict();

const policyBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    kind: z.string().optional().describe("Kind of geo backup policy."),
    location: z.string().optional().describe("Backup policy location."),
    name: z.string().optional().describe("Resource name."),
    properties: policyPropertiesSchema,
    type: z.string().optional().describe("Resource type."),
  })
  .strict()
  .describe("A database geo backup policy.");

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
    geoBackupPolicyName: geoBackupPolicyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    geoBackupPolicyName: geoBackupPolicyNameSchema,
    body: policyBodySchema,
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

async function execute<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  call: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await call(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "geo_backup_policies_list_by_database",
      description: "Returns a list of geo backup policies for the given database.",
      method: "GET",
      path: POLICY_BASE,
      operationId: "GeoBackupPolicies_ListByDatabase",
      inputSchema: databaseSchema,
      handler: (input) =>
        execute(databaseSchema, input, async (parsed): Promise<GeoBackupPolicyListResult> =>
          client.geoBackupPoliciesListByDatabase(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "geo_backup_policies_get",
      description: "Gets a geo backup policy of the given database.",
      method: "GET",
      path: `${POLICY_BASE}/{geoBackupPolicyName}`,
      operationId: "GeoBackupPolicies_Get",
      inputSchema: policySchema,
      handler: (input) =>
        execute(policySchema, input, async (parsed): Promise<GeoBackupPolicy> =>
          client.geoBackupPoliciesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              geoBackupPolicyName: parsed.geoBackupPolicyName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "geo_backup_policies_create_or_update",
      description: "Updates a database geo backup policy with the supplied policy body.",
      method: "PUT",
      path: `${POLICY_BASE}/{geoBackupPolicyName}`,
      operationId: "GeoBackupPolicies_CreateOrUpdate",
      inputSchema: policyWithBodySchema,
      handler: (input) =>
        execute(policyWithBodySchema, input, async (parsed): Promise<GeoBackupPolicy> => {
          const body: GeoBackupPolicy = parsed.body;
          return client.geoBackupPoliciesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              geoBackupPolicyName: parsed.geoBackupPolicyName,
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
