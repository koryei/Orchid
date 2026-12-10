import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type IoTSecuritySolutionModel,
  type IoTSecuritySolutionsList,
  type UpdateIotSecuritySolutionData,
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

const SERVER_NAME = "apisguru-apis-azure.com-security-iotsecuritysolutions-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z
  .string()
  .min(1)
  .optional()
  .describe("Resource group name (defaults to the client one)");
const solutionName = z.string().min(1).describe("The name of the IoT Security solution");
const filter = z.string().optional().describe("OData filter, supports filtering by iotHubs");

const recommendationConfigurationProperties = z
  .object({
    name: z.string().optional(),
    recommendationType: z.enum([
      "IoT_ACRAuthentication",
      "IoT_AgentSendsUnutilizedMessages",
      "IoT_Baseline",
      "IoT_EdgeHubMemOptimize",
      "IoT_EdgeLoggingOptions",
      "IoT_InconsistentModuleSettings",
      "IoT_InstallAgent",
      "IoT_IPFilter_DenyAll",
      "IoT_IPFilter_PermissiveRule",
      "IoT_OpenPorts",
      "IoT_PermissiveFirewallPolicy",
      "IoT_PermissiveInputFirewallRules",
      "IoT_PermissiveOutputFirewallRules",
      "IoT_PrivilegedDockerOptions",
      "IoT_SharedCredentials",
      "IoT_VulnerableTLSCipherSuite",
    ]),
    status: z.enum(["Disabled", "Enabled"]),
  })
  .strict();

const recommendationConfigurationList = z.array(recommendationConfigurationProperties);

const userDefinedResourcesProperties = z
  .object({
    query: z.string().nullable(),
    querySubscriptions: z.array(z.string()).nullable(),
  })
  .strict();

const solutionProperties = z
  .object({
    autoDiscoveredResources: z.array(z.string()).optional(),
    disabledDataSources: z.array(z.enum(["TwinData"])).optional(),
    displayName: z.string(),
    export: z.array(z.enum(["RawEvents"])).optional(),
    iotHubs: z.array(z.string()),
    recommendationsConfiguration: recommendationConfigurationList.optional(),
    status: z.enum(["Enabled", "Disabled"]).optional(),
    unmaskedIpLoggingStatus: z.enum(["Disabled", "Enabled"]).optional(),
    userDefinedResources: userDefinedResourcesProperties.optional(),
    workspace: z.string(),
  })
  .strict();

const solutionModel = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string()).optional(),
    location: z.string().optional(),
    properties: solutionProperties.optional(),
  })
  .strict();

const updateSolutionData = z
  .object({
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        recommendationsConfiguration: recommendationConfigurationList.optional(),
        userDefinedResources: userDefinedResourcesProperties.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listBySubscriptionSchema = z.object({ subscriptionId, filter }).strict();
const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName, filter }).strict();
const solutionKeySchema = z.object({ subscriptionId, resourceGroupName, solutionName }).strict();
const updateSolutionSchema = z
  .object({ subscriptionId, resourceGroupName, solutionName, body: updateSolutionData })
  .strict();
const createOrUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, solutionName, body: solutionModel })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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
      name: "iot_security_solution_list_by_subscription",
      description:
        "Use this method to get the list of IoT Security solutions by subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/iotSecuritySolutions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/iotSecuritySolutions",
      operationId: "IotSecuritySolution_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<IoTSecuritySolutionsList> =>
            client.listBySubscription({ subscriptionId: parsed.subscriptionId, filter: parsed.filter })
        ),
    },
    {
      name: "iot_security_solution_list_by_resource_group",
      description:
        "Use this method to get the list IoT Security solutions organized by resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions",
      operationId: "IotSecuritySolution_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<IoTSecuritySolutionsList> =>
            client.listByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "iot_security_solution_delete",
      description: "Use this method to delete yours IoT Security solution.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
      operationId: "IotSecuritySolution_Delete",
      inputSchema: solutionKeySchema,
      handler: (input) =>
        run(solutionKeySchema, input, async (parsed): Promise<void> => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            solutionName: parsed.solutionName,
          });
        }),
    },
    {
      name: "iot_security_solution_get",
      description:
        "User this method to get details of a specific IoT Security solution based on solution name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
      operationId: "IotSecuritySolution_Get",
      inputSchema: solutionKeySchema,
      handler: (input) =>
        run(
          solutionKeySchema,
          input,
          async (parsed): Promise<IoTSecuritySolutionModel> =>
            client.get({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              solutionName: parsed.solutionName,
            })
        ),
    },
    {
      name: "iot_security_solution_update",
      description:
        "Use this method to update existing IoT Security solution tags or user defined resources. To update other fields use the CreateOrUpdate method.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
      operationId: "IotSecuritySolution_Update",
      inputSchema: updateSolutionSchema,
      handler: (input) =>
        run(
          updateSolutionSchema,
          input,
          async (parsed): Promise<IoTSecuritySolutionModel> =>
            client.update(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                solutionName: parsed.solutionName,
              },
              parsed.body satisfies UpdateIotSecuritySolutionData
            )
        ),
    },
    {
      name: "iot_security_solution_create_or_update",
      description: "Use this method to create or update yours IoT Security solution.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
      operationId: "IotSecuritySolution_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<IoTSecuritySolutionModel> =>
            client.createOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                solutionName: parsed.solutionName,
              },
              parsed.body satisfies IoTSecuritySolutionModel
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
