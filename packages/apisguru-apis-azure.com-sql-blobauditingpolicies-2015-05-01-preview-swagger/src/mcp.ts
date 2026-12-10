import { z } from "zod";
import {
  ApiError,
  SqlBlobAuditingPoliciesClient,
  type BlobAuditingPolicyPathParams,
  type DatabaseBlobAuditingPolicy,
  type DatabaseBlobAuditingPolicyProperties,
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

/** Semantic MCP server exposing every operation of the blob auditing policies API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-blobauditingpolicies-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingSettings/{blobAuditingPolicyName}";

const policyPathFields = {
  subscriptionId: z.string().min(1).describe("The subscription ID that identifies an Azure subscription."),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("The name of the resource group that contains the resource."),
  serverName: z.string().min(1).describe("The name of the server."),
  databaseName: z.string().min(1).describe("The name of the database."),
  blobAuditingPolicyName: z.enum(["default"]).describe("The name of the blob auditing policy."),
};

const getPolicySchema = z.object(policyPathFields).strict();

const propertiesSchema: z.ZodType<DatabaseBlobAuditingPolicyProperties> = z
  .object({
    auditActionsAndGroups: z
      .array(z.string())
      .optional()
      .describe("Specifies the Actions and Actions-Groups to audit."),
    isStorageSecondaryKeyInUse: z
      .boolean()
      .optional()
      .describe("Specifies whether storageAccountAccessKey value is the storage's secondary key."),
    retentionDays: z
      .number()
      .int()
      .optional()
      .describe("Specifies the number of days to keep in the audit logs."),
    state: z
      .enum(["Enabled", "Disabled"])
      .describe(
        "Specifies the state of the policy. If state is Enabled, storageEndpoint and storageAccountAccessKey are required."
      ),
    storageAccountAccessKey: z
      .string()
      .optional()
      .describe("Specifies the identifier key of the auditing storage account."),
    storageAccountSubscriptionId: z
      .string()
      .optional()
      .describe("Specifies the blob storage subscription Id."),
    storageEndpoint: z
      .string()
      .optional()
      .describe(
        "Specifies the blob storage endpoint (e.g. https://MyAccount.blob.core.windows.net)."
      ),
  })
  .strict();

const policySchema: z.ZodType<DatabaseBlobAuditingPolicy> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    kind: z.string().optional().describe("Resource kind."),
    properties: propertiesSchema
      .optional()
      .describe("Properties of a database blob auditing policy."),
  })
  .strict();

const createPolicySchema = z
  .object({
    ...policyPathFields,
    body: policySchema.describe("The database blob auditing policy."),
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

/**
 * Project the validated tool input onto the SDK path parameters.
 * Only declared keys are copied, so unknown properties never reach the URL.
 */
function toPathParams(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  databaseName: string;
  blobAuditingPolicyName: "default";
}): BlobAuditingPolicyPathParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serverName: parsed.serverName,
    databaseName: parsed.databaseName,
    blobAuditingPolicyName: parsed.blobAuditingPolicyName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SqlBlobAuditingPoliciesClient): readonly McpTool[] {
  return [
    {
      name: "database_blob_auditing_policies_get",
      description: "Gets a database's blob auditing policy.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "DatabaseBlobAuditingPolicies_Get",
      inputSchema: getPolicySchema,
      handler: (input) =>
        run(getPolicySchema, input, async (parsed): Promise<DatabaseBlobAuditingPolicy> =>
          client.getDatabaseBlobAuditingPolicy(toPathParams(parsed))
        ),
    },
    {
      name: "database_blob_auditing_policies_create_or_update",
      description: "Creates or updates a database's blob auditing policy.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "DatabaseBlobAuditingPolicies_CreateOrUpdate",
      inputSchema: createPolicySchema,
      handler: (input) =>
        run(createPolicySchema, input, async (parsed): Promise<DatabaseBlobAuditingPolicy> =>
          client.createOrUpdateDatabaseBlobAuditingPolicy(toPathParams(parsed), parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SqlBlobAuditingPoliciesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SqlBlobAuditingPoliciesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SqlBlobAuditingPoliciesClient());
