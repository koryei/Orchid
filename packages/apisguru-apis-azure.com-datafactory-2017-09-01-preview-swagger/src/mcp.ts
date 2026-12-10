import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DatasetResource,
  type Factory,
  type FactoryRepoUpdate,
  type FactoryUpdateParameters,
  type IntegrationRuntimeRegenerateKeyParameters,
  type IntegrationRuntimeRemoveNodeRequest,
  type IntegrationRuntimeResource,
  type LinkedServiceResource,
  type ParameterValueSpecification,
  type PipelineResource,
  type PipelineRunFilterParameters,
  type TriggerResource,
  type UpdateIntegrationRuntimeNodeRequest,
  type UpdateIntegrationRuntimeRequest,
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

/** Semantic MCP server exposing every operation of the Azure Data Factory API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/* Resource paths (identical to the OpenAPI document). */
const P_OPERATIONS = "/providers/Microsoft.DataFactory/operations";
const P_FACTORIES_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.DataFactory/factories";
const P_CONFIGURE_REPO =
  "/subscriptions/{subscriptionId}/providers/Microsoft.DataFactory/locations/{locationId}/configureFactoryRepo";
const P_FACTORIES_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories";
const P_FACTORY = `${P_FACTORIES_RG}/{factoryName}`;
const P_CANCEL_RUN = `${P_FACTORY}/cancelpipelinerun/{runId}`;
const P_DATASETS = `${P_FACTORY}/datasets`;
const P_DATASET = `${P_DATASETS}/{datasetName}`;
const P_IRS = `${P_FACTORY}/integrationRuntimes`;
const P_IR = `${P_IRS}/{integrationRuntimeName}`;
const P_IR_NODE = `${P_IR}/nodes/{nodeName}`;
const P_LINKED_SERVICES = `${P_FACTORY}/linkedservices`;
const P_LINKED_SERVICE = `${P_LINKED_SERVICES}/{linkedServiceName}`;
const P_PIPELINE_RUNS = `${P_FACTORY}/pipelineruns`;
const P_PIPELINE_RUN = `${P_PIPELINE_RUNS}/{runId}`;
const P_PIPELINES = `${P_FACTORY}/pipelines`;
const P_PIPELINE = `${P_PIPELINES}/{pipelineName}`;
const P_TRIGGERS = `${P_FACTORY}/triggers`;
const P_TRIGGER = `${P_TRIGGERS}/{triggerName}`;

/* ------------------------------------------------------------------ */
/* Schema building blocks                                              */
/* ------------------------------------------------------------------ */

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-09-01-preview");

const subscriptionId = z.string().min(1).describe("The subscription identifier.");
const resourceGroupName = z.string().min(1).describe("The resource group name.");
const factoryName = z.string().min(1).describe("The factory name.");
const datasetName = z.string().min(1).describe("The dataset name.");
const integrationRuntimeName = z.string().min(1).describe("The integration runtime name.");
const nodeName = z.string().min(1).describe("The integration runtime node name.");
const linkedServiceName = z.string().min(1).describe("The linked service name.");
const pipelineName = z.string().min(1).describe("The pipeline name.");
const triggerName = z.string().min(1).describe("The trigger name.");
const runId = z.string().min(1).describe("The pipeline run identifier.");

const scopeShape = { subscriptionId, resourceGroupName, factoryName, apiVersion };

const operationsSchema = z.object({ apiVersion }).strict();
const subscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();
const factoryScopeSchema = z.object(scopeShape).strict();
const datasetSchema = z.object({ ...scopeShape, datasetName }).strict();
const irSchema = z.object({ ...scopeShape, integrationRuntimeName }).strict();
const nodeSchema = z.object({ ...scopeShape, integrationRuntimeName, nodeName }).strict();
const linkedServiceSchema = z.object({ ...scopeShape, linkedServiceName }).strict();
const pipelineSchema = z.object({ ...scopeShape, pipelineName }).strict();
const triggerSchema = z.object({ ...scopeShape, triggerName }).strict();
const pipelineRunSchema = z.object({ ...scopeShape, runId }).strict();

function objectBody<T>(label: string): z.ZodType<T> {
  return z.custom<T>(
    (value) => typeof value === "object" && value !== null && !Array.isArray(value),
    { message: `${label} must be a JSON object` }
  );
}

const factoryBody = objectBody<Factory>("body");
const datasetBody = objectBody<DatasetResource>("body");
const irBody = objectBody<IntegrationRuntimeResource>("body");
const linkedServiceBody = objectBody<LinkedServiceResource>("body");
const pipelineBody = objectBody<PipelineResource>("body");
const triggerBody = objectBody<TriggerResource>("body");
const configureRepoBody = objectBody<FactoryRepoUpdate>("body");
const createRunBody = objectBody<ParameterValueSpecification>("body");

const factoryUpdateSchema = z
  .object({
    ...scopeShape,
    body: z
      .object({
        identity: z
          .object({ type: z.literal("SystemAssigned").optional() })
          .strict()
          .optional(),
        tags: z.record(z.string()).optional(),
      })
      .strict()
      .describe("The parameters for updating a factory."),
  })
  .strict();

const irUpdateSchema = z
  .object({
    ...scopeShape,
    integrationRuntimeName,
    body: z
      .object({
        autoUpdate: z.enum(["On", "Off"]).optional(),
        updateDelayOffset: z.string().optional(),
      })
      .strict()
      .describe("The parameters for updating an integration runtime."),
  })
  .strict();

const nodeUpdateSchema = z
  .object({
    ...scopeShape,
    integrationRuntimeName,
    nodeName,
    body: z
      .object({ concurrentJobsLimit: z.number().int().min(1).optional() })
      .strict()
      .describe("The parameters for updating an integration runtime node."),
  })
  .strict();

const regenerateKeySchema = z
  .object({
    ...scopeShape,
    integrationRuntimeName,
    body: z
      .object({ keyName: z.enum(["authKey1", "authKey2"]).optional() })
      .strict()
      .describe("The parameters for regenerating an integration runtime authentication key."),
  })
  .strict();

const removeNodeSchema = z
  .object({
    ...scopeShape,
    integrationRuntimeName,
    body: z
      .object({ nodeName: z.string().optional() })
      .strict()
      .describe("The name of the node to be removed from an integration runtime."),
  })
  .strict();

const pipelineRunQuerySchema = z
  .object({
    ...scopeShape,
    body: z
      .object({
        continuationToken: z.string().optional(),
        filters: z
          .array(
            z
              .object({
                operand: z.enum(["PipelineName", "Status", "RunStart", "RunEnd"]),
                operator: z.enum(["Equals", "NotEquals", "In", "NotIn"]),
                values: z.array(z.string()),
              })
              .strict()
          )
          .optional(),
        lastUpdatedAfter: z.string().describe("ISO 8601 start of the update window."),
        lastUpdatedBefore: z.string().describe("ISO 8601 end of the update window."),
        orderBy: z
          .array(z.object({ order: z.enum(["ASC", "DESC"]), orderBy: z.enum(["RunStart", "RunEnd"]) }).strict())
          .optional(),
      })
      .strict()
      .describe("Parameters to filter the pipeline run."),
  })
  .strict();

const activityRunsSchema = z
  .object({
    ...scopeShape,
    runId,
    startTime: z.string().min(1).describe("The start time of activity runs in ISO8601 format."),
    endTime: z.string().min(1).describe("The end time of activity runs in ISO8601 format."),
    status: z.string().optional().describe("The status of the pipeline run."),
    activityName: z.string().optional().describe("The name of the activity."),
    linkedServiceName: z.string().optional().describe("The linked service name."),
  })
  .strict();

const triggerRunsSchema = z
  .object({
    ...scopeShape,
    triggerName,
    startTime: z.string().min(1).describe("Start time for trigger runs."),
    endTime: z.string().min(1).describe("End time for trigger runs."),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Result helpers                                                      */
/* ------------------------------------------------------------------ */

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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: (input) => run(config.schema, input, config.execute),
  };
}

/* ------------------------------------------------------------------ */
/* Tool catalogue                                                      */
/* ------------------------------------------------------------------ */

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "operations_list",
      description: "Lists the available Azure Data Factory API operations.",
      method: "GET",
      path: P_OPERATIONS,
      operationId: "Operations_List",
      schema: operationsSchema,
      execute: (p) => client.operationsList({ apiVersion: p.apiVersion }),
    }),
    defineTool({
      name: "factories_list",
      description: "Lists factories under the specified subscription.",
      method: "GET",
      path: P_FACTORIES_SUB,
      operationId: "Factories_List",
      schema: subscriptionSchema,
      execute: (p) => client.factoriesList(p),
    }),
    defineTool({
      name: "factories_configure_factory_repo",
      description: "Updates a factory's repo information.",
      method: "POST",
      path: P_CONFIGURE_REPO,
      operationId: "Factories_ConfigureFactoryRepo",
      schema: z
        .object({ subscriptionId, locationId: z.string().min(1).describe("The location identifier."), apiVersion, body: configureRepoBody })
        .strict(),
      execute: (p) =>
        client.factoriesConfigureFactoryRepo(
          { subscriptionId: p.subscriptionId, locationId: p.locationId, apiVersion: p.apiVersion },
          p.body
        ),
    }),
    defineTool({
      name: "factories_list_by_resource_group",
      description: "Lists factories in the given resource group.",
      method: "GET",
      path: P_FACTORIES_RG,
      operationId: "Factories_ListByResourceGroup",
      schema: z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
      execute: (p) => client.factoriesListByResourceGroup(p),
    }),
    defineTool({
      name: "factories_delete",
      description: "Deletes a factory.",
      method: "DELETE",
      path: P_FACTORY,
      operationId: "Factories_Delete",
      schema: factoryScopeSchema,
      execute: (p) => client.factoriesDelete(p),
    }),
    defineTool({
      name: "factories_get",
      description: "Gets a factory.",
      method: "GET",
      path: P_FACTORY,
      operationId: "Factories_Get",
      schema: factoryScopeSchema,
      execute: (p) => client.factoriesGet(p),
    }),
    defineTool({
      name: "factories_update",
      description: "Updates a factory.",
      method: "PATCH",
      path: P_FACTORY,
      operationId: "Factories_Update",
      schema: factoryUpdateSchema,
      execute: (p) => client.factoriesUpdate(p, p.body as FactoryUpdateParameters),
    }),
    defineTool({
      name: "factories_create_or_update",
      description: "Creates or updates a factory.",
      method: "PUT",
      path: P_FACTORY,
      operationId: "Factories_CreateOrUpdate",
      schema: z.object({ ...scopeShape, body: factoryBody }).strict(),
      execute: (p) => client.factoriesCreateOrUpdate(p, p.body),
    }),
    defineTool({
      name: "factories_cancel_pipeline_run",
      description: "Cancels a pipeline run by its run ID.",
      method: "POST",
      path: P_CANCEL_RUN,
      operationId: "Factories_CancelPipelineRun",
      schema: pipelineRunSchema,
      execute: (p) => client.factoriesCancelPipelineRun(p),
    }),
    defineTool({
      name: "datasets_list_by_factory",
      description: "Lists datasets.",
      method: "GET",
      path: P_DATASETS,
      operationId: "Datasets_ListByFactory",
      schema: factoryScopeSchema,
      execute: (p) => client.datasetsListByFactory(p),
    }),
    defineTool({
      name: "datasets_delete",
      description: "Deletes a dataset.",
      method: "DELETE",
      path: P_DATASET,
      operationId: "Datasets_Delete",
      schema: datasetSchema,
      execute: (p) => client.datasetsDelete(p),
    }),
    defineTool({
      name: "datasets_get",
      description: "Gets a dataset.",
      method: "GET",
      path: P_DATASET,
      operationId: "Datasets_Get",
      schema: datasetSchema,
      execute: (p) => client.datasetsGet(p),
    }),
    defineTool({
      name: "datasets_create_or_update",
      description: "Creates or updates a dataset.",
      method: "PUT",
      path: P_DATASET,
      operationId: "Datasets_CreateOrUpdate",
      schema: z.object({ ...scopeShape, datasetName, body: datasetBody }).strict(),
      execute: (p) => client.datasetsCreateOrUpdate(p, p.body),
    }),
    defineTool({
      name: "integration_runtimes_list_by_factory",
      description: "Lists integration runtimes.",
      method: "GET",
      path: P_IRS,
      operationId: "IntegrationRuntimes_ListByFactory",
      schema: factoryScopeSchema,
      execute: (p) => client.integrationRuntimesListByFactory(p),
    }),
    defineTool({
      name: "integration_runtimes_delete",
      description: "Deletes an integration runtime.",
      method: "DELETE",
      path: P_IR,
      operationId: "IntegrationRuntimes_Delete",
      schema: irSchema,
      execute: (p) => client.integrationRuntimesDelete(p),
    }),
    defineTool({
      name: "integration_runtimes_get",
      description: "Gets an integration runtime.",
      method: "GET",
      path: P_IR,
      operationId: "IntegrationRuntimes_Get",
      schema: irSchema,
      execute: (p) => client.integrationRuntimesGet(p),
    }),
    defineTool({
      name: "integration_runtimes_update",
      description: "Updates an integration runtime.",
      method: "PATCH",
      path: P_IR,
      operationId: "IntegrationRuntimes_Update",
      schema: irUpdateSchema,
      execute: (p) => client.integrationRuntimesUpdate(p, p.body as UpdateIntegrationRuntimeRequest),
    }),
    defineTool({
      name: "integration_runtimes_create_or_update",
      description: "Creates or updates an integration runtime.",
      method: "PUT",
      path: P_IR,
      operationId: "IntegrationRuntimes_CreateOrUpdate",
      schema: z.object({ ...scopeShape, integrationRuntimeName, body: irBody }).strict(),
      execute: (p) => client.integrationRuntimesCreateOrUpdate(p, p.body),
    }),
    defineTool({
      name: "integration_runtimes_get_connection_info",
      description:
        "Gets the on-premises integration runtime connection information for encrypting on-premises data source credentials.",
      method: "POST",
      path: `${P_IR}/getConnectionInfo`,
      operationId: "IntegrationRuntimes_GetConnectionInfo",
      schema: irSchema,
      execute: (p) => client.integrationRuntimesGetConnectionInfo(p),
    }),
    defineTool({
      name: "integration_runtimes_get_status",
      description: "Gets detailed status information for an integration runtime.",
      method: "POST",
      path: `${P_IR}/getStatus`,
      operationId: "IntegrationRuntimes_GetStatus",
      schema: irSchema,
      execute: (p) => client.integrationRuntimesGetStatus(p),
    }),
    defineTool({
      name: "integration_runtimes_list_auth_keys",
      description: "Retrieves the authentication keys for an integration runtime.",
      method: "POST",
      path: `${P_IR}/listAuthKeys`,
      operationId: "IntegrationRuntimes_ListAuthKeys",
      schema: irSchema,
      execute: (p) => client.integrationRuntimesListAuthKeys(p),
    }),
    defineTool({
      name: "integration_runtimes_get_monitoring_data",
      description: "Gets monitoring data for all nodes of an integration runtime.",
      method: "POST",
      path: `${P_IR}/monitoringData`,
      operationId: "IntegrationRuntimes_GetMonitoringData",
      schema: irSchema,
      execute: (p) => client.integrationRuntimesGetMonitoringData(p),
    }),
    defineTool({
      name: "integration_runtime_nodes_delete",
      description: "Deletes a self-hosted integration runtime node.",
      method: "DELETE",
      path: P_IR_NODE,
      operationId: "IntegrationRuntimeNodes_Delete",
      schema: nodeSchema,
      execute: (p) => client.integrationRuntimeNodesDelete(p),
    }),
    defineTool({
      name: "integration_runtime_nodes_update",
      description: "Updates a self-hosted integration runtime node.",
      method: "PATCH",
      path: P_IR_NODE,
      operationId: "IntegrationRuntimeNodes_Update",
      schema: nodeUpdateSchema,
      execute: (p) => client.integrationRuntimeNodesUpdate(p, p.body as UpdateIntegrationRuntimeNodeRequest),
    }),
    defineTool({
      name: "integration_runtime_nodes_get_ip_address",
      description: "Gets the IP address of a self-hosted integration runtime node.",
      method: "POST",
      path: `${P_IR_NODE}/ipAddress`,
      operationId: "IntegrationRuntimeNodes_GetIpAddress",
      schema: nodeSchema,
      execute: (p) => client.integrationRuntimeNodesGetIpAddress(p),
    }),
    defineTool({
      name: "integration_runtimes_regenerate_auth_key",
      description: "Regenerates the authentication key for an integration runtime.",
      method: "POST",
      path: `${P_IR}/regenerateAuthKey`,
      operationId: "IntegrationRuntimes_RegenerateAuthKey",
      schema: regenerateKeySchema,
      execute: (p) => client.integrationRuntimesRegenerateAuthKey(p, p.body as IntegrationRuntimeRegenerateKeyParameters),
    }),
    defineTool({
      name: "integration_runtimes_remove_node",
      description: "Removes a node from an integration runtime.",
      method: "POST",
      path: `${P_IR}/removeNode`,
      operationId: "IntegrationRuntimes_RemoveNode",
      schema: removeNodeSchema,
      execute: (p) => client.integrationRuntimesRemoveNode(p, p.body as IntegrationRuntimeRemoveNodeRequest),
    }),
    defineTool({
      name: "integration_runtimes_start",
      description: "Starts a ManagedReserved type integration runtime.",
      method: "POST",
      path: `${P_IR}/start`,
      operationId: "IntegrationRuntimes_Start",
      schema: irSchema,
      execute: (p) => client.integrationRuntimesStart(p),
    }),
    defineTool({
      name: "integration_runtimes_stop",
      description: "Stops a ManagedReserved type integration runtime.",
      method: "POST",
      path: `${P_IR}/stop`,
      operationId: "IntegrationRuntimes_Stop",
      schema: irSchema,
      execute: (p) => client.integrationRuntimesStop(p),
    }),
    defineTool({
      name: "integration_runtimes_sync_credentials",
      description: "Forces credential synchronization across integration runtime nodes from the dispatcher node.",
      method: "POST",
      path: `${P_IR}/syncCredentials`,
      operationId: "IntegrationRuntimes_SyncCredentials",
      schema: irSchema,
      execute: (p) => client.integrationRuntimesSyncCredentials(p),
    }),
    defineTool({
      name: "integration_runtimes_upgrade",
      description: "Upgrades a self-hosted integration runtime to the latest version if available.",
      method: "POST",
      path: `${P_IR}/upgrade`,
      operationId: "IntegrationRuntimes_Upgrade",
      schema: irSchema,
      execute: (p) => client.integrationRuntimesUpgrade(p),
    }),
    defineTool({
      name: "linked_services_list_by_factory",
      description: "Lists linked services.",
      method: "GET",
      path: P_LINKED_SERVICES,
      operationId: "LinkedServices_ListByFactory",
      schema: factoryScopeSchema,
      execute: (p) => client.linkedServicesListByFactory(p),
    }),
    defineTool({
      name: "linked_services_delete",
      description: "Deletes a linked service.",
      method: "DELETE",
      path: P_LINKED_SERVICE,
      operationId: "LinkedServices_Delete",
      schema: linkedServiceSchema,
      execute: (p) => client.linkedServicesDelete(p),
    }),
    defineTool({
      name: "linked_services_get",
      description: "Gets a linked service.",
      method: "GET",
      path: P_LINKED_SERVICE,
      operationId: "LinkedServices_Get",
      schema: linkedServiceSchema,
      execute: (p) => client.linkedServicesGet(p),
    }),
    defineTool({
      name: "linked_services_create_or_update",
      description: "Creates or updates a linked service.",
      method: "PUT",
      path: P_LINKED_SERVICE,
      operationId: "LinkedServices_CreateOrUpdate",
      schema: z.object({ ...scopeShape, linkedServiceName, body: linkedServiceBody }).strict(),
      execute: (p) => client.linkedServicesCreateOrUpdate(p, p.body),
    }),
    defineTool({
      name: "pipeline_runs_query_by_factory",
      description: "Queries pipeline runs in the factory based on input filter conditions.",
      method: "POST",
      path: P_PIPELINE_RUNS,
      operationId: "PipelineRuns_QueryByFactory",
      schema: pipelineRunQuerySchema,
      execute: (p) => client.pipelineRunsQueryByFactory(p, p.body as PipelineRunFilterParameters),
    }),
    defineTool({
      name: "pipeline_runs_get",
      description: "Gets a pipeline run by its run ID.",
      method: "GET",
      path: P_PIPELINE_RUN,
      operationId: "PipelineRuns_Get",
      schema: pipelineRunSchema,
      execute: (p) => client.pipelineRunsGet(p),
    }),
    defineTool({
      name: "activity_runs_list_by_pipeline_run",
      description: "Lists activity runs based on input filter conditions.",
      method: "GET",
      path: `${P_PIPELINE_RUN}/activityruns`,
      operationId: "ActivityRuns_ListByPipelineRun",
      schema: activityRunsSchema,
      execute: (p) => client.activityRunsListByPipelineRun(p),
    }),
    defineTool({
      name: "pipelines_list_by_factory",
      description: "Lists pipelines.",
      method: "GET",
      path: P_PIPELINES,
      operationId: "Pipelines_ListByFactory",
      schema: factoryScopeSchema,
      execute: (p) => client.pipelinesListByFactory(p),
    }),
    defineTool({
      name: "pipelines_delete",
      description: "Deletes a pipeline.",
      method: "DELETE",
      path: P_PIPELINE,
      operationId: "Pipelines_Delete",
      schema: pipelineSchema,
      execute: (p) => client.pipelinesDelete(p),
    }),
    defineTool({
      name: "pipelines_get",
      description: "Gets a pipeline.",
      method: "GET",
      path: P_PIPELINE,
      operationId: "Pipelines_Get",
      schema: pipelineSchema,
      execute: (p) => client.pipelinesGet(p),
    }),
    defineTool({
      name: "pipelines_create_or_update",
      description: "Creates or updates a pipeline.",
      method: "PUT",
      path: P_PIPELINE,
      operationId: "Pipelines_CreateOrUpdate",
      schema: z.object({ ...scopeShape, pipelineName, body: pipelineBody }).strict(),
      execute: (p) => client.pipelinesCreateOrUpdate(p, p.body),
    }),
    defineTool({
      name: "pipelines_create_run",
      description: "Creates a run of a pipeline.",
      method: "POST",
      path: `${P_PIPELINE}/createRun`,
      operationId: "Pipelines_CreateRun",
      schema: z.object({ ...scopeShape, pipelineName, body: createRunBody.optional() }).strict(),
      execute: (p) => client.pipelinesCreateRun(p, p.body ?? {}),
    }),
    defineTool({
      name: "triggers_list_by_factory",
      description: "Lists triggers.",
      method: "GET",
      path: P_TRIGGERS,
      operationId: "Triggers_ListByFactory",
      schema: factoryScopeSchema,
      execute: (p) => client.triggersListByFactory(p),
    }),
    defineTool({
      name: "triggers_delete",
      description: "Deletes a trigger.",
      method: "DELETE",
      path: P_TRIGGER,
      operationId: "Triggers_Delete",
      schema: triggerSchema,
      execute: (p) => client.triggersDelete(p),
    }),
    defineTool({
      name: "triggers_get",
      description: "Gets a trigger.",
      method: "GET",
      path: P_TRIGGER,
      operationId: "Triggers_Get",
      schema: triggerSchema,
      execute: (p) => client.triggersGet(p),
    }),
    defineTool({
      name: "triggers_create_or_update",
      description: "Creates or updates a trigger.",
      method: "PUT",
      path: P_TRIGGER,
      operationId: "Triggers_CreateOrUpdate",
      schema: z.object({ ...scopeShape, triggerName, body: triggerBody }).strict(),
      execute: (p) => client.triggersCreateOrUpdate(p, p.body),
    }),
    defineTool({
      name: "triggers_start",
      description: "Starts a trigger.",
      method: "POST",
      path: `${P_TRIGGER}/start`,
      operationId: "Triggers_Start",
      schema: triggerSchema,
      execute: (p) => client.triggersStart(p),
    }),
    defineTool({
      name: "triggers_stop",
      description: "Stops a trigger.",
      method: "POST",
      path: `${P_TRIGGER}/stop`,
      operationId: "Triggers_Stop",
      schema: triggerSchema,
      execute: (p) => client.triggersStop(p),
    }),
    defineTool({
      name: "triggers_list_runs",
      description: "Lists trigger runs.",
      method: "GET",
      path: `${P_TRIGGER}/triggerruns`,
      operationId: "Triggers_ListRuns",
      schema: triggerRunsSchema,
      execute: (p) => client.triggersListRuns(p),
    }),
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
