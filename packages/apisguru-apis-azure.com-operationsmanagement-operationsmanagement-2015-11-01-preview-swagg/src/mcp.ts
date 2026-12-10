import { z } from "zod";
import {
  ApiError,
  OperationsManagementClient,
  type ClientOptions,
  type ManagementAssociation,
  type ManagementAssociationPropertiesList,
  type ManagementConfiguration,
  type ManagementConfigurationPropertiesList,
  type OperationListResult,
  type Solution,
  type SolutionPropertiesList,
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

/** Semantic MCP server exposing every operation of the OperationsManagement RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-operationsmanagement-operationsmanagement-2015-11-01-preview-swagg";
const SERVER_VERSION = "0.0.1";

const OMS = "Microsoft.OperationsManagement";

const OPERATIONS_PATH = `/providers/${OMS}/operations`;
const ASSOCIATIONS_SUB_PATH = `/subscriptions/{subscriptionId}/providers/${OMS}/ManagementAssociations`;
const CONFIGURATIONS_SUB_PATH = `/subscriptions/{subscriptionId}/providers/${OMS}/ManagementConfigurations`;
const SOLUTIONS_SUB_PATH = `/subscriptions/{subscriptionId}/providers/${OMS}/solutions`;
const CONFIGURATION_PATH = `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/${OMS}/ManagementConfigurations/{managementConfigurationName}`;
const SOLUTIONS_RG_PATH = `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/${OMS}/solutions`;
const SOLUTION_PATH = `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/${OMS}/solutions/{solutionName}`;
const ASSOCIATION_PATH = `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/${OMS}/ManagementAssociations/{managementAssociationName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2015-11-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "resource group names may only contain letters, digits, -, _, ., ( and )")
  .describe("The name of the resource group (case insensitive)");

const managementConfigurationNameSchema = z
  .string()
  .min(1)
  .describe("User Management Configuration Name");

const solutionNameSchema = z.string().min(1).describe("User Solution Name");

const providerNameSchema = z.string().min(1).describe("Provider name for the parent resource");
const resourceTypeSchema = z.string().min(1).describe("Resource type for the parent resource");
const resourceNameSchema = z.string().min(1).describe("Parent resource name");
const managementAssociationNameSchema = z.string().min(1).describe("User ManagementAssociation Name");

const armParameterSchema = z
  .object({
    name: z.string().optional().describe("name of the parameter"),
    value: z.string().optional().describe("value for the parameter, as a JSON token string"),
  })
  .strict();

const managementConfigurationBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional(),
    properties: z
      .object({
        applicationId: z.string().optional().describe("The applicationId of the appliance"),
        parameters: z.array(armParameterSchema).describe("Parameters to run the ARM template"),
        parentResourceType: z.string().describe("The type of the parent resource"),
        provisioningState: z.string().optional(),
        template: z.record(z.unknown()).describe("The ARM template to deploy"),
      })
      .strict()
      .optional(),
    type: z.string().optional(),
  })
  .strict()
  .describe("ManagementConfiguration resource payload");

const managementAssociationBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional(),
    properties: z
      .object({
        applicationId: z.string().describe("The applicationId of the appliance for this association"),
      })
      .strict()
      .optional(),
    type: z.string().optional(),
  })
  .strict()
  .describe("ManagementAssociation resource payload");

const solutionBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional(),
    plan: z
      .object({
        name: z.string().optional(),
        product: z.string().optional(),
        promotionCode: z.string().optional(),
        publisher: z.string().optional(),
      })
      .strict()
      .optional(),
    properties: z
      .object({
        containedResources: z.array(z.string()).optional(),
        provisioningState: z.string().optional(),
        referencedResources: z.array(z.string()).optional(),
        workspaceResourceId: z.string().describe("Workspace where the solution will be deployed"),
      })
      .strict()
      .optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional(),
  })
  .strict()
  .describe("Solution resource payload");

const solutionPatchBodySchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags") })
  .strict()
  .describe("The properties of a Solution that can be patched");

const listSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const configurationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managementConfigurationName: managementConfigurationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const configurationBodySchema = configurationSchema
  .extend({ body: managementConfigurationBodySchema })
  .strict();

const solutionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    solutionName: solutionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const solutionWithBodySchema = solutionSchema.extend({ body: solutionBodySchema }).strict();
const solutionPatchSchema = solutionSchema.extend({ body: solutionPatchBodySchema }).strict();

const associationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    providerName: providerNameSchema,
    resourceType: resourceTypeSchema,
    resourceName: resourceNameSchema,
    managementAssociationName: managementAssociationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const associationWithBodySchema = associationSchema
  .extend({ body: managementAssociationBodySchema })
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
export function createMcpTools(client: OperationsManagementClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: `Lists all of the available OperationsManagement Rest API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "management_associations_list_by_subscription",
      description: `Retrieves the ManagementAssociations list for the subscription from GET ${ASSOCIATIONS_SUB_PATH}.`,
      method: "GET",
      path: ASSOCIATIONS_SUB_PATH,
      operationId: "ManagementAssociations_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ManagementAssociationPropertiesList> =>
          client.managementAssociationsListBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "management_configurations_list_by_subscription",
      description: `Retrieves the ManagementConfigurations list for the subscription from GET ${CONFIGURATIONS_SUB_PATH}.`,
      method: "GET",
      path: CONFIGURATIONS_SUB_PATH,
      operationId: "ManagementConfigurations_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ManagementConfigurationPropertiesList> =>
          client.managementConfigurationsListBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "solutions_list_by_subscription",
      description: `Retrieves both first and third party solutions for the subscription from GET ${SOLUTIONS_SUB_PATH}.`,
      method: "GET",
      path: SOLUTIONS_SUB_PATH,
      operationId: "Solutions_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SolutionPropertiesList> =>
          client.solutionsListBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "management_configurations_delete",
      description: `Deletes the ManagementConfiguration in the subscription from DELETE ${CONFIGURATION_PATH}.`,
      method: "DELETE",
      path: CONFIGURATION_PATH,
      operationId: "ManagementConfigurations_Delete",
      inputSchema: configurationSchema,
      handler: (input) =>
        run(configurationSchema, input, async (parsed): Promise<undefined> =>
          client.managementConfigurationsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            managementConfigurationName: parsed.managementConfigurationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "management_configurations_get",
      description: `Retrieves the user ManagementConfiguration from GET ${CONFIGURATION_PATH}.`,
      method: "GET",
      path: CONFIGURATION_PATH,
      operationId: "ManagementConfigurations_Get",
      inputSchema: configurationSchema,
      handler: (input) =>
        run(configurationSchema, input, async (parsed): Promise<ManagementConfiguration> =>
          client.managementConfigurationsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            managementConfigurationName: parsed.managementConfigurationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "management_configurations_create_or_update",
      description: `Creates or updates the ManagementConfiguration from PUT ${CONFIGURATION_PATH}.`,
      method: "PUT",
      path: CONFIGURATION_PATH,
      operationId: "ManagementConfigurations_CreateOrUpdate",
      inputSchema: configurationBodySchema,
      handler: (input) =>
        run(configurationBodySchema, input, async (parsed): Promise<ManagementConfiguration> =>
          client.managementConfigurationsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            managementConfigurationName: parsed.managementConfigurationName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "solutions_list_by_resource_group",
      description: `Retrieves both first and third party solutions for the resource group from GET ${SOLUTIONS_RG_PATH}.`,
      method: "GET",
      path: SOLUTIONS_RG_PATH,
      operationId: "Solutions_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<SolutionPropertiesList> =>
          client.solutionsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "solutions_delete",
      description: `Deletes the solution in the subscription from DELETE ${SOLUTION_PATH}.`,
      method: "DELETE",
      path: SOLUTION_PATH,
      operationId: "Solutions_Delete",
      inputSchema: solutionSchema,
      handler: (input) =>
        run(solutionSchema, input, async (parsed): Promise<undefined> =>
          client.solutionsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            solutionName: parsed.solutionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "solutions_get",
      description: `Retrieves the user solution from GET ${SOLUTION_PATH}.`,
      method: "GET",
      path: SOLUTION_PATH,
      operationId: "Solutions_Get",
      inputSchema: solutionSchema,
      handler: (input) =>
        run(solutionSchema, input, async (parsed): Promise<Solution> =>
          client.solutionsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            solutionName: parsed.solutionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "solutions_update",
      description: `Patches a Solution (only tags are supported) from PATCH ${SOLUTION_PATH}.`,
      method: "PATCH",
      path: SOLUTION_PATH,
      operationId: "Solutions_Update",
      inputSchema: solutionPatchSchema,
      handler: (input) =>
        run(solutionPatchSchema, input, async (parsed): Promise<Solution> =>
          client.solutionsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            solutionName: parsed.solutionName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "solutions_create_or_update",
      description: `Creates or updates the Solution from PUT ${SOLUTION_PATH}.`,
      method: "PUT",
      path: SOLUTION_PATH,
      operationId: "Solutions_CreateOrUpdate",
      inputSchema: solutionWithBodySchema,
      handler: (input) =>
        run(solutionWithBodySchema, input, async (parsed): Promise<Solution> =>
          client.solutionsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            solutionName: parsed.solutionName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "management_associations_delete",
      description: `Deletes the ManagementAssociation in the subscription from DELETE ${ASSOCIATION_PATH}.`,
      method: "DELETE",
      path: ASSOCIATION_PATH,
      operationId: "ManagementAssociations_Delete",
      inputSchema: associationSchema,
      handler: (input) =>
        run(associationSchema, input, async (parsed): Promise<undefined> =>
          client.managementAssociationsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            providerName: parsed.providerName,
            resourceType: parsed.resourceType,
            resourceName: parsed.resourceName,
            managementAssociationName: parsed.managementAssociationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "management_associations_get",
      description: `Retrieves the user ManagementAssociation from GET ${ASSOCIATION_PATH}.`,
      method: "GET",
      path: ASSOCIATION_PATH,
      operationId: "ManagementAssociations_Get",
      inputSchema: associationSchema,
      handler: (input) =>
        run(associationSchema, input, async (parsed): Promise<ManagementAssociation> =>
          client.managementAssociationsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            providerName: parsed.providerName,
            resourceType: parsed.resourceType,
            resourceName: parsed.resourceName,
            managementAssociationName: parsed.managementAssociationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "management_associations_create_or_update",
      description: `Creates or updates the ManagementAssociation from PUT ${ASSOCIATION_PATH}.`,
      method: "PUT",
      path: ASSOCIATION_PATH,
      operationId: "ManagementAssociations_CreateOrUpdate",
      inputSchema: associationWithBodySchema,
      handler: (input) =>
        run(associationWithBodySchema, input, async (parsed): Promise<ManagementAssociation> =>
          client.managementAssociationsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            providerName: parsed.providerName,
            resourceType: parsed.resourceType,
            resourceName: parsed.resourceName,
            managementAssociationName: parsed.managementAssociationName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OperationsManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OperationsManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OperationsManagementClient());

export type { ClientOptions };
