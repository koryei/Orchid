/**
 * Semantic MCP server for the AWS Elemental MediaLive API (2017-10-14).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool. The tool table is
 * derived from the SDK's endpoint manifest, so the MCP surface can never drift
 * from the SDK surface: each tool gets a strict, bounded Zod input schema built
 * from its path template and an executable handler wired to the SDK client.
 *
 * The shared schemas are bounded in length, depth and size so a hostile client
 * cannot use them for ReDoS, stack exhaustion or oversized payloads, and every
 * parsed payload is sanitised before it reaches the transport.
 */
import { z } from "zod";
import { MediaLiveClient, SDK_ENDPOINTS, type EndpointSpec, type JsonObject } from "./client";
import { isPollutingKey, jsonBudgetProblem, sanitizeValue } from "./security";

const NO_CONTROL = /^[^\u0000-\u001f\u007f]*$/;

const idSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(NO_CONTROL, "Identifiers may not contain control characters")
  .describe("Identifier of the resource.");
const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(NO_CONTROL, "ARNs may not contain control characters")
  .regex(/^arn:[^:]+:[^:]+:[^:]*:[^:]*:.+$/, "Expected an Amazon Resource Name")
  .describe("Amazon Resource Name, e.g. arn:aws:medialive:us-east-1:123456789012:channel:1234567.");
const programNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(NO_CONTROL, "Program names may not contain control characters")
  .describe("Name of the multiplex program.");

const bodySchema = z
  .custom<Record<string, unknown>>(
    (value) => typeof value === "object" && value !== null && !Array.isArray(value),
    "Expected a JSON object body"
  )
  .superRefine((value, ctx) => {
    const problem = jsonBudgetProblem(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }
  })
  .transform((value) => sanitizeValue(value) as Record<string, unknown>)
  .describe("JSON request body; field names and shapes follow the MediaLive API model.");

const queryValueSchema = z.union([
  z.string().max(2048),
  z.number(),
  z.boolean(),
  z.array(z.string().max(2048)).max(64),
]);

const querySchema = z
  .record(z.string().max(128), queryValueSchema)
  .optional()
  .describe("Query string values; arrays are repeated once per element.");

const headersSchema = z
  .record(z.string().max(256), z.string().max(4096))
  .superRefine((value, ctx) => {
    for (const [name, headerValue] of Object.entries(value)) {
      if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name) || /[\r\n\u0000-\u001f\u007f]/.test(headerValue)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Unsafe HTTP header" });
      }
    }
  })
  .transform((value) => {
    const out: Record<string, string> = Object.create(null) as Record<string, string>;
    for (const [name, headerValue] of Object.entries(value)) {
      if (!isPollutingKey(name)) {
        out[name] = headerValue;
      }
    }
    return out;
  })
  .optional()
  .describe("Extra HTTP headers merged over the client defaults.");

const paginationShape = {
  maxResults: z.number().int().min(1).max(1000).optional().describe("Maximum number of items to return."),
  nextToken: z.string().max(2048).optional().describe("Opaque token from a previous truncated response."),
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MediaLiveClient) => Promise<unknown>;
}

/** Generated SDK operation method shape used by the handlers. */
type Operation = (input?: Record<string, unknown>) => Promise<JsonObject>;

/** Values shared by every generated tool schema. */
interface GeneratedSchema {
  readonly shape: Record<string, z.ZodTypeAny>;
  readonly pathParams: readonly string[];
  readonly fragmentKeys: readonly string[];
}

let sharedClient: MediaLiveClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MediaLiveClient {
  if (sharedClient === null) {
    sharedClient = new MediaLiveClient();
  }
  return sharedClient;
}

/** `{name}` placeholders of a path template, in document order. */
function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Query parameter names encoded after the `#` marker of a path template. */
function fragmentKeys(path: string): string[] {
  const at = path.indexOf("#");
  if (at < 0) {
    return [];
  }
  return path
    .slice(at + 1)
    .split("&")
    .filter((key) => key.length > 0);
}

/** Converts a dashed OpenAPI name to the camelCase key used by SDK inputs. */
function camelKey(name: string): string {
  return name.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase());
}

/** Schema of one path parameter, chosen by parameter name. */
function pathParamSchema(name: string): z.ZodTypeAny {
  if (name === "resource-arn") {
    return arnSchema;
  }
  if (name === "programName") {
    return programNameSchema;
  }
  return idSchema;
}

/** Schema of one fragment (query) parameter, chosen by parameter name. */
function fragmentSchema(key: string): z.ZodTypeAny {
  switch (key) {
    case "accept":
      return z.enum(["image/jpeg"]).describe("Requested thumbnail media type; only image/jpeg is supported.");
    case "tagKeys":
      return z.array(z.string().min(1).max(256)).min(1).max(64).describe("Tag keys to delete from the resource.");
    case "pipelineId":
      return z.string().min(1).max(8).describe('Pipeline ID, "0" or "1".');
    case "thumbnailType":
      return z.string().min(1).max(64).describe("Type of thumbnail requested.");
    case "transferType":
      return z.string().min(1).max(32).describe('Transfer direction, e.g. "OUTGOING" or "INCOMING".');
    default:
      return idSchema;
  }
}

/** True when the operation carries a JSON request body. */
function hasBody(method: string): boolean {
  return method === "POST" || method === "PUT" || method === "PATCH";
}

/** True when the operation is a paginated list or schedule read. */
function isPaginated(operationId: string): boolean {
  return operationId.startsWith("List") || operationId === "DescribeSchedule";
}

/** Builds the strict input schema of one tool from its endpoint. */
function buildSchema(endpoint: EndpointSpec): GeneratedSchema {
  const pathParams = pathParamNames(endpoint.path);
  const fragments = fragmentKeys(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams) {
    shape[camelKey(name)] = pathParamSchema(name);
  }
  for (const key of fragments) {
    shape[key] = fragmentSchema(key);
  }
  shape.body = hasBody(endpoint.method) ? bodySchema : bodySchema.optional();
  shape.query = querySchema;
  if (isPaginated(endpoint.operationId)) {
    Object.assign(shape, paginationShape);
  }
  shape.headers = headersSchema;
  return { shape, pathParams, fragmentKeys: fragments };
}

/** Copies a query bag while dropping prototype-polluting keys. */
function mergeQuery(target: Record<string, unknown>, source: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(source)) {
    if (!isPollutingKey(key) && value !== undefined) {
      target[key] = value;
    }
  }
}

/** Builds one MCP tool: bounded schema, description and SDK-backed handler. */
function buildTool(endpoint: EndpointSpec): McpTool {
  const { method, path, operationId } = endpoint;
  const generated = buildSchema(endpoint);
  const inputSchema = z.object(generated.shape);
  const operationName = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  return {
    name: operationId,
    description: `${operationId}: ${method} ${path.split("#")[0]} on the AWS Elemental MediaLive API.`,
    method,
    path,
    inputSchema,
    handler: async (input: unknown, client?: MediaLiveClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const target = client ?? getSharedClient();
      const operation = (target as unknown as Record<string, Operation | undefined>)[operationName];
      if (operation === undefined) {
        throw new Error(`Unsupported MCP operation: ${operationId}`);
      }
      const call: Record<string, unknown> = {};
      for (const name of generated.pathParams) {
        call[camelKey(name)] = parsed[camelKey(name)];
      }
      const query: Record<string, unknown> = {};
      for (const key of generated.fragmentKeys) {
        const value = parsed[key];
        if (value !== undefined) {
          query[key] = value;
        }
      }
      const extraQuery = parsed.query;
      if (typeof extraQuery === "object" && extraQuery !== null) {
        mergeQuery(query, extraQuery as Record<string, unknown>);
      }
      for (const key of Object.keys(paginationShape)) {
        const value = parsed[key];
        if (value !== undefined) {
          query[key] = value;
        }
      }
      if (Object.keys(query).length > 0) {
        call.query = query;
      }
      if (parsed.body !== undefined) {
        call.body = parsed.body;
      }
      if (parsed.headers !== undefined) {
        call.headers = parsed.headers;
      }
      return operation(call);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => buildTool(endpoint));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: MediaLiveClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
