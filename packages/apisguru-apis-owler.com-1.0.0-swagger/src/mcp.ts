import { z } from "zod";
import {
  ApiError,
  OwlerClient,
  type ClientOptions,
  type Company,
  type CompanyCompetitorVO,
  type Competitors,
  type Results,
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

/** Semantic MCP server exposing every operation of the Owler API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-owler.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const formatSchema = z
  .enum(["json", "xml"])
  .optional()
  .describe("Format of the response content, json by default");

const limitSchema = z.string().min(1).optional().describe("Number of results to return, 10 by default");
const paginationSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Pagination cursor returned by the previous response");

const basicFieldsSchema = z
  .array(z.enum(["name", "website", "ticker", "permid"]))
  .min(1)
  .optional()
  .describe("Fields to search against, all fields when omitted");

const fuzzyFieldsSchema = z
  .array(z.enum(["name", "website", "ticker", "permid", "address", "phone"]))
  .min(1)
  .describe("Fields to search against, each field paired with its value");

const categorySchema = z
  .array(z.enum(["NEWS", "PRESS", "FUNDING", "ACQUISITION", "PEOPLE", "BLOG", "VIDEOS"]))
  .min(1)
  .optional()
  .describe("Feed categories, all categories when omitted");

const companyIdSchema = z.string().min(1).describe("Owler company id");
const websiteSchema = z.string().min(1).describe("Company website or domain, e.g. example.com");

const basicSearchSchema = z
  .object({
    q: z.string().min(1).describe("Search term"),
    fields: basicFieldsSchema,
    limit: limitSchema,
    format: formatSchema,
  })
  .strict();

const fuzzySearchSchema = z
  .object({
    q: z.string().min(1).describe("Search term"),
    fields: fuzzyFieldsSchema,
    limit: limitSchema,
    format: formatSchema,
  })
  .strict();

const searchSchema = z
  .object({
    q: z.string().min(1).describe("Search term"),
    fields: basicFieldsSchema,
    limit: limitSchema,
    format: formatSchema,
  })
  .strict();

const competitorIdSchema = z
  .object({
    companyId: companyIdSchema,
    pagination_id: paginationSchema,
    format: formatSchema,
  })
  .strict();

const competitorUrlSchema = z
  .object({
    website: websiteSchema,
    pagination_id: paginationSchema,
    format: formatSchema,
  })
  .strict();

const companyIdSchemaObj = z
  .object({
    companyId: companyIdSchema,
    format: formatSchema,
  })
  .strict();

const companyUrlSchemaObj = z
  .object({
    website: websiteSchema,
    format: formatSchema,
  })
  .strict();

const feedSchema = z
  .object({
    company_id: z.array(z.string().min(1)).min(1).describe("Company ids, maximum 150"),
    limit: limitSchema,
    pagination_id: paginationSchema,
    category: categorySchema,
    format: formatSchema,
  })
  .strict();

const feedUrlSchema = z
  .object({
    domain: z.array(z.string().min(1)).min(1).describe("Company websites, maximum 10"),
    limit: limitSchema,
    pagination_id: paginationSchema,
    category: categorySchema,
    format: formatSchema,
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
export function createMcpTools(client: OwlerClient): readonly McpTool[] {
  return [
    {
      name: "basic_company_search",
      description:
        "Search companies by ticker, website, name or PermID and return basic company details from GET /v1/company/basicsearch.",
      method: "GET",
      path: "/v1/company/basicsearch",
      operationId: "basicCompanySearch",
      inputSchema: basicSearchSchema,
      handler: (input) =>
        run(basicSearchSchema, input, async (parsed) =>
          client.basicCompanySearch({
            q: parsed.q,
            fields: parsed.fields,
            limit: parsed.limit,
            format: parsed.format,
          })
        ),
    },
    {
      name: "get_competitors_by_id",
      description: "Get the top 3 competitors of a company identified by company id from GET /v1/company/competitor/id/{companyId}.",
      method: "GET",
      path: "/v1/company/competitor/id/{companyId}",
      operationId: "get_/v1/company/competitor/id/{companyId}",
      inputSchema: competitorIdSchema,
      handler: (input) =>
        run(
          competitorIdSchema,
          input,
          async (parsed): Promise<CompanyCompetitorVO> =>
            client.getCompetitorsById({ companyId: parsed.companyId, format: parsed.format })
        ),
    },
    {
      name: "get_competitors_by_url",
      description: "Get the top 3 competitors of a company identified by website from GET /v1/company/competitor/url/{website}.",
      method: "GET",
      path: "/v1/company/competitor/url/{website}",
      operationId: "get_/v1/company/competitor/url/{website}",
      inputSchema: competitorUrlSchema,
      handler: (input) =>
        run(
          competitorUrlSchema,
          input,
          async (parsed): Promise<CompanyCompetitorVO> =>
            client.getCompetitorsByUrl({ website: parsed.website, format: parsed.format })
        ),
    },
    {
      name: "get_competitors_premium_by_id",
      description:
        "Get the paginated competitor list of a company identified by company id from GET /v1/company/competitorpremium/id/{companyId}.",
      method: "GET",
      path: "/v1/company/competitorpremium/id/{companyId}",
      operationId: "get_/v1/company/competitorpremium/id/{companyId}",
      inputSchema: competitorIdSchema,
      handler: (input) =>
        run(
          competitorIdSchema,
          input,
          async (parsed): Promise<Competitors> =>
            client.getCompetitorsPremiumById({
              companyId: parsed.companyId,
              pagination_id: parsed.pagination_id,
              format: parsed.format,
            })
        ),
    },
    {
      name: "get_competitors_premium_by_url",
      description:
        "Get the paginated competitor list of a company identified by website from GET /v1/company/competitorpremium/url/{website}.",
      method: "GET",
      path: "/v1/company/competitorpremium/url/{website}",
      operationId: "get_/v1/company/competitorpremium/url/{website}",
      inputSchema: competitorUrlSchema,
      handler: (input) =>
        run(
          competitorUrlSchema,
          input,
          async (parsed): Promise<Competitors> =>
            client.getCompetitorsPremiumByUrl({
              website: parsed.website,
              pagination_id: parsed.pagination_id,
              format: parsed.format,
            })
        ),
    },
    {
      name: "fuzzy_company_search",
      description:
        "Fuzzy search companies by name, address or phone and return matching company details from GET /v1/company/fuzzysearch.",
      method: "GET",
      path: "/v1/company/fuzzysearch",
      operationId: "fuzzyCompanySearch",
      inputSchema: fuzzySearchSchema,
      handler: (input) =>
        run(fuzzySearchSchema, input, async (parsed) =>
          client.fuzzyCompanySearch({
            q: parsed.q,
            fields: parsed.fields,
            limit: parsed.limit,
            format: parsed.format,
          })
        ),
    },
    {
      name: "get_company_by_id",
      description: "Get the complete company profile for a company id from GET /v1/company/id/{companyId}.",
      method: "GET",
      path: "/v1/company/id/{companyId}",
      operationId: "get_/v1/company/id/{companyId}",
      inputSchema: companyIdSchemaObj,
      handler: (input) =>
        run(
          companyIdSchemaObj,
          input,
          async (parsed): Promise<Company> =>
            client.getCompanyById({ companyId: parsed.companyId, format: parsed.format })
        ),
    },
    {
      name: "search_company",
      description:
        "Search companies by ticker, website, name or PermID and return matching company details from GET /v1/company/search.",
      method: "GET",
      path: "/v1/company/search",
      operationId: "searchCompany",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<Results> =>
          client.searchCompany({
            q: parsed.q,
            fields: parsed.fields,
            limit: parsed.limit,
            format: parsed.format,
          })
        ),
    },
    {
      name: "get_company_by_url",
      description: "Get the complete company profile for a company website from GET /v1/company/url/{website}.",
      method: "GET",
      path: "/v1/company/url/{website}",
      operationId: "get_/v1/company/url/{website}",
      inputSchema: companyUrlSchemaObj,
      handler: (input) =>
        run(
          companyUrlSchemaObj,
          input,
          async (parsed): Promise<Company> =>
            client.getCompanyByUrl({ website: parsed.website, format: parsed.format })
        ),
    },
    {
      name: "get_company_premium_by_id",
      description: "Get the premium company profile for a company id from GET /v1/companypremium/id/{companyId}.",
      method: "GET",
      path: "/v1/companypremium/id/{companyId}",
      operationId: "get_/v1/companypremium/id/{companyId}",
      inputSchema: companyIdSchemaObj,
      handler: (input) =>
        run(
          companyIdSchemaObj,
          input,
          async (parsed): Promise<Company> =>
            client.getCompanyPremiumById({ companyId: parsed.companyId, format: parsed.format })
        ),
    },
    {
      name: "get_company_premium_by_url",
      description: "Get the premium company profile for a company website from GET /v1/companypremium/url/{website}.",
      method: "GET",
      path: "/v1/companypremium/url/{website}",
      operationId: "get_/v1/companypremium/url/{website}",
      inputSchema: companyUrlSchemaObj,
      handler: (input) =>
        run(
          companyUrlSchemaObj,
          input,
          async (parsed): Promise<Company> =>
            client.getCompanyPremiumByUrl({ website: parsed.website, format: parsed.format })
        ),
    },
    {
      name: "get_feeds",
      description: "Get the latest feeds for a list of company ids and optional categories from GET /v1/feed.",
      method: "GET",
      path: "/v1/feed",
      operationId: "get_/v1/feed",
      inputSchema: feedSchema,
      handler: (input) =>
        run(feedSchema, input, async (parsed): Promise<Results> =>
          client.getFeeds({
            company_id: parsed.company_id,
            limit: parsed.limit,
            pagination_id: parsed.pagination_id,
            category: parsed.category,
            format: parsed.format,
          })
        ),
    },
    {
      name: "get_feeds_by_url",
      description: "Get the latest feeds for a list of company websites and optional categories from GET /v1/feed/url.",
      method: "GET",
      path: "/v1/feed/url",
      operationId: "get_/v1/feed/url",
      inputSchema: feedUrlSchema,
      handler: (input) =>
        run(feedUrlSchema, input, async (parsed): Promise<Results> =>
          client.getFeedsByUrl({
            domain: parsed.domain,
            limit: parsed.limit,
            pagination_id: parsed.pagination_id,
            category: parsed.category,
            format: parsed.format,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OwlerClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OwlerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OwlerClient());

export type { ClientOptions };
