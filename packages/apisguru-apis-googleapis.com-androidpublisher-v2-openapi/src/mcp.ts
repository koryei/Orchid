import { z } from "zod";
import {
  ApiError,
  AndroidPublisherClient,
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

function opaque(label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(1024)
    .refine(
      (value) => !value.includes("..") && !value.includes("/") && !value.includes("\\"),
      "must not contain path separators or traversal sequences"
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

/** One OpenAPI operation wired into the MCP catalogue. */
interface OperationDef {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly hasBody?: boolean;
  readonly query?: readonly string[];
}

const OPERATIONS: readonly OperationDef[] = [
  {
    operationId: "androidpublisher.edits.insert",
    method: "POST",
    path: "/{packageName}/edits",
    description: "Creates a new edit for an app, populated with the app's current state.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.delete",
    method: "DELETE",
    path: "/{packageName}/edits/{editId}",
    description: "Deletes an edit, abandoning any pending changes.",
  },
  {
    operationId: "androidpublisher.edits.get",
    method: "GET",
    path: "/{packageName}/edits/{editId}",
    description: "Returns information about an active edit.",
  },
  {
    operationId: "androidpublisher.edits.apks.list",
    method: "GET",
    path: "/{packageName}/edits/{editId}/apks",
    description: "Lists the APKs of an edit.",
  },
  {
    operationId: "androidpublisher.edits.apks.upload",
    method: "POST",
    path: "/{packageName}/edits/{editId}/apks",
    description: "Uploads an APK to an edit.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.apks.addexternallyhosted",
    method: "POST",
    path: "/{packageName}/edits/{editId}/apks/externallyHosted",
    description: "Adds an APK hosted at an external URL instead of uploading it.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.deobfuscationfiles.upload",
    method: "POST",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/deobfuscationFiles/{deobfuscationFileType}",
    description: "Uploads the deobfuscation file of the specified APK.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.expansionfiles.get",
    method: "GET",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
    description: "Fetches the expansion file configuration of an APK.",
  },
  {
    operationId: "androidpublisher.edits.expansionfiles.patch",
    method: "PATCH",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
    description: "Updates the expansion file configuration, patch semantics.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.expansionfiles.upload",
    method: "POST",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
    description: "Uploads and attaches a new expansion file to the APK.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.expansionfiles.update",
    method: "PUT",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
    description: "Updates the expansion file configuration to reference another APK.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.apklistings.deleteall",
    method: "DELETE",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings",
    description: "Deletes all APK-specific localized listings for an APK.",
  },
  {
    operationId: "androidpublisher.edits.apklistings.list",
    method: "GET",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings",
    description: "Lists the APK-specific localized listings for an APK.",
  },
  {
    operationId: "androidpublisher.edits.apklistings.delete",
    method: "DELETE",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}",
    description: "Deletes the APK-specific localized listing for a language.",
  },
  {
    operationId: "androidpublisher.edits.apklistings.get",
    method: "GET",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}",
    description: "Fetches the APK-specific localized listing for a language.",
  },
  {
    operationId: "androidpublisher.edits.apklistings.patch",
    method: "PATCH",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}",
    description: "Updates or creates the APK-specific localized listing, patch semantics.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.apklistings.update",
    method: "PUT",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}",
    description: "Updates or creates the APK-specific localized listing.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.bundles.list",
    method: "GET",
    path: "/{packageName}/edits/{editId}/bundles",
    description: "Lists the Android App Bundles of an edit.",
  },
  {
    operationId: "androidpublisher.edits.bundles.upload",
    method: "POST",
    path: "/{packageName}/edits/{editId}/bundles",
    description: "Uploads a new Android App Bundle to an edit.",
    hasBody: true,
    query: ["ackBundleInstallationWarning"],
  },
  {
    operationId: "androidpublisher.edits.details.get",
    method: "GET",
    path: "/{packageName}/edits/{editId}/details",
    description: "Fetches app details for an edit.",
  },
  {
    operationId: "androidpublisher.edits.details.patch",
    method: "PATCH",
    path: "/{packageName}/edits/{editId}/details",
    description: "Updates app details, patch semantics.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.details.update",
    method: "PUT",
    path: "/{packageName}/edits/{editId}/details",
    description: "Updates app details for an edit.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.listings.deleteall",
    method: "DELETE",
    path: "/{packageName}/edits/{editId}/listings",
    description: "Deletes all localized listings from an edit.",
  },
  {
    operationId: "androidpublisher.edits.listings.list",
    method: "GET",
    path: "/{packageName}/edits/{editId}/listings",
    description: "Returns all localized store listings attached to an edit.",
  },
  {
    operationId: "androidpublisher.edits.listings.delete",
    method: "DELETE",
    path: "/{packageName}/edits/{editId}/listings/{language}",
    description: "Deletes a localized store listing.",
  },
  {
    operationId: "androidpublisher.edits.listings.get",
    method: "GET",
    path: "/{packageName}/edits/{editId}/listings/{language}",
    description: "Fetches information about a localized store listing.",
  },
  {
    operationId: "androidpublisher.edits.listings.patch",
    method: "PATCH",
    path: "/{packageName}/edits/{editId}/listings/{language}",
    description: "Creates or updates a localized store listing, patch semantics.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.listings.update",
    method: "PUT",
    path: "/{packageName}/edits/{editId}/listings/{language}",
    description: "Creates or updates a localized store listing.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.images.deleteall",
    method: "DELETE",
    path: "/{packageName}/edits/{editId}/listings/{language}/{imageType}",
    description: "Deletes all images for a language and image type.",
  },
  {
    operationId: "androidpublisher.edits.images.list",
    method: "GET",
    path: "/{packageName}/edits/{editId}/listings/{language}/{imageType}",
    description: "Lists all images for a language and image type.",
  },
  {
    operationId: "androidpublisher.edits.images.upload",
    method: "POST",
    path: "/{packageName}/edits/{editId}/listings/{language}/{imageType}",
    description: "Uploads a new image for a language and image type.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.images.delete",
    method: "DELETE",
    path: "/{packageName}/edits/{editId}/listings/{language}/{imageType}/{imageId}",
    description: "Deletes an image specified by id from the edit.",
  },
  {
    operationId: "androidpublisher.edits.testers.get",
    method: "GET",
    path: "/{packageName}/edits/{editId}/testers/{track}",
    description: "Reads the testers of a track.",
  },
  {
    operationId: "androidpublisher.edits.testers.patch",
    method: "PATCH",
    path: "/{packageName}/edits/{editId}/testers/{track}",
    description: "Updates the testers of a track, patch semantics.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.testers.update",
    method: "PUT",
    path: "/{packageName}/edits/{editId}/testers/{track}",
    description: "Updates the testers of a track.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.tracks.list",
    method: "GET",
    path: "/{packageName}/edits/{editId}/tracks",
    description: "Lists all track configurations for an edit.",
  },
  {
    operationId: "androidpublisher.edits.tracks.get",
    method: "GET",
    path: "/{packageName}/edits/{editId}/tracks/{track}",
    description: "Fetches the track configuration for a track type.",
  },
  {
    operationId: "androidpublisher.edits.tracks.patch",
    method: "PATCH",
    path: "/{packageName}/edits/{editId}/tracks/{track}",
    description: "Updates the track configuration, patch semantics.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.tracks.update",
    method: "PUT",
    path: "/{packageName}/edits/{editId}/tracks/{track}",
    description: "Updates the track configuration for a track type.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.edits.commit",
    method: "POST",
    path: "/{packageName}/edits/{editId}:commit",
    description: "Commits the changes made in an edit back to the app.",
  },
  {
    operationId: "androidpublisher.edits.validate",
    method: "POST",
    path: "/{packageName}/edits/{editId}:validate",
    description: "Checks that an edit can be successfully committed without applying it.",
  },
  {
    operationId: "androidpublisher.inappproducts.list",
    method: "GET",
    path: "/{packageName}/inappproducts",
    description: "Lists all in-app products (subscriptions and managed products) of an app.",
    query: ["maxResults", "startIndex", "token"],
  },
  {
    operationId: "androidpublisher.inappproducts.insert",
    method: "POST",
    path: "/{packageName}/inappproducts",
    description: "Creates a new in-app product for an app.",
    hasBody: true,
    query: ["autoConvertMissingPrices"],
  },
  {
    operationId: "androidpublisher.inappproducts.delete",
    method: "DELETE",
    path: "/{packageName}/inappproducts/{sku}",
    description: "Deletes an in-app product.",
  },
  {
    operationId: "androidpublisher.inappproducts.get",
    method: "GET",
    path: "/{packageName}/inappproducts/{sku}",
    description: "Returns information about an in-app product.",
  },
  {
    operationId: "androidpublisher.inappproducts.patch",
    method: "PATCH",
    path: "/{packageName}/inappproducts/{sku}",
    description: "Updates an in-app product, patch semantics.",
    hasBody: true,
    query: ["autoConvertMissingPrices"],
  },
  {
    operationId: "androidpublisher.inappproducts.update",
    method: "PUT",
    path: "/{packageName}/inappproducts/{sku}",
    description: "Updates an in-app product.",
    hasBody: true,
    query: ["autoConvertMissingPrices"],
  },
  {
    operationId: "androidpublisher.orders.refund",
    method: "POST",
    path: "/{packageName}/orders/{orderId}:refund",
    description: "Refunds a subscription or in-app purchase order.",
    query: ["revoke"],
  },
  {
    operationId: "androidpublisher.purchases.products.get",
    method: "GET",
    path: "/{packageName}/purchases/products/{productId}/tokens/{token}",
    description: "Checks the purchase and consumption status of an in-app item.",
  },
  {
    operationId: "androidpublisher.purchases.subscriptions.get",
    method: "GET",
    path: "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}",
    description: "Checks whether a subscription purchase is valid and returns its expiry time.",
  },
  {
    operationId: "androidpublisher.purchases.subscriptions.cancel",
    method: "POST",
    path: "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:cancel",
    description: "Cancels a subscription purchase; it stays valid until expiry.",
  },
  {
    operationId: "androidpublisher.purchases.subscriptions.defer",
    method: "POST",
    path: "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:defer",
    description: "Defers a subscription purchase until a specified future expiry time.",
    hasBody: true,
  },
  {
    operationId: "androidpublisher.purchases.subscriptions.refund",
    method: "POST",
    path: "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:refund",
    description: "Refunds a subscription purchase while it remains valid until expiry.",
  },
  {
    operationId: "androidpublisher.purchases.subscriptions.revoke",
    method: "POST",
    path: "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:revoke",
    description: "Refunds and immediately revokes a subscription purchase.",
  },
  {
    operationId: "androidpublisher.purchases.voidedpurchases.list",
    method: "GET",
    path: "/{packageName}/purchases/voidedpurchases",
    description: "Lists purchases that were canceled, refunded or charged back.",
    query: ["endTime", "maxResults", "startIndex", "startTime", "token"],
  },
  {
    operationId: "androidpublisher.reviews.list",
    method: "GET",
    path: "/{packageName}/reviews",
    description: "Returns a list of reviews from the last week.",
    query: ["maxResults", "startIndex", "token", "translationLanguage"],
  },
  {
    operationId: "androidpublisher.reviews.get",
    method: "GET",
    path: "/{packageName}/reviews/{reviewId}",
    description: "Returns a single review.",
    query: ["translationLanguage"],
  },
  {
    operationId: "androidpublisher.reviews.reply",
    method: "POST",
    path: "/{packageName}/reviews/{reviewId}:reply",
    description: "Replies to a review, or updates an existing reply.",
    hasBody: true,
  },
];

function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const prefix = status >= 400 ? `${status}: ` : "";
  return { content: [{ type: "text", text: `${prefix}${message}` }], isError: true };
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
    shape.body = z.record(z.unknown()).optional().describe("JSON request body");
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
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
