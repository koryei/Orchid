/**
 * Hand-written TypeScript types mirroring the Google Cloud Video Intelligence
 * API v1 schemas referenced by the operations this SDK exposes.
 *
 * Field names follow the JSON wire format of the API (lowerCamelCase).
 */

/** Well-known enum of the annotation features a request may enable. */
export type VideoFeature =
  | "FEATURE_UNSPECIFIED"
  | "LABEL_DETECTION"
  | "SHOT_CHANGE_DETECTION"
  | "EXPLICIT_CONTENT_DETECTION"
  | "FACE_DETECTION"
  | "SPEECH_TRANSCRIPTION"
  | "TEXT_DETECTION"
  | "OBJECT_TRACKING"
  | "LOGO_RECOGNITION"
  | "PERSON_DETECTION";

/** A generic empty message, used as the response of mutating operations. */
export interface GoogleProtobufEmpty {
  [key: string]: never;
}

/** The `Status` type defines a logical error model for REST and RPC APIs. */
export interface GoogleRpcStatus {
  /** The status code, an enum value of google.rpc.Code. */
  code?: number;
  /** A developer-facing error message. */
  message?: string;
  /** Messages carrying error details. */
  details?: Record<string, unknown>[];
}

/**
 * A long-running operation returned by asynchronous annotation requests.
 */
export interface GoogleLongrunningOperation {
  /** The server-assigned name of the operation. */
  name?: string;
  /** Service-specific metadata, e.g. `AnnotateVideoProgress`. */
  metadata?: Record<string, unknown>;
  /** Whether the operation is finished. */
  done?: boolean;
  /** The error result of the operation in case of failure or cancellation. */
  error?: GoogleRpcStatus;
  /** The normal, successful response, e.g. `AnnotateVideoResponse`. */
  response?: Record<string, unknown>;
}

/** The response message for `Operations.ListOperations`. */
export interface GoogleLongrunningListOperationsResponse {
  /** A list of operations that matches the specified filter. */
  operations?: GoogleLongrunningOperation[];
  /** The standard next-page token. */
  nextPageToken?: string;
}

/** The request message for `Operations.CancelOperation`. */
export interface GoogleLongrunningCancelOperationRequest {
  [key: string]: never;
}

/** A time span within the video, expressed as duration offsets. */
export interface VideoSegment {
  /** Time-offset of the start of the segment, inclusive. */
  startTimeOffset?: string;
  /** Time-offset of the end of the segment, inclusive. */
  endTimeOffset?: string;
}

/** A 2D vertex in normalized image coordinates, ranging from 0 to 1. */
export interface NormalizedVertex {
  x?: number;
  y?: number;
}

/** Normalized bounding box, coordinates relative to the original image. */
export interface NormalizedBoundingBox {
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
}

/** Normalized bounding polygon for text annotations. */
export interface NormalizedBoundingPoly {
  vertices?: NormalizedVertex[];
}

/** Detected entity from video analysis. */
export interface Entity {
  entityId?: string;
  description?: string;
  languageCode?: string;
}

/** Context passed to the speech recognizer to favour specific phrases. */
export interface SpeechContext {
  phrases?: string[];
}

/** Config for SPEECH_TRANSCRIPTION. */
export interface SpeechTranscriptionConfig {
  languageCode?: string;
  maxAlternatives?: number;
  filterProfanity?: boolean;
  speechContexts?: SpeechContext[];
  enableAutomaticPunctuation?: boolean;
  audioTracks?: number[];
  enableSpeakerDiarization?: boolean;
  diarizationSpeakerCount?: number;
  enableWordConfidence?: boolean;
}

/** Config for LABEL_DETECTION. */
export interface LabelDetectionConfig {
  labelDetectionMode?: "LABEL_DETECTION_MODE_UNSPECIFIED" | "SHOT_MODE" | "FRAME_MODE" | "SHOT_AND_FRAME_MODE";
  stationaryCamera?: boolean;
  model?: string;
  frameConfidenceThreshold?: number;
  videoConfidenceThreshold?: number;
}

/** Config for SHOT_CHANGE_DETECTION. */
export interface ShotChangeDetectionConfig {
  model?: string;
}

/** Config for EXPLICIT_CONTENT_DETECTION. */
export interface ExplicitContentDetectionConfig {
  model?: string;
}

/** Config for FACE_DETECTION. */
export interface FaceDetectionConfig {
  model?: string;
  includeBoundingBoxes?: boolean;
  includeAttributes?: boolean;
}

/** Config for OBJECT_TRACKING. */
export interface ObjectTrackingConfig {
  model?: string;
}

/** Config for PERSON_DETECTION. */
export interface PersonDetectionConfig {
  includeBoundingBoxes?: boolean;
  includeAttributes?: boolean;
  includePoseLandmarks?: boolean;
}

/** Config for TEXT_DETECTION. */
export interface TextDetectionConfig {
  languageHints?: string[];
  model?: string;
}

/** Video context and feature-specific parameters. */
export interface VideoContext {
  segments?: VideoSegment[];
  labelDetectionConfig?: LabelDetectionConfig;
  shotChangeDetectionConfig?: ShotChangeDetectionConfig;
  explicitContentDetectionConfig?: ExplicitContentDetectionConfig;
  faceDetectionConfig?: FaceDetectionConfig;
  speechTranscriptionConfig?: SpeechTranscriptionConfig;
  objectTrackingConfig?: ObjectTrackingConfig;
  personDetectionConfig?: PersonDetectionConfig;
  textDetectionConfig?: TextDetectionConfig;
}

/** Request body for `videos.annotate`. */
export interface AnnotateVideoRequest {
  /** Input video location, a `gs://bucket-id/object-id` URI. */
  inputUri?: string;
  /** The video data bytes, base64-encoded. */
  inputContent?: string;
  /** Required. Requested video annotation features. */
  features?: VideoFeature[];
  /** Additional video context and/or feature-specific parameters. */
  videoContext?: VideoContext;
  /** Optional. Location where the JSON output should be stored. */
  outputUri?: string;
  /** Optional. Cloud region where annotation should take place. */
  locationId?: string;
}

/** Word-specific information for recognized words. */
export interface WordInfo {
  startTime?: string;
  endTime?: string;
  word?: string;
  confidence?: number;
  speakerTag?: number;
}

/** Alternative hypotheses (a.k.a. n-best list) for speech recognition. */
export interface SpeechRecognitionAlternative {
  transcript?: string;
  confidence?: number;
  words?: WordInfo[];
}

/** A speech recognition result corresponding to a portion of the audio. */
export interface SpeechTranscription {
  alternatives?: SpeechRecognitionAlternative[];
  languageCode?: string;
}

/** Video frame level annotation results for label detection. */
export interface LabelFrame {
  timeOffset?: string;
  confidence?: number;
}

/** Video segment level annotation results for label detection. */
export interface LabelSegment {
  segment?: VideoSegment;
  confidence?: number;
}

/** Label annotation. */
export interface LabelAnnotation {
  entity?: Entity;
  categoryEntities?: Entity[];
  segments?: LabelSegment[];
  frames?: LabelFrame[];
  version?: string;
}

/** Video frame level annotation results for explicit content. */
export interface ExplicitContentFrame {
  timeOffset?: string;
  pornographyLikelihood?:
    | "LIKELIHOOD_UNSPECIFIED"
    | "VERY_UNLIKELY"
    | "UNLIKELY"
    | "POSSIBLE"
    | "LIKELY"
    | "VERY_LIKELY";
}

/** Explicit content annotation based on per-frame visual signals. */
export interface ExplicitContentAnnotation {
  frames?: ExplicitContentFrame[];
  version?: string;
}

/** A track of an object instance. */
export interface Track {
  segment?: VideoSegment;
  timestampedObjects?: TimestampedObject[];
  attributes?: DetectedAttribute[];
  confidence?: number;
}

/** A generic detected attribute represented by name. */
export interface DetectedAttribute {
  name?: string;
  confidence?: number;
  value?: string;
}

/** A generic detected landmark represented by name and a 2D location. */
export interface DetectedLandmark {
  name?: string;
  point?: NormalizedVertex;
  confidence?: number;
}

/** An object at time_offset with attributes and a normalized bounding box. */
export interface TimestampedObject {
  normalizedBoundingBox?: NormalizedBoundingBox;
  timeOffset?: string;
  attributes?: DetectedAttribute[];
  landmarks?: DetectedLandmark[];
}

/** Video frame level annotations for object detection and tracking. */
export interface ObjectTrackingFrame {
  normalizedBoundingBox?: NormalizedBoundingBox;
  timeOffset?: string;
}

/** Annotations corresponding to one tracked object. */
export interface ObjectTrackingAnnotation {
  segment?: VideoSegment;
  trackId?: string;
  entity?: Entity;
  confidence?: number;
  frames?: ObjectTrackingFrame[];
  version?: string;
}

/** Person detection annotation per video. */
export interface PersonDetectionAnnotation {
  tracks?: Track[];
  version?: string;
}

/** Video segment level annotation results for text detection. */
export interface TextFrame {
  timeOffset?: string;
  rotatedBoundingBox?: NormalizedBoundingPoly;
}

/** Video segment level annotation results for text detection. */
export interface TextSegment {
  segment?: VideoSegment;
  confidence?: number;
  frames?: TextFrame[];
}

/** Annotations related to one detected OCR text snippet. */
export interface TextAnnotation {
  segments?: TextSegment[];
  text?: string;
  version?: string;
}

/** Annotation results for a single video. */
export interface VideoAnnotationResults {
  inputUri?: string;
  segment?: VideoSegment;
  shotAnnotations?: VideoSegment[];
  error?: GoogleRpcStatus;
  explicitAnnotation?: ExplicitContentAnnotation;
  speechTranscriptions?: SpeechTranscription[];
  textAnnotations?: TextAnnotation[];
  objectAnnotations?: ObjectTrackingAnnotation[];
  segmentLabelAnnotations?: LabelAnnotation[];
  shotLabelAnnotations?: LabelAnnotation[];
  frameLabelAnnotations?: LabelAnnotation[];
  personDetectionAnnotations?: PersonDetectionAnnotation[];
}

/** Annotation progress for a single video. */
export interface VideoAnnotationProgress {
  inputUri?: string;
  progressPercent?: number;
  startTime?: string;
  updateTime?: string;
  feature?: VideoFeature;
  segment?: VideoSegment;
}

/** Video annotation progress, stored in `Operation.metadata`. */
export interface AnnotateVideoProgress {
  annotationProgress?: VideoAnnotationProgress[];
}

/** Video annotation response, stored in `Operation.response`. */
export interface AnnotateVideoResponse {
  annotationResults?: VideoAnnotationResults[];
}

/**
 * Optional system parameters shared by every Google API v1 method
 * (`$.xgafv`, `access_token`, `alt`, `callback`, `fields`, `key`,
 * `oauth_token`, `prettyPrint`, `quotaUser`, `uploadType`, `upload_protocol`).
 */
export interface GoogleApiSystemParameters {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
}

/** Query parameters of `projects.locations.operations.list`. */
export interface ListOperationsQuery extends GoogleApiSystemParameters {
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}
