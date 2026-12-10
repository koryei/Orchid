/**
 * Structural map types shared by the SDK and the MCP server.
 *
 * These are plain index-signature shapes: they cost nothing at runtime and let
 * callers type free-form JSON payloads without falling back to `unknown`.
 */

/** Observation passed to Predict: a flat map of variable name to value. */
export interface ObservationRecord {
  [variableName: string]: string;
}

/** Raw classification score keyed by label. */
export interface ScoreByLabel {
  [label: string]: number;
}

/** Additional details about a prediction. */
export interface DetailsMap {
  [detailName: string]: string;
}

/** Map of training parameter name to value. */
export interface TrainingParameterMap {
  [parameterName: string]: string;
}

/** Map of performance metric name to value. */
export interface PerformanceMetricMap {
  [metricName: string]: string;
}
