/** Shared types of the Adyen Management API v1 SDK. */

/** Name of one parameter and where it is carried. */
export interface ParameterSpec {
  name: string;
  in: "path" | "query" | "header";
  required: boolean;
}

/** Metadata of one OpenAPI operation. */
export interface EndpointSpec {
  method: string;
  path: string;
  operationId: string;
  summary: string;
  params: ParameterSpec[];
  hasBody: boolean;
}

/** Plain JSON object used for request and response bodies. */
export type JsonObject = Record<string, unknown>;
