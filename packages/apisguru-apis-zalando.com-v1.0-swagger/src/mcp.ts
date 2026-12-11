import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  ROWS,
  pathParamNames,
  type EndpointSpec,
} from "./client";
import { invoke } from "./invoke";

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

/** Semantic MCP server exposing every operation of the Zalando Shop API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-zalando.com-v1.0-swagger";
const SERVER_VERSION = "1.0.0";

/** Maximum characters accepted in one MCP string argument (DoS bound). */
export const MCP_MAX_STRING = 200;
/** Maximum elements accepted in one MCP array argument (DoS bound). */
export const MCP_MAX_ARRAY = 50;
/** Maximum serialized size accepted for one MCP tool call. */
export const MCP_MAX_INPUT_BYTES = 64 * 1024;

/** A non-empty, length-bounded string argument. */
const boundedText = z.string().min(1).max(MCP_MAX_STRING);
/** A non-empty, length-bounded list argument. */
const boundedList = z.array(boundedText).min(1).max(MCP_MAX_ARRAY);
/** A scalar or a list, for parameters accepted both ways. */
const textOrList = z.union([boundedText, boundedList]);
/** A positive integer or a textual paging value. */
const pageValue = z.union([z.number().int().min(1).max(1_000_000), boundedText]).optional();

const LIST_PARAMS =
  "articleId articleModelId articleUnitId key name brandFamilyName brandFamilyKey parentKey childKey " +
  "suggestedFilter ageGroup activationDate assortmentArea brand brandfamily category color den filling gender " +
  "heelForm heelHeight occasion pattern sale season shaftHeight shaftWidth shirtCollar shoeFastener shoeToecap " +
  "shopArea sports technology trouserRise upperMaterial volume";

const TEXT_PARAMS =
  "acceptLanguage fields type outlet hidden targetGroup length price size fullText sort maxResults";

/** Query-parameter schemas shared by every generated tool. */
const queryShape: Record<string, z.ZodTypeAny> = {};
for (const name of LIST_PARAMS.split(" ")) {
  queryShape[name] = boundedList.optional();
}
for (const name of TEXT_PARAMS.split(" ")) {
  queryShape[name] = name === "fields" ? textOrList.optional() : boundedText.optional();
}
queryShape.page = pageValue;
queryShape.pageSize = pageValue;
queryShape.minStarRating = pageValue;
queryShape.maxStarRating = pageValue;

const PATH_SCHEMAS: Record<string, z.ZodTypeAny> = {
  key: textOrList.describe("Unique key, or an array of keys joined as a style:simple path"),
  articleIds: textOrList.describe("Article id, or an array of ids joined as a style:simple path"),
};

function pathSchema(name: string): z.ZodTypeAny {
  return PATH_SCHEMAS[name] ?? boundedText.describe(`Path parameter ${name}`);
}

/** `getArticleReviews` becomes `get_article_reviews`. */
function toolName(operationId: string): string {
  return operationId.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Reject hostile payloads (oversized or deeply nested) before Zod walks them. */
function preflight(input: unknown): string | null {
  const serialized = ((): string => {
    try {
      return JSON.stringify(input) ?? "";
    } catch {
      return "";
    }
  })();
  if (serialized.length > MCP_MAX_INPUT_BYTES) {
    return "Input payload too large";
  }
  let depth = 0;
  for (const char of serialized) {
    if (char === "{" || char === "[") {
      depth += 1;
      if (depth > 8) {
        return "Input nesting too deep";
      }
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  return null;
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: unknown) => Promise<unknown>
): Promise<McpToolResult> {
  const rejected = preflight(input);
  if (rejected !== null) {
    return { content: [{ type: "text", text: rejected }], isError: true };
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROWS.map(([path, operationId]) => {
    const names = pathParamNames(path);
    const shape: Record<string, z.ZodTypeAny> = { ...queryShape };
    for (const name of names) {
      shape[name] = pathSchema(name);
    }
    const schema = z.object(shape).strict();
    const endpoint: EndpointSpec = { method: "GET", path, operationId };
    return {
      name: toolName(operationId),
      description: `${operationId}: ${endpoint.method} ${path}`,
      method: endpoint.method,
      path,
      operationId,
      inputSchema: schema,
      handler: (input) =>
        run(schema, input, (parsed) => {
          const record = parsed as Record<string, unknown>;
          const args: unknown[] = names.map((name) => record[name]);
          const params: Record<string, unknown> = {};
          for (const [key, value] of Object.entries(record)) {
            if (!names.includes(key)) {
              params[key] = value;
            }
          }
          args.push(params);
          return invoke(client, operationId, args);
        }),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
