import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type Params,
} from "./client";
import { assertInputLimits, redact } from "./security";
import { dimensionsSchema, operationsListSchema, reportSchema } from "./schemas";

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

/** Semantic MCP server exposing every operation of the Cost Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cost-management-costmanagement-2018-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const idSchema = z.string().min(1).max(512);

/** Describe one path parameter of the OpenAPI template. */
function idSchemaFor(name: string): z.ZodString {
  const label = name
    .replace(/Id$/, " ID")
    .replace(/Name$/, " Name")
    .replace(/([a-z])([A-Z])/g, "$1 $2");
  return idSchema.describe(`Azure ${label.charAt(0).toUpperCase()}${label.slice(1)}`);
}

/** Extract the `{param}` names of a path template. */
function pathParams(path: string): readonly string[] {
  return [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
}

/** Build the strict input schema of one operation from its path template. */
function schemaFor(method: string, path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = idSchemaFor(name);
  }
  if (path.endsWith("/dimensions")) {
    Object.assign(shape, dimensionsSchema.shape);
  } else if (method === "POST") {
    Object.assign(shape, reportSchema.shape);
  } else {
    Object.assign(shape, operationsListSchema.shape);
  }
  return z.object(shape).strict();
}

/** snake_case tool name derived from the camelCase operation id. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Human readable summary derived from the verb and the path template. */
function descriptionFor(method: string, path: string, operationId: string): string {
  const verb = method === "POST" ? "Run" : "List";
  return `${verb} ${operationId} against ${method} ${path}.`;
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

function errorResult(error: unknown, secrets: readonly string[] = []): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: redact(`Invalid input: ${detail.join("; ")}`, secrets) }],
      isError: true,
    };
  }
  const message = redact(error instanceof Error ? error.message : "Unknown error", secrets);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  secrets: readonly string[],
  execute: (parsed: Params) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    assertInputLimits(input);
  } catch (error) {
    return errorResult(error, secrets);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error, secrets);
  }
  try {
    return textResult(await execute(parsed.data as Params));
  } catch (error) {
    return errorResult(error, secrets);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient, secrets: readonly string[] = []): readonly McpTool[] {
  const methods = client as unknown as Record<string, (params: Params) => Promise<unknown>>;
  return SDK_ENDPOINTS.map(({ method, path, operationId }) => {
    const inputSchema = schemaFor(method, path);
    return {
      name: toolName(operationId),
      description: descriptionFor(method, path, operationId),
      method,
      path,
      operationId,
      inputSchema,
      handler: (input: unknown) =>
        run(inputSchema, input, secrets, async (parsed) => {
          const invoke = methods[operationId];
          if (invoke === undefined) {
            throw new Error(`Unknown operation: ${operationId}`);
          }
          return invoke(parsed);
        }),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient, secrets: readonly string[] = []): McpServer {
  const tools = createMcpTools(client, secrets);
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
