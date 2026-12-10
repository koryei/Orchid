import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CharityOrg,
  type CharitySearchResponse,
  type ClientOptions,
} from "./client";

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

/** Semantic MCP server exposing every operation of the eBay Charity API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ebay.com-commerce-charity-v1.2.1-openapi";
const SERVER_VERSION = "1.2.1";

const marketplaceIdSchema = z
  .enum(["EBAY_GB", "EBAY_US"])
  .describe("eBay marketplace ID sent in the X-EBAY-C-MARKETPLACE-ID header");

const timeoutSchema = z
  .number()
  .int()
  .positive()
  .max(120_000)
  .optional()
  .describe("Per-call request timeout in milliseconds");

const getCharityOrgsSchema = z
  .object({
    marketplaceId: marketplaceIdSchema,
    limit: z
      .string()
      .regex(/^\d+$/)
      .optional()
      .describe("The number of items returned in a single page (1-100, default 20)"),
    offset: z
      .string()
      .regex(/^\d+$/)
      .optional()
      .describe("The number of items skipped in the result set (0-10,000, default 0)"),
    q: z
      .string()
      .min(1)
      .optional()
      .describe("Query string matching keywords in name, mission statement or description"),
    registrationIds: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-separated charitable organization registration IDs (max 20)"),
    timeoutMs: timeoutSchema,
  })
  .strict();

const getCharityOrgSchema = z
  .object({
    charityOrgId: z.string().min(1).describe("The unique ID of the charitable organization"),
    marketplaceId: marketplaceIdSchema,
    timeoutMs: timeoutSchema,
  })
  .strict();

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "search_charity_orgs",
      description:
        "Search supported charitable organizations via GET /charity_org. Filter by free-text query (q) or by comma-separated registration IDs, and page the results with limit/offset. Returns the matching organizations plus pagination hrefs and the total match count. Specify either q or registrationIds, never both.",
      method: "GET",
      path: "/charity_org",
      operationId: "getCharityOrgs",
      inputSchema: getCharityOrgsSchema,
      handler: (input) =>
        run(getCharityOrgsSchema, input, async (parsed): Promise<CharitySearchResponse> =>
          client.getCharityOrgs(
            {
              marketplaceId: parsed.marketplaceId,
              limit: parsed.limit,
              offset: parsed.offset,
              q: parsed.q,
              registrationIds: parsed.registrationIds,
            },
            parsed.timeoutMs === undefined ? {} : { timeoutMs: parsed.timeoutMs }
          )
        ),
    },
    {
      name: "get_charity_org",
      description:
        "Retrieve the full details (name, mission statement, description, location, logo, registration ID and website) of one supported charitable organization via GET /charity_org/{charity_org_id}.",
      method: "GET",
      path: "/charity_org/{charity_org_id}",
      operationId: "getCharityOrg",
      inputSchema: getCharityOrgSchema,
      handler: (input) =>
        run(getCharityOrgSchema, input, async (parsed): Promise<CharityOrg> =>
          client.getCharityOrg(
            { charityOrgId: parsed.charityOrgId, marketplaceId: parsed.marketplaceId },
            parsed.timeoutMs === undefined ? {} : { timeoutMs: parsed.timeoutMs }
          )
        ),
    },
  ];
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
