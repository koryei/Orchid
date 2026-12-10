import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type TagsResource,
  type WebTest,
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

/** Semantic MCP server exposing every operation of the Application Insights web tests API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-webtests_api-2015-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Insights/webtests";
const RESOURCE_GROUP_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests";
const COMPONENT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{componentName}/webtests";
const ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}";

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The ID of the target subscription."),
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The ID of the target subscription."),
    resourceGroupName: z
      .string()
      .min(1)
      .max(90)
      .regex(/^[-\w._()]+$/)
      .describe("The name of the resource group. The name is case insensitive."),
  })
  .strict();

const componentSchema = resourceGroupSchema
  .extend({
    componentName: z.string().min(1).describe("The name of the Application Insights component resource."),
  })
  .strict();

const webTestSchema = resourceGroupSchema
  .extend({
    webTestName: z.string().min(1).describe("The name of the Application Insights webtest resource."),
  })
  .strict();

const geolocationSchema = z
  .object({
    Id: z.string().optional().describe("Location ID for the webtest to run from."),
  })
  .strict()
  .describe("Geo-physical location to run a web test from.");

const webTestPropertiesSchema = z
  .object({
    Configuration: z
      .object({ WebTest: z.string().optional().describe("The XML specification of a WebTest to run.") })
      .strict()
      .optional()
      .describe("An XML configuration specification for a WebTest."),
    Description: z.string().optional().describe("Purpose/user defined descriptive test for this WebTest."),
    Enabled: z.boolean().optional().describe("Is the test actively being monitored."),
    Frequency: z.number().int().optional().describe("Interval in seconds between test runs for this WebTest."),
    Kind: z.enum(["ping", "multistep"]).optional().describe("The kind of web test this is."),
    Locations: z
      .array(geolocationSchema)
      .optional()
      .describe("A list of where to physically run the tests from."),
    Name: z.string().optional().describe("User defined name of this WebTest."),
    RetryEnabled: z.boolean().optional().describe("Allow for retries should this WebTest fail."),
    SyntheticMonitorId: z.string().optional().describe("Unique ID of this WebTest."),
    Timeout: z.number().int().optional().describe("Seconds until this WebTest will timeout and fail."),
    provisioningState: z.string().optional().describe("Current provisioning state of this resource."),
  })
  .strict();

const webTestResourceFieldsSchema = z.object({
  id: z.string().optional().describe("Azure resource Id."),
  location: z.string().optional().describe("Resource location."),
  name: z.string().optional().describe("Azure resource name."),
  tags: z.record(z.string()).optional().describe("Resource tags."),
  type: z.string().optional().describe("Azure resource type."),
});

const tagsResourceSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags") })
  .strict()
  .describe("A container holding only the Tags for a resource.");

const createOrUpdateSchema = webTestSchema
  .extend({
    body: webTestResourceFieldsSchema
      .extend({
        kind: z.enum(["ping", "multistep"]).optional().describe("The kind of web test that this web test watches."),
        properties: webTestPropertiesSchema.optional().describe("Metadata describing a web test."),
      })
      .strict()
      .describe("Properties that need to be specified to create or update a web test definition."),
  })
  .strict();

const updateTagsSchema = webTestSchema
  .extend({
    body: tagsResourceSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "web_tests_list",
      description: "Get all Application Insights web test definitions within a subscription (GET .../providers/Microsoft.Insights/webtests).",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "WebTests_List",
      inputSchema: subscriptionSchema,
      handler: (input) => run(subscriptionSchema, input, async (parsed) => client.listBySubscription(parsed)),
    },
    {
      name: "web_tests_list_by_component",
      description: "Get all Application Insights web tests defined for the specified component (GET .../components/{componentName}/webtests).",
      method: "GET",
      path: COMPONENT_PATH,
      operationId: "WebTests_ListByComponent",
      inputSchema: componentSchema,
      handler: (input) => run(componentSchema, input, async (parsed) => client.listByComponent(parsed)),
    },
    {
      name: "web_tests_list_by_resource_group",
      description: "Get all Application Insights web tests defined within a specified resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests).",
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "WebTests_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) => run(resourceGroupSchema, input, async (parsed) => client.listByResourceGroup(parsed)),
    },
    {
      name: "web_tests_delete",
      description: "Delete an Application Insights web test (DELETE .../webtests/{webTestName}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "WebTests_Delete",
      inputSchema: webTestSchema,
      handler: (input) =>
        run(webTestSchema, input, async (parsed) => {
          await client.delete(parsed);
          return { deleted: true, webTestName: parsed.webTestName };
        }),
    },
    {
      name: "web_tests_get",
      description: "Get a specific Application Insights web test definition (GET .../webtests/{webTestName}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "WebTests_Get",
      inputSchema: webTestSchema,
      handler: (input) => run(webTestSchema, input, async (parsed) => client.get(parsed)),
    },
    {
      name: "web_tests_update_tags",
      description: "Update the tags of an Application Insights web test definition (PATCH .../webtests/{webTestName}).",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "WebTests_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<WebTest> => {
          const body: TagsResource = { tags: parsed.body.tags };
          return client.updateTags(parsed, body);
        }),
    },
    {
      name: "web_tests_create_or_update",
      description: "Create or update an Application Insights web test definition (PUT .../webtests/{webTestName}).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "WebTests_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<WebTest> => {
          const body: WebTest = {
            id: parsed.body.id,
            location: parsed.body.location,
            name: parsed.body.name,
            tags: parsed.body.tags,
            type: parsed.body.type,
            kind: parsed.body.kind,
            properties: parsed.body.properties,
          };
          return client.createOrUpdate(parsed, body);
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
