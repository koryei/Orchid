/**
 * Table-driven MCP surface for the Opto 22 PAC Control SDK: one tool per
 * OpenAPI operation, each with a strict Zod schema generated from the row's
 * path parameters and request body shape.
 */
import { z } from "zod";
import { SDK_ENDPOINTS } from "./endpoints";
import { humanize, pathNames, toolName } from "./helpers";
import { ApiError, type PacClient } from "./transport";
import {
  MAX_ARRAY_LENGTH,
  MAX_PATH_SEGMENT_LENGTH,
  MAX_STRING_LENGTH,
  assertSafeDepth,
  redactSecrets,
} from "./security";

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

/** Semantic MCP server exposing every operation of the PAC Control REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-opto22.com-pac-r1.0a-swagger";
const SERVER_VERSION = "0.0.1";
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;

const LABELS: Readonly<Record<string, string>> = {
  ioName: "Name of the I/O point",
  tableName: "Name of the table",
  floatName: "Name of the float variable",
  int32Name: "Name of the integer32 variable",
  int64Name: "Name of the integer64 variable",
  stringName: "Name of the string variable",
  downTimerName: "Name of the down timer",
  upTimerName: "Name of the up timer",
};

/**
 * Bounded identifier schema: rejects empty, oversized and control-character
 * bearing names. The check is a single character-class scan, linear in length.
 */
function nameSchema(label: string): z.ZodType<string, z.ZodTypeDef, string> {
  return z
    .string()
    .min(1)
    .max(MAX_PATH_SEGMENT_LENGTH)
    .refine((value) => !CONTROL_CHAR_RE.test(value), { message: `Invalid characters in ${label}` })
    .describe(label);
}

/** Shape of the JSON body accepted by one operation. */
type BodyKind = "none" | "number" | "int" | "boolean" | "string" | "numbers" | "ints" | "strings" | "intStrings";

/** Classifies the request body of one operation from its method and path. */
function bodyKind(method: string, path: string): BodyKind {
  if (method !== "POST") {
    return "none";
  }
  const element = path.includes("{index}");
  if (path.endsWith("/eu")) {
    return "number";
  }
  if (path.endsWith("/state")) {
    return "boolean";
  }
  if (path.includes("/tables/floats")) {
    return element ? "number" : "numbers";
  }
  if (path.includes("/tables/int32s")) {
    return element ? "int" : "ints";
  }
  if (path.includes("/tables/int64s")) {
    if (path.endsWith("_string")) {
      return element ? "string" : "intStrings";
    }
    return element ? "int" : "ints";
  }
  if (path.includes("/tables/strings")) {
    return element ? "string" : "strings";
  }
  if (path.includes("/vars/floats")) {
    return "number";
  }
  if (path.includes("/vars/int32s")) {
    return "int";
  }
  if (path.includes("/vars/int64s")) {
    return path.endsWith("_string") ? "string" : "int";
  }
  return "string";
}

/** Scalar or array field describing the body of one operation. */
function valueField(kind: BodyKind): z.ZodTypeAny | undefined {
  switch (kind) {
    case "number":
      return z.number().describe("Value to write");
    case "int":
      return z.number().int().describe("Value to write");
    case "boolean":
      return z.boolean().describe("State to write (true = on)");
    case "string":
      return z.string().max(MAX_STRING_LENGTH).describe("Value to write");
    case "numbers":
      return z.array(z.number().describe("Float element value")).min(1).max(MAX_ARRAY_LENGTH);
    case "ints":
      return z.array(z.number().int().describe("Integer element value")).min(1).max(MAX_ARRAY_LENGTH);
    case "intStrings":
      return z
        .array(z.string().max(MAX_STRING_LENGTH).describe("Integer64 element as decimal string"))
        .min(1)
        .max(MAX_ARRAY_LENGTH);
    case "strings":
      return z.array(z.string().max(MAX_STRING_LENGTH).describe("String element value")).min(1).max(MAX_ARRAY_LENGTH);
    default:
      return undefined;
  }
}

/** True when the body field holds the element array rather than one value. */
function isArrayKind(kind: BodyKind): boolean {
  return kind === "numbers" || kind === "ints" || kind === "strings" || kind === "intStrings";
}

/** Builds the strict input schema of one operation from its row. */
export function schemaFor(method: string, path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames(path)) {
    shape[name] =
      name === "index" ? z.number().int().describe("Index of the table element") : nameSchema(LABELS[name] ?? name);
  }
  if (method === "GET" && path.endsWith("{tableName}")) {
    shape.startIndex = z.number().int().optional().describe("Index of first element to access (default 0)");
    shape.numElements = z.number().int().optional().describe("Number of elements to read (default: rest of table)");
  }
  const kind = bodyKind(method, path);
  const value = valueField(kind);
  if (value !== undefined) {
    shape[isArrayKind(kind) ? "values" : "value"] = value;
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Validate `input` against the strict schema, then execute the SDK call. */
async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    assertSafeDepth(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PacClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const inputSchema = schemaFor(endpoint.method, endpoint.path);
    return {
      name: toolName(endpoint.operationId),
      description: `${humanize(endpoint.operationId)}: ${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: (input: unknown) =>
        run(inputSchema, input, (parsed) => client.call(endpoint.operationId, parsed)),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PacClient): McpServer {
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
