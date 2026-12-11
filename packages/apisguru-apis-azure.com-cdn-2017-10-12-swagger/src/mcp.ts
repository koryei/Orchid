import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  redactSecrets,
  type ApiParams,
  type ClientOptions,
} from "./client";
import type { ApiMethod, ApiMethods } from "./methods";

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

/** Semantic MCP server exposing every operation of the CDN management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cdn-2017-10-12-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum accepted length of a single scalar input field. */
const MAX_FIELD_LENGTH = 256;
/** Maximum accepted nesting depth of an MCP tool input document. */
const MAX_INPUT_DEPTH = 8;
/** Maximum accepted serialized size of an MCP tool input document. */
const MAX_INPUT_LENGTH = 1_048_576;

const BODY_METHODS: ReadonlySet<string> = new Set(["POST", "PUT", "PATCH"]);
const PATH_PARAM_PATTERN = /\{(\w+)\}/g;

/** Rejects control characters (CRLF, NUL, ...) anywhere in a string. */
const CLEAN_TEXT_PATTERN = /^[^\u0000-\u001f\u007f]*$/u;
/** Rejects traversal sequences, separators and control characters in a path segment. */
const SAFE_SEGMENT_PATTERN = /^(?!.*(?:\.\.|%2e|%2f|%5c))[^/\\\u0000-\u001f\u007f]+$/i;

/** `Profiles_ListByResourceGroup` -> `profilesListByResourceGroup`. */
function methodName(operationId: string): keyof ApiMethods {
  const pascal = operationId.replace(/_(\w)/g, (_match: string, next: string) => next.toUpperCase());
  return (pascal.charAt(0).toLowerCase() + pascal.slice(1)) as keyof ApiMethods;
}

/** `Profiles_ListByResourceGroup` -> `profiles_list_by_resource_group`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

/** `Profiles_ListByResourceGroup` -> `Profiles List By Resource Group`. */
function describeOperation(operationId: string): string {
  return operationId
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim();
}

/** A bounded string that cannot smuggle control characters. */
const safeText = (max: number = MAX_FIELD_LENGTH): z.ZodString =>
  z
    .string()
    .max(max)
    .regex(CLEAN_TEXT_PATTERN, "Must not contain control characters");

/** A bounded identifier that cannot escape its URL path segment. */
const pathSegmentField = (description: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(MAX_FIELD_LENGTH)
    .regex(SAFE_SEGMENT_PATTERN, "Must not contain path traversal sequences")
    .describe(description);

const apiVersionField = z
  .string()
  .min(1)
  .max(64)
  .regex(CLEAN_TEXT_PATTERN, "Must not contain control characters")
  .optional()
  .describe("Version of the API to use with the client request, e.g. 2017-10-12");

/** Schema of one path parameter, keyed by its OpenAPI name. */
const PATH_FIELDS: Readonly<Record<string, z.ZodString>> = {
  subscriptionId: pathSegmentField("Azure Subscription ID."),
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .regex(/^[-\w._()]+$/)
    .describe("Name of the Resource group within the Azure subscription."),
  profileName: pathSegmentField("Name of the CDN profile which is unique within the resource group."),
  endpointName: pathSegmentField("Name of the endpoint under the profile which is unique globally."),
  originName: pathSegmentField("Name of the origin which is unique within the endpoint."),
  customDomainName: pathSegmentField("Name of the custom domain within an endpoint."),
};

/** Free-form JSON request body of the operations that accept one. */
const jsonBody = z
  .record(z.unknown())
  .describe("JSON request body of the operation, as documented by the OpenAPI schema.");

/** Path parameter names declared by a route path. */
function pathParams(path: string): readonly string[] {
  return [...path.matchAll(PATH_PARAM_PATTERN)].map((match) => match[1] ?? "");
}

/** Reject inputs nested deeper than {@link MAX_INPUT_DEPTH} before Zod walks them. */
function exceedsDepth(value: unknown, limit: number, depth = 0): boolean {
  if (depth > limit) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.some((item) => exceedsDepth(item, limit, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    return Object.values(value).some((item) => exceedsDepth(item, limit, depth + 1));
  }
  return false;
}

/**
 * Cheap pre-validation guard: refuse oversized, over-nested or
 * prototype-polluting tool inputs before the Zod schema runs.
 */
export function inspectInput(input: unknown): { ok: true } | { ok: false; reason: string } {
  if (input === undefined || input === null) {
    return { ok: true };
  }
  if (typeof input !== "object") {
    return { ok: false, reason: "Input must be an object" };
  }
  if (exceedsDepth(input, MAX_INPUT_DEPTH)) {
    return { ok: false, reason: "Input nesting too deep" };
  }
  let serialized: string;
  try {
    serialized = JSON.stringify(input);
  } catch {
    return { ok: false, reason: "Input is not serializable" };
  }
  if (serialized.length > MAX_INPUT_LENGTH) {
    return { ok: false, reason: "Input exceeds the maximum accepted size" };
  }
  if (serialized.includes('"__proto__"') || serialized.includes('"constructor"')) {
    return { ok: false, reason: "Input contains prototype-polluting keys" };
  }
  return { ok: true };
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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
  const inspected = inspectInput(input);
  if (!inspected.ok) {
    return { content: [{ type: "text", text: `Invalid input: ${inspected.reason}` }], isError: true };
  }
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
}

/** Bind a declarative tool definition to an executable handler. */
function defineTool<Schema extends z.ZodTypeAny>(
  definition: ToolDefinition<Schema>,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    ...definition,
    handler: (input: unknown) => run(definition.inputSchema, input, execute),
  };
}

/** Build the strict input schema of one operation from its route row. */
function inputSchemaFor(method: string, path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParams(path)) {
    shape[name] = PATH_FIELDS[name] ?? pathSegmentField(`Path parameter ${name}.`);
  }
  shape.apiVersion = apiVersionField;
  if (BODY_METHODS.has(method)) {
    shape.body = jsonBody.optional();
  }
  return z.object(shape).strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = inputSchemaFor(endpoint.method, endpoint.path);
    const invoke: ApiMethod = client[methodName(endpoint.operationId)];
    return defineTool(
      {
        name: toolName(endpoint.operationId),
        description: `${describeOperation(endpoint.operationId)}: ${endpoint.method} ${endpoint.path}`,
        method: endpoint.method,
        path: endpoint.path,
        operationId: endpoint.operationId,
        inputSchema: schema,
      },
      async (parsed): Promise<unknown> => {
        const record = parsed as Record<string, unknown>;
        const params: Record<string, unknown> = { apiVersion: record.apiVersion };
        for (const name of pathParams(endpoint.path)) {
          params[name] = record[name];
        }
        return BODY_METHODS.has(endpoint.method)
          ? invoke(params as ApiParams, record.body)
          : invoke(params as ApiParams);
      }
    );
  });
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

export type { ApiMethod, ApiMethods, ClientOptions };
