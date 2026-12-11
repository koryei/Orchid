import { z } from "zod";
import { ENDPOINTS, pathParamsOf, type EndpointRow } from "./endpoints/table";
import { VirtualWanClient, SDK_ENDPOINTS, type RequestOptions } from "./client";

export interface ToolTextContent {
  type: "text";
  text: string;
}

export interface ToolResult {
  content: ToolTextContent[];
  isError?: boolean;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<Record<string, unknown>>;
  handler: (input: Record<string, unknown>) => Promise<ToolResult>;
}

export interface McpServerOptions {
  client?: VirtualWanClient;
}

function buildInputSchema(row: EndpointRow): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamsOf(row[1])) shape[name] = z.string().min(1);
  shape["query"] = z.record(z.string()).optional();
  shape["body"] = z.unknown().optional();
  shape["headers"] = z.record(z.string()).optional();
  return z.object(shape) as unknown as z.ZodType<Record<string, unknown>>;
}

function textResult(text: string, isError = false): ToolResult {
  const result: ToolResult = { content: [{ type: "text", text }] };
  if (isError) result.isError = true;
  return result;
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function buildTool(client: VirtualWanClient, row: EndpointRow): McpTool {
  const [method, path, operationId, summary] = row;
  const paramNames = pathParamsOf(path);
  const inputSchema = buildInputSchema(row);
  const description =
    paramNames.length > 0
      ? `${summary} (${method} ${path}; path parameters: ${paramNames.join(", ")})`
      : `${summary} (${method} ${path})`;

  const handler = async (input: Record<string, unknown>): Promise<ToolResult> => {
    const parsed = inputSchema.safeParse(input);
    if (!parsed.success) return textResult(`invalid input: ${parsed.error.message}`, true);
    const data = parsed.data;
    const pathParams: Record<string, string> = {};
    for (const name of paramNames) pathParams[name] = String(data[name] ?? "");
    const query = (data["query"] ?? {}) as Record<string, string>;
    const headers = (data["headers"] ?? {}) as Record<string, string>;
    const options: RequestOptions = { pathParams, query, headers };
    if (data["body"] !== undefined) options.body = data["body"];
    try {
      const payload = await client.json<unknown>(method, path, options);
      return textResult(JSON.stringify(payload ?? null));
    } catch (err) {
      return textResult(errorText(err), true);
    }
  };

  return { name: operationId, description, method, path, operationId, inputSchema, handler };
}

/** Every OpenAPI operation exposed as an MCP tool with a strict Zod input schema and a real handler. */
export function createMcpTools(options: McpServerOptions = {}): McpTool[] {
  const client = options.client ?? new VirtualWanClient();
  return ENDPOINTS.map((row) => buildTool(client, row));
}

export const MCP_TOOLS: McpTool[] = createMcpTools();

export const MCP_TOOL_NAMES: string[] = MCP_TOOLS.map((tool) => tool.name);

export { SDK_ENDPOINTS };
