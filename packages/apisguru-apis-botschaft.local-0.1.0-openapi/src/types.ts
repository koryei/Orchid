/**
 * JSON value model and OpenAPI component schemas for the Botschaft API.
 */

/** A JSON primitive value. */
export type JsonPrimitive = string | number | boolean | null;

/** A JSON object with string keys. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Any JSON value. */
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

/** Runtime configuration exposed by `GET /config`. */
export interface Config {
  providers: JsonObject;
  topics: JsonValue[];
}

/** A single validation problem reported by FastAPI on a 422 response. */
export interface ValidationError {
  loc: string[];
  msg: string;
  type: string;
}

/** Envelope of validation problems returned on a 422 response. */
export interface HttpValidationError {
  detail?: ValidationError[];
}

/** Body of `POST /discord`. */
export interface DiscordMessageRequest {
  channel: string;
  message?: string;
  base64_message?: string;
}

/** Body of `POST /slack`. */
export interface SlackMessageRequest {
  channel: string;
  message?: string;
  base64_message?: string;
}

/** Body of `POST /sns`. */
export interface SnsMessageRequest {
  message?: string;
  base64_message?: string;
}

/** Body of `POST /twilio`. */
export interface TwilioMessageRequest {
  to: string;
  message?: string;
  base64_message?: string;
}
