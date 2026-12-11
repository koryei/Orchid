/**
 * Semantic MCP server for the AWS AppSync API (2017-07-25).
 *
 * Tools are built from the SDK route table: every operation gets a strict Zod
 * input schema generated from its path parameters plus the documented query
 * and body fields, and a handler that dispatches through the SDK client.
 */
import { z } from "zod";
import { AppSyncClient, type JsonObject, type QueryParams } from "./client";
import { assertSafeInput, defineOwn } from "./guard";
import { SDK_ENDPOINTS, pathParams, queryParams } from "./routes";

/** One MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AppSyncClient) => Promise<unknown>;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AppSyncClient;
}

type Field = z.ZodTypeAny;

const txt = (max = 65536): Field => z.string().min(1).max(max);
const page = (): Field => z.string().min(1).max(65536).optional();
const limit = (): Field => z.number().int().min(0).max(25).optional();
const format = (): Field => z.enum(["SDL", "JSON"]);

/** Fields keyed by the path parameter name they fill. */
const PATH_FIELDS: Record<string, Field> = {
  apiId: z.string().min(1).max(255).describe("The GraphQL API ID."),
  typeName: txt(),
  fieldName: txt(),
  functionId: txt(),
  domainName: txt(253),
  name: txt(),
  id: txt(),
  associationId: txt(),
  sourceApiIdentifier: txt(),
  mergedApiIdentifier: txt(),
  resourceArn: txt(2048),
};

/** Extra query-string fields per operation id. */
const QUERY_FIELDS: Record<string, Record<string, () => Field>> = {
  ListApiKeys: { nextToken: page, maxResults: limit },
  ListDataSources: { nextToken: page, maxResults: limit },
  ListDomainNames: { nextToken: page, maxResults: limit },
  ListFunctions: { nextToken: page, maxResults: limit },
  ListGraphqlApis: {
    nextToken: page,
    maxResults: limit,
    apiType: () => z.enum(["GRAPHQL", "MERGED"]).optional(),
    owner: () => z.enum(["CURRENT_ACCOUNT", "OTHER_ACCOUNTS"]).optional(),
  },
  ListResolvers: { nextToken: page, maxResults: limit },
  ListResolversByFunction: { nextToken: page, maxResults: limit },
  ListSourceApiAssociations: { nextToken: page, maxResults: limit },
  ListTypes: { nextToken: page, maxResults: limit, format },
  ListTypesByAssociation: { nextToken: page, maxResults: limit, format },
  GetIntrospectionSchema: { format, includeDirectives: () => z.boolean().optional() },
  GetType: { format },
  UntagResource: { tagKeys: () => z.array(z.string().min(1).max(128)).min(1).max(50) },
};

/** Required body fields per operation id that callers rely on. */
const BODY_FIELDS: Record<string, Record<string, () => Field>> = {
  CreateGraphqlApi: { name: () => txt(), authenticationType: () => txt() },
  UpdateApiCache: { ttl: () => z.number().int(), apiCachingBehavior: () => txt(), type: () => txt() },
};

function schemaShape(operationId: string, path: string): Record<string, Field> {
  const shape: Record<string, Field> = {};
  for (const key of pathParams(path)) {
    shape[key] = PATH_FIELDS[key] ?? txt();
  }
  const extras = QUERY_FIELDS[operationId] ?? {};
  for (const marker of queryParams(path)) {
    shape[marker] = extras[marker]?.() ?? txt();
  }
  for (const [key, make] of Object.entries(extras)) {
    shape[key] ??= make();
  }
  for (const [key, make] of Object.entries(BODY_FIELDS[operationId] ?? {})) {
    shape[key] = make();
  }
  return shape;
}

let sharedClient: AppSyncClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AppSyncClient {
  if (sharedClient === null) {
    sharedClient = new AppSyncClient();
  }
  return sharedClient;
}

/** Builds one tool from one route-table row. */
function buildTool(method: string, path: string, operationId: string): McpTool {
  const inputSchema = z.object(schemaShape(operationId, path)).strict();
  const pathKeys = pathParams(path);
  const queryKeys = queryParams(path);
  const readOnly = method === "GET" || method === "DELETE";
  return {
    name: operationId,
    description: `${operationId}: ${method} ${path} on the AWS AppSync API.`,
    method,
    path,
    inputSchema,
    handler: (input: unknown, client?: AppSyncClient): Promise<unknown> => {
      assertSafeInput(input);
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const params: Record<string, string> = {};
      for (const key of pathKeys) {
        defineOwn(params, key, String(parsed[key]));
      }
      const query: QueryParams = {};
      for (const key of queryKeys) {
        defineOwn(query, key, parsed[key] as QueryParams[string]);
      }
      const body: JsonObject = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (pathKeys.includes(key) || queryKeys.includes(key) || value === undefined) {
          continue;
        }
        if (readOnly) {
          defineOwn(query, key, value as QueryParams[string]);
        } else {
          defineOwn(body, key, value);
        }
      }
      const args: { params: Record<string, string>; query: QueryParams; body?: JsonObject } = {
        params,
        query,
      };
      if (!readOnly) {
        args.body = body;
      }
      return (client ?? getSharedClient()).call(operationId, args);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((spec) =>
  buildTool(spec.method, spec.path, spec.operationId)
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AppSyncClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
