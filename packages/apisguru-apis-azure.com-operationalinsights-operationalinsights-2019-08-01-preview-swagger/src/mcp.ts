import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DataExport,
  type DataExportListResult,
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

/** Semantic MCP server exposing every operation of the Log Analytics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-operationalinsights-operationalinsights-2019-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const WORKSPACE_BASE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}";
const DATA_EXPORTS_PATH = `${WORKSPACE_BASE}/dataExports`;
const DATA_EXPORT_PATH = `${WORKSPACE_BASE}/dataExports/{dataExportName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The workspace's resource subscription ID.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The workspace's resource group name.");

const workspaceNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The Log Analytics workspace name.");

const dataExportNameSchema = z
  .string()
  .min(4)
  .max(63)
  .regex(/^[A-Za-z][A-Za-z0-9-]+[A-Za-z0-9]$/)
  .describe("The data export rule name (4-63 characters, alphanumeric or dashes).");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-08-01-preview).");

const destinationMetaDataSchema = z
  .object({
    eventHubName: z
      .string()
      .optional()
      .describe("Optional. Allows to define an Event Hub name. Not applicable when destination is Storage Account."),
  })
  .strict();

const destinationSchema = z
  .object({
    resourceId: z
      .string()
      .min(1)
      .describe("The destination resource ID copied from the Properties entry of the destination resource."),
    metaData: destinationMetaDataSchema.optional(),
  })
  .strict();

const dataExportPropertiesSchema = z
  .object({
    allTables: z.boolean().optional().describe("When true, all workspace tables are exported."),
    enable: z.boolean().optional().describe("Active when enabled."),
    dataExportId: z.string().optional().describe("The data export rule ID."),
    destination: destinationSchema.optional(),
    tableNames: z.array(z.string()).optional().describe("An array of tables to export, for example [\"Heartbeat\"]."),
  })
  .strict();

const dataExportBodySchema = z
  .object({
    properties: dataExportPropertiesSchema.optional(),
  })
  .strict();

const workspaceInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const dataExportInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    dataExportName: dataExportNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const dataExportBodyInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    dataExportName: dataExportNameSchema,
    body: dataExportBodySchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "data_export_list_by_workspace",
      description:
        "Lists the data export instances within a Log Analytics workspace via GET .../workspaces/{workspaceName}/dataExports.",
      method: "GET",
      path: DATA_EXPORTS_PATH,
      operationId: "DataExport_ListByWorkspace",
      inputSchema: workspaceInputSchema,
      handler: (input) =>
        run(workspaceInputSchema, input, async (parsed): Promise<DataExportListResult> =>
          client.dataExportListByWorkspace(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_export_delete",
      description: "Deletes the specified data export rule in a workspace via DELETE .../dataExports/{dataExportName}.",
      method: "DELETE",
      path: DATA_EXPORT_PATH,
      operationId: "DataExport_Delete",
      inputSchema: dataExportInputSchema,
      handler: (input) =>
        run(dataExportInputSchema, input, async (parsed): Promise<void> =>
          client.dataExportDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              dataExportName: parsed.dataExportName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_export_get",
      description: "Gets a data export instance via GET .../dataExports/{dataExportName}.",
      method: "GET",
      path: DATA_EXPORT_PATH,
      operationId: "DataExport_Get",
      inputSchema: dataExportInputSchema,
      handler: (input) =>
        run(dataExportInputSchema, input, async (parsed): Promise<DataExport> =>
          client.dataExportGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              dataExportName: parsed.dataExportName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_export_create_or_update",
      description: "Creates or updates a data export rule via PUT .../dataExports/{dataExportName}.",
      method: "PUT",
      path: DATA_EXPORT_PATH,
      operationId: "DataExport_CreateOrUpdate",
      inputSchema: dataExportBodyInputSchema,
      handler: (input) =>
        run(dataExportBodyInputSchema, input, async (parsed): Promise<DataExport> =>
          client.dataExportCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              dataExportName: parsed.dataExportName,
            },
            parsed.body as DataExport,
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
