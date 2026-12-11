import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type InvokeOptions,
  type PathValue,
  type QueryValue,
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
  readonly inputSchema: z.ZodType<McpToolInput>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Parsed input accepted by every generated MCP tool. */
export interface McpToolInput {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
}

/** Semantic MCP server exposing every operation of the Billing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType<McpToolInput> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-billing-2019-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

const querySchema = z.record(z.string(), queryValueSchema).optional();

const bodySchema = z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())]).optional();

/** Extract `{placeholder}` names from an OpenAPI path template. */
function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Build a strict schema requiring every path placeholder of `template`. */
function pathParamsSchema(template: string): z.ZodType<Record<string, PathValue> | undefined> {
  const names = pathParamNames(template);
  if (names.length === 0) {
    return z.undefined();
  }
  const shape: Record<string, z.ZodType<PathValue>> = {};
  for (const name of names) {
    shape[name] = z.union([z.string().min(1), z.number()]).describe(`Path parameter ${name}`);
  }
  return z.object(shape).strict();
}

/** Strict, per-operation input schema. */
function buildInputSchema(endpoint: EndpointSpec): z.ZodType<McpToolInput> {
  const pathSchema = pathParamsSchema(endpoint.path);
  const fields: Record<string, z.ZodType<unknown>> = { query: querySchema };
  if (pathParamNames(endpoint.path).length > 0) {
    fields["pathParams"] = pathSchema;
  }
  if (endpoint.method === "POST" || endpoint.method === "PUT" || endpoint.method === "PATCH") {
    fields["body"] = bodySchema;
  }
  return z.object(fields).strict() as z.ZodType<McpToolInput>;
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

/** Turn an `operationId` into a snake_case tool name. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function describe(endpoint: EndpointSpec): string {
  return `${endpoint.operationId}: ${endpoint.method} ${endpoint.path} on the Azure Billing Management API.`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const inputSchema = buildInputSchema(endpoint);
    return {
      name: toolName(endpoint.operationId),
      description: describe(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const options: InvokeOptions = {
          pathParams: parsed.data.pathParams,
          query: parsed.data.query,
          body: parsed.data.body,
        };
        try {
          return textResult(await client.invoke(endpoint.operationId, options));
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
