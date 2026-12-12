import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DataManager,
  type DataManagerList,
  type DataManagerUpdateParameter,
  type DataService,
  type DataServiceList,
  type DataStore,
  type DataStoreList,
  type DataStoreType,
  type DataStoreTypeList,
  type Job,
  type JobDefinition,
  type JobDefinitionList,
  type JobList,
  type PublicKey,
  type PublicKeyList,
  type RunParameters,
} from "./client";
import { hasForbiddenKey, redactSecrets, safeErrorText } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Hybrid Data Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hybriddatamanager-hybriddata-2016-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const DM_ROOT = `${RG}/providers/Microsoft.HybridData/dataManagers`;
const DM = `${DM_ROOT}/{dataManagerName}`;
const DS = `${DM}/dataServices/{dataServiceName}`;
const JD = `${DS}/jobDefinitions/{jobDefinitionName}`;
const JOB = `${JD}/jobs/{jobId}`;
const STORE = `${DM}/dataStores/{dataStoreName}`;

/** Bounds that keep every schema linear-time and memory-safe on hostile input. */
const MAX_TEXT = 1024;
const MAX_FILTER = 2048;
const MAX_ARRAY = 32;
const MAX_KEYS = 64;
const MAX_DEPTH = 6;
const MAX_NODES = 500;
const MAX_ERROR_TEXT = 500;

function hasControlCharacters(value: string): boolean {
  return /[\r\n\0]/.test(value);
}

/** True when a value stays inside the node/depth/size budget (defeats deep-nesting DoS). */
function withinLimits(value: unknown): boolean {
  let nodes = 0;
  const stack: { readonly v: unknown; readonly d: number }[] = [{ v: value, d: 0 }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      return false;
    }
    const { v, d } = item;
    if (v !== null && typeof v === "object") {
      if (d >= MAX_DEPTH) {
        return false;
      }
      for (const entry of Object.values(v)) {
        stack.push({ v: entry, d: d + 1 });
      }
    } else if (typeof v === "string" && v.length > MAX_TEXT) {
      return false;
    }
  }
  return true;
}

/** An arbitrary JSON value with a hard size, depth and key budget. */
const boundedUnknown = z
  .unknown()
  .refine(
    (value) => withinLimits(value) && !hasForbiddenKey(value),
    "payload rejected: unsafe keys or oversized nesting"
  );

/** A bounded free-text identifier: no CRLF, no NUL, no unbounded length. */
function identifier(description: string, max = MAX_TEXT): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !hasControlCharacters(value), "control characters are not allowed")
    .describe(description);
}

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Subscription Id");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The Resource Group Name");

const dataManagerNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[-\w.]+$/)
  .describe("The name of the DataManager Resource within the specified resource group");

const dataServiceNameSchema = identifier("The name of the data service");

const jobDefinitionNameSchema = identifier("The name of the job definition");

const jobIdSchema = identifier("The job id of the job");

const dataStoreNameSchema = identifier("The name of the data store/repository");

const dataStoreTypeNameSchema = identifier("The data store/repository type name");

const publicKeyNameSchema = identifier("Name of the public key");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2016-06-01)");

const filterSchema = z
  .string()
  .min(1)
  .max(MAX_FILTER)
  .refine((value) => !hasControlCharacters(value), "control characters are not allowed")
  .optional()
  .describe("OData Filter options");

const expandSchema = z
  .string()
  .min(1)
  .max(256)
  .refine((value) => !hasControlCharacters(value), "control characters are not allowed")
  .optional()
  .describe("$expand is supported on the details parameter for job");

const skuSchema = z
  .object({
    name: z.string().min(1).max(256).optional().describe("The sku name"),
    tier: z.string().min(1).max(256).optional().describe("The sku tier"),
  })
  .strict();

const tagsSchema = z
  .record(z.string().max(MAX_TEXT))
  .refine((value) => Object.keys(value).length <= MAX_KEYS && !hasForbiddenKey(value), "tags rejected")
  .optional()
  .describe("The list of key value pairs that describe the resource");

const dataManagerSchema = z
  .object({
    location: z.string().min(1).max(256).describe("The location of the resource"),
    sku: skuSchema.optional(),
    tags: tagsSchema,
    etag: z.string().max(MAX_TEXT).optional().describe("Etag of the resource"),
  })
  .strict();

const dataManagerUpdateSchema = z
  .object({
    sku: skuSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const customerSecretSchema = z
  .object({
    algorithm: z.enum(["None", "RSA1_5", "RSA_OAEP", "PlainText"]).describe("The encryption algorithm used"),
    keyIdentifier: z.string().min(1).max(MAX_TEXT).describe("The identifier to the data service input object"),
    keyValue: z.string().min(1).max(MAX_TEXT).describe("The encrypted customer secret"),
  })
  .strict();

const scheduleSchema = z
  .object({
    name: z.string().max(256).optional().describe("Name of the schedule"),
    policyList: z
      .array(z.string().max(256))
      .max(MAX_ARRAY)
      .optional()
      .describe("Repetition intervals in ISO 8601 format"),
  })
  .strict();

const jobDefinitionSchema = z
  .object({
    properties: z
      .object({
        customerSecrets: z.array(customerSecretSchema).max(MAX_ARRAY).optional(),
        dataServiceInput: z.record(boundedUnknown).optional(),
        dataSinkId: z.string().min(1).max(MAX_TEXT).describe("Data Sink Id associated to the job definition"),
        dataSourceId: z.string().min(1).max(MAX_TEXT).describe("Data Source Id associated to the job definition"),
        runLocation: z.string().min(1).max(256).optional(),
        schedules: z.array(scheduleSchema).max(MAX_ARRAY).optional(),
        state: z.enum(["Disabled", "Enabled", "Supported"]).optional(),
        userConfirmation: z.enum(["NotRequired", "Required"]).optional(),
      })
      .strict()
      .describe("Job definition properties"),
  })
  .strict();

const dataStoreSchema = z
  .object({
    properties: z
      .object({
        customerSecrets: z.array(customerSecretSchema).max(MAX_ARRAY).optional(),
        dataStoreTypeId: z.string().min(1).max(MAX_TEXT).describe("The arm id of the data store type"),
        extendedProperties: z.record(boundedUnknown).optional(),
        repositoryId: z.string().min(1).max(MAX_TEXT).optional(),
        state: z.enum(["Disabled", "Enabled", "Supported"]).describe("State of the data source"),
      })
      .strict()
      .describe("Data store properties"),
  })
  .strict();

const runParametersSchema = z
  .object({
    customerSecrets: z.array(customerSecretSchema).max(MAX_ARRAY).optional(),
    dataServiceInput: z.record(boundedUnknown).optional(),
    userConfirmation: z.enum(["NotRequired", "Required"]).optional(),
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

const managerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managerListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managerCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataManager: dataManagerSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managerUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    parameters: dataManagerUpdateSchema,
    ifMatch: z.string().min(1).max(MAX_TEXT).optional().describe("Defines the If-Match condition for the patch"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataServiceName: dataServiceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const serviceListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataServiceName: dataServiceNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobDefinitionSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataServiceName: dataServiceNameSchema,
    jobDefinitionName: jobDefinitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobDefinitionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataServiceName: dataServiceNameSchema,
    jobDefinitionName: jobDefinitionNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobDefinitionCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataServiceName: dataServiceNameSchema,
    jobDefinitionName: jobDefinitionNameSchema,
    jobDefinition: jobDefinitionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobDefinitionRunSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataServiceName: dataServiceNameSchema,
    jobDefinitionName: jobDefinitionNameSchema,
    runParameters: runParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataServiceName: dataServiceNameSchema,
    jobDefinitionName: jobDefinitionNameSchema,
    jobId: jobIdSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobActionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataServiceName: dataServiceNameSchema,
    jobDefinitionName: jobDefinitionNameSchema,
    jobId: jobIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const storeTypeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataStoreTypeName: dataStoreTypeNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const storeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataStoreName: dataStoreNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const storeListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataStoreName: dataStoreNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const storeCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    dataStoreName: dataStoreNameSchema,
    dataStore: dataStoreSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const publicKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dataManagerName: dataManagerNameSchema,
    publicKeyName: publicKeyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Build an error result that never echoes a credential and is bounded in size. */
function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(safeErrorText(error)).slice(0, MAX_ERROR_TEXT);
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
  if (hasForbiddenKey(input) || !withinLimits(input)) {
    return errorResult(new Error("Invalid input: unsafe keys or oversized payload"));
  }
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

function managerOf(parsed: z.infer<typeof managerSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  dataManagerName: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    dataManagerName: parsed.dataManagerName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "This method gets all the operations.",
      method: "GET",
      path: "/providers/Microsoft.HybridData/operations",
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(z.object({ apiVersion: apiVersionSchema }).strict(), input, async (parsed) =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "data_managers_list",
      description: "Lists all the data manager resources available under the subscription.",
      method: "GET",
      path: `${SUB}/providers/Microsoft.HybridData/dataManagers`,
      operationId: "DataManagers_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<DataManagerList> =>
          client.listDataManagers({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "data_managers_list_by_resource_group",
      description: "Lists all the data manager resources available under the given resource group.",
      method: "GET",
      path: DM_ROOT,
      operationId: "DataManagers_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<DataManagerList> =>
          client.listDataManagersByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "data_managers_delete",
      description: "Deletes a data manager resource in Microsoft Azure.",
      method: "DELETE",
      path: DM,
      operationId: "DataManagers_Delete",
      inputSchema: managerSchema,
      handler: (input) =>
        run(managerSchema, input, async (parsed): Promise<null> => {
          await client.deleteDataManager(managerOf(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "data_managers_get",
      description: "Gets information about the specified data manager resource.",
      method: "GET",
      path: DM,
      operationId: "DataManagers_Get",
      inputSchema: managerSchema,
      handler: (input) =>
        run(managerSchema, input, async (parsed): Promise<DataManager> =>
          client.getDataManager(managerOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "data_managers_update",
      description: "Updates the properties of an existing data manager resource.",
      method: "PATCH",
      path: DM,
      operationId: "DataManagers_Update",
      inputSchema: managerUpdateSchema,
      handler: (input) =>
        run(managerUpdateSchema, input, async (parsed): Promise<DataManager> => {
          const parameters: DataManagerUpdateParameter = parsed.parameters;
          return client.updateDataManager(managerOf(parsed), parameters, parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "data_managers_create",
      description: "Creates a new data manager resource with the specified parameters.",
      method: "PUT",
      path: DM,
      operationId: "DataManagers_Create",
      inputSchema: managerCreateSchema,
      handler: (input) =>
        run(managerCreateSchema, input, async (parsed): Promise<DataManager> => {
          const body = { ...parsed.dataManager } as DataManager;
          return client.createDataManager(managerOf(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "data_services_list_by_data_manager",
      description: "This method gets all the data services.",
      method: "GET",
      path: `${DM}/dataServices`,
      operationId: "DataServices_ListByDataManager",
      inputSchema: managerSchema,
      handler: (input) =>
        run(managerSchema, input, async (parsed): Promise<DataServiceList> =>
          client.listDataServices(managerOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "data_services_get",
      description: "Gets the data service that match the data service name given.",
      method: "GET",
      path: DS,
      operationId: "DataServices_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<DataService> =>
          client.getDataService(
            { ...managerOf(parsed), dataServiceName: parsed.dataServiceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "job_definitions_list_by_data_service",
      description: "This method gets all the job definitions of the given data service name.",
      method: "GET",
      path: `${DS}/jobDefinitions`,
      operationId: "JobDefinitions_ListByDataService",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (parsed): Promise<JobDefinitionList> =>
          client.listJobDefinitionsByDataService(
            { ...managerOf(parsed), dataServiceName: parsed.dataServiceName },
            parsed.filter,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "job_definitions_delete",
      description: "This method deletes the given job definition.",
      method: "DELETE",
      path: JD,
      operationId: "JobDefinitions_Delete",
      inputSchema: jobDefinitionSchemaInput,
      handler: (input) =>
        run(jobDefinitionSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteJobDefinition(
            {
              ...managerOf(parsed),
              dataServiceName: parsed.dataServiceName,
              jobDefinitionName: parsed.jobDefinitionName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "job_definitions_get",
      description: "This method gets job definition object by name.",
      method: "GET",
      path: JD,
      operationId: "JobDefinitions_Get",
      inputSchema: jobDefinitionSchemaInput,
      handler: (input) =>
        run(jobDefinitionSchemaInput, input, async (parsed): Promise<JobDefinition> =>
          client.getJobDefinition(
            {
              ...managerOf(parsed),
              dataServiceName: parsed.dataServiceName,
              jobDefinitionName: parsed.jobDefinitionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "job_definitions_create_or_update",
      description: "Creates or updates a job definition.",
      method: "PUT",
      path: JD,
      operationId: "JobDefinitions_CreateOrUpdate",
      inputSchema: jobDefinitionCreateSchema,
      handler: (input) =>
        run(jobDefinitionCreateSchema, input, async (parsed): Promise<JobDefinition> => {
          const body = { ...parsed.jobDefinition } as JobDefinition;
          return client.createOrUpdateJobDefinition(
            {
              ...managerOf(parsed),
              dataServiceName: parsed.dataServiceName,
              jobDefinitionName: parsed.jobDefinitionName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "jobs_list_by_job_definition",
      description: "This method gets all the jobs of a given job definition.",
      method: "GET",
      path: `${JD}/jobs`,
      operationId: "Jobs_ListByJobDefinition",
      inputSchema: jobDefinitionListSchema,
      handler: (input) =>
        run(jobDefinitionListSchema, input, async (parsed): Promise<JobList> =>
          client.listJobsByJobDefinition(
            {
              ...managerOf(parsed),
              dataServiceName: parsed.dataServiceName,
              jobDefinitionName: parsed.jobDefinitionName,
            },
            parsed.filter,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "jobs_get",
      description: "This method gets a data manager job given the jobId.",
      method: "GET",
      path: JOB,
      operationId: "Jobs_Get",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<Job> =>
          client.getJob(
            {
              ...managerOf(parsed),
              dataServiceName: parsed.dataServiceName,
              jobDefinitionName: parsed.jobDefinitionName,
              jobId: parsed.jobId,
            },
            parsed.expand,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "jobs_cancel",
      description: "Cancels the given job.",
      method: "POST",
      path: `${JOB}/cancel`,
      operationId: "Jobs_Cancel",
      inputSchema: jobActionSchema,
      handler: (input) =>
        run(jobActionSchema, input, async (parsed): Promise<null> => {
          await client.cancelJob(
            {
              ...managerOf(parsed),
              dataServiceName: parsed.dataServiceName,
              jobDefinitionName: parsed.jobDefinitionName,
              jobId: parsed.jobId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "jobs_resume",
      description: "Resumes the given job.",
      method: "POST",
      path: `${JOB}/resume`,
      operationId: "Jobs_Resume",
      inputSchema: jobActionSchema,
      handler: (input) =>
        run(jobActionSchema, input, async (parsed): Promise<null> => {
          await client.resumeJob(
            {
              ...managerOf(parsed),
              dataServiceName: parsed.dataServiceName,
              jobDefinitionName: parsed.jobDefinitionName,
              jobId: parsed.jobId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "job_definitions_run",
      description: "This method runs a job instance of the given job definition.",
      method: "POST",
      path: `${JD}/run`,
      operationId: "JobDefinitions_Run",
      inputSchema: jobDefinitionRunSchema,
      handler: (input) =>
        run(jobDefinitionRunSchema, input, async (parsed): Promise<null> => {
          const parameters: RunParameters = parsed.runParameters;
          await client.runJobDefinition(
            {
              ...managerOf(parsed),
              dataServiceName: parsed.dataServiceName,
              jobDefinitionName: parsed.jobDefinitionName,
            },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "jobs_list_by_data_service",
      description: "This method gets all the jobs of a data service type in a given resource.",
      method: "GET",
      path: `${DS}/jobs`,
      operationId: "Jobs_ListByDataService",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (parsed): Promise<JobList> =>
          client.listJobsByDataService(
            { ...managerOf(parsed), dataServiceName: parsed.dataServiceName },
            parsed.filter,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_store_types_list_by_data_manager",
      description: "Gets all the data store/repository types that the resource supports.",
      method: "GET",
      path: `${DM}/dataStoreTypes`,
      operationId: "DataStoreTypes_ListByDataManager",
      inputSchema: managerSchema,
      handler: (input) =>
        run(managerSchema, input, async (parsed): Promise<DataStoreTypeList> =>
          client.listDataStoreTypes(managerOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "data_store_types_get",
      description: "Gets the data store/repository type given its name.",
      method: "GET",
      path: `${DM}/dataStoreTypes/{dataStoreTypeName}`,
      operationId: "DataStoreTypes_Get",
      inputSchema: storeTypeSchema,
      handler: (input) =>
        run(storeTypeSchema, input, async (parsed): Promise<DataStoreType> =>
          client.getDataStoreType(
            { ...managerOf(parsed), dataStoreTypeName: parsed.dataStoreTypeName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_stores_list_by_data_manager",
      description: "Gets all the data stores/repositories in the given resource.",
      method: "GET",
      path: `${DM}/dataStores`,
      operationId: "DataStores_ListByDataManager",
      inputSchema: storeListSchema,
      handler: (input) =>
        run(storeListSchema, input, async (parsed): Promise<DataStoreList> =>
          client.listDataStores(managerOf(parsed), parsed.filter, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "data_stores_delete",
      description: "This method deletes the given data store/repository.",
      method: "DELETE",
      path: STORE,
      operationId: "DataStores_Delete",
      inputSchema: storeSchema,
      handler: (input) =>
        run(storeSchema, input, async (parsed): Promise<null> => {
          await client.deleteDataStore(
            { ...managerOf(parsed), dataStoreName: parsed.dataStoreName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "data_stores_get",
      description: "This method gets the data store/repository by name.",
      method: "GET",
      path: STORE,
      operationId: "DataStores_Get",
      inputSchema: storeSchema,
      handler: (input) =>
        run(storeSchema, input, async (parsed): Promise<DataStore> =>
          client.getDataStore(
            { ...managerOf(parsed), dataStoreName: parsed.dataStoreName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_stores_create_or_update",
      description: "Creates or updates the data store/repository in the data manager.",
      method: "PUT",
      path: STORE,
      operationId: "DataStores_CreateOrUpdate",
      inputSchema: storeCreateSchema,
      handler: (input) =>
        run(storeCreateSchema, input, async (parsed): Promise<DataStore> => {
          const body = { ...parsed.dataStore } as DataStore;
          return client.createOrUpdateDataStore(
            { ...managerOf(parsed), dataStoreName: parsed.dataStoreName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "job_definitions_list_by_data_manager",
      description: "This method gets all the job definitions of the given data manager resource.",
      method: "GET",
      path: `${DM}/jobDefinitions`,
      operationId: "JobDefinitions_ListByDataManager",
      inputSchema: managerListSchema,
      handler: (input) =>
        run(managerListSchema, input, async (parsed): Promise<JobDefinitionList> =>
          client.listJobDefinitionsByDataManager(managerOf(parsed), parsed.filter, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "jobs_list_by_data_manager",
      description: "This method gets all the jobs at the data manager resource level.",
      method: "GET",
      path: `${DM}/jobs`,
      operationId: "Jobs_ListByDataManager",
      inputSchema: managerListSchema,
      handler: (input) =>
        run(managerListSchema, input, async (parsed): Promise<JobList> =>
          client.listJobsByDataManager(managerOf(parsed), parsed.filter, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "public_keys_list_by_data_manager",
      description: "This method gets the list view of public keys.",
      method: "GET",
      path: `${DM}/publicKeys`,
      operationId: "PublicKeys_ListByDataManager",
      inputSchema: managerSchema,
      handler: (input) =>
        run(managerSchema, input, async (parsed): Promise<PublicKeyList> =>
          client.listPublicKeys(managerOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "public_keys_get",
      description: "This method gets the public keys.",
      method: "GET",
      path: `${DM}/publicKeys/{publicKeyName}`,
      operationId: "PublicKeys_Get",
      inputSchema: publicKeySchema,
      handler: (input) =>
        run(publicKeySchema, input, async (parsed): Promise<PublicKey> =>
          client.getPublicKey(
            { ...managerOf(parsed), publicKeyName: parsed.publicKeyName },
            { apiVersion: parsed.apiVersion }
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
