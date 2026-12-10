import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationInsightsComponent,
  type ApplicationInsightsComponentListResult,
  type ClientOptions,
  type ComponentPurgeResponse,
  type ComponentPurgeStatusResponse,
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

/** Semantic MCP server exposing every operation of the Components RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-components_api-2015-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const COMPONENTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Insights/components";
const RESOURCE_GROUP_COMPONENTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components";
const COMPONENT_PATH = `${RESOURCE_GROUP_COMPONENTS_PATH}/{resourceName}`;
const PURGE_STATUS_PATH = `${COMPONENT_PATH}/operations/{purgeId}`;
const PURGE_PATH = `${COMPONENT_PATH}/purge`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2015-05-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive");

const resourceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Application Insights component resource");

const purgeIdSchema = z
  .string()
  .min(1)
  .describe("The Id of the purge operation whose status is returned");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const componentPropertiesSchema = z
  .object({
    Application_Type: z.enum(["web", "other"]).describe("Type of application being monitored"),
    DisableIpMasking: z.boolean().optional().describe("Disable IP masking"),
    Flow_Type: z.enum(["Bluefield"]).optional(),
    HockeyAppId: z.string().optional(),
    ImmediatePurgeDataOn30Days: z.boolean().optional(),
    Request_Source: z.enum(["rest"]).optional(),
    RetentionInDays: z.number().int().optional(),
    SamplingPercentage: z.number().optional(),
  })
  .passthrough()
  .describe("Properties that define an Application Insights component resource");

const componentSchema = z
  .object({
    kind: z.string().min(1).describe("The kind of application that this component refers to"),
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: componentPropertiesSchema.optional(),
  })
  .passthrough()
  .describe("An Application Insights component definition");

const tagsResourceSchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict()
  .describe("A container holding only the Tags for a resource");

const purgeFilterSchema = z
  .object({
    column: z.string().optional().describe("The column of the table over which the query runs"),
    key: z.string().optional().describe("Custom dimension name used when filtering custom dimensions"),
    operator: z
      .string()
      .optional()
      .describe("Query operator: ==, =~, in, in~, >, >=, <, <=, between"),
    value: z
      .unknown()
      .optional()
      .describe("The value the operator works over (number, string, or array of values)"),
  })
  .strict();

const purgeBodySchema = z
  .object({
    table: z.string().min(1).describe("Table from which to purge data"),
    filters: z
      .array(purgeFilterSchema)
      .describe("The set of columns and filters (queries) to run over them to purge the data"),
  })
  .strict()
  .describe("Describes the body of a purge request for an App Insights component");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const componentParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const componentBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: componentSchema,
  })
  .strict();

const tagsBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: tagsResourceSchema,
  })
  .strict();

const purgeStatusSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    purgeId: purgeIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const purgeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: purgeBodySchema,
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
      name: "components_list",
      description:
        "Gets a list of all Application Insights components within a subscription from GET " +
        `${COMPONENTS_PATH}.`,
      method: "GET",
      path: COMPONENTS_PATH,
      operationId: "Components_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ApplicationInsightsComponentListResult> =>
          client.componentsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "components_list_by_resource_group",
      description:
        "Gets a list of Application Insights components within a resource group from GET " +
        `${RESOURCE_GROUP_COMPONENTS_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_COMPONENTS_PATH,
      operationId: "Components_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentListResult> =>
            client.componentsListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "components_get",
      description: `Returns an Application Insights component from GET ${COMPONENT_PATH}.`,
      method: "GET",
      path: COMPONENT_PATH,
      operationId: "Components_Get",
      inputSchema: componentParamsSchema,
      handler: (input) =>
        run(componentParamsSchema, input, async (parsed): Promise<ApplicationInsightsComponent> =>
          client.componentsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "components_create_or_update",
      description:
        "Creates (or updates) an Application Insights component from PUT " +
        `${COMPONENT_PATH}. InstrumentationKey and AppId cannot be changed.`,
      method: "PUT",
      path: COMPONENT_PATH,
      operationId: "Components_CreateOrUpdate",
      inputSchema: componentBodySchema,
      handler: (input) =>
        run(componentBodySchema, input, async (parsed): Promise<ApplicationInsightsComponent> =>
          client.componentsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ApplicationInsightsComponent
          )
        ),
    },
    {
      name: "components_update_tags",
      description:
        "Updates an existing component's tags from PATCH " +
        `${COMPONENT_PATH}. To update other fields use components_create_or_update.`,
      method: "PATCH",
      path: COMPONENT_PATH,
      operationId: "Components_UpdateTags",
      inputSchema: tagsBodySchema,
      handler: (input) =>
        run(tagsBodySchema, input, async (parsed): Promise<ApplicationInsightsComponent> =>
          client.componentsUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            },
            { tags: parsed.body.tags }
          )
        ),
    },
    {
      name: "components_delete",
      description: `Deletes an Application Insights component from DELETE ${COMPONENT_PATH}.`,
      method: "DELETE",
      path: COMPONENT_PATH,
      operationId: "Components_Delete",
      inputSchema: componentParamsSchema,
      handler: (input) =>
        run(componentParamsSchema, input, async (parsed): Promise<undefined> => {
          await client.componentsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "components_get_purge_status",
      description: `Get status for an ongoing purge operation from GET ${PURGE_STATUS_PATH}.`,
      method: "GET",
      path: PURGE_STATUS_PATH,
      operationId: "Components_GetPurgeStatus",
      inputSchema: purgeStatusSchema,
      handler: (input) =>
        run(purgeStatusSchema, input, async (parsed): Promise<ComponentPurgeStatusResponse> =>
          client.componentsGetPurgeStatus({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            purgeId: parsed.purgeId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "components_purge",
      description:
        "Purges data in an Application Insights component by a set of user-defined filters from POST " +
        `${PURGE_PATH}. Purge requests are throttled at 50 requests per hour.`,
      method: "POST",
      path: PURGE_PATH,
      operationId: "Components_Purge",
      inputSchema: purgeSchema,
      handler: (input) =>
        run(purgeSchema, input, async (parsed): Promise<ComponentPurgeResponse> =>
          client.componentsPurge(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            },
            { table: parsed.body.table, filters: parsed.body.filters }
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
