/**
 * Typed request and response models for the Stoplight API v1.
 *
 * Mirrors `specs/valid/apisguru-apis-stoplight.io-api-v1-openapi.json`.
 */

/** Standard error envelope returned by Stoplight for 4xx/5xx responses. */
export interface StandardError {
  readonly message?: string;
  readonly code?: string | number;
  readonly statusCode?: number;
}

/** Result of anonymously publishing a specification to API Docs. */
export interface AnonPublishResponse {
  readonly url: string;
}

/** Body for `POST /versions/publish/anon` - either inline spec data or a URL. */
export interface AnonPublishRequest {
  /** Inline specification, as a parsed JSON object or a raw YAML/JSON string. */
  readonly specData?: Record<string, unknown> | string;
  /** Remote URL of a Swagger or RAML specification. */
  readonly url?: string;
}

/** Supported export formats for `GET /versions/{versionId}/export/{format}`. */
export type ExportFormat =
  | "oas.json"
  | "oas.yaml"
  | "raml08.yaml"
  | "raml10.yaml"
  | "stoplight.json"
  | "stoplight.yaml";

/** Exported specification document - an object for JSON, a string for YAML. */
export type ExportResponse = Record<string, unknown> | string;

/** Fine-grained import behaviour flags. */
export interface ImportOptions {
  /** Delete endpoints that are absent from the imported specification. */
  readonly removeExtraEndpoints?: boolean;
  /** Delete schemas that are absent from the imported specification. */
  readonly removeExtraSchemas?: boolean;
  /** Delete text sections that are absent from the imported specification. */
  readonly removeExtraTextSections?: boolean;
  /** Delete traits that are absent from the imported specification. */
  readonly removeExtraTraits?: boolean;
}

/** Body for `PUT /versions/{versionId}/import`. */
export interface ImportRequest {
  /** Inline specification, as a parsed JSON object or a raw YAML/JSON string. */
  readonly specData?: Record<string, unknown> | string;
  /** Remote URL of the specification to import. */
  readonly url?: string;
  /** Optional destructive-merge controls. */
  readonly options?: ImportOptions;
}

/** Format of the specification stored on a version after import. */
export type ImportFormat = "RAML08" | "RAML10" | "SWAGGER" | "STOPLIGHTX";

/** Import summary returned by `PUT /versions/{versionId}/import`. */
export interface ImportResult {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly versionId: string;
  readonly schemaCount: number;
  readonly textSectionCount: number;
  readonly traitCount: number;
  readonly endpointCount: number;
  readonly testCount: number;
  readonly format: ImportFormat;
}

/** Envelope returned by `PUT /versions/{versionId}/import`. */
export interface ImportResponse {
  readonly data: ImportResult;
}

/** Publish result returned by `POST /versions/{versionId}/publish`. */
export interface PublishResponse {
  readonly url: string;
  readonly customDomain?: string;
}

/** Unpublish acknowledgement returned by `PUT /versions/{versionId}/unpublish`. */
export interface UnpublishResponse {
  readonly data: Record<string, unknown>;
}
