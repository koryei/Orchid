import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CommonParams,
  type Connection,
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

/** Minimal tool descriptor returned by `listTools`. */
export interface McpToolInfo {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the BigQuery Connection API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolInfo[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-bigqueryconnection-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return response with indentation"),
  quotaUser: z.string().min(1).optional().describe("Arbitrary quota identity string"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media"),
};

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

const cloudSqlCredentialSchema = z
  .object({
    password: z.string().optional(),
    username: z.string().optional(),
  })
  .strict();

const connectorConfigurationSecretSchema = z
  .object({
    plaintext: z.string().optional(),
    secretType: z.enum(["SECRET_TYPE_UNSPECIFIED", "PLAINTEXT"]).optional(),
  })
  .strict();

const connectorConfigurationSchema = z
  .object({
    authentication: z
      .object({
        usernamePassword: z
          .object({
            password: connectorConfigurationSecretSchema.optional(),
            username: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    connectorId: z.string().optional(),
    endpoint: z.object({ hostPort: z.string().optional() }).strict().optional(),
  })
  .strict();

const connectionSchema = z
  .object({
    aws: z
      .object({
        accessRole: z.object({ iamRoleId: z.string().optional(), identity: z.string().optional() }).strict().optional(),
      })
      .strict()
      .optional(),
    azure: z
      .object({
        application: z.string().optional(),
        clientId: z.string().optional(),
        customerTenantId: z.string().optional(),
        federatedApplicationClientId: z.string().optional(),
        identity: z.string().optional(),
        objectId: z.string().optional(),
        redirectUri: z.string().optional(),
      })
      .strict()
      .optional(),
    cloudResource: z.object({ serviceAccountId: z.string().optional() }).strict().optional(),
    cloudSpanner: z
      .object({
        database: z.string().optional(),
        databaseRole: z.string().optional(),
        maxParallelism: z.number().int().optional(),
        useDataBoost: z.boolean().optional(),
        useParallelism: z.boolean().optional(),
        useServerlessAnalytics: z.boolean().optional(),
      })
      .strict()
      .optional(),
    cloudSql: z
      .object({
        credential: cloudSqlCredentialSchema.optional(),
        database: z.string().optional(),
        instanceId: z.string().optional(),
        serviceAccountId: z.string().optional(),
        type: z.enum(["DATABASE_TYPE_UNSPECIFIED", "POSTGRES", "MYSQL"]).optional(),
      })
      .strict()
      .optional(),
    configuration: connectorConfigurationSchema.optional(),
    creationTime: z.string().optional(),
    description: z.string().optional(),
    friendlyName: z.string().optional(),
    hasCredential: z.boolean().optional(),
    kmsKeyName: z.string().optional(),
    lastModifiedTime: z.string().optional(),
    name: z.string().optional(),
    salesforceDataCloud: z
      .object({
        identity: z.string().optional(),
        instanceUri: z.string().optional(),
        tenantId: z.string().optional(),
      })
      .strict()
      .optional(),
    spark: z
      .object({
        metastoreServiceConfig: z.object({ metastoreService: z.string().optional() }).strict().optional(),
        serviceAccountId: z.string().optional(),
        sparkHistoryServerConfig: z.object({ dataprocCluster: z.string().optional() }).strict().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const getPolicyOptionsSchema = z.object({ requestedPolicyVersion: z.number().int().optional() }).strict();

const getIamPolicyRequestSchema = z.object({ options: getPolicyOptionsSchema.optional() }).strict();

const setIamPolicyRequestSchema = z
  .object({
    policy: policySchema.optional(),
    updateMask: z.string().optional(),
  })
  .strict();

const testIamPermissionsRequestSchema = z.object({ permissions: z.array(z.string()).optional() }).strict();

const nameSchema = z
  .object({
    name: z
      .string()
      .min(3)
      .describe("Connection name: projects/{project}/locations/{location}/connections/{connection}"),
    ...commonShape,
  })
  .strict();

const parentSchema = z
  .object({
    parent: z.string().min(3).describe("Parent resource: projects/{project}/locations/{location}"),
    ...commonShape,
  })
  .strict();

const listSchema = parentSchema.extend({
  pageSize: z.number().int().positive().optional().describe("Maximum number of connections to return"),
  pageToken: z.string().min(1).optional().describe("Continuation token from a previous list call"),
});

const createSchema = parentSchema.extend({
  connectionId: z.string().min(1).optional().describe("Connection id to assign to the new connection"),
  body: connectionSchema.optional().describe("Connection resource to create"),
});

const patchSchema = nameSchema.extend({
  updateMask: z.string().min(1).optional().describe("Update mask for the connection fields to be updated"),
  body: connectionSchema.optional().describe("Connection resource with the updated fields"),
});

const resourceSchema = z
  .object({
    resource: z.string().min(3).describe("Resource whose IAM policy is queried, e.g. projects/p/locations/l/connections/c"),
    ...commonShape,
  })
  .strict();

const getIamPolicySchema = resourceSchema.extend({
  body: getIamPolicyRequestSchema.optional().describe("getIamPolicy request body"),
});

const setIamPolicySchema = resourceSchema.extend({
  body: setIamPolicyRequestSchema.optional().describe("setIamPolicy request body"),
});

const testIamPermissionsSchema = resourceSchema.extend({
  body: testIamPermissionsRequestSchema.optional().describe("testIamPermissions request body"),
});

/** Fields shared by every operation, as produced by `commonShape`. */
type CommonFields = Partial<CommonParams>;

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

function commonParams(parsed: CommonFields): CommonParams {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadProtocol: parsed.uploadProtocol,
    uploadType: parsed.uploadType,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "connections_delete",
      description: "Deletes a BigQuery connection and its associated credential (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "bigqueryconnection.projects.locations.connections.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<Empty> => client.deleteConnection(parsed.name, commonParams(parsed))),
    },
    {
      name: "connections_get",
      description: "Returns the specified BigQuery connection (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "bigqueryconnection.projects.locations.connections.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<Connection> => client.getConnection(parsed.name, commonParams(parsed))),
    },
    {
      name: "connections_patch",
      description: "Updates the specified connection, optionally resetting its credential (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "bigqueryconnection.projects.locations.connections.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<Connection> =>
          client.patchConnection(parsed.name, {
            ...commonParams(parsed),
            updateMask: parsed.updateMask,
            body: parsed.body as Connection | undefined,
          })
        ),
    },
    {
      name: "connections_list",
      description: "Returns a list of connections in the given project (GET /v1/{parent}/connections).",
      method: "GET",
      path: "/v1/{parent}/connections",
      operationId: "bigqueryconnection.projects.locations.connections.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListConnectionsResponse> =>
          client.listConnections(parsed.parent, {
            ...commonParams(parsed),
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "connections_create",
      description: "Creates a new BigQuery connection (POST /v1/{parent}/connections).",
      method: "POST",
      path: "/v1/{parent}/connections",
      operationId: "bigqueryconnection.projects.locations.connections.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<Connection> =>
          client.createConnection(parsed.parent, {
            ...commonParams(parsed),
            connectionId: parsed.connectionId,
            body: parsed.body as Connection | undefined,
          })
        ),
    },
    {
      name: "connections_get_iam_policy",
      description: "Gets the access control policy for a connection resource (POST /v1/{resource}:getIamPolicy).",
      method: "POST",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "bigqueryconnection.projects.locations.connections.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.getIamPolicy(parsed.resource, { ...commonParams(parsed), body: parsed.body })
        ),
    },
    {
      name: "connections_set_iam_policy",
      description: "Sets the access control policy on a connection resource (POST /v1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "bigqueryconnection.projects.locations.connections.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.setIamPolicy(parsed.resource, { ...commonParams(parsed), body: parsed.body })
        ),
    },
    {
      name: "connections_test_iam_permissions",
      description: "Returns permissions the caller has on a connection resource (POST /v1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "bigqueryconnection.projects.locations.connections.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed): Promise<TestIamPermissionsResponse> =>
          client.testIamPermissions(parsed.resource, { ...commonParams(parsed), body: parsed.body })
        ),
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
