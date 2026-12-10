import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityParameters,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure Healthcare APIs management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-healthcareapis-healthcare-apis-2018-08-20-preview-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis";
const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription identifier.");

const apiVersionSchema = z
  .string()
  .min(10)
  .optional()
  .describe("The version of the API override (defaults to 2018-08-20-preview).");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group that contains the service instance.");

const resourceNameSchema = z
  .string()
  .min(3)
  .max(24)
  .describe("The name of the service instance.");

const locationNameSchema = z.string().min(1).describe("The location of the operation.");

const operationResultIdSchema = z.string().min(1).describe("The ID of the operation result to get.");

const accessPolicySchema = z
  .object({
    objectId: z
      .string()
      .regex(/^(([0-9A-Fa-f]{8}[-]?(?:[0-9A-Fa-f]{4}[-]?){3}[0-9A-Fa-f]{12}){1})+$/)
      .describe("An object ID that is allowed access to the FHIR service."),
  })
  .strict();

const accessPoliciesSchema = z.array(accessPolicySchema).min(1).describe("The access policies of the service instance.");

const authenticationConfigurationSchema = z
  .object({
    audience: z.string().optional().describe("The audience url for the service"),
    authority: z.string().optional().describe("The authority url for the service"),
    smartProxyEnabled: z.boolean().optional().describe("If the SMART on FHIR proxy is enabled"),
  })
  .strict();

const corsConfigurationSchema = z
  .object({
    allowCredentials: z.boolean().optional().describe("If credentials are allowed via CORS."),
    headers: z.array(z.string()).optional().describe("The headers to be allowed via CORS."),
    maxAge: z.number().int().min(0).max(99999).optional().describe("The max age to be allowed via CORS."),
    methods: z.array(z.string()).optional().describe("The methods to be allowed via CORS."),
    origins: z
      .array(
        z
          .string()
          .regex(/^(?:(?:(?:[hH][tT][tT][pP](?:[sS]|)):\/\/(?:[a-zA-Z0-9-]+[.]?)+(?::[0-9]{1,5})?|[*]))$/)
      )
      .optional()
      .describe("The origins to be allowed via CORS."),
  })
  .strict();

const cosmosDbConfigurationSchema = z
  .object({
    offerThroughput: z
      .number()
      .int()
      .min(400)
      .max(10000)
      .optional()
      .describe("The provisioned throughput for the backing database."),
  })
  .strict();

const servicePropertiesSchema = z
  .object({
    accessPolicies: accessPoliciesSchema,
    authenticationConfiguration: authenticationConfigurationSchema.optional(),
    corsConfiguration: corsConfigurationSchema.optional(),
    cosmosDbConfiguration: cosmosDbConfigurationSchema.optional(),
  })
  .strict();

const serviceDescriptionSchema = z
  .object({
    location: z.string().min(1).describe("The resource location."),
    kind: z.enum(["fhir", "fhir-Stu3", "fhir-R4"]).describe("The kind of the service."),
    tags: z.record(z.string()).optional().describe("The resource tags."),
    etag: z.string().optional().describe("An etag associated with the resource."),
    properties: servicePropertiesSchema.optional(),
  })
  .strict();

const patchDescriptionSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Instance tags"),
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: z.string().min(1).describe("The name of the service instance to check."),
    type: z
      .string()
      .min(1)
      .describe("The fully qualified resource type which includes provider namespace."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationResultSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    locationName: locationNameSchema,
    operationResultId: operationResultIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const serviceParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    service: serviceDescriptionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    parameters: patchDescriptionSchema,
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
      name: "operations_list",
      description: "Lists all of the available Healthcare service REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.HealthcareApis/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "services_check_name_availability",
      description: "Check if a service instance name is available.",
      method: "POST",
      path: `${PROVIDER_BASE}/checkNameAvailability`,
      operationId: "Services_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed): Promise<ServicesNameAvailabilityInfo> => {
          const body: CheckNameAvailabilityParameters = { name: parsed.name, type: parsed.type };
          return client.checkNameAvailability(body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "operation_results_get",
      description: "Get the operation result for a long running operation.",
      method: "GET",
      path: `${PROVIDER_BASE}/locations/{locationName}/operationresults/{operationResultId}`,
      operationId: "OperationResults_Get",
      inputSchema: operationResultSchema,
      handler: (input) =>
        run(operationResultSchema, input, async (parsed): Promise<OperationResultsDescription> =>
          client.getOperationResult(
            { locationName: parsed.locationName, operationResultId: parsed.operationResultId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "services_list",
      description: "Get all the service instances in a subscription.",
      method: "GET",
      path: `${PROVIDER_BASE}/services`,
      operationId: "Services_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ServicesDescriptionListResult> =>
          client.listServices({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "services_list_by_resource_group",
      description: "Get all the service instances in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services",
      operationId: "Services_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ServicesDescriptionListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "services_delete",
      description: "Delete a service instance (long running operation).",
      method: "DELETE",
      path: SERVICE_BASE,
      operationId: "Services_Delete",
      inputSchema: serviceParamsSchema,
      handler: (input) =>
        run(serviceParamsSchema, input, async (parsed): Promise<null> => {
          await client.deleteService(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "services_get",
      description: "Get the metadata of a service instance.",
      method: "GET",
      path: SERVICE_BASE,
      operationId: "Services_Get",
      inputSchema: serviceParamsSchema,
      handler: (input) =>
        run(serviceParamsSchema, input, async (parsed): Promise<ServicesDescription> =>
          client.getService(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "services_update",
      description: "Update the metadata of a service instance (long running operation).",
      method: "PATCH",
      path: SERVICE_BASE,
      operationId: "Services_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<ServicesDescription> => {
          const body: ServicesPatchDescription = parsed.parameters;
          return client.updateService(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "services_create_or_update",
      description: "Create or update the metadata of a service instance (long running operation).",
      method: "PUT",
      path: SERVICE_BASE,
      operationId: "Services_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ServicesDescription> => {
          const body: ServicesDescription = parsed.service;
          return client.createOrUpdateService(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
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
