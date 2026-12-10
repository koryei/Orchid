import { z } from "zod";
import {
  ApiError,
  IotSecuritySolutionsClient,
  type IoTSecuritySolutionModel,
  type IoTSecuritySolutionProperties,
  type IoTSecuritySolutionsList,
  type RecommendationConfigurationList,
  type UpdateIotSecuritySolutionData,
  type UserDefinedResourcesProperties,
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

/** Semantic MCP server exposing every operation of the IoT Security Solutions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-iotsecuritysolutions-2017-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .regex(/^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/, "Must be a valid Azure subscription GUID")
  .describe("Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "Invalid resource group name")
  .describe("The name of the resource group within the user's subscription.");
const solutionNameSchema = z.string().min(1).describe("The solution manager name.");
const filterSchema = z
  .string()
  .optional()
  .describe("Filter the IoT security solutions using OData syntax; supports filtering by iotHubs.");

const userDefinedResourcesSchema: z.ZodType<UserDefinedResourcesProperties> = z
  .object({
    query: z
      .string()
      .nullable()
      .describe("Azure Resource Graph query representing the solution's user defined resources."),
    querySubscriptions: z
      .array(z.string())
      .nullable()
      .describe("List of Azure subscription ids on which the user defined resources query should be executed."),
  })
  .strict();

const recommendationConfigurationSchema = z
  .object({
    name: z.string().optional().describe("The recommendation name."),
    recommendationType: z.string().optional().describe("The recommendation type."),
    status: z.enum(["Disabled", "Enabled"]).describe("Recommendation status."),
  })
  .strict();

const recommendationConfigurationListSchema: z.ZodType<RecommendationConfigurationList> = z.array(
  recommendationConfigurationSchema
);

const solutionPropertiesSchema: z.ZodType<IoTSecuritySolutionProperties> = z
  .object({
    autoDiscoveredResources: z
      .array(z.string())
      .optional()
      .describe("Resources automatically discovered as relevant to the security solution."),
    disabledDataSources: z
      .array(z.enum(["TwinData"]))
      .optional()
      .describe("Disabled data sources. Disabling these data sources compromises the system."),
    displayName: z.string().describe("Resource display name."),
    export: z
      .array(z.enum(["RawEvents"]))
      .optional()
      .describe("List of additional export to workspace data options."),
    iotHubs: z.array(z.string()).describe("IoT Hub resource IDs."),
    recommendationsConfiguration: recommendationConfigurationListSchema
      .optional()
      .describe("List of recommendation configuration."),
    status: z.enum(["Enabled", "Disabled"]).optional().describe("Security solution status."),
    userDefinedResources: userDefinedResourcesSchema.optional(),
    workspace: z.string().describe("Workspace resource ID."),
  })
  .strict();

const tagsSchema = z.record(z.string()).optional().describe("Resource tags.");

const solutionModelSchema: z.ZodType<IoTSecuritySolutionModel> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().optional().describe("The resource location."),
    properties: solutionPropertiesSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const updateSolutionSchema: z.ZodType<UpdateIotSecuritySolutionData> = z
  .object({
    tags: tagsSchema,
    recommendationsConfiguration: recommendationConfigurationListSchema.optional(),
    userDefinedResources: userDefinedResourcesSchema.optional(),
  })
  .strict();

const listSubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, filter: filterSchema }).strict();

const listGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    filter: filterSchema,
  })
  .strict();

const solutionKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    solutionName: solutionNameSchema,
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    solutionName: solutionNameSchema,
    body: solutionModelSchema.describe("The security solution data."),
  })
  .strict();

const updatePayloadSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    solutionName: solutionNameSchema,
    body: updateSolutionSchema.describe("The security solution data."),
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
export function createMcpTools(client: IotSecuritySolutionsClient): readonly McpTool[] {
  return [
    {
      name: "iot_security_solutions_list",
      description: "Use to list every IoT security solution in a subscription, optionally filtered by IoT Hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/iotSecuritySolutions",
      operationId: "IoTSecuritySolutions_List",
      inputSchema: listSubscriptionSchema,
      handler: (input) =>
        run(
          listSubscriptionSchema,
          input,
          async (parsed): Promise<IoTSecuritySolutionsList> =>
            client.listBySubscription(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "iot_security_solutions_list_by_resource_group",
      description: "Use to list every IoT security solution inside one resource group of a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions",
      operationId: "IoTSecuritySolutionsResourceGroup_List",
      inputSchema: listGroupSchema,
      handler: (input) =>
        run(
          listGroupSchema,
          input,
          async (parsed): Promise<IoTSecuritySolutionsList> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "iot_security_solution_get",
      description: "Use to fetch the details of one specific IoT security solution by name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
      operationId: "IotSecuritySolution_Get",
      inputSchema: solutionKeySchema,
      handler: (input) =>
        run(
          solutionKeySchema,
          input,
          async (parsed): Promise<IoTSecuritySolutionModel> =>
            client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.solutionName)
        ),
    },
    {
      name: "iot_security_solution_create",
      description: "Use to create or fully replace an IoT security solution with the given definition.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
      operationId: "IotSecuritySolution_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(
          createSchema,
          input,
          async (parsed): Promise<IoTSecuritySolutionModel> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.solutionName,
              parsed.body
            )
        ),
    },
    {
      name: "iot_security_solution_update",
      description: "Use to update the tags or user defined resources of an existing IoT security solution.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
      operationId: "IotSecuritySolution_Update",
      inputSchema: updatePayloadSchema,
      handler: (input) =>
        run(
          updatePayloadSchema,
          input,
          async (parsed): Promise<IoTSecuritySolutionModel> =>
            client.update(parsed.subscriptionId, parsed.resourceGroupName, parsed.solutionName, parsed.body)
        ),
    },
    {
      name: "iot_security_solution_delete",
      description: "Use to delete an IoT security solution; succeeds when the solution is removed or absent.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
      operationId: "IotSecuritySolution_Delete",
      inputSchema: solutionKeySchema,
      handler: (input) =>
        run(solutionKeySchema, input, async (parsed): Promise<null> => {
          await client.remove(parsed.subscriptionId, parsed.resourceGroupName, parsed.solutionName);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IotSecuritySolutionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IotSecuritySolutionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IotSecuritySolutionsClient());
