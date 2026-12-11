import { ENDPOINT_ROWS } from "./endpoints/index";
import { pathParams, toEndpoints } from "./endpoints/types";
import type { HttpMethod } from "./endpoints/types";

export type { SDKEndpoint, HttpMethod } from "./endpoints/types";
export { pathParams } from "./endpoints/types";

export const DEFAULT_BASE_URL = "https://api.figshare.com/v2";

export const SDK_ENDPOINTS = toEndpoints(ENDPOINT_ROWS);

export interface RequestOptions {
  baseUrl?: string;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  body?: unknown;
  form?: Record<string, string | Blob>;
  token?: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

export interface SDKResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T | null;
  text: string;
}

export class FigshareError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`Figshare request failed with status ${status}`);
    this.name = "FigshareError";
    this.status = status;
    this.body = body;
  }
}

export function fillPath(template: string, params: Record<string, string | number>): string {
  let out = template;
  for (const name of pathParams(template)) {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`missing path parameter: ${name}`);
    }
    out = out.replace(`{${name}}`, encodeURIComponent(String(value)));
  }
  return out;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | boolean | undefined>
): string {
  const url = new URL(baseUrl.replace(/\/$/, "") + path);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function parseBody(text: string, contentType: string): unknown {
  if (!text) return null;
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

export async function request<T = unknown>(
  method: HttpMethod | string,
  pathTemplate: string,
  pathValues: Record<string, string | number>,
  options: RequestOptions = {}
): Promise<SDKResponse<T>> {
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  const path = fillPath(pathTemplate, pathValues);
  const url = buildUrl(baseUrl, path, options.query ?? {});
  const headers = new Headers(options.headers ?? {});
  if (options.token) headers.set("Authorization", `Bearer ${options.token}`);

  let body: BodyInit | undefined;
  if (options.form) {
    const formData = new FormData();
    for (const [key, value] of Object.entries(options.form)) formData.append(key, value);
    body = formData;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  const controller = new AbortController();
  const signal = options.signal ?? controller.signal;
  const doFetch = options.fetchImpl ?? fetch;
  const init: RequestInit = { method: String(method).toUpperCase(), headers, signal };
  if (body !== undefined) init.body = body;

  const response = await doFetch(url, init);
  const text = await response.text();
  const data = parseBody(text, response.headers.get("content-type") ?? "");
  return {
    status: response.status,
    ok: response.ok,
    headers: response.headers,
    data: data as T | null,
    text,
  };
}

export function createClient(options: RequestOptions = {}) {
  const call = <T = unknown>(
    method: string,
    pathTemplate: string,
    pathValues: Record<string, string | number> = {},
    extra: RequestOptions = {}
  ): Promise<SDKResponse<T>> => request<T>(method, pathTemplate, pathValues, { ...options, ...extra });

  const byOperation: Record<
    string,
    (pathValues?: Record<string, string | number>, extra?: RequestOptions) => Promise<SDKResponse>
  > = {};
  for (const endpoint of SDK_ENDPOINTS) {
    byOperation[endpoint.operationId] = (pathValues = {}, extra = {}) =>
      call(endpoint.method, endpoint.path, pathValues, extra);
  }

  return { request: call, byOperation, endpoints: SDK_ENDPOINTS };
}
