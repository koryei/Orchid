/**
 * Typed data model for the Azure API Management developer portal
 * content types / content items API (2023-03-01-preview).
 *
 * Shapes mirror the `definitions` of the published OpenAPI document.
 */

/** A property of a developer portal content type. */
export interface ContentTypeProperty {
  /** Identifier of the property. */
  id?: string;
  /** Display name of the property. */
  name?: string;
  /** Description of the property. */
  description?: string;
  /** JSON schema type of the property value. */
  type?: string;
  /** JSON schema validation keywords applied to the property value. */
  validation?: Record<string, unknown>;
  /** Whether the property is required. */
  required?: boolean;
  /** Whether the property is secret and never returned on reads. */
  secret?: boolean;
  /** Whether the property was created by a built-in content type. */
  readOnly?: boolean;
}

/** A developer portal content type contract. */
export interface ContentTypeContract {
  /** Resource identifier. */
  id?: string;
  /** Resource name (the content type identifier). */
  name?: string;
  /** Resource type. */
  type?: string;
  /** Properties of the content type. */
  properties?: {
    /** Unique identifier of the content type. */
    id?: string;
    /** Human readable name of the content type. */
    name?: string;
    /** Description of the content type. */
    description?: string;
    /** Schema describing the content type's content items. */
    schema?: Record<string, unknown>;
    /** Version of the content type schema. */
    version?: string;
  };
}

/** Paged collection of content type contracts. */
export interface ContentTypeCollection {
  value?: ContentTypeContract[];
  /** Next page link, if any. */
  nextLink?: string;
  /** Total number of records. */
  count?: number;
}

/** A developer portal content item contract. */
export interface ContentItemContract {
  /** Resource identifier. */
  id?: string;
  /** Resource name (the content item identifier). */
  name?: string;
  /** Resource type. */
  type?: string;
  /** Properties of the content item. */
  properties?: Record<string, unknown>;
}

/** Paged collection of content item contracts. */
export interface ContentItemCollection {
  value?: ContentItemContract[];
  /** Next page link, if any. */
  nextLink?: string;
  /** Total number of records. */
  count?: number;
}

/** Error detail entry. */
export interface ErrorDetail {
  code?: string;
  message?: string;
  target?: string;
}

/** Error envelope returned by the API for non-2xx responses. */
export interface ErrorResponse {
  error?: {
    code?: string;
    message?: string;
    details?: ErrorDetail[];
  };
}
