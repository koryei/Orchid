import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINTS, describe, pathParams, toolName, type EndpointSpec } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the Connectors API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-connectors-v2-openapi";
const SERVER_VERSION = "0.0.1";

/** Query parameters shared by every Google discovery-derived operation. */
function queryShape(hasBody: boolean): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {
    fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
    key: z.string().optional().describe("API key identifying the project"),
    prettyPrint: z.boolean().optional().describe("Return indented JSON"),
    quotaUser: z.string().optional().describe("Opaque quota identifier"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
    conditions: z.string().min(1).optional().describe("Filter conditions for entity operations"),
    pageSize: z.number().int().positive().optional().describe("Maximum number of results"),
    pageToken: z.string().optional().describe("Token from a previous page"),
    sortBy: z.array(z.string()).optional().describe("Columns to sort returned entity rows by"),
    view: z.string().optional().describe("Response field projection"),
  };
  if (hasBody) {
    shape["body"] = z.unknown().optional().describe("JSON request body forwarded verbatim");
  }
  return shape;
}

function pathShape(path: string): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = z
      .string()
      .min(1)
      .describe(`Resource name bound to the {${name}} path parameter`);
  }
  return shape;
}

/** Build the strict Zod input schema of one operation from its row. */
export function schemaFor(spec: EndpointSpec): z.ZodTypeAny {
  return z.object({ ...pathShape(spec.path), ...queryShape(spec.hasBody) }).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "{}" : JSON.stringify(data);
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

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINTS.map((spec: EndpointSpec): McpTool => {
    const inputSchema = schemaFor(spec);
    const names = pathParams(spec.path);
    return {
      name: toolName(spec),
      description: describe(spec),
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const value = parsed.data as Record<string, unknown>;
        const bound: Record<string, string> = {};
        for (const name of names) {
          const raw = optionalString(value[name]);
          if (raw !== undefined) {
            bound[name] = raw;
          }
        }
        const query: Record<string, string | number | boolean | null | undefined> = {
          fields: optionalString(value["fields"]),
          key: optionalString(value["key"]),
          quotaUser: optionalString(value["quotaUser"]),
          alt: optionalString(value["alt"]),
          conditions: optionalString(value["conditions"]),
          pageToken: optionalString(value["pageToken"]),
          view: optionalString(value["view"]),
          prettyPrint: typeof value["prettyPrint"] === "boolean" ? value["prettyPrint"] : undefined,
          pageSize: typeof value["pageSize"] === "number" ? value["pageSize"] : undefined,
        };
        const sortBy = value["sortBy"];
        if (Array.isArray(sortBy)) {
          query["sortBy"] = sortBy.filter((entry) => typeof entry === "string").join(",");
        }
        try {
          const result = await client.request(spec.method, spec.path, {
            pathParams: bound,
            query,
            body: value["body"],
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
