/**
 * Semantic MCP server for the httpbin.org HTTP testing service.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link HttpbinClient}. Schemas are
 * bounded (length, item count, key count, nesting depth) so hostile inputs
 * cannot trigger ReDoS or memory exhaustion, and every key is screened against
 * prototype pollution.
 */
import { z } from "zod";
import {
  ApiError,
  HttpbinClient,
  assertSafeSegment,
  isDangerousKey,
  redact,
  safeEntries,
  type Query,
  type QueryValue,
  type ResponseKind,
} from "./client";

/** Longest accepted string in any MCP input. */
const MAX_STRING = 4096;
/** Maximum entries in any accepted array or record. */
const MAX_ITEMS = 256;
/** Maximum keys in any accepted record. */
const MAX_KEYS = 128;
/** Maximum JSON nesting depth accepted in tool payloads. */
const MAX_DEPTH = 8;
/** Maximum length of a path parameter. */
const MAX_SEGMENT = 2048;

/** A record key that cannot pollute an object prototype. */
const safeKey = z
  .string()
  .min(1)
  .max(256)
  .refine((key) => !isDangerousKey(key), { message: "Prototype-polluting key rejected" });

/** A bounded record whose keys are pollution-safe. */
function safeRecord<T extends z.ZodTypeAny>(value: T): z.ZodType<Record<string, z.output<T>>> {
  return z
    .record(safeKey, value)
    .refine((record) => Object.keys(record).length <= MAX_KEYS, {
      message: `Too many keys (max ${MAX_KEYS})`,
    }) as z.ZodType<Record<string, z.output<T>>>;
}

/** Bounded JSON value schema; depth is capped so recursive inputs terminate. */
function jsonValueAt(depth: number): z.ZodType<unknown> {
  const scalar = z.union([z.string().max(MAX_STRING), z.number(), z.boolean(), z.null()]);
  if (depth <= 0) {
    return scalar;
  }
  return z.union([scalar, z.array(jsonValueAt(depth - 1)).max(MAX_ITEMS), safeRecord(jsonValueAt(depth - 1))]);
}

/** JSON value accepted in request bodies and echoed responses. */
const jsonValue: z.ZodType<unknown> = jsonValueAt(MAX_DEPTH);

/** A bounded, non-empty path parameter. */
const segment = () => z.string().min(1).max(MAX_SEGMENT);

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: HttpbinClient;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context?: McpToolContext) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the httpbin.org API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-httpbin.org-0.9.2-openapi";
const SERVER_VERSION = "0.9.2";

function fill(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafeSegment(key, String(value)));
  });
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (typeof data === "string") {
    text = data;
  } else if (data instanceof ArrayBuffer) {
    text = new TextDecoder().decode(data);
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safeMessage = redact(message).slice(0, 512);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safeMessage}` : safeMessage }],
    isError: true,
  };
}

interface ToolConfig<Shape extends z.ZodRawShape> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly shape: Shape;
  readonly as?: ResponseKind;
  readonly redirect?: RequestRedirect;
  readonly form?: boolean;
  readonly queryKeys?: readonly string[];
  readonly headerKeys?: readonly string[];
}

function makeTool<Shape extends z.ZodRawShape>(config: ToolConfig<Shape>): McpTool {
  const inputSchema = z.object(config.shape).strict();
  const queryKeys = new Set(config.queryKeys ?? []);
  const headerKeys = new Set(config.headerKeys ?? []);
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema,
    handler: async (input: unknown, context: McpToolContext = { client: new HttpbinClient() }) => {
      const validated = inputSchema.safeParse(input);
      if (!validated.success) {
        return errorResult(validated.error);
      }
      const rest: Record<string, unknown> = {};
      for (const [key, value] of safeEntries(validated.data as Record<string, unknown>)) {
        rest[key] = value;
      }
      const query: Query = {};
      for (const [key, value] of safeEntries(rest.query as Record<string, unknown> | undefined)) {
        query[key] = value as QueryValue;
      }
      const headers: Record<string, string> = {};
      for (const [key, value] of safeEntries(rest.headers as Record<string, unknown> | undefined)) {
        headers[key] = String(value);
      }
      const body = rest.body;
      delete rest.query;
      delete rest.headers;
      delete rest.body;

      const pathParams: Record<string, string | number> = {};
      for (const key of Object.keys(rest)) {
        const value = rest[key];
        if (value === undefined) {
          continue;
        }
        if (config.path.includes(`{${key}}`)) {
          pathParams[key] = value as string | number;
          delete rest[key];
        } else if (queryKeys.has(key)) {
          query[key] = value as QueryValue;
          delete rest[key];
        } else if (headerKeys.has(key)) {
          headers[key] = String(value);
          delete rest[key];
        }
      }

      let payload: unknown = body;
      if (config.form) {
        const params = new URLSearchParams();
        for (const [key, value] of safeEntries(rest)) {
          if (value !== undefined && value !== null) {
            params.set(key, String(value));
          }
        }
        payload = params.toString();
        headers["Content-Type"] = "application/x-www-form-urlencoded";
      }

      try {
        const data = await context.client.request(config.method, fill(config.path, pathParams), {
          query,
          headers,
          body: payload,
          as: config.as,
          redirect: config.redirect,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const anythingShape = {
  body: jsonValue.optional().describe("Arbitrary request payload echoed back by httpbin."),
  headers: safeRecord(z.string().max(MAX_STRING)).optional().describe("Extra request headers."),
  query: safeRecord(z.string().max(MAX_STRING)).optional().describe("Extra query-string parameters."),
};

const credentialsShape = {
  user: segment().describe("Username expected by the auth challenge."),
  passwd: segment().describe("Password expected by the auth challenge."),
};

const freeformShape = {
  query: safeRecord(z.string().max(MAX_STRING))
    .optional()
    .describe("Free-form query-string parameters (cookies/headers to set)."),
};

const delayShape = {
  delay: z.number().int().min(0).max(10).describe("Delay in seconds (max 10)."),
};

const statusShape = {
  codes: z
    .string()
    .min(1)
    .max(MAX_STRING)
    .describe("Status code(s) to return, e.g. '418', or a comma separated list to pick one at random."),
};

const redirectShape = {
  n: z.number().int().min(1).describe("Number of chained redirects."),
};

const redirectToShape = {
  url: z.string().min(1).max(MAX_STRING).describe("Absolute or relative URL to redirect to."),
  status_code: z.number().int().optional().describe("Redirect status code, defaults to 302."),
};

const authOptions = { ...credentialsShape };

/** 100% of the operations defined in the OpenAPI document. */
export const MCP_TOOLS: readonly McpTool[] = [
  makeTool({
    name: "httpbin_absoluteRedirect",
    description: "Absolutely 302 redirects n times, following absolute Location URLs.",
    method: "GET",
    path: "/absolute-redirect/{n}",
    operationId: "absoluteRedirect",
    shape: redirectShape,
    redirect: "manual",
  }),
  makeTool({
    name: "httpbin_deleteAnything",
    description: "Returns anything passed in the DELETE request.",
    method: "DELETE",
    path: "/anything",
    operationId: "deleteAnything",
    shape: anythingShape,
  }),
  makeTool({
    name: "httpbin_getAnything",
    description: "Returns anything passed in the GET request.",
    method: "GET",
    path: "/anything",
    operationId: "getAnything",
    shape: anythingShape,
  }),
  makeTool({
    name: "httpbin_patchAnything",
    description: "Returns anything passed in the PATCH request.",
    method: "PATCH",
    path: "/anything",
    operationId: "patchAnything",
    shape: anythingShape,
  }),
  makeTool({
    name: "httpbin_postAnything",
    description: "Returns anything passed in the POST request.",
    method: "POST",
    path: "/anything",
    operationId: "postAnything",
    shape: anythingShape,
  }),
  makeTool({
    name: "httpbin_putAnything",
    description: "Returns anything passed in the PUT request.",
    method: "PUT",
    path: "/anything",
    operationId: "putAnything",
    shape: anythingShape,
  }),
  makeTool({
    name: "httpbin_traceAnything",
    description: "Returns anything passed in the TRACE request.",
    method: "TRACE",
    path: "/anything",
    operationId: "traceAnything",
    shape: anythingShape,
  }),
  makeTool({
    name: "httpbin_deleteAnythingParam",
    description: "Returns anything passed in the DELETE request under an arbitrary path segment.",
    method: "DELETE",
    path: "/anything/{anything}",
    operationId: "deleteAnythingParam",
    shape: { anything: segment().describe("Arbitrary path segment echoed back."), ...anythingShape },
  }),
  makeTool({
    name: "httpbin_getAnythingParam",
    description: "Returns anything passed in the GET request under an arbitrary path segment.",
    method: "GET",
    path: "/anything/{anything}",
    operationId: "getAnythingParam",
    shape: { anything: segment().describe("Arbitrary path segment echoed back."), ...anythingShape },
  }),
  makeTool({
    name: "httpbin_patchAnythingParam",
    description: "Returns anything passed in the PATCH request under an arbitrary path segment.",
    method: "PATCH",
    path: "/anything/{anything}",
    operationId: "patchAnythingParam",
    shape: { anything: segment().describe("Arbitrary path segment echoed back."), ...anythingShape },
  }),
  makeTool({
    name: "httpbin_postAnythingParam",
    description: "Returns anything passed in the POST request under an arbitrary path segment.",
    method: "POST",
    path: "/anything/{anything}",
    operationId: "postAnythingParam",
    shape: { anything: segment().describe("Arbitrary path segment echoed back."), ...anythingShape },
  }),
  makeTool({
    name: "httpbin_putAnythingParam",
    description: "Returns anything passed in the PUT request under an arbitrary path segment.",
    method: "PUT",
    path: "/anything/{anything}",
    operationId: "putAnythingParam",
    shape: { anything: segment().describe("Arbitrary path segment echoed back."), ...anythingShape },
  }),
  makeTool({
    name: "httpbin_traceAnythingParam",
    description: "Returns anything passed in the TRACE request under an arbitrary path segment.",
    method: "TRACE",
    path: "/anything/{anything}",
    operationId: "traceAnythingParam",
    shape: { anything: segment().describe("Arbitrary path segment echoed back."), ...anythingShape },
  }),
  makeTool({
    name: "httpbin_base64",
    description: "Decodes the given base64url-encoded string.",
    method: "GET",
    path: "/base64/{value}",
    operationId: "base64",
    shape: {
      value: segment().describe("Base64url-encoded value, e.g. 'SFRUUEJJTiBpcyBhd2Vzb21l'."),
    },
    as: "text",
  }),
  makeTool({
    name: "httpbin_basicAuth",
    description: "Prompts for authorization using HTTP Basic Auth.",
    method: "GET",
    path: "/basic-auth/{user}/{passwd}",
    operationId: "basicAuth",
    shape: authOptions,
  }),
  makeTool({
    name: "httpbin_bearer",
    description: "Prompts for authorization using bearer authentication.",
    method: "GET",
    path: "/bearer",
    operationId: "bearer",
    shape: {
      Authorization: z
        .string()
        .min(1)
        .max(MAX_STRING)
        .optional()
        .describe("Bearer token, e.g. 'Bearer my-token'."),
    },
    headerKeys: ["Authorization"],
  }),
  makeTool({
    name: "httpbin_brotli",
    description: "Returns Brotli-encoded data.",
    method: "GET",
    path: "/brotli",
    operationId: "brotli",
    shape: {},
    as: "arrayBuffer",
  }),
  makeTool({
    name: "httpbin_bytes",
    description: "Returns n random bytes generated with the given seed.",
    method: "GET",
    path: "/bytes/{n}",
    operationId: "bytes",
    shape: { n: z.number().int().min(0).describe("Number of random bytes to return.") },
    as: "arrayBuffer",
  }),
  makeTool({
    name: "httpbin_cache",
    description: "Returns 304 if If-Modified-Since or If-None-Match is present, otherwise the same as a plain GET.",
    method: "GET",
    path: "/cache",
    operationId: "cache",
    shape: {
      "If-Modified-Since": z.string().max(MAX_STRING).optional().describe("Conditional date header."),
      "If-None-Match": z.string().max(MAX_STRING).optional().describe("Conditional ETag header."),
    },
    headerKeys: ["If-Modified-Since", "If-None-Match"],
  }),
  makeTool({
    name: "httpbin_cacheControl",
    description: "Sets a Cache-Control header for n seconds.",
    method: "GET",
    path: "/cache/{value}",
    operationId: "cacheControl",
    shape: { value: z.number().int().min(0).describe("Cache lifetime in seconds.") },
  }),
  makeTool({
    name: "httpbin_cookies",
    description: "Returns cookie data sent with the request.",
    method: "GET",
    path: "/cookies",
    operationId: "cookies",
    shape: {},
  }),
  makeTool({
    name: "httpbin_deleteCookies",
    description: "Deletes cookie(s) provided by the query string and redirects to the cookie list.",
    method: "GET",
    path: "/cookies/delete",
    operationId: "deleteCookies",
    shape: freeformShape,
    redirect: "manual",
  }),
  makeTool({
    name: "httpbin_setCookies",
    description: "Sets cookie(s) provided by the query string and redirects to the cookie list.",
    method: "GET",
    path: "/cookies/set",
    operationId: "setCookies",
    shape: freeformShape,
    redirect: "manual",
  }),
  makeTool({
    name: "httpbin_setNamedCookie",
    description: "Sets one named cookie and redirects to the cookie list.",
    method: "GET",
    path: "/cookies/set/{name}/{value}",
    operationId: "setNamedCookie",
    shape: {
      name: segment().describe("Cookie name."),
      value: segment().describe("Cookie value."),
    },
    redirect: "manual",
  }),
  makeTool({
    name: "httpbin_deflate",
    description: "Returns Deflate-encoded data.",
    method: "GET",
    path: "/deflate",
    operationId: "deflate",
    shape: {},
    as: "arrayBuffer",
  }),
  makeTool({
    name: "httpbin_deleteDelay",
    description: "Returns a delayed response (max of 10 seconds) for DELETE.",
    method: "DELETE",
    path: "/delay/{delay}",
    operationId: "deleteDelay",
    shape: delayShape,
  }),
  makeTool({
    name: "httpbin_getDelay",
    description: "Returns a delayed response (max of 10 seconds) for GET.",
    method: "GET",
    path: "/delay/{delay}",
    operationId: "getDelay",
    shape: delayShape,
  }),
  makeTool({
    name: "httpbin_patchDelay",
    description: "Returns a delayed response (max of 10 seconds) for PATCH.",
    method: "PATCH",
    path: "/delay/{delay}",
    operationId: "patchDelay",
    shape: delayShape,
  }),
  makeTool({
    name: "httpbin_postDelay",
    description: "Returns a delayed response (max of 10 seconds) for POST.",
    method: "POST",
    path: "/delay/{delay}",
    operationId: "postDelay",
    shape: delayShape,
  }),
  makeTool({
    name: "httpbin_putDelay",
    description: "Returns a delayed response (max of 10 seconds) for PUT.",
    method: "PUT",
    path: "/delay/{delay}",
    operationId: "putDelay",
    shape: delayShape,
  }),
  makeTool({
    name: "httpbin_traceDelay",
    description: "Returns a delayed response (max of 10 seconds) for TRACE.",
    method: "TRACE",
    path: "/delay/{delay}",
    operationId: "traceDelay",
    shape: delayShape,
  }),
  makeTool({
    name: "httpbin_deleteRequest",
    description: "Returns the request's DELETE parameters.",
    method: "DELETE",
    path: "/delete",
    operationId: "deleteRequest",
    shape: anythingShape,
  }),
  makeTool({
    name: "httpbin_deny",
    description: "Returns a page denied by robots.txt rules.",
    method: "GET",
    path: "/deny",
    operationId: "deny",
    shape: {},
    as: "text",
  }),
  makeTool({
    name: "httpbin_digestAuth",
    description: "Prompts for authorization using Digest Auth.",
    method: "GET",
    path: "/digest-auth/{qop}/{user}/{passwd}",
    operationId: "digestAuth",
    shape: {
      qop: z.enum(["auth", "auth-int"]).describe("Quality of protection: 'auth' or 'auth-int'."),
      ...credentialsShape,
    },
  }),
  makeTool({
    name: "httpbin_digestAuthAlgorithm",
    description: "Prompts for authorization using Digest Auth with an explicit algorithm.",
    method: "GET",
    path: "/digest-auth/{qop}/{user}/{passwd}/{algorithm}",
    operationId: "digestAuthAlgorithm",
    shape: {
      qop: z.enum(["auth", "auth-int"]).describe("Quality of protection: 'auth' or 'auth-int'."),
      ...credentialsShape,
      algorithm: z.enum(["MD5", "SHA-256", "SHA-512"]).describe("Digest algorithm."),
    },
  }),
  makeTool({
    name: "httpbin_digestAuthStaleAfter",
    description: "Prompts for authorization using Digest Auth with an algorithm and stale_after setting.",
    method: "GET",
    path: "/digest-auth/{qop}/{user}/{passwd}/{algorithm}/{stale_after}",
    operationId: "digestAuthStaleAfter",
    shape: {
      qop: z.enum(["auth", "auth-int"]).describe("Quality of protection: 'auth' or 'auth-int'."),
      ...credentialsShape,
      algorithm: z.enum(["MD5", "SHA-256", "SHA-512"]).describe("Digest algorithm."),
      stale_after: segment().describe("Stale-after window, e.g. 'never' or a number of seconds."),
    },
  }),
  makeTool({
    name: "httpbin_drip",
    description: "Drips data over a duration after an optional initial delay.",
    method: "GET",
    path: "/drip",
    operationId: "drip",
    shape: {
      duration: z.number().min(0).optional().describe("Seconds over which to drip each byte."),
      numbytes: z.number().int().min(0).optional().describe("Number of bytes to respond with."),
      code: z.number().int().optional().describe("Response status code to return."),
      delay: z.number().min(0).optional().describe("Seconds to delay before responding."),
    },
    queryKeys: ["duration", "numbytes", "code", "delay"],
    as: "arrayBuffer",
  }),
  makeTool({
    name: "httpbin_encodingUtf8",
    description: "Returns a UTF-8 encoded body.",
    method: "GET",
    path: "/encoding/utf8",
    operationId: "encodingUtf8",
    shape: {},
    as: "text",
  }),
  makeTool({
    name: "httpbin_etag",
    description: "Assumes the resource has the given etag and responds to If-None-Match and If-Match appropriately.",
    method: "GET",
    path: "/etag/{etag}",
    operationId: "etag",
    shape: {
      etag: segment().describe("ETag the resource is assumed to have."),
      "If-None-Match": z.string().max(MAX_STRING).optional().describe("Conditional ETag header."),
      "If-Match": z.string().max(MAX_STRING).optional().describe("Conditional ETag header."),
    },
    headerKeys: ["If-None-Match", "If-Match"],
  }),
  makeTool({
    name: "httpbin_getRequest",
    description: "Returns the request's query parameters.",
    method: "GET",
    path: "/get",
    operationId: "getRequest",
    shape: {
      query: safeRecord(z.string().max(MAX_STRING)).optional().describe("Query-string parameters echoed back."),
    },
  }),
  makeTool({
    name: "httpbin_gzip",
    description: "Returns GZip-encoded data.",
    method: "GET",
    path: "/gzip",
    operationId: "gzip",
    shape: {},
    as: "arrayBuffer",
  }),
  makeTool({
    name: "httpbin_headers",
    description: "Returns the incoming request's HTTP headers.",
    method: "GET",
    path: "/headers",
    operationId: "headers",
    shape: {
      headers: safeRecord(z.string().max(MAX_STRING)).optional().describe("Extra headers echoed back."),
    },
  }),
  makeTool({
    name: "httpbin_hiddenBasicAuth",
    description: "Prompts for authorization using HTTP Basic Auth without a WWW-Authenticate challenge.",
    method: "GET",
    path: "/hidden-basic-auth/{user}/{passwd}",
    operationId: "hiddenBasicAuth",
    shape: credentialsShape,
  }),
  makeTool({
    name: "httpbin_html",
    description: "Returns a simple HTML document.",
    method: "GET",
    path: "/html",
    operationId: "html",
    shape: {},
    as: "text",
  }),
  makeTool({
    name: "httpbin_image",
    description: "Returns a simple image of the type suggested by the Accept header.",
    method: "GET",
    path: "/image",
    operationId: "image",
    shape: {},
    as: "arrayBuffer",
  }),
  makeTool({
    name: "httpbin_imageJpeg",
    description: "Returns a simple JPEG image.",
    method: "GET",
    path: "/image/jpeg",
    operationId: "imageJpeg",
    shape: {},
    as: "arrayBuffer",
  }),
  makeTool({
    name: "httpbin_imagePng",
    description: "Returns a simple PNG image.",
    method: "GET",
    path: "/image/png",
    operationId: "imagePng",
    shape: {},
    as: "arrayBuffer",
  }),
  makeTool({
    name: "httpbin_imageSvg",
    description: "Returns a simple SVG image.",
    method: "GET",
    path: "/image/svg",
    operationId: "imageSvg",
    shape: {},
    as: "text",
  }),
  makeTool({
    name: "httpbin_imageWebp",
    description: "Returns a simple WEBP image.",
    method: "GET",
    path: "/image/webp",
    operationId: "imageWebp",
    shape: {},
    as: "arrayBuffer",
  }),
  makeTool({
    name: "httpbin_ip",
    description: "Returns the requester's IP address.",
    method: "GET",
    path: "/ip",
    operationId: "ip",
    shape: {},
  }),
  makeTool({
    name: "httpbin_json",
    description: "Returns a simple JSON document.",
    method: "GET",
    path: "/json",
    operationId: "json",
    shape: {},
  }),
  makeTool({
    name: "httpbin_links",
    description: "Generates a page containing n links to other pages which do the same.",
    method: "GET",
    path: "/links/{n}/{offset}",
    operationId: "links",
    shape: {
      n: z.number().int().min(1).describe("Number of links on the page."),
      offset: z.number().int().min(0).describe("Offset of the page."),
    },
    as: "text",
  }),
  makeTool({
    name: "httpbin_patchRequest",
    description: "Returns the request's PATCH parameters.",
    method: "PATCH",
    path: "/patch",
    operationId: "patchRequest",
    shape: anythingShape,
  }),
  makeTool({
    name: "httpbin_postRequest",
    description: "Returns the request's POST parameters.",
    method: "POST",
    path: "/post",
    operationId: "postRequest",
    shape: anythingShape,
  }),
  makeTool({
    name: "httpbin_putRequest",
    description: "Returns the request's PUT parameters.",
    method: "PUT",
    path: "/put",
    operationId: "putRequest",
    shape: anythingShape,
  }),
  makeTool({
    name: "httpbin_range",
    description: "Streams n random bytes generated with the given seed at the given chunk size per packet.",
    method: "GET",
    path: "/range/{numbytes}",
    operationId: "range",
    shape: { numbytes: z.number().int().min(0).describe("Number of random bytes to stream.") },
    as: "arrayBuffer",
  }),
  makeTool({
    name: "httpbin_deleteRedirectTo",
    description: "Redirects (302/3XX) to the URL given in the request.",
    method: "DELETE",
    path: "/redirect-to",
    operationId: "deleteRedirectTo",
    shape: {},
    redirect: "manual",
  }),
  makeTool({
    name: "httpbin_getRedirectTo",
    description: "Redirects (302/3XX) to the URL given as a query parameter.",
    method: "GET",
    path: "/redirect-to",
    operationId: "getRedirectTo",
    shape: redirectToShape,
    queryKeys: ["url", "status_code"],
    redirect: "manual",
  }),
  makeTool({
    name: "httpbin_patchRedirectTo",
    description: "Redirects (302/3XX) to the URL given in the request.",
    method: "PATCH",
    path: "/redirect-to",
    operationId: "patchRedirectTo",
    shape: {},
    redirect: "manual",
  }),
  makeTool({
    name: "httpbin_postRedirectTo",
    description: "Redirects (302/3XX) to the URL given in the form body.",
    method: "POST",
    path: "/redirect-to",
    operationId: "postRedirectTo",
    shape: redirectToShape,
    form: true,
    redirect: "manual",
  }),
  makeTool({
    name: "httpbin_putRedirectTo",
    description: "Redirects (302/3XX) to the URL given in the form body.",
    method: "PUT",
    path: "/redirect-to",
    operationId: "putRedirectTo",
    shape: redirectToShape,
    form: true,
    redirect: "manual",
  }),
  makeTool({
    name: "httpbin_traceRedirectTo",
    description: "Redirects (302/3XX) to the URL given in the request.",
    method: "TRACE",
    path: "/redirect-to",
    operationId: "traceRedirectTo",
    shape: {},
    redirect: "manual",
  }),
  makeTool({
    name: "httpbin_redirect",
    description: "302 redirects n times.",
    method: "GET",
    path: "/redirect/{n}",
    operationId: "redirect",
    shape: redirectShape,
    redirect: "manual",
  }),
  makeTool({
    name: "httpbin_relativeRedirect",
    description: "Relatively 302 redirects n times.",
    method: "GET",
    path: "/relative-redirect/{n}",
    operationId: "relativeRedirect",
    shape: redirectShape,
    redirect: "manual",
  }),
  makeTool({
    name: "httpbin_getResponseHeaders",
    description: "Returns a set of response headers built from the query string.",
    method: "GET",
    path: "/response-headers",
    operationId: "getResponseHeaders",
    shape: freeformShape,
  }),
  makeTool({
    name: "httpbin_postResponseHeaders",
    description: "Returns a set of response headers built from the query string.",
    method: "POST",
    path: "/response-headers",
    operationId: "postResponseHeaders",
    shape: freeformShape,
  }),
  makeTool({
    name: "httpbin_robotsTxt",
    description: "Returns some robots.txt rules.",
    method: "GET",
    path: "/robots.txt",
    operationId: "robotsTxt",
    shape: {},
    as: "text",
  }),
  makeTool({
    name: "httpbin_deleteStatus",
    description: "Returns the given status code (or a random one from a list) for DELETE.",
    method: "DELETE",
    path: "/status/{codes}",
    operationId: "deleteStatus",
    shape: statusShape,
  }),
  makeTool({
    name: "httpbin_getStatus",
    description: "Returns the given status code (or a random one from a list) for GET.",
    method: "GET",
    path: "/status/{codes}",
    operationId: "getStatus",
    shape: statusShape,
  }),
  makeTool({
    name: "httpbin_patchStatus",
    description: "Returns the given status code (or a random one from a list) for PATCH.",
    method: "PATCH",
    path: "/status/{codes}",
    operationId: "patchStatus",
    shape: statusShape,
  }),
  makeTool({
    name: "httpbin_postStatus",
    description: "Returns the given status code (or a random one from a list) for POST.",
    method: "POST",
    path: "/status/{codes}",
    operationId: "postStatus",
    shape: statusShape,
  }),
  makeTool({
    name: "httpbin_putStatus",
    description: "Returns the given status code (or a random one from a list) for PUT.",
    method: "PUT",
    path: "/status/{codes}",
    operationId: "putStatus",
    shape: statusShape,
  }),
  makeTool({
    name: "httpbin_traceStatus",
    description: "Returns the given status code (or a random one from a list) for TRACE.",
    method: "TRACE",
    path: "/status/{codes}",
    operationId: "traceStatus",
    shape: statusShape,
  }),
  makeTool({
    name: "httpbin_streamBytes",
    description: "Streams n random bytes generated with the given seed at the given chunk size per packet.",
    method: "GET",
    path: "/stream-bytes/{n}",
    operationId: "streamBytes",
    shape: { n: z.number().int().min(0).describe("Number of random bytes to stream.") },
    as: "arrayBuffer",
  }),
  makeTool({
    name: "httpbin_stream",
    description: "Streams n JSON responses.",
    method: "GET",
    path: "/stream/{n}",
    operationId: "stream",
    shape: { n: z.number().int().min(1).describe("Number of JSON documents to stream.") },
    as: "text",
  }),
  makeTool({
    name: "httpbin_userAgent",
    description: "Returns the incoming request's User-Agent header.",
    method: "GET",
    path: "/user-agent",
    operationId: "userAgent",
    shape: {
      headers: safeRecord(z.string().max(MAX_STRING))
        .optional()
        .describe("Extra headers, e.g. a custom User-Agent."),
    },
  }),
  makeTool({
    name: "httpbin_uuid",
    description: "Returns a UUID4.",
    method: "GET",
    path: "/uuid",
    operationId: "uuid",
    shape: {},
  }),
  makeTool({
    name: "httpbin_xml",
    description: "Returns a simple XML document.",
    method: "GET",
    path: "/xml",
    operationId: "xml",
    shape: {},
    as: "text",
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: HttpbinClient): readonly McpTool[] {
  return MCP_TOOLS.map((tool) => ({
    ...tool,
    handler: (input: unknown) => tool.handler(input, { client }),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HttpbinClient = new HttpbinClient()): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer();
