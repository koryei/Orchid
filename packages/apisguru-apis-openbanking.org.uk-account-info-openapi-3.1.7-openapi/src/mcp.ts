import { z } from "zod";
import { AccountInfoClient, type RequestOptions } from "./client";
import { ENDPOINT_ROWS, pathParams } from "./endpoints";

/** A semantic MCP tool backed by one SDK operation. */
export interface MCPTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodType<Record<string, unknown>>;
  handler: (input: Record<string, unknown>) => Promise<unknown>;
}

/** Build the strict Zod input schema for one operation row. */
export function buildInputSchema(row: (typeof ENDPOINT_ROWS)[number]): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(row.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  for (const name of row.query ?? []) {
    shape[name] = z.string().datetime({ offset: true }).optional().describe(`Query filter ${name}`);
  }
  shape["headers"] = z.record(z.string()).optional().describe("Extra request headers");
  if (row.body === true) {
    shape["body"] = z.record(z.unknown()).describe("JSON request body");
  }
  return z.object(shape).strict() as unknown as z.ZodType<Record<string, unknown>>;
}

function toRequestOptions(row: (typeof ENDPOINT_ROWS)[number], input: Record<string, unknown>): RequestOptions {
  const options: RequestOptions = {};
  const params: Record<string, string> = {};
  for (const name of pathParams(row.path)) {
    params[name] = String(input[name] ?? "");
  }
  if (Object.keys(params).length > 0) {
    options.pathParams = params;
  }
  const query: Record<string, string> = {};
  for (const name of row.query ?? []) {
    const value = input[name];
    if (typeof value === "string") {
      query[name] = value;
    }
  }
  if (Object.keys(query).length > 0) {
    options.query = query;
  }
  const headers = input["headers"];
  if (typeof headers === "object" && headers !== null) {
    options.headers = headers as Record<string, string>;
  }
  if (row.body === true) {
    options.body = input["body"];
  }
  return options;
}

/** Build one MCP tool per OpenAPI operation. */
export function buildTools(client: AccountInfoClient): MCPTool[] {
  return ENDPOINT_ROWS.map((row) => ({
    name: row.operationId,
    description: `${row.summary} (${row.method} ${row.path})`,
    method: row.method,
    path: row.path,
    inputSchema: buildInputSchema(row),
    handler: (input: Record<string, unknown>) => client.request(row.method, row.path, toRequestOptions(row, input)),
  }));
}

/** The semantic MCP server surface for this API. */
export class AccountInfoMCPServer {
  readonly client: AccountInfoClient;
  readonly tools: MCPTool[];
  private readonly byName: Map<string, MCPTool>;

  constructor(client: AccountInfoClient = new AccountInfoClient()) {
    this.client = client;
    this.tools = buildTools(client);
    this.byName = new Map(this.tools.map((tool) => [tool.name, tool]));
  }

  /** Invoke a tool by name after validating its input. */
  async invoke(name: string, input: Record<string, unknown> = {}): Promise<unknown> {
    const tool = this.byName.get(name);
    if (tool === undefined) {
      throw new Error(`Unknown MCP tool ${name}`);
    }
    const parsed = tool.inputSchema.parse(input);
    return tool.handler(parsed);
  }
}

/** Tools of a default server instance, ready for MCP registration. */
export const MCP_TOOLS: MCPTool[] = new AccountInfoMCPServer().tools;
