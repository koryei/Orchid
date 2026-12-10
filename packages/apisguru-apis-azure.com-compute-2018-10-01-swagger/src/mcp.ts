import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Compute API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-10-01");

const querySchema = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Additional query-string parameters such as $filter, $top or $expand");

const bodySchema = z.unknown().optional().describe("JSON request body for the operation");

/** Convert an OpenAPI path template into parameter names. */
export function pathParamNames(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0);
}

/** Deterministic snake_case tool name derived from an operationId. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function pathSchema(template: string): z.ZodObject<Record<string, z.ZodString>> {
  const shape: Record<string, z.ZodString> = {};
  for (const name of pathParamNames(template)) {
    shape[name] = z.string().min(1).describe(`Path parameter {${name}} of ${template}`);
  }
  return z.object(shape);
}

function inputSchemaFor(template: string): z.ZodTypeAny {
  return pathSchema(template)
    .strict()
    .extend({
      apiVersion: apiVersionSchema,
      query: querySchema,
      body: bodySchema,
    });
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

interface ParsedInput {
  apiVersion?: string;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
  [key: string]: unknown;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = inputSchemaFor(endpoint.path);
    const paramNames = pathParamNames(endpoint.path);
    return {
      name: toolName(endpoint.operationId),
      description:
        `${endpoint.method} ${endpoint.path} - ${endpoint.operationId} from the Azure Compute Management API` +
        (paramNames.length > 0 ? ` (path parameters: ${paramNames.join(", ")})` : ""),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let parsed: ParsedInput;
        try {
          parsed = schema.parse(input) as ParsedInput;
        } catch (error) {
          return errorResult(error);
        }
        const pathParams: Record<string, string> = {};
        for (const param of paramNames) {
          pathParams[param] = String(parsed[param]);
        }
        const query: Record<string, string | number | boolean> = { ...(parsed.query ?? {}) };
        if (parsed.apiVersion !== undefined) {
          query["api-version"] = parsed.apiVersion;
        }
        try {
          const data = await client.requestOperation(endpoint.method, endpoint.path, pathParams, {
            query,
            body: parsed.body,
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
