import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CategoryResults,
  type LawResult,
  type LawsResponse,
  type PocResults,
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

/** One entry of the MCP `tools/list` response. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Transportation Laws and Incentives API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nrel.gov-transportation-incentives-laws-0.1.0-openapi";
const SERVER_VERSION = "0.1.0";

const apiKeySchema = z
  .string()
  .min(1)
  .optional()
  .describe("NREL API key; the server falls back to DEMO_KEY when omitted");

const listFormatSchema = z
  .enum(["json", "xml", "csv"])
  .optional()
  .describe("Response serialization format for the full laws listing (default json)");

const detailFormatSchema = z
  .enum(["json", "xml"])
  .optional()
  .describe("Response serialization format (default json)");

const jurisdictionSchema = z
  .string()
  .min(2)
  .optional()
  .describe("Two character jurisdiction code(s), comma separated ('CO', 'US,DC')");

const requiredJurisdictionSchema = z
  .string()
  .min(2)
  .describe("Two character jurisdiction code(s), comma separated ('CO', 'US,DC')");

const codeListSchema = (label: string) =>
  z.string().min(1).optional().describe(`${label} code(s), comma separated`);

const lawsInputSchema = z
  .object({
    outputFormat: listFormatSchema,
    apiKey: apiKeySchema,
    limit: z.number().int().min(1).optional().describe("Limit the number of laws returned"),
    jurisdiction: jurisdictionSchema,
    technology: codeListSchema("Technology type"),
    incentiveType: codeListSchema("Incentive type"),
    regulationType: codeListSchema("Regulation type"),
    userType: codeListSchema("User type"),
    poc: z.boolean().optional().describe("Include points of contact in the response"),
    recent: z.boolean().optional().describe("Return only recently added or updated entries"),
    expired: z
      .boolean()
      .optional()
      .describe("Return only expired, repealed or archived entries when true"),
    lawType: codeListSchema("Law type"),
    keyword: z.string().min(1).optional().describe("Keyword searched in the title or text"),
    local: z.boolean().optional().describe("Show only local examples of laws and incentives"),
  })
  .strict();

const categoriesInputSchema = z
  .object({
    outputFormat: detailFormatSchema,
    apiKey: apiKeySchema,
    type: z
      .enum(["tech", "user", "regulation", "incentive"])
      .optional()
      .describe("Category family to return"),
  })
  .strict();

const pocsInputSchema = z
  .object({
    outputFormat: detailFormatSchema,
    apiKey: apiKeySchema,
    jurisdiction: requiredJurisdictionSchema,
  })
  .strict();

const lawInputSchema = z
  .object({
    outputFormat: detailFormatSchema,
    apiKey: apiKeySchema,
    id: z.number().int().positive().describe("The id of the law being requested"),
    poc: z.boolean().optional().describe("Include points of contact in the response"),
    expired: z.boolean().optional().describe("Return the record no matter its status"),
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
      name: "list_laws",
      description:
        "Return the full list of federal and state transportation laws and incentives matching a query, filterable by jurisdiction, technology, incentive type, regulation type, user type, law type, keyword and recency (GET /v1.{output_format}).",
      method: "GET",
      path: "/v1.{output_format}",
      operationId: "transportation_incentives_laws_all",
      inputSchema: lawsInputSchema,
      handler: (input) =>
        run(lawsInputSchema, input, async (parsed): Promise<LawsResponse> =>
          client.listLaws({
            outputFormat: parsed.outputFormat,
            apiKey: parsed.apiKey,
            limit: parsed.limit,
            jurisdiction: parsed.jurisdiction,
            technology: parsed.technology,
            incentiveType: parsed.incentiveType,
            regulationType: parsed.regulationType,
            userType: parsed.userType,
            poc: parsed.poc,
            recent: parsed.recent,
            expired: parsed.expired,
            lawType: parsed.lawType,
            keyword: parsed.keyword,
            local: parsed.local,
          })
        ),
    },
    {
      name: "list_categories",
      description:
        "Return the law categories (technology, user, regulation or incentive) with their codes, titles, help text and sort order (GET /v1/category-list.{output_format}).",
      method: "GET",
      path: "/v1/category-list.{output_format}",
      operationId: "transportation_incentives_laws_categories",
      inputSchema: categoriesInputSchema,
      handler: (input) =>
        run(categoriesInputSchema, input, async (parsed): Promise<CategoryResults> =>
          client.listCategories({
            outputFormat: parsed.outputFormat,
            apiKey: parsed.apiKey,
            type: parsed.type,
          })
        ),
    },
    {
      name: "list_pocs",
      description:
        "Return the points of contact (agency, name, email, phone, web page) for the given jurisdiction (GET /v1/pocs.{output_format}).",
      method: "GET",
      path: "/v1/pocs.{output_format}",
      operationId: "transportation_incentives_laws_pocs",
      inputSchema: pocsInputSchema,
      handler: (input) =>
        run(pocsInputSchema, input, async (parsed): Promise<PocResults> =>
          client.listPocs({
            outputFormat: parsed.outputFormat,
            apiKey: parsed.apiKey,
            jurisdiction: parsed.jurisdiction,
          })
        ),
    },
    {
      name: "get_law",
      description:
        "Fetch the full details of one law, incentive or regulation by its numeric id, optionally including points of contact and non-current records (GET /v1/{id}.{output_format}).",
      method: "GET",
      path: "/v1/{id}.{output_format}",
      operationId: "transportation_incentives_laws_id",
      inputSchema: lawInputSchema,
      handler: (input) =>
        run(lawInputSchema, input, async (parsed): Promise<LawResult> =>
          client.getLaw({
            outputFormat: parsed.outputFormat,
            apiKey: parsed.apiKey,
            id: parsed.id,
            poc: parsed.poc,
            expired: parsed.expired,
          })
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
