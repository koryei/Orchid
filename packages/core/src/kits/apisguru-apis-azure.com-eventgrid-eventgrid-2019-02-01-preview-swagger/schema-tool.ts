/**
 * Schema assembly of the Event Grid MCP surface.
 *
 * A tool's strict input schema is derived from its endpoint row: every
 * `{placeholder}` of the path template becomes a required member, the query
 * parameters of a listing operation become optional members, and operations
 * that take a body get its schema.
 */
import { z } from "zod";
import { pathParamNames } from "./endpoints";
import {
  domainBody,
  domainKeyBody,
  domainUpdateBody,
  eventSubscriptionBody,
  eventSubscriptionUpdateBody,
  topicBody,
  topicKeyBody,
  topicUpdateBody,
} from "./schema-bodies";
import { PATH_PARAMS, apiVersion, filter, label, top } from "./schema-params";

/** Request bodies, keyed by the operation id that accepts them. */
export const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  Domains_CreateOrUpdate: domainBody,
  Domains_Update: domainUpdateBody,
  Domains_RegenerateKey: domainKeyBody,
  Topics_CreateOrUpdate: topicBody,
  Topics_Update: topicUpdateBody,
  Topics_RegenerateKey: topicKeyBody,
  EventSubscriptions_CreateOrUpdate: eventSubscriptionBody,
  EventSubscriptions_Update: eventSubscriptionUpdateBody,
};

/** Query parameters accepted by a list operation. */
function queryParams(method: string, path: string): Record<string, z.ZodTypeAny> {
  if (method !== "GET") {
    return {};
  }
  const shape: Record<string, z.ZodTypeAny> = { filter, top };
  if (path.includes("/eventSubscriptions")) {
    shape.label = label;
  }
  return shape;
}

/** Strict input schema of one operation, generated from its path template. */
export function buildToolSchema(method: string, path: string, operationId: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    const schema = PATH_PARAMS[name];
    if (schema !== undefined) {
      shape[name] = schema;
    }
  }
  shape.apiVersion = apiVersion.optional();
  for (const [name, schema] of Object.entries(queryParams(method, path))) {
    shape[name] = schema.optional();
  }
  const body = BODY_SCHEMAS[operationId];
  if (body !== undefined) {
    shape.body = body;
  }
  return z.object(shape).strict();
}
