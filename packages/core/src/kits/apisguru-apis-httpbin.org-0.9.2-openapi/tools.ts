import { z } from "zod";
import { SDK_ENDPOINTS } from "./endpoints";
import {
  bindTools,
  buildServer,
  jsonValue,
  makeTool,
  safeRecord,
  segment,
  type McpServer,
  type McpTool,
} from "./mcp-core";
import { HttpbinClient } from "./client";
import type { ResponseKind } from "./types";

const MAX_STRING = 4096;

const anythingShape = {
  body: jsonValue.optional(),
  headers: safeRecord(z.string().max(MAX_STRING)).optional(),
  query: safeRecord(z.string().max(MAX_STRING)).optional(),
};

const credentialsShape = { user: segment(), passwd: segment() };
const freeformShape = { query: safeRecord(z.string().max(MAX_STRING)).optional() };
const delayShape = { delay: z.number().int().min(0).max(10) };
const statusShape = { codes: z.string().min(1).max(MAX_STRING) };
const redirectShape = { n: z.number().int().min(1) };
const redirectToShape = { url: z.string().min(1).max(MAX_STRING), status_code: z.number().int().optional() };
const qopShape = { qop: z.enum(["auth", "auth-int"]) };
const algorithmShape = { algorithm: z.enum(["MD5", "SHA-256", "SHA-512"]) };

const ANYTHING_OPS = new Set([
  "deleteAnything",
  "getAnything",
  "patchAnything",
  "postAnything",
  "putAnything",
  "traceAnything",
  "deleteRequest",
  "patchRequest",
  "postRequest",
  "putRequest",
]);

const ANYTHING_PARAM_OPS = new Set([
  "deleteAnythingParam",
  "getAnythingParam",
  "patchAnythingParam",
  "postAnythingParam",
  "putAnythingParam",
  "traceAnythingParam",
]);

const DELAY_OPS = new Set(["deleteDelay", "getDelay", "patchDelay", "postDelay", "putDelay", "traceDelay"]);
const STATUS_OPS = new Set([
  "deleteStatus",
  "getStatus",
  "patchStatus",
  "postStatus",
  "putStatus",
  "traceStatus",
]);

/** Strict Zod input shape for one operation, keyed by operation id. */
function shapeFor(operationId: string): z.ZodRawShape {
  if (ANYTHING_OPS.has(operationId)) return anythingShape;
  if (ANYTHING_PARAM_OPS.has(operationId)) return { anything: segment(), ...anythingShape };
  if (DELAY_OPS.has(operationId)) return delayShape;
  if (STATUS_OPS.has(operationId)) return statusShape;
  switch (operationId) {
    case "absoluteRedirect":
    case "redirect":
    case "relativeRedirect":
      return redirectShape;
    case "base64":
      return { value: segment() };
    case "basicAuth":
    case "hiddenBasicAuth":
      return credentialsShape;
    case "bearer":
      return { Authorization: z.string().min(1).max(MAX_STRING).optional() };
    case "bytes":
    case "range":
    case "streamBytes":
      return { n: z.number().int().min(0) };
    case "stream":
      return { n: z.number().int().min(1) };
    case "cache":
      return {
        "If-Modified-Since": z.string().max(MAX_STRING).optional(),
        "If-None-Match": z.string().max(MAX_STRING).optional(),
      };
    case "cacheControl":
      return { value: z.number().int().min(0) };
    case "deleteCookies":
    case "setCookies":
    case "getResponseHeaders":
    case "postResponseHeaders":
      return freeformShape;
    case "setNamedCookie":
      return { name: segment(), value: segment() };
    case "digestAuth":
      return { ...qopShape, ...credentialsShape };
    case "digestAuthAlgorithm":
      return { ...qopShape, ...credentialsShape, ...algorithmShape };
    case "digestAuthStaleAfter":
      return { ...qopShape, ...credentialsShape, ...algorithmShape, stale_after: segment() };
    case "drip":
      return {
        duration: z.number().min(0).optional(),
        numbytes: z.number().int().min(0).optional(),
        code: z.number().int().optional(),
        delay: z.number().min(0).optional(),
      };
    case "etag":
      return {
        etag: segment(),
        "If-None-Match": z.string().max(MAX_STRING).optional(),
        "If-Match": z.string().max(MAX_STRING).optional(),
      };
    case "getRequest":
      return { query: safeRecord(z.string().max(MAX_STRING)).optional() };
    case "headers":
    case "userAgent":
      return { headers: safeRecord(z.string().max(MAX_STRING)).optional() };
    case "links":
      return { n: z.number().int().min(1), offset: z.number().int().min(0) };
    case "getRedirectTo":
    case "postRedirectTo":
    case "putRedirectTo":
      return redirectToShape;
    default:
      return {};
  }
}

/** Response decoding strategy for one operation. */
function responseKind(operationId: string): ResponseKind {
  const text = new Set([
    "base64",
    "deny",
    "encodingUtf8",
    "html",
    "imageSvg",
    "links",
    "robotsTxt",
    "stream",
    "xml",
  ]);
  const buffer = new Set([
    "brotli",
    "bytes",
    "deflate",
    "drip",
    "gzip",
    "image",
    "imageJpeg",
    "imagePng",
    "imageWebp",
    "range",
    "streamBytes",
  ]);
  if (text.has(operationId)) return "text";
  if (buffer.has(operationId)) return "arrayBuffer";
  return "auto";
}

const MANUAL_REDIRECT_OPS = new Set([
  "absoluteRedirect",
  "deleteCookies",
  "setCookies",
  "setNamedCookie",
  "deleteRedirectTo",
  "getRedirectTo",
  "patchRedirectTo",
  "postRedirectTo",
  "putRedirectTo",
  "traceRedirectTo",
  "redirect",
  "relativeRedirect",
]);

const QUERY_KEYS: Record<string, readonly string[]> = {
  drip: ["duration", "numbytes", "code", "delay"],
  getRedirectTo: ["url", "status_code"],
};

const HEADER_KEYS: Record<string, readonly string[]> = {
  bearer: ["Authorization"],
  cache: ["If-Modified-Since", "If-None-Match"],
  etag: ["If-None-Match", "If-Match"],
};

const FORM_OPS = new Set(["postRedirectTo", "putRedirectTo"]);

/** 100% of the operations defined in the OpenAPI document. */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((endpoint) =>
  makeTool({
    name: `httpbin_${endpoint.operationId}`,
    description: `${endpoint.method} ${endpoint.path} on the httpbin.org HTTP testing service.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    shape: shapeFor(endpoint.operationId),
    as: responseKind(endpoint.operationId),
    redirect: MANUAL_REDIRECT_OPS.has(endpoint.operationId) ? "manual" : undefined,
    queryKeys: QUERY_KEYS[endpoint.operationId],
    headerKeys: HEADER_KEYS[endpoint.operationId],
    form: FORM_OPS.has(endpoint.operationId),
  })
);

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: HttpbinClient): readonly McpTool[] {
  return bindTools(MCP_TOOLS, client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HttpbinClient = new HttpbinClient()): McpServer {
  return buildServer(MCP_TOOLS, client);
}

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer();
