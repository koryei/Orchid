/**
 * TypeScript surface types for the Google Smart Device Management API v1.
 *
 * Hand-written from `specs/valid/apisguru-apis-googleapis.com-smartdevicemanagement-v1-openapi.json`
 * so the SDK stays zero-dependency (no codegen runtime, no schema library).
 */

/** Arbitrary JSON-ish trait bag returned by Google for devices, rooms and structures. */
export type TraitMap = Record<string, unknown>;

/** A structure/room assignment for a device. */
export interface ParentRelation {
  readonly displayName?: string;
  readonly parent?: string;
}

/** Device resource representing an enterprise managed device. */
export interface Device {
  readonly name?: string;
  readonly parentRelations?: readonly ParentRelation[];
  readonly traits?: TraitMap;
  readonly type?: string;
}

/** Room resource representing a sub-space within a structure. */
export interface Room {
  readonly name?: string;
  readonly traits?: TraitMap;
}

/** Structure resource representing an enterprise managed home or hotel room. */
export interface Structure {
  readonly name?: string;
  readonly traits?: TraitMap;
}

/** Request body for `POST /v1/{name}:executeCommand`. */
export interface ExecuteDeviceCommandRequest {
  readonly command?: string;
  readonly params?: TraitMap;
}

/** Response body for `POST /v1/{name}:executeCommand`. */
export interface ExecuteDeviceCommandResponse {
  readonly results?: TraitMap;
}

/** Response body for `GET /v1/{parent}/devices`. */
export interface ListDevicesResponse {
  readonly devices?: readonly Device[];
}

/** Response body for `GET /v1/{parent}/rooms`. */
export interface ListRoomsResponse {
  readonly rooms?: readonly Room[];
}

/** Response body for `GET /v1/{parent}/structures`. */
export interface ListStructuresResponse {
  readonly structures?: readonly Structure[];
}

/** Data format selector accepted by every Google discovery endpoint. */
export type AltFormat = "json" | "media" | "proto";

/** Error format selector (`$.xgafv` query parameter). */
export type XgafvVersion = "1" | "2";

/**
 * Standard Google API System Parameters shared by every operation in the
 * OpenAPI document (`$.xgafv`, `access_token`, `alt`, `callback`, `fields`,
 * `key`, `oauth_token`, `prettyPrint`, `quotaUser`, `upload_protocol`,
 * `uploadType`).
 */
export interface GoogleSystemParameters {
  /** V1 error format. */
  readonly xgafv?: XgafvVersion;
  /** OAuth access token. */
  readonly access_token?: string;
  /** Data format for response. */
  readonly alt?: AltFormat;
  /** JSONP callback name. */
  readonly callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  readonly fields?: string;
  /** API key. */
  readonly key?: string;
  /** OAuth 2.0 token for the current user. */
  readonly oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  readonly prettyPrint?: boolean;
  /** Quota bucket identifier (max 40 characters). */
  readonly quotaUser?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  readonly upload_protocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  readonly uploadType?: string;
}
