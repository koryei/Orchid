import { z } from "zod";
import { ApiError, DriveClient, ENDPOINT_QUERY_PARAMS, SDK_ENDPOINTS } from "./client";
import {
  MAX_JSON_DEPTH,
  MAX_VALUE_LENGTH,
  assertSafeHeaderValue,
  assertSafeJson,
  assertSafeQueryKey,
  redactSecrets,
} from "./harden";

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

/** Semantic MCP server exposing every operation of the Google Drive API v3. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-drive-v3-openapi";
const SERVER_VERSION = "0.0.1";

const BOOLEAN_PARAMS = new Set<string>([
  "includeCorpusRemovals",
  "includeItemsFromAllDrives",
  "includeRemoved",
  "includeTeamDriveItems",
  "restrictToMyDrive",
  "supportsAllDrives",
  "supportsTeamDrives",
  "prettyPrint",
  "useDomainAdminAccess",
  "allowItemDeletion",
  "ignoreDefaultVisibility",
  "keepRevisionForever",
  "useContentAsIndexableText",
  "acknowledgeAbuse",
  "includeDeleted",
  "enforceSingleParent",
  "moveToNewOwnersRoot",
  "sendNotificationEmail",
  "transferOwnership",
  "removeExpiration",
]);

const INTEGER_PARAMS = new Set<string>(["pageSize", "maxResults", "count"]);

/** Query parameters the OpenAPI document marks as `required`, per operation. */
const REQUIRED_QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = {
  "GET /changes": ["pageToken"],
  "POST /changes/watch": ["pageToken"],
  "POST /drives": ["requestId"],
  "POST /teamdrives": ["requestId"],
  "GET /files/{fileId}/export": ["mimeType"],
};

const BODY_METHODS = new Set<string>(["POST", "PUT", "PATCH", "DELETE"]);

const MAX_PAGE_SIZE = 1000;

const CONTROL_CHARS = /[\u0000\r\n]/;

/** Bounded string schema: no control characters, no NUL, bounded length. */
function safeString(required: boolean): z.ZodTypeAny {
  const sized = required ? z.string().min(1).max(MAX_VALUE_LENGTH) : z.string().max(MAX_VALUE_LENGTH);
  const bounded = sized.refine((value) => !CONTROL_CHARS.test(value), {
    message: "control characters are not allowed",
  });
  return required ? bounded : bounded.optional();
}

function paramSchema(name: string, required: boolean): z.ZodTypeAny {
  if (BOOLEAN_PARAMS.has(name)) {
    return z.boolean().optional();
  }
  if (INTEGER_PARAMS.has(name)) {
    return z.number().int().nonnegative().max(MAX_PAGE_SIZE).optional();
  }
  return safeString(required);
}

function pathParamNames(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
}

function toolNameFor(operationId: string): string {
  return operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function isSafePlainObject(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  try {
    assertSafeJson(value);
    return true;
  } catch {
    return false;
  }
}

/** Bounded, prototype-pollution-safe JSON object schema for request bodies. */
const BODY_SCHEMA: z.ZodTypeAny = z
  .unknown()
  .refine(isSafePlainObject, {
    message: `body must be a plain object, prototype-pollution free and at most ${MAX_JSON_DEPTH} levels deep`,
  })
  .optional();

function buildSchema(method: string, template: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(template)) {
    shape[name] = z
      .string()
      .min(1)
      .max(MAX_VALUE_LENGTH)
      .refine((value) => !CONTROL_CHARS.test(value), {
        message: "control characters are not allowed",
      })
      .describe(`Path parameter ${name}`);
  }
  const key = `${method} ${template}`;
  const required = new Set(REQUIRED_QUERY_PARAMS[key] ?? []);
  for (const propName of ENDPOINT_QUERY_PARAMS[key] ?? []) {
    assertSafeQueryKey(propName);
    shape[propName] = paramSchema(propName, required.has(propName)).describe(
      `Query parameter ${propName}`
    );
  }
  if (BODY_METHODS.has(method)) {
    shape.body = BODY_SCHEMA.describe("JSON request body");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  return {
    content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }],
  };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const flattened = raw.replace(/[\r\n]+/g, " ");
  const message = redactSecrets(assertSafeHeaderValue("error", flattened));
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DriveClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const method = endpoint.method.toUpperCase();
    const template = endpoint.path;
    const schema = buildSchema(method, template);
    const pathNames = pathParamNames(template);
    const queryNames = ENDPOINT_QUERY_PARAMS[`${method} ${template}`] ?? [];
    return {
      name: toolNameFor(endpoint.operationId),
      description: `${method} ${template} — Google Drive API v3 operation ${endpoint.operationId}.`,
      method,
      path: template,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data as Record<string, unknown>;
        const pathParams: Record<string, string> = {};
        for (const name of pathNames) {
          pathParams[name] = String(values[name]);
        }
        const query: Record<string, unknown> = {};
        for (const name of queryNames) {
          if (values[name] !== undefined) {
            query[name] = values[name];
          }
        }
        try {
          const result = await client.request(method, template, {
            pathParams,
            query,
            body: values.body,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DriveClient): McpServer {
  const tools = createMcpTools(client);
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
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DriveClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DriveClient());
