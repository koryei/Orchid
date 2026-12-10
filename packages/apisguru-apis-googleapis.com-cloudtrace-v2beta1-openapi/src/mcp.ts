import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Empty,
  type ListTraceSinksResponse,
  type TraceSink,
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

/** Semantic MCP server exposing every operation of the Cloud Trace API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudtrace-v2beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token overriding the client token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key overriding the client key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return an indented response"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota accounting string"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const outputConfigSchema = z
  .object({
    destination: z
      .string()
      .min(1)
      .optional()
      .describe("Export destination, e.g. bigquery.googleapis.com/projects/p/datasets/d"),
  })
  .strict();

const traceSinkSchema = z
  .object({
    name: z.string().min(1).optional().describe("projects/[PROJECT_NUMBER]/traceSinks/[SINK_ID]"),
    outputConfig: outputConfigSchema.optional().describe("Required export destination"),
    writerIdentity: z.string().min(1).optional().describe("Output only service account name"),
  })
  .strict();

const nameSchema = z
  .object({
    name: z.string().min(1).describe("Full sink resource name, e.g. projects/12345/traceSinks/my-sink"),
    ...commonShape,
  })
  .strict();

const parentSchema = z
  .object({
    parent: z.string().min(1).describe("Parent resource, e.g. projects/my-project"),
    ...commonShape,
  })
  .strict();

const listSchema = z
  .object({
    parent: z.string().min(1).describe("Parent resource, e.g. projects/my-project"),
    pageSize: z.number().int().optional().describe("Maximum number of sinks to return"),
    pageToken: z.string().min(1).optional().describe("Token from a previous response"),
    ...commonShape,
  })
  .strict();

const patchSchema = z
  .object({
    name: z.string().min(1).describe("Full sink resource name"),
    traceSink: traceSinkSchema.describe("Sink fields to write"),
    updateMask: z.string().min(1).optional().describe("Field mask of the fields to update"),
    ...commonShape,
  })
  .strict();

const createSchema = z
  .object({
    parent: z.string().min(1).describe("Parent resource, e.g. projects/my-project"),
    traceSink: traceSinkSchema.describe("Sink to create"),
    ...commonShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "{}" : JSON.stringify(data);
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

/** Split the flattened tool input into the common query params and the rest. */
function splitCommon<T extends Record<string, unknown>>(
  parsed: T
): { common: Record<string, string | number | boolean | undefined>; rest: T } {
  const commonKeys = Object.keys(commonShape);
  const common: Record<string, string | number | boolean | undefined> = {};
  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (commonKeys.includes(key)) {
      common[key] = value as string | number | boolean | undefined;
    } else {
      rest[key] = value;
    }
  }
  return { common, rest: rest as T };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_trace_sink",
      description: "Deletes a trace sink by resource name (DELETE /v2beta1/{name}).",
      method: "DELETE",
      path: "/v2beta1/{name}",
      operationId: "cloudtrace.projects.traceSinks.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<Empty> => {
          const { common, rest } = splitCommon(parsed);
          return client.deleteTraceSink(rest.name, common);
        }),
    },
    {
      name: "get_trace_sink",
      description: "Gets a trace sink by resource name (GET /v2beta1/{name}).",
      method: "GET",
      path: "/v2beta1/{name}",
      operationId: "cloudtrace.projects.traceSinks.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<TraceSink> => {
          const { common, rest } = splitCommon(parsed);
          return client.getTraceSink(rest.name, common);
        }),
    },
    {
      name: "patch_trace_sink",
      description: "Updates the sink fields selected by an update mask (PATCH /v2beta1/{name}).",
      method: "PATCH",
      path: "/v2beta1/{name}",
      operationId: "cloudtrace.projects.traceSinks.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<TraceSink> => {
          const { common, rest } = splitCommon(parsed);
          return client.patchTraceSink(rest.name, rest.traceSink, { ...common, updateMask: rest.updateMask });
        }),
    },
    {
      name: "list_trace_sinks",
      description: "Lists every trace sink of a parent resource (GET /v2beta1/{parent}/traceSinks).",
      method: "GET",
      path: "/v2beta1/{parent}/traceSinks",
      operationId: "cloudtrace.projects.traceSinks.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListTraceSinksResponse> => {
          const { common, rest } = splitCommon(parsed);
          return client.listTraceSinks(rest.parent, {
            ...common,
            pageSize: rest.pageSize,
            pageToken: rest.pageToken,
          });
        }),
    },
    {
      name: "create_trace_sink",
      description: "Creates a sink that exports trace spans to a destination (POST /v2beta1/{parent}/traceSinks).",
      method: "POST",
      path: "/v2beta1/{parent}/traceSinks",
      operationId: "cloudtrace.projects.traceSinks.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<TraceSink> => {
          const { common, rest } = splitCommon(parsed);
          return client.createTraceSink(rest.parent, rest.traceSink, common);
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

export type { ClientOptions };
