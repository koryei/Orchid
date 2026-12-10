import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CancelOperationRequest,
  type CommonParams,
  type JsonObject,
  type RunPipelineRequest,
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

/** Semantic MCP server exposing every operation of the Cloud Life Sciences API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-lifesciences-v2beta-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  accessToken: z.string().min(1).optional().describe("OAuth 2.0 access token for this call"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key for the request"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented JSON"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media, multipart)"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format selector"),
};

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.string(), z.unknown());

const getOperationSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("The name of the operation resource, e.g. projects/p/locations/l/operations/o"),
    ...commonShape,
  })
  .strict();

const listLocationsSchema = z
  .object({
    name: z.string().min(1).describe("The resource that owns the locations collection"),
    filter: z.string().min(1).optional().describe('Filter such as "displayName=tokyo"'),
    pageSize: z.number().int().positive().optional().describe("Maximum number of results"),
    pageToken: z.string().min(1).optional().describe("Token from a previous next_page_token"),
    ...commonShape,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation's parent resource"),
    filter: z.string().min(1).optional().describe("Filter over createTime, events, error, labels, done"),
    pageSize: z.number().int().positive().max(256).optional().describe("Maximum results (max 256)"),
    pageToken: z.string().min(1).optional().describe("The standard list page token"),
    ...commonShape,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource to cancel"),
    body: jsonObjectSchema.optional().describe("CancelOperationRequest payload"),
    ...commonShape,
  })
  .strict();

const runPipelineSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("The project and location to execute against, e.g. projects/p/locations/us-central1"),
    pipeline: jsonObjectSchema.describe("Required. The pipeline description (actions, resources, ...)"),
    labels: z.record(z.string(), z.string()).optional().describe("User-defined operation labels"),
    pubSubTopic: z.string().min(1).optional().describe("Existing Pub/Sub topic for status updates"),
    ...commonShape,
  })
  .strict();

type WithCommonParams = { readonly [K in keyof typeof commonShape]?: unknown };

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const text = error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    return { content: [{ type: "text", text: `validation: ${text}` }], isError: true };
  }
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

function commonParams(parsed: WithCommonParams): CommonParams {
  return {
    accessToken: parsed.accessToken as string | undefined,
    alt: parsed.alt as CommonParams["alt"],
    callback: parsed.callback as string | undefined,
    fields: parsed.fields as string | undefined,
    key: parsed.key as string | undefined,
    oauthToken: parsed.oauthToken as string | undefined,
    prettyPrint: parsed.prettyPrint as boolean | undefined,
    quotaUser: parsed.quotaUser as string | undefined,
    uploadProtocol: parsed.uploadProtocol as string | undefined,
    uploadType: parsed.uploadType as string | undefined,
    xgafv: parsed.xgafv as CommonParams["xgafv"],
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "lifesciences_projects_locations_operations_get",
      description:
        "Gets the latest state of a long-running operation from GET /v2beta/{name}. Requires the lifesciences.operations.get IAM permission.",
      method: "GET",
      path: "/v2beta/{name}",
      operationId: "lifesciences.projects.locations.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed) =>
          client.getOperation(parsed.name, commonParams(parsed))
        ),
    },
    {
      name: "lifesciences_projects_locations_list",
      description:
        "Lists information about the supported locations for this service from GET /v2beta/{name}/locations.",
      method: "GET",
      path: "/v2beta/{name}/locations",
      operationId: "lifesciences.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed) =>
          client.listLocations(parsed.name, {
            ...commonParams(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "lifesciences_projects_locations_operations_list",
      description:
        "Lists operations that match the specified filter in the request from GET /v2beta/{name}/operations. Requires the lifesciences.operations.list IAM permission.",
      method: "GET",
      path: "/v2beta/{name}/operations",
      operationId: "lifesciences.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations(parsed.name, {
            ...commonParams(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "lifesciences_projects_locations_operations_cancel",
      description:
        "Starts asynchronous cancellation on a long-running operation via POST /v2beta/{name}:cancel. Requires the lifesciences.operations.cancel IAM permission.",
      method: "POST",
      path: "/v2beta/{name}:cancel",
      operationId: "lifesciences.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) =>
          client.cancelOperation(
            parsed.name,
            (parsed.body ?? {}) as CancelOperationRequest,
            commonParams(parsed)
          )
        ),
    },
    {
      name: "lifesciences_projects_locations_pipelines_run",
      description:
        "Runs a pipeline via POST /v2beta/{parent}/pipelines:run, returning a long-running Operation. Requires the lifesciences.workflows.run IAM permission.",
      method: "POST",
      path: "/v2beta/{parent}/pipelines:run",
      operationId: "lifesciences.projects.locations.pipelines.run",
      inputSchema: runPipelineSchema,
      handler: (input) =>
        run(runPipelineSchema, input, async (parsed) => {
          const body: RunPipelineRequest = {
            pipeline: parsed.pipeline,
            ...(parsed.labels === undefined ? {} : { labels: parsed.labels }),
            ...(parsed.pubSubTopic === undefined ? {} : { pubSubTopic: parsed.pubSubTopic }),
          };
          return client.runPipeline(parsed.parent, body, commonParams(parsed));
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
