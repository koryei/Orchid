import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClaimReviewMarkupPage,
  type ClientOptions,
  type FactCheckedClaimSearchResponse,
  type ListClaimReviewMarkupPagesResponse,
  type ProtobufEmpty,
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

/** Semantic MCP server exposing every operation of the Fact Check Tools API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-factchecktools-v1alpha1-openapi";
const SERVER_VERSION = "0.0.1";

const googleQueryShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key for the project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
  quotaUser: z.string().max(40).optional().describe("Arbitrary quota identifier (max 40 chars)"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol, e.g. media or multipart"),
};

const claimAuthorSchema = z
  .object({
    imageUrl: z.string().optional(),
    jobTitle: z.string().optional(),
    name: z.string().optional(),
    sameAs: z.string().optional(),
  })
  .strict();

const claimRatingSchema = z
  .object({
    bestRating: z.number().int().optional(),
    imageUrl: z.string().optional(),
    ratingExplanation: z.string().optional(),
    ratingValue: z.number().int().optional(),
    textualRating: z.string().optional(),
    worstRating: z.number().int().optional(),
  })
  .strict();

const claimReviewAuthorSchema = z
  .object({
    imageUrl: z.string().optional(),
    name: z.string().optional(),
  })
  .strict();

const claimReviewMarkupSchema = z
  .object({
    claimAppearances: z.array(z.string()).optional(),
    claimAuthor: claimAuthorSchema.optional(),
    claimDate: z.string().optional(),
    claimFirstAppearance: z.string().optional(),
    claimLocation: z.string().optional(),
    claimReviewed: z.string().optional(),
    rating: claimRatingSchema.optional(),
    url: z.string().optional(),
  })
  .strict();

const claimReviewMarkupPageSchema = z
  .object({
    claimReviewAuthor: claimReviewAuthorSchema.optional(),
    claimReviewMarkups: z.array(claimReviewMarkupSchema).optional(),
    name: z.string().optional(),
    pageUrl: z.string().optional(),
    publishDate: z.string().optional(),
    versionId: z.string().optional(),
  })
  .strict();

const claimsSearchSchema = z
  .object({
    ...googleQueryShape,
    languageCode: z.string().min(1).optional().describe('BCP-47 language code, e.g. "en-US"'),
    maxAgeDays: z.number().int().min(0).optional().describe("Maximum age of results in days"),
    offset: z.number().int().min(0).optional().describe("Starting result location"),
    pageSize: z.number().int().min(0).optional().describe("Pagination size (defaults to 10)"),
    pageToken: z.string().min(1).optional().describe("Pagination token from a previous response"),
    query: z.string().min(1).optional().describe("Textual query string"),
    reviewPublisherSiteFilter: z
      .string()
      .min(1)
      .optional()
      .describe('Review publisher site filter, e.g. "nytimes.com"'),
  })
  .strict();

const pagesListSchema = z
  .object({
    ...googleQueryShape,
    offset: z.number().int().min(0).optional().describe("Starting result location"),
    organization: z.string().min(1).optional().describe('Organization, e.g. "site.com"'),
    pageSize: z.number().int().min(0).optional().describe("Pagination size (defaults to 10)"),
    pageToken: z.string().min(1).optional().describe("Pagination token from a previous response"),
    url: z.string().min(1).optional().describe("URL from which to get ClaimReview markup"),
  })
  .strict();

const pagesCreateSchema = z
  .object({
    ...googleQueryShape,
    body: claimReviewMarkupPageSchema.optional().describe("ClaimReview markup page to create"),
  })
  .strict();

const pageResourceSchema = z
  .object({
    ...googleQueryShape,
    name: z
      .string()
      .regex(/^pages\/[^/]+$/, "must be in the form pages/{page_id}")
      .describe("Resource name in the form pages/{page_id}"),
  })
  .strict();

const pageUpdateSchema = z
  .object({
    ...googleQueryShape,
    name: z
      .string()
      .regex(/^pages\/[^/]+$/, "must be in the form pages/{page_id}")
      .describe("Resource name in the form pages/{page_id}"),
    body: claimReviewMarkupPageSchema.optional().describe("Full replacement ClaimReview markup page"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "search_claims",
      description:
        "Search through fact-checked claims, optionally filtered by language, age, publisher site or free text (GET /v1alpha1/claims:search).",
      method: "GET",
      path: "/v1alpha1/claims:search",
      operationId: "factchecktools.claims.search",
      inputSchema: claimsSearchSchema,
      handler: (input) =>
        run(
          claimsSearchSchema,
          input,
          async (parsed): Promise<FactCheckedClaimSearchResponse> => client.searchClaims(parsed)
        ),
    },
    {
      name: "list_pages",
      description:
        "List the ClaimReview markup pages for a specific URL or for an organization (GET /v1alpha1/pages).",
      method: "GET",
      path: "/v1alpha1/pages",
      operationId: "factchecktools.pages.list",
      inputSchema: pagesListSchema,
      handler: (input) =>
        run(
          pagesListSchema,
          input,
          async (parsed): Promise<ListClaimReviewMarkupPagesResponse> => client.listPages(parsed)
        ),
    },
    {
      name: "create_page",
      description: "Create ClaimReview markup on a page (POST /v1alpha1/pages).",
      method: "POST",
      path: "/v1alpha1/pages",
      operationId: "factchecktools.pages.create",
      inputSchema: pagesCreateSchema,
      handler: (input) =>
        run(pagesCreateSchema, input, async (parsed): Promise<ClaimReviewMarkupPage> => {
          const { body, ...params } = parsed;
          return client.createPage(body ?? {}, params);
        }),
    },
    {
      name: "get_page",
      description: "Get all ClaimReview markup on a page (GET /v1alpha1/{name}).",
      method: "GET",
      path: "/v1alpha1/{name}",
      operationId: "factchecktools.pages.get",
      inputSchema: pageResourceSchema,
      handler: (input) =>
        run(pageResourceSchema, input, async (parsed): Promise<ClaimReviewMarkupPage> => {
          const { name, ...params } = parsed;
          return client.getPage(name, params);
        }),
    },
    {
      name: "delete_page",
      description: "Delete all ClaimReview markup on a page (DELETE /v1alpha1/{name}).",
      method: "DELETE",
      path: "/v1alpha1/{name}",
      operationId: "factchecktools.pages.delete",
      inputSchema: pageResourceSchema,
      handler: (input) =>
        run(pageResourceSchema, input, async (parsed): Promise<ProtobufEmpty> => {
          const { name, ...params } = parsed;
          return client.deletePage(name, params);
        }),
    },
    {
      name: "update_page",
      description:
        "Full update of all ClaimReview markup on a page; get the page first to retain existing markup (PUT /v1alpha1/{name}).",
      method: "PUT",
      path: "/v1alpha1/{name}",
      operationId: "factchecktools.pages.update",
      inputSchema: pageUpdateSchema,
      handler: (input) =>
        run(pageUpdateSchema, input, async (parsed): Promise<ClaimReviewMarkupPage> => {
          const { name, body, ...params } = parsed;
          return client.updatePage(name, body ?? {}, params);
        }),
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
