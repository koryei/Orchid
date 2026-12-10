import { z } from "zod";
import { ApiError, FishEyeClient, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the FishEye API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fisheye.local-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

function str(p: Record<string, unknown>, key: string): string {
  const value = p[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required string parameter: ${key}`);
  }
  return value;
}

function optStr(p: Record<string, unknown>, key: string): string | undefined {
  const value = p[key];
  return typeof value === "string" ? value : undefined;
}

function optNum(p: Record<string, unknown>, key: string): number | undefined {
  const value = p[key];
  return typeof value === "number" ? value : undefined;
}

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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    const flat: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(parsed.data as object)) {
      flat[key] = value;
    }
    return textResult(await execute(flat));
  } catch (error) {
    return errorResult(error);
  }
}

const repository = z
  .string()
  .min(1)
  .describe("The key of the FishEye repository, e.g. DEMO");
const csid = z.string().min(1).describe("The ChangesetID of the changeset to return");
const filePath = z
  .string()
  .optional()
  .describe("Path with respect to the fisheye repository root, \"/\" for the whole repository");
const revision = z.string().optional().describe("The id of the filerevision to retrieve");
const queryText = z.string().optional().describe("FishEye query to execute");
const maxReturn = z.string().optional().describe("Maximum number of results to return");
const jsonBody = z
  .record(z.unknown())
  .optional()
  .describe("JSON request body forwarded verbatim to the endpoint");

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly exec: (client: FishEyeClient, p: Record<string, unknown>) => Promise<unknown>;
}

const DEFS: readonly ToolDef[] = [
  {
    name: "get_changesets_for_text",
    description: "List changesets from a repository, optionally filtered by path, committer, comment or expand query.",
    method: "GET",
    path: "/rest-service-fe/changeset-v1/listChangesets",
    operationId: "getChangesetsForText",
    schema: z
      .object({
        rep: z.string().optional().describe("The key of the repository"),
        path: z.string().optional().describe("Repository path"),
        committer: z.string().optional().describe("ID of the committer"),
        comment: z.string().optional().describe("Comment to match"),
        p4JobFixed: z.string().optional().describe("Perforce option selecting changesets marked as fixing"),
        expand: z.string().optional().describe("Expand query parameter for the maximum number of results"),
        beforeCsid: z.string().optional().describe("Parent of the changesets"),
      })
      .strict(),
    exec: (c, p) =>
      c.getChangesetsForText({
        rep: optStr(p, "rep"),
        path: optStr(p, "path"),
        committer: optStr(p, "committer"),
        comment: optStr(p, "comment"),
        p4JobFixed: optStr(p, "p4JobFixed"),
        expand: optStr(p, "expand"),
        beforeCsid: optStr(p, "beforeCsid"),
      }),
  },
  {
    name: "get_changeset_details",
    description: "Retrieve detailed information about a set of changesets in a repository for the FishEye commit graph.",
    method: "POST",
    path: "/rest-service-fe/commit-graph-v1/details/{repository}",
    operationId: "getChangesetDetails",
    schema: z.object({ repository, body: jsonBody }).strict(),
    exec: (c, p) =>
      c.getChangesetDetails(str(p, "repository"), p.body === undefined ? undefined : (p.body as JsonValue)),
  },
  {
    name: "find_slice_data",
    description: "Find slice data for the commit graph query of a repository, traversing branches before, after or around a changeset.",
    method: "GET",
    path: "/rest-service-fe/commit-graph-v1/slice/{repository}",
    operationId: "findSliceData",
    schema: z
      .object({
        repository,
        branch: z.string().optional().describe("The set of branches to search, all branches when omitted"),
        id: z.string().optional().describe("The id of the changeset which we are"),
        direction: z
          .string()
          .optional()
          .describe("The direction to traverse: before, after or around (default around)"),
        size: z.number().int().optional().describe("The number of changesets to return in the slice (default 50)"),
      })
      .strict(),
    exec: (c, p) =>
      c.findSliceData(str(p, "repository"), {
        branch: optStr(p, "branch"),
        id: optStr(p, "id"),
        direction: optStr(p, "direction"),
        size: optNum(p, "size"),
      }),
  },
  {
    name: "get_all_repositories",
    description: "List all the repositories known to FishEye.",
    method: "GET",
    path: "/rest-service-fe/repositories-v1",
    operationId: "getAllRepositories",
    schema: z.object({}).strict(),
    exec: (c) => c.getAllRepositories(),
  },
  {
    name: "get_repository_info",
    description: "Get the information about a single repository.",
    method: "GET",
    path: "/rest-service-fe/repositories-v1/{repository}",
    operationId: "getRepositoryInfo",
    schema: z.object({ repository }).strict(),
    exec: (c, p) => c.getRepositoryInfo(str(p, "repository")),
  },
  {
    name: "get_changeset",
    description: "Get one changeset of a repository by ChangesetID.",
    method: "GET",
    path: "/rest-service-fe/revisionData-v1/changeset/{repository}/{csid}",
    operationId: "getChangeset",
    schema: z.object({ repository, csid }).strict(),
    exec: (c, p) => c.getChangeset(str(p, "repository"), str(p, "csid")),
  },
  {
    name: "list_changesets",
    description: "Get a list of changesets on a repository, filtered by path and date range.",
    method: "GET",
    path: "/rest-service-fe/revisionData-v1/changesetList/{repository}",
    operationId: "listChangesets",
    schema: z
      .object({
        repository,
        path: filePath,
        start: z.string().optional().describe("Only return changesets after this date"),
        end: z.string().optional().describe("Only return changesets before this date"),
        maxReturn: z.string().optional().describe("The maximum number of changesets to return"),
      })
      .strict(),
    exec: (c, p) =>
      c.listChangesets(str(p, "repository"), {
        path: optStr(p, "path"),
        start: optStr(p, "start"),
        end: optStr(p, "end"),
        maxReturn: optStr(p, "maxReturn"),
      }),
  },
  {
    name: "list_path_history",
    description: "Get a list of the file revisions for a specific path in a repository.",
    method: "GET",
    path: "/rest-service-fe/revisionData-v1/pathHistory/{repository}",
    operationId: "listPathHistory",
    schema: z.object({ repository, path: filePath }).strict(),
    exec: (c, p) => c.listPathHistory(str(p, "repository"), { path: optStr(p, "path") }),
  },
  {
    name: "get_path_list",
    description: "Get a list of information about files and directories in a path of a repository.",
    method: "GET",
    path: "/rest-service-fe/revisionData-v1/pathList/{repository}",
    operationId: "getPathList",
    schema: z.object({ repository, path: filePath }).strict(),
    exec: (c, p) => c.getPathList(str(p, "repository"), { path: optStr(p, "path") }),
  },
  {
    name: "get_revision_info",
    description: "Get information about a file revision identified by path and revision id.",
    method: "GET",
    path: "/rest-service-fe/revisionData-v1/revisionInfo/{repository}",
    operationId: "getRevisionInfo",
    schema: z.object({ repository, path: filePath, revision }).strict(),
    exec: (c, p) =>
      c.getRevisionInfo(str(p, "repository"), {
        path: optStr(p, "path"),
        revision: optStr(p, "revision"),
      }),
  },
  {
    name: "list_tags_for_revision",
    description: "List the tags attached to a file revision identified by path and revision id.",
    method: "GET",
    path: "/rest-service-fe/revisionData-v1/revisionTags/{repository}",
    operationId: "listTagsForRevision",
    schema: z.object({ repository, path: filePath, revision }).strict(),
    exec: (c, p) =>
      c.listTagsForRevision(str(p, "repository"), {
        path: optStr(p, "path"),
        revision: optStr(p, "revision"),
      }),
  },
  {
    name: "get_cross_repository_query",
    description: "Execute a query across repositories. By default this searches all repositories.",
    method: "GET",
    path: "/rest-service-fe/search-v1/crossRepositoryQuery",
    operationId: "getCrossRepositoryQuery",
    schema: z
      .object({
        query: z.string().optional().describe("Text to search for in commit message and p4 jobId"),
        repository: z.string().optional().describe("Restrict search to only these repositories (by their keys)"),
        expand: z.string().optional().describe("Expand query parameter for the maximum number of results"),
      })
      .strict(),
    exec: (c, p) =>
      c.getCrossRepositoryQuery({
        query: optStr(p, "query"),
        repository: optStr(p, "repository"),
        expand: optStr(p, "expand"),
      }),
  },
  {
    name: "get_query",
    description: "Execute a FishEye query against a specific repository.",
    method: "GET",
    path: "/rest-service-fe/search-v1/query/{repository}",
    operationId: "getQuery",
    schema: z.object({ repository, query: queryText, maxReturn }).strict(),
    exec: (c, p) =>
      c.getQuery(str(p, "repository"), {
        query: optStr(p, "query"),
        maxReturn: optStr(p, "maxReturn"),
      }),
  },
  {
    name: "get_query_as_rows",
    description: "Execute a FishEye query containing a \"return\" statement against a specific repository.",
    method: "GET",
    path: "/rest-service-fe/search-v1/queryAsRows/{repository}",
    operationId: "getQueryAsRows",
    schema: z.object({ repository, query: queryText, maxReturn }).strict(),
    exec: (c, p) =>
      c.getQueryAsRows(str(p, "repository"), {
        query: optStr(p, "query"),
        maxReturn: optStr(p, "maxReturn"),
      }),
  },
  {
    name: "get_reviews_for_changeset",
    description: "Retrieve a list of reviews for a changeset in a given repository.",
    method: "POST",
    path: "/rest-service-fe/search-v1/reviewsForChangeset/{repository}",
    operationId: "getReviewsForChangeset",
    schema: z.object({ repository, body: jsonBody }).strict(),
    exec: (c, p) =>
      c.getReviewsForChangeset(
        str(p, "repository"),
        p.body === undefined ? undefined : (p.body as JsonValue)
      ),
  },
  {
    name: "get_reviews_for_changesets",
    description: "Retrieve a list of reviews for each given changeset in a given repository.",
    method: "POST",
    path: "/rest-service-fe/search-v1/reviewsForChangesets/{repository}",
    operationId: "getReviewsForChangesets",
    schema: z.object({ repository, body: jsonBody }).strict(),
    exec: (c, p) =>
      c.getReviewsForChangesets(
        str(p, "repository"),
        p.body === undefined ? undefined : (p.body as JsonValue)
      ),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FishEyeClient): readonly McpTool[] {
  return DEFS.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input: unknown) => run(def.schema, input, (p) => def.exec(client, p)),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FishEyeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FishEyeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FishEyeClient());
