import { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import { ENDPOINT_TABLE, pathParams, toolName, type EndpointRow } from "./endpoints";
import type { McpTool, McpToolResult } from "./mcp";

/** Parsed tool input: path parameters plus the optional query/body/signal fields. */
interface ToolArgs {
  readonly query?: Record<string, string | number | boolean>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly [key: string]: unknown;
}

/** Input schema generated from a table row: path params plus a free-form query/body bag. */
export function schemaFor(row: EndpointRow): z.ZodObject<z.ZodRawShape> {
  const [method, template] = row;
  const shape: z.ZodRawShape = {};
  for (const name of pathParams(template)) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}"`);
  }
  shape.query = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query-string parameters of the operation");
  if (method !== "GET" && method !== "DELETE" && method !== "HEAD") {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  shape.signal = z
    .custom<AbortSignal>((value) => typeof value === "object" && value !== null)
    .optional()
    .describe("AbortSignal cancelling the request");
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

/** Build the MCP tool catalogue bound to a specific SDK client (one tool per table row). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row: EndpointRow): McpTool => {
    const [method, path, operationId] = row;
    const inputSchema = schemaFor(row);
    return {
      name: toolName(operationId),
      description: `${method} ${path} — ${operationId} from the Radio & Music Services API.`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const args = parsed.data as ToolArgs;
        const pathValues: Record<string, string> = {};
        for (const name of pathParams(path)) {
          pathValues[name] = String(args[name] ?? "");
        }
        try {
          const data = await client.request(method, path, {
            path: pathValues,
            query: args.query,
            body: args.body,
            signal: args.signal,
          });
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}
