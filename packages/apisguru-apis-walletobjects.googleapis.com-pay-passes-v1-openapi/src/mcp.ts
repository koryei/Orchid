import { z } from "zod";
import { ENDPOINTS } from "./endpoints";
import type { EndpointRow } from "./endpoints/types";
import { createClient, pathParamNames } from "./client";
import type { QueryValue, WalletObjectsClient } from "./client";

export type ToolHandler = (input: unknown, client?: WalletObjectsClient) => Promise<unknown>;

export type McpTool = {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  handler: ToolHandler;
};

export type ToolsInput = Record<string, z.ZodTypeAny>;

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

export function buildInputSchema(row: EndpointRow): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(row.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}" of ${row.path}`);
  }
  shape["query"] = z
    .record(z.string(), queryValueSchema)
    .optional()
    .describe("Optional query string parameters, e.g. issuerId, maxResults, token, fields");
  shape["body"] = z.unknown().optional().describe("Optional JSON request body");
  return z.object(shape);
}

function toPathParams(names: string[], parsed: Record<string, unknown>): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const name of names) {
    const value = parsed[name];
    if (typeof value === "number") {
      out[name] = value;
    } else if (typeof value === "string") {
      out[name] = value;
    } else if (value !== undefined && value !== null) {
      out[name] = String(value);
    }
  }
  return out;
}

function toQuery(value: unknown): Record<string, QueryValue> | undefined {
  if (value === undefined || value === null || typeof value !== "object") return undefined;
  const out: Record<string, QueryValue> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
      out[key] = raw;
    }
  }
  return out;
}

let sharedClient: WalletObjectsClient | undefined;

export function defaultClient(): WalletObjectsClient {
  if (!sharedClient) {
    const baseUrl = process.env["WALLETOBJECTS_BASE_URL"];
    const accessToken = process.env["WALLETOBJECTS_ACCESS_TOKEN"];
    const apiKey = process.env["WALLETOBJECTS_API_KEY"];
    sharedClient = createClient({
      baseUrl: baseUrl === undefined || baseUrl.length === 0 ? undefined : baseUrl,
      accessToken,
      apiKey,
    });
  }
  return sharedClient;
}

export function setDefaultClient(client: WalletObjectsClient | undefined): void {
  sharedClient = client;
}

export function buildTool(row: EndpointRow): McpTool {
  const inputSchema = buildInputSchema(row);
  const names = pathParamNames(row.path);
  const handler: ToolHandler = async (input, client) => {
    const parsed = inputSchema.parse(input === undefined ? {} : input) as Record<string, unknown>;
    return (client ?? defaultClient()).request(row.method, row.path, {
      pathParams: toPathParams(names, parsed),
      query: toQuery(parsed["query"]),
      body: parsed["body"],
    });
  };
  return {
    name: row.operationId,
    description: `${row.method} ${row.path} — ${row.operationId}`,
    method: row.method,
    path: row.path,
    inputSchema,
    handler,
  };
}

export const MCP_TOOLS: McpTool[] = ENDPOINTS.map(buildTool);

export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(
  name: string,
  input: unknown,
  client?: WalletObjectsClient
): Promise<unknown> {
  const tool = getTool(name);
  if (!tool) {
    throw new Error(`unknown MCP tool "${name}"`);
  }
  return tool.handler(input, client);
}
