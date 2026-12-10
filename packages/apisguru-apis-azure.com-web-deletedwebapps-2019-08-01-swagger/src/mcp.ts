import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DeletedWebApp,
  type DeletedWebAppCollection,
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

/** Semantic MCP server exposing every operation of the DeletedWebApps API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-deletedwebapps-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Your Azure subscription ID (GUID-formatted string)");
const location = z.string().min(1).describe("Azure location of the deleted site, e.g. West US 2");
const deletedSiteId = z.string().min(1).describe("The numeric ID of the deleted app, e.g. 12345");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Optional api-version override, defaults to 2019-08-01");

const listSchema = z.object({ subscriptionId, apiVersion }).strict();

const listByLocationSchema = z.object({ subscriptionId, location, apiVersion }).strict();

const getByLocationSchema = z.object({ subscriptionId, location, deletedSiteId, apiVersion }).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "deleted_web_apps_list",
      description:
        "Get all deleted apps for a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/deletedSites.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/deletedSites",
      operationId: "DeletedWebApps_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DeletedWebAppCollection> =>
          client.listDeletedWebApps({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "deleted_web_apps_list_by_location",
      description:
        "Get all deleted apps for a subscription at a location from GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites",
      operationId: "DeletedWebApps_ListByLocation",
      inputSchema: listByLocationSchema,
      handler: (input) =>
        run(listByLocationSchema, input, async (parsed): Promise<DeletedWebAppCollection> =>
          client.listDeletedWebAppsByLocation({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "deleted_web_apps_get_by_location",
      description:
        "Get one deleted app for a subscription at a location from GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites/{deletedSiteId}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites/{deletedSiteId}",
      operationId: "DeletedWebApps_GetDeletedWebAppByLocation",
      inputSchema: getByLocationSchema,
      handler: (input) =>
        run(getByLocationSchema, input, async (parsed): Promise<DeletedWebApp> =>
          client.getDeletedWebAppByLocation({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            deletedSiteId: parsed.deletedSiteId,
            apiVersion: parsed.apiVersion,
          })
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
