/**
 * Table-driven dispatch for the Azure Data Factory SDK: one operation id plus
 * a parameter bag is resolved against the endpoint manifest, so a package only
 * declares thin named methods instead of hand-written URL building.
 */
import { ENDPOINT_BY_ID } from "./endpoints";
import { DataFactoryTransport } from "./transport";
import type { QueryValue, RequestOptions } from "./types";

/** Query parameters each operation accepts besides `api-version`. */
export const EXTRA_QUERY: Readonly<Record<string, readonly string[]>> = {
  "ActivityRuns_ListByPipelineRun": ["startTime", "endTime", "status", "activityName", "linkedServiceName"],
  "Triggers_ListRuns": ["startTime", "endTime"],
};

/** Unique `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function asText(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return undefined;
}

/** Flattens a typed parameter object into an indexable bag. */
function toBag(params: object): Record<string, unknown> {
  return { ...params };
}

/**
 * Transport plus one generic operation call. Named SDK methods are one-line
 * wrappers around {@link DataFactoryClientBase.call}.
 */
export class DataFactoryClientBase extends DataFactoryTransport {
  /** Execute one operation by id with a flat parameter bag. */
  async call<T>(operationId: string, params: object = {}, body?: unknown, options: RequestOptions = {}): Promise<T> {
    const endpoint = ENDPOINT_BY_ID.get(operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const bag = toBag(params);
    const pathValues: Record<string, string | undefined> = {};
    for (const name of pathParamNames(endpoint.path)) {
      pathValues[name] = asText(bag[name]);
    }
    const query: Record<string, QueryValue> = this.versionQuery(asText(bag["apiVersion"]));
    for (const name of EXTRA_QUERY[operationId] ?? []) {
      const value = asText(bag[name]);
      if (value !== undefined) {
        query[name] = value;
      }
    }
    const ifMatch = asText(bag["ifMatch"]);
    return this.request<T>({
      method: endpoint.method,
      template: endpoint.path,
      pathValues,
      query,
      body,
      extraHeaders: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      options,
    });
  }
}
