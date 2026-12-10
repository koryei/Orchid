/**
 * Semantic MCP (Model Context Protocol) server surface for the Mux API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link MuxClient}.
 */
import { z } from "zod";
import {
  MuxClient,
  cancelDirectUpload,
  createAsset,
  createAssetPlaybackId,
  createAssetTrack,
  createDirectUpload,
  createLiveStream,
  createLiveStreamPlaybackId,
  createLiveStreamSimulcastTarget,
  createPlaybackRestriction,
  createSigningKey,
  createSpace,
  createSpaceBroadcast,
  createTranscriptionVocabulary,
  createUrlSigningKey,
  deleteAsset,
  deleteAssetPlaybackId,
  deleteAssetTrack,
  deleteLiveStream,
  deleteLiveStreamPlaybackId,
  deleteLiveStreamSimulcastTarget,
  deletePlaybackRestriction,
  deleteSigningKey,
  deleteSpace,
  deleteSpaceBroadcast,
  deleteTranscriptionVocabulary,
  deleteUrlSigningKey,
  disableLiveStream,
  enableLiveStream,
  getAsset,
  getAssetInputInfo,
  getAssetOrLivestreamId,
  getAssetPlaybackId,
  getDirectUpload,
  getIncident,
  getLiveStream,
  getLiveStreamPlaybackId,
  getLiveStreamSimulcastTarget,
  getMetricTimeseriesData,
  getMonitoringBreakdown,
  getMonitoringBreakdownTimeseries,
  getMonitoringHistogramTimeseries,
  getMonitoringTimeseries,
  getOverallValues,
  getPlaybackRestriction,
  getRealtimeBreakdown,
  getRealtimeHistogramTimeseries,
  getRealtimeTimeseries,
  getSigningKey,
  getSpace,
  getSpaceBroadcast,
  getTranscriptionVocabulary,
  getUrlSigningKey,
  getVideoView,
  listAllMetricValues,
  listAssets,
  listBreakdownValues,
  listDeliveryUsage,
  listDimensionValues,
  listDimensions,
  listDirectUploads,
  listErrors,
  listExports,
  listExportsViews,
  listFilterValues,
  listFilters,
  listIncidents,
  listInsights,
  listLiveStreams,
  listMonitoringDimensions,
  listMonitoringMetrics,
  listPlaybackRestrictions,
  listRealtimeDimensions,
  listRealtimeMetrics,
  listRelatedIncidents,
  listSigningKeys,
  listSpaces,
  listTranscriptionVocabularies,
  listUrlSigningKeys,
  listVideoViews,
  resetStreamKey,
  signalLiveStreamComplete,
  startSpaceBroadcast,
  stopSpaceBroadcast,
  updateAsset,
  updateAssetMasterAccess,
  updateAssetMp4Support,
  updateLiveStream,
  updateLiveStreamEmbeddedSubtitles,
  updateLiveStreamGeneratedSubtitles,
  updateReferrerDomainRestriction,
  updateTranscriptionVocabulary,
} from "./client";

/** A single MCP tool exposing one Mux API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: MuxClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: MuxClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: MuxClient): Promise<unknown> => config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const id = (label: string): z.ZodString => z.string().min(1).max(255).describe(label);

const assetId = id("Asset identifier");
const liveStreamId = id("Live stream identifier");
const playbackId = id("Playback ID identifier");
const signingKeyId = id("Signing key identifier");
const spaceId = id("Space identifier");
const broadcastId = id("Broadcast identifier");
const simulcastTargetId = id("Simulcast target identifier");
const transcriptionVocabularyId = id("Transcription vocabulary identifier");
const uploadId = id("Direct upload identifier");
const dimensionId = id("Dimension identifier");
const filterId = id("Filter identifier");
const incidentId = id("Incident identifier");
const metricId = id("Metric identifier");
const monitoringMetricId = id("Monitoring metric identifier");
const monitoringHistogramMetricId = id("Monitoring histogram metric identifier");
const realtimeMetricId = id("Real-time metric identifier");
const realtimeHistogramMetricId = id("Real-time histogram metric identifier");
const videoViewId = id("Video view identifier");
const playbackRestrictionId = id("Playback restriction identifier");
const trackId = id("Track identifier");

const filterList = z
  .array(z.string().min(1))
  .optional()
  .describe("filters[] entries of the form `dimension:value` (prefix `!` to exclude)");

const timeframe = z
  .array(z.string().min(1))
  .optional()
  .describe("timeframe[] as epoch timestamps or a duration string such as `24:hours`");

const orderDirection = z.enum(["asc", "desc"]).optional().describe("Sort order");
const orderBy = z.enum(["negative_impact", "value", "views", "field"]).optional().describe("Value to order results by");
const page = z.number().int().min(1).optional().describe("Page number, offset by `limit` rows");
const limit = z.number().int().min(1).optional().describe("Number of items to include in the response");
const measurement = z.enum(["95th", "median", "avg", "count", "sum"]).optional().describe("Measurement for the metric");

const jsonBody = z.record(z.string(), z.unknown()).describe("JSON request body forwarded verbatim to the API");

const playbackPolicy = z.enum(["public", "signed"]).describe("Playback policy for the created playback ID");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  // Dimensions
  defineTool({
    name: "list_dimensions",
    description: "List all available Mux Data dimensions.",
    method: "GET",
    path: "/data/v1/dimensions",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => listDimensions(client),
  }),
  defineTool({
    name: "list_dimension_values",
    description: "Lists the values for a dimension along with a total count of related views.",
    method: "GET",
    path: "/data/v1/dimensions/{DIMENSION_ID}",
    inputSchema: z.object({ dimension_id: dimensionId, limit, page, filters: filterList, timeframe }).strict(),
    handler: (input, client) =>
      listDimensionValues(client, input.dimension_id, {
        limit: input.limit,
        page: input.page,
        "filters[]": input.filters,
        "timeframe[]": input.timeframe,
      }),
  }),
  // Errors
  defineTool({
    name: "list_errors",
    description: "Returns a list of aggregated playback errors.",
    method: "GET",
    path: "/data/v1/errors",
    inputSchema: z.object({ filters: filterList, timeframe }).strict(),
    handler: (input, client) => listErrors(client, { "filters[]": input.filters, "timeframe[]": input.timeframe }),
  }),
  // Exports
  defineTool({
    name: "list_exports",
    description: "List property video view export links (deprecated; use list_exports_views).",
    method: "GET",
    path: "/data/v1/exports",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => listExports(client),
  }),
  defineTool({
    name: "list_exports_views",
    description: "Lists the available video view exports along with URLs to retrieve them.",
    method: "GET",
    path: "/data/v1/exports/views",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => listExportsViews(client),
  }),
  // Filters
  defineTool({
    name: "list_filters",
    description: "Lists all filters broken out into basic and advanced (deprecated; use list_dimensions).",
    method: "GET",
    path: "/data/v1/filters",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => listFilters(client),
  }),
  defineTool({
    name: "list_filter_values",
    description: "Lists the values for a filter along with a total count of related views.",
    method: "GET",
    path: "/data/v1/filters/{FILTER_ID}",
    inputSchema: z.object({ filter_id: filterId, limit, page, filters: filterList, timeframe }).strict(),
    handler: (input, client) =>
      listFilterValues(client, input.filter_id, {
        limit: input.limit,
        page: input.page,
        "filters[]": input.filters,
        "timeframe[]": input.timeframe,
      }),
  }),
  // Incidents
  defineTool({
    name: "list_incidents",
    description: "Returns a list of Mux Data incidents.",
    method: "GET",
    path: "/data/v1/incidents",
    inputSchema: z
      .object({
        limit,
        page,
        order_by: orderBy,
        order_direction: orderDirection,
        status: z.enum(["open", "closed", "expired"]).optional().describe("Status to filter incidents by"),
        severity: z.enum(["warning", "alert"]).optional().describe("Severity to filter incidents by"),
      })
      .strict(),
    handler: (input, client) =>
      listIncidents(client, {
        limit: input.limit,
        page: input.page,
        order_by: input.order_by,
        order_direction: input.order_direction,
        status: input.status,
        severity: input.severity,
      }),
  }),
  defineTool({
    name: "get_incident",
    description: "Returns the details of a single incident.",
    method: "GET",
    path: "/data/v1/incidents/{INCIDENT_ID}",
    inputSchema: z.object({ incident_id: incidentId }).strict(),
    handler: (input, client) => getIncident(client, input.incident_id),
  }),
  defineTool({
    name: "list_related_incidents",
    description: "Returns all incidents that seem related to a specific incident.",
    method: "GET",
    path: "/data/v1/incidents/{INCIDENT_ID}/related",
    inputSchema: z.object({ incident_id: incidentId, limit, page, order_by: orderBy, order_direction: orderDirection }).strict(),
    handler: (input, client) =>
      listRelatedIncidents(client, input.incident_id, {
        limit: input.limit,
        page: input.page,
        order_by: input.order_by,
        order_direction: input.order_direction,
      }),
  }),
  // Metrics
  defineTool({
    name: "list_all_metric_values",
    description: "List all of the values across every breakdown for a specific metric.",
    method: "GET",
    path: "/data/v1/metrics/comparison",
    inputSchema: z.object({ timeframe, filters: filterList, dimension: z.string().optional(), value: z.string().optional() }).strict(),
    handler: (input, client) =>
      listAllMetricValues(client, {
        "timeframe[]": input.timeframe,
        "filters[]": input.filters,
        dimension: input.dimension,
        value: input.value,
      }),
  }),
  defineTool({
    name: "list_breakdown_values",
    description: "List the breakdown values for a specific metric.",
    method: "GET",
    path: "/data/v1/metrics/{METRIC_ID}/breakdown",
    inputSchema: z
      .object({
        metric_id: metricId,
        group_by: z.string().optional().describe("Breakdown dimension to group results by"),
        measurement,
        filters: filterList,
        limit,
        page,
        order_by: orderBy,
        order_direction: orderDirection,
        timeframe,
      })
      .strict(),
    handler: (input, client) =>
      listBreakdownValues(client, input.metric_id, {
        group_by: input.group_by,
        measurement: input.measurement,
        "filters[]": input.filters,
        limit: input.limit,
        page: input.page,
        order_by: input.order_by,
        order_direction: input.order_direction,
        "timeframe[]": input.timeframe,
      }),
  }),
  defineTool({
    name: "list_insights",
    description: "Returns the worst performing values across breakdowns for a metric.",
    method: "GET",
    path: "/data/v1/metrics/{METRIC_ID}/insights",
    inputSchema: z.object({ metric_id: metricId, measurement, order_direction: orderDirection, timeframe }).strict(),
    handler: (input, client) =>
      listInsights(client, input.metric_id, {
        measurement: input.measurement,
        order_direction: input.order_direction,
        "timeframe[]": input.timeframe,
      }),
  }),
  defineTool({
    name: "get_overall_values",
    description: "Returns the overall value for a metric with global comparison.",
    method: "GET",
    path: "/data/v1/metrics/{METRIC_ID}/overall",
    inputSchema: z.object({ metric_id: metricId, timeframe, filters: filterList, measurement }).strict(),
    handler: (input, client) =>
      getOverallValues(client, input.metric_id, {
        "timeframe[]": input.timeframe,
        "filters[]": input.filters,
        measurement: input.measurement,
      }),
  }),
  defineTool({
    name: "get_metric_timeseries_data",
    description: "Returns timeseries data for a specific metric.",
    method: "GET",
    path: "/data/v1/metrics/{METRIC_ID}/timeseries",
    inputSchema: z
      .object({
        metric_id: metricId,
        timeframe,
        filters: filterList,
        measurement,
        order_direction: orderDirection,
        group_by: z.enum(["minute", "ten_minutes", "hour", "day"]).optional().describe("Time granularity"),
      })
      .strict(),
    handler: (input, client) =>
      getMetricTimeseriesData(client, input.metric_id, {
        "timeframe[]": input.timeframe,
        "filters[]": input.filters,
        measurement: input.measurement,
        order_direction: input.order_direction,
        group_by: input.group_by,
      }),
  }),
  // Monitoring
  defineTool({
    name: "list_monitoring_dimensions",
    description: "Lists available monitoring dimensions.",
    method: "GET",
    path: "/data/v1/monitoring/dimensions",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => listMonitoringDimensions(client),
  }),
  defineTool({
    name: "list_monitoring_metrics",
    description: "Lists available monitoring metrics.",
    method: "GET",
    path: "/data/v1/monitoring/metrics",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => listMonitoringMetrics(client),
  }),
  defineTool({
    name: "get_monitoring_histogram_timeseries",
    description: "Gets histogram timeseries information for a monitoring metric.",
    method: "GET",
    path: "/data/v1/monitoring/metrics/{MONITORING_HISTOGRAM_METRIC_ID}/histogram-timeseries",
    inputSchema: z.object({ monitoring_histogram_metric_id: monitoringHistogramMetricId, filters: filterList }).strict(),
    handler: (input, client) =>
      getMonitoringHistogramTimeseries(client, input.monitoring_histogram_metric_id, { "filters[]": input.filters }),
  }),
  defineTool({
    name: "get_monitoring_breakdown",
    description: "Gets breakdown information for a monitoring dimension and metric.",
    method: "GET",
    path: "/data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown",
    inputSchema: z
      .object({
        monitoring_metric_id: monitoringMetricId,
        dimension: z.string().optional().describe("Dimension the specified value belongs to"),
        timestamp: z.number().int().optional().describe("Unix timestamp to limit results by"),
        filters: filterList,
        order_by: orderBy,
        order_direction: orderDirection,
      })
      .strict(),
    handler: (input, client) =>
      getMonitoringBreakdown(client, input.monitoring_metric_id, {
        dimension: input.dimension,
        timestamp: input.timestamp,
        "filters[]": input.filters,
        order_by: input.order_by,
        order_direction: input.order_direction,
      }),
  }),
  defineTool({
    name: "get_monitoring_breakdown_timeseries",
    description: "Gets timeseries of breakdown information for a monitoring dimension and metric.",
    method: "GET",
    path: "/data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown-timeseries",
    inputSchema: z
      .object({
        monitoring_metric_id: monitoringMetricId,
        dimension: z.string().optional().describe("Dimension the specified value belongs to"),
        timeframe,
        filters: filterList,
        limit,
        order_by: orderBy,
        order_direction: orderDirection,
      })
      .strict(),
    handler: (input, client) =>
      getMonitoringBreakdownTimeseries(client, input.monitoring_metric_id, {
        dimension: input.dimension,
        "timeframe[]": input.timeframe,
        "filters[]": input.filters,
        limit: input.limit,
        order_by: input.order_by,
        order_direction: input.order_direction,
      }),
  }),
  defineTool({
    name: "get_monitoring_timeseries",
    description: "Gets timeseries information for a monitoring metric with concurrent viewers.",
    method: "GET",
    path: "/data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/timeseries",
    inputSchema: z
      .object({
        monitoring_metric_id: monitoringMetricId,
        filters: filterList,
        timestamp: z.number().int().optional().describe("Unix timestamp for the start of the timeseries"),
      })
      .strict(),
    handler: (input, client) =>
      getMonitoringTimeseries(client, input.monitoring_metric_id, { "filters[]": input.filters, timestamp: input.timestamp }),
  }),
  // Real-Time (deprecated)
  defineTool({
    name: "list_realtime_dimensions",
    description: "Lists available real-time dimensions (deprecated).",
    method: "GET",
    path: "/data/v1/realtime/dimensions",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => listRealtimeDimensions(client),
  }),
  defineTool({
    name: "list_realtime_metrics",
    description: "Lists available real-time metrics (deprecated).",
    method: "GET",
    path: "/data/v1/realtime/metrics",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => listRealtimeMetrics(client),
  }),
  defineTool({
    name: "get_realtime_histogram_timeseries",
    description: "Gets histogram timeseries for a real-time metric (deprecated).",
    method: "GET",
    path: "/data/v1/realtime/metrics/{REALTIME_HISTOGRAM_METRIC_ID}/histogram-timeseries",
    inputSchema: z.object({ realtime_histogram_metric_id: realtimeHistogramMetricId, filters: filterList }).strict(),
    handler: (input, client) =>
      getRealtimeHistogramTimeseries(client, input.realtime_histogram_metric_id, { "filters[]": input.filters }),
  }),
  defineTool({
    name: "get_realtime_breakdown",
    description: "Gets breakdown information for a real-time dimension and metric (deprecated).",
    method: "GET",
    path: "/data/v1/realtime/metrics/{REALTIME_METRIC_ID}/breakdown",
    inputSchema: z
      .object({
        realtime_metric_id: realtimeMetricId,
        dimension: z.string().optional().describe("Dimension the specified value belongs to"),
        timestamp: z.number().int().optional().describe("Unix timestamp to limit results by"),
        filters: filterList,
        order_by: orderBy,
        order_direction: orderDirection,
      })
      .strict(),
    handler: (input, client) =>
      getRealtimeBreakdown(client, input.realtime_metric_id, {
        dimension: input.dimension,
        timestamp: input.timestamp,
        "filters[]": input.filters,
        order_by: input.order_by,
        order_direction: input.order_direction,
      }),
  }),
  defineTool({
    name: "get_realtime_timeseries",
    description: "Gets timeseries information for a real-time metric (deprecated).",
    method: "GET",
    path: "/data/v1/realtime/metrics/{REALTIME_METRIC_ID}/timeseries",
    inputSchema: z
      .object({
        realtime_metric_id: realtimeMetricId,
        filters: filterList,
        timestamp: z.number().int().optional().describe("Unix timestamp for the start of the timeseries"),
      })
      .strict(),
    handler: (input, client) =>
      getRealtimeTimeseries(client, input.realtime_metric_id, { "filters[]": input.filters, timestamp: input.timestamp }),
  }),
  // Video Views
  defineTool({
    name: "list_video_views",
    description: "Returns a list of video views which match the filters and timeframe.",
    method: "GET",
    path: "/data/v1/video-views",
    inputSchema: z
      .object({
        limit,
        page,
        viewer_id: z.string().optional().describe("Viewer ID to filter results by"),
        error_id: z.number().int().optional().describe("Filter video views by error ID"),
        order_direction: orderDirection,
        filters: filterList,
        timeframe,
      })
      .strict(),
    handler: (input, client) =>
      listVideoViews(client, {
        limit: input.limit,
        page: input.page,
        viewer_id: input.viewer_id,
        error_id: input.error_id,
        order_direction: input.order_direction,
        "filters[]": input.filters,
        "timeframe[]": input.timeframe,
      }),
  }),
  defineTool({
    name: "get_video_view",
    description: "Returns the details of a single video view.",
    method: "GET",
    path: "/data/v1/video-views/{VIDEO_VIEW_ID}",
    inputSchema: z.object({ video_view_id: videoViewId }).strict(),
    handler: (input, client) => getVideoView(client, input.video_view_id),
  }),
  // System signing keys
  defineTool({
    name: "list_signing_keys",
    description: "Returns a list of system signing keys.",
    method: "GET",
    path: "/system/v1/signing-keys",
    inputSchema: z.object({ limit, page }).strict(),
    handler: (input, client) => listSigningKeys(client, { limit: input.limit, page: input.page }),
  }),
  defineTool({
    name: "create_signing_key",
    description: "Creates a new signing key pair and returns its private key once.",
    method: "POST",
    path: "/system/v1/signing-keys",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => createSigningKey(client),
  }),
  defineTool({
    name: "get_signing_key",
    description: "Retrieves the details of a signing key.",
    method: "GET",
    path: "/system/v1/signing-keys/{SIGNING_KEY_ID}",
    inputSchema: z.object({ signing_key_id: signingKeyId }).strict(),
    handler: (input, client) => getSigningKey(client, input.signing_key_id),
  }),
  defineTool({
    name: "delete_signing_key",
    description: "Deletes an existing signing key, invalidating its signatures.",
    method: "DELETE",
    path: "/system/v1/signing-keys/{SIGNING_KEY_ID}",
    inputSchema: z.object({ signing_key_id: signingKeyId }).strict(),
    handler: (input, client) => deleteSigningKey(client, input.signing_key_id),
  }),
  // Assets
  defineTool({
    name: "list_assets",
    description: "List all Mux assets, optionally filtered by live stream or upload.",
    method: "GET",
    path: "/video/v1/assets",
    inputSchema: z
      .object({
        limit,
        page,
        live_stream_id: z.string().optional().describe("Return only assets for this live stream"),
        upload_id: z.string().optional().describe("Return only the asset created from this direct upload"),
      })
      .strict(),
    handler: (input, client) =>
      listAssets(client, {
        limit: input.limit,
        page: input.page,
        live_stream_id: input.live_stream_id,
        upload_id: input.upload_id,
      }),
  }),
  defineTool({
    name: "create_asset",
    description: "Create a new Mux Video asset from one or more input files.",
    method: "POST",
    path: "/video/v1/assets",
    inputSchema: z.object({ body: jsonBody }).strict(),
    handler: (input, client) => createAsset(client, input.body),
  }),
  defineTool({
    name: "get_asset",
    description: "Retrieves the details of an asset.",
    method: "GET",
    path: "/video/v1/assets/{ASSET_ID}",
    inputSchema: z.object({ asset_id: assetId }).strict(),
    handler: (input, client) => getAsset(client, input.asset_id),
  }),
  defineTool({
    name: "update_asset",
    description: "Updates the passthrough metadata of an asset.",
    method: "PATCH",
    path: "/video/v1/assets/{ASSET_ID}",
    inputSchema: z.object({ asset_id: assetId, body: jsonBody }).strict(),
    handler: (input, client) => updateAsset(client, input.asset_id, input.body),
  }),
  defineTool({
    name: "delete_asset",
    description: "Deletes a video asset and all its data.",
    method: "DELETE",
    path: "/video/v1/assets/{ASSET_ID}",
    inputSchema: z.object({ asset_id: assetId }).strict(),
    handler: (input, client) => deleteAsset(client, input.asset_id),
  }),
  defineTool({
    name: "get_asset_input_info",
    description: "Returns the input objects used to create an asset.",
    method: "GET",
    path: "/video/v1/assets/{ASSET_ID}/input-info",
    inputSchema: z.object({ asset_id: assetId }).strict(),
    handler: (input, client) => getAssetInputInfo(client, input.asset_id),
  }),
  defineTool({
    name: "update_asset_master_access",
    description: "Adds temporary master access to the highest-quality MP4 of an asset.",
    method: "PUT",
    path: "/video/v1/assets/{ASSET_ID}/master-access",
    inputSchema: z.object({ asset_id: assetId, master_access: z.enum(["temporary", "none"]) }).strict(),
    handler: (input, client) => updateAssetMasterAccess(client, input.asset_id, { master_access: input.master_access }),
  }),
  defineTool({
    name: "update_asset_mp4_support",
    description: "Adds or removes mp4 support for an asset.",
    method: "PUT",
    path: "/video/v1/assets/{ASSET_ID}/mp4-support",
    inputSchema: z.object({ asset_id: assetId, mp4_support: z.enum(["standard", "none"]) }).strict(),
    handler: (input, client) => updateAssetMp4Support(client, input.asset_id, { mp4_support: input.mp4_support }),
  }),
  defineTool({
    name: "create_asset_playback_id",
    description: "Creates a playback ID that can be used to stream an asset.",
    method: "POST",
    path: "/video/v1/assets/{ASSET_ID}/playback-ids",
    inputSchema: z.object({ asset_id: assetId, policy: playbackPolicy }).strict(),
    handler: (input, client) => createAssetPlaybackId(client, input.asset_id, { policy: input.policy }),
  }),
  defineTool({
    name: "get_asset_playback_id",
    description: "Retrieves information about the specified asset playback ID.",
    method: "GET",
    path: "/video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}",
    inputSchema: z.object({ asset_id: assetId, playback_id: playbackId }).strict(),
    handler: (input, client) => getAssetPlaybackId(client, input.asset_id, input.playback_id),
  }),
  defineTool({
    name: "delete_asset_playback_id",
    description: "Deletes a playback ID, rendering it nonfunctional.",
    method: "DELETE",
    path: "/video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}",
    inputSchema: z.object({ asset_id: assetId, playback_id: playbackId }).strict(),
    handler: (input, client) => deleteAssetPlaybackId(client, input.asset_id, input.playback_id),
  }),
  defineTool({
    name: "create_asset_track",
    description: "Adds a text or audio track to an asset.",
    method: "POST",
    path: "/video/v1/assets/{ASSET_ID}/tracks",
    inputSchema: z.object({ asset_id: assetId, body: jsonBody }).strict(),
    handler: (input, client) => createAssetTrack(client, input.asset_id, input.body),
  }),
  defineTool({
    name: "delete_asset_track",
    description: "Removes a text track from an asset.",
    method: "DELETE",
    path: "/video/v1/assets/{ASSET_ID}/tracks/{TRACK_ID}",
    inputSchema: z.object({ asset_id: assetId, track_id: trackId }).strict(),
    handler: (input, client) => deleteAssetTrack(client, input.asset_id, input.track_id),
  }),
  // Delivery usage
  defineTool({
    name: "list_delivery_usage",
    description: "Returns a list of delivery usage records with asset or live stream IDs.",
    method: "GET",
    path: "/video/v1/delivery-usage",
    inputSchema: z
      .object({
        page,
        limit,
        asset_id: z.string().optional().describe("Filter delivery usage by asset"),
        live_stream_id: z.string().optional().describe("Filter delivery usage by live stream"),
        timeframe,
      })
      .strict(),
    handler: (input, client) =>
      listDeliveryUsage(client, {
        page: input.page,
        limit: input.limit,
        asset_id: input.asset_id,
        live_stream_id: input.live_stream_id,
        "timeframe[]": input.timeframe,
      }),
  }),
  // Live streams
  defineTool({
    name: "list_live_streams",
    description: "Lists the live streams that currently exist in the environment.",
    method: "GET",
    path: "/video/v1/live-streams",
    inputSchema: z
      .object({
        limit,
        page,
        stream_key: z.string().optional().describe("Filter by stream key"),
        status: z.enum(["active", "idle", "disabled"]).optional().describe("Filter by live stream status"),
      })
      .strict(),
    handler: (input, client) =>
      listLiveStreams(client, { limit: input.limit, page: input.page, stream_key: input.stream_key, status: input.status }),
  }),
  defineTool({
    name: "create_live_stream",
    description: "Creates a new live stream with a stream key and playback IDs.",
    method: "POST",
    path: "/video/v1/live-streams",
    inputSchema: z.object({ body: jsonBody }).strict(),
    handler: (input, client) => createLiveStream(client, input.body),
  }),
  defineTool({
    name: "get_live_stream",
    description: "Retrieves the details of a live stream.",
    method: "GET",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}",
    inputSchema: z.object({ live_stream_id: liveStreamId }).strict(),
    handler: (input, client) => getLiveStream(client, input.live_stream_id),
  }),
  defineTool({
    name: "update_live_stream",
    description: "Updates the parameters of a live stream.",
    method: "PATCH",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}",
    inputSchema: z.object({ live_stream_id: liveStreamId, body: jsonBody }).strict(),
    handler: (input, client) => updateLiveStream(client, input.live_stream_id, input.body),
  }),
  defineTool({
    name: "delete_live_stream",
    description: "Deletes a live stream, terminating ingest if active.",
    method: "DELETE",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}",
    inputSchema: z.object({ live_stream_id: liveStreamId }).strict(),
    handler: (input, client) => deleteLiveStream(client, input.live_stream_id),
  }),
  defineTool({
    name: "signal_live_stream_complete",
    description: "Ends the live stream recording immediately.",
    method: "PUT",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}/complete",
    inputSchema: z.object({ live_stream_id: liveStreamId }).strict(),
    handler: (input, client) => signalLiveStreamComplete(client, input.live_stream_id),
  }),
  defineTool({
    name: "disable_live_stream",
    description: "Disables a live stream so it rejects incoming RTMP streams.",
    method: "PUT",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}/disable",
    inputSchema: z.object({ live_stream_id: liveStreamId }).strict(),
    handler: (input, client) => disableLiveStream(client, input.live_stream_id),
  }),
  defineTool({
    name: "update_live_stream_embedded_subtitles",
    description: "Configures a live stream to receive embedded closed captions.",
    method: "PUT",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}/embedded-subtitles",
    inputSchema: z.object({ live_stream_id: liveStreamId, body: jsonBody }).strict(),
    handler: (input, client) => updateLiveStreamEmbeddedSubtitles(client, input.live_stream_id, input.body),
  }),
  defineTool({
    name: "enable_live_stream",
    description: "Enables a live stream so it accepts an incoming RTMP stream.",
    method: "PUT",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}/enable",
    inputSchema: z.object({ live_stream_id: liveStreamId }).strict(),
    handler: (input, client) => enableLiveStream(client, input.live_stream_id),
  }),
  defineTool({
    name: "update_live_stream_generated_subtitles",
    description: "Updates a live stream's automatic speech recognition subtitle configuration.",
    method: "PUT",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}/generated-subtitles",
    inputSchema: z.object({ live_stream_id: liveStreamId, body: jsonBody }).strict(),
    handler: (input, client) => updateLiveStreamGeneratedSubtitles(client, input.live_stream_id, input.body),
  }),
  defineTool({
    name: "create_live_stream_playback_id",
    description: "Creates a playback ID for a live stream.",
    method: "POST",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids",
    inputSchema: z.object({ live_stream_id: liveStreamId, policy: playbackPolicy }).strict(),
    handler: (input, client) => createLiveStreamPlaybackId(client, input.live_stream_id, { policy: input.policy }),
  }),
  defineTool({
    name: "get_live_stream_playback_id",
    description: "Fetches information about a live stream playback ID.",
    method: "GET",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}",
    inputSchema: z.object({ live_stream_id: liveStreamId, playback_id: playbackId }).strict(),
    handler: (input, client) => getLiveStreamPlaybackId(client, input.live_stream_id, input.playback_id),
  }),
  defineTool({
    name: "delete_live_stream_playback_id",
    description: "Deletes the playback ID of a live stream.",
    method: "DELETE",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}",
    inputSchema: z.object({ live_stream_id: liveStreamId, playback_id: playbackId }).strict(),
    handler: (input, client) => deleteLiveStreamPlaybackId(client, input.live_stream_id, input.playback_id),
  }),
  defineTool({
    name: "reset_stream_key",
    description: "Resets a live stream key, invalidating the current one.",
    method: "POST",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}/reset-stream-key",
    inputSchema: z.object({ live_stream_id: liveStreamId }).strict(),
    handler: (input, client) => resetStreamKey(client, input.live_stream_id),
  }),
  defineTool({
    name: "create_live_stream_simulcast_target",
    description: "Creates a simulcast target for an idle live stream.",
    method: "POST",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets",
    inputSchema: z.object({ live_stream_id: liveStreamId, body: jsonBody }).strict(),
    handler: (input, client) => createLiveStreamSimulcastTarget(client, input.live_stream_id, input.body),
  }),
  defineTool({
    name: "get_live_stream_simulcast_target",
    description: "Retrieves a simulcast target of a live stream.",
    method: "GET",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}",
    inputSchema: z.object({ live_stream_id: liveStreamId, simulcast_target_id: simulcastTargetId }).strict(),
    handler: (input, client) => getLiveStreamSimulcastTarget(client, input.live_stream_id, input.simulcast_target_id),
  }),
  defineTool({
    name: "delete_live_stream_simulcast_target",
    description: "Deletes a simulcast target of a live stream.",
    method: "DELETE",
    path: "/video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}",
    inputSchema: z.object({ live_stream_id: liveStreamId, simulcast_target_id: simulcastTargetId }).strict(),
    handler: (input, client) => deleteLiveStreamSimulcastTarget(client, input.live_stream_id, input.simulcast_target_id),
  }),
  // Playback ID
  defineTool({
    name: "get_asset_or_livestream_id",
    description: "Retrieves the Asset or Live Stream identifier associated with a Playback ID.",
    method: "GET",
    path: "/video/v1/playback-ids/{PLAYBACK_ID}",
    inputSchema: z.object({ playback_id: playbackId }).strict(),
    handler: (input, client) => getAssetOrLivestreamId(client, input.playback_id),
  }),
  // Playback restrictions
  defineTool({
    name: "list_playback_restrictions",
    description: "Returns a list of all Playback Restrictions.",
    method: "GET",
    path: "/video/v1/playback-restrictions",
    inputSchema: z.object({ page, limit }).strict(),
    handler: (input, client) => listPlaybackRestrictions(client, { page: input.page, limit: input.limit }),
  }),
  defineTool({
    name: "create_playback_restriction",
    description: "Create a new Playback Restriction.",
    method: "POST",
    path: "/video/v1/playback-restrictions",
    inputSchema: z.object({ body: jsonBody }).strict(),
    handler: (input, client) => createPlaybackRestriction(client, input.body),
  }),
  defineTool({
    name: "get_playback_restriction",
    description: "Retrieves a Playback Restriction by unique identifier.",
    method: "GET",
    path: "/video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}",
    inputSchema: z.object({ playback_restriction_id: playbackRestrictionId }).strict(),
    handler: (input, client) => getPlaybackRestriction(client, input.playback_restriction_id),
  }),
  defineTool({
    name: "delete_playback_restriction",
    description: "Deletes a single Playback Restriction.",
    method: "DELETE",
    path: "/video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}",
    inputSchema: z.object({ playback_restriction_id: playbackRestrictionId }).strict(),
    handler: (input, client) => deletePlaybackRestriction(client, input.playback_restriction_id),
  }),
  defineTool({
    name: "update_referrer_domain_restriction",
    description: "Replaces the referrer domain allow-list of a Playback Restriction.",
    method: "PUT",
    path: "/video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}/referrer",
    inputSchema: z.object({ playback_restriction_id: playbackRestrictionId, body: jsonBody }).strict(),
    handler: (input, client) => updateReferrerDomainRestriction(client, input.playback_restriction_id, input.body),
  }),
  // URL signing keys (deprecated)
  defineTool({
    name: "list_url_signing_keys",
    description: "Returns a list of URL signing keys (deprecated; use list_signing_keys).",
    method: "GET",
    path: "/video/v1/signing-keys",
    inputSchema: z.object({ limit, page }).strict(),
    handler: (input, client) => listUrlSigningKeys(client, { limit: input.limit, page: input.page }),
  }),
  defineTool({
    name: "create_url_signing_key",
    description: "Creates a new URL signing key pair (deprecated).",
    method: "POST",
    path: "/video/v1/signing-keys",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => createUrlSigningKey(client),
  }),
  defineTool({
    name: "get_url_signing_key",
    description: "Retrieves a URL signing key (deprecated).",
    method: "GET",
    path: "/video/v1/signing-keys/{SIGNING_KEY_ID}",
    inputSchema: z.object({ signing_key_id: signingKeyId }).strict(),
    handler: (input, client) => getUrlSigningKey(client, input.signing_key_id),
  }),
  defineTool({
    name: "delete_url_signing_key",
    description: "Deletes a URL signing key (deprecated).",
    method: "DELETE",
    path: "/video/v1/signing-keys/{SIGNING_KEY_ID}",
    inputSchema: z.object({ signing_key_id: signingKeyId }).strict(),
    handler: (input, client) => deleteUrlSigningKey(client, input.signing_key_id),
  }),
  // Spaces (deprecated)
  defineTool({
    name: "list_spaces",
    description: "List all spaces in the current environment (deprecated).",
    method: "GET",
    path: "/video/v1/spaces",
    inputSchema: z.object({ limit, page }).strict(),
    handler: (input, client) => listSpaces(client, { limit: input.limit, page: input.page }),
  }),
  defineTool({
    name: "create_space",
    description: "Create a new real-time video space (deprecated).",
    method: "POST",
    path: "/video/v1/spaces",
    inputSchema: z.object({ body: jsonBody }).strict(),
    handler: (input, client) => createSpace(client, input.body),
  }),
  defineTool({
    name: "get_space",
    description: "Retrieves the details of a space (deprecated).",
    method: "GET",
    path: "/video/v1/spaces/{SPACE_ID}",
    inputSchema: z.object({ space_id: spaceId }).strict(),
    handler: (input, client) => getSpace(client, input.space_id),
  }),
  defineTool({
    name: "delete_space",
    description: "Deletes an idle space (deprecated).",
    method: "DELETE",
    path: "/video/v1/spaces/{SPACE_ID}",
    inputSchema: z.object({ space_id: spaceId }).strict(),
    handler: (input, client) => deleteSpace(client, input.space_id),
  }),
  defineTool({
    name: "create_space_broadcast",
    description: "Creates a new broadcast for a space (deprecated).",
    method: "POST",
    path: "/video/v1/spaces/{SPACE_ID}/broadcasts",
    inputSchema: z.object({ space_id: spaceId, body: jsonBody }).strict(),
    handler: (input, client) => createSpaceBroadcast(client, input.space_id, input.body),
  }),
  defineTool({
    name: "get_space_broadcast",
    description: "Retrieves a broadcast of a space (deprecated).",
    method: "GET",
    path: "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}",
    inputSchema: z.object({ space_id: spaceId, broadcast_id: broadcastId }).strict(),
    handler: (input, client) => getSpaceBroadcast(client, input.space_id, input.broadcast_id),
  }),
  defineTool({
    name: "delete_space_broadcast",
    description: "Deletes an idle broadcast of a space (deprecated).",
    method: "DELETE",
    path: "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}",
    inputSchema: z.object({ space_id: spaceId, broadcast_id: broadcastId }).strict(),
    handler: (input, client) => deleteSpaceBroadcast(client, input.space_id, input.broadcast_id),
  }),
  defineTool({
    name: "start_space_broadcast",
    description: "Starts broadcasting a space to its destination (deprecated).",
    method: "POST",
    path: "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/start",
    inputSchema: z.object({ space_id: spaceId, broadcast_id: broadcastId }).strict(),
    handler: (input, client) => startSpaceBroadcast(client, input.space_id, input.broadcast_id),
  }),
  defineTool({
    name: "stop_space_broadcast",
    description: "Stops broadcasting a space (deprecated).",
    method: "POST",
    path: "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/stop",
    inputSchema: z.object({ space_id: spaceId, broadcast_id: broadcastId }).strict(),
    handler: (input, client) => stopSpaceBroadcast(client, input.space_id, input.broadcast_id),
  }),
  // Transcription vocabularies
  defineTool({
    name: "list_transcription_vocabularies",
    description: "List all Transcription Vocabularies.",
    method: "GET",
    path: "/video/v1/transcription-vocabularies",
    inputSchema: z.object({ limit, page }).strict(),
    handler: (input, client) => listTranscriptionVocabularies(client, { limit: input.limit, page: input.page }),
  }),
  defineTool({
    name: "create_transcription_vocabulary",
    description: "Create a new Transcription Vocabulary.",
    method: "POST",
    path: "/video/v1/transcription-vocabularies",
    inputSchema: z.object({ body: jsonBody }).strict(),
    handler: (input, client) => createTranscriptionVocabulary(client, input.body),
  }),
  defineTool({
    name: "get_transcription_vocabulary",
    description: "Retrieves a Transcription Vocabulary.",
    method: "GET",
    path: "/video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}",
    inputSchema: z.object({ transcription_vocabulary_id: transcriptionVocabularyId }).strict(),
    handler: (input, client) => getTranscriptionVocabulary(client, input.transcription_vocabulary_id),
  }),
  defineTool({
    name: "update_transcription_vocabulary",
    description: "Updates a Transcription Vocabulary.",
    method: "PUT",
    path: "/video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}",
    inputSchema: z.object({ transcription_vocabulary_id: transcriptionVocabularyId, body: jsonBody }).strict(),
    handler: (input, client) => updateTranscriptionVocabulary(client, input.transcription_vocabulary_id, input.body),
  }),
  defineTool({
    name: "delete_transcription_vocabulary",
    description: "Deletes a Transcription Vocabulary.",
    method: "DELETE",
    path: "/video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}",
    inputSchema: z.object({ transcription_vocabulary_id: transcriptionVocabularyId }).strict(),
    handler: (input, client) => deleteTranscriptionVocabulary(client, input.transcription_vocabulary_id),
  }),
  // Direct uploads
  defineTool({
    name: "list_direct_uploads",
    description: "Lists direct uploads in the current environment.",
    method: "GET",
    path: "/video/v1/uploads",
    inputSchema: z.object({ limit, page }).strict(),
    handler: (input, client) => listDirectUploads(client, { limit: input.limit, page: input.page }),
  }),
  defineTool({
    name: "create_direct_upload",
    description: "Creates a new direct upload URL for ingesting video content.",
    method: "POST",
    path: "/video/v1/uploads",
    inputSchema: z.object({ body: jsonBody }).strict(),
    handler: (input, client) => createDirectUpload(client, input.body),
  }),
  defineTool({
    name: "get_direct_upload",
    description: "Fetches information about a single direct upload.",
    method: "GET",
    path: "/video/v1/uploads/{UPLOAD_ID}",
    inputSchema: z.object({ upload_id: uploadId }).strict(),
    handler: (input, client) => getDirectUpload(client, input.upload_id),
  }),
  defineTool({
    name: "cancel_direct_upload",
    description: "Cancels a direct upload that is still in the waiting state.",
    method: "PUT",
    path: "/video/v1/uploads/{UPLOAD_ID}/cancel",
    inputSchema: z.object({ upload_id: uploadId }).strict(),
    handler: (input, client) => cancelDirectUpload(client, input.upload_id),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: MuxClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
