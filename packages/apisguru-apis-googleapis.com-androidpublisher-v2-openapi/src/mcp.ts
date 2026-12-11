import { z } from "zod";
import {
  ApiError,
  AndroidPublisherClient,
  assertSafePayload,
  type ClientOptions,
  type PathValue,
  type QueryValue,
} from "./client";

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

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Google Play Developer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-androidpublisher-v2-openapi";
const SERVER_VERSION = "v2";
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const MAX_TEXT_CHARS = 16_384;

const packageName = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "must be an Android package name")
  .describe('Android application package name, e.g. "com.example.app"');

const editId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "must be an edit identifier")
  .describe("Identifier of an edit returned by edits_insert");

const versionCode = z
  .union([z.number().int().min(0), z.string().regex(/^\d+$/, "must be a numeric version code")])
  .describe("APK version code");

const language = z
  .string()
  .min(2)
  .max(35)
  .regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, "must be a BCP-47 language tag")
  .describe('BCP-47 language tag, e.g. "de-AT"');

const imageType = z
  .enum([
    "featureGraphic",
    "icon",
    "phoneScreenshots",
    "promoGraphic",
    "sevenInchScreenshots",
    "tenInchScreenshots",
    "tvBanner",
    "tvScreenshots",
    "wearScreenshots",
  ])
  .describe("Image type of a store listing");

const expansionFileType = z.enum(["main", "patch"]).describe("Expansion file type");

const deobfuscationFileType = z.enum(["nativeCode", "proguard"]).describe("Deobfuscation file type");

const track = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "must be a track identifier")
  .describe('Release track, e.g. "production" or "beta"');

/**
 * Opaque identifier: bounded length, no control characters, no path separators
 * and no traversal sequences, so it can never escape its URL segment.
 */
function opaque(label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(1024)
    .refine(
      (value) =>
        !value.includes("..") &&
        !value.includes("/") &&
        !value.includes("\\") &&
        !CONTROL_CHARS.test(value) &&
        !value.includes("%2e") &&
        !value.includes("%2f"),
      "must not contain path separators, traversal sequences or control characters"
    )
    .describe(label);
}

const PATH_FIELDS: Record<string, z.ZodTypeAny> = {
  packageName,
  editId,
  apkVersionCode: versionCode,
  language,
  imageType,
  expansionFileType,
  deobfuscationFileType,
  track,
  imageId: opaque("Image identifier inside a listing"),
  sku: opaque("In-app product SKU"),
  orderId: opaque("Order identifier"),
  productId: opaque("In-app product identifier"),
  subscriptionId: opaque("Subscription identifier"),
  token: opaque("Purchase token"),
  reviewId: opaque("Review identifier"),
};

const QUERY_FIELDS: Record<string, z.ZodTypeAny> = {
  maxResults: z.number().int().min(0).optional().describe("Maximum number of results"),
  startIndex: z.number().int().min(0).optional().describe("Index of the first result"),
  token: z.string().max(1024).optional().describe("Pagination token"),
  translationLanguage: z.string().max(64).optional().describe("Language for review translations"),
  ackBundleInstallationWarning: z
    .boolean()
    .optional()
    .describe("Acknowledge a possible install warning for the bundle"),
  autoConvertMissingPrices: z
    .boolean()
    .optional()
    .describe("Auto-convert prices for regions without an explicit price"),
  revoke: z.boolean().optional().describe("Revoke the purchased item immediately"),
  endTime: z.string().max(64).optional().describe("Newest voided purchase time, in epoch millis"),
  startTime: z.string().max(64).optional().describe("Oldest voided purchase time, in epoch millis"),
};

/**
 * Bounded JSON body. The raw value is inspected before any coercion so that
 * `__proto__`, `constructor` and `prototype` keys, deep nesting and oversized
 * strings are refused instead of being silently absorbed.
 */
const bodySchema = z
  .unknown()
  .superRefine((value, ctx) => {
    if (value === undefined) {
      return;
    }
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "body must be a JSON object" });
      return;
    }
    try {
      assertSafePayload(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "unsafe body",
      });
    }
  })
  .optional()
  .describe("JSON request body");

/** One OpenAPI operation wired into the MCP catalogue. */
interface OperationDef {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly hasBody?: boolean;
  readonly query?: readonly string[];
}

/**
 * Operation table as `[METHOD, path, operationId suffix, description, flags]`
 * where flags is `b` = JSON body and `q:<field>,<field>` = query fields.
 */
const ROWS: readonly (readonly [string, string, string, string, string])[] = [
  ["POST", "/{packageName}/edits", "edits.insert", "Creates a new edit for an app, populated with the app's current state.", "b"],
  ["DELETE", "/{packageName}/edits/{editId}", "edits.delete", "Deletes an edit, abandoning any pending changes.", ""],
  ["GET", "/{packageName}/edits/{editId}", "edits.get", "Returns information about an active edit.", ""],
  ["GET", "/{packageName}/edits/{editId}/apks", "edits.apks.list", "Lists the APKs of an edit.", ""],
  ["POST", "/{packageName}/edits/{editId}/apks", "edits.apks.upload", "Uploads an APK to an edit.", "b"],
  ["POST", "/{packageName}/edits/{editId}/apks/externallyHosted", "edits.apks.addexternallyhosted", "Adds an APK hosted at an external URL instead of uploading it.", "b"],
  ["POST", "/{packageName}/edits/{editId}/apks/{apkVersionCode}/deobfuscationFiles/{deobfuscationFileType}", "edits.deobfuscationfiles.upload", "Uploads the deobfuscation file of the specified APK.", "b"],
  ["GET", "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}", "edits.expansionfiles.get", "Fetches the expansion file configuration of an APK.", ""],
  ["PATCH", "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}", "edits.expansionfiles.patch", "Updates the expansion file configuration, patch semantics.", "b"],
  ["POST", "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}", "edits.expansionfiles.upload", "Uploads and attaches a new expansion file to the APK.", "b"],
  ["PUT", "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}", "edits.expansionfiles.update", "Updates the expansion file configuration to reference another APK.", "b"],
  ["DELETE", "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings", "edits.apklistings.deleteall", "Deletes all APK-specific localized listings for an APK.", ""],
  ["GET", "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings", "edits.apklistings.list", "Lists the APK-specific localized listings for an APK.", ""],
  ["DELETE", "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}", "edits.apklistings.delete", "Deletes the APK-specific localized listing for a language.", ""],
  ["GET", "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}", "edits.apklistings.get", "Fetches the APK-specific localized listing for a language.", ""],
  ["PATCH", "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}", "edits.apklistings.patch", "Updates or creates the APK-specific localized listing, patch semantics.", "b"],
  ["PUT", "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}", "edits.apklistings.update", "Updates or creates the APK-specific localized listing.", "b"],
  ["GET", "/{packageName}/edits/{editId}/bundles", "edits.bundles.list", "Lists the Android App Bundles of an edit.", ""],
  ["POST", "/{packageName}/edits/{editId}/bundles", "edits.bundles.upload", "Uploads a new Android App Bundle to an edit.", "bq:ackBundleInstallationWarning"],
  ["GET", "/{packageName}/edits/{editId}/details", "edits.details.get", "Fetches app details for an edit.", ""],
  ["PATCH", "/{packageName}/edits/{editId}/details", "edits.details.patch", "Updates app details, patch semantics.", "b"],
  ["PUT", "/{packageName}/edits/{editId}/details", "edits.details.update", "Updates app details for an edit.", "b"],
  ["DELETE", "/{packageName}/edits/{editId}/listings", "edits.listings.deleteall", "Deletes all localized listings from an edit.", ""],
  ["GET", "/{packageName}/edits/{editId}/listings", "edits.listings.list", "Returns all localized store listings attached to an edit.", ""],
  ["DELETE", "/{packageName}/edits/{editId}/listings/{language}", "edits.listings.delete", "Deletes a localized store listing.", ""],
  ["GET", "/{packageName}/edits/{editId}/listings/{language}", "edits.listings.get", "Fetches information about a localized store listing.", ""],
  ["PATCH", "/{packageName}/edits/{editId}/listings/{language}", "edits.listings.patch", "Creates or updates a localized store listing, patch semantics.", "b"],
  ["PUT", "/{packageName}/edits/{editId}/listings/{language}", "edits.listings.update", "Creates or updates a localized store listing.", "b"],
  ["DELETE", "/{packageName}/edits/{editId}/listings/{language}/{imageType}", "edits.images.deleteall", "Deletes all images for a language and image type.", ""],
  ["GET", "/{packageName}/edits/{editId}/listings/{language}/{imageType}", "edits.images.list", "Lists all images for a language and image type.", ""],
  ["POST", "/{packageName}/edits/{editId}/listings/{language}/{imageType}", "edits.images.upload", "Uploads a new image for a language and image type.", "b"],
  ["DELETE", "/{packageName}/edits/{editId}/listings/{language}/{imageType}/{imageId}", "edits.images.delete", "Deletes an image specified by id from the edit.", ""],
  ["GET", "/{packageName}/edits/{editId}/testers/{track}", "edits.testers.get", "Reads the testers of a track.", ""],
  ["PATCH", "/{packageName}/edits/{editId}/testers/{track}", "edits.testers.patch", "Updates the testers of a track, patch semantics.", "b"],
  ["PUT", "/{packageName}/edits/{editId}/testers/{track}", "edits.testers.update", "Updates the testers of a track.", "b"],
  ["GET", "/{packageName}/edits/{editId}/tracks", "edits.tracks.list", "Lists all track configurations for an edit.", ""],
  ["GET", "/{packageName}/edits/{editId}/tracks/{track}", "edits.tracks.get", "Fetches the track configuration for a track type.", ""],
  ["PATCH", "/{packageName}/edits/{editId}/tracks/{track}", "edits.tracks.patch", "Updates the track configuration, patch semantics.", "b"],
  ["PUT", "/{packageName}/edits/{editId}/tracks/{track}", "edits.tracks.update", "Updates the track configuration for a track type.", "b"],
  ["POST", "/{packageName}/edits/{editId}:commit", "edits.commit", "Commits the changes made in an edit back to the app.", ""],
  ["POST", "/{packageName}/edits/{editId}:validate", "edits.validate", "Checks that an edit can be successfully committed without applying it.", ""],
  ["GET", "/{packageName}/inappproducts", "inappproducts.list", "Lists all in-app products (subscriptions and managed products) of an app.", "q:maxResults,startIndex,token"],
  ["POST", "/{packageName}/inappproducts", "inappproducts.insert", "Creates a new in-app product for an app.", "bq:autoConvertMissingPrices"],
  ["DELETE", "/{packageName}/inappproducts/{sku}", "inappproducts.delete", "Deletes an in-app product.", ""],
  ["GET", "/{packageName}/inappproducts/{sku}", "inappproducts.get", "Returns information about an in-app product.", ""],
  ["PATCH", "/{packageName}/inappproducts/{sku}", "inappproducts.patch", "Updates an in-app product, patch semantics.", "bq:autoConvertMissingPrices"],
  ["PUT", "/{packageName}/inappproducts/{sku}", "inappproducts.update", "Updates an in-app product.", "bq:autoConvertMissingPrices"],
  ["POST", "/{packageName}/orders/{orderId}:refund", "orders.refund", "Refunds a subscription or in-app purchase order.", "q:revoke"],
  ["GET", "/{packageName}/purchases/products/{productId}/tokens/{token}", "purchases.products.get", "Checks the purchase and consumption status of an in-app item.", ""],
  ["GET", "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}", "purchases.subscriptions.get", "Checks whether a subscription purchase is valid and returns its expiry time.", ""],
  ["POST", "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:cancel", "purchases.subscriptions.cancel", "Cancels a subscription purchase; it stays valid until expiry.", ""],
  ["POST", "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:defer", "purchases.subscriptions.defer", "Defers a subscription purchase until a specified future expiry time.", "b"],
  ["POST", "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:refund", "purchases.subscriptions.refund", "Refunds a subscription purchase while it remains valid until expiry.", ""],
  ["POST", "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:revoke", "purchases.subscriptions.revoke", "Refunds and immediately revokes a subscription purchase.", ""],
  ["GET", "/{packageName}/purchases/voidedpurchases", "purchases.voidedpurchases.list", "Lists purchases that were canceled, refunded or charged back.", "q:endTime,maxResults,startIndex,startTime,token"],
  ["GET", "/{packageName}/reviews", "reviews.list", "Returns a list of reviews from the last week.", "q:maxResults,startIndex,token,translationLanguage"],
  ["GET", "/{packageName}/reviews/{reviewId}", "reviews.get", "Returns a single review.", "q:translationLanguage"],
  ["POST", "/{packageName}/reviews/{reviewId}:reply", "reviews.reply", "Replies to a review, or updates an existing reply.", "b"],
];

const OPERATION_PREFIX = "androidpublisher.";

function queryFields(flags: string): readonly string[] {
  const marker = flags.indexOf("q:");
  if (marker < 0) {
    return [];
  }
  return flags
    .slice(marker + 2)
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
}

const OPERATIONS: readonly OperationDef[] = ROWS.map(([method, path, suffix, description, flags]) => ({
  operationId: OPERATION_PREFIX + suffix,
  method,
  path,
  description,
  hasBody: flags.startsWith("b") || flags.includes("bq:"),
  query: queryFields(flags),
}));

function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0);
}

function capText(text: string): string {
  return text.length > MAX_TEXT_CHARS ? `${text.slice(0, MAX_TEXT_CHARS)}[truncated]` : text;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: capText(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const prefix = status >= 400 ? `${status}: ` : "";
  return { content: [{ type: "text", text: capText(`${prefix}${message}`) }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function collectPathParams(names: readonly string[], input: Record<string, unknown>): Record<string, PathValue> {
  const out: Record<string, PathValue> = {};
  for (const name of names) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") {
      out[name] = value;
    } else {
      throw new Error(`Missing required path parameter: ${name}`);
    }
  }
  return out;
}

function collectQuery(names: readonly string[], input: Record<string, unknown>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const name of names) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[name] = value;
    }
  }
  return out;
}

/** Build a single MCP tool from an operation definition. */
function buildTool(client: AndroidPublisherClient, def: OperationDef): McpTool {
  const pathNames = pathParamNames(def.path);
  const queryNames = def.query ?? [];
  const shape: z.ZodRawShape = {};
  for (const name of pathNames) {
    shape[name] = PATH_FIELDS[name] ?? opaque(name);
  }
  for (const name of queryNames) {
    shape[name] = QUERY_FIELDS[name] ?? z.string().max(1024).optional();
  }
  if (def.hasBody) {
    shape.body = bodySchema;
  }
  const schema = z.object(shape).strict();
  return {
    name: def.operationId.replace(/^androidpublisher\./, "").replace(/\./g, "_"),
    description: `${def.description} (${def.method} ${def.path})`,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed): Promise<unknown> => {
        const values = parsed as Record<string, unknown>;
        const pathParams = collectPathParams(pathNames, values);
        const query = queryNames.length > 0 ? collectQuery(queryNames, values) : undefined;
        const body = def.hasBody ? values.body : undefined;
        return client.call(def.method, def.path, pathParams, body, query);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AndroidPublisherClient): readonly McpTool[] {
  return OPERATIONS.map((def) => buildTool(client, def));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AndroidPublisherClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${capText(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Operation catalogue backing {@link MCP_TOOLS}. */
export const OPERATION_DEFINITIONS: readonly {
  operationId: string;
  method: string;
  path: string;
}[] = OPERATIONS.map((def) => ({
  operationId: def.operationId,
  method: def.method,
  path: def.path,
}));

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AndroidPublisherClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AndroidPublisherClient());

export type { ClientOptions };
