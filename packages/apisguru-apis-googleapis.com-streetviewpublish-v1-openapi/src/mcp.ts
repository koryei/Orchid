import { z } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  StreetViewPublishClient,
  type ClientOptions,
  type EndpointSpec,
  type JsonObject,
  type PathValue,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the Street View Publish API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-streetviewpublish-v1-openapi";
const SERVER_VERSION = "v1";

/** Path parameter: a plain identifier, never a traversal or control sequence. */
const pathParam = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "must be a plain identifier")
  .describe("Path parameter value");

/** Query parameter: scalar JSON value, or repeated keys for exploded arrays. */
const queryValue = z.union([
  z.string().max(4096),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string().max(4096), z.number()])),
]);

/** Caller cancellation signal forwarded to the SDK request. */
const signalSchema = z
  .custom<AbortSignal>((value) => typeof value === "object" && value !== null)
  .optional()
  .describe("AbortSignal cancelling the request");

/** Photo view selector shared by the read operations. */
const photoView = z
  .enum(["BASIC", "INCLUDE_DOWNLOAD_URL"])
  .describe("Specifies if a download URL for the photo bytes is returned");

/** BCP-47 language code used to localise place names. */
const languageCode = z.string().max(64).describe("BCP-47 language code, such as en-US");

/** Page size of a list operation. */
const pageSize = z.number().int().min(0).describe("Maximum number of items to return");

/** Page token of a list operation. */
const pageToken = z.string().max(4096).describe("Token of the page to retrieve");

/** Filter expression of a list operation. */
const filter = z.string().max(4096).describe("Filter expression, see https://google.aip.dev/160");

/** Per-operation input definition used to build the strict tool schemas. */
interface OperationShape {
  readonly path?: readonly string[];
  readonly query?: Readonly<Record<string, z.ZodTypeAny>>;
  readonly body?: boolean;
}

const OPERATION_SHAPES: Readonly<Record<string, OperationShape>> = {
  "streetviewpublish.photo.create": { body: true },
  "streetviewpublish.photo.update": {
    path: ["id"],
    query: { updateMask: z.string().max(4096).describe("Fields of the photo metadata to update") },
    body: true,
  },
  "streetviewpublish.photo.delete": { path: ["photoId"] },
  "streetviewpublish.photo.get": { path: ["photoId"], query: { languageCode, view: photoView } },
  "streetviewpublish.photo.startUpload": { body: true },
  "streetviewpublish.photoSequence.create": {
    query: {
      inputType: z
        .enum(["INPUT_TYPE_UNSPECIFIED", "VIDEO", "XDM"])
        .describe("The input form of the photo sequence"),
    },
    body: true,
  },
  "streetviewpublish.photoSequence.delete": { path: ["sequenceId"] },
  "streetviewpublish.photoSequence.get": {
    path: ["sequenceId"],
    query: { filter, view: photoView },
  },
  "streetviewpublish.photoSequence.startUpload": { body: true },
  "streetviewpublish.photoSequences.list": { query: { filter, pageSize, pageToken } },
  "streetviewpublish.photos.list": {
    query: { filter, languageCode, pageSize, pageToken, view: photoView },
  },
  "streetviewpublish.photos.batchDelete": { body: true },
  "streetviewpublish.photos.batchGet": {
    query: {
      languageCode,
      photoIds: z
        .array(z.string().min(1))
        .min(1)
        .describe("IDs of the photos to fetch (sent as repeated photoIds query parameters)"),
      view: photoView,
    },
  },
  "streetviewpublish.photos.batchUpdate": { body: true },
};

function buildInputSchema(shape: OperationShape): z.ZodTypeAny {
  const fields: Record<string, z.ZodTypeAny> = {};
  if (shape.path && shape.path.length > 0) {
    const pathFields: Record<string, z.ZodTypeAny> = {};
    for (const name of shape.path) {
      pathFields[name] = pathParam;
    }
    fields.path = z.object(pathFields).strict().describe("Path parameters by name");
  } else {
    fields.path = z.record(z.string(), pathParam).optional().describe("Path parameters by name");
  }
  if (shape.query && Object.keys(shape.query).length > 0) {
    const queryFields: Record<string, z.ZodTypeAny> = {};
    for (const [name, schema] of Object.entries(shape.query)) {
      queryFields[name] = schema.optional();
    }
    fields.query = z
      .object(queryFields)
      .catchall(queryValue)
      .optional()
      .describe("Query parameters by name");
  } else {
    fields.query = z.record(z.string(), queryValue).optional().describe("Query parameters by name");
  }
  fields.body = shape.body
    ? z.unknown().describe("JSON request body")
    : z.unknown().optional().describe("JSON request body");
  fields.signal = signalSchema;
  return z.object(fields).strict();
}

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

/** Convert an operation id such as `streetviewpublish.photos.list` into `photos_list`. */
export function toolNameFor(operationId: string): string {
  const parts = operationId.split(".").filter((part) => part.length > 0);
  const withoutService =
    parts[0] === "streetviewpublish" && parts.length > 1 ? parts.slice(1) : parts;
  return withoutService
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: StreetViewPublishClient): readonly McpTool[] {
  const used = new Map<string, number>();
  return SDK_ENDPOINTS.map((endpoint: EndpointSpec) => {
    const base = toolNameFor(endpoint.operationId);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const name = seen === 0 ? base : `${base}_${seen + 1}`;
    const inputSchema = buildInputSchema(OPERATION_SHAPES[endpoint.operationId] ?? {});
    return {
      name,
      description: `Call ${endpoint.operationId} (${endpoint.method} ${endpoint.path}) on the Street View Publish API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as {
          path?: Record<string, PathValue>;
          query?: Record<string, QueryValue>;
          body?: unknown;
          signal?: AbortSignal;
        };
        try {
          const response = await client.call<JsonObject>(endpoint.operationId, {
            path: data.path,
            query: data.query,
            body: data.body,
            signal: data.signal,
          });
          return textResult(response);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: StreetViewPublishClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new StreetViewPublishClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new StreetViewPublishClient());

export type { ClientOptions };
