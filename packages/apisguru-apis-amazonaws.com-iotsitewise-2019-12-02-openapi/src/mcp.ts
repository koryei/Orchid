/**
 * Semantic MCP server for the AWS IoT SiteWise API (2019-12-02).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import { IoTSiteWiseClient, type JsonObject } from "./client";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Identifier of an IoT SiteWise resource (asset, model, portal, project, ...). */
const resourceId = (label: string): z.ZodString =>
  z.string().min(36).max(36).regex(UUID_RE).describe(`The ID of the ${label}.`);

/** Idempotency token accepted by mutating operations. */
const clientToken = z
  .string()
  .min(36)
  .max(64)
  .regex(/^\S{36,64}$/)
  .optional()
  .describe("Case-sensitive idempotency token; do not reuse it for a different request.");

/** Pagination token returned by a previous truncated response. */
const nextToken = z
  .string()
  .min(1)
  .max(4096)
  .regex(/^[A-Za-z0-9+/=]+$/)
  .optional()
  .describe("Token for the next set of paginated results.");

/** Pagination page size. */
const maxResults = z
  .number()
  .int()
  .min(1)
  .max(250)
  .optional()
  .describe("Maximum number of results to return for this page (1-250).");

/** Data stream alias of a property or time series. */
const propertyAlias = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("Alias that identifies the property or time series, e.g. /company/windfarm/3/turbine/7/temperature.");

/** Inclusive/exclusive range bound expressed in Unix epoch seconds. */
const timestamp = z
  .string()
  .describe("Point in time as an ISO-8601 date-time string or Unix epoch seconds.");

/** Quality filter for time series data. */
const quality = z.enum(["GOOD", "BAD", "UNCERTAIN"]);

/** Chronological ordering of results. */
const timeOrdering = z.enum(["ASCENDING", "DESCENDING"]);

/** Aggregating functions supported by the aggregates query. */
const aggregateType = z.enum(["AVERAGE", "COUNT", "MAXIMUM", "MINIMUM", "SUM", "STANDARD_DEVIATION"]);

/** Key/value metadata attached to a resource. */
const tagMap = z
  .record(z.string(), z.string().max(256))
  .describe("Key/value tags to attach to the resource (maximum 50 pairs).");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: IoTSiteWiseClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: IoTSiteWiseClient) => Promise<unknown>;
}

let sharedClient: IoTSiteWiseClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): IoTSiteWiseClient {
  if (sharedClient === null) {
    sharedClient = new IoTSiteWiseClient();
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
    handler: (input: unknown, client?: IoTSiteWiseClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/**
 * Every MCP tool exposed by this server, one per OpenAPI operation.
 *
 * AWS request bodies carry many optional service-specific fields. Documented
 * required fields are validated strictly; additional documented fields are
 * forwarded unchanged so no valid request is rejected.
 */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateAssets",
    description: "Associates a child asset with a parent asset through a hierarchy of the parent's model.",
    method: "POST",
    path: "/assets/{assetId}/associate",
    inputSchema: z.object({
      assetId: resourceId("parent asset"),
      hierarchyId: resourceId("hierarchy"),
      childAssetId: resourceId("child asset"),
      clientToken,
    }),
    handler: (input, client) => client.associateAssets(input),
  }),
  defineTool({
    name: "AssociateTimeSeriesToAssetProperty",
    description: "Associates a time series (data stream) with an asset property.",
    method: "POST",
    path: "/timeseries/associate/#alias&assetId&propertyId",
    inputSchema: z.object({
      alias: z.string().min(1).describe("The alias that identifies the time series."),
      assetId: resourceId("asset"),
      propertyId: resourceId("asset property"),
      clientToken,
    }),
    handler: (input, client) => client.associateTimeSeriesToAssetProperty(input),
  }),
  defineTool({
    name: "BatchAssociateProjectAssets",
    description: "Associates a group of assets with an IoT SiteWise Monitor project.",
    method: "POST",
    path: "/projects/{projectId}/assets/associate",
    inputSchema: z.object({
      projectId: resourceId("project"),
      assetIds: z.array(resourceId("asset")).min(1).max(100).describe("Assets to associate with the project."),
      clientToken,
    }),
    handler: (input, client) => client.batchAssociateProjectAssets(input),
  }),
  defineTool({
    name: "BatchDisassociateProjectAssets",
    description: "Disassociates a group of assets from an IoT SiteWise Monitor project.",
    method: "POST",
    path: "/projects/{projectId}/assets/disassociate",
    inputSchema: z.object({
      projectId: resourceId("project"),
      assetIds: z.array(resourceId("asset")).min(1).max(100).describe("Assets to disassociate from the project."),
      clientToken,
    }),
    handler: (input, client) => client.batchDisassociateProjectAssets(input),
  }),
  defineTool({
    name: "BatchGetAssetPropertyAggregates",
    description: "Gets aggregated values for one or more asset properties (up to 16 entries per request).",
    method: "POST",
    path: "/properties/batch/aggregates",
    inputSchema: z
      .object({
        entries: z
          .array(z.record(z.string(), z.unknown()))
          .min(1)
          .describe("Asset property aggregate entries; each needs entryId, aggregateTypes, resolution, startDate and endDate."),
        nextToken,
        maxResults: z.number().int().min(1).optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.batchGetAssetPropertyAggregates({ ...input }),
  }),
  defineTool({
    name: "BatchGetAssetPropertyValue",
    description: "Gets the current value for one or more asset properties (up to 128 entries per request).",
    method: "POST",
    path: "/properties/batch/latest",
    inputSchema: z
      .object({
        entries: z
          .array(z.record(z.string(), z.unknown()))
          .min(1)
          .describe("Asset property value entries; each needs an entryId and an asset property identifier."),
        nextToken,
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.batchGetAssetPropertyValue({ ...input }),
  }),
  defineTool({
    name: "BatchGetAssetPropertyValueHistory",
    description: "Gets the historical values for one or more asset properties (up to 16 entries per request).",
    method: "POST",
    path: "/properties/batch/history",
    inputSchema: z
      .object({
        entries: z
          .array(z.record(z.string(), z.unknown()))
          .min(1)
          .describe("Asset property historical value entries; each needs an entryId and an asset property identifier."),
        nextToken,
        maxResults: z.number().int().min(1).optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.batchGetAssetPropertyValueHistory({ ...input }),
  }),
  defineTool({
    name: "BatchPutAssetPropertyValue",
    description: "Sends a list of timestamp-quality-value data points to IoT SiteWise (up to 10 entries).",
    method: "POST",
    path: "/properties",
    inputSchema: z
      .object({
        entries: z
          .array(z.record(z.string(), z.unknown()))
          .min(1)
          .describe("Value updates; each needs entryId, propertyValues and an asset property identifier."),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.batchPutAssetPropertyValue({ ...input }),
  }),
  defineTool({
    name: "CreateAccessPolicy",
    description: "Creates an access policy granting an identity access to a portal or project.",
    method: "POST",
    path: "/access-policies",
    inputSchema: z
      .object({
        accessPolicyIdentity: z
          .record(z.string(), z.unknown())
          .describe("Identity that can access the resource: user, group, iamUser or iamRole."),
        accessPolicyResource: z
          .record(z.string(), z.unknown())
          .describe("Monitor resource the policy applies to: portal or project."),
        accessPolicyPermission: z.enum(["ADMINISTRATOR", "VIEWER"]),
        clientToken,
        tags: tagMap.optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.createAccessPolicy({ ...input }),
  }),
  defineTool({
    name: "ListAccessPolicies",
    description: "Lists access policies for an identity or for a portal or project resource.",
    method: "GET",
    path: "/access-policies",
    inputSchema: z.object({
      identityType: z.enum(["USER", "GROUP", "IAM"]).optional().describe("Type of the identity."),
      identityId: z.string().min(1).max(256).optional().describe("ID of the identity."),
      resourceType: z.enum(["PORTAL", "PROJECT"]).optional().describe("Type of the resource."),
      resourceId: resourceId("portal or project").optional(),
      iamArn: z.string().min(1).max(1600).optional().describe("ARN of the IAM user."),
      nextToken,
      maxResults,
    }),
    handler: (input, client) => client.listAccessPolicies({ ...input }),
  }),
  defineTool({
    name: "CreateAsset",
    description: "Creates an asset from an existing asset model.",
    method: "POST",
    path: "/assets",
    inputSchema: z
      .object({
        assetName: z.string().min(1).max(256).describe("Friendly name for the asset."),
        assetModelId: resourceId("asset model"),
        assetDescription: z.string().min(1).max(2048).optional(),
        clientToken,
        tags: tagMap.optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.createAsset({ ...input }),
  }),
  defineTool({
    name: "ListAssets",
    description: "Lists asset summaries, filtered by asset model or restricted to top-level assets.",
    method: "GET",
    path: "/assets",
    inputSchema: z.object({
      nextToken,
      maxResults,
      assetModelId: resourceId("asset model").optional(),
      filter: z.enum(["ALL", "TOP_LEVEL"]).optional().describe("Which assets to include."),
    }),
    handler: (input, client) => client.listAssets({ ...input }),
  }),
  defineTool({
    name: "CreateAssetModel",
    description: "Creates an asset model from property and hierarchy definitions.",
    method: "POST",
    path: "/asset-models",
    inputSchema: z
      .object({
        assetModelName: z.string().min(1).max(256).describe("Unique friendly name for the asset model."),
        assetModelDescription: z.string().min(1).max(2048).optional(),
        assetModelProperties: z.array(z.record(z.string(), z.unknown())).optional(),
        assetModelHierarchies: z.array(z.record(z.string(), z.unknown())).optional(),
        assetModelCompositeModels: z.array(z.record(z.string(), z.unknown())).optional(),
        clientToken,
        tags: tagMap.optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.createAssetModel({ ...input }),
  }),
  defineTool({
    name: "ListAssetModels",
    description: "Lists summaries of all asset models.",
    method: "GET",
    path: "/asset-models",
    inputSchema: z.object({ nextToken, maxResults }),
    handler: (input, client) => client.listAssetModels({ ...input }),
  }),
  defineTool({
    name: "CreateBulkImportJob",
    description: "Defines a job that ingests data from Amazon S3 into IoT SiteWise.",
    method: "POST",
    path: "/jobs",
    inputSchema: z
      .object({
        jobName: z.string().min(1).max(256).describe("Unique name identifying the job request."),
        jobRoleArn: z.string().min(1).max(1600).describe("ARN of the IAM role that lets IoT SiteWise read S3 data."),
        files: z.array(z.record(z.string(), z.unknown())).min(1).describe("S3 objects that contain the data."),
        errorReportLocation: z.record(z.string(), z.unknown()).describe("S3 destination for error reports."),
        jobConfiguration: z.record(z.string(), z.unknown()).describe("Job configuration, e.g. the file format."),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.createBulkImportJob({ ...input }),
  }),
  defineTool({
    name: "ListBulkImportJobs",
    description: "Lists bulk import job requests, optionally filtered by status.",
    method: "GET",
    path: "/jobs",
    inputSchema: z.object({
      nextToken,
      maxResults,
      filter: z
        .enum(["ALL", "PENDING", "RUNNING", "CANCELLED", "FAILED", "COMPLETED_WITH_FAILURES", "COMPLETED"])
        .optional()
        .describe("Status filter for the listed jobs."),
    }),
    handler: (input, client) => client.listBulkImportJobs({ ...input }),
  }),
  defineTool({
    name: "CreateDashboard",
    description: "Creates a dashboard in an IoT SiteWise Monitor project.",
    method: "POST",
    path: "/dashboards",
    inputSchema: z
      .object({
        projectId: resourceId("project"),
        dashboardName: z.string().min(1).max(256).describe("Friendly name for the dashboard."),
        dashboardDefinition: z.string().max(204800).describe("Dashboard definition as a JSON literal."),
        dashboardDescription: z.string().min(1).max(2048).optional(),
        clientToken,
        tags: tagMap.optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.createDashboard({ ...input }),
  }),
  defineTool({
    name: "CreateGateway",
    description: "Creates a gateway that delivers industrial data streams to IoT SiteWise.",
    method: "POST",
    path: "/20200301/gateways",
    inputSchema: z
      .object({
        gatewayName: z.string().min(1).max(256).describe("Unique friendly name for the gateway."),
        gatewayPlatform: z
          .record(z.string(), z.unknown())
          .describe("Platform of the gateway: greengrass or greengrassV2."),
        tags: tagMap.optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.createGateway({ ...input }),
  }),
  defineTool({
    name: "ListGateways",
    description: "Lists gateways.",
    method: "GET",
    path: "/20200301/gateways",
    inputSchema: z.object({ nextToken, maxResults }),
    handler: (input, client) => client.listGateways({ ...input }),
  }),
  defineTool({
    name: "CreatePortal",
    description: "Creates a portal that can contain projects and dashboards.",
    method: "POST",
    path: "/portals",
    inputSchema: z
      .object({
        portalName: z.string().min(1).max(256).describe("Friendly name for the portal."),
        portalContactEmail: z.string().min(1).max(255).describe("Contact email of the administrator."),
        roleArn: z.string().min(1).max(1600).describe("ARN of the service role used by the portal."),
        portalDescription: z.string().min(1).max(2048).optional(),
        portalAuthMode: z.enum(["IAM", "SSO"]).optional(),
        notificationSenderEmail: z.string().min(1).max(255).optional(),
        clientToken,
        tags: tagMap.optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.createPortal({ ...input }),
  }),
  defineTool({
    name: "ListPortals",
    description: "Lists IoT SiteWise Monitor portals.",
    method: "GET",
    path: "/portals",
    inputSchema: z.object({ nextToken, maxResults }),
    handler: (input, client) => client.listPortals({ ...input }),
  }),
  defineTool({
    name: "CreateProject",
    description: "Creates a project in the specified portal.",
    method: "POST",
    path: "/projects",
    inputSchema: z
      .object({
        portalId: resourceId("portal"),
        projectName: z.string().min(1).max(256).describe("Friendly name for the project."),
        projectDescription: z.string().min(1).max(2048).optional(),
        clientToken,
        tags: tagMap.optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.createProject({ ...input }),
  }),
  defineTool({
    name: "DeleteAccessPolicy",
    description: "Deletes an access policy, revoking an identity's access to a Monitor resource.",
    method: "DELETE",
    path: "/access-policies/{accessPolicyId}",
    inputSchema: z.object({ accessPolicyId: resourceId("access policy"), clientToken }),
    handler: (input, client) => client.deleteAccessPolicy(input),
  }),
  defineTool({
    name: "DescribeAccessPolicy",
    description: "Describes an access policy that specifies an identity's access to a portal or project.",
    method: "GET",
    path: "/access-policies/{accessPolicyId}",
    inputSchema: z.object({ accessPolicyId: resourceId("access policy") }),
    handler: (input, client) => client.describeAccessPolicy(input),
  }),
  defineTool({
    name: "UpdateAccessPolicy",
    description: "Updates an existing access policy's identity, resource or permission.",
    method: "PUT",
    path: "/access-policies/{accessPolicyId}",
    inputSchema: z
      .object({
        accessPolicyId: resourceId("access policy"),
        accessPolicyIdentity: z.record(z.string(), z.unknown()).describe("Identity the policy applies to."),
        accessPolicyResource: z.record(z.string(), z.unknown()).describe("Resource the policy applies to."),
        accessPolicyPermission: z.enum(["ADMINISTRATOR", "VIEWER"]),
        clientToken,
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.updateAccessPolicy({ ...input }),
  }),
  defineTool({
    name: "DeleteAsset",
    description: "Deletes an asset; the action cannot be undone.",
    method: "DELETE",
    path: "/assets/{assetId}",
    inputSchema: z.object({ assetId: resourceId("asset"), clientToken }),
    handler: (input, client) => client.deleteAsset(input),
  }),
  defineTool({
    name: "DescribeAsset",
    description: "Retrieves information about an asset.",
    method: "GET",
    path: "/assets/{assetId}",
    inputSchema: z.object({
      assetId: resourceId("asset"),
      excludeProperties: z.boolean().optional().describe("Whether to omit asset properties from the response."),
    }),
    handler: (input, client) => client.describeAsset(input),
  }),
  defineTool({
    name: "UpdateAsset",
    description: "Updates an asset's name and description.",
    method: "PUT",
    path: "/assets/{assetId}",
    inputSchema: z
      .object({
        assetId: resourceId("asset"),
        assetName: z.string().min(1).max(256).describe("New friendly name for the asset."),
        assetDescription: z.string().min(1).max(2048).optional(),
        clientToken,
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.updateAsset({ ...input }),
  }),
  defineTool({
    name: "DeleteAssetModel",
    description: "Deletes an asset model; all assets created from it must be deleted first.",
    method: "DELETE",
    path: "/asset-models/{assetModelId}",
    inputSchema: z.object({ assetModelId: resourceId("asset model"), clientToken }),
    handler: (input, client) => client.deleteAssetModel(input),
  }),
  defineTool({
    name: "DescribeAssetModel",
    description: "Retrieves information about an asset model.",
    method: "GET",
    path: "/asset-models/{assetModelId}",
    inputSchema: z.object({
      assetModelId: resourceId("asset model"),
      excludeProperties: z.boolean().optional().describe("Whether to omit model properties from the response."),
    }),
    handler: (input, client) => client.describeAssetModel(input),
  }),
  defineTool({
    name: "UpdateAssetModel",
    description: "Updates an asset model and every asset created from it, overwriting the existing definition.",
    method: "PUT",
    path: "/asset-models/{assetModelId}",
    inputSchema: z
      .object({
        assetModelId: resourceId("asset model"),
        assetModelName: z.string().min(1).max(256).describe("New unique friendly name for the asset model."),
        assetModelDescription: z.string().min(1).max(2048).optional(),
        assetModelProperties: z.array(z.record(z.string(), z.unknown())).optional(),
        assetModelHierarchies: z.array(z.record(z.string(), z.unknown())).optional(),
        assetModelCompositeModels: z.array(z.record(z.string(), z.unknown())).optional(),
        clientToken,
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.updateAssetModel({ ...input }),
  }),
  defineTool({
    name: "DeleteDashboard",
    description: "Deletes a dashboard from IoT SiteWise Monitor.",
    method: "DELETE",
    path: "/dashboards/{dashboardId}",
    inputSchema: z.object({ dashboardId: resourceId("dashboard"), clientToken }),
    handler: (input, client) => client.deleteDashboard(input),
  }),
  defineTool({
    name: "DescribeDashboard",
    description: "Retrieves information about a dashboard.",
    method: "GET",
    path: "/dashboards/{dashboardId}",
    inputSchema: z.object({ dashboardId: resourceId("dashboard") }),
    handler: (input, client) => client.describeDashboard(input),
  }),
  defineTool({
    name: "UpdateDashboard",
    description: "Updates an IoT SiteWise Monitor dashboard.",
    method: "PUT",
    path: "/dashboards/{dashboardId}",
    inputSchema: z
      .object({
        dashboardId: resourceId("dashboard"),
        dashboardName: z.string().min(1).max(256).describe("New friendly name for the dashboard."),
        dashboardDefinition: z.string().max(204800).describe("New dashboard definition as a JSON literal."),
        dashboardDescription: z.string().min(1).max(2048).optional(),
        clientToken,
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.updateDashboard({ ...input }),
  }),
  defineTool({
    name: "DeleteGateway",
    description: "Deletes a gateway from IoT SiteWise.",
    method: "DELETE",
    path: "/20200301/gateways/{gatewayId}",
    inputSchema: z.object({ gatewayId: resourceId("gateway") }),
    handler: (input, client) => client.deleteGateway(input),
  }),
  defineTool({
    name: "DescribeGateway",
    description: "Retrieves information about a gateway and its capability summaries.",
    method: "GET",
    path: "/20200301/gateways/{gatewayId}",
    inputSchema: z.object({ gatewayId: resourceId("gateway") }),
    handler: (input, client) => client.describeGateway(input),
  }),
  defineTool({
    name: "UpdateGateway",
    description: "Updates a gateway's name.",
    method: "PUT",
    path: "/20200301/gateways/{gatewayId}",
    inputSchema: z.object({
      gatewayId: resourceId("gateway"),
      gatewayName: z.string().min(1).max(256).describe("New unique friendly name for the gateway."),
    }),
    handler: (input, client) => client.updateGateway(input),
  }),
  defineTool({
    name: "DeletePortal",
    description: "Deletes a portal from IoT SiteWise Monitor.",
    method: "DELETE",
    path: "/portals/{portalId}",
    inputSchema: z.object({ portalId: resourceId("portal"), clientToken }),
    handler: (input, client) => client.deletePortal(input),
  }),
  defineTool({
    name: "DescribePortal",
    description: "Retrieves information about a portal.",
    method: "GET",
    path: "/portals/{portalId}",
    inputSchema: z.object({ portalId: resourceId("portal") }),
    handler: (input, client) => client.describePortal(input),
  }),
  defineTool({
    name: "UpdatePortal",
    description: "Updates an IoT SiteWise Monitor portal.",
    method: "PUT",
    path: "/portals/{portalId}",
    inputSchema: z
      .object({
        portalId: resourceId("portal"),
        portalName: z.string().min(1).max(256).describe("New friendly name for the portal."),
        portalContactEmail: z.string().min(1).max(255).describe("Contact email of the administrator."),
        roleArn: z.string().min(1).max(1600).describe("ARN of the service role used by the portal."),
        portalDescription: z.string().min(1).max(2048).optional(),
        notificationSenderEmail: z.string().min(1).max(255).optional(),
        clientToken,
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.updatePortal({ ...input }),
  }),
  defineTool({
    name: "DeleteProject",
    description: "Deletes a project from IoT SiteWise Monitor.",
    method: "DELETE",
    path: "/projects/{projectId}",
    inputSchema: z.object({ projectId: resourceId("project"), clientToken }),
    handler: (input, client) => client.deleteProject(input),
  }),
  defineTool({
    name: "DescribeProject",
    description: "Retrieves information about a project.",
    method: "GET",
    path: "/projects/{projectId}",
    inputSchema: z.object({ projectId: resourceId("project") }),
    handler: (input, client) => client.describeProject(input),
  }),
  defineTool({
    name: "UpdateProject",
    description: "Updates an IoT SiteWise Monitor project.",
    method: "PUT",
    path: "/projects/{projectId}",
    inputSchema: z
      .object({
        projectId: resourceId("project"),
        projectName: z.string().min(1).max(256).describe("New friendly name for the project."),
        projectDescription: z.string().min(1).max(2048).optional(),
        clientToken,
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.updateProject({ ...input }),
  }),
  defineTool({
    name: "DeleteTimeSeries",
    description: "Deletes a time series (data stream), identified by alias or by asset property.",
    method: "POST",
    path: "/timeseries/delete/",
    inputSchema: z.object({
      alias: z.string().min(1).optional().describe("Alias that identifies the time series."),
      assetId: resourceId("asset").optional(),
      propertyId: resourceId("asset property").optional(),
      clientToken,
    }),
    handler: (input, client) => client.deleteTimeSeries(input),
  }),
  defineTool({
    name: "DescribeAssetProperty",
    description: "Retrieves the definition, alias and notification state of one asset property.",
    method: "GET",
    path: "/assets/{assetId}/properties/{propertyId}",
    inputSchema: z.object({ assetId: resourceId("asset"), propertyId: resourceId("asset property") }),
    handler: (input, client) => client.describeAssetProperty(input),
  }),
  defineTool({
    name: "UpdateAssetProperty",
    description: "Updates an asset property's alias, unit and MQTT notification state.",
    method: "PUT",
    path: "/assets/{assetId}/properties/{propertyId}",
    inputSchema: z
      .object({
        assetId: resourceId("asset"),
        propertyId: resourceId("asset property"),
        propertyAlias: z.string().min(1).optional().describe("New alias; omit to remove the current alias."),
        propertyNotificationState: z.enum(["ENABLED", "DISABLED"]).optional(),
        propertyUnit: z.string().min(1).max(256).optional(),
        clientToken,
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.updateAssetProperty({ ...input }),
  }),
  defineTool({
    name: "DescribeBulkImportJob",
    description: "Retrieves information about a bulk import job request.",
    method: "GET",
    path: "/jobs/{jobId}",
    inputSchema: z.object({ jobId: resourceId("bulk import job") }),
    handler: (input, client) => client.describeBulkImportJob(input),
  }),
  defineTool({
    name: "DescribeDefaultEncryptionConfiguration",
    description: "Retrieves the default encryption configuration for the account in the Region.",
    method: "GET",
    path: "/configuration/account/encryption",
    inputSchema: z.object({}),
    handler: (_input, client) => client.describeDefaultEncryptionConfiguration(),
  }),
  defineTool({
    name: "PutDefaultEncryptionConfiguration",
    description: "Sets the default encryption configuration for the account.",
    method: "POST",
    path: "/configuration/account/encryption",
    inputSchema: z
      .object({
        encryptionType: z.enum(["SITEWISE_DEFAULT_ENCRYPTION", "KMS_BASED_ENCRYPTION"]),
        kmsKeyId: z.string().min(1).max(2048).optional().describe("KMS key ID, required for KMS_BASED_ENCRYPTION."),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.putDefaultEncryptionConfiguration({ ...input }),
  }),
  defineTool({
    name: "DescribeGatewayCapabilityConfiguration",
    description: "Retrieves one gateway capability configuration by namespace.",
    method: "GET",
    path: "/20200301/gateways/{gatewayId}/capability/{capabilityNamespace}",
    inputSchema: z.object({
      gatewayId: resourceId("gateway"),
      capabilityNamespace: z
        .string()
        .min(1)
        .max(512)
        .regex(/^[a-zA-Z]+:[a-zA-Z]+:[0-9]+$/)
        .describe("Capability namespace, e.g. iotsitewise:opcuacollector:1."),
    }),
    handler: (input, client) => client.describeGatewayCapabilityConfiguration(input),
  }),
  defineTool({
    name: "DescribeLoggingOptions",
    description: "Retrieves the current IoT SiteWise logging options.",
    method: "GET",
    path: "/logging",
    inputSchema: z.object({}),
    handler: (_input, client) => client.describeLoggingOptions(),
  }),
  defineTool({
    name: "PutLoggingOptions",
    description: "Sets logging options for IoT SiteWise.",
    method: "PUT",
    path: "/logging",
    inputSchema: z
      .object({
        loggingOptions: z.record(z.string(), z.unknown()).describe("Logging options, e.g. { level: \"INFO\" }."),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.putLoggingOptions({ ...input }),
  }),
  defineTool({
    name: "DescribeStorageConfiguration",
    description: "Retrieves the storage configuration for IoT SiteWise.",
    method: "GET",
    path: "/configuration/account/storage",
    inputSchema: z.object({}),
    handler: (_input, client) => client.describeStorageConfiguration(),
  }),
  defineTool({
    name: "PutStorageConfiguration",
    description: "Configures the storage settings, including multi-layer storage and retention.",
    method: "POST",
    path: "/configuration/account/storage",
    inputSchema: z
      .object({
        storageType: z.enum(["SITEWISE_DEFAULT_STORAGE", "MULTI_LAYER_STORAGE"]),
        multiLayerStorage: z.record(z.string(), z.unknown()).optional(),
        disassociatedDataStorage: z.enum(["ENABLED", "DISABLED"]).optional(),
        retentionPeriod: z.record(z.string(), z.unknown()).optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.putStorageConfiguration({ ...input }),
  }),
  defineTool({
    name: "DescribeTimeSeries",
    description: "Retrieves information about a time series, identified by alias or asset property.",
    method: "GET",
    path: "/timeseries/describe/",
    inputSchema: z.object({
      alias: z.string().min(1).optional().describe("Alias that identifies the time series."),
      assetId: resourceId("asset").optional(),
      propertyId: resourceId("asset property").optional(),
    }),
    handler: (input, client) => client.describeTimeSeries(input),
  }),
  defineTool({
    name: "DisassociateAssets",
    description: "Disassociates a child asset from a parent asset through a hierarchy.",
    method: "POST",
    path: "/assets/{assetId}/disassociate",
    inputSchema: z.object({
      assetId: resourceId("parent asset"),
      hierarchyId: resourceId("hierarchy"),
      childAssetId: resourceId("child asset"),
      clientToken,
    }),
    handler: (input, client) => client.disassociateAssets(input),
  }),
  defineTool({
    name: "DisassociateTimeSeriesFromAssetProperty",
    description: "Disassociates a time series (data stream) from an asset property.",
    method: "POST",
    path: "/timeseries/disassociate/#alias&assetId&propertyId",
    inputSchema: z.object({
      alias: z.string().min(1).describe("The alias that identifies the time series."),
      assetId: resourceId("asset"),
      propertyId: resourceId("asset property"),
      clientToken,
    }),
    handler: (input, client) => client.disassociateTimeSeriesFromAssetProperty(input),
  }),
  defineTool({
    name: "GetAssetPropertyAggregates",
    description: "Gets aggregated values (average, min, max, ...) for an asset property over a time range.",
    method: "GET",
    path: "/properties/aggregates#aggregateTypes&resolution&startDate&endDate",
    inputSchema: z
      .object({
        assetId: resourceId("asset").optional(),
        propertyId: resourceId("asset property").optional(),
        propertyAlias,
        aggregateTypes: z.array(aggregateType).min(1).describe("Aggregating functions to apply."),
        resolution: z.string().min(2).max(3).regex(/^(1m|15m|1h|1d)$/).describe("Aggregation interval: 1m, 15m, 1h or 1d."),
        qualities: z.array(quality).min(1).max(1).optional(),
        startDate: timestamp.describe("Exclusive start of the range."),
        endDate: timestamp.describe("Inclusive end of the range."),
        timeOrdering,
        nextToken,
        maxResults: z.number().int().min(1).optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.getAssetPropertyAggregates({ ...input }),
  }),
  defineTool({
    name: "GetAssetPropertyValue",
    description: "Gets an asset property's current value, identified by asset property or alias.",
    method: "GET",
    path: "/properties/latest",
    inputSchema: z.object({
      assetId: resourceId("asset").optional(),
      propertyId: resourceId("asset property").optional(),
      propertyAlias,
    }),
    handler: (input, client) => client.getAssetPropertyValue(input),
  }),
  defineTool({
    name: "GetAssetPropertyValueHistory",
    description: "Gets the history of an asset property's values over an optional time range.",
    method: "GET",
    path: "/properties/history",
    inputSchema: z
      .object({
        assetId: resourceId("asset").optional(),
        propertyId: resourceId("asset property").optional(),
        propertyAlias,
        startDate: timestamp.optional(),
        endDate: timestamp.optional(),
        qualities: z.array(quality).min(1).max(1).optional(),
        timeOrdering,
        nextToken,
        maxResults: z.number().int().min(1).optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.getAssetPropertyValueHistory({ ...input }),
  }),
  defineTool({
    name: "GetInterpolatedAssetPropertyValues",
    description: "Gets interpolated values for an asset property over a time interval within a period.",
    method: "GET",
    path: "/properties/interpolated#startTimeInSeconds&endTimeInSeconds&quality&intervalInSeconds&type",
    inputSchema: z
      .object({
        assetId: resourceId("asset").optional(),
        propertyId: resourceId("asset property").optional(),
        propertyAlias,
        startTimeInSeconds: z.number().int().min(1).describe("Exclusive start of the range, in epoch seconds."),
        startTimeOffsetInNanos: z.number().int().min(0).max(999999999).optional(),
        endTimeInSeconds: z.number().int().min(1).describe("Inclusive end of the range, in epoch seconds."),
        endTimeOffsetInNanos: z.number().int().min(0).max(999999999).optional(),
        quality: quality.describe("Quality filter for the values."),
        intervalInSeconds: z.number().int().min(1).max(320000000).describe("Interpolation interval in seconds."),
        type: z
          .string()
          .min(1)
          .max(256)
          .describe("Interpolation type: LINEAR_INTERPOLATION or LOCF_INTERPOLATION."),
        intervalWindowInSeconds: z.number().int().min(1).max(320000000).optional(),
        nextToken,
        maxResults: z.number().int().min(1).optional(),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.getInterpolatedAssetPropertyValues({ ...input }),
  }),
  defineTool({
    name: "ListAssetModelProperties",
    description: "Lists properties associated with an asset model.",
    method: "GET",
    path: "/asset-models/{assetModelId}/properties",
    inputSchema: z.object({
      assetModelId: resourceId("asset model"),
      nextToken,
      maxResults,
      filter: z.enum(["ALL", "BASE"]).optional().describe("Which properties to include."),
    }),
    handler: (input, client) => client.listAssetModelProperties(input),
  }),
  defineTool({
    name: "ListAssetProperties",
    description: "Lists properties associated with an asset.",
    method: "GET",
    path: "/assets/{assetId}/properties",
    inputSchema: z.object({
      assetId: resourceId("asset"),
      nextToken,
      maxResults,
      filter: z.enum(["ALL", "BASE"]).optional().describe("Which properties to include."),
    }),
    handler: (input, client) => client.listAssetProperties(input),
  }),
  defineTool({
    name: "ListAssetRelationships",
    description: "Lists asset relationships, walking from an asset up to its root asset.",
    method: "GET",
    path: "/assets/{assetId}/assetRelationships#traversalType",
    inputSchema: z.object({
      assetId: resourceId("asset"),
      traversalType: z.enum(["PATH_TO_ROOT"]).describe("Traversal strategy; only PATH_TO_ROOT is supported."),
      nextToken,
      maxResults,
    }),
    handler: (input, client) => client.listAssetRelationships(input),
  }),
  defineTool({
    name: "ListAssociatedAssets",
    description: "Lists child assets of a hierarchy, or the parent asset of an asset.",
    method: "GET",
    path: "/assets/{assetId}/hierarchies",
    inputSchema: z.object({
      assetId: resourceId("asset"),
      hierarchyId: resourceId("hierarchy").optional(),
      traversalDirection: z.enum(["PARENT", "CHILD"]).optional(),
      nextToken,
      maxResults,
    }),
    handler: (input, client) => client.listAssociatedAssets(input),
  }),
  defineTool({
    name: "ListDashboards",
    description: "Lists dashboards of an IoT SiteWise Monitor project.",
    method: "GET",
    path: "/dashboards#projectId",
    inputSchema: z.object({ projectId: resourceId("project"), nextToken, maxResults }),
    handler: (input, client) => client.listDashboards(input),
  }),
  defineTool({
    name: "ListProjectAssets",
    description: "Lists assets associated with an IoT SiteWise Monitor project.",
    method: "GET",
    path: "/projects/{projectId}/assets",
    inputSchema: z.object({ projectId: resourceId("project"), nextToken, maxResults }),
    handler: (input, client) => client.listProjectAssets(input),
  }),
  defineTool({
    name: "ListProjects",
    description: "Lists projects of an IoT SiteWise Monitor portal.",
    method: "GET",
    path: "/projects#portalId",
    inputSchema: z.object({ portalId: resourceId("portal"), nextToken, maxResults }),
    handler: (input, client) => client.listProjects(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags of an IoT SiteWise resource.",
    method: "GET",
    path: "/tags#resourceArn",
    inputSchema: z.object({
      resourceArn: z.string().min(1).max(1011).describe("ARN of the resource."),
    }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to an IoT SiteWise resource, updating existing tag values.",
    method: "POST",
    path: "/tags#resourceArn",
    inputSchema: z.object({
      resourceArn: z.string().min(1).max(1011).describe("ARN of the resource to tag."),
      tags: z.record(z.string(), z.string()).describe("Tags to add, up to 50 key/value pairs."),
    }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "ListTimeSeries",
    description: "Lists time series (data streams), optionally filtered by asset, alias prefix or type.",
    method: "GET",
    path: "/timeseries/",
    inputSchema: z.object({
      nextToken,
      maxResults,
      assetId: resourceId("asset").optional(),
      aliasPrefix: z.string().min(1).optional().describe("Alias prefix of the time series."),
      timeSeriesType: z.enum(["ASSOCIATED", "DISASSOCIATED"]).optional(),
    }),
    handler: (input, client) => client.listTimeSeries({ ...input }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from an IoT SiteWise resource.",
    method: "DELETE",
    path: "/tags#resourceArn&tagKeys",
    inputSchema: z.object({
      resourceArn: z.string().min(1).max(1011).describe("ARN of the resource to untag."),
      tagKeys: z.array(z.string()).max(200).describe("Keys of the tags to remove."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateGatewayCapabilityConfiguration",
    description: "Updates an existing gateway capability configuration or defines a new one.",
    method: "POST",
    path: "/20200301/gateways/{gatewayId}/capability",
    inputSchema: z
      .object({
        gatewayId: resourceId("gateway"),
        capabilityNamespace: z
          .string()
          .min(1)
          .max(512)
          .regex(/^[a-zA-Z]+:[a-zA-Z]+:[0-9]+$/)
          .describe("Namespace of the capability configuration, e.g. iotsitewise:opcuacollector:1."),
        capabilityConfiguration: z
          .string()
          .min(1)
          .max(104857600)
          .describe("JSON document defining the capability configuration."),
      })
      .catchall(z.unknown()),
    handler: (input, client) => client.updateGatewayCapabilityConfiguration({ ...input }),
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
  client?: IoTSiteWiseClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
