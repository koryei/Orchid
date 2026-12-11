import { z } from "zod";
import { ENDPOINT_TABLE } from "./endpoints/index";
import { parseParams } from "./endpoints/types";
import type { EndpointRow, ParamKind } from "./endpoints/types";
import { WalletObjectsClient } from "./client";
import type { SDKConfig } from "./client";

export interface MCPTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType;
  handler: (input: unknown, client: WalletObjectsClient) => Promise<unknown>;
}

function sanitize(value: string): string {
  return value
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

export function toolName(method: string, path: string): string {
  return `${method.toLowerCase()}_${sanitize(path)}`;
}

function paramSchema(kind: ParamKind): z.ZodTypeAny {
  return kind === "p" ? z.string().min(1) : z.string().optional();
}

export function buildInputSchema(row: EndpointRow): z.ZodType {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of parseParams(row[3])) {
    shape[param.name] = paramSchema(param.kind);
  }
  if (row[0] !== "GET") shape.body = z.unknown().optional();
  shape.headers = z.record(z.string()).optional();
  return z.object(shape);
}

export function buildTool(row: EndpointRow): MCPTool {
  const [method, path, operationId] = row;
  const params = parseParams(row[3]);
  const inputSchema = buildInputSchema(row);
  return {
    name: toolName(method, path),
    description: `${method} ${path} (${operationId})`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown, client: WalletObjectsClient) => {
      const parsed = inputSchema.parse(input ?? {}) as Record<string, unknown>;
      const pathParams: Record<string, string | number> = {};
      const query: Record<string, string> = {};
      for (const param of params) {
        const value = parsed[param.name];
        if (value === undefined || value === "") continue;
        if (param.kind === "p") pathParams[param.name] = String(value);
        else query[param.name] = String(value);
      }
      const headers = parsed.headers as Record<string, string> | undefined;
      return client.request(method, path, { pathParams, query, headers, body: parsed.body });
    },
  };
}

export const MCP_TOOLS: MCPTool[] = ENDPOINT_TABLE.map((row) => buildTool(row));

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(
  name: string,
  input: unknown,
  config: SDKConfig = {}
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`unknown MCP tool: ${name}`);
  return tool.handler(input, new WalletObjectsClient(config));
}

export const MCP_SERVER_INFO = {
  name: "walletobjects-mcp",
  version: "1.0.0",
  description: "Semantic MCP server for the Google Wallet Objects API (v1).",
} as const;
