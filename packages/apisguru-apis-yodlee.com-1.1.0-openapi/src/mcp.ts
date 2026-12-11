/**
 * Semantic MCP (Model Context Protocol) server surface for the Yodlee Core APIs.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link YodleeClient}.
 * Tools and schemas are generated from the SDK endpoint table.
 */
import { z } from "zod";
import { SDK_ENDPOINTS, YodleeClient } from "./client";
import type { Query, QueryValue, RequestOptions } from "./client";
import { DANGEROUS_KEYS, MAX_DEPTH, MAX_STRING, depthOf } from "./security";

/** A single MCP tool exposing one Yodlee operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: YodleeClient) => Promise<unknown>;
}

const str = z.string().max(MAX_STRING);
const num = z.number().int().finite();
const bool = z.boolean();

/** Query parameters accepted by at least one Yodlee operation. */
const QUERY_FIELDS: Record<string, z.ZodTypeAny> = {
  Keyword: str.optional(),
  accountId: str.optional(),
  accountIds: str.optional(),
  action: str.optional(),
  appIds: str.optional(),
  "assetClassification.classificationType": str.optional(),
  baseType: str.optional(),
  capability: str.optional(),
  categoryId: str.optional(),
  categoryType: str.optional(),
  classificationType: str.optional(),
  classificationValue: str.optional(),
  container: str.optional(),
  "dataset$filter": str.optional(),
  detailCategoryId: str.optional(),
  docType: str.optional(),
  eventName: str.optional(),
  fromDate: str.optional(),
  fullAccountNumberFields: str.optional(),
  groupBy: str.optional(),
  highLevelCategoryId: str.optional(),
  holdingId: str.optional(),
  include: str.optional(),
  includeCF: bool.optional(),
  includeUserCategory: bool.optional(),
  institutionId: num.optional(),
  interval: str.optional(),
  isLatest: str.optional(),
  keyword: str.optional(),
  name: str.optional(),
  priority: str.optional(),
  providerAccountId: str.optional(),
  providerAccountIds: str.optional(),
  providerId: str.optional(),
  providerIds: str.optional(),
  requestId: str.optional(),
  skip: num.optional(),
  status: str.optional(),
  toDate: str.optional(),
  top: num.optional(),
  type: str.optional(),
  verificationType: str.optional(),
};

/** Request payload fields accepted by at least one Yodlee operation. */
const BODY_FIELDS: Record<string, z.ZodTypeAny> = {
  account: z.unknown().optional(),
  body: z.unknown().optional(),
  category: z.unknown().optional(),
  clientId: str.optional(),
  issuer: str.optional(),
  loginName: str.optional(),
  preferences: z.unknown().optional(),
  publicKey: str.optional(),
  ruleParam: z.unknown().optional(),
  samlResponse: str.optional(),
  secret: str.optional(),
  source: str.optional(),
  transaction: z.unknown().optional(),
  user: z.unknown().optional(),
  verification: z.unknown().optional(),
  verificationParam: z.unknown().optional(),
};

const QUERY_KEYS = new Set(Object.keys(QUERY_FIELDS));
const FORM_OPS = new Set(["generateAccessToken", "samlLogin"]);

/** Path parameter schema: bounded scalar that cannot traverse or inject. */
const pathParam = z
  .union([num, z.string().min(1).max(256)])
  .refine((value) => !/[\/\\%?#\r\n]/.test(String(value)) && !String(value).includes(".."), {
    message: "Path parameter must not contain traversal or control characters",
  });

function pathKeys(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
}

function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function schemaFor(path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { ...QUERY_FIELDS, ...BODY_FIELDS };
  for (const key of pathKeys(path)) {
    shape[key] = pathParam;
  }
  return z
    .object(shape)
    .strict()
    .refine((value) => depthOf(value) <= MAX_DEPTH, { message: "Payload nesting is too deep" });
}

function handlerFor(
  operationId: string,
  method: string,
  path: string
): (args: unknown, client: YodleeClient) => Promise<unknown> {
  const keys = pathKeys(path);
  return async (args: unknown, client: YodleeClient): Promise<unknown> => {
    const input = (args ?? {}) as Record<string, unknown>;
    const pathParams: Record<string, string | number> = Object.create(null);
    for (const key of keys) {
      pathParams[key] = input[key] as string | number;
    }
    const query: Query = Object.create(null);
    const body: Record<string, unknown> = Object.create(null);
    for (const [key, value] of Object.entries(input)) {
      if (value === undefined || keys.includes(key) || DANGEROUS_KEYS.has(key)) {
        continue;
      }
      if (QUERY_KEYS.has(key)) {
        query[key] = value as QueryValue;
      } else {
        body[key] = value;
      }
    }
    if (operationId === "runTransactionCategorizationRule" && query.action === undefined) {
      query.action = "run";
    }
    const opts: RequestOptions = { pathParams };
    if (Object.keys(query).length > 0) {
      opts.query = query;
    }
    if (Object.keys(body).length > 0) {
      opts.body = body;
      if (FORM_OPS.has(operationId)) {
        opts.form = true;
      }
    }
    return client.request(method, path, opts);
  };
}

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((endpoint) => ({
  name: toolName(endpoint.operationId),
  description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
  method: endpoint.method,
  path: endpoint.path,
  inputSchema: schemaFor(endpoint.path),
  handler: handlerFor(endpoint.operationId, endpoint.method, endpoint.path),
}));

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: YodleeClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = tool.inputSchema.safeParse(args);
  if (!parsed.success) {
    throw new Error(`Invalid arguments for MCP tool: ${name}`);
  }
  return tool.handler(parsed.data, client);
}
