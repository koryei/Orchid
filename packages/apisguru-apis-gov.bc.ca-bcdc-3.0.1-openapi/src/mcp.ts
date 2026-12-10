import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CkanActivity,
  type CkanEnvelope,
  type CkanOrganization,
  type CkanPackage,
  type CkanPackageSearchResult,
  type CkanRelatedItem,
  type CkanRelationship,
  type CkanResource,
  type CkanResourceSearchResult,
  type CkanRevision,
  type CkanStatus,
  type CkanUser,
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

/** Semantic MCP server exposing every operation of the BC Data Catalogue API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gov.bc.ca-bcdc-3.0.1-openapi";
const SERVER_VERSION = "0.0.1";

const orgIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The id or name of the organization, e.g. ministry-of-agriculture");

const packageIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The id or name of the package (dataset), e.g. grizzly-bear-population-units");

const limitSchema = z
  .number()
  .int()
  .min(0)
  .max(1000)
  .optional()
  .describe("The maximum number of records to return");

const offsetSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("The offset (index) of the first record to return");

export const SCHEMAS = {
  organizationActivityList: z.object({ id: orgIdSchema }).strict(),
  organizationActivityListHtml: z.object({ id: orgIdSchema }).strict(),
  organizationAutocomplete: z
    .object({
      q: z.string().min(1).optional().describe("The string to search for in organization names"),
      limit: limitSchema,
    })
    .strict(),
  organizationFollowerCount: z.object({ id: orgIdSchema }).strict(),
  organizationFollowerList: z.object({ id: orgIdSchema }).strict(),
  organizationList: z.object({ offset: offsetSchema, limit: limitSchema }).strict(),
  organizationListForUser: z
    .object({
      permission: z
        .string()
        .min(1)
        .optional()
        .describe("The permission the user holds against the returned organizations, e.g. edit_group"),
    })
    .strict(),
  organizationRevisionList: z.object({ id: orgIdSchema }).strict(),
  organizationShow: z
    .object({
      id: orgIdSchema,
      include_datasets: z
        .boolean()
        .optional()
        .describe("When true the response includes the organization's datasets"),
    })
    .strict(),
  packageActivityList: z.object({ id: packageIdSchema, offset: offsetSchema, limit: limitSchema }).strict(),
  packageActivityListHtml: z
    .object({ id: packageIdSchema, offset: offsetSchema, limit: limitSchema })
    .strict(),
  packageAutocomplete: z
    .object({
      q: z.string().min(1).optional().describe("The string to query dataset titles and names"),
      limit: limitSchema,
    })
    .strict(),
  packageList: z.object({ offset: offsetSchema, limit: limitSchema }).strict(),
  packageRelationshipsList: z
    .object({
      id: packageIdSchema,
      id2: z.string().min(1).optional().describe("The id or name of the second package"),
      rel: z.string().min(1).optional().describe("The relationship type as a string"),
    })
    .strict(),
  packageRevisionList: z.object({ id: packageIdSchema }).strict(),
  packageSearch: z
    .object({ q: z.string().min(1).optional().describe("A CKAN query string, e.g. Okanagan Lake") })
    .strict(),
  packageShow: z.object({ id: packageIdSchema }).strict(),
  relatedList: z
    .object({
      id: z.string().min(1).optional().describe("The id or name of the dataset"),
      dataset: z.string().min(1).optional().describe("Dataset dictionary serialized as a string"),
      type_filter: z.string().min(1).optional().describe("Only return related items of this type"),
      sort: z.string().min(1).optional().describe("Sort order for the related items"),
      featured: z.string().min(1).optional().describe("Restrict results to featured items only"),
    })
    .strict(),
  resourceSearch: z
    .object({
      query: z.string().min(1).optional().describe("Search criteria of the form {field}:{term}"),
      fields: z.string().min(1).optional().describe("Deprecated field selector"),
      order_by: z.string().min(1).optional().describe("Resource model field used to order results"),
      offset: offsetSchema,
      limit: limitSchema,
    })
    .strict(),
  resourceShow: z
    .object({
      id: z.string().min(1).optional().describe("The id of the resource"),
      include_tracking: z.boolean().optional().describe("Add tracking information to the dataset"),
    })
    .strict(),
  statusShow: z.object({}).strict(),
  tagList: z.object({ offset: offsetSchema, limit: limitSchema }).strict(),
} as const;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${detail}` }], isError: true };
  }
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
      name: "organization_activity_list",
      description: "Return an organization's activity stream (GET /action/organization_activity_list).",
      method: "GET",
      path: "/action/organization_activity_list",
      operationId: "organizationActivityList",
      inputSchema: SCHEMAS.organizationActivityList,
      handler: (input) =>
        run(SCHEMAS.organizationActivityList, input, async (parsed): Promise<CkanEnvelope<CkanActivity[]>> =>
          client.organizationActivityList(parsed)
        ),
    },
    {
      name: "organization_activity_list_html",
      description:
        "Return an organization's activity stream rendered as HTML (GET /action/organization_activity_list_html).",
      method: "GET",
      path: "/action/organization_activity_list_html",
      operationId: "organizationActivityListHtml",
      inputSchema: SCHEMAS.organizationActivityListHtml,
      handler: (input) =>
        run(SCHEMAS.organizationActivityListHtml, input, async (parsed): Promise<CkanEnvelope<string>> =>
          client.organizationActivityListHtml(parsed)
        ),
    },
    {
      name: "organization_autocomplete",
      description:
        "Return organization names containing a string (GET /action/organization_autocomplete).",
      method: "GET",
      path: "/action/organization_autocomplete",
      operationId: "organizationAutocomplete",
      inputSchema: SCHEMAS.organizationAutocomplete,
      handler: (input) =>
        run(SCHEMAS.organizationAutocomplete, input, async (parsed): Promise<CkanEnvelope<string[]>> =>
          client.organizationAutocomplete(parsed)
        ),
    },
    {
      name: "organization_follower_count",
      description: "Return the number of followers of an organization (GET /action/organization_follower_count).",
      method: "GET",
      path: "/action/organization_follower_count",
      operationId: "organizationFollowerCount",
      inputSchema: SCHEMAS.organizationFollowerCount,
      handler: (input) =>
        run(SCHEMAS.organizationFollowerCount, input, async (parsed): Promise<CkanEnvelope<number>> =>
          client.organizationFollowerCount(parsed)
        ),
    },
    {
      name: "organization_follower_list",
      description: "Return the users following an organization (GET /action/organization_follower_list).",
      method: "GET",
      path: "/action/organization_follower_list",
      operationId: "organizationFollowerList",
      inputSchema: SCHEMAS.organizationFollowerList,
      handler: (input) =>
        run(SCHEMAS.organizationFollowerList, input, async (parsed): Promise<CkanEnvelope<CkanUser[]>> =>
          client.organizationFollowerList(parsed)
        ),
    },
    {
      name: "organization_list",
      description: "Return the names of all indexed organizations (GET /action/organization_list).",
      method: "GET",
      path: "/action/organization_list",
      operationId: "organizationList",
      inputSchema: SCHEMAS.organizationList,
      handler: (input) =>
        run(SCHEMAS.organizationList, input, async (parsed): Promise<CkanEnvelope<string[]>> =>
          client.organizationList(parsed)
        ),
    },
    {
      name: "organization_list_for_user",
      description:
        "Return organizations the authenticated user has a given permission for (GET /action/organization_list_for_user).",
      method: "GET",
      path: "/action/organization_list_for_user",
      operationId: "organizationListForUser",
      inputSchema: SCHEMAS.organizationListForUser,
      handler: (input) =>
        run(
          SCHEMAS.organizationListForUser,
          input,
          async (parsed): Promise<CkanEnvelope<CkanOrganization[]>> => client.organizationListForUser(parsed)
        ),
    },
    {
      name: "organization_revision_list",
      description: "Return an organization's revisions (GET /action/organization_revision_list).",
      method: "GET",
      path: "/action/organization_revision_list",
      operationId: "organizationRevisionList",
      inputSchema: SCHEMAS.organizationRevisionList,
      handler: (input) =>
        run(SCHEMAS.organizationRevisionList, input, async (parsed): Promise<CkanEnvelope<CkanRevision[]>> =>
          client.organizationRevisionList(parsed)
        ),
    },
    {
      name: "organization_show",
      description: "Return the details of one organization (GET /action/organization_show).",
      method: "GET",
      path: "/action/organization_show",
      operationId: "organizationShow",
      inputSchema: SCHEMAS.organizationShow,
      handler: (input) =>
        run(SCHEMAS.organizationShow, input, async (parsed): Promise<CkanEnvelope<CkanOrganization>> =>
          client.organizationShow(parsed)
        ),
    },
    {
      name: "package_activity_list",
      description: "Return a dataset's activity stream (GET /action/package_activity_list).",
      method: "GET",
      path: "/action/package_activity_list",
      operationId: "packageActivityList",
      inputSchema: SCHEMAS.packageActivityList,
      handler: (input) =>
        run(SCHEMAS.packageActivityList, input, async (parsed): Promise<CkanEnvelope<CkanActivity[]>> =>
          client.packageActivityList(parsed)
        ),
    },
    {
      name: "package_activity_list_html",
      description:
        "Return a dataset's activity stream as an HTML snippet (GET /action/package_activity_list_html).",
      method: "GET",
      path: "/action/package_activity_list_html",
      operationId: "packageActivityListHtml",
      inputSchema: SCHEMAS.packageActivityListHtml,
      handler: (input) =>
        run(SCHEMAS.packageActivityListHtml, input, async (parsed): Promise<CkanEnvelope<string>> =>
          client.packageActivityListHtml(parsed)
        ),
    },
    {
      name: "package_autocomplete",
      description: "Find datasets matching a query string (GET /action/package_autocomplete).",
      method: "GET",
      path: "/action/package_autocomplete",
      operationId: "packageAutocomplete",
      inputSchema: SCHEMAS.packageAutocomplete,
      handler: (input) =>
        run(SCHEMAS.packageAutocomplete, input, async (parsed): Promise<CkanEnvelope<CkanPackage[]>> =>
          client.packageAutocomplete(parsed)
        ),
    },
    {
      name: "package_list",
      description: "List the names of all indexed datasets (GET /action/package_list).",
      method: "GET",
      path: "/action/package_list",
      operationId: "packageList",
      inputSchema: SCHEMAS.packageList,
      handler: (input) =>
        run(SCHEMAS.packageList, input, async (parsed): Promise<CkanEnvelope<string[]>> =>
          client.packageList(parsed)
        ),
    },
    {
      name: "package_relationships_list",
      description: "Return a dataset's relationships (GET /action/package_relationships_list).",
      method: "GET",
      path: "/action/package_relationships_list",
      operationId: "packageRelationshipsList",
      inputSchema: SCHEMAS.packageRelationshipsList,
      handler: (input) =>
        run(
          SCHEMAS.packageRelationshipsList,
          input,
          async (parsed): Promise<CkanEnvelope<CkanRelationship[]>> => client.packageRelationshipsList(parsed)
        ),
    },
    {
      name: "package_revision_list",
      description: "Return a dataset's revisions (GET /action/package_revision_list).",
      method: "GET",
      path: "/action/package_revision_list",
      operationId: "packageRevisionList",
      inputSchema: SCHEMAS.packageRevisionList,
      handler: (input) =>
        run(SCHEMAS.packageRevisionList, input, async (parsed): Promise<CkanEnvelope<CkanRevision[]>> =>
          client.packageRevisionList(parsed)
        ),
    },
    {
      name: "package_search",
      description: "Search datasets matching query terms (GET /action/package_search).",
      method: "GET",
      path: "/action/package_search",
      operationId: "packageSearch",
      inputSchema: SCHEMAS.packageSearch,
      handler: (input) =>
        run(
          SCHEMAS.packageSearch,
          input,
          async (parsed): Promise<CkanEnvelope<CkanPackageSearchResult>> => client.packageSearch(parsed)
        ),
    },
    {
      name: "package_show",
      description: "Return metadata for one dataset (GET /action/package_show).",
      method: "GET",
      path: "/action/package_show",
      operationId: "packageShow",
      inputSchema: SCHEMAS.packageShow,
      handler: (input) =>
        run(SCHEMAS.packageShow, input, async (parsed): Promise<CkanEnvelope<CkanPackage>> =>
          client.packageShow(parsed)
        ),
    },
    {
      name: "related_list",
      description: "Return items related to a dataset (GET /action/related_list).",
      method: "GET",
      path: "/action/related_list",
      operationId: "relatedList",
      inputSchema: SCHEMAS.relatedList,
      handler: (input) =>
        run(SCHEMAS.relatedList, input, async (parsed): Promise<CkanEnvelope<CkanRelatedItem[]>> =>
          client.relatedList(parsed)
        ),
    },
    {
      name: "resource_search",
      description: "Search resources by field criteria (GET /action/resource_search).",
      method: "GET",
      path: "/action/resource_search",
      operationId: "resourceSearch",
      inputSchema: SCHEMAS.resourceSearch,
      handler: (input) =>
        run(
          SCHEMAS.resourceSearch,
          input,
          async (parsed): Promise<CkanEnvelope<CkanResourceSearchResult>> => client.resourceSearch(parsed)
        ),
    },
    {
      name: "resource_show",
      description: "Return metadata for one resource (GET /action/resource_show).",
      method: "GET",
      path: "/action/resource_show",
      operationId: "resourceShow",
      inputSchema: SCHEMAS.resourceShow,
      handler: (input) =>
        run(SCHEMAS.resourceShow, input, async (parsed): Promise<CkanEnvelope<CkanResource>> =>
          client.resourceShow(parsed)
        ),
    },
    {
      name: "status_show",
      description: "Return the catalogue site status and CKAN version (GET /action/status_show).",
      method: "GET",
      path: "/action/status_show",
      operationId: "statusShow",
      inputSchema: SCHEMAS.statusShow,
      handler: (input) =>
        run(SCHEMAS.statusShow, input, async (): Promise<CkanEnvelope<CkanStatus>> => client.statusShow()),
    },
    {
      name: "tag_list",
      description: "List the names of all indexed tags (GET /action/tag_list).",
      method: "GET",
      path: "/action/tag_list",
      operationId: "tagList",
      inputSchema: SCHEMAS.tagList,
      handler: (input) =>
        run(SCHEMAS.tagList, input, async (parsed): Promise<CkanEnvelope<string[]>> => client.tagList(parsed)),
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
