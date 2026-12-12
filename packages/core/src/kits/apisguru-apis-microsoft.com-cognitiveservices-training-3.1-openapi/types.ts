/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query string bag; arrays are serialised as comma separated values. */
export type QueryBag = Record<string, QueryValue | readonly QueryValue[]>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Supplies a fresh credential after the previous one expired. */
export type TokenProvider = () => Promise<string>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Classification flavour of a project. */
export type ClassificationType = "Multiclass" | "Multilabel";

/** Target platform of a trained model export. */
export type ExportPlatform = "CoreML" | "TensorFlow" | "DockerFile" | "ONNX" | "VAIDK";

/** Flavour of an export platform. */
export type ExportFlavor =
  | "Linux"
  | "Windows"
  | "ONNX10"
  | "ONNX12"
  | "ARM"
  | "TensorFlowNormal"
  | "TensorFlowLite";

/** Ordering of image listings. */
export type OrderBy = "Newest" | "Oldest";

/** Type of a tag. */
export type TagType = "Regular" | "Negative";

/** A trained-model domain. */
export interface Domain {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly enabled?: boolean;
  readonly exportable?: boolean;
}

/** Settings attached to a project. */
export interface ProjectSettings {
  readonly domainId?: string;
  readonly classificationType?: ClassificationType;
  readonly targetExportPlatforms?: readonly ExportPlatform[];
  readonly useNegativeSet?: boolean;
  readonly detectionParameters?: string;
  readonly imageProcessingSettings?: { readonly augmentationMethods?: Record<string, boolean> };
}

/** A Custom Vision project. */
export interface Project {
  readonly name: string;
  readonly description: string | null;
  readonly settings: ProjectSettings;
  readonly id?: string;
  readonly created?: string;
  readonly lastModified?: string;
  readonly thumbnailUri?: string;
  readonly drModeEnabled?: boolean;
}

/** A trained iteration of a project. */
export interface Iteration {
  readonly name: string;
  readonly id?: string;
  readonly projectId?: string;
  readonly status?: string;
  readonly created?: string;
  readonly lastModified?: string;
  readonly trainedAt?: string | null;
  readonly domainId?: string | null;
  readonly classificationType?: ClassificationType | null;
  readonly exportable?: boolean;
  readonly exportableTo?: readonly ExportPlatform[];
  readonly publishName?: string;
  readonly reservedBudgetInHours?: number;
  readonly trainingType?: string;
  readonly trainingTimeInMinutes?: number;
  readonly originalPublishResourceId?: string;
}

/** A tag inside a project. */
export interface Tag {
  readonly name: string;
  readonly description: string | null;
  readonly type: TagType;
  readonly id?: string;
  readonly imageCount?: number;
}

/** Region annotation expressed in normalised coordinates. */
export interface Region {
  readonly tagId: string;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Axis-aligned bounding box. */
export interface BoundingBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** A single prediction returned by the prediction endpoints. */
export interface Prediction {
  readonly tagId?: string;
  readonly tagName?: string | null;
  readonly probability?: number;
  readonly boundingBox?: BoundingBox;
}

/** Image tag association. */
export interface ImageTag {
  readonly tagId?: string;
  readonly tagName?: string;
  readonly created?: string;
}

/** A training image. */
export interface Image {
  readonly id?: string;
  readonly created?: string;
  readonly width?: number;
  readonly height?: number;
  readonly originalImageUri?: string;
  readonly resizedImageUri?: string;
  readonly thumbnailUri?: string;
  readonly tags?: readonly ImageTag[];
  readonly regions?: readonly Region[];
}

/** Result of a batch image upload. */
export interface ImageCreateSummary {
  readonly isBatchSuccessful?: boolean;
  readonly images?: readonly {
    readonly sourceUrl?: string;
    readonly status?: string;
    readonly image?: Image;
  }[];
}

/** Result of creating image regions. */
export interface ImageRegionCreateSummary {
  readonly created?: readonly unknown[];
  readonly duplicated?: readonly unknown[];
  readonly exceeded?: readonly unknown[];
}

/** Result of creating image tags. */
export interface ImageTagCreateSummary {
  readonly created?: readonly unknown[];
  readonly duplicated?: readonly unknown[];
  readonly exceeded?: readonly unknown[];
}

/** An export of a trained iteration. */
export interface Export {
  readonly platform?: ExportPlatform;
  readonly status?: string;
  readonly downloadUri?: string;
  readonly flavor?: ExportFlavor | null;
  readonly newerVersionAvailable?: boolean;
}

/** Detailed performance of a trained iteration. */
export interface IterationPerformance {
  readonly precision?: number;
  readonly precisionStdDeviation?: number;
  readonly recall?: number;
  readonly recallStdDeviation?: number;
  readonly averagePrecision?: number | null;
  readonly perTagPerformance?: readonly {
    readonly id?: string;
    readonly name?: string;
    readonly precision?: number;
    readonly recall?: number;
  }[];
}

/** Per-image performance entry. */
export interface ImagePerformance {
  readonly id?: string;
  readonly created?: string;
  readonly width?: number;
  readonly height?: number;
  readonly imageUri?: string;
  readonly thumbnailUri?: string;
  readonly predictions?: readonly Prediction[];
  readonly tags?: readonly ImageTag[];
  readonly regions?: readonly Region[];
}

/** Result of a quick test or region proposal request. */
export interface ImagePrediction {
  readonly id?: string;
  readonly project?: string;
  readonly iteration?: string;
  readonly created?: string;
  readonly predictions?: readonly Prediction[];
}

/** Region proposals for one image. */
export interface ImageRegionProposal {
  readonly projectId?: string;
  readonly imageId?: string;
  readonly proposals?: readonly {
    readonly confidence?: number;
    readonly boundingBox?: BoundingBox;
  }[];
}

/** Token used to page through stored predictions. */
export interface PredictionQueryToken {
  readonly session?: string;
  readonly continuation?: string;
  readonly maxCount?: number;
  readonly orderBy?: OrderBy | "Suggested";
  readonly tags?: readonly {
    readonly id?: string;
    readonly minThreshold?: number;
    readonly maxThreshold?: number;
  }[];
  readonly iterationId?: string | null;
  readonly startTime?: string | null;
  readonly endTime?: string | null;
  readonly application?: string;
}

/** Paged stored predictions. */
export interface PredictionQueryResult {
  readonly results?: readonly ImagePerformance[];
  readonly token?: PredictionQueryToken;
}

/** Token used to page through suggested tags and regions. */
export interface SuggestedTagAndRegionQueryToken {
  readonly tagIds?: readonly string[];
  readonly threshold?: number;
  readonly session?: string;
  readonly continuation?: string;
  readonly maxCount?: number;
  readonly sortBy?: "UncertaintyAscending" | "UncertaintyDescending";
}

/** Paged suggested tags and regions. */
export interface SuggestedTagAndRegionQuery {
  readonly results?: readonly {
    readonly id?: string;
    readonly project?: string;
    readonly iteration?: string;
    readonly created?: string;
    readonly predictions?: readonly Prediction[];
    readonly predictionUncertainty?: number;
  }[];
  readonly token?: SuggestedTagAndRegionQueryToken;
}

/** Constructor options for the training client. */
export interface ClientOptions {
  /** Service root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value for the required `Training-Key` header. */
  apiKey?: string;
  /** Refreshes {@link ClientOptions.apiKey} once on `401` (single-flight). */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 401 refreshes, 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Image listing query shared by the tagged/untagged/performance endpoints. */
export interface ImageQuery {
  iterationId?: string;
  tagIds?: readonly string[];
  orderBy?: OrderBy;
  take?: number;
  skip?: number;
  readonly [key: string]: QueryValue | readonly QueryValue[] | undefined;
}
