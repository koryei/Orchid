import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountFilter,
  type AccountFilterCollection,
  type ClientOptions,
} from "./client";
import { ACCOUNT_FILTER_TEMPLATE, ACCOUNT_FILTERS_TEMPLATE } from "./paths";

export { ACCOUNT_FILTER_TEMPLATE, ACCOUNT_FILTERS_TEMPLATE } from "./paths";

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

/** Semantic MCP server exposing every operation of the Account Filters API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-accountfilters-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The unique identifier for a Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group within the Azure subscription.");

const accountNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-z0-9]+$/)
  .describe("The Media Services account name, 3-24 lowercase alphanumeric characters.");

const filterNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[-\w.]+$/)
  .describe("The Account Filter name.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-07-01).");

const trackPropertyConditionSchema = z
  .object({
    operation: z.enum(["Equal", "NotEqual"]).describe("The track property condition operation."),
    property: z
      .enum(["Unknown", "Type", "Name", "Language", "FourCC", "Bitrate"])
      .describe("The track property type."),
    value: z.string().describe("The track property value."),
  })
  .strict();

const trackSelectionSchema = z
  .object({
    trackSelections: z
      .array(trackPropertyConditionSchema)
      .describe("The track selections combined with a logical AND."),
  })
  .strict();

const firstQualitySchema = z
  .object({
    bitrate: z.number().int().describe("The first quality bitrate."),
  })
  .strict();

const presentationTimeRangeSchema = z
  .object({
    endTimestamp: z.number().int().optional().describe("The absolute end time boundary."),
    forceEndTimestamp: z.boolean().optional().describe("The indicator of forcing existing of end time stamp."),
    liveBackoffDuration: z.number().int().optional().describe("The relative to end right edge."),
    presentationWindowDuration: z.number().int().optional().describe("The relative to end sliding window."),
    startTimestamp: z.number().int().optional().describe("The absolute start time boundary."),
    timescale: z.number().int().optional().describe("The time scale of time stamps."),
  })
  .strict();

const mediaFilterPropertiesSchema = z
  .object({
    firstQuality: firstQualitySchema.optional(),
    presentationTimeRange: presentationTimeRangeSchema.optional(),
    tracks: z.array(trackSelectionSchema).optional().describe("The tracks selection conditions."),
  })
  .strict();

const accountFilterBodySchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource ID for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: mediaFilterPropertiesSchema.optional(),
  })
  .strict();

const accountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountFilterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    filterName: filterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountFilterBodyInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    filterName: filterNameSchema,
    body: accountFilterBodySchema,
    apiVersion: apiVersionSchema,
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

function accountParams(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
}): { subscriptionId: string; resourceGroupName: string; accountName: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    accountName: parsed.accountName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "account_filters_list",
      description:
        "Lists the Account Filters in a Media Services account, following @odata.nextLink paging via GET /accountFilters.",
      method: "GET",
      path: ACCOUNT_FILTERS_TEMPLATE,
      operationId: "AccountFilters_List",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<AccountFilterCollection> =>
          client.accountFiltersList(accountParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "account_filters_delete",
      description: "Deletes an Account Filter from the Media Services account via DELETE /accountFilters/{filterName}.",
      method: "DELETE",
      path: ACCOUNT_FILTER_TEMPLATE,
      operationId: "AccountFilters_Delete",
      inputSchema: accountFilterSchema,
      handler: (input) =>
        run(accountFilterSchema, input, async (parsed): Promise<void> =>
          client.accountFiltersDelete(
            {
              ...accountParams(parsed),
              filterName: parsed.filterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "account_filters_get",
      description: "Gets the details of one Account Filter in the Media Services account via GET /accountFilters/{filterName}.",
      method: "GET",
      path: ACCOUNT_FILTER_TEMPLATE,
      operationId: "AccountFilters_Get",
      inputSchema: accountFilterSchema,
      handler: (input) =>
        run(accountFilterSchema, input, async (parsed): Promise<AccountFilter> =>
          client.accountFiltersGet(
            {
              ...accountParams(parsed),
              filterName: parsed.filterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "account_filters_update",
      description:
        "Updates an existing Account Filter (tracks, first quality, presentation time range) via PATCH /accountFilters/{filterName}.",
      method: "PATCH",
      path: ACCOUNT_FILTER_TEMPLATE,
      operationId: "AccountFilters_Update",
      inputSchema: accountFilterBodyInputSchema,
      handler: (input) =>
        run(accountFilterBodyInputSchema, input, async (parsed): Promise<AccountFilter> =>
          client.accountFiltersUpdate(
            {
              ...accountParams(parsed),
              filterName: parsed.filterName,
            },
            parsed.body as AccountFilter,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "account_filters_create_or_update",
      description: "Creates or updates an Account Filter in the Media Services account via PUT /accountFilters/{filterName}.",
      method: "PUT",
      path: ACCOUNT_FILTER_TEMPLATE,
      operationId: "AccountFilters_CreateOrUpdate",
      inputSchema: accountFilterBodyInputSchema,
      handler: (input) =>
        run(accountFilterBodyInputSchema, input, async (parsed): Promise<AccountFilter> =>
          client.accountFiltersCreateOrUpdate(
            {
              ...accountParams(parsed),
              filterName: parsed.filterName,
            },
            parsed.body as AccountFilter,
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
