/**
 * Semantic MCP server for the Search Ads 360 Reporting API (v0).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SearchAds360Client,
  type JsonObject,
  type ListAccessibleCustomersResponse,
  type ListCustomColumnsResponse,
  type SearchAds360Field,
  type SearchSearchAds360FieldsResponse,
  type SearchSearchAds360Response,
} from "./client";

const googleApiQuerySchema = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional(),
    access_token: z.string().optional(),
    alt: z.enum(["json", "media", "proto"]).optional(),
    callback: z.string().optional(),
    fields: z.string().optional(),
    key: z.string().optional(),
    oauth_token: z.string().optional(),
    prettyPrint: z.boolean().optional(),
    quotaUser: z.string().optional(),
    upload_protocol: z.string().optional(),
    uploadType: z.string().optional(),
  })
  .strict();

const requestOptionsSchema = z.object({
  headers: z.record(z.string()).optional(),
  query: googleApiQuerySchema.optional(),
});

const summaryRowSettingSchema = z.enum([
  "UNSPECIFIED",
  "UNKNOWN",
  "NO_SUMMARY_ROW",
  "SUMMARY_ROW_WITH_RESULTS",
  "SUMMARY_ROW_ONLY",
]);

const searchRequestSchema = z.object({
  query: z.string().min(1).describe("Required. The GAQL query string."),
  pageSize: z.number().int().min(1).optional().describe("Number of rows to retrieve in one page."),
  pageToken: z.string().optional().describe("Token of the page to retrieve."),
  returnTotalResultsCount: z.boolean().optional(),
  summaryRowSetting: summaryRowSettingSchema.optional(),
  validateOnly: z.boolean().optional(),
});

const searchFieldsRequestSchema = z.object({
  query: z.string().min(1).describe("Required. The field catalog query string."),
  pageSize: z.number().int().min(1).optional(),
  pageToken: z.string().optional(),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SearchAds360Client;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SearchAds360Client) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: SearchAds360Client,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: SearchAds360Client | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SearchAds360Client {
  if (sharedClient === null) {
    sharedClient = new SearchAds360Client();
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
    handler: (input: unknown, client?: SearchAds360Client): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "listCustomColumns",
    description:
      "Returns all the custom columns associated with the customer in full detail.",
    method: "GET",
    path: "/v0/customers/{customerId}/customColumns",
    inputSchema: z.object({
      customerId: z.string().min(1).describe("Required. The ID of the customer to list custom columns for."),
      options: requestOptionsSchema.optional(),
    }),
    handler: (input, client): Promise<ListCustomColumnsResponse> =>
      client.listCustomColumns(input.customerId, input.options),
  }),
  defineTool({
    name: "searchAds360Search",
    description:
      "Returns all rows that match the search query. Supports paging, summary rows and validate-only mode.",
    method: "POST",
    path: "/v0/customers/{customerId}/searchAds360:search",
    inputSchema: z.object({
      customerId: z.string().min(1).describe("Required. The ID of the customer being queried."),
      body: searchRequestSchema,
      options: requestOptionsSchema.optional(),
    }),
    handler: (input, client): Promise<SearchSearchAds360Response> =>
      client.search(input.customerId, input.body, input.options),
  }),
  defineTool({
    name: "listAccessibleCustomers",
    description:
      "Returns resource names of customers directly accessible by the user authenticating the call.",
    method: "GET",
    path: "/v0/customers:listAccessibleCustomers",
    inputSchema: z.object({
      options: requestOptionsSchema.optional(),
    }),
    handler: (input, client): Promise<ListAccessibleCustomersResponse> =>
      client.listAccessibleCustomers(input.options),
  }),
  defineTool({
    name: "searchAds360FieldsSearch",
    description: "Returns all fields that match the search query against the field catalog.",
    method: "POST",
    path: "/v0/searchAds360Fields:search",
    inputSchema: z.object({
      body: searchFieldsRequestSchema,
      options: requestOptionsSchema.optional(),
    }),
    handler: (input, client): Promise<SearchSearchAds360FieldsResponse> =>
      client.searchFields(input.body, input.options),
  }),
  defineTool({
    name: "getSearchAds360Field",
    description: "Returns just the requested field by resource name, for example 'adGroup.id'.",
    method: "GET",
    path: "/v0/{resourceName}",
    inputSchema: z.object({
      resourceName: z
        .string()
        .min(1)
        .describe("Required. The resource name of the field to get, for example 'campaign.name'."),
      options: requestOptionsSchema.optional(),
    }),
    handler: (input, client): Promise<SearchAds360Field> =>
      client.getField(input.resourceName, input.options),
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
  client?: SearchAds360Client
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
