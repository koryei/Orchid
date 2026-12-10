import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AddressValidationOutput,
  type AvailableSkusResult,
  type JobResource,
  type JobResourceList,
  type OperationList,
  type RegionConfigurationResponse,
  type ShipmentPickUpResponse,
  type UnencryptedCredentialsList,
  type ValidationResponse,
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

/** Semantic MCP server exposing every operation of the Azure Data Box API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-databox-2019-09-01-swagger";
const SERVER_VERSION = "2019-09-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("The Azure resource group name");
const location = z.string().min(1).describe("Azure region, e.g. westus");
const jobName = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[-\w.]+$/)
  .describe("The Data Box job name (3-24 alphanumeric, underscore, dash or dot characters)");
const skipToken = z.string().optional().describe("Page continuation token");

const shippingAddress = z
  .object({
    addressType: z.enum(["None", "Residential", "Commercial"]).optional(),
    city: z.string().optional(),
    companyName: z.string().optional(),
    country: z.string().min(1),
    postalCode: z.string().min(1),
    stateOrProvince: z.string().optional(),
    streetAddress1: z.string().min(1),
    streetAddress2: z.string().optional(),
    streetAddress3: z.string().optional(),
    zipExtendedCode: z.string().optional(),
  })
  .strict();

const transportPreferences = z
  .object({ preferredShipmentType: z.enum(["CustomerManaged", "MicrosoftManaged"]) })
  .strict();

const notificationPreference = z
  .object({
    sendNotification: z.boolean(),
    stageName: z.enum(["DevicePrepared", "Dispatched", "Delivered", "PickedUp", "AtAzureDC", "DataCopy"]),
  })
  .strict();

const contactDetails = z
  .object({
    contactName: z.string().min(1),
    emailList: z.array(z.string()),
    mobile: z.string().optional(),
    notificationPreference: z.array(notificationPreference).optional(),
    phone: z.string().min(1),
    phoneExtension: z.string().optional(),
  })
  .strict();

const sku = z
  .object({
    displayName: z.string().optional(),
    family: z.string().optional(),
    name: z.enum(["DataBox", "DataBoxDisk", "DataBoxHeavy"]).optional(),
  })
  .strict();

const destinationAccountDetails = z
  .object({
    accountId: z.string().optional(),
    dataDestinationType: z.enum(["StorageAccount", "ManagedDisk"]),
    sharePassword: z.string().optional(),
  })
  .strict();

const jobDetails = z
  .object({
    contactDetails,
    destinationAccountDetails: z.array(destinationAccountDetails),
    expectedDataSizeInTerabytes: z.number().int().optional(),
    jobDetailsType: z.enum(["DataBox", "DataBoxDisk", "DataBoxHeavy"]),
    preferences: z
      .object({
        preferredDataCenterRegion: z.array(z.string()).optional(),
        transportPreferences: transportPreferences.optional(),
      })
      .strict()
      .optional(),
    shippingAddress,
  })
  .strict();

const jobResource = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1),
    name: z.string().optional(),
    properties: z
      .object({
        deliveryInfo: z.object({ scheduledDateTime: z.string().optional() }).strict().optional(),
        deliveryType: z.enum(["NonScheduled", "Scheduled"]).optional(),
        details: jobDetails,
      })
      .strict(),
    sku: sku.optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const jobUpdateParameter = z
  .object({
    properties: z
      .object({
        destinationAccountDetails: z.array(destinationAccountDetails).optional(),
        details: z
          .object({ contactDetails: contactDetails.optional(), shippingAddress: shippingAddress.optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const availableSkuRequest = z
  .object({
    country: z.string().min(1).describe("ISO country code for hardware shipment"),
    location: z.string().min(1).describe("Location for data transfer"),
    skuNames: z.array(z.enum(["DataBox", "DataBoxDisk", "DataBoxHeavy"])).optional(),
    transferType: z.enum(["ImportToAzure"]),
  })
  .strict();

const regionConfigurationRequest = z
  .object({
    scheduleAvailabilityRequest: z
      .object({
        skuName: z.enum(["DataBox", "DataBoxDisk", "DataBoxHeavy"]),
        storageLocation: z.string().min(1),
      })
      .strict()
      .optional(),
    transportAvailabilityRequest: z
      .object({ skuName: z.enum(["DataBox", "DataBoxDisk", "DataBoxHeavy"]).optional() })
      .strict()
      .optional(),
  })
  .strict();

const validateAddressBody = z
  .object({
    deviceType: z.enum(["DataBox", "DataBoxDisk", "DataBoxHeavy"]),
    shippingAddress,
    transportPreferences: transportPreferences.optional(),
    validationType: z.literal("ValidateAddress"),
  })
  .strict();

const validationRequest = z
  .object({
    individualRequestDetails: z.array(
      z
        .object({
          validationType: z.enum([
            "ValidateAddress",
            "ValidateDataDestinationDetails",
            "ValidateSubscriptionIsAllowedToCreateJob",
            "ValidatePreferences",
            "ValidateCreateOrderLimit",
            "ValidateSkuAvailability",
          ]),
        })
        .passthrough()
    ),
    validationCategory: z.literal("JobCreationValidation"),
  })
  .strict();

const shipmentPickUpRequest = z
  .object({
    endTime: z.string().min(1).describe("Latest pick up time in the local time of the pick up area"),
    shipmentLocation: z.string().min(1).describe("Shipment location in the pickup place, e.g. front desk"),
    startTime: z.string().min(1).describe("Earliest pick up time in the local time of the pick up area"),
  })
  .strict();

const cancellationReason = z.object({ reason: z.string().min(1) }).strict();

const emptySchema = z.object({}).strict();
const paginationSchema = z.object({ subscriptionId, skipToken }).strict();
const resourceGroupPaginationSchema = z.object({ subscriptionId, resourceGroupName, skipToken }).strict();
const jobKeySchema = z.object({ subscriptionId, resourceGroupName, jobName }).strict();
const jobGetSchema = z
  .object({ subscriptionId, resourceGroupName, jobName, expand: z.string().optional() })
  .strict();
const jobCreateSchema = z.object({ subscriptionId, resourceGroupName, jobName, body: jobResource }).strict();
const jobUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    jobName,
    body: jobUpdateParameter,
    ifMatch: z.string().optional().describe("ETag the job must match for the patch to be applied"),
  })
  .strict();
const shipmentPickUpSchema = z
  .object({ subscriptionId, resourceGroupName, jobName, body: shipmentPickUpRequest })
  .strict();
const cancelJobSchema = z.object({ subscriptionId, resourceGroupName, jobName, body: cancellationReason }).strict();
const availableSkusSchema = z
  .object({ subscriptionId, location, body: availableSkuRequest })
  .strict();
const availableSkusByResourceGroupSchema = z
  .object({ subscriptionId, resourceGroupName, location, body: availableSkuRequest })
  .strict();
const regionConfigurationSchema = z
  .object({ subscriptionId, location, body: regionConfigurationRequest })
  .strict();
const validateAddressSchema = z
  .object({ subscriptionId, location, body: validateAddressBody })
  .strict();
const validateInputsSchema = z
  .object({ subscriptionId, location, body: validationRequest })
  .strict();
const validateInputsByResourceGroupSchema = z
  .object({ subscriptionId, resourceGroupName, location, body: validationRequest })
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
      name: "operations_list",
      description: "List all supported Azure Data Box REST operations from GET /providers/Microsoft.DataBox/operations.",
      method: "GET",
      path: "/providers/Microsoft.DataBox/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<OperationList> => client.listOperations()),
    },
    {
      name: "jobs_list",
      description: "List every Data Box job in a subscription, optionally continuing from a skip token.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/jobs",
      operationId: "Jobs_List",
      inputSchema: paginationSchema,
      handler: (input) =>
        run(paginationSchema, input, async (parsed): Promise<JobResourceList> =>
          client.listJobs({ subscriptionId: parsed.subscriptionId, skipToken: parsed.skipToken })
        ),
    },
    {
      name: "service_list_available_skus",
      description: "List the Data Box skus available for a subscription and location.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/availableSkus",
      operationId: "Service_ListAvailableSkus",
      inputSchema: availableSkusSchema,
      handler: (input) =>
        run(availableSkusSchema, input, async (parsed): Promise<AvailableSkusResult> =>
          client.listAvailableSkus({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            body: parsed.body,
          })
        ),
    },
    {
      name: "service_region_configuration",
      description: "Get schedule and transport configuration details for a region.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/regionConfiguration",
      operationId: "Service_RegionConfiguration",
      inputSchema: regionConfigurationSchema,
      handler: (input) =>
        run(regionConfigurationSchema, input, async (parsed): Promise<RegionConfigurationResponse> =>
          client.regionConfiguration({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            body: parsed.body,
          })
        ),
    },
    {
      name: "service_validate_address",
      description: "Validate a customer shipping address and return alternate addresses if any.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/validateAddress",
      operationId: "Service_ValidateAddress",
      inputSchema: validateAddressSchema,
      handler: (input) =>
        run(validateAddressSchema, input, async (parsed): Promise<AddressValidationOutput> =>
          client.validateAddress({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            body: parsed.body,
          })
        ),
    },
    {
      name: "service_validate_inputs",
      description: "Run all pre-job creation validations for a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/validateInputs",
      operationId: "Service_ValidateInputs",
      inputSchema: validateInputsSchema,
      handler: (input) =>
        run(validateInputsSchema, input, async (parsed): Promise<ValidationResponse> =>
          client.validateInputs({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            body: parsed.body,
          })
        ),
    },
    {
      name: "jobs_list_by_resource_group",
      description: "List every Data Box job inside a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs",
      operationId: "Jobs_ListByResourceGroup",
      inputSchema: resourceGroupPaginationSchema,
      handler: (input) =>
        run(resourceGroupPaginationSchema, input, async (parsed): Promise<JobResourceList> =>
          client.listJobsByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            skipToken: parsed.skipToken,
          })
        ),
    },
    {
      name: "jobs_delete",
      description: "Delete a Data Box job, waiting for the long running operation to be accepted.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      operationId: "Jobs_Delete",
      inputSchema: jobKeySchema,
      handler: (input) =>
        run(jobKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteJob({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
          });
        }),
    },
    {
      name: "jobs_get",
      description: "Get the details of a Data Box job, optionally expanding stage details.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      operationId: "Jobs_Get",
      inputSchema: jobGetSchema,
      handler: (input) =>
        run(jobGetSchema, input, async (parsed): Promise<JobResource> =>
          client.getJob({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "jobs_update",
      description: "Patch the mutable properties of an existing Data Box job.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      operationId: "Jobs_Update",
      inputSchema: jobUpdateSchema,
      handler: (input) =>
        run(jobUpdateSchema, input, async (parsed): Promise<JobResource> =>
          client.updateJob({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            body: parsed.body,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "jobs_create",
      description: "Create a new Data Box job with the specified parameters.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      operationId: "Jobs_Create",
      inputSchema: jobCreateSchema,
      handler: (input) =>
        run(jobCreateSchema, input, async (parsed): Promise<JobResource> =>
          client.createJob({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            body: parsed.body,
          })
        ),
    },
    {
      name: "jobs_book_shipment_pick_up",
      description: "Book a shipment pick up window for the device of a Data Box job.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/bookShipmentPickUp",
      operationId: "Jobs_BookShipmentPickUp",
      inputSchema: shipmentPickUpSchema,
      handler: (input) =>
        run(shipmentPickUpSchema, input, async (parsed): Promise<ShipmentPickUpResponse> =>
          client.bookShipmentPickUp({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            body: parsed.body,
          })
        ),
    },
    {
      name: "jobs_cancel",
      description: "Cancel a Data Box job with a cancellation reason.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/cancel",
      operationId: "Jobs_Cancel",
      inputSchema: cancelJobSchema,
      handler: (input) =>
        run(cancelJobSchema, input, async (parsed): Promise<void> => {
          await client.cancelJob({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            body: parsed.body,
          });
        }),
    },
    {
      name: "jobs_list_credentials",
      description: "List the unencrypted secrets related to a Data Box job.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/listCredentials",
      operationId: "Jobs_ListCredentials",
      inputSchema: jobKeySchema,
      handler: (input) =>
        run(jobKeySchema, input, async (parsed): Promise<UnencryptedCredentialsList> =>
          client.listCredentials({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
          })
        ),
    },
    {
      name: "service_list_available_skus_by_resource_group",
      description: "List the Data Box skus available for a resource group and location.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/locations/{location}/availableSkus",
      operationId: "Service_ListAvailableSkusByResourceGroup",
      inputSchema: availableSkusByResourceGroupSchema,
      handler: (input) =>
        run(availableSkusByResourceGroupSchema, input, async (parsed): Promise<AvailableSkusResult> =>
          client.listAvailableSkusByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            body: parsed.body,
          })
        ),
    },
    {
      name: "service_validate_inputs_by_resource_group",
      description: "Run all pre-job creation validations for a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/locations/{location}/validateInputs",
      operationId: "Service_ValidateInputsByResourceGroup",
      inputSchema: validateInputsByResourceGroupSchema,
      handler: (input) =>
        run(validateInputsByResourceGroupSchema, input, async (parsed): Promise<ValidationResponse> =>
          client.validateInputsByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            body: parsed.body,
          })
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
