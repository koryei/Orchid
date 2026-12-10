import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Bills API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-parliament.uk-bills-v1-openapi";
const SERVER_VERSION = "0.0.1";

const houseSchema = z.enum(["All", "Commons", "Lords", "Unassigned"]);
const originatingHouseSchema = z.enum(["All", "Commons", "Lords"]);
const billTypeCategorySchema = z.enum(["Public", "Private", "Hybrid"]);
const billSortOrderSchema = z.enum([
  "TitleAscending",
  "TitleDescending",
  "DateUpdatedAscending",
  "DateUpdatedDescending",
]);
const decisionSchema = z.enum(["All", "NoDecision", "Withdrawn", "Disagreed", "NotMoved", "Agreed"]);

const billId = z.number().int().positive().describe("Bill identifier");
const billStageId = z.number().int().positive().describe("Bill stage identifier");
const skip = z.number().int().min(0).optional().describe("Number of records to skip");
const take = z.number().int().min(1).optional().describe("Maximum number of records to return");

const billTypesSchema = z
  .object({
    category: billTypeCategorySchema.optional().describe("Filter by bill type category"),
    skip,
    take,
  })
  .strict();

const billsSchema = z
  .object({
    searchTerm: z.string().min(1).optional().describe("Free-text search over bill titles"),
    session: z.number().int().optional().describe("Session identifier"),
    currentHouse: houseSchema.optional().describe("Filter by current house"),
    originatingHouse: originatingHouseSchema.optional().describe("Filter by originating house"),
    memberId: z.number().int().optional().describe("Filter by sponsoring member identifier"),
    departmentId: z.number().int().optional().describe("Filter by department identifier"),
    billStage: z.array(z.number().int()).optional().describe("Only bills in these stage identifiers"),
    billStagesExcluded: z
      .array(z.number().int())
      .optional()
      .describe("Exclude bills in these stage identifiers"),
    isDefeated: z.boolean().optional().describe("Filter defeated bills"),
    isWithdrawn: z.boolean().optional().describe("Filter withdrawn bills"),
    billType: z.array(z.number().int()).optional().describe("Only these bill type identifiers"),
    sortOrder: billSortOrderSchema.optional().describe("Result sort order"),
    billIds: z.array(z.number().int()).optional().describe("Only these bill identifiers"),
    skip,
    take,
  })
  .strict();

const billIdSchema = z.object({ billId }).strict();

const newsArticlesSchema = z.object({ billId, skip, take }).strict();

const billStagesSchema = z.object({ billId, skip, take }).strict();

const billStageDetailsSchema = z.object({ billId, billStageId }).strict();

const amendmentsSchema = z
  .object({
    billId,
    billStageId,
    searchTerm: z.string().min(1).optional().describe("Free-text search over amendment text"),
    decision: decisionSchema.optional().describe("Filter by amendment decision"),
    memberId: z.number().int().optional().describe("Filter by sponsoring member identifier"),
    skip,
    take,
  })
  .strict();

const amendmentDetailSchema = z
  .object({
    billId,
    billStageId,
    amendmentId: z.number().int().positive().describe("Amendment identifier"),
  })
  .strict();

const stageId = z.number().int().positive().describe("Stage identifier");
const stagePublicationsSchema = z.object({ billId, stageId }).strict();

const pagingSchema = z.object({ skip, take }).strict();

const publicationId = z.number().int().positive().describe("Publication identifier");
const documentId = z.number().int().positive().describe("Document identifier");

const publicationDocumentSchema = z.object({ publicationId, documentId }).strict();

const billRssSchema = z.object({ id: z.number().int().positive().describe("Bill identifier") }).strict();

const emptySchema = z.object({}).strict();

const sittingsSchema = z
  .object({
    house: houseSchema.optional().describe("Filter by house"),
    dateFrom: z.string().datetime().optional().describe("Inclusive start of the sitting date range"),
    dateTo: z.string().datetime().optional().describe("Inclusive end of the sitting date range"),
    skip,
    take,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: issues.join("; ") }], isError: true };
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_bill_types",
      description: "List the categories of bill (public, private, hybrid) with paging.",
      method: "GET",
      path: "/api/v1/BillTypes",
      operationId: "getBillTypes",
      inputSchema: billTypesSchema,
      handler: (input) =>
        run(billTypesSchema, input, (parsed) =>
          client.billTypes({ category: parsed.category, skip: parsed.skip, take: parsed.take })
        ),
    },
    {
      name: "search_bills",
      description: "Search bills by text, session, house, member, department, stage, type or identifier.",
      method: "GET",
      path: "/api/v1/Bills",
      operationId: "GetBills",
      inputSchema: billsSchema,
      handler: (input) => run(billsSchema, input, (parsed) => client.bills(parsed)),
    },
    {
      name: "get_bill",
      description: "Return a single bill, including its long title, sponsors and current stage.",
      method: "GET",
      path: "/api/v1/Bills/{billId}",
      operationId: "GetBill",
      inputSchema: billIdSchema,
      handler: (input) => run(billIdSchema, input, (parsed) => client.bill(parsed.billId)),
    },
    {
      name: "get_bill_news_articles",
      description: "Return the news articles published about a bill.",
      method: "GET",
      path: "/api/v1/Bills/{billId}/NewsArticles",
      operationId: "GetNewsArticles",
      inputSchema: newsArticlesSchema,
      handler: (input) =>
        run(newsArticlesSchema, input, (parsed) =>
          client.newsArticles(parsed.billId, { skip: parsed.skip, take: parsed.take })
        ),
    },
    {
      name: "get_bill_publications",
      description: "Return every publication (reports, marshalled lists, acts) linked to a bill.",
      method: "GET",
      path: "/api/v1/Bills/{billId}/Publications",
      operationId: "GetBillPublication",
      inputSchema: billIdSchema,
      handler: (input) => run(billIdSchema, input, (parsed) => client.billPublications(parsed.billId)),
    },
    {
      name: "get_bill_stages",
      description: "Return all stages a bill has passed through or is scheduled to enter.",
      method: "GET",
      path: "/api/v1/Bills/{billId}/Stages",
      operationId: "getBillStages",
      inputSchema: billStagesSchema,
      handler: (input) =>
        run(billStagesSchema, input, (parsed) =>
          client.billStages(parsed.billId, { skip: parsed.skip, take: parsed.take })
        ),
    },
    {
      name: "get_bill_stage_details",
      description: "Return one bill stage with its committee, sittings and neighbouring stages.",
      method: "GET",
      path: "/api/v1/Bills/{billId}/Stages/{billStageId}",
      operationId: "GetBillStageDetails",
      inputSchema: billStageDetailsSchema,
      handler: (input) =>
        run(billStageDetailsSchema, input, (parsed) =>
          client.billStageDetails(parsed.billId, parsed.billStageId)
        ),
    },
    {
      name: "get_amendments",
      description: "Return the amendments tabled at a bill stage, optionally filtered by text, decision or member.",
      method: "GET",
      path: "/api/v1/Bills/{billId}/Stages/{billStageId}/Amendments",
      operationId: "GetAmendments",
      inputSchema: amendmentsSchema,
      handler: (input) =>
        run(amendmentsSchema, input, (parsed) =>
          client.amendments(
            parsed.billId,
            parsed.billStageId,
            {
              searchTerm: parsed.searchTerm,
              decision: parsed.decision,
              memberId: parsed.memberId,
              skip: parsed.skip,
              take: parsed.take,
            }
          )
        ),
    },
    {
      name: "get_amendment",
      description: "Return a single amendment with its lines, explanatory text, sponsors and decision.",
      method: "GET",
      path: "/api/v1/Bills/{billId}/Stages/{billStageId}/Amendments/{amendmentId}",
      operationId: "GetAmendment",
      inputSchema: amendmentDetailSchema,
      handler: (input) =>
        run(amendmentDetailSchema, input, (parsed) =>
          client.amendment(parsed.billId, parsed.billStageId, parsed.amendmentId)
        ),
    },
    {
      name: "get_bill_stage_publications",
      description: "Return the publications attached to a specific bill stage and sitting.",
      method: "GET",
      path: "/api/v1/Bills/{billId}/Stages/{stageId}/Publications",
      operationId: "getBillStagePublications",
      inputSchema: stagePublicationsSchema,
      handler: (input) =>
        run(stagePublicationsSchema, input, (parsed) =>
          client.stagePublications(parsed.billId, parsed.stageId)
        ),
    },
    {
      name: "list_publication_types",
      description: "List the available publication types with paging.",
      method: "GET",
      path: "/api/v1/PublicationTypes",
      operationId: "getPublicationTypes",
      inputSchema: pagingSchema,
      handler: (input) =>
        run(pagingSchema, input, (parsed) =>
          client.publicationTypes({ skip: parsed.skip, take: parsed.take })
        ),
    },
    {
      name: "get_publication_document",
      description: "Return metadata (filename, content type, length) for a publication document.",
      method: "GET",
      path: "/api/v1/Publications/{publicationId}/Documents/{documentId}",
      operationId: "getPublicationDocument",
      inputSchema: publicationDocumentSchema,
      handler: (input) =>
        run(publicationDocumentSchema, input, (parsed) =>
          client.publicationDocument(parsed.publicationId, parsed.documentId)
        ),
    },
    {
      name: "download_publication_document",
      description: "Download the raw body of a publication document as text.",
      method: "GET",
      path: "/api/v1/Publications/{publicationId}/Documents/{documentId}/Download",
      operationId: "downloadPublicationDocument",
      inputSchema: publicationDocumentSchema,
      handler: (input) =>
        run(publicationDocumentSchema, input, (parsed) =>
          client.downloadDocument(parsed.publicationId, parsed.documentId)
        ),
    },
    {
      name: "get_bill_rss",
      description: "Return the RSS feed of a single bill as XML text.",
      method: "GET",
      path: "/api/v1/Rss/Bills/{id}.rss",
      operationId: "getBillRss",
      inputSchema: billRssSchema,
      handler: (input) => run(billRssSchema, input, (parsed) => client.billRss(parsed.id)),
    },
    {
      name: "get_all_bills_rss",
      description: "Return the RSS feed covering all bills as XML text.",
      method: "GET",
      path: "/api/v1/Rss/allbills.rss",
      operationId: "getAllBillsRss",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.allBillsRss()),
    },
    {
      name: "get_private_bills_rss",
      description: "Return the RSS feed covering private bills as XML text.",
      method: "GET",
      path: "/api/v1/Rss/privatebills.rss",
      operationId: "getPrivateBillsRss",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.privateBillsRss()),
    },
    {
      name: "get_public_bills_rss",
      description: "Return the RSS feed covering public bills as XML text.",
      method: "GET",
      path: "/api/v1/Rss/publicbills.rss",
      operationId: "getPublicBillsRss",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.publicBillsRss()),
    },
    {
      name: "get_sittings",
      description: "Return bill stage sittings filtered by house and date range.",
      method: "GET",
      path: "/api/v1/Sittings",
      operationId: "GetSittings",
      inputSchema: sittingsSchema,
      handler: (input) =>
        run(sittingsSchema, input, (parsed) =>
          client.sittings({
            house: parsed.house,
            dateFrom: parsed.dateFrom,
            dateTo: parsed.dateTo,
            skip: parsed.skip,
            take: parsed.take,
          })
        ),
    },
    {
      name: "get_stages",
      description: "Return the reference list of bill stages (name, house) with paging.",
      method: "GET",
      path: "/api/v1/Stages",
      operationId: "getStages",
      inputSchema: pagingSchema,
      handler: (input) =>
        run(pagingSchema, input, (parsed) => client.stages({ skip: parsed.skip, take: parsed.take })),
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

export type { ClientOptions };
