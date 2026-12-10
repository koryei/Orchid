/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Private Catalog API v1beta1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link PrivateCatalogClient}.
 */
import { z } from "zod";
import { PrivateCatalogClient } from "./client";
import type { SearchQueryParams } from "./types";

/** A single MCP tool exposing one private-catalog operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: PrivateCatalogClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: PrivateCatalogClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: PrivateCatalogClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resource = z
  .string()
  .min(1)
  .max(512)
  .describe(
    "Required. Resource context in one of the forms `projects/{project_id}`, `folders/{folder_id}` or `organizations/{organization_id}`."
  );

const searchParams = {
  pageSize: z.number().int().positive().optional().describe("The maximum number of entries that are requested."),
  pageToken: z
    .string()
    .optional()
    .describe("A pagination token returned from a previous search call indicating where to continue from."),
  query: z.string().optional().describe("The query used to filter the returned resources."),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  callback: z.string().optional().describe("JSONP callback name."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  key: z.string().optional().describe("API key identifying the calling project."),
  accessToken: z.string().optional().describe("OAuth access token, alternative to the bearer header."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media requests."),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentation and line breaks."),
  quotaUser: z.string().optional().describe("Quota bucket identifier, up to 40 arbitrary characters."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media requests."),
};

const searchInputSchema = z.object({ resource, ...searchParams }).strict();

function toQueryParams(input: z.infer<typeof searchInputSchema>): SearchQueryParams {
  return {
    pageSize: input.pageSize,
    pageToken: input.pageToken,
    query: input.query,
    xgafv: input.xgafv,
    oauthToken: input.oauthToken,
    callback: input.callback,
    alt: input.alt,
    key: input.key,
    accessToken: input.accessToken,
    uploadProtocol: input.uploadProtocol,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    fields: input.fields,
    uploadType: input.uploadType,
  };
}

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server: one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "search_catalogs",
    description:
      "Search Catalog resources that consumers have access to, within the scope of the consumer cloud resource hierarchy context.",
    method: "GET",
    path: "/v1beta1/{resource}/catalogs:search",
    inputSchema: searchInputSchema,
    handler: (input, client) => client.searchCatalogs(input.resource, toQueryParams(input)),
  }),
  defineTool({
    name: "search_products",
    description:
      "Search Product resources that consumers have access to, within the scope of the consumer cloud resource hierarchy context.",
    method: "GET",
    path: "/v1beta1/{resource}/products:search",
    inputSchema: searchInputSchema,
    handler: (input, client) => client.searchProducts(input.resource, toQueryParams(input)),
  }),
  defineTool({
    name: "search_versions",
    description:
      "Search Version resources that consumers have access to, within the scope of the consumer cloud resource hierarchy context.",
    method: "GET",
    path: "/v1beta1/{resource}/versions:search",
    inputSchema: searchInputSchema,
    handler: (input, client) => client.searchVersions(input.resource, toQueryParams(input)),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: PrivateCatalogClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
