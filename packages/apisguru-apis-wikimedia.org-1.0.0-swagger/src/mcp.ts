import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";
import { MAX_PARAM_LENGTH, assertSafeInput } from "./security";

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

/** Semantic MCP server exposing every operation of the Wikimedia REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-wikimedia.org-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const SEGMENT = /\{([^}]+)\}/g;
/** Bounded string: rejects empty values and anything long enough to be a payload bomb. */
const str = z.string().min(1).max(MAX_PARAM_LENGTH);
/** Bounded free text for form bodies, which legitimately carry larger documents. */
const text = z.string().max(100_000);

/** Schema fragments keyed by camelCased parameter name. */
const BASE: Record<string, z.ZodTypeAny> = {
  project: str.describe("Wikimedia project, e.g. en.wikipedia, commons.wikimedia or all-projects"),
  editorType: z.enum(["all-editor-types", "anonymous", "group-bot", "name-bot", "user"]).describe("Editor type filter"),
  pageType: z.enum(["all-page-types", "content", "non-content"]).describe("Page type filter"),
  activityLevel: z
    .enum(["all-activity-levels", "1..4-edits", "5..24-edits", "25..99-edits", "100..-edits"])
    .describe("Activity level filter"),
  granularity: z.enum(["daily", "monthly"]).describe("Time unit of the response data"),
  start: str.describe("First date/timestamp to include (YYYYMMDD or YYYYMMDDHH)"),
  end: str.describe("Last date/timestamp to include (YYYYMMDD or YYYYMMDDHH)"),
  pageTitle: str.describe("Page title prefixed with its canonical namespace"),
  year: str.describe("Year in YYYY format"),
  month: str.describe("Month in MM format"),
  day: str.describe("Day in DD format, or all-days for a monthly value"),
  accessSite: z.enum(["all-sites", "desktop-site", "mobile-site"]).describe("Accessed site filter"),
  access: z.enum(["all-access", "desktop", "mobile-app", "mobile-web"]).describe("Access method filter"),
  agent: z.enum(["all-agents", "user", "spider", "bot"]).describe("Agent type filter"),
  article: str.describe("Article title with spaces replaced by underscores"),
  from: str.describe("Source language code"),
  to: str.describe("Target language code"),
  fromLang: str.describe("Source language code"),
  toLang: str.describe("Target language code"),
  word: str.describe("Word to look up"),
  type: z.enum(["tex", "inline-tex", "chem"]).describe("Input type of the formula"),
  hash: str.describe("Hash of the previously checked formula"),
  format: z.enum(["svg", "mml", "png"]).describe("Output rendering format"),
  tool: z.enum(["mt", "dictionary"]).describe("Tool category"),
  q: text.describe("TeX formula to check"),
  html: text.describe("HTML content to translate"),
};

const MT_PROVIDER_OPERATIONS = new Set(["postTransformHtmlWithProvider"]);
const MT_PROVIDER = z.enum(["Apertium", "Yandex", "Youdao"]).describe("Machine translation provider id");
const DICT_PROVIDER = z.enum(["JsonDict", "Dictd"]).describe("Dictionary provider id");

/** Operations that send a urlencoded form body, mapped to their field names. */
const BODY_FIELDS: Record<string, readonly string[]> = {
  checkMathFormula: ["q"],
  postTransformHtml: ["html"],
  postTransformHtmlWithProvider: ["html"],
};

/** Operations whose `granularity` parameter accepts hourly values. */
const TIME_GRANULARITY_PREFIXES = ["getPageviews", "getLegacy"];

function camel(name: string): string {
  return name.replace(/[-_]([a-z])/g, (_match, letter: string) => letter.toUpperCase());
}

function snake(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function fieldFor(key: string, operationId: string): z.ZodTypeAny {
  if (key === "provider") {
    return MT_PROVIDER_OPERATIONS.has(operationId) ? MT_PROVIDER : DICT_PROVIDER;
  }
  if (key === "granularity" && TIME_GRANULARITY_PREFIXES.some((prefix) => operationId.startsWith(prefix))) {
    return z.enum(["hourly", "daily", "monthly"]).describe("Time unit of the response data");
  }
  return BASE[key] ?? str.describe("Path parameter");
}

/** Derive a strict Zod schema from the operation's path parameters and body fields. */
function buildSchema(path: string, operationId: string): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = {};
  for (const match of path.matchAll(SEGMENT)) {
    const name = camel(match[1] ?? "");
    shape[name] = fieldFor(name, operationId);
  }
  for (const field of BODY_FIELDS[operationId] ?? []) {
    shape[field] = fieldFor(field, operationId);
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const inputSchema = buildSchema(endpoint.path, endpoint.operationId);
    return {
      name: snake(endpoint.operationId),
      description: `${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          assertSafeInput(input);
        } catch (error) {
          return errorResult(error);
        }
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          return textResult(await client.request(endpoint.operationId, parsed.data));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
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
