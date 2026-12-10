/**
 * Semantic MCP server for AWS IoT TwinMaker (2021-11-29).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  TwinMakerClient,
  type BatchPutPropertyValuesRequest,
  type ComponentTypeBody,
  type CreateEntityRequest,
  type CreateSceneRequest,
  type CreateSyncJobRequest,
  type CreateWorkspaceRequest,
  type ExecuteQueryRequest,
  type GetPropertyValueHistoryRequest,
  type GetPropertyValueRequest,
  type JsonObject,
  type ListComponentTypesRequest,
  type ListEntitiesRequest,
  type ListScenesRequest,
  type ListSyncJobsRequest,
  type ListSyncResourcesRequest,
  type ListTagsForResourceRequest,
  type ListWorkspacesRequest,
  type TagResourceRequest,
  type UpdateEntityRequest,
  type UpdatePricingPlanRequest,
  type UpdateSceneRequest,
  type UpdateWorkspaceRequest,
} from "./client";

const workspaceIdSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ID (or ARN) of the workspace.");

const componentTypeIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The ID of the component type.");

const entityIdSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The ID of the entity.");

const sceneIdSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The ID of the scene.");

const syncSourceSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z_0-9]+$/)
  .describe("The sync source; SITEWISE is currently the only supported value.");

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("The ARN of the TwinMaker resource.");

const nextTokenSchema = z.string().max(17880).describe("Pagination token.");

const paginationQuerySchema = z
  .object({
    maxResults: z.string().optional().describe("Pagination limit."),
    nextToken: nextTokenSchema.optional(),
  })
  .describe("Pagination parameters carried on the query string.");

const tagMapSchema = z
  .record(z.string().min(1).max(256), z.string().min(1).max(256))
  .describe("Metadata key/value pairs.");

const dataValueSchema: z.ZodType<Record<string, unknown>> = z.lazy(() =>
  z
    .object({
      booleanValue: z.boolean().optional(),
      doubleValue: z.number().optional(),
      integerValue: z.number().int().optional(),
      longValue: z.number().int().optional(),
      stringValue: z.string().optional(),
      listValue: z.array(dataValueSchema).optional(),
      mapValue: z.record(z.string(), dataValueSchema).optional(),
      relationshipValue: z
        .object({
          targetEntityId: z.string().optional(),
          targetComponentName: z.string().optional(),
        })
        .optional(),
      expression: z.string().optional(),
    })
    .describe("A property value.")
);

const entityPropertyReferenceSchema = z
  .object({
    componentName: z.string().min(1).max(256).optional(),
    externalIdProperty: z.record(z.string(), z.string()).optional(),
    entityId: entityIdSchema.optional(),
    propertyName: z.string().min(1).max(256).describe("The name of the property."),
  })
  .describe("An object that uniquely identifies an entity property.");

const propertyValueSchema = z
  .object({
    timestamp: z.string().optional(),
    value: dataValueSchema.describe("The value of the property."),
    time: z.string().optional(),
  })
  .describe("A time series property value.");

const propertyValueEntrySchema = z
  .object({
    entityPropertyReference: entityPropertyReferenceSchema,
    propertyValues: z.array(propertyValueSchema).min(1).max(10).optional(),
  })
  .describe("An entry of the batch put property values request.");

const componentRequestSchema = z
  .object({
    description: z.string().max(2048).optional(),
    componentTypeId: componentTypeIdSchema.optional(),
    properties: z.record(z.string(), z.unknown()).optional(),
    propertyGroups: z.record(z.string(), z.unknown()).optional(),
  })
  .describe("A component to create on an entity.");

const componentUpdateRequestSchema = z
  .object({
    updateType: z.enum(["CREATE", "UPDATE", "DELETE"]).optional(),
    description: z.string().max(2048).optional(),
    componentTypeId: componentTypeIdSchema.optional(),
    propertyUpdates: z.record(z.string(), z.unknown()).optional(),
    propertyGroupUpdates: z.record(z.string(), z.unknown()).optional(),
  })
  .describe("A component update to apply to an entity.");

const propertyDefinitionRequestSchema = z
  .object({
    dataType: z.record(z.string(), z.unknown()).optional(),
    isRequiredInEntity: z.boolean().optional(),
    isExternalId: z.boolean().optional(),
    isStoredExternally: z.boolean().optional(),
    isTimeSeries: z.boolean().optional(),
    defaultValue: dataValueSchema.optional(),
    configuration: z.record(z.string(), z.string()).optional(),
    displayName: z.string().max(256).optional(),
  })
  .describe("An object that sets information about a property.");

const functionRequestSchema = z
  .object({
    requiredProperties: z.array(z.string()).optional(),
    scope: z.enum(["ENTITY", "WORKSPACE"]).optional(),
    implementedBy: z.record(z.string(), z.unknown()).optional(),
  })
  .describe("The function request body.");

const propertyGroupRequestSchema = z
  .object({
    groupType: z.enum(["TABULAR"]).optional(),
    propertyNames: z.array(z.string()).optional(),
  })
  .describe("A property group request.");

const componentTypeBodySchema = z
  .object({
    isSingleton: z.boolean().optional(),
    description: z.string().max(2048).optional(),
    propertyDefinitions: z.record(z.string(), propertyDefinitionRequestSchema).optional(),
    extendsFrom: z.array(componentTypeIdSchema).optional(),
    functions: z.record(z.string(), functionRequestSchema).optional(),
    tags: tagMapSchema.optional(),
    propertyGroups: z.record(z.string(), propertyGroupRequestSchema).optional(),
    componentTypeName: z.string().max(256).optional(),
  })
  .describe("The component type payload.");

const sceneMetadataSchema = z.record(z.string(), z.string());

const interpolationSchema = z
  .object({
    interpolationType: z.enum(["LINEAR"]).optional(),
    intervalInSeconds: z.number().int().optional(),
  })
  .describe("An object that specifies how to interpolate data in a list.");

const propertyFilterSchema = z
  .object({
    propertyName: z.string().optional(),
    operator: z.string().optional(),
    value: dataValueSchema.optional(),
  })
  .describe("An object that filters items returned by a property request.");

const orderBySchema = z
  .object({
    order: z.enum(["ASCENDING", "DESCENDING"]).optional(),
    propertyName: z.string().describe("The property name."),
  })
  .describe("Sort criteria for tabular property values.");

const tabularConditionsSchema = z
  .object({
    orderBy: z.array(orderBySchema).min(1).max(10).optional(),
    propertyFilters: z.array(propertyFilterSchema).min(1).max(10).optional(),
  })
  .describe("The tabular conditions.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TwinMakerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TwinMakerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: TwinMakerClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: TwinMakerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TwinMakerClient {
  if (sharedClient === null) {
    sharedClient = new TwinMakerClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: TwinMakerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchPutPropertyValues",
    description: "Sets values for multiple time series properties in one workspace call.",
    method: "POST",
    path: "/workspaces/{workspaceId}/entity-properties",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      entries: z
        .array(propertyValueEntrySchema)
        .min(1)
        .max(10)
        .describe("The property value entries to set."),
    }),
    handler: ({ workspaceId, entries }, client) =>
      client.batchPutPropertyValues(workspaceId, {
        entries,
      } satisfies BatchPutPropertyValuesRequest),
  }),
  defineTool({
    name: "CreateComponentType",
    description: "Creates a component type inside a workspace.",
    method: "POST",
    path: "/workspaces/{workspaceId}/component-types/{componentTypeId}",
    inputSchema: z.object({ workspaceId: workspaceIdSchema, componentTypeId: componentTypeIdSchema }).and(componentTypeBodySchema),
    handler: ({ workspaceId, componentTypeId, ...body }, client) =>
      client.createComponentType(workspaceId, componentTypeId, body satisfies ComponentTypeBody),
  }),
  defineTool({
    name: "DeleteComponentType",
    description: "Deletes a component type from a workspace.",
    method: "DELETE",
    path: "/workspaces/{workspaceId}/component-types/{componentTypeId}",
    inputSchema: z.object({ workspaceId: workspaceIdSchema, componentTypeId: componentTypeIdSchema }),
    handler: ({ workspaceId, componentTypeId }, client) =>
      client.deleteComponentType(workspaceId, componentTypeId),
  }),
  defineTool({
    name: "GetComponentType",
    description: "Retrieves information about a component type.",
    method: "GET",
    path: "/workspaces/{workspaceId}/component-types/{componentTypeId}",
    inputSchema: z.object({ workspaceId: workspaceIdSchema, componentTypeId: componentTypeIdSchema }),
    handler: ({ workspaceId, componentTypeId }, client) =>
      client.getComponentType(workspaceId, componentTypeId),
  }),
  defineTool({
    name: "UpdateComponentType",
    description: "Updates the definition of an existing component type.",
    method: "PUT",
    path: "/workspaces/{workspaceId}/component-types/{componentTypeId}",
    inputSchema: z.object({ workspaceId: workspaceIdSchema, componentTypeId: componentTypeIdSchema }).and(componentTypeBodySchema),
    handler: ({ workspaceId, componentTypeId, ...body }, client) =>
      client.updateComponentType(workspaceId, componentTypeId, body satisfies ComponentTypeBody),
  }),
  defineTool({
    name: "CreateEntity",
    description: "Creates an entity, optionally with components and a parent entity.",
    method: "POST",
    path: "/workspaces/{workspaceId}/entities",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      entityId: entityIdSchema.optional(),
      entityName: z.string().min(1).max(256).describe("The name of the entity."),
      description: z.string().max(2048).optional(),
      components: z.record(z.string(), componentRequestSchema).optional(),
      parentEntityId: z.string().min(1).max(128).optional(),
      tags: tagMapSchema.optional(),
    }),
    handler: ({ workspaceId, ...body }, client) =>
      client.createEntity(workspaceId, body satisfies CreateEntityRequest),
  }),
  defineTool({
    name: "CreateScene",
    description: "Creates a scene backed by an S3 content location.",
    method: "POST",
    path: "/workspaces/{workspaceId}/scenes",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      sceneId: sceneIdSchema,
      contentLocation: z
        .string()
        .max(256)
        .describe("The relative path of the scene content definition file."),
      description: z.string().max(2048).optional(),
      capabilities: z.array(z.string().max(256)).max(50).optional(),
      tags: tagMapSchema.optional(),
      sceneMetadata: sceneMetadataSchema.optional(),
    }),
    handler: ({ workspaceId, ...body }, client) =>
      client.createScene(workspaceId, body satisfies CreateSceneRequest),
  }),
  defineTool({
    name: "CreateSyncJob",
    description: "Creates a SyncJob that mirrors an external source into a workspace.",
    method: "POST",
    path: "/workspaces/{workspaceId}/sync-jobs/{syncSource}",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      syncSource: syncSourceSchema,
      syncRole: z
        .string()
        .min(20)
        .max(2048)
        .describe("The IAM role used by the SyncJob to read the sync source."),
      tags: tagMapSchema.optional(),
    }),
    handler: ({ workspaceId, syncSource, ...body }, client) =>
      client.createSyncJob(workspaceId, syncSource, body satisfies CreateSyncJobRequest),
  }),
  defineTool({
    name: "DeleteSyncJob",
    description: "Deletes the SyncJob of a workspace for a sync source.",
    method: "DELETE",
    path: "/workspaces/{workspaceId}/sync-jobs/{syncSource}",
    inputSchema: z.object({ workspaceId: workspaceIdSchema, syncSource: syncSourceSchema }),
    handler: ({ workspaceId, syncSource }, client) => client.deleteSyncJob(workspaceId, syncSource),
  }),
  defineTool({
    name: "CreateWorkspace",
    description: "Creates a workspace backed by an S3 location and an execution role.",
    method: "POST",
    path: "/workspaces/{workspaceId}",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      description: z.string().max(2048).optional(),
      s3Location: z.string().max(1024).describe("The ARN of the S3 bucket for the workspace."),
      role: z.string().min(20).max(2048).describe("The ARN of the execution role."),
      tags: tagMapSchema.optional(),
    }),
    handler: ({ workspaceId, ...body }, client) =>
      client.createWorkspace(workspaceId, body satisfies CreateWorkspaceRequest),
  }),
  defineTool({
    name: "DeleteWorkspace",
    description: "Deletes a workspace and every resource it contains.",
    method: "DELETE",
    path: "/workspaces/{workspaceId}",
    inputSchema: z.object({ workspaceId: workspaceIdSchema }),
    handler: ({ workspaceId }, client) => client.deleteWorkspace(workspaceId),
  }),
  defineTool({
    name: "GetWorkspace",
    description: "Retrieves information about a workspace.",
    method: "GET",
    path: "/workspaces/{workspaceId}",
    inputSchema: z.object({ workspaceId: workspaceIdSchema }),
    handler: ({ workspaceId }, client) => client.getWorkspace(workspaceId),
  }),
  defineTool({
    name: "UpdateWorkspace",
    description: "Updates the description or execution role of a workspace.",
    method: "PUT",
    path: "/workspaces/{workspaceId}",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      description: z.string().max(2048).optional(),
      role: z.string().min(20).max(2048).optional(),
    }),
    handler: ({ workspaceId, ...body }, client) =>
      client.updateWorkspace(workspaceId, body satisfies UpdateWorkspaceRequest),
  }),
  defineTool({
    name: "DeleteEntity",
    description: "Deletes an entity, optionally deleting its child entities too.",
    method: "DELETE",
    path: "/workspaces/{workspaceId}/entities/{entityId}",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      entityId: entityIdSchema,
      isRecursive: z
        .boolean()
        .optional()
        .describe("Whether the operation also deletes child entities."),
    }),
    handler: ({ workspaceId, entityId, isRecursive }, client) =>
      client.deleteEntity(workspaceId, entityId, { isRecursive }),
  }),
  defineTool({
    name: "GetEntity",
    description: "Retrieves information about an entity.",
    method: "GET",
    path: "/workspaces/{workspaceId}/entities/{entityId}",
    inputSchema: z.object({ workspaceId: workspaceIdSchema, entityId: entityIdSchema }),
    handler: ({ workspaceId, entityId }, client) => client.getEntity(workspaceId, entityId),
  }),
  defineTool({
    name: "UpdateEntity",
    description: "Updates an entity name, description, components or parent entity.",
    method: "PUT",
    path: "/workspaces/{workspaceId}/entities/{entityId}",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      entityId: entityIdSchema,
      entityName: z.string().min(1).max(256).optional(),
      description: z.string().max(2048).optional(),
      componentUpdates: z.record(z.string(), componentUpdateRequestSchema).optional(),
      parentEntityUpdate: z
        .object({
          updateType: z.enum(["UPDATE", "DELETE"]),
          parentEntityId: z.string().min(1).max(128).optional(),
        })
        .optional(),
    }),
    handler: ({ workspaceId, entityId, ...body }, client) =>
      client.updateEntity(workspaceId, entityId, body satisfies UpdateEntityRequest),
  }),
  defineTool({
    name: "DeleteScene",
    description: "Deletes a scene from a workspace.",
    method: "DELETE",
    path: "/workspaces/{workspaceId}/scenes/{sceneId}",
    inputSchema: z.object({ workspaceId: workspaceIdSchema, sceneId: sceneIdSchema }),
    handler: ({ workspaceId, sceneId }, client) => client.deleteScene(workspaceId, sceneId),
  }),
  defineTool({
    name: "GetScene",
    description: "Retrieves information about a scene.",
    method: "GET",
    path: "/workspaces/{workspaceId}/scenes/{sceneId}",
    inputSchema: z.object({ workspaceId: workspaceIdSchema, sceneId: sceneIdSchema }),
    handler: ({ workspaceId, sceneId }, client) => client.getScene(workspaceId, sceneId),
  }),
  defineTool({
    name: "UpdateScene",
    description: "Updates the content location, description, capabilities or metadata of a scene.",
    method: "PUT",
    path: "/workspaces/{workspaceId}/scenes/{sceneId}",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      sceneId: sceneIdSchema,
      contentLocation: z.string().max(256).optional(),
      description: z.string().max(2048).optional(),
      capabilities: z.array(z.string().max(256)).max(50).optional(),
      sceneMetadata: sceneMetadataSchema.optional(),
    }),
    handler: ({ workspaceId, sceneId, ...body }, client) =>
      client.updateScene(workspaceId, sceneId, body satisfies UpdateSceneRequest),
  }),
  defineTool({
    name: "ExecuteQuery",
    description: "Runs a PartiQL-style query against the knowledge graph of entities.",
    method: "POST",
    path: "/queries/execution",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      queryStatement: z.string().min(1).max(1000).describe("The query statement."),
      maxResults: z.number().int().min(1).max(100).optional(),
      nextToken: nextTokenSchema.optional(),
      query: paginationQuerySchema.optional(),
    }),
    handler: ({ query, ...body }, client) =>
      client.executeQuery(body satisfies ExecuteQueryRequest, query),
  }),
  defineTool({
    name: "GetPricingPlan",
    description: "Gets the current pricing plan of the account.",
    method: "GET",
    path: "/pricingplan",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getPricingPlan(),
  }),
  defineTool({
    name: "UpdatePricingPlan",
    description: "Updates the pricing plan of the account.",
    method: "POST",
    path: "/pricingplan",
    inputSchema: z.object({
      pricingMode: z.enum(["BASIC", "STANDARD", "TIERED_BUNDLE"]).describe("The pricing mode."),
      bundleNames: z.array(z.string().min(1).max(256)).min(1).max(10).optional(),
    }),
    handler: (body, client) =>
      client.updatePricingPlan(body satisfies UpdatePricingPlanRequest),
  }),
  defineTool({
    name: "GetPropertyValue",
    description: "Gets the latest property values for a component, component type, entity or workspace.",
    method: "POST",
    path: "/workspaces/{workspaceId}/entity-properties/value",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      componentName: z.string().min(1).max(256).optional(),
      componentTypeId: componentTypeIdSchema.optional(),
      entityId: entityIdSchema.optional(),
      selectedProperties: z.array(z.string().min(1).max(256)).min(1).max(10),
      maxResults: z.number().int().min(0).max(200).optional(),
      nextToken: nextTokenSchema.optional(),
      propertyGroupName: z.string().min(1).max(256).optional(),
      tabularConditions: tabularConditionsSchema.optional(),
      query: paginationQuerySchema.optional(),
    }),
    handler: ({ workspaceId, query, ...body }, client) =>
      client.getPropertyValue(workspaceId, body satisfies GetPropertyValueRequest, query),
  }),
  defineTool({
    name: "GetPropertyValueHistory",
    description: "Retrieves the history of a time series property value.",
    method: "POST",
    path: "/workspaces/{workspaceId}/entity-properties/history",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      entityId: entityIdSchema.optional(),
      componentName: z.string().min(1).max(256).optional(),
      componentTypeId: componentTypeIdSchema.optional(),
      selectedProperties: z.array(z.string().min(1).max(256)).min(1).max(10),
      propertyFilters: z.array(propertyFilterSchema).min(1).max(10).optional(),
      startDateTime: z.string().optional(),
      endDateTime: z.string().optional(),
      interpolation: interpolationSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: z.number().int().min(0).max(200).optional(),
      orderByTime: z.enum(["ASCENDING", "DESCENDING"]).optional(),
      startTime: z.string().min(20).max(35).optional(),
      endTime: z.string().min(20).max(35).optional(),
      query: paginationQuerySchema.optional(),
    }),
    handler: ({ workspaceId, query, ...body }, client) =>
      client.getPropertyValueHistory(
        workspaceId,
        body satisfies GetPropertyValueHistoryRequest,
        query
      ),
  }),
  defineTool({
    name: "GetSyncJob",
    description: "Gets the SyncJob for a sync source, optionally scoped to a workspace.",
    method: "GET",
    path: "/sync-jobs/{syncSource}",
    inputSchema: z.object({
      syncSource: syncSourceSchema,
      workspace: workspaceIdSchema.optional(),
    }),
    handler: ({ syncSource, workspace }, client) => client.getSyncJob(syncSource, { workspace }),
  }),
  defineTool({
    name: "ListComponentTypes",
    description: "Lists all component types in a workspace.",
    method: "POST",
    path: "/workspaces/{workspaceId}/component-types-list",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      filters: z.array(z.record(z.string(), z.unknown())).optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: z.number().int().min(0).max(200).optional(),
      query: paginationQuerySchema.optional(),
    }),
    handler: ({ workspaceId, query, ...body }, client) =>
      client.listComponentTypes(workspaceId, body satisfies ListComponentTypesRequest, query),
  }),
  defineTool({
    name: "ListEntities",
    description: "Lists all entities in a workspace.",
    method: "POST",
    path: "/workspaces/{workspaceId}/entities-list",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      filters: z.array(z.record(z.string(), z.unknown())).optional(),
      maxResults: z.number().int().min(0).max(200).optional(),
      nextToken: nextTokenSchema.optional(),
      query: paginationQuerySchema.optional(),
    }),
    handler: ({ workspaceId, query, ...body }, client) =>
      client.listEntities(workspaceId, body satisfies ListEntitiesRequest, query),
  }),
  defineTool({
    name: "ListScenes",
    description: "Lists all scenes in a workspace.",
    method: "POST",
    path: "/workspaces/{workspaceId}/scenes-list",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      maxResults: z.number().int().min(0).max(200).optional(),
      nextToken: nextTokenSchema.optional(),
      query: paginationQuerySchema.optional(),
    }),
    handler: ({ workspaceId, query, ...body }, client) =>
      client.listScenes(workspaceId, body satisfies ListScenesRequest, query),
  }),
  defineTool({
    name: "ListSyncJobs",
    description: "Lists all SyncJobs in a workspace.",
    method: "POST",
    path: "/workspaces/{workspaceId}/sync-jobs-list",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      maxResults: z.number().int().min(0).max(200).optional(),
      nextToken: nextTokenSchema.optional(),
      query: paginationQuerySchema.optional(),
    }),
    handler: ({ workspaceId, query, ...body }, client) =>
      client.listSyncJobs(workspaceId, body satisfies ListSyncJobsRequest, query),
  }),
  defineTool({
    name: "ListSyncResources",
    description: "Lists the sync resources of a SyncJob.",
    method: "POST",
    path: "/workspaces/{workspaceId}/sync-jobs/{syncSource}/resources-list",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      syncSource: syncSourceSchema,
      filters: z.array(z.record(z.string(), z.unknown())).optional(),
      maxResults: z.number().int().min(0).max(200).optional(),
      nextToken: nextTokenSchema.optional(),
      query: paginationQuerySchema.optional(),
    }),
    handler: ({ workspaceId, syncSource, query, ...body }, client) =>
      client.listSyncResources(
        workspaceId,
        syncSource,
        body satisfies ListSyncResourcesRequest,
        query
      ),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags associated with a resource.",
    method: "POST",
    path: "/tags-list",
    inputSchema: z.object({
      resourceARN: arnSchema,
      maxResults: z.number().int().min(0).max(200).optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (body, client) =>
      client.listTagsForResource(body satisfies ListTagsForResourceRequest),
  }),
  defineTool({
    name: "ListWorkspaces",
    description: "Retrieves information about workspaces in the current account.",
    method: "POST",
    path: "/workspaces-list",
    inputSchema: z.object({
      maxResults: z.number().int().min(0).max(200).optional(),
      nextToken: nextTokenSchema.optional(),
      query: paginationQuerySchema.optional(),
    }),
    handler: ({ query, ...body }, client) =>
      client.listWorkspaces(body satisfies ListWorkspacesRequest, query),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to a TwinMaker resource.",
    method: "POST",
    path: "/tags",
    inputSchema: z.object({ resourceARN: arnSchema, tags: tagMapSchema }),
    handler: (body, client) => client.tagResource(body satisfies TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a TwinMaker resource.",
    method: "DELETE",
    path: "/tags#resourceARN&tagKeys",
    inputSchema: z.object({
      resourceARN: arnSchema,
      tagKeys: z.array(z.string().min(1).max(128)).max(50).describe("The tag keys to remove."),
    }),
    handler: ({ resourceARN, tagKeys }, client) => client.untagResource({ resourceARN, tagKeys }),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: TwinMakerClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
