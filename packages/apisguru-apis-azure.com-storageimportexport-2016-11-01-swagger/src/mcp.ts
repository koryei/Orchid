import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GetBitLockerKeysResponse,
  type JobResponse,
  type ListJobsResponse,
  type ListOperationsResponse,
  type Location,
  type LocationsResponse,
  type PutJobParameters,
  type UpdateJobParameters,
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

/** Semantic MCP server exposing every operation of the Import/Export RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storageimportexport-2016-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const LOCATIONS_PATH = "/providers/Microsoft.ImportExport/locations";
const LOCATION_PATH = "/providers/Microsoft.ImportExport/locations/{locationName}";
const OPERATIONS_PATH = "/providers/Microsoft.ImportExport/operations";
const SUBSCRIPTION_JOBS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ImportExport/jobs";
const GROUP_JOBS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs";
const JOB_PATH = `${GROUP_JOBS_PATH}/{jobName}`;
const BITLOCKER_PATH = `${JOB_PATH}/listBitLockerKeys`;

const jsonValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const jsonObjectSchema = z.record(jsonValueSchema).describe("Arbitrary JSON object");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version query parameter, e.g. 2016-11-01");

const acceptLanguageSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Preferred language for the response");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID for the Azure user");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The resource group name uniquely identifies the resource group within the subscription");

const jobNameSchema = z.string().min(1).describe("The name of the import/export job");

const packageInformationSchema = z
  .object({
    carrierName: z.string().min(1).describe("The carrier used to ship the drives"),
    trackingNumber: z.string().min(1).describe("The tracking number of the package"),
    driveCount: z.number().int().min(0).describe("The number of drives included in the package"),
    shipDate: z.string().min(1).describe("The date when the package is shipped"),
  })
  .strict();

const returnAddressSchema = z
  .object({
    recipientName: z.string().min(1).describe("Recipient of the returned drives"),
    streetAddress1: z.string().min(1).describe("First line of the street address"),
    streetAddress2: z.string().describe("Second line of the street address").optional(),
    city: z.string().min(1).describe("City name"),
    stateOrProvince: z.string().describe("State or province").optional(),
    postalCode: z.string().min(1).describe("Postal code"),
    countryOrRegion: z.string().min(1).describe("Country or region"),
    phone: z.string().min(1).describe("Phone number"),
    email: z.string().min(1).describe("Email address of the recipient"),
  })
  .strict();

const returnShippingSchema = z
  .object({
    carrierName: z.string().min(1).describe("The carrier's name"),
    carrierAccountNumber: z.string().min(1).describe("The customer's account number with the carrier"),
  })
  .strict();

const driveStatusSchema = z
  .object({
    bitLockerKey: z.string().describe("The BitLocker key used to encrypt the drive").optional(),
    bytesSucceeded: z.number().describe("Bytes successfully transferred for the drive").optional(),
    copyStatus: z.string().describe("Detailed status about the data transfer process").optional(),
    driveHeaderHash: z.string().describe("The drive header hash value").optional(),
    driveId: z.string().describe("The drive's hardware serial number, without spaces").optional(),
    errorLogUri: z.string().describe("URI of the error log blob").optional(),
    manifestFile: z.string().describe("Relative path of the manifest file on the drive").optional(),
    manifestHash: z.string().describe("Base16-encoded MD5 hash of the manifest file").optional(),
    manifestUri: z.string().describe("URI of the manifest blob").optional(),
    percentComplete: z.number().describe("Percentage completed for the drive").optional(),
    state: z
      .enum([
        "Specified",
        "Received",
        "NeverReceived",
        "Transferring",
        "Completed",
        "CompletedMoreInfo",
        "ShippedBack",
      ])
      .describe("The drive's current state")
      .optional(),
    verboseLogUri: z.string().describe("URI of the verbose log blob").optional(),
  })
  .strict();

const shippingInformationSchema = z
  .object({
    recipientName: z.string().min(1).describe("Recipient of the drives"),
    streetAddress1: z.string().min(1).describe("First line of the street address"),
    streetAddress2: z.string().describe("Second line of the street address").optional(),
    city: z.string().min(1).describe("City name"),
    stateOrProvince: z.string().min(1).describe("State or province"),
    postalCode: z.string().min(1).describe("Postal code"),
    countryOrRegion: z.string().min(1).describe("Country or region"),
    phone: z.string().describe("Phone number").optional(),
  })
  .strict();

const exportOptionsSchema = z
  .object({
    blobList: z
      .object({
        blobPath: z.array(z.string()).describe("A collection of blob-path strings").optional(),
        blobPathPrefix: z.array(z.string()).describe("A collection of blob-prefix strings").optional(),
      })
      .strict()
      .describe("A list of the blobs to be exported")
      .optional(),
    blobListblobPath: z
      .string()
      .describe("Relative URI of the block blob containing the blob list")
      .optional(),
  })
  .strict();

const putJobDetailsSchema = z
  .object({
    backupDriveManifest: z.boolean().describe("Copy drive manifests to block blobs").optional(),
    cancelRequested: z.boolean().describe("Request cancellation of the job").optional(),
    deliveryPackage: packageInformationSchema.optional(),
    diagnosticsPath: z.string().describe("Virtual blob directory for copy logs").optional(),
    driveList: z.array(driveStatusSchema).describe("Up to ten drives comprising the job").optional(),
    export: exportOptionsSchema.optional(),
    jobType: z.string().describe("The type of job").optional(),
    logLevel: z.string().describe("Error or verbose logging").optional(),
    returnAddress: returnAddressSchema.optional(),
    returnPackage: packageInformationSchema.optional(),
    returnShipping: returnShippingSchema.optional(),
    shippingInformation: shippingInformationSchema.optional(),
    storageAccountId: z.string().describe("Resource identifier of the storage account").optional(),
  })
  .strict();

const updateJobDetailsSchema = z
  .object({
    backupDriveManifest: z.boolean().describe("Copy drive manifests to block blobs").optional(),
    cancelRequested: z.boolean().describe("If specified, the value must be true").optional(),
    deliveryPackage: packageInformationSchema.optional(),
    driveList: z.array(driveStatusSchema).describe("Drives that comprise the job").optional(),
    logLevel: z.string().describe("Error or verbose logging").optional(),
    returnAddress: returnAddressSchema.optional(),
    returnShipping: returnShippingSchema.optional(),
    state: z.string().describe("If specified, the value must be Shipping").optional(),
  })
  .strict();

const listSchema = z
  .object({
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const locationsGetSchema = z
  .object({
    locationName: z.string().min(1).describe("The name of the location, for example West US or westus"),
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const jobsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    top: z.number().int().min(0).describe("Maximum number of jobs to return").optional(),
    filter: z.string().describe("Restrict results to certain conditions").optional(),
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const groupJobsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    top: z.number().int().min(0).describe("Maximum number of jobs to return").optional(),
    filter: z.string().describe("Restrict results to certain conditions").optional(),
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const jobSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const jobsCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    body: z
      .object({
        location: z.string().describe("Supported Azure location for the job").optional(),
        properties: putJobDetailsSchema.optional(),
        tags: jsonObjectSchema.optional(),
      })
      .strict()
      .describe("The parameters used for creating the job"),
    clientTenantId: z.string().describe("Tenant ID of the client making the request").optional(),
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const jobsUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    body: z
      .object({
        properties: updateJobDetailsSchema.optional(),
        tags: jsonObjectSchema.optional(),
      })
      .strict()
      .describe("The parameters to update in the job"),
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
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
      name: "locations_list",
      description: `Returns the list of locations you can ship disks to from GET ${LOCATIONS_PATH}.`,
      method: "GET",
      path: LOCATIONS_PATH,
      operationId: "Locations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<LocationsResponse> =>
          client.locationsList({ apiVersion: parsed.apiVersion, acceptLanguage: parsed.acceptLanguage })
        ),
    },
    {
      name: "locations_get",
      description: `Returns the details of one shipping location from GET ${LOCATION_PATH}.`,
      method: "GET",
      path: LOCATION_PATH,
      operationId: "Locations_Get",
      inputSchema: locationsGetSchema,
      handler: (input) =>
        run(locationsGetSchema, input, async (parsed): Promise<Location> =>
          client.locationsGet({
            locationName: parsed.locationName,
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "operations_list",
      description: `Returns the operations supported by the import/export RP from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListOperationsResponse> =>
          client.operationsList({ apiVersion: parsed.apiVersion, acceptLanguage: parsed.acceptLanguage })
        ),
    },
    {
      name: "jobs_list_by_subscription",
      description: `Returns all active and completed jobs in a subscription from GET ${SUBSCRIPTION_JOBS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_JOBS_PATH,
      operationId: "Jobs_ListBySubscription",
      inputSchema: jobsListSchema,
      handler: (input) =>
        run(jobsListSchema, input, async (parsed): Promise<ListJobsResponse> =>
          client.jobsListBySubscription({
            subscriptionId: parsed.subscriptionId,
            top: parsed.top,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "jobs_list_by_resource_group",
      description: `Returns all active and completed jobs in a resource group from GET ${GROUP_JOBS_PATH}.`,
      method: "GET",
      path: GROUP_JOBS_PATH,
      operationId: "Jobs_ListByResourceGroup",
      inputSchema: groupJobsListSchema,
      handler: (input) =>
        run(groupJobsListSchema, input, async (parsed): Promise<ListJobsResponse> =>
          client.jobsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            top: parsed.top,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "jobs_get",
      description: `Gets information about an existing job from GET ${JOB_PATH}.`,
      method: "GET",
      path: JOB_PATH,
      operationId: "Jobs_Get",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<JobResponse> =>
          client.jobsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "jobs_create",
      description: `Creates a new job or updates an existing job from PUT ${JOB_PATH}.`,
      method: "PUT",
      path: JOB_PATH,
      operationId: "Jobs_Create",
      inputSchema: jobsCreateSchema,
      handler: (input) =>
        run(jobsCreateSchema, input, async (parsed): Promise<JobResponse> =>
          client.jobsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            body: parsed.body as PutJobParameters,
            clientTenantId: parsed.clientTenantId,
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "jobs_update",
      description: `Updates specific properties of a job or cancels it from PATCH ${JOB_PATH}.`,
      method: "PATCH",
      path: JOB_PATH,
      operationId: "Jobs_Update",
      inputSchema: jobsUpdateSchema,
      handler: (input) =>
        run(jobsUpdateSchema, input, async (parsed): Promise<JobResponse> =>
          client.jobsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            body: parsed.body as UpdateJobParameters,
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "jobs_delete",
      description: `Deletes an existing job from DELETE ${JOB_PATH}.`,
      method: "DELETE",
      path: JOB_PATH,
      operationId: "Jobs_Delete",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<void> =>
          client.jobsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "bit_locker_keys_list",
      description: `Returns the BitLocker keys for all drives in a job from POST ${BITLOCKER_PATH}.`,
      method: "POST",
      path: BITLOCKER_PATH,
      operationId: "BitLockerKeys_List",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<GetBitLockerKeysResponse> =>
          client.bitLockerKeysList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jobName: parsed.jobName,
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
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
