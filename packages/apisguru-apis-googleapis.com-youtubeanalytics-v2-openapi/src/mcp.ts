import { z } from "zod";
import {
  ApiError,
  YouTubeAnalyticsClient,
  type ClientOptions,
  type Group,
  type GroupItem,
  type ListGroupItemsResponse,
  type QueryResponse,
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

/** Semantic MCP server exposing every operation of the YouTube Analytics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-youtubeanalytics-v2-openapi";
const SERVER_VERSION = "v2";

const commonSchema = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector of fields to include in the response."),
  key: z.string().min(1).optional().describe("API key identifying your project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
};

const contentOwnerField = z
  .string()
  .min(1)
  .optional()
  .describe("Content owner the authorized user acts on behalf of.");

const groupItemResourceSchema = z
  .object({
    id: z.string().optional().describe("Channel, video, playlist or asset ID."),
    kind: z.string().optional().describe("Resource type, e.g. youtube#video."),
  })
  .strict();

const errorsSchema = z
  .object({
    code: z.string().optional(),
    requestId: z.string().optional(),
    error: z
      .array(
        z
          .object({
            argument: z.array(z.string()).optional(),
            code: z.string().optional(),
            debugInfo: z.string().optional(),
            domain: z.string().optional(),
            externalErrorMessage: z.string().optional(),
            location: z.string().optional(),
            locationType: z.enum(["PATH", "OTHER", "PARAMETER"]).optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const groupItemSchema = z
  .object({
    errors: errorsSchema.optional(),
    etag: z.string().optional(),
    groupId: z.string().optional(),
    id: z.string().optional(),
    kind: z.string().optional(),
    resource: groupItemResourceSchema.optional(),
  })
  .strict();

const groupSchema = z
  .object({
    contentDetails: z
      .object({ itemCount: z.string().optional(), itemType: z.string().optional() })
      .strict()
      .optional(),
    errors: errorsSchema.optional(),
    etag: z.string().optional(),
    id: z.string().optional(),
    kind: z.string().optional(),
    snippet: z
      .object({ publishedAt: z.string().optional(), title: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const deleteGroupItemSchema = z
  .object({ id: z.string().min(1).optional(), onBehalfOfContentOwner: contentOwnerField, ...commonSchema })
  .strict();

const listGroupItemsSchema = z
  .object({ groupId: z.string().min(1).optional(), onBehalfOfContentOwner: contentOwnerField, ...commonSchema })
  .strict();

const insertGroupItemSchema = z
  .object({ body: groupItemSchema, onBehalfOfContentOwner: contentOwnerField, ...commonSchema })
  .strict();

const deleteGroupSchema = z
  .object({ id: z.string().min(1).optional(), onBehalfOfContentOwner: contentOwnerField, ...commonSchema })
  .strict();

const listGroupsSchema = z
  .object({
    id: z.string().min(1).optional(),
    mine: z.boolean().optional(),
    onBehalfOfContentOwner: contentOwnerField,
    pageToken: z.string().min(1).optional(),
    ...commonSchema,
  })
  .strict();

const insertGroupSchema = z
  .object({ body: groupSchema, onBehalfOfContentOwner: contentOwnerField, ...commonSchema })
  .strict();

const updateGroupSchema = z
  .object({ body: groupSchema, onBehalfOfContentOwner: contentOwnerField, ...commonSchema })
  .strict();

const queryReportsSchema = z
  .object({
    currency: z.string().regex(/^[A-Z]{3}$/, "currency must be a 3-letter ISO code").optional(),
    dimensions: z.string().regex(/^[0-9a-zA-Z,]+$/).optional(),
    endDate: z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, "endDate must be YYYY-MM-DD"),
    filters: z.string().min(1).optional(),
    ids: z
      .string()
      .regex(/^[a-zA-Z]+==[a-zA-Z0-9_+-]+$/, "ids must look like channel==ID or contentOwner==NAME"),
    includeHistoricalChannelData: z.boolean().optional(),
    maxResults: z.number().int().min(1).optional(),
    metrics: z.string().regex(/^[0-9a-zA-Z,]+$/),
    sort: z.string().regex(/^-?[0-9a-zA-Z,]+$/).optional(),
    startDate: z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, "startDate must be YYYY-MM-DD"),
    startIndex: z.number().int().min(1).optional(),
    ...commonSchema,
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
export function createMcpTools(client: YouTubeAnalyticsClient): readonly McpTool[] {
  return [
    {
      name: "group_items_delete",
      description: "Removes an item from a group (DELETE /v2/groupItems).",
      method: "DELETE",
      path: "/v2/groupItems",
      operationId: "youtubeAnalytics.groupItems.delete",
      inputSchema: deleteGroupItemSchema,
      handler: (input) =>
        run(deleteGroupItemSchema, input, async (parsed) =>
          client.deleteGroupItem(
            {
              id: parsed.id,
              onBehalfOfContentOwner: parsed.onBehalfOfContentOwner,
              xgafv: parsed.xgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              fields: parsed.fields,
              key: parsed.key,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
            }
          )
        ),
    },
    {
      name: "group_items_list",
      description: "Returns the group items that match the API request parameters (GET /v2/groupItems).",
      method: "GET",
      path: "/v2/groupItems",
      operationId: "youtubeAnalytics.groupItems.list",
      inputSchema: listGroupItemsSchema,
      handler: (input) =>
        run(listGroupItemsSchema, input, async (parsed): Promise<ListGroupItemsResponse> =>
          client.listGroupItems({
            groupId: parsed.groupId,
            onBehalfOfContentOwner: parsed.onBehalfOfContentOwner,
            xgafv: parsed.xgafv,
            accessToken: parsed.accessToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
          })
        ),
    },
    {
      name: "group_items_insert",
      description: "Creates a group item (POST /v2/groupItems).",
      method: "POST",
      path: "/v2/groupItems",
      operationId: "youtubeAnalytics.groupItems.insert",
      inputSchema: insertGroupItemSchema,
      handler: (input) =>
        run(insertGroupItemSchema, input, async (parsed): Promise<GroupItem> =>
          client.insertGroupItem(parsed.body, {
            onBehalfOfContentOwner: parsed.onBehalfOfContentOwner,
            xgafv: parsed.xgafv,
            accessToken: parsed.accessToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
          })
        ),
    },
    {
      name: "groups_delete",
      description: "Deletes a group (DELETE /v2/groups).",
      method: "DELETE",
      path: "/v2/groups",
      operationId: "youtubeAnalytics.groups.delete",
      inputSchema: deleteGroupSchema,
      handler: (input) =>
        run(deleteGroupSchema, input, async (parsed) =>
          client.deleteGroup({
            id: parsed.id,
            onBehalfOfContentOwner: parsed.onBehalfOfContentOwner,
            xgafv: parsed.xgafv,
            accessToken: parsed.accessToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
          })
        ),
    },
    {
      name: "groups_list",
      description:
        "Returns the groups that match the API request parameters, by ID or for the authenticated user (GET /v2/groups).",
      method: "GET",
      path: "/v2/groups",
      operationId: "youtubeAnalytics.groups.list",
      inputSchema: listGroupsSchema,
      handler: (input) =>
        run(listGroupsSchema, input, async (parsed) =>
          client.listGroups({
            id: parsed.id,
            mine: parsed.mine,
            onBehalfOfContentOwner: parsed.onBehalfOfContentOwner,
            pageToken: parsed.pageToken,
            xgafv: parsed.xgafv,
            accessToken: parsed.accessToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
          })
        ),
    },
    {
      name: "groups_insert",
      description: "Creates a group (POST /v2/groups).",
      method: "POST",
      path: "/v2/groups",
      operationId: "youtubeAnalytics.groups.insert",
      inputSchema: insertGroupSchema,
      handler: (input) =>
        run(insertGroupSchema, input, async (parsed): Promise<Group> =>
          client.insertGroup(parsed.body, {
            onBehalfOfContentOwner: parsed.onBehalfOfContentOwner,
            xgafv: parsed.xgafv,
            accessToken: parsed.accessToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
          })
        ),
    },
    {
      name: "groups_update",
      description: "Modifies a group, for example its title (PUT /v2/groups).",
      method: "PUT",
      path: "/v2/groups",
      operationId: "youtubeAnalytics.groups.update",
      inputSchema: updateGroupSchema,
      handler: (input) =>
        run(updateGroupSchema, input, async (parsed): Promise<Group> =>
          client.updateGroup(parsed.body, {
            onBehalfOfContentOwner: parsed.onBehalfOfContentOwner,
            xgafv: parsed.xgafv,
            accessToken: parsed.accessToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
          })
        ),
    },
    {
      name: "reports_query",
      description:
        "Retrieves YouTube Analytics reports for a channel or content owner over a date range (GET /v2/reports).",
      method: "GET",
      path: "/v2/reports",
      operationId: "youtubeAnalytics.reports.query",
      inputSchema: queryReportsSchema,
      handler: (input) =>
        run(queryReportsSchema, input, async (parsed): Promise<QueryResponse> =>
          client.queryReports({
            currency: parsed.currency,
            dimensions: parsed.dimensions,
            endDate: parsed.endDate,
            filters: parsed.filters,
            ids: parsed.ids,
            includeHistoricalChannelData: parsed.includeHistoricalChannelData,
            maxResults: parsed.maxResults,
            metrics: parsed.metrics,
            sort: parsed.sort,
            startDate: parsed.startDate,
            startIndex: parsed.startIndex,
            xgafv: parsed.xgafv,
            accessToken: parsed.accessToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: YouTubeAnalyticsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new YouTubeAnalyticsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new YouTubeAnalyticsClient());

export type { ClientOptions };
