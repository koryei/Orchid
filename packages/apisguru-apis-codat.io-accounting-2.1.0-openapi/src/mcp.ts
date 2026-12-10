import { z } from "zod";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  type CallArgs,
  type JsonObject,
  type OperationId,
  type OperationSpec,
  type QueryParamSpec,
  type UploadPayload,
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

/** Semantic MCP server exposing every operation of the Codat Accounting API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-codat.io-accounting-2.1.0-openapi";
const SERVER_VERSION = "2.1.0";

const jsonBody = z
  .record(z.string(), z.unknown())
  .describe("JSON request body documented by the operation");

const uploadBody = z
  .object({
    content: z.string().describe("Raw file content to upload"),
    fileName: z.string().min(1).optional().describe("File name reported to Codat"),
    contentType: z.string().min(1).optional().describe("MIME type of the uploaded file"),
  })
  .strict()
  .describe("Attachment uploaded as multipart/form-data");

function queryField(spec: QueryParamSpec): z.ZodTypeAny {
  const [name, type, required] = spec;
  const base =
    type === "integer" ? z.number().int() : type === "boolean" ? z.boolean() : z.string().min(1);
  const described = base.describe(
    `${name} (${type}${required ? ", required by the OpenAPI document" : ""})`
  );
  return required ? described : described.optional();
}

function pathField(name: string): z.ZodTypeAny {
  return z.union([z.string().min(1), z.number()]).describe(`Path parameter ${name}`);
}

function buildInputSchema(spec: OperationSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  const pathShape: z.ZodRawShape = {};
  for (const name of spec.pathParams) {
    pathShape[name] = pathField(name);
  }
  if (spec.pathParams.length > 0) {
    shape.path = z.object(pathShape).describe("Values for the path template");
  }
  const queryShape: z.ZodRawShape = {};
  for (const query of spec.queryParams) {
    queryShape[query[0]] = queryField(query);
  }
  if (spec.queryParams.length > 0) {
    shape.query = z
      .object(queryShape)
      .strict()
      .describe("Documented query parameters")
      .optional();
  }
  if (spec.body === "J") {
    shape.body = jsonBody.optional();
  }
  if (spec.body === "M") {
    shape.file = uploadBody;
  }
  return z.object(shape).strict();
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

interface ParsedInput {
  path?: Record<string, string | number>;
  query?: Record<string, string | number | boolean>;
  body?: JsonObject;
  file?: UploadPayload;
}

function toCallArgs(parsed: ParsedInput, signal: AbortSignal | undefined): CallArgs {
  const args: {
    path?: Record<string, string | number>;
    query?: Record<string, string | number | boolean>;
    body?: JsonObject;
    file?: UploadPayload;
    signal?: AbortSignal;
  } = {};
  if (parsed.path !== undefined) {
    args.path = parsed.path;
  }
  if (parsed.query !== undefined) {
    args.query = parsed.query;
  }
  if (parsed.body !== undefined) {
    args.body = parsed.body;
  }
  if (parsed.file !== undefined) {
    args.file = parsed.file;
  }
  if (signal !== undefined) {
    args.signal = signal;
  }
  return args;
}

function describeSpec(spec: OperationSpec): string {
  const notes: string[] = [];
  if (spec.pathParams.length > 0) {
    notes.push(`path: ${spec.pathParams.join(", ")}`);
  }
  if (spec.queryParams.length > 0) {
    notes.push(`query: ${spec.queryParams.map((param) => param[0]).join(", ")}`);
  }
  if (spec.body === "J") {
    notes.push("body: JSON");
  }
  if (spec.body === "M") {
    notes.push("file: multipart");
  }
  return notes.length > 0 ? ` [${notes.join("; ")}]` : "";
}

function buildTool(client: OrchidClient, spec: OperationSpec): McpTool {
  const schema = buildInputSchema(spec);
  const handle = client.ops[spec.key as keyof typeof client.ops];
  return {
    name: spec.key,
    description: `${spec.operationId.replace(/[-_]/g, " ")} (${spec.method} ${spec.path})${describeSpec(spec)}.`,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: async (input: unknown) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        const data = await handle.call(toCallArgs(parsed.data as ParsedInput, parsed.data.signal));
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return Object.values(OPERATIONS).map((spec) => buildTool(client, spec));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { OperationId };
