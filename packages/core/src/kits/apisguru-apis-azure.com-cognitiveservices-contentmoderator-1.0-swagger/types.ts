/**
 * Domain types of the Azure Content Moderator SDK, shared through @factory/core
 * so the package keeps only its endpoint table and its wiring.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Request payload accepted by the SDK. */
export type RequestPayload =
  | string
  | ArrayBuffer
  | ArrayBufferView
  | Blob
  | FormData
  | URLSearchParams
  | object;

/** Binary source accepted by the file based endpoints. */
export type BlobLike =
  | Blob
  | {
      readonly data: string | ArrayBuffer;
      readonly type?: string;
      readonly encoding?: "base64" | "utf8";
    };

/** Content type of a text moderation request body. */
export type TextContentType = "text/plain" | "text/html" | "text/xml" | "text/markdown";

/** Status properties returned by Content Moderator. */
export interface Status {
  readonly Code?: number;
  readonly Description?: string;
  readonly Exception?: string;
}

/** Error information returned by the API. */
export interface APIError {
  readonly Error?: { readonly Code?: string; readonly Message?: string };
}

/** Image List Properties. */
export interface ImageList {
  readonly Description?: string;
  readonly Id?: number;
  readonly Metadata?: Record<string, string>;
  readonly Name?: string;
}

/** Term List Properties. */
export interface TermList {
  readonly Description?: string;
  readonly Id?: number;
  readonly Metadata?: Record<string, string>;
  readonly Name?: string;
}

/** Body used when creating or updating an image / term list. */
export interface ListBody {
  readonly Description?: string;
  readonly Metadata?: Record<string, string>;
  readonly Name?: string;
}

/** Refresh Index Response. */
export interface RefreshIndex {
  readonly AdvancedInfo?: readonly Record<string, string>[];
  readonly ContentSourceId?: string;
  readonly IsUpdateSuccess?: boolean;
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** Image Id properties. */
export interface ImageIds {
  readonly ContentIds?: readonly number[];
  readonly ContentSource?: string;
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** Image Properties. */
export interface Image {
  readonly AdditionalInfo?: readonly { readonly Key?: string; readonly Value?: string }[];
  readonly ContentId?: string;
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** The key value pair object properties. */
export interface KeyValuePair {
  readonly Key?: string;
  readonly Value?: string;
}

/** Coordinates to the found face. */
export interface Face {
  readonly Bottom?: number;
  readonly Left?: number;
  readonly Right?: number;
  readonly Top?: number;
}

/** Evaluate response object. */
export interface Evaluate {
  readonly AdultClassificationScore?: number;
  readonly AdvancedInfo?: readonly KeyValuePair[];
  readonly CacheID?: string;
  readonly IsImageAdultClassified?: boolean;
  readonly IsImageRacyClassified?: boolean;
  readonly RacyClassificationScore?: number;
  readonly Result?: boolean;
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** Request object that contains found faces. */
export interface FoundFaces {
  readonly AdvancedInfo?: readonly KeyValuePair[];
  readonly CacheId?: string;
  readonly Count?: number;
  readonly Faces?: readonly Face[];
  readonly Result?: boolean;
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** The match details. */
export interface Match {
  readonly Label?: string;
  readonly MatchId?: number;
  readonly Score?: number;
  readonly Source?: string;
  readonly Tags?: readonly number[];
}

/** The response for a Match request. */
export interface MatchResponse {
  readonly CacheID?: string;
  readonly IsMatch?: boolean;
  readonly Matches?: readonly Match[];
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** OCR candidate text. */
export interface Candidate {
  readonly Confidence?: number;
  readonly Text?: string;
}

/** Contains the text found in image for the language specified. */
export interface OCR {
  readonly CacheId?: string;
  readonly Candidates?: readonly Candidate[];
  readonly Language?: string;
  readonly Metadata?: readonly KeyValuePair[];
  readonly Status?: Status;
  readonly Text?: string;
  readonly TrackingId?: string;
}

/** Detect language result. */
export interface DetectedLanguage {
  readonly DetectedLanguage?: string;
  readonly Status?: Status;
  readonly TrackingId?: string;
}

/** Detected Terms details. */
export interface DetectedTerms {
  readonly Index?: number;
  readonly ListId?: number;
  readonly OriginalIndex?: number;
  readonly Term?: string;
}

/** Address details. */
export interface Address {
  readonly Index?: number;
  readonly Text?: string;
}

/** Email Address details. */
export interface Email {
  readonly Detected?: string;
  readonly Index?: number;
  readonly SubType?: string;
  readonly Text?: string;
}

/** IP Address details. */
export interface IPA {
  readonly Index?: number;
  readonly SubType?: string;
  readonly Text?: string;
}

/** Phone Property details. */
export interface Phone {
  readonly CountryCode?: string;
  readonly Index?: number;
  readonly Text?: string;
}

/** Detected SSN details. */
export interface SSN {
  readonly Index?: number;
  readonly Text?: string;
}

/** Personal Identifier Information details. */
export interface PII {
  readonly Address?: readonly Address[];
  readonly Email?: readonly Email[];
  readonly IPA?: readonly IPA[];
  readonly Phone?: readonly Phone[];
  readonly SSN?: readonly SSN[];
}

/** The classification details of the text. */
export interface Classification {
  readonly Category1?: { readonly Score?: number };
  readonly Category2?: { readonly Score?: number };
  readonly Category3?: { readonly Score?: number };
  readonly ReviewRecommended?: boolean;
}

/** The response for a Screen text request. */
export interface Screen {
  readonly AutoCorrectedText?: string;
  readonly Classification?: Classification;
  readonly Language?: string;
  readonly Misrepresentation?: readonly string[];
  readonly NormalizedText?: string;
  readonly OriginalText?: string;
  readonly PII?: PII;
  readonly Status?: Status;
  readonly Terms?: readonly DetectedTerms[];
  readonly TrackingId?: string;
}

/** Id of the created job. */
export interface JobId {
  readonly JobId?: string;
}

/** Job Execution Report Values. */
export interface JobExecutionReportDetails {
  readonly Msg?: string;
  readonly Ts?: string;
}

/** The Job object. */
export interface Job {
  readonly CallBackEndpoint?: string;
  readonly Id?: string;
  readonly JobExecutionReport?: readonly JobExecutionReportDetails[];
  readonly ResultMetaData?: readonly KeyValuePair[];
  readonly ReviewId?: string;
  readonly Status?: string;
  readonly TeamName?: string;
  readonly Type?: string;
  readonly WorkflowId?: string;
}

/** The Review object. */
export interface Review {
  readonly CallbackEndpoint?: string;
  readonly Content?: string;
  readonly ContentId?: string;
  readonly CreatedBy?: string;
  readonly Metadata?: readonly KeyValuePair[];
  readonly ReviewId?: string;
  readonly ReviewerResultTags?: readonly KeyValuePair[];
  readonly Status?: string;
  readonly SubTeam?: string;
  readonly Type?: string;
}

/** The list of review ids. */
export type ReviewList = readonly string[];

/** Tag details. */
export interface Tag {
  readonly Key?: string;
  readonly Value?: string;
}

/** Video frame property details. */
export interface Frame {
  readonly FrameImage?: string;
  readonly Metadata?: readonly KeyValuePair[];
  readonly ReviewerResultTags?: readonly Tag[];
  readonly Timestamp?: string;
}

/** The response for a Get Frames request. */
export interface Frames {
  readonly ReviewId?: string;
  readonly VideoFrames?: readonly Frame[];
}

/** One entry of the metadata / reviewer tag arrays sent to the review API. */
export interface ReviewTagInput {
  readonly Key: string;
  readonly Value: string;
}

/** One frame of a video review submitted through the JSON overload. */
export interface VideoFrameInput {
  readonly Timestamp: string;
  readonly FrameImage: string;
  readonly Metadata?: readonly ReviewTagInput[];
  readonly ReviewerResultTags?: readonly ReviewTagInput[];
}

/** One transcript term moderation result. */
export interface TranscriptTermInput {
  readonly Index: number;
  readonly Term: string;
}

/** One transcript moderation entry. */
export interface TranscriptModerationEntry {
  readonly Timestamp: string;
  readonly Terms: readonly TranscriptTermInput[];
}

/** One review submitted to the reviews endpoint. */
export interface ReviewInput {
  readonly Content: string;
  readonly ContentId: string;
  readonly Type: "Image" | "Text";
  readonly CallbackEndpoint?: string;
  readonly Metadata?: readonly ReviewTagInput[];
}

/** One video frame of a video review. */
export interface VideoReviewFrameInput {
  readonly Id: string;
  readonly Timestamp: number;
  readonly FrameImage: string;
  readonly Metadata?: readonly ReviewTagInput[];
  readonly ReviewerResultTags?: readonly ReviewTagInput[];
}

/** One video review submitted through the video overload. */
export interface VideoReviewInput {
  readonly Content: string;
  readonly ContentId: string;
  readonly Type: "Video";
  readonly Status: "Complete" | "Unpublished" | "Pending";
  readonly CallbackEndpoint?: string;
  readonly Metadata?: readonly ReviewTagInput[];
  readonly Timescale?: number;
  readonly VideoFrames?: readonly VideoReviewFrameInput[];
}

/** Body of the create-job request. */
export interface JobContent {
  readonly ContentValue: string;
}

/** Image url body accepted by the url overloads. */
export interface ImageUrlBody {
  readonly DataRepresentation?: string;
  readonly Value?: string;
}
