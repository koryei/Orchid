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
  type ProfileRequestBase,
  type ProfileResponse,
  type RegenerateServiceKeysRequest,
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

/** Semantic MCP server exposing every operation of the Model Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger";
const SERVER_VERSION = "2019-09-30";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroup = z.string().min(1).optional().describe("Resource group of the workspace (defaults to the client one)");
const workspace = z.string().min(1).optional().describe("Machine Learning workspace name (defaults to the client one)");
const scope = { subscriptionId, resourceGroup, workspace };

const stringMap = z.record(z.string(), z.string());
const tags = z.string().optional().describe("Comma separated tags filter, e.g. key1,key2=value2");
const properties = z.string().optional().describe("Comma separated properties filter, e.g. key1,key2=value2");
const count = z.number().int().positive().optional().describe("Number of items to retrieve in a page");
const skipToken = z.string().optional().describe("Continuation token for the next page");
const ordering = z
  .enum(["CreatedAtDesc", "CreatedAtAsc", "UpdatedAtDesc", "UpdatedAtAsc"])
  .optional()
  .describe("Ordering of the returned list");

const artifactDetails = z.object({ id: z.string().optional(), prefix: z.string().optional() }).strict();
const assetBody = z
  .object({
    artifacts: z.array(artifactDetails).optional(),
    createdTime: z.string().optional(),
    description: z.string().optional(),
    id: z.string().optional(),
    kvTags: stringMap.optional(),
    meta: stringMap.optional(),
    name: z.string().min(1),
    properties: stringMap.optional(),
    runid: z.string().optional(),
  })
  .strict();

const jsonPatch = z
  .array(
    z
      .object({
        from: z.string().optional(),
        op: z.string().min(1),
        path: z.string().min(1),
        value: z.unknown().optional(),
      })
      .strict()
  )
  .min(1)
  .describe("RFC 6902 JSON Patch operations");

const profileBody = z
  .object({
    description: z.string().optional(),
    inputData: z.string().optional(),
    kvTags: stringMap.optional(),
    name: z.string().min(1),
    properties: stringMap.optional(),
  })
  .strict();

const modelBody = z
  .object({
    datasets: z.array(z.object({ id: z.string().optional(), name: z.string().optional() }).strict()).optional(),
    description: z.string().optional(),
    experimentName: z.string().optional(),
    framework: z.string().optional(),
    frameworkVersion: z.string().optional(),
    kvTags: stringMap.optional(),
    mimeType: z.string().min(1),
    name: z.string().min(1),
    parentModelId: z.string().optional(),
    properties: stringMap.optional(),
    runId: z.string().optional(),
    unpack: z.boolean().optional(),
    url: z.string().min(1),
    version: z.number().int().optional(),
  })
  .strict();

const environmentAsset = z
  .object({
    id: z.string().optional(),
    mimeType: z.string().optional(),
    unpack: z.boolean().optional(),
    url: z.string().optional(),
  })
  .strict();

const serviceBody = z
  .object({
    computeType: z.enum(["ACI", "AKS", "AMLCOMPUTE", "IOT", "AKSENDPOINT", "UNKNOWN"]),
    deploymentType: z.enum(["GRPCRealtimeEndpoint", "HttpRealtimeEndpoint", "Batch"]).optional(),
    description: z.string().optional(),
    environmentImageRequest: z
      .object({
        assets: z.array(environmentAsset).optional(),
        driverProgram: z.string().optional(),
        environment: z
          .object({
            environmentVariables: stringMap.optional(),
            inferencingStackVersion: z.string().optional(),
            name: z.string().optional(),
            version: z.string().optional(),
          })
          .strict()
          .optional(),
        modelIds: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
    imageId: z.string().optional(),
    keys: z.object({ primaryKey: z.string().optional(), secondaryKey: z.string().optional() }).strict().optional(),
    kvTags: stringMap.optional(),
    location: z.string().optional(),
    name: z.string().min(1),
    properties: stringMap.optional(),
  })
  .strict();

const regenerateKeysBody = z
  .object({
    keyType: z.number().int().min(0).max(1).optional().describe("0 = Primary, 1 = Secondary"),
    keyValue: z.string().optional(),
  })
  .strict();

const idPath = z.string().min(1).describe("Resource id within the workspace");

const assetsListSchema = z.object({ ...scope, runId: z.string().optional(), name: z.string().optional(), count, skipToken, tags, properties, orderby: ordering }).strict();
const assetCreateSchema = z.object({ ...scope, body: assetBody }).strict();
const assetIdSchema = z.object({ ...scope, id: idPath }).strict();
const assetPatchSchema = z.object({ ...scope, id: idPath, body: jsonPatch }).strict();
const profilesListSchema = z
  .object({
    ...scope,
    imageId: z.string().min(1).describe("The Image Id"),
    name: z.string().optional(),
    description: z.string().optional(),
    tags,
    properties,
    count,
    skipToken,
    orderBy: ordering,
  })
  .strict();
const profileCreateSchema = z.object({ ...scope, imageId: z.string().min(1), body: profileBody }).strict();
const profileIdSchema = z.object({ ...scope, imageId: z.string().min(1), id: idPath }).strict();
const modelsListSchema = z
  .object({
    ...scope,
    name: z.string().optional(),
    framework: z.string().optional(),
    description: z.string().optional(),
    count,
    skipToken,
    tags,
    properties,
    runId: z.string().optional(),
    orderBy: ordering,
  })
  .strict();
const modelRegisterSchema = z.object({ ...scope, body: modelBody }).strict();
const modelIdSchema = z.object({ ...scope, id: idPath }).strict();
const modelPatchSchema = z.object({ ...scope, id: idPath, body: jsonPatch }).strict();
const modelMetricsSchema = z
  .object({ ...scope, id: idPath, startDate: z.string().optional(), endDate: z.string().optional() })
  .strict();
const operationIdSchema = z.object({ ...scope, id: idPath }).strict();
const servicesListSchema = z
  .object({
    ...scope,
    imageId: z.string().optional(),
    imageName: z.string().optional(),
    modelId: z.string().optional(),
    modelName: z.string().optional(),
    name: z.string().optional(),
    count,
    computeType: z.string().optional(),
    skipToken,
    tags,
    properties,
    expand: z.boolean().optional(),
    orderby: ordering,
  })
  .strict();
const serviceCreateSchema = z.object({ ...scope, body: serviceBody }).strict();
const serviceIdSchema = z.object({ ...scope, id: idPath }).strict();
const serviceGetSchema = z.object({ ...scope, id: idPath, expand: z.boolean().optional() }).strict();
const servicePatchSchema = z.object({ ...scope, id: idPath, body: jsonPatch }).strict();
const serviceRegenerateSchema = z.object({ ...scope, id: idPath, body: regenerateKeysBody }).strict();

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

function scopeOf(parsed: { subscriptionId?: string; resourceGroup?: string; workspace?: string }): {
  subscriptionId?: string;
  resourceGroup?: string;
  workspace?: string;
} {
  return { subscriptionId: parsed.subscriptionId, resourceGroup: parsed.resourceGroup, workspace: parsed.workspace };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "assets_list_query",
      description: "Query the list of Assets in a Machine Learning workspace.",
      method: "GET",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/assets",
      operationId: "Assets_ListQuery",
      inputSchema: assetsListSchema,
      handler: (input) =>
        run(assetsListSchema, input, async (parsed): Promise<PaginatedAssetList> =>
          client.listAssets({
            ...scopeOf(parsed),
            runId: parsed.runId,
            name: parsed.name,
            count: parsed.count,
            skipToken: parsed.skipToken,
            tags: parsed.tags,
            properties: parsed.properties,
            orderby: parsed.orderby,
          })
        ),
    },
    {
      name: "assets_create",
      description: "Create an Asset in a workspace from the provided payload.",
      method: "POST",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/assets",
      operationId: "Assets_Create",
      inputSchema: assetCreateSchema,
      handler: (input) =>
        run(assetCreateSchema, input, async (parsed): Promise<Asset> =>
          client.createAsset(parsed.body, scopeOf(parsed))
        ),
    },
    {
      name: "assets_delete",
      description: "Delete the specified Asset from a workspace.",
      method: "DELETE",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/assets/{id}",
      operationId: "Assets_Delete",
      inputSchema: assetIdSchema,
      handler: (input) =>
        run(assetIdSchema, input, async (parsed): Promise<void> => {
          await client.deleteAsset(parsed.id, scopeOf(parsed));
        }),
    },
    {
      name: "assets_query_by_id",
      description: "Get an Asset of a workspace by Id.",
      method: "GET",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/assets/{id}",
      operationId: "Assets_QueryById",
      inputSchema: assetIdSchema,
      handler: (input) =>
        run(assetIdSchema, input, async (parsed): Promise<Asset> => client.getAsset(parsed.id, scopeOf(parsed))),
    },
    {
      name: "assets_patch",
      description: "Patch a specific Asset using RFC 6902 JSON Patch operations.",
      method: "PATCH",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/assets/{id}",
      operationId: "Assets_Patch",
      inputSchema: assetPatchSchema,
      handler: (input) =>
        run(assetPatchSchema, input, async (parsed): Promise<Asset> =>
          client.patchAsset(parsed.id, parsed.body as JsonPatchOperation[], scopeOf(parsed))
        ),
    },
    {
      name: "profiles_list_query",
      description: "List the Profiles belonging to an Image, with optional filters and paging.",
      method: "GET",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/images/{imageId}/profiles",
      operationId: "Profiles_ListQuery",
      inputSchema: profilesListSchema,
      handler: (input) =>
        run(profilesListSchema, input, async (parsed): Promise<PaginatedProfileResponseList> =>
          client.listProfiles(
            parsed.imageId,
            {
              ...scopeOf(parsed),
              name: parsed.name,
              description: parsed.description,
              tags: parsed.tags,
              properties: parsed.properties,
              count: parsed.count,
              skipToken: parsed.skipToken,
              orderBy: parsed.orderBy,
            }
          )
        ),
    },
    {
      name: "profiles_create",
      description: "Create a Profile for an Image; the response is accepted asynchronously (202).",
      method: "POST",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/images/{imageId}/profiles",
      operationId: "Profiles_Create",
      inputSchema: profileCreateSchema,
      handler: (input) =>
        run(profileCreateSchema, input, async (parsed): Promise<void> => {
          await client.createProfile(parsed.imageId, parsed.body as ProfileRequestBase, scopeOf(parsed));
        }),
    },
    {
      name: "profiles_query_by_id",
      description: "Get one Profile of an Image by Id.",
      method: "GET",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/images/{imageId}/profiles/{id}",
      operationId: "Profiles_QueryById",
      inputSchema: profileIdSchema,
      handler: (input) =>
        run(profileIdSchema, input, async (parsed): Promise<ProfileResponse> =>
          client.getProfile(parsed.imageId, parsed.id, scopeOf(parsed))
        ),
    },
    {
      name: "ml_models_list_query",
      description: "Query the list of registered Models in a workspace.",
      method: "GET",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/models",
      operationId: "MLModels_ListQuery",
      inputSchema: modelsListSchema,
      handler: (input) =>
        run(modelsListSchema, input, async (parsed): Promise<PaginatedModelList> =>
          client.listModels({
            ...scopeOf(parsed),
            name: parsed.name,
            framework: parsed.framework,
            description: parsed.description,
            count: parsed.count,
            skipToken: parsed.skipToken,
            tags: parsed.tags,
            properties: parsed.properties,
            runId: parsed.runId,
            orderBy: parsed.orderBy,
          })
        ),
    },
    {
      name: "ml_models_register",
      description: "Register a Model in a workspace.",
      method: "POST",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/models",
      operationId: "MLModels_Register",
      inputSchema: modelRegisterSchema,
      handler: (input) =>
        run(modelRegisterSchema, input, async (parsed): Promise<Model> =>
          client.registerModel(parsed.body as Model, scopeOf(parsed))
        ),
    },
    {
      name: "ml_models_delete",
      description: "Delete the specified Model.",
      method: "DELETE",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/models/{id}",
      operationId: "MLModels_Delete",
      inputSchema: modelIdSchema,
      handler: (input) =>
        run(modelIdSchema, input, async (parsed): Promise<void> => {
          await client.deleteModel(parsed.id, scopeOf(parsed));
        }),
    },
    {
      name: "ml_models_query_by_id",
      description: "Gets a Model by model id.",
      method: "GET",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/models/{id}",
      operationId: "MLModels_QueryById",
      inputSchema: modelIdSchema,
      handler: (input) =>
        run(modelIdSchema, input, async (parsed): Promise<Model> => client.getModel(parsed.id, scopeOf(parsed))),
    },
    {
      name: "ml_models_patch",
      description: "Update an existing Model with the specified JSON Patch payload.",
      method: "PATCH",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/models/{id}",
      operationId: "MLModels_Patch",
      inputSchema: modelPatchSchema,
      handler: (input) =>
        run(modelPatchSchema, input, async (parsed): Promise<Model> =>
          client.patchModel(parsed.id, parsed.body as JsonPatchOperation[], scopeOf(parsed))
        ),
    },
    {
      name: "ml_models_get_metrics",
      description: "Retrieve the operational metrics collected for a Model within a date range.",
      method: "GET",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/models/{id}/metrics",
      operationId: "MLModels_GetMetrics",
      inputSchema: modelMetricsSchema,
      handler: (input) =>
        run(modelMetricsSchema, input, async (parsed): Promise<ModelOperationalState> =>
          client.getModelMetrics(parsed.id, {
            ...scopeOf(parsed),
            startDate: parsed.startDate,
            endDate: parsed.endDate,
          })
        ),
    },
    {
      name: "operations_get",
      description: "Get the status of an asynchronous operation by operation id.",
      method: "GET",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/operations/{id}",
      operationId: "Operations_Get",
      inputSchema: operationIdSchema,
      handler: (input) =>
        run(operationIdSchema, input, async (parsed): Promise<AsyncOperationStatus> =>
          client.getOperation(parsed.id, scopeOf(parsed))
        ),
    },
    {
      name: "services_list_query",
      description: "Query the list of deployed Services in a workspace.",
      method: "GET",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services",
      operationId: "Services_ListQuery",
      inputSchema: servicesListSchema,
      handler: (input) =>
        run(servicesListSchema, input, async (parsed): Promise<PaginatedServiceList> =>
          client.listServices({
            ...scopeOf(parsed),
            imageId: parsed.imageId,
            imageName: parsed.imageName,
            modelId: parsed.modelId,
            modelName: parsed.modelName,
            name: parsed.name,
            count: parsed.count,
            computeType: parsed.computeType,
            skipToken: parsed.skipToken,
            tags: parsed.tags,
            properties: parsed.properties,
            expand: parsed.expand,
            orderby: parsed.orderby,
          })
        ),
    },
    {
      name: "services_create",
      description: "Create a Service with the specified payload; the response is accepted asynchronously (202).",
      method: "POST",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services",
      operationId: "Services_Create",
      inputSchema: serviceCreateSchema,
      handler: (input) =>
        run(serviceCreateSchema, input, async (parsed): Promise<void> => {
          await client.createService(parsed.body, scopeOf(parsed));
        }),
    },
    {
      name: "services_delete",
      description: "Delete a specific Service from a workspace.",
      method: "DELETE",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}",
      operationId: "Services_Delete",
      inputSchema: serviceIdSchema,
      handler: (input) =>
        run(serviceIdSchema, input, async (parsed): Promise<void> => {
          await client.deleteService(parsed.id, scopeOf(parsed));
        }),
    },
    {
      name: "services_query_by_id",
      description: "Get a Service by Id, optionally expanding its Model details.",
      method: "GET",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}",
      operationId: "Services_QueryById",
      inputSchema: serviceGetSchema,
      handler: (input) =>
        run(serviceGetSchema, input, async (parsed): Promise<ServiceResponseBase> =>
          client.getService(parsed.id, { ...scopeOf(parsed), expand: parsed.expand })
        ),
    },
    {
      name: "services_patch",
      description: "Patch a specific Service with RFC 6902 JSON Patch operations.",
      method: "PATCH",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}",
      operationId: "Services_Patch",
      inputSchema: servicePatchSchema,
      handler: (input) =>
        run(servicePatchSchema, input, async (parsed): Promise<void> => {
          await client.patchService(parsed.id, parsed.body as JsonPatchOperation[], scopeOf(parsed));
        }),
    },
    {
      name: "services_list_service_keys",
      description: "List the primary and secondary keys of a Service.",
      method: "POST",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}/listkeys",
      operationId: "Services_ListServiceKeys",
      inputSchema: serviceIdSchema,
      handler: (input) =>
        run(serviceIdSchema, input, async (parsed): Promise<AuthKeys> =>
          client.listServiceKeys(parsed.id, scopeOf(parsed))
        ),
    },
    {
      name: "services_regenerate_service_keys",
      description: "Regenerate and return the keys of a Service.",
      method: "POST",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}/regenerateKeys",
      operationId: "Services_RegenerateServiceKeys",
      inputSchema: serviceRegenerateSchema,
      handler: (input) =>
        run(serviceRegenerateSchema, input, async (parsed): Promise<AuthKeys> =>
          client.regenerateServiceKeys(
            parsed.id,
            parsed.body as RegenerateServiceKeysRequest,
            scopeOf(parsed)
          )
        ),
    },
    {
      name: "services_get_service_token",
      description: "Generate an access token that can be used for calling a Service.",
      method: "POST",
      path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}/token",
      operationId: "Services_GetServiceToken",
      inputSchema: serviceIdSchema,
      handler: (input) =>
        run(serviceIdSchema, input, async (parsed): Promise<AuthToken> =>
          client.getServiceToken(parsed.id, scopeOf(parsed))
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
