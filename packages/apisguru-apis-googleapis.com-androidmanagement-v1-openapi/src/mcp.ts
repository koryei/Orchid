import { z } from "zod";
import { ApiError, OrchidClient, redactSecrets, type ClientOptions } from "./client";
import { ROUTES, type Route } from "./endpoints/routes";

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

/** Semantic MCP server exposing every operation of the Android Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-androidmanagement-v1-openapi";
const SERVER_VERSION = "0.1.0";

const MAX_NAME_LENGTH = 1024;
const MAX_TOKEN_LENGTH = 4096;
const MAX_BODY_DEPTH = 16;
const MAX_BODY_KEYS = 2048;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set<string>(["__proto__", "prototype", "constructor"]);

/** True when a resource name contains a traversal or control-character segment. */
function isUnsafeResourceName(value: string): boolean {
  if (/[\u0000-\u001f\u007f\\]/.test(value)) {
    return true;
  }
  return value.split("/").some((segment) => {
    const decoded = segment.replace(/%2e/gi, ".").replace(/%2f/gi, "/").replace(/%5c/gi, "\\");
    return decoded === "" || decoded === "." || decoded === ".." || /[\\/]/.test(decoded);
  });
}

/** Maximum nesting depth of a JSON-like value, measured iteratively. */
function measureDepth(value: unknown): number {
  let max = 0;
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }
    if (current.depth > max) {
      max = current.depth;
    }
    if (current.node === null || typeof current.node !== "object") {
      continue;
    }
    if (Array.isArray(current.node)) {
      for (const item of current.node) {
        stack.push({ node: item, depth: current.depth + 1 });
      }
    } else {
      for (const entry of Object.values(current.node as Record<string, unknown>)) {
        stack.push({ node: entry, depth: current.depth + 1 });
      }
    }
  }
  return max;
}

/** Count keys and detect prototype-polluting property names. */
function inspectObject(root: unknown): { keys: number; polluted: boolean } {
  let keys = 0;
  let polluted = false;
  const seen = new Set<object>();
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (seen.has(node as object)) {
      continue;
    }
    seen.add(node as object);
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push(item);
      }
      continue;
    }
    for (const key of Object.keys(node as Record<string, unknown>)) {
      keys += 1;
      if (FORBIDDEN_KEYS.has(key)) {
        polluted = true;
      }
      stack.push((node as Record<string, unknown>)[key]);
    }
  }
  return { keys, polluted };
}

const nameField = z
  .string()
  .min(1)
  .max(MAX_NAME_LENGTH)
  .refine((value) => !isUnsafeResourceName(value), { message: "Resource name contains an unsafe path segment" })
  .describe("Resource name, for example enterprises/{enterpriseId}/devices/{deviceId}");

const jsonObject = z
  .preprocess((raw) => {
    const { keys, polluted } = inspectObject(raw);
    if (polluted) {
      throw new Error("Prototype-polluting key rejected");
    }
    if (keys > MAX_BODY_KEYS) {
      throw new Error("Payload contains too many keys");
    }
    if (measureDepth(raw) > MAX_BODY_DEPTH) {
      throw new Error("Payload nesting depth exceeded");
    }
    return raw;
  }, z.record(z.unknown()))
  .describe("JSON request body");

/** Query parameters accepted by the Google API surface, shared by every tool. */
const queryFields: Record<string, z.ZodTypeAny> = {
  pageSize: z.number().int().positive().max(1000).optional().describe("Maximum number of results to return"),
  pageToken: z.string().min(1).max(MAX_TOKEN_LENGTH).optional().describe("Token identifying the next page of results"),
  filter: z.string().max(1024).optional().describe("The standard list filter"),
  fields: z.string().max(1024).optional().describe("Selector specifying which fields to include"),
  quotaUser: z.string().max(256).optional().describe("Opaque quota identifier for the calling user"),
  projectId: z.string().min(1).max(256).optional().describe("Cloud project ID that owns the enterprise"),
  view: z.enum(["ENTERPRISE_VIEW_UNSPECIFIED", "BASIC"]).optional().describe("Which Enterprise fields to return"),
  updateMask: z.string().max(1024).optional().describe("Field mask of the fields to update"),
  agreementAccepted: z.boolean().optional().describe("Whether the admin accepted the managed Google Play agreement"),
  enterpriseToken: z.string().min(1).max(MAX_TOKEN_LENGTH).optional().describe("Enterprise token from the callback URL"),
  signupUrlName: z.string().min(1).max(MAX_NAME_LENGTH).optional().describe("Name of the SignupUrl used to sign up"),
  callbackUrl: z.string().max(2048).optional().describe("URL the admin is redirected to after signup"),
  wipeDataFlags: z
    .array(z.enum(["WIPE_DATA_FLAG_UNSPECIFIED", "PRESERVE_RESET_PROTECTION_DATA", "WIPE_EXTERNAL_STORAGE"]))
    .max(3)
    .optional()
    .describe("Flags controlling the device wiping behavior"),
  wipeReasonMessage: z.string().max(200).optional().describe("Short message shown to the user before wiping"),
};

/** Build a strict Zod schema from the path parameters of a route template. */
function toolSchema(path: string, hasBody: boolean): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { ...queryFields };
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    shape[match[1] as string] = nameField;
  }
  if (hasBody) {
    shape.body = jsonObject;
  }
  return z.object(shape).strict();
}

/** `enterprisesList` becomes `enterprises_list`. */
function snake(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safeMessage = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safeMessage}` : safeMessage }],
    isError: true,
  };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: Record<string, unknown>;
  try {
    parsed = schema.parse(input) as Record<string, unknown>;
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

type Invoke = (...args: unknown[]) => Promise<unknown>;

/** Build one MCP tool from a route-table row. */
function makeTool(client: OrchidClient, route: Route): McpTool {
  const [routeName, method, path, operationId, hasBody] = route;
  const schema = toolSchema(path, hasBody === 1);
  const param = /\{(\w+)\}/.exec(path)?.[1];
  const invoke = (client as unknown as Record<string, Invoke>)[routeName] as Invoke;
  return {
    name: snake(routeName),
    description: `${operationId.replace(/^androidmanagement\./, "")} - ${method} ${path}.`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const query: Record<string, unknown> = { ...parsed };
        const args: unknown[] = [];
        if (param !== undefined) {
          args.push(query[param]);
          delete query[param];
        }
        if (hasBody === 1) {
          args.push(query.body);
          delete query.body;
        }
        args.push(query);
        return invoke(...args);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map((route) => makeTool(client, route));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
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
