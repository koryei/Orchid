/**
 * TypeScript types for the Azure API Management resource manager API
 * (api-version 2022-04-01-preview, logger operations).
 *
 * Derived from the OpenAPI 3.0 document in
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-18.json`
 * which describes `ApiManagementClient` served by `https://management.azure.com`.
 */

/** Free-form JSON object used where the specification keeps an open object. */
export type JsonObject = Record<string, unknown>;

/** Logger kind discriminator used by the logger contract. */
export type LoggerType = "azureEventHub" | "applicationInsights";

/** Error envelope returned by every failing management-plane response. */
export interface ErrorResponse {
  error?: {
    code?: string;
    message?: string;
    details?: JsonObject[] | null;
    innerError?: JsonObject | null;
  };
}

/** Properties of a logger resource. */
export interface LoggerContractProperties {
  /** Logger type: Event Hub or Application Insights. */
  loggerType: LoggerType;
  /** Friendly logger description. */
  description?: string;
  /** Logger credentials, e.g. `{ name, connectionString }` for Event Hub. */
  credentials: Record<string, string>;
  /** Whether the logger buffers events before publishing. */
  isBuffered?: boolean;
  /** Azure resource id of the target Event Hub or Application Insights resource. */
  resourceId?: string;
}

/** Logger resource as returned by `GET`/`PUT`/`PATCH`. */
export interface LoggerContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: LoggerContractProperties;
}

/** Patchable logger properties for `PATCH`. */
export interface LoggerUpdateContractProperties {
  loggerType?: LoggerType;
  description?: string;
  credentials?: Record<string, string>;
  isBuffered?: boolean;
}

/** Body for `PATCH .../loggers/{loggerId}`. */
export interface LoggerUpdateContract {
  properties?: LoggerUpdateContractProperties;
}

/** Paged logger collection returned by `GET .../loggers`. */
export interface LoggerCollection {
  value: LoggerContract[];
  count?: number;
  nextLink?: string;
}
