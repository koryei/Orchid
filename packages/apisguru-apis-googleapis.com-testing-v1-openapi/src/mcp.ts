import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Testing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-testing-v1-openapi";
const SERVER_VERSION = "0.0.1";

const jsonObject = z.record(z.string(), z.unknown());
const nonEmpty = z.string().min(1);

const extraQuery = z
  .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Extra query parameters such as fields, alt or quotaUser");

const fileReference = z
  .object({
    gcsPath: z
      .string()
      .min(1)
      .optional()
      .describe("A path to a file in Google Cloud Storage, e.g. gs://bucket/app.apk"),
  })
  .strict();

const testMatrix = jsonObject.describe(
  "TestMatrix resource: environmentMatrix, testSpecification, resultStorage, clientInfo"
);

const deviceSession = jsonObject.describe(
  "DeviceSession resource: androidDevice, ttl, expireTime, name, displayName"
);

const getApkDetailsSchema = z
  .object({
    gcsPath: z
      .string()
      .min(1)
      .optional()
      .describe("A percent-encoded path to a file in GCS, e.g. gs://bucket/app%40debug.apk"),
    body: fileReference.optional().describe("FileReference of the APK under inspection"),
    query: extraQuery,
  })
  .strict();

const createTestMatrixSchema = z
  .object({
    projectId: nonEmpty.describe("The GCE project under which this job will run"),
    requestId: z
      .string()
      .min(1)
      .optional()
      .describe("A string id used to detect duplicated requests; a UUID is recommended"),
    body: testMatrix,
  })
  .strict();

const getTestMatrixSchema = z
  .object({
    projectId: nonEmpty.describe("Cloud project that owns the test matrix"),
    testMatrixId: nonEmpty.describe("Unique test matrix id assigned by the service"),
  })
  .strict();

const cancelTestMatrixSchema = z
  .object({
    projectId: nonEmpty.describe("Cloud project that owns the test"),
    testMatrixId: nonEmpty.describe("Test matrix that will be canceled"),
  })
  .strict();

const environmentType = z.enum([
  "ENVIRONMENT_TYPE_UNSPECIFIED",
  "ANDROID",
  "IOS",
  "NETWORK_CONFIGURATION",
  "PROVIDED_SOFTWARE",
  "DEVICE_IP_BLOCKS",
]);

const getTestEnvironmentCatalogSchema = z
  .object({
    environmentType: environmentType.describe("Required. The type of environment that should be listed"),
    projectId: z
      .string()
      .min(1)
      .optional()
      .describe("For authorization, the cloud project requesting the catalog"),
  })
  .strict();

const getDeviceSessionSchema = z
  .object({
    name: nonEmpty.describe(
      'Required. DeviceSession name, e.g. "projects/{project_id}/deviceSessions/{session_id}"'
    ),
  })
  .strict();

const updateDeviceSessionSchema = z
  .object({
    name: nonEmpty.describe(
      'Optional. DeviceSession name, e.g. "projects/{project_id}/deviceSessions/{session_id}"'
    ),
    updateMask: z
      .string()
      .min(1)
      .optional()
      .describe("Required. The list of fields to update, e.g. androidDevice.androidModelId"),
    body: deviceSession,
  })
  .strict();

const cancelDeviceSessionSchema = z
  .object({
    name: nonEmpty.describe(
      'Required. DeviceSession name, e.g. "projects/{project_id}/deviceSessions/{session_id}"'
    ),
    body: jsonObject.optional().describe("CancelDeviceSessionRequest payload"),
  })
  .strict();

const listDeviceSessionsSchema = z
  .object({
    parent: nonEmpty.describe('Required. The parent to request, e.g. "projects/{project_id}"'),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("Optional. Responses are filtered by the given filter. Allowed fields are: session_state"),
    pageSize: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Optional. The maximum number of DeviceSessions to return"),
    pageToken: z.string().min(1).optional().describe("Optional. A continuation token for paging"),
  })
  .strict();

const createDeviceSessionSchema = z
  .object({
    parent: nonEmpty.describe('Required. The Compute Engine project, e.g. "projects/{project_id}"'),
    body: deviceSession,
  })
  .strict();

/** Convert an arbitrary validated record into the JSON object the SDK sends. */
function toJsonObject(value: Record<string, unknown>): JsonObject {
  return JSON.parse(JSON.stringify(value)) as JsonObject;
}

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

function asQuery(value: z.infer<typeof extraQuery>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, entry] of Object.entries(value ?? {})) {
    out[key] = entry;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "application_detail_service_get_apk_details",
      description:
        "Gets the details of an Android application APK from POST /v1/applicationDetailService/getApkDetails.",
      method: "POST",
      path: "/v1/applicationDetailService/getApkDetails",
      operationId: "testing.applicationDetailService.getApkDetails",
      inputSchema: getApkDetailsSchema,
      handler: (input) =>
        run(getApkDetailsSchema, input, async (parsed) =>
          client.getApkDetails({
            gcsPath: parsed.gcsPath,
            body: parsed.body,
            query: asQuery(parsed.query),
          })
        ),
    },
    {
      name: "projects_test_matrices_create",
      description:
        "Creates and runs a matrix of tests according to the given specifications via POST /v1/projects/{projectId}/testMatrices.",
      method: "POST",
      path: "/v1/projects/{projectId}/testMatrices",
      operationId: "testing.projects.testMatrices.create",
      inputSchema: createTestMatrixSchema,
      handler: (input) =>
        run(createTestMatrixSchema, input, async (parsed) =>
          client.createTestMatrix(parsed.projectId, {
            requestId: parsed.requestId,
            body: toJsonObject(parsed.body),
          })
        ),
    },
    {
      name: "projects_test_matrices_get",
      description:
        "Checks the status of a test matrix and its executions via GET /v1/projects/{projectId}/testMatrices/{testMatrixId}.",
      method: "GET",
      path: "/v1/projects/{projectId}/testMatrices/{testMatrixId}",
      operationId: "testing.projects.testMatrices.get",
      inputSchema: getTestMatrixSchema,
      handler: (input) =>
        run(getTestMatrixSchema, input, async (parsed) =>
          client.getTestMatrix(parsed.projectId, parsed.testMatrixId)
        ),
    },
    {
      name: "projects_test_matrices_cancel",
      description:
        "Cancels unfinished test executions in a test matrix via POST /v1/projects/{projectId}/testMatrices/{testMatrixId}:cancel.",
      method: "POST",
      path: "/v1/projects/{projectId}/testMatrices/{testMatrixId}:cancel",
      operationId: "testing.projects.testMatrices.cancel",
      inputSchema: cancelTestMatrixSchema,
      handler: (input) =>
        run(cancelTestMatrixSchema, input, async (parsed) =>
          client.cancelTestMatrix(parsed.projectId, parsed.testMatrixId)
        ),
    },
    {
      name: "test_environment_catalog_get",
      description:
        "Gets the catalog of supported test environments via GET /v1/testEnvironmentCatalog/{environmentType}.",
      method: "GET",
      path: "/v1/testEnvironmentCatalog/{environmentType}",
      operationId: "testing.testEnvironmentCatalog.get",
      inputSchema: getTestEnvironmentCatalogSchema,
      handler: (input) =>
        run(getTestEnvironmentCatalogSchema, input, async (parsed) =>
          client.getTestEnvironmentCatalog(parsed.environmentType, { projectId: parsed.projectId })
        ),
    },
    {
      name: "projects_device_sessions_get",
      description: "Returns a DeviceSession documenting allocation status via GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "testing.projects.deviceSessions.get",
      inputSchema: getDeviceSessionSchema,
      handler: (input) =>
        run(getDeviceSessionSchema, input, async (parsed) => client.getDeviceSession(parsed.name)),
    },
    {
      name: "projects_device_sessions_patch",
      description:
        "Updates the current device session to the fields described by update_mask via PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "testing.projects.deviceSessions.patch",
      inputSchema: updateDeviceSessionSchema,
      handler: (input) =>
        run(updateDeviceSessionSchema, input, async (parsed) =>
          client.updateDeviceSession(parsed.name, {
            updateMask: parsed.updateMask,
            body: toJsonObject(parsed.body),
          })
        ),
    },
    {
      name: "projects_device_sessions_cancel",
      description:
        "Changes a DeviceSession to FINISHED and terminates its connections via POST /v1/{name}:cancel.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "testing.projects.deviceSessions.cancel",
      inputSchema: cancelDeviceSessionSchema,
      handler: (input) =>
        run(cancelDeviceSessionSchema, input, async (parsed) =>
          client.cancelDeviceSession(parsed.name, {
            body: parsed.body === undefined ? undefined : toJsonObject(parsed.body),
          })
        ),
    },
    {
      name: "projects_device_sessions_list",
      description: "Lists device sessions owned by the project user via GET /v1/{parent}/deviceSessions.",
      method: "GET",
      path: "/v1/{parent}/deviceSessions",
      operationId: "testing.projects.deviceSessions.list",
      inputSchema: listDeviceSessionsSchema,
      handler: (input) =>
        run(listDeviceSessionsSchema, input, async (parsed) =>
          client.listDeviceSessions(parsed.parent, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "projects_device_sessions_create",
      description: "Creates a device session via POST /v1/{parent}/deviceSessions.",
      method: "POST",
      path: "/v1/{parent}/deviceSessions",
      operationId: "testing.projects.deviceSessions.create",
      inputSchema: createDeviceSessionSchema,
      handler: (input) =>
        run(createDeviceSessionSchema, input, async (parsed) =>
          client.createDeviceSession(parsed.parent, { body: toJsonObject(parsed.body) })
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

export type { ClientOptions, JsonObject };
