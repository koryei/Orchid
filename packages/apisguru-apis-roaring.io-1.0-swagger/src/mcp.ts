import { z } from "zod";
import {
  ApiError,
  CompanyClient,
  type CompanyBoardMembersMulti,
  type CompanyBoardMembersResult,
  type CompanyEconomyOverviewMulti,
  type CompanyEconomyOverviewResult,
  type CompanyEventResult,
  type CompanyOverviewMulti,
  type CompanyOverviewResult,
  type CompanySignatoryMulti,
  type CompanySignatoryResult,
  type CompanyCreditDecisionResult,
  type SimpleSearchResult,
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

/** Semantic MCP server exposing every operation of the Roaring Company API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-roaring.io-1.0-swagger";
const SERVER_VERSION = "1.0";

/** ISO 3166-1 alpha-2 country code. */
const countryCodeSchema = z
  .string()
  .regex(/^[A-Za-z]{2}$/, "countryCode must be a two letter ISO country code")
  .describe("Country code for the company, for example SE");

/** Company registration number. */
const companyIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "companyId must be a plain identifier")
  .describe("Company identification (registration / organisation number)");

/** Request body with company identifiers. */
const lookupBodySchema = z
  .object({
    companyIds: z.array(companyIdSchema).min(1).max(1_000).describe("Company ids to look up"),
  })
  .strict();

const countryOnlySchema = z.object({ countryCode: countryCodeSchema }).strict();

const companyQuerySchema = z
  .object({ countryCode: countryCodeSchema, companyId: companyIdSchema })
  .strict();

const creditDecisionSchema = z
  .object({
    countryCode: countryCodeSchema,
    companyId: companyIdSchema,
    template: z.string().min(1).max(128).describe("Template for the credit decision"),
  })
  .strict();

const lookupWithCountrySchema = z
  .object({ countryCode: countryCodeSchema, body: lookupBodySchema })
  .strict();

const companyEventSchema = z
  .object({
    countryCode: countryCodeSchema,
    requests: z
      .array(
        z
          .object({
            companyId: companyIdSchema.optional(),
            date: z.string().min(1).max(32).optional().describe("Earliest date to fetch events for"),
          })
          .strict()
      )
      .max(1_000)
      .describe("Company event requests"),
  })
  .strict();

const simpleSearchSchema = z
  .object({
    countryCode: countryCodeSchema,
    companyName: z.string().min(1).max(256).optional().describe("Company name"),
    town: z.string().min(1).max(128).optional().describe("Town"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
export function createMcpTools(client: CompanyClient): readonly McpTool[] {
  return [
    {
      name: "get_company_board_members",
      description:
        "Read the board members (name, role, personal number, term dates) of one company (GET /company-board-members).",
      method: "GET",
      path: "/company-board-members",
      operationId: "get_company_board_members",
      inputSchema: companyQuerySchema,
      handler: (input) =>
        run(companyQuerySchema, input, async (parsed): Promise<CompanyBoardMembersResult> =>
          client.getCompanyBoardMembers({
            countryCode: parsed.countryCode,
            companyId: parsed.companyId,
          })
        ),
    },
    {
      name: "post_company_board_members",
      description:
        "Read the board members of many companies in one call, plus how many ids matched (POST /company-board-members).",
      method: "POST",
      path: "/company-board-members",
      operationId: "post_company_board_members",
      inputSchema: lookupWithCountrySchema,
      handler: (input) =>
        run(lookupWithCountrySchema, input, async (parsed): Promise<CompanyBoardMembersMulti> =>
          client.postCompanyBoardMembers(parsed.body, { countryCode: parsed.countryCode })
        ),
    },
    {
      name: "get_company_credit_decision",
      description:
        "Evaluate a credit decision for one company with a named template, returning status and rejection reasons (GET /company-credit-decision).",
      method: "GET",
      path: "/company-credit-decision",
      operationId: "get_company_credit_decision",
      inputSchema: creditDecisionSchema,
      handler: (input) =>
        run(creditDecisionSchema, input, async (parsed): Promise<CompanyCreditDecisionResult> =>
          client.getCompanyCreditDecision({
            countryCode: parsed.countryCode,
            companyId: parsed.companyId,
            template: parsed.template,
          })
        ),
    },
    {
      name: "get_company_economy_overview",
      description:
        "Read the economy overview of one company: balance sheet totals, KPI percentages, turnover and employees (GET /company-economy-overview).",
      method: "GET",
      path: "/company-economy-overview",
      operationId: "get_company_economy_overview",
      inputSchema: companyQuerySchema,
      handler: (input) =>
        run(companyQuerySchema, input, async (parsed): Promise<CompanyEconomyOverviewResult> =>
          client.getCompanyEconomyOverview({
            countryCode: parsed.countryCode,
            companyId: parsed.companyId,
          })
        ),
    },
    {
      name: "post_company_economy_overview",
      description:
        "Read the economy overview of many companies in one call (POST /company-economy-overview).",
      method: "POST",
      path: "/company-economy-overview",
      operationId: "post_company_economy_overview",
      inputSchema: lookupWithCountrySchema,
      handler: (input) =>
        run(lookupWithCountrySchema, input, async (parsed): Promise<CompanyEconomyOverviewMulti> =>
          client.postCompanyEconomyOverview(parsed.body, { countryCode: parsed.countryCode })
        ),
    },
    {
      name: "post_company_event",
      description:
        "List company events (change code, affected datasets) for a set of company ids since an optional date (POST /company-event).",
      method: "POST",
      path: "/company-event",
      operationId: "post_company_event",
      inputSchema: companyEventSchema,
      handler: (input) =>
        run(companyEventSchema, input, async (parsed): Promise<CompanyEventResult> =>
          client.postCompanyEvent(
            {
              requests: parsed.requests.map((entry) => ({
                ...(entry.companyId !== undefined ? { companyId: entry.companyId } : {}),
                ...(entry.date !== undefined ? { date: entry.date } : {}),
              })),
            },
            { countryCode: parsed.countryCode }
          )
        ),
    },
    {
      name: "get_company_overview",
      description:
        "Read the full overview of one company: name, addresses, industry, status, tax registrations, contact details and top director (GET /company-overview).",
      method: "GET",
      path: "/company-overview",
      operationId: "get_company_overview",
      inputSchema: companyQuerySchema,
      handler: (input) =>
        run(companyQuerySchema, input, async (parsed): Promise<CompanyOverviewResult> =>
          client.getCompanyOverview({
            countryCode: parsed.countryCode,
            companyId: parsed.companyId,
          })
        ),
    },
    {
      name: "post_company_overview",
      description: "Read the overview of many companies in one call (POST /company-overview).",
      method: "POST",
      path: "/company-overview",
      operationId: "post_company_overview",
      inputSchema: lookupWithCountrySchema,
      handler: (input) =>
        run(lookupWithCountrySchema, input, async (parsed): Promise<CompanyOverviewMulti> =>
          client.postCompanyOverview(parsed.body, { countryCode: parsed.countryCode })
        ),
    },
    {
      name: "get_company_signatory",
      description:
        "Read the authorised signatory of one company (GET /company-signatory).",
      method: "GET",
      path: "/company-signatory",
      operationId: "get_company_signatory",
      inputSchema: companyQuerySchema,
      handler: (input) =>
        run(companyQuerySchema, input, async (parsed): Promise<CompanySignatoryResult> =>
          client.getCompanySignatory({
            countryCode: parsed.countryCode,
            companyId: parsed.companyId,
          })
        ),
    },
    {
      name: "post_company_signatory",
      description: "Read the authorised signatories of many companies in one call (POST /company-signatory).",
      method: "POST",
      path: "/company-signatory",
      operationId: "post_company_signatory",
      inputSchema: lookupWithCountrySchema,
      handler: (input) =>
        run(lookupWithCountrySchema, input, async (parsed): Promise<CompanySignatoryMulti> =>
          client.postCompanySignatory(parsed.body, { countryCode: parsed.countryCode })
        ),
    },
    {
      name: "get_company_simple_search",
      description:
        "Search companies by name and/or town within a country; returns an empty 200 response per the API description (GET /company-simple-search).",
      method: "GET",
      path: "/company-simple-search",
      operationId: "get_company_simple_search",
      inputSchema: simpleSearchSchema,
      handler: (input) =>
        run(simpleSearchSchema, input, async (parsed): Promise<SimpleSearchResult> =>
          client.getCompanySimpleSearch({
            countryCode: parsed.countryCode,
            ...(parsed.companyName !== undefined ? { companyName: parsed.companyName } : {}),
            ...(parsed.town !== undefined ? { town: parsed.town } : {}),
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CompanyClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CompanyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CompanyClient());
