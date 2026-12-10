import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Healthcare API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-healthcare-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Normalised input accepted by every generated tool handler. */
interface ToolInput {
  readonly pathParams: Readonly<Record<string, string>>;
  readonly query: Readonly<Record<string, string | number | boolean>>;
  readonly body: unknown;
}

const PATH_PARAM_HINTS: Readonly<Record<string, string>> = {
  name: "Resource name, for example projects/{project}/locations/{location}/datasets/{dataset}.",
  parent: "Parent resource name of the collection being addressed.",
  resource: "Resource name the IAM policy applies to.",
  consentStore: "Consent store resource name of the form projects/{project}/locations/{location}/datasets/{dataset}/consentStores/{store}.",
  nlpService: "NLP service resource name: projects/{project}/locations/{location}/services/nlp.",
  study: "DICOM study resource path.",
  series: "DICOM series resource path.",
  sourceDataset: "Source dataset resource name.",
  sourceStore: "Source FHIR store resource name.",
  dicomWebPath: "DICOMweb path, for example studies/{studyUid}/series/{seriesUid}.",
  type: "FHIR resource type, for example Patient or Observation.",
  resourceType: "FHIR resource type, for example Patient or Observation.",
};

function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function buildSchema(ep: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const paramShape: z.ZodRawShape = {};
  for (const param of pathParamNames(ep.path)) {
    paramShape[param] = z
      .string()
      .min(1)
      .describe(PATH_PARAM_HINTS[param] ?? `Value for the {${param}} path segment.`);
  }
  const shape: z.ZodRawShape = {
    pathParams: z.object(paramShape).strict().describe("Values substituted into the path template."),
    query: z
      .record(z.union([z.string(), z.number(), z.boolean()]))
      .optional()
      .describe("Query-string parameters such as pageSize, pageToken, filter, alt or fields."),
  };
  if (ep.method === "POST" || ep.method === "PUT" || ep.method === "PATCH") {
    shape.body = z.unknown().optional().describe("JSON request body matching the OpenAPI request schema.");
  }
  return z.object(shape).strict();
}

function toolName(operationId: string, used: Set<string>): string {
  const segments = operationId.split(".").filter((segment) => segment !== "healthcare");
  const base = segments
    .slice(-2)
    .join("_")
    .replace(/[^A-Za-z0-9_]/g, "_")
    .toLowerCase();
  let candidate = base.length > 0 ? base : "operation";
  let counter = 2;
  while (used.has(candidate)) {
    candidate = `${base}_${counter}`;
    counter += 1;
  }
  used.add(candidate);
  return candidate;
}

function describeEndpoint(ep: EndpointSpec): string {
  const segments = ep.operationId.split(".").filter((segment) => segment !== "healthcare");
  const action = segments[segments.length - 1] ?? ep.operationId;
  const resource = segments.slice(0, -1).join(".") || "service";
  return `${resource}: ${action} (${ep.method} ${ep.path}).`;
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

function toToolInput(value: unknown): ToolInput {
  const pathParams: Record<string, string> = {};
  const query: Record<string, string | number | boolean> = {};
  let body: unknown;
  if (typeof value !== "object" || value === null) {
    return { pathParams, query, body };
  }
  const record = value as Record<string, unknown>;
  if (typeof record.pathParams === "object" && record.pathParams !== null) {
    for (const [key, entry] of Object.entries(record.pathParams)) {
      if (typeof entry === "string") {
        pathParams[key] = entry;
      }
    }
  }
  if (typeof record.query === "object" && record.query !== null) {
    for (const [key, entry] of Object.entries(record.query)) {
      if (typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean") {
        query[key] = entry;
      }
    }
  }
  body = record.body;
  return { pathParams, query, body };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const used = new Set<string>();
  return SDK_ENDPOINTS.map((ep): McpTool => {
    const schema = buildSchema(ep);
    return {
      name: toolName(ep.operationId, used),
      description: describeEndpoint(ep),
      method: ep.method,
      path: ep.path,
      operationId: ep.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(`Invalid input: ${parsed.error.message}`));
        }
        const call = toToolInput(parsed.data);
        try {
          const result = await client.request(ep.method, ep.path, {
            pathParams: call.pathParams,
            query: call.query,
            body: call.body,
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
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
