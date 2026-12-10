import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CancelOperationRequest,
  type ClientOptions,
  type Empty,
  type ListWorkerPoolsResponse,
  type Operation,
  type WorkerPool,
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

/** Semantic MCP server exposing every operation of the Cloud Build API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudbuild-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const globalFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector for partial responses"),
  key: z.string().min(1).optional().describe("API key"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().max(40).optional().describe("Quota user identifier"),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const workerPoolSchema = z
  .object({
    annotations: z.record(z.string()).optional(),
    createTime: z.string().optional(),
    deleteTime: z.string().optional(),
    displayName: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    networkConfig: z.object({ peeredNetwork: z.string().optional() }).strict().optional(),
    state: z.string().optional(),
    uid: z.string().optional(),
    updateTime: z.string().optional(),
    workerConfig: z
      .object({
        diskSizeGb: z.string().optional(),
        machineType: z.string().optional(),
        noExternalIp: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const cancelOperationRequestSchema = z.object({}).strict();

const deleteSchema = z
  .object({
    name: z.string().min(1).describe("Required. Name of the WorkerPool to delete"),
    etag: z.string().optional().describe("Etag that must match the server's workerpool etag"),
    ...globalFields,
  })
  .strict();

const getSchema = z
  .object({
    name: z.string().min(1).describe("Required. Name of the WorkerPool to retrieve"),
    ...globalFields,
  })
  .strict();

const patchSchema = z
  .object({
    name: z.string().min(1).describe("Required. Resource name of the WorkerPool"),
    updateMask: z.string().optional().describe("Mask of fields in WorkerPool to update"),
    body: workerPoolSchema.optional().describe("WorkerPool fields to update"),
    ...globalFields,
  })
  .strict();

const cancelSchema = z
  .object({
    name: z.string().min(1).describe("Required. Name of the operation resource to cancel"),
    body: cancelOperationRequestSchema.optional().describe("The cancellation request"),
    ...globalFields,
  })
  .strict();

const listSchema = z
  .object({
    parent: z.string().min(1).describe("Required. Parent, e.g. projects/{project}/locations/{location}"),
    ...globalFields,
  })
  .strict();

const createSchema = z
  .object({
    parent: z.string().min(1).describe("Required. Parent resource where the pool is created"),
    workerPoolId: z
      .string()
      .min(1)
      .max(63)
      .regex(/^[a-z-]+$/)
      .optional()
      .describe("Required. Immutable ID of the WorkerPool (1-63 chars, /a-z-/)"),
    body: workerPoolSchema.optional().describe("WorkerPool to create"),
    ...globalFields,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_worker_pool",
      description: "Deletes a WorkerPool (DELETE /v1beta1/{name}).",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "cloudbuild.projects.locations.workerPools.delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<Operation> =>
          client.deleteWorkerPool({
            name: parsed.name,
            etag: parsed.etag,
            xgafv: parsed.xgafv,
            access_token: parsed.access_token,
            alt: parsed.alt,
            callback: parsed.callback,
            fields: parsed.fields,
            key: parsed.key,
            oauth_token: parsed.oauth_token,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            upload_protocol: parsed.upload_protocol,
            uploadType: parsed.uploadType,
          })
        ),
    },
    {
      name: "get_worker_pool",
      description: "Returns details of a WorkerPool (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "cloudbuild.projects.locations.workerPools.get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<WorkerPool> =>
          client.getWorkerPool({
            name: parsed.name,
            xgafv: parsed.xgafv,
            access_token: parsed.access_token,
            alt: parsed.alt,
            callback: parsed.callback,
            fields: parsed.fields,
            key: parsed.key,
            oauth_token: parsed.oauth_token,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            upload_protocol: parsed.upload_protocol,
            uploadType: parsed.uploadType,
          })
        ),
    },
    {
      name: "patch_worker_pool",
      description: "Updates a WorkerPool (PATCH /v1beta1/{name}).",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "cloudbuild.projects.locations.workerPools.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<Operation> =>
          client.patchWorkerPool({
            name: parsed.name,
            updateMask: parsed.updateMask,
            body: parsed.body,
            xgafv: parsed.xgafv,
            access_token: parsed.access_token,
            alt: parsed.alt,
            callback: parsed.callback,
            fields: parsed.fields,
            key: parsed.key,
            oauth_token: parsed.oauth_token,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            upload_protocol: parsed.upload_protocol,
            uploadType: parsed.uploadType,
          })
        ),
    },
    {
      name: "cancel_operation",
      description: "Starts asynchronous cancellation of a long-running operation (POST /v1beta1/{name}:cancel).",
      method: "POST",
      path: "/v1beta1/{name}:cancel",
      operationId: "cloudbuild.projects.locations.operations.cancel",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, async (parsed): Promise<Empty> =>
          client.cancelOperation({
            name: parsed.name,
            body: parsed.body as CancelOperationRequest | undefined,
            xgafv: parsed.xgafv,
            access_token: parsed.access_token,
            alt: parsed.alt,
            callback: parsed.callback,
            fields: parsed.fields,
            key: parsed.key,
            oauth_token: parsed.oauth_token,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            upload_protocol: parsed.upload_protocol,
            uploadType: parsed.uploadType,
          })
        ),
    },
    {
      name: "list_worker_pools",
      description: "Lists WorkerPools in the given project (GET /v1beta1/{parent}/workerPools).",
      method: "GET",
      path: "/v1beta1/{parent}/workerPools",
      operationId: "cloudbuild.projects.locations.workerPools.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListWorkerPoolsResponse> =>
          client.listWorkerPools({
            parent: parsed.parent,
            xgafv: parsed.xgafv,
            access_token: parsed.access_token,
            alt: parsed.alt,
            callback: parsed.callback,
            fields: parsed.fields,
            key: parsed.key,
            oauth_token: parsed.oauth_token,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            upload_protocol: parsed.upload_protocol,
            uploadType: parsed.uploadType,
          })
        ),
    },
    {
      name: "create_worker_pool",
      description: "Creates a WorkerPool to run the builds (POST /v1beta1/{parent}/workerPools).",
      method: "POST",
      path: "/v1beta1/{parent}/workerPools",
      operationId: "cloudbuild.projects.locations.workerPools.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<Operation> =>
          client.createWorkerPool({
            parent: parsed.parent,
            workerPoolId: parsed.workerPoolId,
            body: parsed.body,
            xgafv: parsed.xgafv,
            access_token: parsed.access_token,
            alt: parsed.alt,
            callback: parsed.callback,
            fields: parsed.fields,
            key: parsed.key,
            oauth_token: parsed.oauth_token,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            upload_protocol: parsed.upload_protocol,
            uploadType: parsed.uploadType,
          })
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

export type { ClientOptions };
