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

/** Semantic MCP server exposing every operation of the Domains-Index API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-domainsdb.info-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const zoneIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9.-]+$/, "Zone id may only contain letters, digits, dots and dashes")
  .describe("TLD zone identifier, e.g. com or co.uk");

const zoneSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9.-]+$/, "Zone may only contain letters, digits, dots and dashes")
  .describe("TLD zone name, e.g. com");

const apiKeySchema = z.string().min(1).max(256).describe("API key");
const dateSchema = z.string().min(1).max(32).describe("Request date, e.g. 2023-01-31");
const pageSchema = z.string().min(1).max(64).describe("Search page to request");
const limitSchema = z.number().int().min(1).max(1000).describe("Results per page");

const pagingShape = {
  apiKey: apiKeySchema.optional(),
  date: dateSchema.optional(),
  page: pageSchema.optional(),
  limit: limitSchema.optional(),
};

const domainShape = {
  ...pagingShape,
  domain: z.string().min(1).max(253).optional().describe("Domain includes filter"),
  country: z.string().min(1).max(8).optional().describe("Hosting country filter"),
  isDead: z.boolean().optional().describe("Dead or not, defaults to false"),
  A: z.string().min(1).max(253).optional().describe("A record includes filter"),
  NS: z.string().min(1).max(253).optional().describe("NS record includes filter"),
  CNAME: z.string().min(1).max(253).optional().describe("CNAME record includes filter"),
  MX: z.string().min(1).max(253).optional().describe("MX record includes filter"),
  TXT: z.string().min(1).max(253).optional().describe("TXT record includes filter"),
};

const globalSearchSchema = z
  .object({ ...domainShape, zone: z.string().min(1).max(128).optional().describe("In zone filter") })
  .strict();

const tldSearchSchema = z.object({ zoneId: zoneIdSchema, ...domainShape }).strict();
const tldDownloadSchema = z
  .object({ zoneId: zoneIdSchema, apiKey: apiKeySchema.optional(), date: dateSchema.optional() })
  .strict();
const updatesPagingSchema = z.object(pagingShape).strict();
const updatesDownloadSchema = z.object({ apiKey: apiKeySchema.optional(), date: dateSchema.optional() }).strict();
const listUpdatesSchema = z.object({ apiKey: apiKeySchema.optional() }).strict();
const statsCollectionSchema = z.object({ page: pageSchema.optional(), limit: limitSchema.optional() }).strict();
const statsItemSchema = z
  .object({ zone: zoneSchema, page: pageSchema.optional(), limit: limitSchema.optional() })
  .strict();
const emptySchema = z.object({}).strict();
const tldItemSchema = z
  .object({ zone: zoneSchema, page: pageSchema.optional(), limit: limitSchema.optional() })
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.length > 0 ? issue.path.join(".") : "(root)"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input (${detail})`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(def: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input) => run(def.inputSchema, input, def.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "search_domains",
      description:
        "Search the domains database across all TLDs with filters for domain, zone, country, dead status and DNS records (GET /domains/search).",
      method: "GET",
      path: "/domains/search",
      operationId: "get_search_domain_item",
      inputSchema: globalSearchSchema,
      execute: (input) => client.searchDomains(input),
    }),
    makeTool({
      name: "get_tld_domain_item",
      description:
        "List domain records registered under a specific TLD zone with the same filters as the global search (GET /domains/tld/{zone_id}).",
      method: "GET",
      path: "/domains/tld/{zone_id}",
      operationId: "get_tld_domain_item",
      inputSchema: tldSearchSchema,
      execute: ({ zoneId, ...rest }) => client.getTldDomainItem(zoneId, rest),
    }),
    makeTool({
      name: "download_tld_dataset",
      description: "Download the whole dataset for one TLD zone as a raw dump (GET /domains/tld/{zone_id}/download).",
      method: "GET",
      path: "/domains/tld/{zone_id}/download",
      operationId: "download_tld_dataset",
      inputSchema: tldDownloadSchema,
      execute: ({ zoneId, ...rest }) => client.downloadTldDataset(zoneId, rest),
    }),
    makeTool({
      name: "search_tld_domains",
      description:
        "Search domain records restricted to a single TLD zone with domain, country, dead status and DNS record filters (GET /domains/tld/{zone_id}/search).",
      method: "GET",
      path: "/domains/tld/{zone_id}/search",
      operationId: "search_tld_domains",
      inputSchema: tldSearchSchema,
      execute: ({ zoneId, ...rest }) => client.searchTldDomains(zoneId, rest),
    }),
    makeTool({
      name: "get_added_domains",
      description: "List newly added domains, latest snapshot when no date is supplied (GET /domains/updates/added).",
      method: "GET",
      path: "/domains/updates/added",
      operationId: "get_added_domains",
      inputSchema: updatesPagingSchema,
      execute: (input) => client.getAddedDomains(input),
    }),
    makeTool({
      name: "download_added_domains",
      description: "Download the added-domains dump, latest when no date is supplied (GET /domains/updates/added/download).",
      method: "GET",
      path: "/domains/updates/added/download",
      operationId: "download_added_domains",
      inputSchema: updatesDownloadSchema,
      execute: (input) => client.downloadAddedDomains(input),
    }),
    makeTool({
      name: "get_deleted_domains",
      description: "List deleted domains, latest snapshot when no date is supplied (GET /domains/updates/deleted).",
      method: "GET",
      path: "/domains/updates/deleted",
      operationId: "get_deleted_domains",
      inputSchema: updatesPagingSchema,
      execute: (input) => client.getDeletedDomains(input),
    }),
    makeTool({
      name: "download_deleted_domains",
      description:
        "Download the deleted-domains dump, latest when no date is supplied (GET /domains/updates/deleted/download).",
      method: "GET",
      path: "/domains/updates/deleted/download",
      operationId: "download_deleted_domains",
      inputSchema: updatesDownloadSchema,
      execute: (input) => client.downloadDeletedDomains(input),
    }),
    makeTool({
      name: "list_updates",
      description: "List every available update snapshot with its download links (GET /domains/updates/list).",
      method: "GET",
      path: "/domains/updates/list",
      operationId: "get_updates_list",
      inputSchema: listUpdatesSchema,
      execute: (input) => client.listUpdates(input),
    }),
    makeTool({
      name: "get_api_info",
      description: "Return licence and quota information for the supplied API key (GET /info/api).",
      method: "GET",
      path: "/info/api",
      operationId: "get_api_info_item",
      inputSchema: listUpdatesSchema,
      execute: (input) => client.getApiInfo(input),
    }),
    makeTool({
      name: "get_statistics_collection",
      description: "Return overall per-zone statistics across every TLD (GET /info/stat/).",
      method: "GET",
      path: "/info/stat/",
      operationId: "get_statistics_collection",
      inputSchema: statsCollectionSchema,
      execute: (input) => client.getStatisticsCollection(input),
    }),
    makeTool({
      name: "get_statistics_item",
      description: "Return dated statistics rows for a single zone (GET /info/stat/{zone}).",
      method: "GET",
      path: "/info/stat/{zone}",
      operationId: "get_statistics_item",
      inputSchema: statsItemSchema,
      execute: ({ zone, ...rest }) => client.getStatisticsItem(zone, rest),
    }),
    makeTool({
      name: "get_tld_collection",
      description: "Return metadata for every known TLD zone (GET /info/tld/).",
      method: "GET",
      path: "/info/tld/",
      operationId: "get_tld_collection",
      inputSchema: emptySchema,
      execute: () => client.getTldCollection(),
    }),
    makeTool({
      name: "get_tld_item",
      description: "Return metadata for one TLD zone including included sub-TLDs (GET /info/tld/{zone}).",
      method: "GET",
      path: "/info/tld/{zone}",
      operationId: "get_tld_item",
      inputSchema: tldItemSchema,
      execute: ({ zone, ...rest }) => client.getTldItem(zone, rest),
    }),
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
