import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINT_ROWS } from "./endpoints/index";
import { pathParamNames, type EndpointRow } from "./endpoints/types";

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

/** Semantic MCP server exposing every operation of the Azure EventGrid API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2018-09-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** `Domains_CreateOrUpdate` becomes `domains_create_or_update`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Build the strict Zod schema of one row from its path parameters. */
function schemaFor(row: EndpointRow): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(row[1])) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape["apiVersion"] = z
    .string()
    .min(1)
    .optional()
    .describe("API version query parameter, e.g. 2018-09-15-preview");
  shape["query"] = z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Additional query string parameters, e.g. { top: 10 }");
  shape["body"] = z.unknown().optional().describe("JSON request body, when the operation accepts one");
  return z.object(shape).strict();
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
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build one MCP tool from its table row. */
function buildTool(client: OrchidClient, row: EndpointRow): McpTool {
  const [method, path, operationId] = row;
  const inputSchema = schemaFor(row);
  return {
    name: toolName(operationId),
    description: `${operationId}: ${method} ${path} on the Azure EventGrid management API.`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const pathValues: Record<string, string> = {};
      for (const name of pathParamNames(path)) {
        const value = values[name];
        pathValues[name] = typeof value === "string" ? value : "";
      }
      const rawQuery = values["query"];
      const query: Record<string, string | number | boolean> = {};
      if (rawQuery !== undefined && rawQuery !== null && typeof rawQuery === "object") {
        for (const [key, value] of Object.entries(rawQuery as Record<string, string | number | boolean>)) {
          query[key] = value;
        }
      }
      const apiVersion = values["apiVersion"];
      if (typeof apiVersion === "string") {
        query["api-version"] = apiVersion;
      }
      try {
        const result = await client.call(method, path, {
          path: pathValues,
          query,
          body: values["body"],
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map((row) => buildTool(client, row));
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
