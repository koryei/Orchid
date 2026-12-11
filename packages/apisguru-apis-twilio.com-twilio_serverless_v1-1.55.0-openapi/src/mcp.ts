import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type EndpointSpec } from "./client";
import { assertSafeMcpInput, redactAuthPatterns, safeRecord } from "./guards";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Twilio Serverless API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";
const SEGMENT_PATTERN = /^[^/\\\u0000-\u001f\u007f]+$/;

const SID = z
  .string()
  .min(1)
  .max(128)
  .regex(SEGMENT_PATTERN, "Must be a single URL path segment")
  .refine((value) => value !== "." && value !== "..", "Dot segments are not allowed");

const SHORT_TEXT = z.string().min(1).max(255);
const OPTIONAL_TEXT = z.string().min(1).max(450);

const PAGE_SHAPE: Record<string, z.ZodTypeAny> = {
  PageSize: z.number().int().min(1).max(1000).optional(),
  Page: z.number().int().min(0).optional(),
  PageToken: z.string().min(1).max(1024).optional(),
};

/** Extra (non-path) input fields for the operations that accept them. */
const EXTRA: Readonly<Record<string, Record<string, z.ZodTypeAny>>> = {
  ListService: PAGE_SHAPE,
  CreateService: {
    UniqueName: z.string().min(1).max(50),
    FriendlyName: SHORT_TEXT,
    IncludeCredentials: z.boolean().optional(),
    UiEditable: z.boolean().optional(),
  },
  ListAsset: PAGE_SHAPE,
  CreateAsset: { FriendlyName: SHORT_TEXT },
  ListAssetVersion: PAGE_SHAPE,
  UpdateAsset: { FriendlyName: SHORT_TEXT },
  ListBuild: PAGE_SHAPE,
  CreateBuild: {
    AssetVersions: z.array(z.string().min(1).max(128)).max(200).optional(),
    Dependencies: z.string().max(4096).optional(),
    FunctionVersions: z.array(z.string().min(1).max(128)).max(200).optional(),
    Runtime: z.string().max(64).optional(),
  },
  ListEnvironment: PAGE_SHAPE,
  CreateEnvironment: {
    UniqueName: z.string().min(1).max(100),
    DomainSuffix: z.string().min(1).max(16).optional(),
  },
  ListDeployment: PAGE_SHAPE,
  CreateDeployment: { BuildSid: z.string().min(1).max(128).optional() },
  ListLog: {
    FunctionSid: z.string().min(1).max(128).optional(),
    StartDate: z.string().min(1).max(64).optional(),
    EndDate: z.string().min(1).max(64).optional(),
    ...PAGE_SHAPE,
  },
  ListVariable: PAGE_SHAPE,
  CreateVariable: { Key: z.string().min(1).max(128), Value: OPTIONAL_TEXT },
  UpdateVariable: { Key: z.string().min(1).max(128).optional(), Value: OPTIONAL_TEXT.optional() },
  ListFunction: PAGE_SHAPE,
  CreateFunction: { FriendlyName: SHORT_TEXT },
  ListFunctionVersion: PAGE_SHAPE,
  UpdateFunction: { FriendlyName: SHORT_TEXT },
  UpdateService: {
    FriendlyName: SHORT_TEXT.optional(),
    IncludeCredentials: z.boolean().optional(),
    UiEditable: z.boolean().optional(),
  },
};

function snake(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function camel(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

function pathParams(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactAuthPatterns(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function str(values: Record<string, unknown>, key: string): string {
  const value = values[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required string parameter: ${key}`);
  }
  return value;
}

function buildSchema(params: readonly string[], extra: Record<string, z.ZodTypeAny>): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = Object.create(null) as Record<string, z.ZodTypeAny>;
  for (const name of params) {
    shape[name] = SID.describe(`Path parameter ${name}`);
  }
  for (const [key, value] of Object.entries(extra)) {
    shape[key] = value;
  }
  return z.object(shape).strict();
}

function pick(values: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of keys) {
    if (values[key] !== undefined) {
      out[key] = values[key];
    }
  }
  return out;
}

type CallFn = (...args: unknown[]) => Promise<unknown>;

function makeTool(entry: EndpointSpec, client: OrchidClient): McpTool {
  const params = pathParams(entry.path);
  const extra = EXTRA[entry.operationId] ?? {};
  const extraKeys = Object.keys(extra);
  const schema = buildSchema(params, extra);
  const table = client as unknown as Record<string, CallFn | undefined>;
  const call: CallFn = table[camel(entry.operationId)] ?? (() => Promise.resolve(undefined));
  return {
    name: snake(entry.operationId),
    description: `${entry.operationId}: ${entry.method} ${entry.path}`,
    method: entry.method,
    path: entry.path,
    operationId: entry.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: Record<string, unknown>;
      try {
        assertSafeMcpInput(input);
        parsed = schema.parse(input) as Record<string, unknown>;
      } catch (error) {
        return errorResult(error);
      }
      try {
        const args: unknown[] = params.map((name) => str(parsed, name));
        if (extraKeys.length > 0 || entry.method !== "DELETE") {
          args.push(pick(parsed, extraKeys));
        }
        return textResult(await call(...args));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((entry) => makeTool(entry, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const registry = safeRecord(Object.fromEntries(tools.map((tool) => [tool.name, tool])));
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
      const tool = registry[name];
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Default SDK client backing the exported MCP instances. */
const DEFAULT_CLIENT = new OrchidClient();

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(DEFAULT_CLIENT);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(DEFAULT_CLIENT);
