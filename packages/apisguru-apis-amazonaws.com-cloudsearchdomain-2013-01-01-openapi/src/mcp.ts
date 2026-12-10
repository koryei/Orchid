/**
 * Semantic MCP server for the Amazon CloudSearch Domain API (2013-01-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CloudSearchDomainClient,
  SEARCH_PATH,
  SUGGEST_PATH,
  UPLOAD_DOCUMENTS_PATH,
  type JsonObject,
  type QueryParser,
  type UploadDocumentsParams,
} from "./client";

const querySchema = z
  .string()
  .min(1)
  .max(8192)
  .describe("Search criteria, interpreted by the configured query parser.");

const queryParserSchema = z
  .enum(["simple", "structured", "lucene", "dismax"])
  .describe("Query parser used to process the request: simple, structured, lucene or dismax.");

const queryOptionsSchema = z
  .string()
  .min(2)
  .describe('JSON object of parser options, for example {"defaultOperator":"or"}.');

const cursorSchema = z
  .string()
  .min(1)
  .describe("Cursor for deep pagination; use `initial` to obtain the first page.");

const sizeSchema = z
  .number()
  .int()
  .min(0)
  .max(10_000)
  .describe("Maximum number of hits or suggestions to return.");

const startSchema = z
  .number()
  .int()
  .min(0)
  .describe("Zero-based offset of the first hit to return.");

const jsonParamSchema = z
  .string()
  .min(2)
  .describe("JSON encoded request option, as documented by Amazon CloudSearch.");

const contentTypeSchema = z
  .enum(["application/json", "application/xml"])
  .describe("Format of the uploaded document batch.");

const documentsSchema = z
  .string()
  .min(2)
  .max(5 * 1024 * 1024)
  .describe("Batch of documents formatted as JSON or XML (5 MB maximum).");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CloudSearchDomainClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CloudSearchDomainClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CloudSearchDomainClient) => Promise<unknown>;
}

let sharedClient: CloudSearchDomainClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CloudSearchDomainClient {
  if (sharedClient === null) {
    sharedClient = new CloudSearchDomainClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: CloudSearchDomainClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "Search",
    description:
      "Retrieves the documents of a CloudSearch domain that match the specified search criteria, with optional facets, statistics, highlights and sorting.",
    method: "GET",
    path: SEARCH_PATH,
    inputSchema: z.object({
      q: querySchema,
      qParser: queryParserSchema.optional(),
      qOptions: queryOptionsSchema.optional(),
      cursor: cursorSchema.optional(),
      start: startSchema.optional(),
      size: sizeSchema.optional(),
      sort: z
        .string()
        .min(1)
        .optional()
        .describe("Comma separated fields with direction, for example `year desc,title asc`."),
      returnFields: z
        .string()
        .min(1)
        .optional()
        .describe("Comma separated fields or expressions to include in the response."),
      fq: z
        .string()
        .min(1)
        .optional()
        .describe("Structured filter query applied without affecting ranking."),
      expr: jsonParamSchema.optional(),
      facet: jsonParamSchema.optional(),
      highlight: jsonParamSchema.optional(),
      stats: jsonParamSchema.optional(),
      partial: z
        .boolean()
        .optional()
        .describe("Return partial results when one or more index partitions are unavailable."),
    }),
    handler: (input, client) =>
      client.search({
        q: input.q,
        qParser: input.qParser as QueryParser | undefined,
        qOptions: input.qOptions,
        cursor: input.cursor,
        start: input.start,
        size: input.size,
        sort: input.sort,
        returnFields: input.returnFields,
        fq: input.fq,
        expr: input.expr,
        facet: input.facet,
        highlight: input.highlight,
        stats: input.stats,
        partial: input.partial,
      }),
  }),
  defineTool({
    name: "Suggest",
    description:
      "Retrieves autocomplete suggestions for a partial query string from a named suggester field of a CloudSearch domain.",
    method: "GET",
    path: SUGGEST_PATH,
    inputSchema: z.object({
      q: z.string().min(1).describe("Partial query string for which to get suggestions."),
      suggester: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/)
        .describe("Name of the suggester configured on the domain."),
      size: sizeSchema.optional(),
    }),
    handler: (input, client) =>
      client.suggest({ q: input.q, suggester: input.suggester, size: input.size }),
  }),
  defineTool({
    name: "UploadDocuments",
    description:
      "Posts a batch of add and delete document operations to a CloudSearch domain for indexing.",
    method: "POST",
    path: UPLOAD_DOCUMENTS_PATH,
    inputSchema: z.object({
      documents: documentsSchema,
      contentType: contentTypeSchema,
    }),
    handler: (input, client) =>
      client.uploadDocuments({
        documents: input.documents,
        contentType: input.contentType,
      } satisfies UploadDocumentsParams),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CloudSearchDomainClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
