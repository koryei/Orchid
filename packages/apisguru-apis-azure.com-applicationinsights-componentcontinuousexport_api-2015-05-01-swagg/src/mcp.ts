import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationInsightsComponentExportConfiguration,
  type ApplicationInsightsComponentExportConfigurationListResult,
  type ApplicationInsightsComponentExportRequest,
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

/** Semantic MCP server exposing every operation of the Continuous Export API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-componentcontinuousexport_api-2015-05-01-swagg";
const SERVER_VERSION = "0.0.1";

const EXPORT_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/exportconfiguration";
const EXPORT_ID_BASE = `${EXPORT_BASE}/{exportId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target subscription.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation (defaults to 2015-05-01).");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group. The name is case insensitive.");

const resourceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Application Insights component resource.");

const exportIdSchema = z
  .string()
  .min(1)
  .describe(
    "The Continuous Export configuration ID. This is unique within an Application Insights component."
  );

const exportRequestSchema = z
  .object({
    DestinationAccountId: z.string().optional().describe("The name of destination storage account."),
    DestinationAddress: z
      .string()
      .optional()
      .describe("The SAS URL for the destination storage container. It must grant write permission."),
    DestinationStorageLocationId: z
      .string()
      .optional()
      .describe("The location ID of the destination storage container."),
    DestinationStorageSubscriptionId: z
      .string()
      .optional()
      .describe("The subscription ID of the destination storage container."),
    DestinationType: z.string().optional().describe("The Continuous Export destination type. Has to be 'Blob'."),
    IsEnabled: z
      .string()
      .optional()
      .describe("Set to 'true' to create an enabled configuration, otherwise 'false'."),
    NotificationQueueEnabled: z.string().optional().describe("Deprecated."),
    NotificationQueueUri: z.string().optional().describe("Deprecated."),
    RecordTypes: z
      .string()
      .optional()
      .describe("The document types to be exported, as comma separated values."),
  })
  .strict()
  .describe("Properties that need to be specified to configure a Continuous Export.");

const componentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    exportConfiguration: exportRequestSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const exportIdParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    exportId: exportIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    exportId: exportIdSchema,
    exportConfiguration: exportRequestSchema,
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
      name: "export_configurations_list",
      description: "Gets a list of Continuous Export configuration of an Application Insights component.",
      method: "GET",
      path: EXPORT_BASE,
      operationId: "ExportConfigurations_List",
      inputSchema: componentSchema,
      handler: (input) =>
        run(
          componentSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentExportConfigurationListResult> =>
            client.listExportConfigurations(
              { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "export_configurations_create",
      description: "Create a Continuous Export configuration of an Application Insights component.",
      method: "POST",
      path: EXPORT_BASE,
      operationId: "ExportConfigurations_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(
          createSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentExportConfigurationListResult> => {
            const body: ApplicationInsightsComponentExportRequest = parsed.exportConfiguration;
            return client.createExportConfiguration(
              { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "export_configurations_delete",
      description: "Delete a Continuous Export configuration of an Application Insights component.",
      method: "DELETE",
      path: EXPORT_ID_BASE,
      operationId: "ExportConfigurations_Delete",
      inputSchema: exportIdParamsSchema,
      handler: (input) =>
        run(
          exportIdParamsSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentExportConfiguration> =>
            client.deleteExportConfiguration(
              {
                resourceGroupName: parsed.resourceGroupName,
                resourceName: parsed.resourceName,
                exportId: parsed.exportId,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "export_configurations_get",
      description: "Get the Continuous Export configuration for this export id.",
      method: "GET",
      path: EXPORT_ID_BASE,
      operationId: "ExportConfigurations_Get",
      inputSchema: exportIdParamsSchema,
      handler: (input) =>
        run(
          exportIdParamsSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentExportConfiguration> =>
            client.getExportConfiguration(
              {
                resourceGroupName: parsed.resourceGroupName,
                resourceName: parsed.resourceName,
                exportId: parsed.exportId,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "export_configurations_update",
      description: "Update the Continuous Export configuration for this export id.",
      method: "PUT",
      path: EXPORT_ID_BASE,
      operationId: "ExportConfigurations_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentExportConfiguration> => {
            const body: ApplicationInsightsComponentExportRequest = parsed.exportConfiguration;
            return client.updateExportConfiguration(
              {
                resourceGroupName: parsed.resourceGroupName,
                resourceName: parsed.resourceName,
                exportId: parsed.exportId,
              },
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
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
