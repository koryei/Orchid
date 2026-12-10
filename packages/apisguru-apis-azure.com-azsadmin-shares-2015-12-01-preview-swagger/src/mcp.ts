import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type MetricDefinitionList,
  type MetricList,
  type Share,
  type ShareList,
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

/** Semantic MCP server exposing every operation of the shares API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-shares-2015-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SHARES_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/shares";
const SHARE_PATH = `${SHARES_PATH}/{shareName}`;

const subscriptionIdSchema = z.string().min(1).describe("Subscription Id.");
const resourceGroupNameSchema = z.string().min(1).describe("Resource group name.");
const farmIdSchema = z.string().min(1).describe("Farm Id.");
const shareNameSchema = z.string().min(1).describe("Share name.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("REST Api Version query parameter, e.g. 2015-12-01-preview");

const collectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    farmId: farmIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const scopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    farmId: farmIdSchema,
    shareName: shareNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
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
      name: "shares_list",
      description: `Returns a list of storage shares. GET ${SHARES_PATH}`,
      method: "GET",
      path: SHARES_PATH,
      operationId: "Shares_List",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, (parsed): Promise<ShareList> =>
          client.sharesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "shares_get",
      description: `Returns a storage share. GET ${SHARE_PATH}`,
      method: "GET",
      path: SHARE_PATH,
      operationId: "Shares_Get",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, (parsed): Promise<Share> =>
          client.sharesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            shareName: parsed.shareName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "shares_list_metric_definitions",
      description: `Returns a list of metric definitions for a storage share. GET ${SHARE_PATH}/metricdefinitions`,
      method: "GET",
      path: `${SHARE_PATH}/metricdefinitions`,
      operationId: "Shares_ListMetricDefinitions",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, (parsed): Promise<MetricDefinitionList> =>
          client.sharesListMetricDefinitions({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            shareName: parsed.shareName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "shares_list_metrics",
      description: `Returns a list of metrics for a storage share. GET ${SHARE_PATH}/metrics`,
      method: "GET",
      path: `${SHARE_PATH}/metrics`,
      operationId: "Shares_ListMetrics",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, (parsed): Promise<MetricList> =>
          client.sharesListMetrics({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            shareName: parsed.shareName,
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
