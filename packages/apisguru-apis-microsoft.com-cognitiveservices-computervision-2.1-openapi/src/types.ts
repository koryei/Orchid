/**
 * TypeScript type definitions for the Microsoft Azure Computer Vision API v2.1.
 *
 * Every interface mirrors a schema of the published OpenAPI document.
 */

/** A bounding box for an area inside an image. */
export interface BoundingRect {
  /** Height measured from the top-left point of the area, in pixels. */
  h: number;
  /** Width measured from the top-left point of the area, in pixels. */
  w: number;
  /** X-coordinate of the top left point of the area, in pixels. */
  x: number;
  /** Y-coordinate of the top left point of the area, in pixels. */
  y: number;
}

/** Image metadata. */
export interface ImageMetadata {
  /** Image format. */
  format?: string | null;
  /** Image height, in pixels. */
  height?: number;
  /** Image width, in pixels. */
  width?: number;
}

/** An object describing whether the image contains adult-oriented content and/or is racy. */
export interface AdultInfo {
  /** Score from 0 to 1 that indicates how much the content is adult-oriented. */
  adultScore?: number;
  /** Score from 0 to 1 that indicates how gory the image is. */
  goreScore?: number;
  /** A value indicating if the image contains adult-oriented content. */
  isAdultContent?: boolean;
  /** A value indicating if the image is gory. */
  isGoryContent?: boolean;
  /** A value indicating if the image is racy. */
  isRacyContent?: boolean;
  /** Score from 0 to 1 that indicates how suggestive the image is. */
  racyScore?: number;
}

/** Color attributes of an image. */
export interface ColorInfo {
  /** Possible accent color. */
  accentColor?: string | null;
  /** Possible dominant background color. */
  dominantColorBackground?: string | null;
  /** Possible dominant foreground color. */
  dominantColorForeground?: string | null;
  /** An array of possible dominant colors. */
  dominantColors?: (string | null)[] | null;
  /** A value indicating if the image is black and white. */
  isBWImg?: boolean;
}

/** An object describing a face rectangle. */
export interface FaceRectangle {
  /** Height measured from the top-left point of the face, in pixels. */
  height?: number;
  /** X-coordinate of the top left point of the face, in pixels. */
  left?: number;
  /** Y-coordinate of the top left point of the face, in pixels. */
  top?: number;
  /** Width measured from the top-left point of the face, in pixels. */
  width?: number;
}

/** An object describing a face identified in the image. */
export interface FaceDescription {
  /** Possible age of the face. */
  age?: number;
  faceRectangle?: FaceRectangle;
  /** Possible gender of the face. */
  gender?: "Male" | "Female" | null;
}

/** An object describing an identified category detail. */
export interface CategoryDetail {
  /** An array of celebrities if any identified. */
  celebrities?: CelebritiesModel[] | null;
  /** An array of landmarks if any identified. */
  landmarks?: LandmarksModel[] | null;
}

/** An object describing an identified category. */
export interface Category {
  detail?: CategoryDetail;
  /** Name of the category. */
  name?: string | null;
  /** Scoring of the category. */
  score?: number;
}

/** An object describing possible celebrity identification. */
export interface CelebritiesModel {
  /** Confidence level for the celebrity recognition, from 0 to 1. */
  confidence?: number;
  faceRectangle?: FaceRectangle;
  /** Name of the celebrity. */
  name?: string | null;
}

/** A landmark recognized in the image. */
export interface LandmarksModel {
  /** Confidence level for the landmark recognition, from 0 to 1. */
  confidence?: number;
  /** Name of the landmark. */
  name?: string | null;
}

/** An object detected inside an image. */
export interface ObjectHierarchy {
  /** Confidence score of having observed the object, from 0 to 1. */
  confidence?: number;
  /** Label for the object. */
  object?: string | null;
  parent?: ObjectHierarchy;
}

/** An object detected in an image. */
export interface DetectedObject {
  /** Confidence score of having observed the object, from 0 to 1. */
  confidence?: number;
  /** Label for the object. */
  object?: string | null;
  parent?: ObjectHierarchy;
  rectangle?: BoundingRect;
}

/** A brand detected in an image. */
export interface DetectedBrand {
  /** Confidence score of having observed the brand, from 0 to 1. */
  confidence?: number;
  /** Label for the brand. */
  name?: string | null;
  rectangle?: BoundingRect;
}

/** An entity observation in the image, along with the confidence score. */
export interface ImageTag {
  /** The level of confidence that the entity was observed. */
  confidence?: number;
  /** Optional hint/details for this tag. */
  hint?: string | null;
  /** Name of the entity. */
  name?: string | null;
}

/** An object providing possible image types and matching confidence levels. */
export interface ImageType {
  /** Confidence level that the image is a clip art. */
  clipArtType?: number;
  /** Confidence level that the image is a line drawing. */
  lineDrawingType?: number;
}

/** An image caption, i.e. a brief description of what the image depicts. */
export interface ImageCaption {
  /** The level of confidence the service has in the caption. */
  confidence?: number;
  /** The text of the caption. */
  text?: string | null;
}

/** A collection of content tags, captions sorted by confidence, and image metadata. */
export interface ImageDescriptionDetails {
  /** A list of captions, sorted by confidence level. */
  captions?: ImageCaption[] | null;
  /** A collection of image tags. */
  tags?: (string | null)[] | null;
}

/** A collection of content tags, along with captions and image metadata. */
export interface ImageDescription {
  description?: ImageDescriptionDetails;
  metadata?: ImageMetadata;
  /** Id of the REST API request. */
  requestId?: string | null;
}

/** Result of the AnalyzeImage operation. */
export interface ImageAnalysis {
  adult?: AdultInfo;
  /** Array of brands detected in the image. */
  brands?: DetectedBrand[] | null;
  /** An array indicating identified categories. */
  categories?: Category[] | null;
  color?: ColorInfo;
  description?: ImageDescriptionDetails;
  /** An array of possible faces within the image. */
  faces?: FaceDescription[] | null;
  imageType?: ImageType;
  metadata?: ImageMetadata;
  /** Array of objects describing what was detected in the image. */
  objects?: DetectedObject[] | null;
  /** Id of the REST API request. */
  requestId?: string | null;
  /** A list of tags with confidence level. */
  tags?: ImageTag[] | null;
}

/** Result of the GetAreaOfInterest operation. */
export interface AreaOfInterestResult {
  areaOfInterest?: BoundingRect;
  metadata?: ImageMetadata;
  /** Id of the REST API request. */
  requestId?: string | null;
}

/** Result of the DetectObjects operation. */
export interface DetectResult {
  metadata?: ImageMetadata;
  /** An array of detected objects. */
  objects?: DetectedObject[] | null;
  /** Id of the REST API request. */
  requestId?: string | null;
}

/** An object describing supported model by name and categories. */
export interface ModelDescription {
  /** Categories of the model. */
  categories?: (string | null)[] | null;
  /** The name of the model. */
  name?: string | null;
}

/** Result of the List Domain Models operation. */
export interface ListModelsResult {
  /** An array of supported models. */
  models?: ModelDescription[] | null;
}

/** Result of image analysis using a specific domain model including metadata. */
export interface DomainModelResults {
  metadata?: ImageMetadata;
  /** Id of the REST API request. */
  requestId?: string | null;
  /** Model-specific response. */
  result?: Record<string, unknown>;
}

/** Information on a recognized word. */
export interface OcrWord {
  /** Bounding box of a recognized word: x, y, width, height. */
  boundingBox?: string | null;
  /** String value of a recognized word. */
  text?: string | null;
}

/** An object describing a single recognized line of text. */
export interface OcrLine {
  /** Bounding box of a recognized line: x, y, width, height. */
  boundingBox?: string | null;
  /** An array of objects representing recognized words. */
  words?: OcrWord[] | null;
}

/** A region consists of multiple lines (e.g. a column of text in a multi-column document). */
export interface OcrRegion {
  /** Bounding box of a recognized region: x, y, width, height. */
  boundingBox?: string | null;
  /** An array of recognized lines of text. */
  lines?: OcrLine[] | null;
}

/** Result of the RecognizePrintedText operation. */
export interface OcrResult {
  /** The BCP-47 language code of the text in the image. */
  language?: string | null;
  /** Orientation of the text recognized in the image, if requested. */
  orientation?: string | null;
  /** An array of regions of recognized text. */
  regions?: OcrRegion[] | null;
  /** The angle, in radians, of the detected text. */
  textAngle?: number;
}

/** The results of a TagImage operation, including tags and image metadata. */
export interface TagResult {
  metadata?: ImageMetadata;
  /** Id of the REST API request. */
  requestId?: string | null;
  /** A list of tags with confidence level. */
  tags?: ImageTag[] | null;
}

/** Error codes returned by the Computer Vision service. */
export type ComputerVisionErrorCode =
  | "InvalidImageFormat"
  | "UnsupportedMediaType"
  | "InvalidImageUrl"
  | "NotSupportedFeature"
  | "NotSupportedImage"
  | "Timeout"
  | "InternalServerError"
  | "InvalidImageSize"
  | "BadArgument"
  | "DetectFaceError"
  | "NotSupportedLanguage"
  | "InvalidThumbnailSize"
  | "InvalidDetails"
  | "InvalidModel"
  | "CancelledRequest"
  | "NotSupportedVisualFeature"
  | "FailedToProcess"
  | "Unspecified"
  | "StorageException";

/** Details about an API request error. */
export interface ComputerVisionError {
  /** The error code. */
  code?: ComputerVisionErrorCode;
  /** A message explaining the error reported by the service. */
  message: string;
  /** A unique request identifier. */
  requestId?: string;
}

/** A JSON document with a URL pointing to the image that is to be analyzed. */
export interface ImageUrl {
  /** Publicly reachable URL of an image. */
  url: string;
}

/** Binary payload returned by the thumbnail operations. */
export interface BinaryResult {
  /** Value of the response Content-Type header. */
  contentType: string;
  /** Raw response bytes. */
  bytes: Uint8Array;
}

/** Domain-specific detail selectors accepted by the analyze operations. */
export type ImageDetails = "Celebrities" | "Landmarks";

/** Visual feature selectors accepted by the analyze operations. */
export type VisualFeature =
  | "ImageType"
  | "Faces"
  | "Adult"
  | "Categories"
  | "Color"
  | "Tags"
  | "Description"
  | "Objects"
  | "Brands";

/** Output languages supported by the description, tag and analyze operations. */
export type ServiceLanguage = "en" | "es" | "ja" | "pt" | "zh";

/** Text languages supported by the OCR operation. */
export type OcrLanguage =
  | "unk"
  | "zh-Hans"
  | "zh-Hant"
  | "cs"
  | "da"
  | "nl"
  | "en"
  | "fi"
  | "fr"
  | "de"
  | "el"
  | "hu"
  | "it"
  | "ja"
  | "ko"
  | "nb"
  | "pl"
  | "pt"
  | "ru"
  | "es"
  | "sv"
  | "tr"
  | "ar"
  | "ro"
  | "sr-Cyrl"
  | "sr-Latn"
  | "sk";
