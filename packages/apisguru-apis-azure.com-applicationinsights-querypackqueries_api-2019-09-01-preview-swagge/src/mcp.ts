import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ListQueriesOptions,
  type LogAnalyticsQueryPackQuery,
  type LogAnalyticsQueryPackQueryListResult,
  type LogAnalyticsQueryPackQuerySearchProperties,
  type QueryPackPathParams,
  type QueryPathParams,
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

/** Semantic MCP server exposing every operation of the Query Packs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-applicationinsights-querypackqueries_api-2019-09-01-preview-swagge";
const SERVER_VERSION = "2019-09-01-preview";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The ID of the target subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");
const queryPackName = z
  .string()
  .min(1)
  .describe("The name of the Log Analytics QueryPack resource.");
const queryId = z
  .string()
  .min(1)
  .describe("The id of a specific query defined in the Log Analytics QueryPack.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation (default 2019-09-01-preview).");
const maxItemCount = z.number().int().optional().describe("Maximum items returned in page.");
const includeBody = z
  .boolean()
  .optional()
  .describe("Flag indicating whether or not to return the body of each applicable query.");
const continuationToken = z
  .string()
  .optional()
  .describe("Base64 encoded token used to fetch the next page of items. Default is null.");

const packPath = { subscriptionId, resourceGroupName, queryPackName };

const listSchema = z
  .object({
    ...packPath,
    maxItemCount,
    includeBody,
    continuationToken,
    apiVersion,
  })
  .strict();

const queryPath = { ...packPath, queryId };

const getSchema = z
  .object({
    ...queryPath,
    apiVersion,
  })
  .strict();

const searchProperties = z
  .object({
    categories: z.array(z.string()).optional().describe("Categories associated with the query."),
    labels: z.array(z.string()).optional().describe("Labels associated with the query."),
    resourceTypes: z
      .array(z.string())
      .optional()
      .describe("Resource Types associated with the query."),
  })
  .strict();

const searchSchema = z
  .object({
    ...packPath,
    searchProperties,
    maxItemCount,
    includeBody,
    continuationToken,
    apiVersion,
  })
  .strict();

const queryProperties = z
  .object({
    author: z.string().optional().describe("Object Id of user creating the query."),
    body: z.string().describe("Body of the query."),
    categories: z.array(z.string()).optional().describe("Categories associated with the query."),
    description: z.string().optional().describe("Description of the query."),
    displayName: z
      .string()
      .describe("Unique display name for your query within the Query Pack."),
    labels: z.array(z.string()).optional().describe("Labels associated with the query."),
    linkedResourceId: z.string().optional().describe("Resource id associated with the query."),
    queryId: z
      .string()
      .optional()
      .describe("The unique ID of your application. This field cannot be changed."),
    resourceTypes: z
      .array(z.string())
      .optional()
      .describe("Resource Types associated with the query."),
    timeCreated: z.string().optional().describe("Creation Date for the query, ISO 8601 format."),
    timeModified: z
      .string()
      .optional()
      .describe("Last modified date of the query, ISO 8601 format."),
  })
  .strict();

const putSchema = z
  .object({
    ...queryPath,
    id: z.string().optional().describe("Azure resource Id."),
    name: z.string().optional().describe("Azure resource name."),
    type: z.string().optional().describe("Azure resource type."),
    properties: queryProperties,
    apiVersion,
  })
  .strict();

const deleteSchema = z
  .object({
    ...queryPath,
    apiVersion,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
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

function pagingOptions(parsed: {
  maxItemCount?: number;
  includeBody?: boolean;
  continuationToken?: string;
  apiVersion?: string;
}): ListQueriesOptions {
  return {
    maxItemCount: parsed.maxItemCount,
    includeBody: parsed.includeBody,
    continuationToken: parsed.continuationToken,
    apiVersion: parsed.apiVersion,
  };
}

function packParams(parsed: QueryPackPathParams): QueryPackPathParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    queryPackName: parsed.queryPackName,
  };
}

function queryParams(parsed: QueryPathParams): QueryPathParams {
  return {
    ...packParams(parsed),
    queryId: parsed.queryId,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "queries_list",
      description:
        "Gets a list of Queries defined within a Log Analytics QueryPack (GET .../queries).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries",
      operationId: "Queries_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<LogAnalyticsQueryPackQueryListResult> =>
          client.listQueries(packParams(parsed), pagingOptions(parsed))
        ),
    },
    {
      name: "queries_search",
      description:
        "Search a list of Queries defined within a Log Analytics QueryPack according to given search properties (POST .../queries/search).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries/search",
      operationId: "Queries_Search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<LogAnalyticsQueryPackQueryListResult> => {
          const search: LogAnalyticsQueryPackQuerySearchProperties = {
            categories: parsed.searchProperties.categories,
            labels: parsed.searchProperties.labels,
            resourceTypes: parsed.searchProperties.resourceTypes,
          };
          return client.searchQueries(packParams(parsed), search, pagingOptions(parsed));
        }),
    },
    {
      name: "queries_delete",
      description:
        "Deletes a specific Query defined within an Log Analytics QueryPack (DELETE .../queries/{queryId}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries/{queryId}",
      operationId: "Queries_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteQuery(queryParams(parsed), { apiVersion: parsed.apiVersion });
          return "deleted";
        }),
    },
    {
      name: "queries_get",
      description:
        "Gets a specific Log Analytics Query defined within a Log Analytics QueryPack (GET .../queries/{queryId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries/{queryId}",
      operationId: "Queries_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<LogAnalyticsQueryPackQuery> =>
          client.getQuery(queryParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "queries_put",
      description:
        "Adds or Updates a specific Query within a Log Analytics QueryPack (PUT .../queries/{queryId}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries/{queryId}",
      operationId: "Queries_Put",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, async (parsed): Promise<LogAnalyticsQueryPackQuery> =>
          client.putQuery(
            queryParams(parsed),
            {
              id: parsed.id,
              name: parsed.name,
              type: parsed.type,
              properties: parsed.properties,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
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
