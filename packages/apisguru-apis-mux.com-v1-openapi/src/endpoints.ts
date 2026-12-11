/**
 * The single route table of the Mux API v1.
 *
 * Every `(METHOD, path)` pair of the OpenAPI document appears exactly once, as
 * one short row. {@link SDK_ENDPOINTS} is derived from it, so the SDK manifest
 * and the MCP tool list can never drift from the documented surface.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Every `(METHOD, path)` pair of the Mux OpenAPI document, one row per line.
 * This is the only place the endpoint surface is written down.
 */
const ROUTE_TABLE = `
GET /data/v1/dimensions
GET /data/v1/dimensions/{DIMENSION_ID}
GET /data/v1/errors
GET /data/v1/exports
GET /data/v1/exports/views
GET /data/v1/filters
GET /data/v1/filters/{FILTER_ID}
GET /data/v1/incidents
GET /data/v1/incidents/{INCIDENT_ID}
GET /data/v1/incidents/{INCIDENT_ID}/related
GET /data/v1/metrics/comparison
GET /data/v1/metrics/{METRIC_ID}/breakdown
GET /data/v1/metrics/{METRIC_ID}/insights
GET /data/v1/metrics/{METRIC_ID}/overall
GET /data/v1/metrics/{METRIC_ID}/timeseries
GET /data/v1/monitoring/dimensions
GET /data/v1/monitoring/metrics
GET /data/v1/monitoring/metrics/{MONITORING_HISTOGRAM_METRIC_ID}/histogram-timeseries
GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown
GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown-timeseries
GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/timeseries
GET /data/v1/realtime/dimensions
GET /data/v1/realtime/metrics
GET /data/v1/realtime/metrics/{REALTIME_HISTOGRAM_METRIC_ID}/histogram-timeseries
GET /data/v1/realtime/metrics/{REALTIME_METRIC_ID}/breakdown
GET /data/v1/realtime/metrics/{REALTIME_METRIC_ID}/timeseries
GET /data/v1/video-views
GET /data/v1/video-views/{VIDEO_VIEW_ID}
GET /system/v1/signing-keys
POST /system/v1/signing-keys
GET /system/v1/signing-keys/{SIGNING_KEY_ID}
DELETE /system/v1/signing-keys/{SIGNING_KEY_ID}
GET /video/v1/assets
POST /video/v1/assets
GET /video/v1/assets/{ASSET_ID}
PATCH /video/v1/assets/{ASSET_ID}
DELETE /video/v1/assets/{ASSET_ID}
GET /video/v1/assets/{ASSET_ID}/input-info
PUT /video/v1/assets/{ASSET_ID}/master-access
PUT /video/v1/assets/{ASSET_ID}/mp4-support
POST /video/v1/assets/{ASSET_ID}/playback-ids
GET /video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}
DELETE /video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}
POST /video/v1/assets/{ASSET_ID}/tracks
DELETE /video/v1/assets/{ASSET_ID}/tracks/{TRACK_ID}
GET /video/v1/delivery-usage
GET /video/v1/live-streams
POST /video/v1/live-streams
GET /video/v1/live-streams/{LIVE_STREAM_ID}
PATCH /video/v1/live-streams/{LIVE_STREAM_ID}
DELETE /video/v1/live-streams/{LIVE_STREAM_ID}
PUT /video/v1/live-streams/{LIVE_STREAM_ID}/complete
PUT /video/v1/live-streams/{LIVE_STREAM_ID}/disable
PUT /video/v1/live-streams/{LIVE_STREAM_ID}/embedded-subtitles
PUT /video/v1/live-streams/{LIVE_STREAM_ID}/enable
PUT /video/v1/live-streams/{LIVE_STREAM_ID}/generated-subtitles
POST /video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids
GET /video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}
DELETE /video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}
POST /video/v1/live-streams/{LIVE_STREAM_ID}/reset-stream-key
POST /video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets
GET /video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}
DELETE /video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}
GET /video/v1/playback-ids/{PLAYBACK_ID}
GET /video/v1/playback-restrictions
POST /video/v1/playback-restrictions
GET /video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}
DELETE /video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}
PUT /video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}/referrer
GET /video/v1/signing-keys
POST /video/v1/signing-keys
GET /video/v1/signing-keys/{SIGNING_KEY_ID}
DELETE /video/v1/signing-keys/{SIGNING_KEY_ID}
GET /video/v1/spaces
POST /video/v1/spaces
GET /video/v1/spaces/{SPACE_ID}
DELETE /video/v1/spaces/{SPACE_ID}
POST /video/v1/spaces/{SPACE_ID}/broadcasts
GET /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}
DELETE /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}
POST /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/start
POST /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/stop
GET /video/v1/transcription-vocabularies
POST /video/v1/transcription-vocabularies
GET /video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}
PUT /video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}
DELETE /video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}
GET /video/v1/uploads
POST /video/v1/uploads
GET /video/v1/uploads/{UPLOAD_ID}
PUT /video/v1/uploads/{UPLOAD_ID}/cancel
`.trim().split("\n");

/** Deterministic snake_case operation id derived from method and path. */
const oid = (method: string, path: string): string =>
  (method + path).toLowerCase().replace(/[\W_]+/g, "_").replace(/_$/, "");

/**
 * Machine-readable manifest of every operation implemented by this SDK: one
 * entry per `(METHOD, path)` pair, produced from {@link ROUTE_TABLE}.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTE_TABLE.map((row) => {
  const [method = "", path = ""] = row.split(" ");
  return { method, path, operationId: oid(method, path) };
});
