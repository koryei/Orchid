import { z } from "zod";
import {
  ApiError,
  DataBoxClient,
  type AddressValidationOutput,
  type AvailableSkuRequest,
  type AvailableSkusResult,
  type CancellationReason,
  type JobResource,
  type JobResourceList,
  type JobResourceUpdateParameter,
  type OperationList,
  type ShipmentPickUpRequest,
  type ShipmentPickUpResponse,
  type UnencryptedCredentialsList,
  type ValidateAddress,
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

const SERVER_NAME = "apisguru-apis-azure.com-databox-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Subscription Id.");
const resourceGroupNameSchema = z.string().min(1).describe("The Resource Group Name.");
const jobNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[-\w.]+$/)
  .describe("The name of the job Resource within the resource group (3-24 alphanumeric, underscore, dash or dot).");
const locationSchema = z.string().min(1).describe("The location of the resource.");
const skipTokenSchema = z
  .string()
  .optional()
  .describe("$skipToken provides the next page in the list of jobs.");
const expandSchema = z.string().optional().describe("$expand provides details on the job stages.");
const ifMatchSchema = z
  .string()
  .optional()
  .describe("Defines the If-Match condition; the patch is applied only when the ETag matches.");

const skuNameSchema = z.enum(["DataBox", "DataBoxDisk", "DataBoxHeavy"]).describe("The sku name.");

const skuSchema = z
  .object({
    displayName: z.string().optional().describe("The display name of the sku."),
    family: z.string().optional().describe("The sku family."),
    name: skuNameSchema.describe("The sku name."),
  })
  .strict();

const shippingAddressSchema = z
  .object({
    addressType: z.enum(["None", "Residential", "Commercial"]).optional().describe("Type of address."),
    city: z.string().optional().describe("Name of the City."),
    companyName: z.string().optional().describe("Name of the company."),
    country: z.string().describe("Name of the Country."),
    postalCode: z.string().describe("Postal code."),
    stateOrProvince: z.string().optional().describe("Name of the State or Province."),
    streetAddress1: z.string().describe("Street Address line 1."),
    streetAddress2: z.string().optional().describe("Street Address line 2."),
    streetAddress3: z.string().optional().describe("Street Address line 3."),
    zipExtendedCode: z.string().optional().describe("Extended Zip Code."),
  })
  .strict();

const notificationPreferenceSchema = z
  .object({
    sendNotification: z.boolean().describe("Notification is required or not."),
    stageName: z
      .enum(["DevicePrepared", "Dispatched", "Delivered", "PickedUp", "AtAzureDC", "DataCopy"])
      .describe("Name of the stage."),
  })
  .strict();

const contactDetailsSchema = z
  .object({
    contactName: z.string().describe("Contact name of the person."),
    emailList: z.array(z.string()).describe("List of Email-ids to be notified about job progress."),
    mobile: z.string().optional().describe("Mobile number of the contact person."),
    notificationPreference: z
      .array(notificationPreferenceSchema)
      .optional()
      .describe("Notification preference for a job stage."),
    phone: z.string().describe("Phone number of the contact person."),
    phoneExtension: z.string().optional().describe("Phone extension number of the contact person."),
  })
  .strict();

const destinationAccountDetailsSchema = z
  .object({
    accountId: z.string().optional().describe("Arm Id of the destination where the data has to be moved."),
    dataDestinationType: z
      .enum(["UnknownType", "StorageAccount", "ManagedDisk"])
      .describe("Data Destination Type."),
  })
  .strict();

const jobPropertiesSchema = z
  .object({
    cancellationReason: z.string().optional().describe("Reason for cancellation."),
    details: z
      .object({
        contactDetails: contactDetailsSchema.describe("Contact details of the order."),
        destinationAccountDetails: z
          .array(destinationAccountDetailsSchema)
          .describe("Destination account details."),
        expectedDataSizeInTeraBytes: z
          .number()
          .int()
          .optional()
          .describe("The expected size of the data in terabytes."),
        jobDetailsType: z.enum(["DataBox", "DataBoxDisk", "DataBoxHeavy"]).describe("Indicates the type of job details."),
        preferences: z
          .object({ preferredDataCenterRegion: z.array(z.string()).optional() })
          .strict()
          .optional()
          .describe("Preferences related to the order."),
        shippingAddress: shippingAddressSchema.describe("Shipping address of the order."),
      })
      .strict()
      .optional()
      .describe("Details of the job."),
    isCancellable: z.boolean().optional().describe("Describes whether the job is cancellable or not."),
    isDeletable: z.boolean().optional().describe("Describes whether the job is deletable or not."),
    isShippingAddressEditable: z
      .boolean()
      .optional()
      .describe("Describes whether the shipping address is editable or not."),
    startTime: z.string().optional().describe("Time at which the job was started."),
    status: z
      .enum([
        "DeviceOrdered",
        "DevicePrepared",
        "Dispatched",
        "Delivered",
        "PickedUp",
        "AtAzureDC",
        "DataCopy",
        "Completed",
        "CompletedWithErrors",
        "Cancelled",
        "Failed_IssueReportedAtCustomer",
        "Failed_IssueDetectedAtAzureDC",
        "Aborted",
      ])
      .optional()
      .describe("Name of the stage which is in progress."),
  })
  .strict();

const jobResourceSchema: z.ZodType<JobResource> = z
  .object({
    id: z.string().optional().describe("Id of the object."),
    location: z.string().describe("The location of the resource."),
    name: z.string().optional().describe("Name of the object."),
    properties: jobPropertiesSchema.describe("Job properties."),
    sku: skuSchema.describe("The sku of the resource."),
    tags: z.record(z.string()).optional().describe("Key value pairs describing the resource."),
    type: z.string().optional().describe("Type of the object."),
  })
  .strict();

const updateJobParameterSchema: z.ZodType<JobResourceUpdateParameter> = z
  .object({
    properties: z
      .object({
        destinationAccountDetails: z.array(destinationAccountDetailsSchema).optional(),
        details: z
          .object({
            contactDetails: contactDetailsSchema.optional(),
            shippingAddress: shippingAddressSchema.optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional()
      .describe("Job properties for update."),
    tags: z.record(z.string()).optional().describe("Key value pairs describing the resource."),
  })
  .strict();

const availableSkuRequestSchema: z.ZodType<AvailableSkuRequest> = z
  .object({
    country: z.string().describe("ISO country code for hardware shipment."),
    location: z.string().describe("Location for data transfer."),
    skuNames: z.array(skuNameSchema).optional().describe("Sku names to filter for available skus."),
    transferType: z.enum(["ImportToAzure"]).describe("Type of the transfer."),
  })
  .strict();

const validateAddressSchema: z.ZodType<ValidateAddress> = z
  .object({
    deviceType: z.enum(["DataBox", "DataBoxDisk", "DataBoxHeavy"]).optional().describe("Device type for the job."),
    shippingAddress: shippingAddressSchema.describe("Shipping address of the customer."),
  })
  .strict();

const shipmentPickUpRequestSchema: z.ZodType<ShipmentPickUpRequest> = z
  .object({
    endTime: z.string().describe("Maximum date before which the pick up should commence."),
    shipmentLocation: z.string().describe("Shipment location in the pickup place, for example front desk."),
    startTime: z.string().describe("Minimum date after which the pick up should commence."),
  })
  .strict();

const cancellationReasonSchema: z.ZodType<CancellationReason> = z
  .object({ reason: z.string().describe("Reason for cancellation.") })
  .strict();

const operationsListSchema = z.object({}).strict();

const jobsListSchema = z.object({ subscriptionId: subscriptionIdSchema, skipToken: skipTokenSchema }).strict();

const locationJobSchema = z.object({ subscriptionId: subscriptionIdSchema, location: locationSchema }).strict();

const listAvailableSkusSchema = locationJobSchema
  .extend({ body: availableSkuRequestSchema.describe("Filters for showing the available skus.") })
  .strict();

const validateAddressInputSchema = locationJobSchema
  .extend({ body: validateAddressSchema.describe("Shipping address of the customer.") })
  .strict();

const jobsByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    skipToken: skipTokenSchema,
  })
  .strict();

const jobKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
  })
  .strict();

const getJobSchema = jobKeySchema.extend({ expand: expandSchema }).strict();

const updateJobSchema = jobKeySchema
  .extend({
    body: updateJobParameterSchema.describe("Job update parameters from request body."),
    ifMatch: ifMatchSchema,
  })
  .strict();

const createJobSchema = jobKeySchema
  .extend({ body: jobResourceSchema.describe("Job details from request body.") })
  .strict();

const bookShipmentPickUpSchema = jobKeySchema
  .extend({ body: shipmentPickUpRequestSchema.describe("Details of shipment pick up request.") })
  .strict();

const cancelJobSchema = jobKeySchema
  .extend({ body: cancellationReasonSchema.describe("Reason for cancellation.") })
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
export function createMcpTools(client: DataBoxClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Gets all the operations available in the Microsoft.DataBox provider.",
      method: "GET",
      path: "/providers/Microsoft.DataBox/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationList> => client.listOperations()),
    },
    {
      name: "jobs_list",
      description: "Lists all the jobs available under the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/jobs",
      operationId: "Jobs_List",
      inputSchema: jobsListSchema,
      handler: (input) =>
        run(
          jobsListSchema,
          input,
          async (parsed): Promise<JobResourceList> =>
            client.listJobs(parsed.subscriptionId, { skipToken: parsed.skipToken })
        ),
    },
    {
      name: "service_list_available_skus",
      description: "Provides the list of available skus for the given subscription and location.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/availableSkus",
      operationId: "Service_ListAvailableSkus",
      inputSchema: listAvailableSkusSchema,
      handler: (input) =>
        run(
          listAvailableSkusSchema,
          input,
          async (parsed): Promise<AvailableSkusResult> =>
            client.listAvailableSkus(parsed.subscriptionId, parsed.location, parsed.body)
        ),
    },
    {
      name: "service_validate_address",
      description: "Validates the customer shipping address and provides alternate addresses if any.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/validateAddress",
      operationId: "Service_ValidateAddress",
      inputSchema: validateAddressInputSchema,
      handler: (input) =>
        run(
          validateAddressInputSchema,
          input,
          async (parsed): Promise<AddressValidationOutput> =>
            client.validateAddress(parsed.subscriptionId, parsed.location, parsed.body)
        ),
    },
    {
      name: "jobs_list_by_resource_group",
      description: "Lists all the jobs available under the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs",
      operationId: "Jobs_ListByResourceGroup",
      inputSchema: jobsByResourceGroupSchema,
      handler: (input) =>
        run(
          jobsByResourceGroupSchema,
          input,
          async (parsed): Promise<JobResourceList> =>
            client.listJobsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
              skipToken: parsed.skipToken,
            })
        ),
    },
    {
      name: "jobs_delete",
      description: "Deletes a job.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      operationId: "Jobs_Delete",
      inputSchema: jobKeySchema,
      handler: (input) =>
        run(jobKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteJob(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobName);
          return null;
        }),
    },
    {
      name: "jobs_get",
      description: "Gets information about the specified job.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      operationId: "Jobs_Get",
      inputSchema: getJobSchema,
      handler: (input) =>
        run(
          getJobSchema,
          input,
          async (parsed): Promise<JobResource> =>
            client.getJob(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobName, {
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "jobs_update",
      description: "Updates the properties of an existing job.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      operationId: "Jobs_Update",
      inputSchema: updateJobSchema,
      handler: (input) =>
        run(
          updateJobSchema,
          input,
          async (parsed): Promise<JobResource> =>
            client.updateJob(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.jobName,
              parsed.body,
              { ifMatch: parsed.ifMatch }
            )
        ),
    },
    {
      name: "jobs_create",
      description: "Creates a new job with the specified parameters.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      operationId: "Jobs_Create",
      inputSchema: createJobSchema,
      handler: (input) =>
        run(
          createJobSchema,
          input,
          async (parsed): Promise<JobResource> =>
            client.createJob(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobName, parsed.body)
        ),
    },
    {
      name: "jobs_book_shipment_pick_up",
      description: "Book shipment pick up.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/bookShipmentPickUp",
      operationId: "Jobs_BookShipmentPickUp",
      inputSchema: bookShipmentPickUpSchema,
      handler: (input) =>
        run(
          bookShipmentPickUpSchema,
          input,
          async (parsed): Promise<ShipmentPickUpResponse> =>
            client.bookShipmentPickUp(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.jobName,
              parsed.body
            )
        ),
    },
    {
      name: "jobs_cancel",
      description: "Cancel a job.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/cancel",
      operationId: "Jobs_Cancel",
      inputSchema: cancelJobSchema,
      handler: (input) =>
        run(cancelJobSchema, input, async (parsed): Promise<null> => {
          await client.cancelJob(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobName, parsed.body);
          return null;
        }),
    },
    {
      name: "jobs_list_credentials",
      description: "Gets the unencrypted secrets related to the job.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/listCredentials",
      operationId: "Jobs_ListCredentials",
      inputSchema: jobKeySchema,
      handler: (input) =>
        run(
          jobKeySchema,
          input,
          async (parsed): Promise<UnencryptedCredentialsList> =>
            client.listCredentials(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobName)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DataBoxClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DataBoxClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DataBoxClient());
