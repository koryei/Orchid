import { z } from "zod";
import {
  AnalyticsClient,
  ApiError,
  type AnalyticsCollection,
  type AnalyticsDataFeed,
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

/** Semantic MCP server exposing every operation of the Analytics API v2.4. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-analytics-v2.4-openapi";
const SERVER_VERSION = "v2.4";

const common = {
  alt: z.literal("atom").optional().describe("Data format for the response."),
  fields: z.string().optional().describe("Selector specifying which fields to include."),
  key: z.string().optional().describe("API key identifying the calling project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Opaque string representing a user for quota purposes."),
  userIp: z.string().optional().describe("Deprecated. Use quotaUser instead."),
};

const paging = {
  "max-results": z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Maximum number of entries to include in this feed."),
  "start-index": z
    .number()
    .int()
    .min(1)
    .optional()
    .describe("Index of the first entity to retrieve."),
};

/** Path/identifier segment shared by account, property, profile and segment IDs. */
const idSegment = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(
      /^(?:~all|ga:[A-Za-z0-9_-]+|[A-Za-z0-9][A-Za-z0-9._:-]*)$/,
      `${label} must be a plain ID`
    )
    .describe(`${label} (example: ${example})`);

const collectionSchema = z.object({ ...paging, ...common }).strict();

const webPropertiesSchema = z
  .object({ accountId: idSegment("accountId", "123456"), ...paging, ...common })
  .strict();

const profilesSchema = z
  .object({
    accountId: idSegment("accountId", "123456"),
    webPropertyId: idSegment("webPropertyId", "UA-123456-1"),
    ...paging,
    ...common,
  })
  .strict();

const goalsSchema = z
  .object({
    accountId: idSegment("accountId", "123456"),
    webPropertyId: idSegment("webPropertyId", "UA-123456-1"),
    profileId: idSegment("profileId", "7654321"),
    ...paging,
    ...common,
  })
  .strict();

const dataSchema = z
  .object({
    ids: z.string().min(1).describe("Unique table ID of the form ga:XXXX."),
    "start-date": z.string().min(1).describe("Start date formatted as YYYY-MM-DD."),
    "end-date": z.string().min(1).describe("End date formatted as YYYY-MM-DD."),
    metrics: z.string().min(1).describe("Comma-separated Analytics metrics."),
    dimensions: z.string().optional().describe("Comma-separated Analytics dimensions."),
    filters: z.string().optional().describe("Comma-separated dimension or metric filters."),
    segment: z.string().optional().describe("Analytics advanced segment to apply."),
    sort: z.string().optional().describe("Comma-separated sort dimensions or metrics."),
    ...paging,
    ...common,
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
export function createMcpTools(client: AnalyticsClient): readonly McpTool[] {
  return [
    {
      name: "analytics_data_get",
      description:
        "Returns Analytics report data for a view (profile) from GET /data. Requires ids, start-date, end-date and metrics.",
      method: "GET",
      path: "/data",
      operationId: "analytics.data.get",
      inputSchema: dataSchema,
      handler: (input) =>
        run(dataSchema, input, async (parsed): Promise<AnalyticsDataFeed> => client.getData(parsed)),
    },
    {
      name: "analytics_management_accounts_list",
      description: "Lists all accounts to which the user has access from GET /management/accounts.",
      method: "GET",
      path: "/management/accounts",
      operationId: "analytics.management.accounts.list",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(
          collectionSchema,
          input,
          async (parsed): Promise<AnalyticsCollection> => client.listAccounts(parsed)
        ),
    },
    {
      name: "analytics_management_webproperties_list",
      description:
        "Lists web properties to which the user has access from GET /management/accounts/{accountId}/webproperties.",
      method: "GET",
      path: "/management/accounts/{accountId}/webproperties",
      operationId: "analytics.management.webproperties.list",
      inputSchema: webPropertiesSchema,
      handler: (input) =>
        run(webPropertiesSchema, input, async (parsed): Promise<AnalyticsCollection> => {
          const { accountId, ...query } = parsed;
          return client.listWebProperties({ accountId }, query);
        }),
    },
    {
      name: "analytics_management_profiles_list",
      description:
        "Lists views (profiles) to which the user has access from GET /management/accounts/{accountId}/webproperties/{webPropertyId}/profiles.",
      method: "GET",
      path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles",
      operationId: "analytics.management.profiles.list",
      inputSchema: profilesSchema,
      handler: (input) =>
        run(profilesSchema, input, async (parsed): Promise<AnalyticsCollection> => {
          const { accountId, webPropertyId, ...query } = parsed;
          return client.listProfiles({ accountId, webPropertyId }, query);
        }),
    },
    {
      name: "analytics_management_goals_list",
      description:
        "Lists goals to which the user has access from GET /management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/goals.",
      method: "GET",
      path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/goals",
      operationId: "analytics.management.goals.list",
      inputSchema: goalsSchema,
      handler: (input) =>
        run(goalsSchema, input, async (parsed): Promise<AnalyticsCollection> => {
          const { accountId, webPropertyId, profileId, ...query } = parsed;
          return client.listGoals({ accountId, webPropertyId, profileId }, query);
        }),
    },
    {
      name: "analytics_management_segments_list",
      description:
        "Lists advanced segments to which the user has access from GET /management/segments.",
      method: "GET",
      path: "/management/segments",
      operationId: "analytics.management.segments.list",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(
          collectionSchema,
          input,
          async (parsed): Promise<AnalyticsCollection> => client.listSegments(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AnalyticsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AnalyticsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AnalyticsClient());

export type { ClientOptions };
