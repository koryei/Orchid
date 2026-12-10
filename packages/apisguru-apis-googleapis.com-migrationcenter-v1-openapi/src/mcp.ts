import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Migration Center API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-migrationcenter-v1-openapi";
const SERVER_VERSION = "0.0.1";

const resourceName = z
  .string()
  .min(1)
  .describe("Required. Resource name, e.g. projects/p/locations/l/sources/s");

const bodySchema = z
  .record(z.unknown())
  .describe("Request body sent as JSON, matching the OpenAPI request schema");

const filterParam = z.string().optional().describe("A filter expression (AIP-160)");
const orderByParam = z.string().optional().describe("Field to sort by (AIP-132 ordering)");
const pageSizeParam = z.number().int().optional().describe("Maximum number of results to return");
const pageTokenParam = z.string().optional().describe("A token identifying a page of results");
const requestIdParam = z.string().optional().describe("Optional request ID used for idempotency");

const assetsListSchema = z
  .object({
    parent: resourceName,
    filter: filterParam,
    orderBy: orderByParam,
    pageSize: pageSizeParam,
    pageToken: pageTokenParam,
    view: z.enum(["ASSET_VIEW_UNSPECIFIED", "ASSET_VIEW_BASIC", "ASSET_VIEW_FULL"]).optional().describe("View of the assets."),
  })
  .strict();

const sourcesListSchema = z
  .object({ parent: resourceName, filter: filterParam, orderBy: orderByParam, pageSize: pageSizeParam, pageToken: pageTokenParam })
  .strict();

const groupsListSchema = sourcesListSchema;

const importJobsListSchema = z
  .object({
    parent: resourceName,
    filter: filterParam,
    orderBy: orderByParam,
    pageSize: pageSizeParam,
    pageToken: pageTokenParam,
    view: z
      .enum(["IMPORT_JOB_VIEW_UNSPECIFIED", "IMPORT_JOB_VIEW_BASIC", "IMPORT_JOB_VIEW_FULL"])
      .optional()
      .describe("Level of details of each import job."),
  })
  .strict();

const preferenceSetsListSchema = z
  .object({ parent: resourceName, orderBy: orderByParam, pageSize: pageSizeParam, pageToken: pageTokenParam })
  .strict();

const reportConfigsListSchema = sourcesListSchema;

const reportsListSchema = z
  .object({
    parent: resourceName,
    filter: filterParam,
    orderBy: orderByParam,
    pageSize: pageSizeParam,
    pageToken: pageTokenParam,
    view: z
      .enum(["REPORT_VIEW_UNSPECIFIED", "REPORT_VIEW_BASIC", "REPORT_VIEW_FULL", "REPORT_VIEW_STANDARD"])
      .optional()
      .describe("Determines what information to retrieve for each Report."),
  })
  .strict();

const importDataFilesListSchema = sourcesListSchema;

const errorFramesListSchema = z
  .object({
    parent: resourceName,
    pageSize: pageSizeParam,
    pageToken: pageTokenParam,
    view: z
      .enum(["ERROR_FRAME_VIEW_UNSPECIFIED", "ERROR_FRAME_VIEW_BASIC", "ERROR_FRAME_VIEW_FULL"])
      .optional()
      .describe("View mode controlling the level of details of each error frame."),
  })
  .strict();

const locationsListSchema = z
  .object({ name: resourceName, filter: filterParam, pageSize: pageSizeParam, pageToken: pageTokenParam })
  .strict();

const operationsListSchema = locationsListSchema;

const groupAssetsSchema = z.object({ group: resourceName, body: bodySchema.optional() }).strict();
const nameBodySchema = z.object({ name: resourceName, body: bodySchema.optional() }).strict();
const deleteSourceSchema = z.object({ name: resourceName, requestId: requestIdParam }).strict();

const errorFrameView = z
  .enum(["ERROR_FRAME_VIEW_UNSPECIFIED", "ERROR_FRAME_VIEW_BASIC", "ERROR_FRAME_VIEW_FULL", "REPORT_VIEW_STANDARD"])
  .optional()
  .describe("Optional view mode controlling the level of details for the frame.");

const getErrorFrameSchema = z.object({ name: resourceName, view: errorFrameView }).strict();

const updateSourceSchema = z
  .object({
    name: resourceName,
    body: bodySchema,
    requestId: requestIdParam,
    updateMask: z.string().optional().describe("Required. Field mask of the fields to overwrite."),
  })
  .strict();

const parentBodySchema = z.object({ parent: resourceName, body: bodySchema.optional() }).strict();

const reportFramesSchema = z
  .object({ parent: resourceName, body: bodySchema, source: z.string().optional().describe("Required. Reference to a source.") })
  .strict();

/** Build a create-operation schema with a resource-specific ID field. */
function createSchema<Shape extends z.ZodRawShape>(idShape: Shape) {
  return z.object({ parent: resourceName, body: bodySchema, requestId: requestIdParam, ...idShape }).strict();
}

const groupsCreateSchema = createSchema({
  groupId: z.string().optional().describe("Required. User specified ID for the group."),
});
const importDataFilesCreateSchema = createSchema({
  importDataFileId: z.string().optional().describe("Required. The ID of the new data file."),
});
const importJobsCreateSchema = createSchema({
  importJobId: z.string().optional().describe("Required. ID of the import job."),
});
const preferenceSetsCreateSchema = createSchema({
  preferenceSetId: z.string().optional().describe("Required. User specified ID for the preference set."),
});
const reportConfigsCreateSchema = createSchema({
  reportConfigId: z.string().optional().describe("Required. User specified ID for the report config."),
});
const reportsCreateSchema = createSchema({
  reportId: z.string().optional().describe("Required. User specified id for the report."),
});
const sourcesCreateSchema = createSchema({
  sourceId: z.string().optional().describe("Required. User specified ID for the source."),
});

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "groups_add_assets",
      description: "Adds assets to a group (POST /v1/{group}:addAssets).",
      method: "POST",
      path: "/v1/{group}:addAssets",
      operationId: "migrationcenter.projects.locations.groups.addAssets",
      inputSchema: groupAssetsSchema,
      handler: (input) => run(groupAssetsSchema, input, async (p) => client.addAssets(p.group, p.body)),
    },
    {
      name: "groups_remove_assets",
      description: "Removes assets from a group (POST /v1/{group}:removeAssets).",
      method: "POST",
      path: "/v1/{group}:removeAssets",
      operationId: "migrationcenter.projects.locations.groups.removeAssets",
      inputSchema: groupAssetsSchema,
      handler: (input) => run(groupAssetsSchema, input, async (p) => client.removeAssets(p.group, p.body)),
    },
    {
      name: "sources_delete",
      description: "Deletes a source (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "migrationcenter.projects.locations.sources.delete",
      inputSchema: deleteSourceSchema,
      handler: (input) => run(deleteSourceSchema, input, async (p) => client.deleteSource(p.name, { requestId: p.requestId })),
    },
    {
      name: "error_frames_get",
      description: "Gets the details of an error frame (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "migrationcenter.projects.locations.sources.errorFrames.get",
      inputSchema: getErrorFrameSchema,
      handler: (input) => run(getErrorFrameSchema, input, async (p) => client.getErrorFrame(p.name, { view: p.view })),
    },
    {
      name: "sources_update",
      description: "Updates the parameters of a source (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "migrationcenter.projects.locations.sources.patch",
      inputSchema: updateSourceSchema,
      handler: (input) =>
        run(updateSourceSchema, input, async (p) =>
          client.updateSource(p.name, p.body, { requestId: p.requestId, updateMask: p.updateMask })
        ),
    },
    {
      name: "locations_list",
      description: "Lists information about the supported locations (GET /v1/{name}/locations).",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "migrationcenter.projects.locations.list",
      inputSchema: locationsListSchema,
      handler: (input) =>
        run(locationsListSchema, input, async (p) =>
          client.locationsList(p.name, { filter: p.filter, pageSize: p.pageSize, pageToken: p.pageToken })
        ),
    },
    {
      name: "operations_list",
      description: "Lists operations that match a filter (GET /v1/{name}/operations).",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "migrationcenter.projects.locations.operations.list",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (p) =>
          client.operationsList(p.name, { filter: p.filter, pageSize: p.pageSize, pageToken: p.pageToken })
        ),
    },
    {
      name: "operations_cancel",
      description: "Starts asynchronous cancellation of a long-running operation (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "migrationcenter.projects.locations.operations.cancel",
      inputSchema: nameBodySchema,
      handler: (input) => run(nameBodySchema, input, async (p) => client.operationsCancel(p.name, p.body)),
    },
    {
      name: "import_jobs_run",
      description: "Runs an import job (POST /v1/{name}:run).",
      method: "POST",
      path: "/v1/{name}:run",
      operationId: "migrationcenter.projects.locations.importJobs.run",
      inputSchema: nameBodySchema,
      handler: (input) => run(nameBodySchema, input, async (p) => client.runImportJob(p.name, p.body)),
    },
    {
      name: "import_jobs_validate",
      description: "Validates an import job (POST /v1/{name}:validate).",
      method: "POST",
      path: "/v1/{name}:validate",
      operationId: "migrationcenter.projects.locations.importJobs.validate",
      inputSchema: nameBodySchema,
      handler: (input) => run(nameBodySchema, input, async (p) => client.validateImportJob(p.name, p.body)),
    },
    {
      name: "assets_list",
      description: "Lists all the assets in a project and location (GET /v1/{parent}/assets).",
      method: "GET",
      path: "/v1/{parent}/assets",
      operationId: "migrationcenter.projects.locations.assets.list",
      inputSchema: assetsListSchema,
      handler: (input) =>
        run(assetsListSchema, input, async (p) =>
          client.assetsList(p.parent, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            view: p.view,
          })
        ),
    },
    {
      name: "assets_aggregate_values",
      description: "Aggregates the requested fields based on a provided function (POST /v1/{parent}/assets:aggregateValues).",
      method: "POST",
      path: "/v1/{parent}/assets:aggregateValues",
      operationId: "migrationcenter.projects.locations.assets.aggregateValues",
      inputSchema: parentBodySchema,
      handler: (input) => run(parentBodySchema, input, async (p) => client.assetsAggregateValues(p.parent, p.body)),
    },
    {
      name: "assets_batch_delete",
      description: "Deletes a list of assets (POST /v1/{parent}/assets:batchDelete).",
      method: "POST",
      path: "/v1/{parent}/assets:batchDelete",
      operationId: "migrationcenter.projects.locations.assets.batchDelete",
      inputSchema: parentBodySchema,
      handler: (input) => run(parentBodySchema, input, async (p) => client.assetsBatchDelete(p.parent, p.body)),
    },
    {
      name: "assets_batch_update",
      description: "Updates the parameters of a list of assets (POST /v1/{parent}/assets:batchUpdate).",
      method: "POST",
      path: "/v1/{parent}/assets:batchUpdate",
      operationId: "migrationcenter.projects.locations.assets.batchUpdate",
      inputSchema: parentBodySchema,
      handler: (input) => run(parentBodySchema, input, async (p) => client.assetsBatchUpdate(p.parent, p.body)),
    },
    {
      name: "assets_report_frames",
      description: "Reports a set of frames (POST /v1/{parent}/assets:reportAssetFrames).",
      method: "POST",
      path: "/v1/{parent}/assets:reportAssetFrames",
      operationId: "migrationcenter.projects.locations.assets.reportAssetFrames",
      inputSchema: reportFramesSchema,
      handler: (input) =>
        run(reportFramesSchema, input, async (p) => client.assetsReportAssetFrames(p.parent, p.body, { source: p.source })),
    },
    {
      name: "error_frames_list",
      description: "Lists all error frames in a given source and location (GET /v1/{parent}/errorFrames).",
      method: "GET",
      path: "/v1/{parent}/errorFrames",
      operationId: "migrationcenter.projects.locations.sources.errorFrames.list",
      inputSchema: errorFramesListSchema,
      handler: (input) =>
        run(errorFramesListSchema, input, async (p) =>
          client.errorFramesList(p.parent, { pageSize: p.pageSize, pageToken: p.pageToken, view: p.view })
        ),
    },
    {
      name: "groups_list",
      description: "Lists all groups in a project and location (GET /v1/{parent}/groups).",
      method: "GET",
      path: "/v1/{parent}/groups",
      operationId: "migrationcenter.projects.locations.groups.list",
      inputSchema: groupsListSchema,
      handler: (input) =>
        run(groupsListSchema, input, async (p) =>
          client.groupsList(p.parent, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "groups_create",
      description: "Creates a new group in a project and location (POST /v1/{parent}/groups).",
      method: "POST",
      path: "/v1/{parent}/groups",
      operationId: "migrationcenter.projects.locations.groups.create",
      inputSchema: groupsCreateSchema,
      handler: (input) =>
        run(groupsCreateSchema, input, async (p) =>
          client.groupsCreate(p.parent, p.body, { groupId: p.groupId, requestId: p.requestId })
        ),
    },
    {
      name: "import_data_files_list",
      description: "Lists import data files (GET /v1/{parent}/importDataFiles).",
      method: "GET",
      path: "/v1/{parent}/importDataFiles",
      operationId: "migrationcenter.projects.locations.importJobs.importDataFiles.list",
      inputSchema: importDataFilesListSchema,
      handler: (input) =>
        run(importDataFilesListSchema, input, async (p) =>
          client.importDataFilesList(p.parent, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "import_data_files_create",
      description: "Creates an import data file (POST /v1/{parent}/importDataFiles).",
      method: "POST",
      path: "/v1/{parent}/importDataFiles",
      operationId: "migrationcenter.projects.locations.importJobs.importDataFiles.create",
      inputSchema: importDataFilesCreateSchema,
      handler: (input) =>
        run(importDataFilesCreateSchema, input, async (p) =>
          client.importDataFilesCreate(p.parent, p.body, {
            importDataFileId: p.importDataFileId,
            requestId: p.requestId,
          })
        ),
    },
    {
      name: "import_jobs_list",
      description: "Lists all import jobs (GET /v1/{parent}/importJobs).",
      method: "GET",
      path: "/v1/{parent}/importJobs",
      operationId: "migrationcenter.projects.locations.importJobs.list",
      inputSchema: importJobsListSchema,
      handler: (input) =>
        run(importJobsListSchema, input, async (p) =>
          client.importJobsList(p.parent, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            view: p.view,
          })
        ),
    },
    {
      name: "import_jobs_create",
      description: "Creates an import job (POST /v1/{parent}/importJobs).",
      method: "POST",
      path: "/v1/{parent}/importJobs",
      operationId: "migrationcenter.projects.locations.importJobs.create",
      inputSchema: importJobsCreateSchema,
      handler: (input) =>
        run(importJobsCreateSchema, input, async (p) =>
          client.importJobsCreate(p.parent, p.body, { importJobId: p.importJobId, requestId: p.requestId })
        ),
    },
    {
      name: "preference_sets_list",
      description: "Lists all preference sets in a project and location (GET /v1/{parent}/preferenceSets).",
      method: "GET",
      path: "/v1/{parent}/preferenceSets",
      operationId: "migrationcenter.projects.locations.preferenceSets.list",
      inputSchema: preferenceSetsListSchema,
      handler: (input) =>
        run(preferenceSetsListSchema, input, async (p) =>
          client.preferenceSetsList(p.parent, { orderBy: p.orderBy, pageSize: p.pageSize, pageToken: p.pageToken })
        ),
    },
    {
      name: "preference_sets_create",
      description: "Creates a new preference set (POST /v1/{parent}/preferenceSets).",
      method: "POST",
      path: "/v1/{parent}/preferenceSets",
      operationId: "migrationcenter.projects.locations.preferenceSets.create",
      inputSchema: preferenceSetsCreateSchema,
      handler: (input) =>
        run(preferenceSetsCreateSchema, input, async (p) =>
          client.preferenceSetsCreate(p.parent, p.body, {
            preferenceSetId: p.preferenceSetId,
            requestId: p.requestId,
          })
        ),
    },
    {
      name: "report_configs_list",
      description: "Lists report configs in a project and location (GET /v1/{parent}/reportConfigs).",
      method: "GET",
      path: "/v1/{parent}/reportConfigs",
      operationId: "migrationcenter.projects.locations.reportConfigs.list",
      inputSchema: reportConfigsListSchema,
      handler: (input) =>
        run(reportConfigsListSchema, input, async (p) =>
          client.reportConfigsList(p.parent, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "report_configs_create",
      description: "Creates a report configuration (POST /v1/{parent}/reportConfigs).",
      method: "POST",
      path: "/v1/{parent}/reportConfigs",
      operationId: "migrationcenter.projects.locations.reportConfigs.create",
      inputSchema: reportConfigsCreateSchema,
      handler: (input) =>
        run(reportConfigsCreateSchema, input, async (p) =>
          client.reportConfigsCreate(p.parent, p.body, {
            reportConfigId: p.reportConfigId,
            requestId: p.requestId,
          })
        ),
    },
    {
      name: "reports_list",
      description: "Lists Reports in a given ReportConfig (GET /v1/{parent}/reports).",
      method: "GET",
      path: "/v1/{parent}/reports",
      operationId: "migrationcenter.projects.locations.reportConfigs.reports.list",
      inputSchema: reportsListSchema,
      handler: (input) =>
        run(reportsListSchema, input, async (p) =>
          client.reportsList(p.parent, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            view: p.view,
          })
        ),
    },
    {
      name: "reports_create",
      description: "Creates a report (POST /v1/{parent}/reports).",
      method: "POST",
      path: "/v1/{parent}/reports",
      operationId: "migrationcenter.projects.locations.reportConfigs.reports.create",
      inputSchema: reportsCreateSchema,
      handler: (input) =>
        run(reportsCreateSchema, input, async (p) =>
          client.reportsCreate(p.parent, p.body, { reportId: p.reportId, requestId: p.requestId })
        ),
    },
    {
      name: "sources_list",
      description: "Lists all the sources in a project and location (GET /v1/{parent}/sources).",
      method: "GET",
      path: "/v1/{parent}/sources",
      operationId: "migrationcenter.projects.locations.sources.list",
      inputSchema: sourcesListSchema,
      handler: (input) =>
        run(sourcesListSchema, input, async (p) =>
          client.sourcesList(p.parent, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "sources_create",
      description: "Creates a new source in a project and location (POST /v1/{parent}/sources).",
      method: "POST",
      path: "/v1/{parent}/sources",
      operationId: "migrationcenter.projects.locations.sources.create",
      inputSchema: sourcesCreateSchema,
      handler: (input) =>
        run(sourcesCreateSchema, input, async (p) =>
          client.sourcesCreate(p.parent, p.body, { requestId: p.requestId, sourceId: p.sourceId })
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

export type { ClientOptions, JsonObject };
