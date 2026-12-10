import { z } from "zod";
import {
  ApiError,
  FirebaseMlClient,
  type DownloadModelResponse,
  type ListModelsResponse,
  type Operation,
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

/** Semantic MCP server exposing every operation of the Firebase ML API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-firebaseml-v1beta2-openapi";
const SERVER_VERSION = "v1beta2";

/** Google resource name such as `projects/demo/models/m1`. */
const resourceNameSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(
    /^[A-Za-z0-9._:-]+(?:\/[A-Za-z0-9._:-]+)*$/,
    "name must be a resource name like projects/{project}/models/{model}"
  )
  .describe("Resource name, e.g. projects/my-project/models/my-model");

/** Common Google API system parameters. */
const systemSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    accessToken: z.string().optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().optional().describe("JSONP callback"),
    fields: z.string().optional().describe("Selector specifying which fields to include"),
    key: z.string().optional().describe("API key"),
    oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Returns response with indentations"),
    quotaUser: z.string().optional().describe("Quota user, at most 40 characters"),
    uploadProtocol: z.string().optional().describe("Upload protocol"),
    uploadType: z.string().optional().describe("Legacy upload protocol"),
  })
  .strict();

/** System parameters accepted by every tool. */
const systemShape = { system: systemSchema.optional() };

/** TfLite specific model information. */
const tfliteModelSchema = z
  .object({
    automlModel: z.string().optional().describe("AutoML model resource name"),
    gcsTfliteUri: z
      .string()
      .optional()
      .describe("gs:// URI of the TfLite file stored in Google Cloud Storage"),
  })
  .strict();

/** State common to all model types. */
const modelStateSchema = z
  .object({
    published: z.boolean().optional().describe("Whether the model is published"),
  })
  .strict();

/** An ML model hosted in Firebase ML. */
const modelSchema = z
  .object({
    name: z.string().optional().describe("Resource name projects/{project}/models/{model}"),
    displayName: z
      .string()
      .min(1)
      .max(32)
      .optional()
      .describe("Model display name: 1-32 ASCII letters, digits, underscores"),
    tags: z.array(z.string()).optional().describe("User defined tags used for grouping"),
    state: modelStateSchema.optional(),
    tfliteModel: tfliteModelSchema.optional().describe("A TfLite model"),
  })
  .strict();

const nameOnlySchema = z.object({ name: resourceNameSchema, ...systemShape }).strict();

const updateModelSchema = z
  .object({
    name: resourceNameSchema,
    model: modelSchema.describe("Model fields to update"),
    updateMask: z.string().optional().describe("Field mask of the fields to update"),
    ...systemShape,
  })
  .strict();

const listModelsSchema = z
  .object({
    parent: resourceNameSchema.describe("Parent project, e.g. projects/my-project"),
    filter: z.string().optional().describe("Filter, e.g. 'tags: abc'"),
    pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum items to return"),
    pageToken: z.string().optional().describe("Token from a previous List response"),
    ...systemShape,
  })
  .strict();

const createModelSchema = z
  .object({
    parent: resourceNameSchema.describe("Parent project, e.g. projects/my-project"),
    model: modelSchema.describe("Model to create"),
    ...systemShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
export function createMcpTools(client: FirebaseMlClient): readonly McpTool[] {
  return [
    {
      name: "delete_model",
      description:
        "Delete a Firebase ML model by resource name; the model is removed from the project (DELETE /v1beta2/{name}).",
      method: "DELETE",
      path: "/v1beta2/{name}",
      operationId: "firebaseml.projects.models.delete",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed) =>
          client.deleteModel(parsed.name, { system: parsed.system })
        ),
    },
    {
      name: "get_operation",
      description:
        "Get the latest state of a long-running operation by resource name so a caller can poll the result (GET /v1beta2/{name}).",
      method: "GET",
      path: "/v1beta2/{name}",
      operationId: "firebaseml.projects.operations.get",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<Operation> =>
          client.getOperation(parsed.name, { system: parsed.system })
        ),
    },
    {
      name: "update_model",
      description:
        "Update a model's mutable fields (display name, tags, state, TfLite source) and return the long-running operation (PATCH /v1beta2/{name}).",
      method: "PATCH",
      path: "/v1beta2/{name}",
      operationId: "firebaseml.projects.models.patch",
      inputSchema: updateModelSchema,
      handler: (input) =>
        run(updateModelSchema, input, async (parsed): Promise<Operation> =>
          client.updateModel(parsed.name, parsed.model, {
            updateMask: parsed.updateMask,
            system: parsed.system,
          })
        ),
    },
    {
      name: "download_model",
      description:
        "Get the download URI, expiry and format of a model so it can be fetched onto a device (GET /v1beta2/{name}:download).",
      method: "GET",
      path: "/v1beta2/{name}:download",
      operationId: "firebaseml.projects.models.download",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<DownloadModelResponse> =>
          client.downloadModel(parsed.name, { system: parsed.system })
        ),
    },
    {
      name: "list_models",
      description:
        "List the models of a project with optional tag filter and pagination (GET /v1beta2/{parent}/models).",
      method: "GET",
      path: "/v1beta2/{parent}/models",
      operationId: "firebaseml.projects.models.list",
      inputSchema: listModelsSchema,
      handler: (input) =>
        run(listModelsSchema, input, async (parsed): Promise<ListModelsResponse> =>
          client.listModels(parsed.parent, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            system: parsed.system,
          })
        ),
    },
    {
      name: "create_model",
      description:
        "Create a model in Firebase ML under a project and return the long-running operation (POST /v1beta2/{parent}/models).",
      method: "POST",
      path: "/v1beta2/{parent}/models",
      operationId: "firebaseml.projects.models.create",
      inputSchema: createModelSchema,
      handler: (input) =>
        run(createModelSchema, input, async (parsed): Promise<Operation> =>
          client.createModel(parsed.parent, parsed.model, { system: parsed.system })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FirebaseMlClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FirebaseMlClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FirebaseMlClient());
