/**
 * Semantic MCP server for the AWS IoT SiteWise API (2019-12-02).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client. Tool metadata is declared once in a compact table and the
 * method/path pair is derived from the SDK endpoint manifest.
 */
import { z } from "zod";
import { SDK_ENDPOINTS, callOperation, IoTSiteWiseClient, type JsonObject } from "./client";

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

/** Capability namespace of a gateway, e.g. iotsitewise:opcuacollector:1. */
const capabilityNamespace = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[a-zA-Z]+:[a-zA-Z]+:[0-9]+$/)
  .describe("Namespace of the capability configuration, e.g. iotsitewise:opcuacollector:1.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: IoTSiteWiseClient) => Promise<unknown>;
}

/** `[operationId, description, input schema]`. */
type ToolSpec = readonly [string, string, z.ZodTypeAny];

let sharedClient: IoTSiteWiseClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): IoTSiteWiseClient {
  if (sharedClient === null) {
    sharedClient = new IoTSiteWiseClient();
  }
  return sharedClient;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  [
    "AssociateAssets",
    "Associates a child asset with a parent asset through a hierarchy of the parent's model.",
    z.object({
      assetId: resourceId("parent asset"),
      hierarchyId: resourceId("hierarchy"),
      childAssetId: resourceId("child asset"),
      clientToken,
    }),
  ],
  [
    "AssociateTimeSeriesToAssetProperty",
    "Associates a time series (data stream) with an asset property.",
    z.object({
      alias: z.string().min(1).describe("The alias that identifies the time series."),
      assetId: resourceId("asset"),
      propertyId: resourceId("asset property"),
      clientToken,
    }),
  ],
  [
    "BatchAssociateProjectAssets",
    "Associates a group of assets with an IoT SiteWise Monitor project.",
    z.object({
      projectId: resourceId("project"),
      assetIds: z.array(resourceId("asset")).min(1).max(100).describe("Assets to associate with the project."),
      clientToken,
    }),
  ],
  [
    "BatchDisassociateProjectAssets",
    "Disassociates a group of assets from an IoT SiteWise Monitor project.",
    z.object({
      projectId: resourceId("project"),
      assetIds: z.array(resourceId("asset")).min(1).max(100).describe("Assets to disassociate from the project."),
      clientToken,
    }),
  ],
  [
    "BatchGetAssetPropertyAggregates",
    "Gets aggregated values for one or more asset properties (up to 16 entries per request).",
    z
      .object({
        entries: z
          .array(z.record(z.string(), z.unknown()))
          .min(1)
          .describe(
            "Asset property aggregate entries; each needs entryId, aggregateTypes, resolution, startDate and endDate."
          ),
        nextToken,
        maxResults: z.number().int().min(1).optional(),
      })
      .catchall(z.unknown()),
  ],
  [
    "BatchGetAssetPropertyValue",
    "Gets the current value for one or more asset properties (up to 128 entries per request).",
    z
      .object({
        entries: z
          .array(z.record(z.string(), z.unknown()))
          .min(1)
          .describe("Asset property value entries; each needs an entryId and an asset property identifier."),
        nextToken,
      })
      .catchall(z.unknown()),
  ],
  [
    "BatchGetAssetPropertyValueHistory",
    "Gets the historical values for one or more asset properties (up to 16 entries per request).",
    z
      .object({
        entries: z
          .array(z.record(z.string(), z.unknown()))
          .min(1)
          .describe(
            "Asset property historical value entries; each needs an entryId and an asset property identifier."
          ),
        nextToken,
        maxResults: z.number().int().min(1).optional(),
      })
      .catchall(z.unknown()),
  ],
  [
    "BatchPutAssetPropertyValue",
    "Sends a list of timestamp-quality-value data points to IoT SiteWise (up to 10 entries).",
    z
      .object({
        entries: z
          .array(z.record(z.string(), z.unknown()))
          .min(1)
          .describe("Value updates; each needs entryId, propertyValues and an asset property identifier."),
      })
      .catchall(z.unknown()),
  ],
  [
    "CreateAccessPolicy",
    "Creates an access policy granting an identity access to a portal or project.",
    z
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
  ],
  [
    "ListAccessPolicies",
    "Lists access policies for an identity or for a portal or project resource.",
    z.object({
      identityType: z.enum(["USER", "GROUP", "IAM"]).optional().describe("Type of the identity."),
      identityId: z.string().min(1).max(256).optional().describe("ID of the identity."),
      resourceType: z.enum(["PORTAL", "PROJECT"]).optional().describe("Type of the resource."),
      resourceId: resourceId("portal or project").optional(),
      iamArn: z.string().min(1).max(1600).optional().describe("ARN of the IAM user."),
      nextToken,
      maxResults,
    }),
  ],
  [
    "CreateAsset",
    "Creates an asset from an existing asset model.",
    z
      .object({
        assetName: z.string().min(1).max(256).describe("Friendly name for the asset."),
        assetModelId: resourceId("asset model"),
        assetDescription: z.string().min(1).max(2048).optional(),
        clientToken,
        tags: tagMap.optional(),
      })
      .catchall(z.unknown()),
  ],
  [
    "ListAssets",
    "Lists asset summaries, filtered by asset model or restricted to top-level assets.",
    z.object({
      nextToken,
      maxResults,
      assetModelId: resourceId("asset model").optional(),
      filter: z.enum(["ALL", "TOP_LEVEL"]).optional().describe("Which assets to include."),
    }),
  ],
  [
    "CreateAssetModel",
    "Creates an asset model from property and hierarchy definitions.",
    z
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
  ],
  ["ListAssetModels", "Lists summaries of all asset models.", z.object({ nextToken, maxResults })],
  [
    "CreateBulkImportJob",
    "Defines a job that ingests data from Amazon S3 into IoT SiteWise.",
    z
      .object({
        jobName: z.string().min(1).max(256).describe("Unique name identifying the job request."),
        jobRoleArn: z.string().min(1).max(1600).describe("ARN of the IAM role that lets IoT SiteWise read S3 data."),
        files: z.array(z.record(z.string(), z.unknown())).min(1).describe("S3 objects that contain the data."),
        errorReportLocation: z.record(z.string(), z.unknown()).describe("S3 destination for error reports."),
        jobConfiguration: z.record(z.string(), z.unknown()).describe("Job configuration, e.g. the file format."),
      })
      .catchall(z.unknown()),
  ],
  [
    "ListBulkImportJobs",
    "Lists bulk import job requests, optionally filtered by status.",
    z.object({
      nextToken,
      maxResults,
      filter: z
        .enum(["ALL", "PENDING", "RUNNING", "CANCELLED", "FAILED", "COMPLETED_WITH_FAILURES", "COMPLETED"])
        .optional()
        .describe("Status filter for the listed jobs."),
    }),
  ],
  [
    "CreateDashboard",
    "Creates a dashboard in an IoT SiteWise Monitor project.",
    z
      .object({
        projectId: resourceId("project"),
        dashboardName: z.string().min(1).max(256).describe("Friendly name for the dashboard."),
        dashboardDefinition: z.string().max(204800).describe("Dashboard definition as a JSON literal."),
        dashboardDescription: z.string().min(1).max(2048).optional(),
        clientToken,
        tags: tagMap.optional(),
      })
      .catchall(z.unknown()),
  ],
  [
    "CreateGateway",
    "Creates a gateway that delivers industrial data streams to IoT SiteWise.",
    z
      .object({
        gatewayName: z.string().min(1).max(256).describe("Unique friendly name for the gateway."),
        gatewayPlatform: z
          .record(z.string(), z.unknown())
          .describe("Platform of the gateway: greengrass or greengrassV2."),
        tags: tagMap.optional(),
      })
      .catchall(z.unknown()),
  ],
  ["ListGateways", "Lists gateways.", z.object({ nextToken, maxResults })],
  [
    "CreatePortal",
    "Creates a portal that can contain projects and dashboards.",
    z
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
  ],
  ["ListPortals", "Lists IoT SiteWise Monitor portals.", z.object({ nextToken, maxResults })],
  [
    "CreateProject",
    "Creates a project in the specified portal.",
    z
      .object({
        portalId: resourceId("portal"),
        projectName: z.string().min(1).max(256).describe("Friendly name for the project."),
        projectDescription: z.string().min(1).max(2048).optional(),
        clientToken,
        tags: tagMap.optional(),
      })
      .catchall(z.unknown()),
  ],
  [
    "DeleteAccessPolicy",
    "Deletes an access policy, revoking an identity's access to a Monitor resource.",
    z.object({ accessPolicyId: resourceId("access policy"), clientToken }),
  ],
  [
    "DescribeAccessPolicy",
    "Describes an access policy that specifies an identity's access to a portal or project.",
    z.object({ accessPolicyId: resourceId("access policy") }),
  ],
  [
    "UpdateAccessPolicy",
    "Updates an existing access policy's identity, resource or permission.",
    z
      .object({
        accessPolicyId: resourceId("access policy"),
        accessPolicyIdentity: z.record(z.string(), z.unknown()).describe("Identity the policy applies to."),
        accessPolicyResource: z.record(z.string(), z.unknown()).describe("Resource the policy applies to."),
        accessPolicyPermission: z.enum(["ADMINISTRATOR", "VIEWER"]),
        clientToken,
      })
      .catchall(z.unknown()),
  ],
  [
    "DeleteAsset",
    "Deletes an asset; the action cannot be undone.",
    z.object({ assetId: resourceId("asset"), clientToken }),
  ],
  [
    "DescribeAsset",
    "Retrieves information about an asset.",
    z.object({
      assetId: resourceId("asset"),
      excludeProperties: z.boolean().optional().describe("Whether to omit asset properties from the response."),
    }),
  ],
  [
    "UpdateAsset",
    "Updates an asset's name and description.",
    z
      .object({
        assetId: resourceId("asset"),
        assetName: z.string().min(1).max(256).describe("New friendly name for the asset."),
        assetDescription: z.string().min(1).max(2048).optional(),
        clientToken,
      })
      .catchall(z.unknown()),
  ],
  [
    "DeleteAssetModel",
    "Deletes an asset model; all assets created from it must be deleted first.",
    z.object({ assetModelId: resourceId("asset model"), clientToken }),
  ],
  [
    "DescribeAssetModel",
    "Retrieves information about an asset model.",
    z.object({
      assetModelId: resourceId("asset model"),
      excludeProperties: z.boolean().optional().describe("Whether to omit model properties from the response."),
    }),
  ],
  [
    "UpdateAssetModel",
    "Updates an asset model and every asset created from it, overwriting the existing definition.",
    z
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
  ],
  [
    "DeleteDashboard",
    "Deletes a dashboard from IoT SiteWise Monitor.",
    z.object({ dashboardId: resourceId("dashboard"), clientToken }),
  ],
  [
    "DescribeDashboard",
    "Retrieves information about a dashboard.",
    z.object({ dashboardId: resourceId("dashboard") }),
  ],
  [
    "UpdateDashboard",
    "Updates an IoT SiteWise Monitor dashboard.",
    z
      .object({
        dashboardId: resourceId("dashboard"),
        dashboardName: z.string().min(1).max(256).describe("New friendly name for the dashboard."),
        dashboardDefinition: z.string().max(204800).describe("New dashboard definition as a JSON literal."),
        dashboardDescription: z.string().min(1).max(2048).optional(),
        clientToken,
      })
      .catchall(z.unknown()),
  ],
  ["DeleteGateway", "Deletes a gateway from IoT SiteWise.", z.object({ gatewayId: resourceId("gateway") })],
  [
    "DescribeGateway",
    "Retrieves information about a gateway and its capability summaries.",
    z.object({ gatewayId: resourceId("gateway") }),
  ],
  [
    "UpdateGateway",
    "Updates a gateway's name.",
    z.object({
      gatewayId: resourceId("gateway"),
      gatewayName: z.string().min(1).max(256).describe("New unique friendly name for the gateway."),
    }),
  ],
  [
    "DeletePortal",
    "Deletes a portal from IoT SiteWise Monitor.",
    z.object({ portalId: resourceId("portal"), clientToken }),
  ],
  ["DescribePortal", "Retrieves information about a portal.", z.object({ portalId: resourceId("portal") })],
  [
    "UpdatePortal",
    "Updates an IoT SiteWise Monitor portal.",
    z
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
  ],
  [
    "DeleteProject",
    "Deletes a project from IoT SiteWise Monitor.",
    z.object({ projectId: resourceId("project"), clientToken }),
  ],
  ["DescribeProject", "Retrieves information about a project.", z.object({ projectId: resourceId("project") })],
  [
    "UpdateProject",
    "Updates an IoT SiteWise Monitor project.",
    z
      .object({
        projectId: resourceId("project"),
        projectName: z.string().min(1).max(256).describe("New friendly name for the project."),
        projectDescription: z.string().min(1).max(2048).optional(),
        clientToken,
      })
      .catchall(z.unknown()),
  ],
  [
    "DeleteTimeSeries",
    "Deletes a time series (data stream), identified by alias or by asset property.",
    z.object({
      alias: z.string().min(1).optional().describe("Alias that identifies the time series."),
      assetId: resourceId("asset").optional(),
      propertyId: resourceId("asset property").optional(),
      clientToken,
    }),
  ],
  [
    "DescribeAssetProperty",
    "Retrieves the definition, alias and notification state of one asset property.",
    z.object({ assetId: resourceId("asset"), propertyId: resourceId("asset property") }),
  ],
  [
    "UpdateAssetProperty",
    "Updates an asset property's alias, unit and MQTT notification state.",
    z
      .object({
        assetId: resourceId("asset"),
        propertyId: resourceId("asset property"),
        propertyAlias: z.string().min(1).optional().describe("New alias; omit to remove the current alias."),
        propertyNotificationState: z.enum(["ENABLED", "DISABLED"]).optional(),
        propertyUnit: z.string().min(1).max(256).optional(),
        clientToken,
      })
      .catchall(z.unknown()),
  ],
  [
    "DescribeBulkImportJob",
    "Retrieves information about a bulk import job request.",
    z.object({ jobId: resourceId("bulk import job") }),
  ],
  [
    "DescribeDefaultEncryptionConfiguration",
    "Retrieves the default encryption configuration for the account in the Region.",
    z.object({}),
  ],
  [
    "PutDefaultEncryptionConfiguration",
    "Sets the default encryption configuration for the account.",
    z
      .object({
        encryptionType: z.enum(["SITEWISE_DEFAULT_ENCRYPTION", "KMS_BASED_ENCRYPTION"]),
        kmsKeyId: z.string().min(1).max(2048).optional().describe("KMS key ID, required for KMS_BASED_ENCRYPTION."),
      })
      .catchall(z.unknown()),
  ],
  [
    "DescribeGatewayCapabilityConfiguration",
    "Retrieves one gateway capability configuration by namespace.",
    z.object({ gatewayId: resourceId("gateway"), capabilityNamespace }),
  ],
  ["DescribeLoggingOptions", "Retrieves the current IoT SiteWise logging options.", z.object({})],
  [
    "PutLoggingOptions",
    "Sets logging options for IoT SiteWise.",
    z
      .object({
        loggingOptions: z.record(z.string(), z.unknown()).describe("Logging options, e.g. { level: \"INFO\" }."),
      })
      .catchall(z.unknown()),
  ],
  ["DescribeStorageConfiguration", "Retrieves the storage configuration for IoT SiteWise.", z.object({})],
  [
    "PutStorageConfiguration",
    "Configures the storage settings, including multi-layer storage and retention.",
    z
      .object({
        storageType: z.enum(["SITEWISE_DEFAULT_STORAGE", "MULTI_LAYER_STORAGE"]),
        multiLayerStorage: z.record(z.string(), z.unknown()).optional(),
        disassociatedDataStorage: z.enum(["ENABLED", "DISABLED"]).optional(),
        retentionPeriod: z.record(z.string(), z.unknown()).optional(),
      })
      .catchall(z.unknown()),
  ],
  [
    "DescribeTimeSeries",
    "Retrieves information about a time series, identified by alias or asset property.",
    z.object({
      alias: z.string().min(1).optional().describe("Alias that identifies the time series."),
      assetId: resourceId("asset").optional(),
      propertyId: resourceId("asset property").optional(),
    }),
  ],
  [
    "DisassociateAssets",
    "Disassociates a child asset from a parent asset through a hierarchy.",
    z.object({
      assetId: resourceId("parent asset"),
      hierarchyId: resourceId("hierarchy"),
      childAssetId: resourceId("child asset"),
      clientToken,
    }),
  ],
  [
    "DisassociateTimeSeriesFromAssetProperty",
    "Disassociates a time series (data stream) from an asset property.",
    z.object({
      alias: z.string().min(1).describe("The alias that identifies the time series."),
      assetId: resourceId("asset"),
      propertyId: resourceId("asset property"),
      clientToken,
    }),
  ],
  [
    "GetAssetPropertyAggregates",
    "Gets aggregated values (average, min, max, ...) for an asset property over a time range.",
    z
      .object({
        assetId: resourceId("asset").optional(),
        propertyId: resourceId("asset property").optional(),
        propertyAlias,
        aggregateTypes: z.array(aggregateType).min(1).describe("Aggregating functions to apply."),
        resolution: z
          .string()
          .min(2)
          .max(3)
          .regex(/^(1m|15m|1h|1d)$/)
          .describe("Aggregation interval: 1m, 15m, 1h or 1d."),
        qualities: z.array(quality).min(1).max(1).optional(),
        startDate: timestamp.describe("Exclusive start of the range."),
        endDate: timestamp.describe("Inclusive end of the range."),
        timeOrdering,
        nextToken,
        maxResults: z.number().int().min(1).optional(),
      })
      .catchall(z.unknown()),
  ],
  [
    "GetAssetPropertyValue",
    "Gets an asset property's current value, identified by asset property or alias.",
    z.object({
      assetId: resourceId("asset").optional(),
      propertyId: resourceId("asset property").optional(),
      propertyAlias,
    }),
  ],
  [
    "GetAssetPropertyValueHistory",
    "Gets the history of an asset property's values over an optional time range.",
    z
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
  ],
  [
    "GetInterpolatedAssetPropertyValues",
    "Gets interpolated values for an asset property over a time interval within a period.",
    z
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
  ],
  [
    "ListAssetModelProperties",
    "Lists properties associated with an asset model.",
    z.object({
      assetModelId: resourceId("asset model"),
      nextToken,
      maxResults,
      filter: z.enum(["ALL", "BASE"]).optional().describe("Which properties to include."),
    }),
  ],
  [
    "ListAssetProperties",
    "Lists properties associated with an asset.",
    z.object({
      assetId: resourceId("asset"),
      nextToken,
      maxResults,
      filter: z.enum(["ALL", "BASE"]).optional().describe("Which properties to include."),
    }),
  ],
  [
    "ListAssetRelationships",
    "Lists asset relationships, walking from an asset up to its root asset.",
    z.object({
      assetId: resourceId("asset"),
      traversalType: z.enum(["PATH_TO_ROOT"]).describe("Traversal strategy; only PATH_TO_ROOT is supported."),
      nextToken,
      maxResults,
    }),
  ],
  [
    "ListAssociatedAssets",
    "Lists child assets of a hierarchy, or the parent asset of an asset.",
    z.object({
      assetId: resourceId("asset"),
      hierarchyId: resourceId("hierarchy").optional(),
      traversalDirection: z.enum(["PARENT", "CHILD"]).optional(),
      nextToken,
      maxResults,
    }),
  ],
  [
    "ListDashboards",
    "Lists dashboards of an IoT SiteWise Monitor project.",
    z.object({ projectId: resourceId("project"), nextToken, maxResults }),
  ],
  [
    "ListProjectAssets",
    "Lists assets associated with an IoT SiteWise Monitor project.",
    z.object({ projectId: resourceId("project"), nextToken, maxResults }),
  ],
  [
    "ListProjects",
    "Lists projects of an IoT SiteWise Monitor portal.",
    z.object({ portalId: resourceId("portal"), nextToken, maxResults }),
  ],
  [
    "ListTagsForResource",
    "Lists the tags of an IoT SiteWise resource.",
    z.object({
      resourceArn: z.string().min(1).max(1011).describe("ARN of the resource."),
    }),
  ],
  [
    "TagResource",
    "Adds tags to an IoT SiteWise resource, updating existing tag values.",
    z.object({
      resourceArn: z.string().min(1).max(1011).describe("ARN of the resource to tag."),
      tags: z.record(z.string(), z.string()).describe("Tags to add, up to 50 key/value pairs."),
    }),
  ],
  [
    "ListTimeSeries",
    "Lists time series (data streams), optionally filtered by asset, alias prefix or type.",
    z.object({
      nextToken,
      maxResults,
      assetId: resourceId("asset").optional(),
      aliasPrefix: z.string().min(1).optional().describe("Alias prefix of the time series."),
      timeSeriesType: z.enum(["ASSOCIATED", "DISASSOCIATED"]).optional(),
    }),
  ],
  [
    "UntagResource",
    "Removes tags from an IoT SiteWise resource.",
    z.object({
      resourceArn: z.string().min(1).max(1011).describe("ARN of the resource to untag."),
      tagKeys: z.array(z.string()).max(200).describe("Keys of the tags to remove."),
    }),
  ],
  [
    "UpdateGatewayCapabilityConfiguration",
    "Updates an existing gateway capability configuration or defines a new one.",
    z
      .object({
        gatewayId: resourceId("gateway"),
        capabilityNamespace,
        capabilityConfiguration: z
          .string()
          .min(1)
          .max(104857600)
          .describe("JSON document defining the capability configuration."),
      })
      .catchall(z.unknown()),
  ],
];

const ROUTE_BY_OPERATION = new Map(SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]));

function toTool([name, description, inputSchema]: ToolSpec): McpTool {
  const route = ROUTE_BY_OPERATION.get(name);
  if (route === undefined) {
    throw new Error(`No SDK endpoint registered for operation ${name}`);
  }
  return {
    name,
    description,
    method: route.method,
    path: route.path,
    inputSchema,
    handler: (input: unknown, client?: IoTSiteWiseClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      return callOperation(client ?? getSharedClient(), name, parsed);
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
export const MCP_TOOLS: McpTool[] = TOOL_SPECS.map(toTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(name: string, input: JsonObject, client?: IoTSiteWiseClient): Promise<unknown> {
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
