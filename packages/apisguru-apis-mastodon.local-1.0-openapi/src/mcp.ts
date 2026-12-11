/**
 * Semantic MCP server for the Mastodon REST API.
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Schemas are bounded (length, depth, key set) so hostile arguments cannot
 * exhaust the process or pollute prototypes.
 */
import { z } from "zod";
import {
  GuardError,
  MAX_DEPTH,
  MAX_TEXT_LENGTH,
  assertSafeKey,
  assertSafePayload,
  isUnsafePathValue,
  redactSecrets,
} from "./guards";
import { ROUTES } from "./routes";
import {
  MastodonClient,
  withPath,
  type QueryParams,
  type QueryValue,
} from "./client";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown) => Promise<unknown>;
}

export interface McpToolResult {
  readonly tool: string;
  readonly content: ReadonlyArray<{ readonly type: "json"; readonly json: unknown }>;
}

const BOUNDED_TEXT = z.string().max(MAX_TEXT_LENGTH);

const queryValueSchema = z
  .union([
    BOUNDED_TEXT,
    z.number().finite(),
    z.boolean(),
    z.array(z.union([BOUNDED_TEXT, z.number().finite()])).max(64),
  ])
  .superRefine((value, ctx) => {
    const flattened = Array.isArray(value) ? value : [value];
    for (const item of flattened) {
      if (typeof item === "string" && /[\u0000-\u001f\u007f]/.test(item)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "control characters rejected" });
        return;
      }
    }
  });

const pathValueSchema = z
  .string()
  .min(1)
  .max(MAX_TEXT_LENGTH)
  .superRefine((value, ctx) => {
    if (isUnsafePathValue(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "unsafe path parameter" });
    }
  });

const bodySchema = z
  .unknown()
  .superRefine((value, ctx) => {
    try {
      assertSafePayload(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "unsafe payload",
      });
    }
  });

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

const readValue = (source: unknown, key: string): unknown => {
  const record = asRecord(source);
  if (!record) return undefined;
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
};

const readString = (source: unknown, key: string): string | undefined => {
  const value = readValue(source, key);
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return undefined;
};

const pathParamsOf = (path: string): ReadonlyArray<string> =>
  Array.from(path.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "");

const querySchemaFor = (keys: ReadonlyArray<string>): z.ZodObject<z.ZodRawShape, "strict"> => {
  const shape: z.ZodRawShape = {};
  for (const rawKey of keys) {
    const required = rawKey.startsWith("*");
    const key = assertSafeKey(required ? rawKey.slice(1) : rawKey);
    shape[key] = required ? queryValueSchema : queryValueSchema.optional();
  }
  return z.object(shape).strict();
};

const depthGuard = (value: unknown, depth = 0): boolean => {
  if (depth > MAX_DEPTH) return false;
  if (value === null || typeof value !== "object") return true;
  const entries = Array.isArray(value) ? value : Object.values(value as Record<string, unknown>);
  return entries.every((entry) => depthGuard(entry, depth + 1));
};

const inputSchemaFor = (
  pathParams: ReadonlyArray<string>,
  queryKeys: ReadonlyArray<string>,
  hasBody: boolean
): z.ZodTypeAny => {
  const shape: z.ZodRawShape = {};
  for (const key of pathParams) shape[key] = pathValueSchema;
  if (queryKeys.length > 0) shape["query"] = querySchemaFor(queryKeys).optional();
  if (hasBody) shape["body"] = bodySchema.optional();
  return z
    .object(shape)
    .strict()
    .superRefine((value, ctx) => {
      if (!depthGuard(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "argument nesting too deep" });
      }
    });
};

const readQuery = (source: unknown, keys: ReadonlyArray<string>): QueryParams | undefined => {
  if (keys.length === 0) return undefined;
  const nested = asRecord(readValue(source, "query"));
  const out: Record<string, QueryValue> = {};
  if (!nested) return out;
  for (const rawKey of keys) {
    const key = assertSafeKey(rawKey.startsWith("*") ? rawKey.slice(1) : rawKey);
    if (!Object.prototype.hasOwnProperty.call(nested, key)) continue;
    const value = nested[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = value.map((item) => (typeof item === "number" ? item : String(item)));
    }
  }
  return out;
};

interface ParsedRoute {
  readonly method: string;
  readonly path: string;
  readonly name: string;
  readonly queryKeys: ReadonlyArray<string>;
  readonly hasBody: boolean;
}

const parseRoute = (route: string): ParsedRoute => {
  const [method = "", path = "", name = "", queryCsv = "", bodyFlag = ""] = route.split("|");
  const queryKeys = queryCsv.length > 0 ? queryCsv.split(",") : [];
  return { method, path, name, queryKeys, hasBody: bodyFlag === "b" };
};

export const createMastodonMcpTools = (resolveClient: () => MastodonClient): ReadonlyArray<McpTool> =>
  ROUTES.map((route) => {
    const { method, path, name, queryKeys, hasBody } = parseRoute(route);
    const pathParams = pathParamsOf(path);
    const inputSchema = inputSchemaFor(pathParams, queryKeys, hasBody);
    const handler = async (raw: unknown): Promise<unknown> => {
      const parsed = inputSchema.safeParse(raw === undefined || raw === null ? {} : raw);
      if (!parsed.success) {
        throw new GuardError(`Invalid input for ${name}: ${parsed.error.message}`);
      }
      const input: unknown = parsed.data;
      const values: Record<string, string> = {};
      for (const key of pathParams) {
        const value = readString(input, key);
        if (value === undefined) throw new GuardError(`Missing path parameter "${key}" for ${name}`);
        values[key] = value;
      }
      const query = readQuery(input, queryKeys);
      const body = hasBody ? readValue(input, "body") : undefined;
      const client = resolveClient();
      return client.request(method, withPath(path, values), { query, body });
    };
    return {
      name,
      description: `Mastodon REST API operation: ${method} ${path}.`,
      method,
      path,
      inputSchema,
      handler,
    };
  });

let sharedClient: MastodonClient | null = null;

const resolveSharedClient = (): MastodonClient => {
  if (sharedClient === null) {
    const env = typeof process === "undefined" ? undefined : process.env;
    sharedClient = new MastodonClient({
      baseUrl: env?.MASTODON_BASE_URL ?? "https://mastodon.social",
      accessToken: env?.MASTODON_ACCESS_TOKEN,
    });
  }
  return sharedClient;
};

export const MCP_TOOLS: ReadonlyArray<McpTool> = createMastodonMcpTools(resolveSharedClient);

export const MCP_TOOL_NAMES: ReadonlyArray<string> = MCP_TOOLS.map((tool) => tool.name);

export const findMcpTool = (name: string): McpTool | undefined =>
  MCP_TOOLS.find((tool) => tool.name === name);

export const callMcpTool = async (name: string, args: unknown): Promise<McpToolResult> => {
  const tool = findMcpTool(name);
  if (!tool) throw new GuardError("Unknown MCP tool requested");
  const json = await tool.handler(args);
  return { tool: tool.name, content: [{ type: "json", json }] };
};

export const MCP_SERVER_INFO = {
  name: "mastodon-mcp",
  version: "1.0.0",
  description: "Semantic MCP server exposing every Mastodon REST API operation as a strict Zod tool.",
} as const;

export { redactSecrets };
