import { z } from "zod";
import {
  ApiError,
  ENDPOINT_TABLE,
  OrchidClient,
  pathParamNames,
  toToolName,
  type ClientOptions,
  type EndpointDescriptor,
  type QueryParams,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the iQualify Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-iqualify.com-v1-openapi";
const SERVER_VERSION = "v1";

/** Query parameters documented for specific operations, keyed by operationId. */
const QUERY_SCHEMAS: Readonly<Record<string, z.ZodRawShape>> = {
  getOfferingsSummary: {
    $top: z.string().optional().describe("Returns only the first n results (default 50)"),
    $orderby: z.string().optional().describe("Sorts the results"),
    $filter: z.string().optional().describe("Filters the results, based on a Boolean condition"),
  },
  listAllLearnerProgress: {
    $top: z.string().optional().describe("Returns only the first n results (default 50)"),
    $orderby: z.string().optional().describe("Sorts the results"),
    $filter: z.string().optional().describe("Filters the results, based on a Boolean condition"),
  },
  listPulseResponses: {
    pulseType: z
      .enum(["submit_text", "MCQ", "spatial_triangular", "spatial_planar", "spatial_linear"])
      .optional()
      .describe("Filter pulse responses by type"),
    responseTime: z
      .union([z.string(), z.array(z.string())])
      .optional()
      .describe("Filter by response time, e.g. gte__2017-03-14T07:30:00Z"),
  },
  listPendingSubmissions: {
    days: z.string().optional().describe("Days to assessment due date, default 3"),
  },
  listOfferingUsers: {
    facilitators: z.enum(["true", "false"]).optional().describe("Include facilitators (default true)"),
    learners: z.enum(["true", "false"]).optional().describe("Include learners (default true)"),
    markers: z.enum(["true", "false"]).optional().describe("Include markers (default true)"),
  },
};

/** Operations whose request body is an array of strings. */
const STRING_ARRAY_BODY = new Set<string>([
  "addMarkedLearners",
  "removeMarkedLearners",
  "addUserToOfferings",
]);

/** Operations whose request body is an object with an email property. */
const EMAIL_BODY = new Set<string>(["addChannelLearner", "removeChannelLearner", "addGroupLearner"]);

const BODY_METHODS = new Set(["POST", "PUT", "PATCH"]);

function bodySchema(endpoint: EndpointDescriptor): z.ZodTypeAny | undefined {
  if (!BODY_METHODS.has(endpoint.method)) return undefined;
  if (STRING_ARRAY_BODY.has(endpoint.operationId)) {
    return z.array(z.string()).describe("Request body: array of values");
  }
  if (EMAIL_BODY.has(endpoint.operationId)) {
    return z.object({ email: z.string() }).describe("Request body: learner email");
  }
  return z.record(z.string(), z.unknown()).describe("Request body as a JSON object");
}

/** Build the strict Zod input schema for one operation from its path template. */
export function buildInputSchema(endpoint: EndpointDescriptor): z.ZodTypeAny {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter: ${name}`);
  }
  const queryShape = QUERY_SCHEMAS[endpoint.operationId];
  if (queryShape) {
    for (const [key, schema] of Object.entries(queryShape)) {
      shape[`query_${key}`] = schema;
    }
  }
  const body = bodySchema(endpoint);
  if (body) shape["body"] = body.optional();
  return z.object(shape).strict();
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

function splitInput(
  endpoint: EndpointDescriptor,
  parsed: Readonly<Record<string, unknown>>
): { pathParams: Record<string, string>; query: QueryParams; body: unknown } {
  const pathParams: Record<string, string> = {};
  for (const name of pathParamNames(endpoint.path)) {
    const value = parsed[name];
    pathParams[name] = String(value ?? "");
  }
  const query: Record<string, string | string[]> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (!key.startsWith("query_") || value === undefined) continue;
    const wireName = key.slice("query_".length);
    query[wireName] = Array.isArray(value) ? value.map((item) => String(item)) : String(value);
  }
  return { pathParams, query, body: parsed["body"] };
}

function describeEndpoint(endpoint: EndpointDescriptor): string {
  return `Call ${endpoint.method} ${endpoint.path} (${endpoint.operationId}) on the iQualify Management API.`;
}

/** Build the MCP tool catalogue from the endpoint table, bound to a client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((endpoint) => {
    const inputSchema = buildInputSchema(endpoint);
    return {
      name: toToolName(endpoint.operationId),
      description: describeEndpoint(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return { content: [{ type: "text", text: parsed.error.message }], isError: true };
        }
        const fields = parsed.data as Readonly<Record<string, unknown>>;
        const { pathParams, query, body } = splitInput(endpoint, fields);
        try {
          const data = await client.request(endpoint.method, endpoint.path, {
            pathParams,
            query,
            body,
          });
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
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

export type { ClientOptions };
