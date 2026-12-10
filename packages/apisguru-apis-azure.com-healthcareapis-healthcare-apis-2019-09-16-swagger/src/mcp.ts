import { z } from "zod";
import {
  ApiError,
  HealthcareApisClient,
  type CheckNameAvailabilityParameters,
  type OperationListResult,
  type OperationResultsDescription,
  type ServicesDescription,
  type ServicesDescriptionListResult,
  type ServicesNameAvailabilityInfo,
  type ServicesPatchDescription,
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

/** Semantic MCP server exposing every operation of the Azure Healthcare APIs. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-healthcareapis-healthcare-apis-2019-09-16-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription identifier.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group that contains the service instance.");
const resourceNameSchema = z
  .string()
  .min(3)
  .max(24)
  .describe("The name of the service instance.");
const locationNameSchema = z.string().min(1).describe("The location of the operation.");
const operationResultIdSchema = z.string().min(1).describe("The ID of the operation result to get.");

const serviceKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: z
      .object({
        name: z.string().min(1).describe("The name of the service instance to check."),
        type: z
          .string()
          .min(1)
          .describe("The fully qualified resource type which includes provider namespace."),
      })
      .strict()
      .describe("Set the name parameter to the name of the service instance to check."),
  })
  .strict();

const operationResultSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    locationName: locationNameSchema,
    operationResultId: operationResultIdSchema,
  })
  .strict();

const listServicesSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const accessPolicySchema = z
  .object({
    objectId: z
      .string()
      .min(1)
      .describe("An Azure AD object ID (User or Apps) allowed access to the FHIR service."),
  })
  .strict();

const servicesPropertiesSchema = z
  .object({
    accessPolicies: z.array(accessPolicySchema).min(1).describe("The access policies."),
    authenticationConfiguration: z
      .object({
        audience: z.string().optional().describe("The audience url for the service."),
        authority: z.string().optional().describe("The authority url for the service."),
        smartProxyEnabled: z
          .boolean()
          .optional()
          .describe("If the SMART on FHIR proxy is enabled."),
      })
      .strict()
      .optional(),
    corsConfiguration: z
      .object({
        allowCredentials: z.boolean().optional().describe("If credentials are allowed via CORS."),
        headers: z.array(z.string()).optional().describe("The headers to be allowed via CORS."),
        maxAge: z.number().int().min(0).max(99999).optional().describe("The max age for CORS."),
        methods: z.array(z.string()).optional().describe("The methods to be allowed via CORS."),
        origins: z.array(z.string()).optional().describe("The origins to be allowed via CORS."),
      })
      .strict()
      .optional(),
    cosmosDbConfiguration: z
      .object({
        offerThroughput: z
          .number()
          .int()
          .min(400)
          .max(10000)
          .optional()
          .describe("The provisioned throughput for the backing database."),
      })
      .strict()
      .optional(),
    provisioningState: z
      .enum([
        "Deleting",
        "Succeeded",
        "Creating",
        "Accepted",
        "Verifying",
        "Updating",
        "Failed",
        "Canceled",
        "Deprovisioned",
      ])
      .optional()
      .describe("The provisioning state of the service instance."),
  })
  .strict();

const servicesDescriptionSchema = z
  .object({
    etag: z.string().optional().describe("An etag used for optimistic concurrency."),
    id: z.string().optional().describe("The resource identifier."),
    kind: z.enum(["fhir", "fhir-Stu3", "fhir-R4"]).describe("The kind of the service."),
    location: z.string().min(1).describe("The resource location."),
    name: z.string().optional().describe("The resource name."),
    tags: z.record(z.string()).optional().describe("The resource tags."),
    type: z.string().optional().describe("The resource type."),
    properties: servicesPropertiesSchema.optional().describe("The properties of a service instance."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: servicesDescriptionSchema.describe("The service instance metadata."),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: z
      .object({
        tags: z.record(z.string()).optional().describe("Instance tags."),
      })
      .strict()
      .describe("The service instance metadata and security metadata."),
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
export function createMcpTools(client: HealthcareApisClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Healthcare service REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.HealthcareApis/operations",
      operationId: "Operations_List",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async (): Promise<OperationListResult> =>
          client.listOperations()
        ),
    },
    {
      name: "services_check_name_availability",
      description: "Check if a service instance name is available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/checkNameAvailability",
      operationId: "Services_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<ServicesNameAvailabilityInfo> =>
            client.checkNameAvailability(
              parsed.subscriptionId,
              parsed.body as CheckNameAvailabilityParameters
            )
        ),
    },
    {
      name: "operation_results_get",
      description: "Get the operation result for a long running operation.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/locations/{locationName}/operationresults/{operationResultId}",
      operationId: "OperationResults_Get",
      inputSchema: operationResultSchema,
      handler: (input) =>
        run(
          operationResultSchema,
          input,
          async (parsed): Promise<OperationResultsDescription> =>
            client.getOperationResult(
              parsed.subscriptionId,
              parsed.locationName,
              parsed.operationResultId
            )
        ),
    },
    {
      name: "services_list",
      description: "Get all the service instances in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/services",
      operationId: "Services_List",
      inputSchema: listServicesSchema,
      handler: (input) =>
        run(
          listServicesSchema,
          input,
          async (parsed): Promise<ServicesDescriptionListResult> =>
            client.listServices(parsed.subscriptionId)
        ),
    },
    {
      name: "services_list_by_resource_group",
      description: "Get all the service instances in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services",
      operationId: "Services_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<ServicesDescriptionListResult> =>
            client.listServicesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "services_delete",
      description: "Delete a service instance.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
      operationId: "Services_Delete",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(serviceKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteService(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName
          );
          return null;
        }),
    },
    {
      name: "services_get",
      description: "Get the metadata of a service instance.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
      operationId: "Services_Get",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          async (parsed): Promise<ServicesDescription> =>
            client.getService(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "services_update",
      description: "Update the metadata of a service instance.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
      operationId: "Services_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<ServicesDescription> =>
            client.updateService(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceName,
              parsed.body as ServicesPatchDescription
            )
        ),
    },
    {
      name: "services_create_or_update",
      description: "Create or update the metadata of a service instance.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
      operationId: "Services_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ServicesDescription> =>
            client.createOrUpdateService(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceName,
              parsed.body as ServicesDescription
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HealthcareApisClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HealthcareApisClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HealthcareApisClient());
