/**
 * Bound convenience methods for every RGD operation.
 *
 * Each method is a thin, typed wrapper over the generic `request` dispatcher;
 * the dispatcher performs all hostile-input validation.
 */
import { pathParamNames, type HttpMethod, type OperationSpec, type RequestOptions } from "../core.js";
import { ALL_OPERATIONS } from "./operations.js";
import type { SdkMethods } from "./method-types.js";

/** The generic dispatcher every bound method calls into. */
export interface Dispatcher {
  request<T = unknown>(method: HttpMethod, pathTemplate: string, options?: RequestOptions): Promise<T>;
}

/** Erased shape of one bound convenience method. */
export type BoundMethod = (this: Dispatcher, ...args: unknown[]) => Promise<unknown>;

const arg = (params: { [key: string]: string | number | boolean }, name: string, value: unknown): void => {
  if (value !== undefined && value !== null) {
    params[name] = value as string | number | boolean;
  }
};

/** Binds one operation: path parameters first, then the optional JSON body. */
const bind = (spec: OperationSpec): BoundMethod => {
  const names = pathParamNames(spec.path);
  return function (this: Dispatcher, ...values: unknown[]): Promise<unknown> {
    const params: { [key: string]: string | number | boolean } = {};
    names.forEach((name, index) => arg(params, name, values[index]));
    const options: { params: typeof params; body?: unknown } = { params };
    if (spec.body) options.body = values[names.length];
    return this.request(spec.method, spec.path, options);
  };
};

const buildTable = (): { [key: string]: BoundMethod } => {
  const table: { [key: string]: BoundMethod } = {};
  for (const spec of ALL_OPERATIONS) {
    if (!Object.prototype.hasOwnProperty.call(table, spec.operationId)) {
      table[spec.operationId] = bind(spec);
    }
  }
  return table;
};

/** Bound methods keyed by operationId, generated from the operation table. */
export const SDK_METHODS: SdkMethods = buildTable() as unknown as SdkMethods;

/** Every distinct operationId exposed as a bound method. */
export const SDK_METHOD_NAMES: readonly string[] = Object.keys(SDK_METHODS);

export type { SdkMethods };
