/**
 * Table-driven dispatch of a flat MCP input object onto the SDK.
 *
 * Path parameters are substituted into the row template, query parameters are
 * appended and the remaining keys form the JSON body (or the multipart image of
 * an upload operation).
 */
import {
  findRow,
  splitInput,
  template,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/endpoints";
import {
  BODY_KEYS,
  FORM_OPERATIONS,
  decodeBase64,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/payloads";
import { imageForm } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/transport";
import type {
  PathValue,
  QueryValue,
  RequestBody,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/types";
import type { TrainingClient } from "./client";

/** One dispatched request: method, path template, path/query values and payload. */
export interface Dispatch {
  readonly method: string;
  readonly path: string;
  readonly pathParams: Record<string, PathValue>;
  readonly query: Record<string, QueryValue>;
  readonly body: RequestBody | undefined;
}

/** Builds the request description of one operation from a flat input object. */
export function plan(operationId: string, input: Record<string, unknown>): Dispatch {
  const row = findRow(operationId);
  const { pathParams, query, body } = splitInput(row, input);
  const bodyKey = BODY_KEYS[operationId];
  let payload: RequestBody | undefined =
    bodyKey === undefined ? body : (body?.[bodyKey] as RequestBody | undefined);
  if (FORM_OPERATIONS.has(operationId)) {
    payload = imageForm(decodeBase64(String(input.imageData)));
  }
  return { method: row.m, path: template(row), pathParams, query, body: payload };
}

/** Runs one operation of the SDK described by a flat input object. */
export function run(
  client: TrainingClient,
  operationId: string,
  input: Record<string, unknown>
): Promise<unknown> {
  const request = plan(operationId, input);
  return client.request(request.method, request.path, request.pathParams, request.query, request.body);
}
