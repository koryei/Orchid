/**
 * Semantic MCP server for the Google Migration Center API (v1alpha1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MigrationCenterClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type JsonObject,
  type OperationId,
  type OperationParamMap,
} from "./client";

const endpointByOperation = new Map<string, EndpointSpec>(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

function endpointOf(operationId: OperationId): EndpointSpec {
  const endpoint = endpointByOperation.get(operationId);
  if (endpoint === undefined) {
    throw new Error(`No SDK endpoint registered for operation ${operationId}`);
  }
  return endpoint;
}

const requestIdSchema = z
  .string()
  .describe("Optional request ID to make retries idempotent (must be a UUID).");

const assetListSchema = z.object({
  assetIds: z.array(z.string()).describe("Required. A list of asset IDs."),
});

const assetSchema = z.object({
  name: z.string().optional(),
  assignedGroups: z.array(z.string()).optional(),
  attributes: z.record(z.string()).optional(),
  labels: z.record(z.string()).optional(),
  sources: z.array(z.string()).optional(),
  hidden: z.boolean().optional(),
  hideReason: z.string().optional(),
  updateTime: z.string().optional(),
});

const assetFrameSchema = z.object({
  attributes: z.record(z.string()).optional(),
  labels: z.record(z.string()).optional(),
  reportTime: z.string().optional(),
  traceToken: z.string().optional(),
  performanceSamples: z.array(z.object({}).passthrough()).optional(),
});

const groupSchema = z.object({
  name: z.string().optional(),
  displayName: z.string().optional(),
  description: z.string().optional(),
  labels: z.record(z.string()).optional(),
});

const sourceSchema = z.object({
  name: z.string().optional(),
  displayName: z.string().optional(),
  description: z.string().optional(),
  priority: z.number().int().optional(),
  type: z
    .enum([
      "SOURCE_TYPE_UNKNOWN",
      "SOURCE_TYPE_UPLOAD",
      "SOURCE_TYPE_GUEST_OS_SCAN",
      "SOURCE_TYPE_INVENTORY_SCAN",
      "SOURCE_TYPE_CUSTOM",
    ])
    .optional(),
  isManaged: z.boolean().optional(),
});

const importJobSchema = z.object({
  name: z.string().optional(),
  displayName: z.string().optional(),
  assetSource: z.string().optional(),
  labels: z.record(z.string()).optional(),
  inlinePayload: z.object({}).passthrough().optional(),
});

const importDataFileSchema = z.object({
  name: z.string().optional(),
  displayName: z.string().optional(),
  format: z
    .enum([
      "IMPORT_JOB_FORMAT_UNSPECIFIED",
      "IMPORT_JOB_FORMAT_CMDB",
      "IMPORT_JOB_FORMAT_RVTOOLS_XLSX",
      "IMPORT_JOB_FORMAT_RVTOOLS_CSV",
      "IMPORT_JOB_FORMAT_EXPORTED_AWS_CSV",
      "IMPORT_JOB_FORMAT_EXPORTED_AZURE_CSV",
      "IMPORT_JOB_FORMAT_MANUAL_CSV",
    ])
    .optional(),
});

const preferenceSetSchema = z.object({
  name: z.string().optional(),
  displayName: z.string().optional(),
  description: z.string().optional(),
  virtualMachinePreferences: z.object({}).passthrough().optional(),
});

const reportConfigSchema = z.object({
  name: z.string().optional(),
  displayName: z.string().optional(),
  description: z.string().optional(),
  groupPreferencesetAssignments: z
    .array(
      z.object({
        group: z.string().describe("Required. Name of the group."),
        preferenceSet: z.string().describe("Required. Name of the Preference Set."),
      })
    )
    .optional(),
});

const reportSchema = z.object({
  name: z.string().optional(),
  displayName: z.string().optional(),
  description: z.string().optional(),
  type: z.enum(["TYPE_UNSPECIFIED", "TOTAL_COST_OF_OWNERSHIP"]).optional(),
});

const aggregationSchema = z.object({
  field: z.string().optional(),
  count: z.object({}).optional(),
  frequency: z.object({}).optional(),
  histogram: z.object({ lowerBounds: z.array(z.number()).optional() }).optional(),
  sum: z.object({}).optional(),
});

const errorFrameViewSchema = z.enum([
  "ERROR_FRAME_VIEW_UNSPECIFIED",
  "ERROR_FRAME_VIEW_BASIC",
  "ERROR_FRAME_VIEW_FULL",
]);

const assetViewSchema = z.enum([
  "ASSET_VIEW_UNSPECIFIED",
  "ASSET_VIEW_BASIC",
  "ASSET_VIEW_FULL",
  "ASSET_VIEW_STANDARD",
]);

const importJobViewSchema = z.enum([
  "IMPORT_JOB_VIEW_UNSPECIFIED",
  "IMPORT_JOB_VIEW_BASIC",
  "IMPORT_JOB_VIEW_FULL",
]);

const reportViewSchema = z.enum([
  "REPORT_VIEW_UNSPECIFIED",
  "REPORT_VIEW_BASIC",
  "REPORT_VIEW_FULL",
  "REPORT_VIEW_STANDARD",
]);

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MigrationCenterClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly op: OperationId;
  readonly description: string;
  readonly inputSchema: S;
  readonly toParams: (input: z.infer<S>) => Record<string, unknown>;
}

let sharedClient: MigrationCenterClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MigrationCenterClient {
  if (sharedClient === null) {
    sharedClient = new MigrationCenterClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  const endpoint = endpointOf(spec.op);
  return {
    name: spec.op,
    description: spec.description,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown, client?: MigrationCenterClient): Promise<unknown> => {
      const parsed: z.infer<S> = spec.inputSchema.parse(input);
      const active = client ?? getSharedClient();
      const params = spec.toParams(parsed) as unknown as OperationParamMap[OperationId];
      return active.call(spec.op, params);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    op: "migrationcenter.projects.locations.groups.addAssets",
    description: "Adds assets to an asset group.",
    inputSchema: z
      .object({
        group: z.string().min(1).describe("Required. Group reference."),
        allowExisting: z.boolean().optional(),
        assets: assetListSchema.optional(),
        requestId: requestIdSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      group: input.group,
      body: {
        allowExisting: input.allowExisting,
        assets: input.assets,
        requestId: input.requestId,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.groups.removeAssets",
    description: "Removes assets from an asset group.",
    inputSchema: z
      .object({
        group: z.string().min(1).describe("Required. Group reference."),
        allowMissing: z.boolean().optional(),
        assets: assetListSchema.optional(),
        requestId: requestIdSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      group: input.group,
      body: {
        allowMissing: input.allowMissing,
        assets: input.assets,
        requestId: input.requestId,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.sources.delete",
    description: "Deletes a source.",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Required. Name of the resource."),
        requestId: requestIdSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      name: input.name,
      query: { requestId: input.requestId },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.sources.errorFrames.get",
    description: "Gets the details of an error frame.",
    inputSchema: z
      .object({
        name: z
          .string()
          .min(1)
          .describe(
            "Required. The name of the frame to retrieve. Format: projects/{project}/locations/{location}/sources/{source}/errorFrames/{error_frame}"
          ),
        view: z
          .enum([
            "ERROR_FRAME_VIEW_UNSPECIFIED",
            "ERROR_FRAME_VIEW_BASIC",
            "ERROR_FRAME_VIEW_FULL",
            "REPORT_VIEW_STANDARD",
          ])
          .optional(),
      })
      .strict(),
    toParams: (input) => ({ name: input.name, query: { view: input.view } }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.sources.patch",
    description: "Updates the parameters of a source.",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Required. The full name of the source."),
        requestId: requestIdSchema.optional(),
        updateMask: z.string().optional(),
        source: sourceSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      name: input.name,
      query: { requestId: input.requestId, updateMask: input.updateMask },
      body: input.source,
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.list",
    description: "Lists information about the supported locations for this service.",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("The resource that owns the locations collection."),
        filter: z.string().optional(),
        pageSize: z.number().int().min(1).optional(),
        pageToken: z.string().optional(),
      })
      .strict(),
    toParams: (input) => ({
      name: input.name,
      query: {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.operations.list",
    description: "Lists operations that match the specified filter in the request.",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("The name of the operation's parent resource."),
        filter: z.string().optional(),
        pageSize: z.number().int().min(1).optional(),
        pageToken: z.string().optional(),
      })
      .strict(),
    toParams: (input) => ({
      name: input.name,
      query: {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.operations.cancel",
    description: "Starts asynchronous cancellation on a long-running operation.",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("The name of the operation resource to be cancelled."),
      })
      .strict(),
    toParams: (input) => ({ name: input.name, body: {} }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.importJobs.run",
    description: "Runs an import job.",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Required. The name of the import job to run."),
        requestId: requestIdSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      name: input.name,
      body: { requestId: input.requestId },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.importJobs.validate",
    description: "Validates an import job.",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Required. The name of the import job to validate."),
        requestId: requestIdSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      name: input.name,
      body: { requestId: input.requestId },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.assets.list",
    description: "Lists all the assets in a given project and location.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Parent value for `ListAssetsRequest`."),
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: z.number().int().min(1).optional(),
        pageToken: z.string().optional(),
        showHidden: z.boolean().optional(),
        view: assetViewSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        showHidden: input.showHidden,
        view: input.view,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.assets.aggregateValues",
    description: "Aggregates the requested fields based on provided function.",
    inputSchema: z
      .object({
        parent: z
          .string()
          .min(1)
          .describe("Required. Parent value for `AggregateAssetsValuesRequest`."),
        aggregations: z.array(aggregationSchema).max(25).optional(),
        filter: z.string().optional(),
        showHidden: z.boolean().optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      body: {
        aggregations: input.aggregations,
        filter: input.filter,
        showHidden: input.showHidden,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.assets.batchDelete",
    description: "Deletes a list of assets.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Parent value for batch asset delete."),
        names: z.array(z.string()).optional(),
        allowMissing: z.boolean().optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      body: { names: input.names, allowMissing: input.allowMissing },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.assets.batchUpdate",
    description: "Updates the parameters of a list of assets.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Parent value for batch asset update."),
        requests: z
          .array(
            z.object({
              asset: assetSchema.optional(),
              requestId: z.string().optional(),
              updateMask: z.string().optional(),
            })
          )
          .optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      body: { requests: input.requests },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.assets.reportAssetFrames",
    description: "Reports a set of asset frames.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Parent of the resource."),
        source: z.string().min(1).describe("Required. Reference to a source."),
        framesData: z.array(assetFrameSchema).optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: { source: input.source },
      body: { framesData: input.framesData },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.sources.errorFrames.list",
    description: "Lists all error frames in a given source and location.",
    inputSchema: z
      .object({
        parent: z
          .string()
          .min(1)
          .describe("Required. Parent value (the source) for `ListErrorFramesRequest`."),
        pageSize: z.number().int().min(1).optional(),
        pageToken: z.string().optional(),
        view: errorFrameViewSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: {
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.groups.list",
    description: "Lists all groups in a given project and location.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Parent value for `ListGroupsRequest`."),
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: z.number().int().min(1).optional(),
        pageToken: z.string().optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.groups.create",
    description: "Creates a new group in a given project and location.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Value for parent."),
        groupId: z.string().optional(),
        requestId: requestIdSchema.optional(),
        group: groupSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: { groupId: input.groupId, requestId: input.requestId },
      body: input.group,
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.importJobs.importDataFiles.list",
    description: "Lists import data files of an import job.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Name of the parent of the data files."),
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: z.number().int().min(1).max(1000).optional(),
        pageToken: z.string().optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.importJobs.importDataFiles.create",
    description: "Creates an import data file.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Name of the parent of the data file."),
        importDataFileId: z.string().optional(),
        requestId: requestIdSchema.optional(),
        importDataFile: importDataFileSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: { importDataFileId: input.importDataFileId, requestId: input.requestId },
      body: input.importDataFile,
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.importJobs.list",
    description: "Lists all import jobs.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Parent value for `ListImportJobsRequest`."),
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: z.number().int().min(1).optional(),
        pageToken: z.string().optional(),
        view: importJobViewSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.importJobs.create",
    description: "Creates an import job.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Value for parent."),
        importJobId: z.string().optional(),
        requestId: requestIdSchema.optional(),
        importJob: importJobSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: { importJobId: input.importJobId, requestId: input.requestId },
      body: input.importJob,
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.preferenceSets.list",
    description: "Lists all the preference sets in a given project and location.",
    inputSchema: z
      .object({
        parent: z
          .string()
          .min(1)
          .describe("Required. Parent value for `ListPreferenceSetsRequest`."),
        orderBy: z.string().optional(),
        pageSize: z.number().int().min(1).max(1000).optional(),
        pageToken: z.string().optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: {
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.preferenceSets.create",
    description: "Creates a new preference set in a given project and location.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Value for parent."),
        preferenceSetId: z.string().optional(),
        requestId: requestIdSchema.optional(),
        preferenceSet: preferenceSetSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: { preferenceSetId: input.preferenceSetId, requestId: input.requestId },
      body: input.preferenceSet,
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.reportConfigs.list",
    description: "Lists ReportConfigs in a given project and location.",
    inputSchema: z
      .object({
        parent: z
          .string()
          .min(1)
          .describe("Required. Parent value for `ListReportConfigsRequest`."),
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: z.number().int().min(1).optional(),
        pageToken: z.string().optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.reportConfigs.create",
    description: "Creates a report configuration.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Value for parent."),
        reportConfigId: z.string().optional(),
        requestId: requestIdSchema.optional(),
        reportConfig: reportConfigSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: { reportConfigId: input.reportConfigId, requestId: input.requestId },
      body: input.reportConfig,
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.reportConfigs.reports.list",
    description: "Lists Reports in a given ReportConfig.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Parent value for `ListReportsRequest`."),
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: z.number().int().min(1).optional(),
        pageToken: z.string().optional(),
        view: reportViewSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.reportConfigs.reports.create",
    description: "Creates a report.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Value for parent."),
        reportId: z.string().optional(),
        requestId: requestIdSchema.optional(),
        report: reportSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: { reportId: input.reportId, requestId: input.requestId },
      body: input.report,
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.sources.list",
    description: "Lists all the sources in a given project and location.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Parent value for `ListSourcesRequest`."),
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: z.number().int().min(1).optional(),
        pageToken: z.string().optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      },
    }),
  }),
  defineTool({
    op: "migrationcenter.projects.locations.sources.create",
    description: "Creates a new source in a given project and location.",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Required. Value for parent."),
        requestId: requestIdSchema.optional(),
        sourceId: z.string().optional(),
        source: sourceSchema.optional(),
      })
      .strict(),
    toParams: (input) => ({
      parent: input.parent,
      query: { requestId: input.requestId, sourceId: input.sourceId },
      body: input.source,
    }),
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
  client?: MigrationCenterClient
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
