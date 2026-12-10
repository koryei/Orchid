import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Asset,
  type AsyncOperationStatus,
  type AuthKeys,
  type AuthToken,
  type ClientOptions,
  type JsonPatchOperation,
  type Model,
  type ModelOperationalState,
  type PaginatedAssetList,
  type PaginatedModelList,
  type PaginatedProfileResponseList,
  type PaginatedServiceList,
  type ProfileResponse,
  type ServiceResponseBase,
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

/** Semantic MCP server exposing every operation of the Model Management service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const BASE = "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}";
const WS = `${BASE}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}`;
const ASSET_PATH = `${WS}/assets`;
const ASSET_ID_PATH = `${WS}/assets/{id}`;
const PROFILE_PATH = `${WS}/images/{imageId}/profiles`;
const PROFILE_ID_PATH = `${WS}/images/{imageId}/profiles/{id}`;
const MODEL_PATH = `${WS}/models`;
const MODEL_ID_PATH = `${WS}/models/{id}`;
const MODEL_METRICS_PATH = `${WS}/models/{id}/metrics`;
const OPERATION_PATH = `${WS}/operations/{id}`;
const SERVICE_PATH = `${WS}/services`;
const SERVICE_ID_PATH = `${WS}/services/{id}`;
const SERVICE_KEYS_PATH = `${WS}/services/{id}/listkeys`;
const SERVICE_REGENERATE_PATH = `${WS}/services/{id}/regenerateKeys`;
const SERVICE_TOKEN_PATH = `${WS}/services/{id}/token`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Azure Subscription ID (uuid).");
const resourceGroupSchema = z
  .string()
  .min(1)
  .describe("The Name of the resource group in which the workspace is located.");
const workspaceSchema = z.string().min(1).describe("The name of the workspace.");
const idSchema = z.string().min(1).describe("The resource Id.");
const imageIdSchema = z.string().min(1).describe("The Image Id.");
const orderBySchema = z
  .enum(["CreatedAtDesc", "CreatedAtAsc", "UpdatedAtDesc", "UpdatedAtAsc"])
  .optional()
  .describe("An option for specifying how to order the list.");
const countSchema = z
  .number()
  .int()
  .optional()
  .describe("The number of items to retrieve in a page.");
const skipTokenSchema = z
  .string()
  .optional()
  .describe("The continuation token to retrieve the next page.");
const tagsSchema = z
  .string()
  .optional()
  .describe("Comma separated string of tags key or tags key=value used as a filter.");
const propertiesSchema = z
  .string()
  .optional()
  .describe("Comma separated string of properties key or key=value used as a filter.");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroup: resourceGroupSchema,
  workspace: workspaceSchema,
};

const idScopeShape = {
  ...scopeShape,
  id: idSchema,
};

const stringDictionarySchema = z.record(z.string()).describe("String key/value dictionary.");

const assetSchema = z
  .object({
    name: z.string().min(1).describe("The name of the Asset."),
    id: z.string().optional().describe("The Asset Id."),
    description: z.string().optional().describe("The Asset description."),
    runid: z.string().optional().describe("The RunId associated with this Asset."),
    kvTags: stringDictionarySchema.optional(),
    properties: stringDictionarySchema.optional(),
    meta: stringDictionarySchema.optional(),
    artifacts: z
      .array(z.object({ id: z.string().optional(), prefix: z.string().optional() }))
      .optional()
      .describe("A list of child artifacts."),
  })
  .strict();

const jsonPatchSchema = z
  .array(
    z
      .object({
        op: z.string().optional().describe("The operation."),
        path: z.string().optional().describe("The target location."),
        from: z.string().optional().describe("The source location."),
        value: z.unknown().optional().describe("The value."),
      })
      .strict()
  )
  .describe("JSON Patch document (application/json-patch+json).");

const modelSchema = z
  .object({
    name: z.string().min(1).describe("The Model name."),
    url: z.string().min(1).describe("The URL of the Model. Usually a SAS URL."),
    mimeType: z.string().min(1).describe("The MIME type of Model content."),
    description: z.string().optional(),
    framework: z.string().optional(),
    frameworkVersion: z.string().optional(),
    experimentName: z.string().optional(),
    parentModelId: z.string().optional(),
    runId: z.string().optional(),
    unpack: z.boolean().optional(),
    version: z.number().int().optional(),
    kvTags: stringDictionarySchema.optional(),
    properties: stringDictionarySchema.optional(),
    datasets: z
      .array(z.object({ id: z.string().optional(), name: z.string().optional() }))
      .optional()
      .describe("The list of datasets associated with the model."),
  })
  .strict();

const profileRequestSchema = z
  .object({
    name: z.string().min(1).describe("The profile name."),
    description: z.string().optional().describe("The profile description."),
    inputData: z.string().optional().describe("The profile input data."),
    kvTags: stringDictionarySchema.optional(),
    properties: stringDictionarySchema.optional(),
  })
  .strict();

const createServiceSchema = z
  .object({
    name: z.string().min(1).describe("The service name."),
    computeType: z
      .enum(["ACI", "AKS", "AMLCOMPUTE", "IOT", "AKSENDPOINT", "UNKNOWN"])
      .describe("The compute environment type for the service."),
    deploymentType: z
      .enum(["GRPCRealtimeEndpoint", "HttpRealtimeEndpoint", "Batch"])
      .optional()
      .describe("The deployment type for the service."),
    description: z.string().optional(),
    location: z.string().optional(),
    imageId: z.string().optional(),
    kvTags: stringDictionarySchema.optional(),
    properties: stringDictionarySchema.optional(),
    keys: z
      .object({ primaryKey: z.string().optional(), secondaryKey: z.string().optional() })
      .strict()
      .optional(),
  })
  .passthrough();

const regenerateKeysSchema = z
  .object({
    keyType: z.number().int().optional().describe("Specification for which type of key to generate."),
    keyValue: z.string().optional().describe("The value the key is set to."),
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

const listAssetsSchema = z
  .object({
    ...scopeShape,
    runId: z.string().optional().describe("The run Id associated with the Assets."),
    name: z.string().optional().describe("The object name."),
    count: countSchema,
    skipToken: skipTokenSchema,
    tags: tagsSchema,
    properties: propertiesSchema,
    orderby: orderBySchema,
  })
  .strict();

const createAssetSchema = z.object({ ...scopeShape, body: assetSchema }).strict();
const assetIdSchema = z.object({ ...idScopeShape }).strict();
const patchAssetSchema = z.object({ ...idScopeShape, body: jsonPatchSchema }).strict();

const listProfilesSchema = z
  .object({
    ...scopeShape,
    imageId: imageIdSchema,
    name: z.string().optional().describe("The Profile name."),
    description: z.string().optional().describe("The Profile description."),
    tags: tagsSchema,
    properties: propertiesSchema,
    count: countSchema,
    skipToken: skipTokenSchema,
    orderBy: orderBySchema,
  })
  .strict();

const createProfileSchema = z
  .object({ ...scopeShape, imageId: imageIdSchema, body: profileRequestSchema })
  .strict();

const profileIdSchema = z.object({ ...idScopeShape, imageId: imageIdSchema }).strict();

const listModelsSchema = z
  .object({
    ...scopeShape,
    name: z.string().optional().describe("The object name."),
    framework: z.string().optional().describe("The framework."),
    description: z.string().optional().describe("The object description."),
    count: countSchema,
    skipToken: skipTokenSchema,
    tags: tagsSchema,
    properties: propertiesSchema,
    runId: z.string().optional().describe("The runId which created the model."),
    orderBy: orderBySchema,
  })
  .strict();

const registerModelSchema = z.object({ ...scopeShape, body: modelSchema }).strict();
const modelIdSchema = z.object({ ...idScopeShape }).strict();
const patchModelSchema = z.object({ ...idScopeShape, body: jsonPatchSchema }).strict();

const modelMetricsSchema = z
  .object({
    ...idScopeShape,
    startDate: z.string().optional().describe("Start date for metrics, ISO 8601 literal format."),
    endDate: z.string().optional().describe("End date for metrics, ISO 8601 literal format."),
  })
  .strict();

const listServicesSchema = z
  .object({
    ...scopeShape,
    imageId: z.string().optional().describe("The Image Id."),
    imageName: z.string().optional().describe("The Image name."),
    modelId: z.string().optional().describe("The Model Id."),
    modelName: z.string().optional().describe("The Model name."),
    name: z.string().optional().describe("The object name."),
    count: countSchema,
    computeType: z.string().optional().describe("The compute environment type."),
    skipToken: skipTokenSchema,
    tags: tagsSchema,
    properties: propertiesSchema,
    expand: z.boolean().optional().describe("Set to True to include Model details."),
    orderby: orderBySchema,
  })
  .strict();

const createServiceRequestSchema = z.object({ ...scopeShape, body: createServiceSchema }).strict();

const serviceIdSchema = z
  .object({ ...idScopeShape, expand: z.boolean().optional().describe("Set to True to include Model details.") })
  .strict();

const patchServiceSchema = z.object({ ...idScopeShape, body: jsonPatchSchema }).strict();
const regenerateKeysRequestSchema = z.object({ ...idScopeShape, body: regenerateKeysSchema }).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "assets_list_query",
      description: `Lists the Assets in a workspace (paginated). GET ${ASSET_PATH}`,
      method: "GET",
      path: ASSET_PATH,
      operationId: "Assets_ListQuery",
      inputSchema: listAssetsSchema,
      handler: (input) =>
        run(listAssetsSchema, input, async (p): Promise<PaginatedAssetList> =>
          client.assetsListQuery({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            runId: p.runId,
            name: p.name,
            count: p.count,
            skipToken: p.skipToken,
            tags: p.tags,
            properties: p.properties,
            orderby: p.orderby,
          })
        ),
    },
    {
      name: "assets_create",
      description: `Creates an Asset from the provided payload. POST ${ASSET_PATH}`,
      method: "POST",
      path: ASSET_PATH,
      operationId: "Assets_Create",
      inputSchema: createAssetSchema,
      handler: (input) =>
        run(createAssetSchema, input, async (p): Promise<Asset> =>
          client.assetsCreate({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            body: p.body,
          })
        ),
    },
    {
      name: "assets_delete",
      description: `Deletes the specified Asset. DELETE ${ASSET_ID_PATH}`,
      method: "DELETE",
      path: ASSET_ID_PATH,
      operationId: "Assets_Delete",
      inputSchema: assetIdSchema,
      handler: (input) =>
        run(assetIdSchema, input, async (p): Promise<void> =>
          client.assetsDelete({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
          })
        ),
    },
    {
      name: "assets_query_by_id",
      description: `Gets an Asset by Id. GET ${ASSET_ID_PATH}`,
      method: "GET",
      path: ASSET_ID_PATH,
      operationId: "Assets_QueryById",
      inputSchema: assetIdSchema,
      handler: (input) =>
        run(assetIdSchema, input, async (p): Promise<Asset> =>
          client.assetsQueryById({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
          })
        ),
    },
    {
      name: "assets_patch",
      description: `Patches a specific Asset with a JSON Patch document. PATCH ${ASSET_ID_PATH}`,
      method: "PATCH",
      path: ASSET_ID_PATH,
      operationId: "Assets_Patch",
      inputSchema: patchAssetSchema,
      handler: (input) =>
        run(patchAssetSchema, input, async (p): Promise<Asset> =>
          client.assetsPatch({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
            body: p.body as readonly JsonPatchOperation[],
          })
        ),
    },
    {
      name: "profiles_list_query",
      description: `Lists the Profiles for an Image (paginated). GET ${PROFILE_PATH}`,
      method: "GET",
      path: PROFILE_PATH,
      operationId: "Profiles_ListQuery",
      inputSchema: listProfilesSchema,
      handler: (input) =>
        run(listProfilesSchema, input, async (p): Promise<PaginatedProfileResponseList> =>
          client.profilesListQuery({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            imageId: p.imageId,
            name: p.name,
            description: p.description,
            tags: p.tags,
            properties: p.properties,
            count: p.count,
            skipToken: p.skipToken,
            orderBy: p.orderBy,
          })
        ),
    },
    {
      name: "profiles_create",
      description: `Creates a Profile for an Image (202 Accepted, async). POST ${PROFILE_PATH}`,
      method: "POST",
      path: PROFILE_PATH,
      operationId: "Profiles_Create",
      inputSchema: createProfileSchema,
      handler: (input) =>
        run(createProfileSchema, input, async (p): Promise<void> =>
          client.profilesCreate({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            imageId: p.imageId,
            body: p.body,
          })
        ),
    },
    {
      name: "profiles_query_by_id",
      description: `Gets the Profile for an Image. GET ${PROFILE_ID_PATH}`,
      method: "GET",
      path: PROFILE_ID_PATH,
      operationId: "Profiles_QueryById",
      inputSchema: profileIdSchema,
      handler: (input) =>
        run(profileIdSchema, input, async (p): Promise<ProfileResponse> =>
          client.profilesQueryById({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            imageId: p.imageId,
            id: p.id,
          })
        ),
    },
    {
      name: "ml_models_list_query",
      description: `Lists the Models in a workspace (paginated). GET ${MODEL_PATH}`,
      method: "GET",
      path: MODEL_PATH,
      operationId: "MLModels_ListQuery",
      inputSchema: listModelsSchema,
      handler: (input) =>
        run(listModelsSchema, input, async (p): Promise<PaginatedModelList> =>
          client.mlModelsListQuery({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            name: p.name,
            framework: p.framework,
            description: p.description,
            count: p.count,
            skipToken: p.skipToken,
            tags: p.tags,
            properties: p.properties,
            runId: p.runId,
            orderBy: p.orderBy,
          })
        ),
    },
    {
      name: "ml_models_register",
      description: `Registers a model. POST ${MODEL_PATH}`,
      method: "POST",
      path: MODEL_PATH,
      operationId: "MLModels_Register",
      inputSchema: registerModelSchema,
      handler: (input) =>
        run(registerModelSchema, input, async (p): Promise<Model> =>
          client.mlModelsRegister({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            body: p.body,
          })
        ),
    },
    {
      name: "ml_models_delete",
      description: `Deletes the specified Model. DELETE ${MODEL_ID_PATH}`,
      method: "DELETE",
      path: MODEL_ID_PATH,
      operationId: "MLModels_Delete",
      inputSchema: modelIdSchema,
      handler: (input) =>
        run(modelIdSchema, input, async (p): Promise<void> =>
          client.mlModelsDelete({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
          })
        ),
    },
    {
      name: "ml_models_query_by_id",
      description: `Gets a model by id. GET ${MODEL_ID_PATH}`,
      method: "GET",
      path: MODEL_ID_PATH,
      operationId: "MLModels_QueryById",
      inputSchema: modelIdSchema,
      handler: (input) =>
        run(modelIdSchema, input, async (p): Promise<Model> =>
          client.mlModelsQueryById({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
          })
        ),
    },
    {
      name: "ml_models_patch",
      description: `Patches a specific model with a JSON Patch document. PATCH ${MODEL_ID_PATH}`,
      method: "PATCH",
      path: MODEL_ID_PATH,
      operationId: "MLModels_Patch",
      inputSchema: patchModelSchema,
      handler: (input) =>
        run(patchModelSchema, input, async (p): Promise<Model> =>
          client.mlModelsPatch({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
            body: p.body as readonly JsonPatchOperation[],
          })
        ),
    },
    {
      name: "ml_models_get_metrics",
      description: `Retrieves the operational metrics for a Model. GET ${MODEL_METRICS_PATH}`,
      method: "GET",
      path: MODEL_METRICS_PATH,
      operationId: "MLModels_GetMetrics",
      inputSchema: modelMetricsSchema,
      handler: (input) =>
        run(modelMetricsSchema, input, async (p): Promise<ModelOperationalState> =>
          client.mlModelsGetMetrics({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
            startDate: p.startDate,
            endDate: p.endDate,
          })
        ),
    },
    {
      name: "operations_get",
      description: `Gets the status of an async operation by id. GET ${OPERATION_PATH}`,
      method: "GET",
      path: OPERATION_PATH,
      operationId: "Operations_Get",
      inputSchema: assetIdSchema,
      handler: (input) =>
        run(assetIdSchema, input, async (p): Promise<AsyncOperationStatus> =>
          client.operationsGet({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
          })
        ),
    },
    {
      name: "services_list_query",
      description: `Lists the Services in a workspace (paginated). GET ${SERVICE_PATH}`,
      method: "GET",
      path: SERVICE_PATH,
      operationId: "Services_ListQuery",
      inputSchema: listServicesSchema,
      handler: (input) =>
        run(listServicesSchema, input, async (p): Promise<PaginatedServiceList> =>
          client.servicesListQuery({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            imageId: p.imageId,
            imageName: p.imageName,
            modelId: p.modelId,
            modelName: p.modelName,
            name: p.name,
            count: p.count,
            computeType: p.computeType,
            skipToken: p.skipToken,
            tags: p.tags,
            properties: p.properties,
            expand: p.expand,
            orderby: p.orderby,
          })
        ),
    },
    {
      name: "services_create",
      description: `Creates a Service with the specified payload (202 Accepted). POST ${SERVICE_PATH}`,
      method: "POST",
      path: SERVICE_PATH,
      operationId: "Services_Create",
      inputSchema: createServiceRequestSchema,
      handler: (input) =>
        run(createServiceRequestSchema, input, async (p): Promise<void> =>
          client.servicesCreate({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            body: p.body,
          })
        ),
    },
    {
      name: "services_delete",
      description: `Deletes a specific Service. DELETE ${SERVICE_ID_PATH}`,
      method: "DELETE",
      path: SERVICE_ID_PATH,
      operationId: "Services_Delete",
      inputSchema: assetIdSchema,
      handler: (input) =>
        run(assetIdSchema, input, async (p): Promise<void> =>
          client.servicesDelete({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
          })
        ),
    },
    {
      name: "services_query_by_id",
      description: `Gets a Service by Id. GET ${SERVICE_ID_PATH}`,
      method: "GET",
      path: SERVICE_ID_PATH,
      operationId: "Services_QueryById",
      inputSchema: serviceIdSchema,
      handler: (input) =>
        run(serviceIdSchema, input, async (p): Promise<ServiceResponseBase> =>
          client.servicesQueryById({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
            expand: p.expand,
          })
        ),
    },
    {
      name: "services_patch",
      description: `Patches a specific Service with a JSON Patch document. PATCH ${SERVICE_ID_PATH}`,
      method: "PATCH",
      path: SERVICE_ID_PATH,
      operationId: "Services_Patch",
      inputSchema: patchServiceSchema,
      handler: (input) =>
        run(patchServiceSchema, input, async (p): Promise<void> =>
          client.servicesPatch({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
            body: p.body as readonly JsonPatchOperation[],
          })
        ),
    },
    {
      name: "services_list_service_keys",
      description: `Lists the Service keys. POST ${SERVICE_KEYS_PATH}`,
      method: "POST",
      path: SERVICE_KEYS_PATH,
      operationId: "Services_ListServiceKeys",
      inputSchema: assetIdSchema,
      handler: (input) =>
        run(assetIdSchema, input, async (p): Promise<AuthKeys> =>
          client.servicesListServiceKeys({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
          })
        ),
    },
    {
      name: "services_regenerate_service_keys",
      description: `Regenerates and returns the Service keys. POST ${SERVICE_REGENERATE_PATH}`,
      method: "POST",
      path: SERVICE_REGENERATE_PATH,
      operationId: "Services_RegenerateServiceKeys",
      inputSchema: regenerateKeysRequestSchema,
      handler: (input) =>
        run(regenerateKeysRequestSchema, input, async (p): Promise<AuthKeys> =>
          client.servicesRegenerateServiceKeys({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
            body: p.body,
          })
        ),
    },
    {
      name: "services_get_service_token",
      description: `Gets an access token that can be used for calling the service. POST ${SERVICE_TOKEN_PATH}`,
      method: "POST",
      path: SERVICE_TOKEN_PATH,
      operationId: "Services_GetServiceToken",
      inputSchema: assetIdSchema,
      handler: (input) =>
        run(assetIdSchema, input, async (p): Promise<AuthToken> =>
          client.servicesGetServiceToken({
            subscriptionId: p.subscriptionId,
            resourceGroup: p.resourceGroup,
            workspace: p.workspace,
            id: p.id,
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
