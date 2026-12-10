/**
 * Semantic MCP server for the Mist API
 * (`apisguru-apis-mist.com-0.37.7-openapi`).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import { ENDPOINTS, type EndpointSpec } from "./endpoints";
import { ApiError, MistClient, expandPath, type PathParams } from "./client";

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

/** Semantic MCP server exposing every operation of the Mist API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Server name advertised over MCP. */
export const SERVER_NAME = "apisguru-apis-mist.com-0.37.7-openapi";

/** Server version advertised over MCP. */
export const SERVER_VERSION = "0.37.7";

const querySchema = z
  .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
  .describe("Query string parameters of the operation");

const bodySchema = z.unknown().describe("JSON request body of the operation");

/** Extracts `{name}` placeholders from a path template. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Turns `listOrgAdmins` into `List Org Admins`. */
function humanize(operationId: string): string {
  const spaced = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Builds the strict Zod input schema of one endpoint tool. */
export function inputSchemaFor(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\` of ${endpoint.path}`);
  }
  shape.query = querySchema.optional();
  shape.body = bodySchema.optional();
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

function pathParamsOf(endpoint: EndpointSpec, input: Record<string, unknown>): PathParams {
  const params: Record<string, string | number> = {};
  for (const name of pathParamNames(endpoint.path)) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") {
      params[name] = value;
    }
  }
  return params;
}

function buildTool(endpoint: EndpointSpec, client: MistClient): McpTool {
  const inputSchema = inputSchemaFor(endpoint);
  return {
    name: endpoint.operationId,
    description: `${humanize(endpoint.operationId)}: ${endpoint.method} ${endpoint.path} of the Mist API.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const record: Record<string, unknown> = parsed.data;
      const query = record.query;
      try {
        const data = await client.request(endpoint.method, endpoint.path, {
          pathParams: pathParamsOf(endpoint, record),
          query: query as Readonly<Record<string, string | number | boolean>> | undefined,
          body: record.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MistClient): readonly McpTool[] {
  return ENDPOINTS.map((endpoint) => buildTool(endpoint, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MistClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MistClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MistClient());

/** Expands a path template, re-exported for consumers of the MCP layer. */
export { expandPath };
