import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type EndpointSpec, type QueryValue } from "./client";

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
  readonly inputSchema: z.AnyZodObject;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the GitLab v3 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.AnyZodObject }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gitlab.com-v3-swagger";
const SERVER_VERSION = "0.0.1";
const PATH_PARAM = /\{([^}]+)\}/g;

type Scalar = string | number | boolean;
type ScalarInput = Record<string, Scalar | readonly Scalar[] | undefined>;

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);
const scalarListSchema = z.union([scalarSchema, z.array(scalarSchema)]);

function pathParamsOf(pathTemplate: string): readonly string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name) {
      names.push(name);
    }
  }
  return names;
}

function toolNameOf(operationId: string): string {
  return operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .toLowerCase();
}

function buildInputSchema(pathTemplate: string): z.AnyZodObject {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamsOf(pathTemplate)) {
    shape[name] = scalarSchema.describe(`Path parameter ${name}`);
  }
  const base = {
    query: z.record(scalarListSchema).optional().describe("Query-string parameters"),
    body: z.record(scalarListSchema).optional().describe("Form-urlencoded request body"),
  };
  return pathParamsOf(pathTemplate).length > 0
    ? z.object({ ...shape, ...base }).strict()
    : z
        .object({
          query: base.query,
          body: base.body,
        })
        .strict();
}

function splitInput(
  pathTemplate: string,
  input: Record<string, unknown>
): { path: Record<string, Scalar>; query?: ScalarInput; body?: ScalarInput } {
  const path: Record<string, Scalar> = {};
  for (const name of pathParamsOf(pathTemplate)) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      path[name] = value;
    }
  }
  const query = input.query as ScalarInput | undefined;
  const body = input.body as ScalarInput | undefined;
  return { path, query, body };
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

function toQueryRecord(input: ScalarInput | undefined): Record<string, QueryValue | readonly QueryValue[]> {
  const out: Record<string, QueryValue | readonly QueryValue[]> = {};
  for (const [key, value] of Object.entries(input ?? {})) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function makeTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const inputSchema = buildInputSchema(endpoint.path);
  return {
    name: toolNameOf(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: Record<string, unknown>;
      try {
        parsed = inputSchema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      const { path, query, body } = splitInput(endpoint.path, parsed);
      try {
        const data = await client.call(endpoint.operationId, {
          path,
          query: toQueryRecord(query),
          body: toQueryRecord(body),
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => makeTool(client, endpoint));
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
