import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type FeedbackPayload } from "./client";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Opendatasoft Explore API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-opendatasoft.com-2.1.0-swagger";
const SERVER_VERSION = "2.1.0";

const strOrList = z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]);
const sourceSchema = z.enum(["catalog", "opendatasoft", "monitoring"]).default("catalog");

const querySchema = z
  .object({
    select: z.string().optional(),
    where: strOrList.optional(),
    group_by: z.string().optional(),
    sort: strOrList.optional(),
    order_by: strOrList.optional(),
    limit: z.number().int().min(-1).max(100).optional(),
    offset: z.number().int().min(0).optional(),
    search: strOrList.optional(),
    facet: strOrList.optional(),
    refine: strOrList.optional(),
    exclude: strOrList.optional(),
    pretty: z.boolean().optional(),
    timezone: z.string().optional(),
    include_app_metas: z.boolean().optional(),
    delimiter: z.enum([",", ";", "|"]).optional(),
    thumbnail_size: z.string().optional(),
    mime_type: z.string().optional(),
  })
  .strict();

const rootPath = z.object({}).strict();
const slugPath = z.object({ slug: z.string().min(1) }).strict();
const sourcePath = z.object({ source: sourceSchema }).strict();
const datasetPath = z.object({ source: sourceSchema, dataset_id: z.string().min(1) }).strict();
const attachmentPath = z
  .object({ source: sourceSchema, dataset_id: z.string().min(1), attachment_id: z.string().min(1) })
  .strict();
const filePath = z
  .object({ source: sourceSchema, dataset_id: z.string().min(1), file_id: z.string().min(1) })
  .strict();
const recordPath = z
  .object({ source: sourceSchema, dataset_id: z.string().min(1), record_id: z.string().min(1) })
  .strict();
const reusePath = z
  .object({ source: sourceSchema, dataset_id: z.string().min(1), reuse_id: z.string().min(1) })
  .strict();
const snapshotPath = z
  .object({ source: sourceSchema, dataset_id: z.string().min(1), snapshot_id: z.string().min(1) })
  .strict();
const templateTypePath = z
  .object({ source: sourceSchema, metadata_template_type: z.enum(["basic", "interop", "extra"]) })
  .strict();
const templatePath = z
  .object({
    source: sourceSchema,
    metadata_template_type: z.enum(["basic", "interop", "extra"]),
    metadata_template_name: z.string().min(1),
  })
  .strict();

const feedbackSchema = z
  .object({
    path: datasetPath,
    body: z
      .object({
        comment: z.string().optional(),
        newValues: z.record(z.unknown()).optional(),
        recordid: z.string().optional(),
        schema: z.record(z.unknown()).optional(),
      })
      .strict(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const queryOnly = z.object({ path: sourcePath, query: querySchema.optional() }).strict();
const datasetQuery = z.object({ path: datasetPath, query: querySchema.optional() }).strict();

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 *
 * Every tool mirrors one OpenAPI operation of the Opendatasoft Explore API v2.
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    defineTool({
      name: "get_root",
      description: "API entry point returning links to the catalog and opendatasoft sources (GET /).",
      method: "GET",
      path: "/",
      operationId: "getRoot",
      inputSchema: z.object({ query: querySchema.optional() }).strict(),
      execute: (input: { query?: z.infer<typeof querySchema> }) => client.getRoot(input.query ?? {}),
    }),
    defineTool({
      name: "get_pages",
      description: "List every page of this portal, each with its endpoint (GET /pages).",
      method: "GET",
      path: "/pages",
      operationId: "getPages",
      inputSchema: z.object({ query: querySchema.optional() }).strict(),
      execute: (input: { query?: z.infer<typeof querySchema> }) => client.getPages(input.query ?? {}),
    }),
    defineTool({
      name: "get_page",
      description: "Metadata of a single portal page identified by its slug (GET /pages/{slug}).",
      method: "GET",
      path: "/pages/{slug}",
      operationId: "getPage",
      inputSchema: z.object({ path: slugPath, query: querySchema.optional() }).strict(),
      execute: (input: { path: { slug: string }; query?: z.infer<typeof querySchema> }) =>
        client.getPage(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_source",
      description: "Entry points of a source: links to its datasets and metadata (GET /{source}).",
      method: "GET",
      path: "/{source}",
      operationId: "getSource",
      inputSchema: queryOnly,
      execute: (input: z.infer<typeof queryOnly>) => client.getSource(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "aggregate_datasets",
      description: "Deprecated catalog aggregation endpoint returning aggregation results (GET /{source}/aggregates).",
      method: "GET",
      path: "/{source}/aggregates",
      operationId: "aggregateDatasets",
      inputSchema: queryOnly,
      execute: (input: z.infer<typeof queryOnly>) => client.aggregateDatasets(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_datasets",
      description: "Paginated list of available datasets with their endpoints (GET /{source}/datasets).",
      method: "GET",
      path: "/{source}/datasets",
      operationId: "getDatasets",
      inputSchema: queryOnly,
      execute: (input: z.infer<typeof queryOnly>) => client.getDatasets(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_dataset",
      description: "Endpoints and metadata for one dataset (GET /{source}/datasets/{dataset_id}).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}",
      operationId: "getDataset",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.getDataset(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "aggregate_records",
      description: "Deprecated record aggregation endpoint (GET /{source}/datasets/{dataset_id}/aggregates).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/aggregates",
      operationId: "aggregateRecords",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.aggregateRecords(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_dataset_attachments",
      description: "List all available attachments of a dataset (GET .../attachments).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/attachments",
      operationId: "getDatasetAttachements",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.getDatasetAttachements(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "download_dataset_attachment",
      description: "Download one attachment of a dataset (GET .../attachments/{attachment_id}).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/attachments/{attachment_id}",
      operationId: "downloadDatasetAttachement",
      inputSchema: z.object({ path: attachmentPath, query: querySchema.optional() }).strict(),
      execute: (input: { path: z.infer<typeof attachmentPath>; query?: z.infer<typeof querySchema> }) =>
        client.downloadDatasetAttachement(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_records_csv",
      description: "Export dataset records as CSV, with an optional delimiter (GET .../exports/csv).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/exports/csv",
      operationId: "exportRecordsCSV",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.exportRecordsCSV(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_records_geojson",
      description: "Export dataset records as GeoJSON (GET .../exports/geojson).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/exports/geojson",
      operationId: "exportRecordsGEOJSON",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.exportRecordsGEOJSON(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_records_ical",
      description: "Export dataset records as ICAL (GET .../exports/ical).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/exports/ical",
      operationId: "exportRecordsICAL",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.exportRecordsICAL(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_records_json",
      description: "Export dataset records as JSON (GET .../exports/json).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/exports/json",
      operationId: "exportRecordsJSON",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.exportRecordsJSON(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_records_ov2",
      description: "Export dataset records as OV2 (GET .../exports/ov2).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/exports/ov2",
      operationId: "exportRecordsOV2",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.exportRecordsOV2(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_records_shp",
      description: "Export dataset records as an Esri shapefile archive (GET .../exports/shp).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/exports/shp",
      operationId: "exportRecordsSHP",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.exportRecordsSHP(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_records_xls",
      description: "Export dataset records as XLS (GET .../exports/xls).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/exports/xls",
      operationId: "exportRecordsXLS",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.exportRecordsXLS(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_records_facets",
      description: "Enumerate facet values for dataset records (GET .../facets).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/facets",
      operationId: "getRecordsFacets",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.getRecordsFacets(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "send_dataset_feedback",
      description: "Create a feedback entry on a record of a dataset (PUT .../feedback).",
      method: "PUT",
      path: "/{source}/datasets/{dataset_id}/feedback",
      operationId: "sendDatasetFeedback",
      inputSchema: feedbackSchema,
      execute: (input: z.infer<typeof feedbackSchema>) =>
        client.sendDatasetFeedback(input.path, input.body as FeedbackPayload),
    }),
    defineTool({
      name: "get_dataset_file",
      description: "Download a dataset file, optionally as a thumbnail (GET .../files/{file_id}).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/files/{file_id}",
      operationId: "getDatasetFile",
      inputSchema: z.object({ path: filePath, query: querySchema.optional() }).strict(),
      execute: (input: { path: z.infer<typeof filePath>; query?: z.infer<typeof querySchema> }) =>
        client.getDatasetFile(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_records",
      description: "Search the records of a dataset with where/search/facet filters (GET .../records).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/records",
      operationId: "getRecords",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.getRecords(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_record",
      description: "Retrieve a single record by its ID (GET .../records/{record_id}).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/records/{record_id}",
      operationId: "getRecord",
      inputSchema: z.object({ path: recordPath, query: querySchema.optional() }).strict(),
      execute: (input: { path: z.infer<typeof recordPath>; query?: z.infer<typeof querySchema> }) =>
        client.getRecord(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_dataset_reuses",
      description: "Paginated list of reuses of a dataset (GET .../reuses).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/reuses",
      operationId: "getDatasetReuses",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.getDatasetReuses(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_dataset_reuse",
      description: "Retrieve one reuse of a dataset by its ID (GET .../reuses/{reuse_id}).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/reuses/{reuse_id}",
      operationId: "getDatasetReuse",
      inputSchema: z.object({ path: reusePath, query: querySchema.optional() }).strict(),
      execute: (input: { path: z.infer<typeof reusePath>; query?: z.infer<typeof querySchema> }) =>
        client.getDatasetReuse(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_dataset_snapshots",
      description: "List all snapshots of a dataset (GET .../snapshots).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/snapshots",
      operationId: "getDatasetSnapshots",
      inputSchema: datasetQuery,
      execute: (input: z.infer<typeof datasetQuery>) => client.getDatasetSnapshots(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "download_dataset_snapshot",
      description: "Download a dataset snapshot as CSV (GET .../snapshots/{snapshot_id}).",
      method: "GET",
      path: "/{source}/datasets/{dataset_id}/snapshots/{snapshot_id}",
      operationId: "downloadDatasetSnapshot",
      inputSchema: z.object({ path: snapshotPath, query: querySchema.optional() }).strict(),
      execute: (input: { path: z.infer<typeof snapshotPath>; query?: z.infer<typeof querySchema> }) =>
        client.downloadDatasetSnapshot(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_datasets_csv",
      description: "Export the catalog as CSV (GET /{source}/exports/csv).",
      method: "GET",
      path: "/{source}/exports/csv",
      operationId: "exportDatasetsCSV",
      inputSchema: queryOnly,
      execute: (input: z.infer<typeof queryOnly>) => client.exportDatasetsCSV(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_datasets_json",
      description: "Export the catalog as JSON (GET /{source}/exports/json).",
      method: "GET",
      path: "/{source}/exports/json",
      operationId: "exportDatasetsJson",
      inputSchema: queryOnly,
      execute: (input: z.infer<typeof queryOnly>) => client.exportDatasetsJson(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_datasets_rdf",
      description: "Export the catalog as RDF/XML (GET /{source}/exports/rdf).",
      method: "GET",
      path: "/{source}/exports/rdf",
      operationId: "exportDatasetsRDF",
      inputSchema: queryOnly,
      execute: (input: z.infer<typeof queryOnly>) => client.exportDatasetsRDF(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_datasets_rss",
      description: "Export the catalog as RSS (GET /{source}/exports/rss).",
      method: "GET",
      path: "/{source}/exports/rss",
      operationId: "exportDatasetsRSS",
      inputSchema: queryOnly,
      execute: (input: z.infer<typeof queryOnly>) => client.exportDatasetsRSS(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_datasets_ttl",
      description: "Export the catalog as Turtle RDF (GET /{source}/exports/ttl).",
      method: "GET",
      path: "/{source}/exports/ttl",
      operationId: "exportDatasetsTTL",
      inputSchema: queryOnly,
      execute: (input: z.infer<typeof queryOnly>) => client.exportDatasetsTTL(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "export_datasets_xls",
      description: "Export the catalog as XLS (GET /{source}/exports/xls).",
      method: "GET",
      path: "/{source}/exports/xls",
      operationId: "exportDatasetsXLS",
      inputSchema: queryOnly,
      execute: (input: z.infer<typeof queryOnly>) => client.exportDatasetsXLS(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_datasets_facets",
      description: "Enumerate facet values for the catalog (GET /{source}/facets).",
      method: "GET",
      path: "/{source}/facets",
      operationId: "getDatasetsFacets",
      inputSchema: queryOnly,
      execute: (input: z.infer<typeof queryOnly>) => client.getDatasetsFacets(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_metadata_templates_types",
      description: "List the available metadata template types (GET /{source}/metadata_templates).",
      method: "GET",
      path: "/{source}/metadata_templates",
      operationId: "getMetadataTemplatesTypes",
      inputSchema: queryOnly,
      execute: (input: z.infer<typeof queryOnly>) => client.getMetadataTemplatesTypes(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_metadata_templates_type",
      description: "List the metadata templates of one type (GET .../metadata_templates/{type}).",
      method: "GET",
      path: "/{source}/metadata_templates/{metadata_template_type}",
      operationId: "getMetadataTemplatesType",
      inputSchema: z.object({ path: templateTypePath, query: querySchema.optional() }).strict(),
      execute: (input: { path: z.infer<typeof templateTypePath>; query?: z.infer<typeof querySchema> }) =>
        client.getMetadataTemplatesType(input.path, input.query ?? {}),
    }),
    defineTool({
      name: "get_metadata_template",
      description: "Retrieve a single metadata template by type and name (GET .../metadata_templates/{type}/{name}).",
      method: "GET",
      path: "/{source}/metadata_templates/{metadata_template_type}/{metadata_template_name}",
      operationId: "getMetadataTemplate",
      inputSchema: z.object({ path: templatePath, query: querySchema.optional() }).strict(),
      execute: (input: { path: z.infer<typeof templatePath>; query?: z.infer<typeof querySchema> }) =>
        client.getMetadataTemplate(input.path, input.query ?? {}),
    }),
  ];
  return tools;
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
