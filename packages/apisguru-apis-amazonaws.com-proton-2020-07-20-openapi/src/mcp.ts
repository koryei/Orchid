import { z } from "zod";
import {
  ApiError,
  ProtonClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type JsonValue,
  type Query,
  type QueryValue,
} from "./client";
import { MAX_TOKEN, inspectPayload, redact, safePathSegment, singleFlight } from "./hardening";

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

/** Semantic MCP server exposing every operation of AWS Proton. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Optional credential provider; concurrent callers share one refresh. */
export interface McpAuthOptions {
  readonly refreshToken?: () => Promise<string>;
}

/** One OpenAPI operation, described declaratively. */
interface OpDef {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly queryParams: readonly string[];
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-proton-2020-07-20-openapi";
const SERVER_VERSION = "2020-07-20";
const TARGET_PREFIX = "/#X-Amz-Target=AwsProton20200720.";
const LIST_QUERY = ["maxResults", "nextToken"] as const;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Actions whose OpenAPI operation also declares `maxResults`/`nextToken`. */
const PAGINATED = new Set<string>(
  "ListComponentOutputs ListComponentProvisionedResources ListComponents ListDeployments ListEnvironmentAccountConnections ListEnvironmentOutputs ListEnvironmentProvisionedResources ListEnvironmentTemplateVersions ListEnvironmentTemplates ListEnvironments ListRepositories ListRepositorySyncDefinitions ListServiceInstanceOutputs ListServiceInstanceProvisionedResources ListServiceInstances ListServicePipelineOutputs ListServicePipelineProvisionedResources ListServiceTemplateVersions ListServiceTemplates ListServices ListTagsForResource".split(
    " "
  )
);

/** Readable verb phrase derived from the action name (no hand-written table). */
function describeAction(operationId: string): string {
  const words = operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase();
  return `Proton ${words} action`;
}

/** Every `(METHOD, path)` pair of the Proton OpenAPI document. */
const OPS: readonly OpDef[] = SDK_ENDPOINTS.map((endpoint) => ({
  operationId: endpoint.operationId,
  method: endpoint.method,
  path: endpoint.path,
  description: describeAction(endpoint.operationId),
  queryParams: PAGINATED.has(endpoint.operationId) ? LIST_QUERY : [],
}));

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Path parameters of a templated path (`{name}` segments), if any. */
function pathParams(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

/** Bounded pagination token: length-capped and free of control characters. */
const tokenSchema = z
  .string()
  .max(MAX_TOKEN)
  .refine((value) => !CONTROL_CHARS.test(value), "Control characters are not allowed")
  .describe("Pagination token");

/** JSON body schema that refuses deep nesting, oversized and polluted payloads. */
function payloadSchema(operationId: string): z.ZodTypeAny {
  return z
    .record(z.unknown())
    .superRefine((value, ctx) => {
      const problem = inspectPayload(value);
      if (problem !== null) ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    })
    .describe(`JSON request body for ${operationId}`);
}

function buildSchema(op: OpDef): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { body: payloadSchema(op.operationId) };
  for (const name of pathParams(op.path)) {
    shape[name] = z.string().min(1).max(MAX_TOKEN).describe(`Path parameter ${name}`);
  }
  for (const name of op.queryParams) {
    shape[name] =
      name === "maxResults"
        ? z.number().int().min(0).max(100).optional().describe("Pagination limit")
        : tokenSchema.optional();
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined ? "null" : typeof data === "string" ? data : (JSON.stringify(data) ?? "null");
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${issue.message}`
    );
    return {
      content: [{ type: "text", text: redact(`Invalid input - ${issues.join("; ")}`) }],
      isError: true,
    };
  }
  const message = redact(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toQuery(op: OpDef, data: Record<string, unknown>): Query {
  const out: Record<string, QueryValue> = {};
  for (const name of op.queryParams) {
    const value = data[name];
    if (typeof value === "string" || typeof value === "number") out[name] = value;
  }
  return out;
}

function toPath(op: OpDef, data: Record<string, unknown>): string {
  let path = op.path;
  for (const name of pathParams(op.path)) {
    path = path.replace(`{${name}}`, safePathSegment(String(data[name] ?? "")));
  }
  return path;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(
  client: ProtonClient,
  auth: McpAuthOptions = {}
): readonly McpTool[] {
  const refresh = auth.refreshToken ? singleFlight(auth.refreshToken) : null;
  return OPS.map((op) => {
    const schema = buildSchema(op);
    return {
      name: snakeCase(op.operationId),
      description: `${op.description} (${op.method} ${op.path})`,
      method: op.method,
      path: op.path,
      operationId: op.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) return errorResult(parsed.error);
        const data = parsed.data as Record<string, unknown>;
        try {
          const token = refresh ? await refresh() : null;
          const result = await client.invoke(op.method, toPath(op, data), {
            query: toQuery(op, data),
            body: (data.body ?? {}) as JsonValue,
            ...(token === null ? {} : { headers: { Authorization: `Bearer ${token}` } }),
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ProtonClient, auth: McpAuthOptions = {}): McpServer {
  const tools = createMcpTools(client, auth);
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
        return {
          content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }],
          isError: true,
        };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ProtonClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ProtonClient());

export { TARGET_PREFIX };

export type { ClientOptions };
