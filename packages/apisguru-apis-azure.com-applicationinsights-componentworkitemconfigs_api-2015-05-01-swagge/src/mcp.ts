import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type WorkItemConfiguration,
  type WorkItemConfigurationsListResult,
  type WorkItemCreateConfiguration,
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

/** Semantic MCP server exposing every operation of the work item configurations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-componentworkitemconfigs_api-2015-05-01-swagge";
const SERVER_VERSION = "0.0.1";

const COMPONENT_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}";
const CONFIGS_PATH = `${COMPONENT_BASE}/WorkItemConfigs`;
const CONFIG_PATH = `${CONFIGS_PATH}/{workItemConfigId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2015-05-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group. The name is case insensitive");

const resourceNameSchema = z.string().min(1).describe("The name of the Application Insights component resource");

const workItemConfigIdSchema = z
  .string()
  .min(1)
  .describe(
    "The unique work item configuration Id. This can be either friendly name of connector as defined in connector configuration"
  );

const componentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const workItemConfigSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    workItemConfigId: workItemConfigIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createConfigurationSchema = z
  .object({
    ConnectorDataConfiguration: z
      .string()
      .optional()
      .describe("Serialized JSON object for detailed properties"),
    ConnectorId: z.string().optional().describe("Unique connector id"),
    ValidateOnly: z.boolean().optional().describe("Boolean indicating validate only"),
    WorkItemProperties: z
      .record(z.string())
      .optional()
      .describe("Custom work item properties"),
  })
  .strict();

const componentWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: createConfigurationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const configWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    workItemConfigId: workItemConfigIdSchema,
    body: createConfigurationSchema,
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
      name: "work_item_configurations_get_default",
      description: "Gets default work item configurations that exist for the application.",
      method: "GET",
      path: `${COMPONENT_BASE}/DefaultWorkItemConfig`,
      operationId: "WorkItemConfigurations_GetDefault",
      inputSchema: componentSchema,
      handler: (input) =>
        run(componentSchema, input, async (parsed): Promise<WorkItemConfiguration> =>
          client.getDefaultWorkItemConfig(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "work_item_configurations_list",
      description: "Gets the list work item configurations that exist for the application.",
      method: "GET",
      path: CONFIGS_PATH,
      operationId: "WorkItemConfigurations_List",
      inputSchema: componentSchema,
      handler: (input) =>
        run(componentSchema, input, async (parsed): Promise<WorkItemConfigurationsListResult> =>
          client.listWorkItemConfigs(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "work_item_configurations_create",
      description: "Create a work item configuration for an Application Insights component.",
      method: "POST",
      path: CONFIGS_PATH,
      operationId: "WorkItemConfigurations_Create",
      inputSchema: componentWithBodySchema,
      handler: (input) =>
        run(componentWithBodySchema, input, async (parsed): Promise<WorkItemConfiguration> => {
          const body: WorkItemCreateConfiguration = parsed.body;
          return client.createWorkItemConfig(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "work_item_configurations_delete",
      description: "Delete a work item configuration of an Application Insights component.",
      method: "DELETE",
      path: CONFIG_PATH,
      operationId: "WorkItemConfigurations_Delete",
      inputSchema: workItemConfigSchema,
      handler: (input) =>
        run(workItemConfigSchema, input, async (parsed): Promise<null> => {
          await client.deleteWorkItemConfig(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              workItemConfigId: parsed.workItemConfigId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "work_item_configurations_get_item",
      description: "Gets specified work item configuration for an Application Insights component.",
      method: "GET",
      path: CONFIG_PATH,
      operationId: "WorkItemConfigurations_GetItem",
      inputSchema: workItemConfigSchema,
      handler: (input) =>
        run(workItemConfigSchema, input, async (parsed): Promise<WorkItemConfiguration> =>
          client.getWorkItemConfig(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              workItemConfigId: parsed.workItemConfigId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "work_item_configurations_update_item",
      description: "Update a work item configuration for an Application Insights component.",
      method: "PATCH",
      path: CONFIG_PATH,
      operationId: "WorkItemConfigurations_UpdateItem",
      inputSchema: configWithBodySchema,
      handler: (input) =>
        run(configWithBodySchema, input, async (parsed): Promise<WorkItemConfiguration> => {
          const body: WorkItemCreateConfiguration = parsed.body;
          return client.updateWorkItemConfig(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              workItemConfigId: parsed.workItemConfigId,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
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
