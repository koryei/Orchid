import { z } from "zod";
import {
  ApiError,
  BigQueryConnectionClient,
  type ClientOptions,
  type Connection,
  type ConnectionCredential,
  type Empty,
  type ListConnectionsResponse,
  type Policy,
  type TestIamPermissionsResponse,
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

/** Semantic MCP server exposing every operation of the BigQuery Connection API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-bigqueryconnection-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const globalSchema = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations"),
  quotaUser: z.string().min(1).optional().describe("Quota bucket identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const cloudSqlCredentialSchema = z
  .object({
    username: z.string().optional().describe("The username for the credential"),
    password: z.string().optional().describe("The password for the credential"),
  })
  .strict();

const cloudSqlPropertiesSchema = z
  .object({
    credential: cloudSqlCredentialSchema.optional().describe("Input only. Cloud SQL credential"),
    database: z.string().optional().describe("Database name"),
    instanceId: z.string().optional().describe("Cloud SQL instance ID in the form project:location:instance"),
    serviceAccountId: z.string().optional().describe("Output only. Service account used by the connection"),
    type: z
      .enum(["DATABASE_TYPE_UNSPECIFIED", "POSTGRES", "MYSQL"])
      .optional()
      .describe("Type of the Cloud SQL database"),
  })
  .strict();

const connectionSchema = z
  .object({
    cloudSql: cloudSqlPropertiesSchema.optional().describe("Cloud SQL properties"),
    creationTime: z.string().optional().describe("Output only. Creation timestamp"),
    description: z.string().optional().describe("User provided description"),
    friendlyName: z.string().optional().describe("User provided display name"),
    hasCredential: z.boolean().optional().describe("Output only. True when a credential is configured"),
    lastModifiedTime: z.string().optional().describe("Output only. Last update timestamp"),
    name: z
      .string()
      .optional()
      .describe("Resource name: projects/{project_id}/locations/{location_id}/connections/{connection_id}"),
  })
  .strict();

const connectionCredentialSchema = z
  .object({
    cloudSql: cloudSqlCredentialSchema.optional().describe("Credential for the Cloud SQL database"),
  })
  .strict();

const exprSchema = z
  .object({
    description: z.string().optional(),
    expression: z.string().optional(),
    location: z.string().optional(),
    title: z.string().optional(),
  })
  .strict();

const bindingSchema = z
  .object({
    condition: exprSchema.optional(),
    members: z.array(z.string()).optional(),
    role: z.string().optional(),
  })
  .strict();

const auditLogConfigSchema = z
  .object({
    exemptedMembers: z.array(z.string()).optional(),
    logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
  })
  .strict();

const auditConfigSchema = z
  .object({
    auditLogConfigs: z.array(auditLogConfigSchema).optional(),
    service: z.string().optional(),
  })
  .strict();

const policySchema = z
  .object({
    auditConfigs: z.array(auditConfigSchema).optional(),
    bindings: z.array(bindingSchema).optional(),
    etag: z.string().optional(),
    version: z.number().int().optional(),
  })
  .strict();

const getIamPolicyRequestSchema = z
  .object({
    options: z
      .object({ requestedPolicyVersion: z.number().int().optional() })
      .strict()
      .optional()
      .describe("Options for getIamPolicy"),
  })
  .strict();

const setIamPolicyRequestSchema = z
  .object({
    policy: policySchema.optional().describe("The complete policy to be applied to the resource"),
    updateMask: z.string().optional().describe("Field mask selecting which policy fields to modify"),
  })
  .strict();

const testIamPermissionsRequestSchema = z
  .object({
    permissions: z.array(z.string()).optional().describe("The set of permissions to check"),
  })
  .strict();

const nameSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe(
        "Connection resource name, e.g. projects/{project_id}/locations/{location_id}/connections/{connection_id}"
      ),
    ...globalSchema,
  })
  .strict();

const updateCredentialSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Connection name ending in /credential, e.g. projects/p/locations/l/connections/c/credential"),
    body: connectionCredentialSchema.describe("Credential to set on the connection"),
    ...globalSchema,
  })
  .strict();

const listConnectionsSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Parent resource name: projects/{project_id}/locations/{location_id}"),
    maxResults: z.number().int().positive().optional().describe("Maximum number of results per page"),
    pageToken: z.string().min(1).optional().describe("Page token"),
    ...globalSchema,
  })
  .strict();

const createConnectionSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Parent resource name: projects/{project_id}/locations/{location_id}"),
    connectionId: z.string().min(1).optional().describe("Connection id assigned to the created connection"),
    body: connectionSchema.describe("Connection configuration to create"),
    ...globalSchema,
  })
  .strict();

const resourceSchema = z
  .object({
    resource: z.string().min(1).describe("Target resource name"),
    ...globalSchema,
  })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: z.string().min(1).describe("Target resource name"),
    body: getIamPolicyRequestSchema.optional().describe("GetIamPolicy request body"),
    ...globalSchema,
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: z.string().min(1).describe("Target resource name"),
    body: setIamPolicyRequestSchema.describe("SetIamPolicy request body"),
    ...globalSchema,
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: z.string().min(1).describe("Target resource name"),
    body: testIamPermissionsRequestSchema.describe("TestIamPermissions request body"),
    ...globalSchema,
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

function globalParams(parsed: z.infer<typeof nameSchema>): Omit<z.infer<typeof nameSchema>, "name"> {
  const { name: _name, ...rest } = parsed;
  return rest;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BigQueryConnectionClient): readonly McpTool[] {
  return [
    {
      name: "delete_connection",
      description:
        "Deletes a BigQuery connection and its associated credential (DELETE /v1beta1/{name}).",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "bigqueryconnection.projects.locations.connections.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<Empty> =>
          client.deleteConnection(parsed.name, globalParams(parsed))
        ),
    },
    {
      name: "get_connection",
      description: "Returns the specified BigQuery connection (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "bigqueryconnection.projects.locations.connections.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<Connection> =>
          client.getConnection(parsed.name, globalParams(parsed))
        ),
    },
    {
      name: "update_credential",
      description:
        "Sets the credential for the specified connection (PATCH /v1beta1/{name}).",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "bigqueryconnection.projects.locations.connections.updateCredential",
      inputSchema: updateCredentialSchema,
      handler: (input) =>
        run(updateCredentialSchema, input, async (parsed): Promise<Empty> => {
          const { name, body, ...globals } = parsed;
          return client.updateCredential(name, body as ConnectionCredential, globals);
        }),
    },
    {
      name: "list_connections",
      description: "Returns a list of connections in the given project (GET /v1beta1/{parent}/connections).",
      method: "GET",
      path: "/v1beta1/{parent}/connections",
      operationId: "bigqueryconnection.projects.locations.connections.list",
      inputSchema: listConnectionsSchema,
      handler: (input) =>
        run(listConnectionsSchema, input, async (parsed): Promise<ListConnectionsResponse> => {
          const { parent, maxResults, pageToken, ...globals } = parsed;
          return client.listConnections(parent, { ...globals, maxResults, pageToken });
        }),
    },
    {
      name: "create_connection",
      description: "Creates a new BigQuery connection (POST /v1beta1/{parent}/connections).",
      method: "POST",
      path: "/v1beta1/{parent}/connections",
      operationId: "bigqueryconnection.projects.locations.connections.create",
      inputSchema: createConnectionSchema,
      handler: (input) =>
        run(createConnectionSchema, input, async (parsed): Promise<Connection> => {
          const { parent, connectionId, body, ...globals } = parsed;
          return client.createConnection(parent, body as Connection, { ...globals, connectionId });
        }),
    },
    {
      name: "get_iam_policy",
      description:
        "Gets the access control policy for a resource (POST /v1beta1/{resource}:getIamPolicy).",
      method: "POST",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "bigqueryconnection.projects.locations.connections.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed): Promise<Policy> => {
          const { resource, body, ...globals } = parsed;
          return client.getIamPolicy(resource, body ?? {}, globals);
        }),
    },
    {
      name: "set_iam_policy",
      description:
        "Sets the access control policy on a resource (POST /v1beta1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "bigqueryconnection.projects.locations.connections.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<Policy> => {
          const { resource, body, ...globals } = parsed;
          return client.setIamPolicy(resource, body, globals);
        }),
    },
    {
      name: "test_iam_permissions",
      description:
        "Returns permissions that a caller has on a resource (POST /v1beta1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "bigqueryconnection.projects.locations.connections.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed): Promise<TestIamPermissionsResponse> => {
          const { resource, body, ...globals } = parsed;
          return client.testIamPermissions(resource, body, globals);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BigQueryConnectionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BigQueryConnectionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BigQueryConnectionClient());

export type { ClientOptions };
