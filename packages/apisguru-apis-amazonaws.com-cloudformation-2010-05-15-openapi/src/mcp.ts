import { z } from "zod";
import {
  ACTIONS,
  API_VERSION,
  ApiError,
  CfnClient,
  HTTP_METHODS,
  actionPath,
  type ActionParams,
  type ActionResponse,
  type ClientOptions,
  type HttpMethod,
  type ParamValue,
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
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the CloudFormation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-cloudformation-2010-05-15-openapi";
const SERVER_VERSION = API_VERSION;

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);

const paramValueSchema = z.union([scalarSchema, z.array(scalarSchema)]) as z.ZodType<ParamValue>;

const actionInputSchema = (action: string, method: HttpMethod) =>
  z
    .object({
      params: z
        .record(z.string().min(1), paramValueSchema)
        .optional()
        .describe(`Query-string parameters of the ${action} action, keyed by their OpenAPI name.`),
      body: z
        .string()
        .min(1)
        .optional()
        .describe("Raw XML request body sent to the action instead of the form-encoded parameters."),
      headers: z
        .record(z.string(), z.string())
        .optional()
        .describe("Extra request headers, typically the SigV4 X-Amz-* values."),
      signal: z
        .custom<AbortSignal>((value) => typeof value === "object" && value !== null)
        .optional()
        .describe("Abort signal forwarded to the underlying request."),
      method: z
        .literal(method)
        .optional()
        .describe(`Pinned to ${method}: the HTTP verb this tool is bound to.`),
    })
    .strict();

function toolName(action: string, method: HttpMethod): string {
  const snake = action.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
  return method === "GET" ? snake : `${snake}_post`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function summarize(response: ActionResponse): McpToolResult {
  return textResult({ status: response.status, data: response.data });
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CfnClient): readonly McpTool[] {
  const tools: McpTool[] = [];
  for (const action of ACTIONS) {
    for (const method of HTTP_METHODS) {
      const schema = actionInputSchema(action.name, method);
      tools.push({
        name: toolName(action.name, method),
        description: `${action.summary} Calls ${method} ${actionPath(action.name)} (Version ${API_VERSION}).`,
        method,
        path: actionPath(action.name),
        operationId: `${method}_${action.name}`,
        inputSchema: schema,
        handler: async (input: unknown): Promise<McpToolResult> => {
          const parsed = schema.safeParse(input);
          if (!parsed.success) {
            return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
          }
          try {
            const response = await client.call(method, action.name, parsed.data.params as ActionParams, {
              body: parsed.data.body,
              headers: parsed.data.headers,
              signal: parsed.data.signal,
            });
            return summarize(response);
          } catch (error) {
            return errorResult(error);
          }
        },
      });
    }
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CfnClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CfnClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CfnClient());

export type { ClientOptions };
