import { z } from "zod";
import { OrchidClient, type ClientOptions } from "./client";
import { ENDPOINT_ROWS, type EndpointRow } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of this package. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-31";
const SERVER_VERSION = "0.0.1";

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);

const querySchema = z
  .record(scalarSchema)
  .optional()
  .describe("Query string parameters, for example $filter, $top or $skip");

const bodySchema = z.unknown().optional().describe("JSON request body for create or update operations");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-05-01-preview)");

const headerSchema = z
  .record(z.string())
  .optional()
  .describe("Extra request headers such as If-Match or If-None-Match");

function pathParamSchema(name: string): z.ZodString {
  const base = z.string().min(1).max(256);
  const constrained =
    name === "subscriptionId"
      ? base.regex(/^[0-9a-zA-Z._-]+$/).describe("Subscription identifier")
      : name === "resourceGroupName"
        ? base.regex(/^[0-9a-zA-Z._()-]+$/).describe("Resource group name")
        : name === "serviceName"
          ? base.max(50).regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/).describe("API Management service name")
          : base.describe(`Path parameter ${name}`);
  return constrained;
}

/** Build the strict input schema of a tool from the row's path parameters. */
export function buildInputSchema(row: EndpointRow): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of row.pathParams) {
    shape[param] = pathParamSchema(param);
  }
  shape.query = querySchema;
  shape.body = bodySchema;
  shape.headers = headerSchema;
  shape.apiVersion = apiVersionSchema;
  return z.object(shape).strict();
}

/** Derive a human readable tool description from the row. */
export function describeRow(row: EndpointRow): string {
  const params = row.pathParams.length > 0 ? ` Path parameters: ${row.pathParams.join(", ")}.` : "";
  return `${row.method} ${row.path} (${row.operationId}).${params}`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
}

function createTool(client: OrchidClient, row: EndpointRow): McpTool {
  const inputSchema = buildInputSchema(row);
  return {
    name: row.toolName,
    description: describeRow(row),
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string | number | boolean> = {};
      for (const param of row.pathParams) {
        const value = values[param];
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          pathParams[param] = value;
        }
      }
      const query: Record<string, string | number | boolean | null | undefined> = {};
      const rawQuery = values.query;
      if (rawQuery && typeof rawQuery === "object") {
        for (const [key, value] of Object.entries(rawQuery as Record<string, unknown>)) {
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            query[key] = value;
          }
        }
      }
      const headers: Record<string, string> = {};
      const rawHeaders = values.headers;
      if (rawHeaders && typeof rawHeaders === "object") {
        for (const [key, value] of Object.entries(rawHeaders as Record<string, unknown>)) {
          if (typeof value === "string") {
            headers[key] = value;
          }
        }
      }
      try {
        const result = await client.call(row.operationId, {
          pathParams,
          query,
          body: values.body,
          headers,
          apiVersion: typeof values.apiVersion === "string" ? values.apiVersion : undefined,
        });
        return textResult({ status: result.status, etag: result.etag ?? null, data: result.data });
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map((row) => createTool(client, row));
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
