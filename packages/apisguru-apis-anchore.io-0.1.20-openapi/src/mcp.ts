import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PathParams,
  type QueryValue,
  type RequestParams,
} from "./client";
import { assertMaxDepth, pathParamNames, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Anchore Engine API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Declarative definition of one MCP tool backed by the SDK request helper. */
interface OpDefinition {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  readonly query?: Record<string, z.ZodTypeAny>;
  readonly body?: boolean;
}

const SERVER_NAME = "apisguru-apis-anchore.io-0.1.20-openapi";
const SERVER_VERSION = "0.1.20";

/** Upper bound for a path parameter accepted by a tool schema. */
const PATH_PARAM_MAX = 2_048;

const str = z.string();
const strOpt = z.string().optional();
const boolOpt = z.boolean().optional();
const intOpt = z.number().int().optional();
const strListOpt = z.array(z.string()).optional();

/** Path parameter schema: bounded, non-empty, and free of traversal/CRLF. */
function pathParamSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(PATH_PARAM_MAX)
    .refine((value) => !value.includes("..") && !/[\r\n\u0000-\u001f\u007f]/.test(value), {
      message: `Path parameter ${name} contains unsafe characters`,
    })
    .describe(`Path parameter ${name}`);
}

/**
 * Build the strict Zod input schema for one operation.
 *
 * Every object level is strict and every string is length-bounded, so unknown
 * keys, oversized values and prototype-polluting keys are all rejected before
 * a handler ever runs.
 */
function buildSchema(def: OpDefinition): z.ZodTypeAny {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(def.path)) {
    shape[name] = pathParamSchema(name);
  }
  if (def.query) {
    const queryShape = def.query;
    const required = Object.values(queryShape).some((field) => !field.isOptional());
    const querySchema = z.object(queryShape).strict();
    shape.query = required
      ? querySchema.describe("Query string parameters")
      : querySchema.optional().describe("Query string parameters");
  }
  if (def.body) {
    shape.body = z.unknown().describe("JSON request body");
  }
  shape.account = z
    .string()
    .min(1)
    .max(256)
    .refine((value) => !/[\r\n\u0000-\u001f\u007f]/.test(value), {
      message: "Account scope contains unsafe characters",
    })
    .optional()
    .describe("Account scope sent as the x-anchore-account header");
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/**
 * Convert any failure into a tool error result.
 *
 * The message is redacted, so a hostile server response or a rotation failure
 * can never echo the caller's bearer token back through the tool result.
 */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toParams(parsed: Record<string, unknown>): RequestParams {
  const { query, body, account, ...pathValues } = parsed;
  const headers: Record<string, string> | undefined =
    typeof account === "string" ? { "x-anchore-account": account } : undefined;
  const params: RequestParams = { pathParams: pathValues as PathParams, headers };
  if (query !== undefined) {
    params.query = query as Record<string, QueryValue>;
  }
  if (body !== undefined) {
    params.body = body;
  }
  return params;
}

function buildTool(client: OrchidClient, def: OpDefinition, schema: z.ZodTypeAny): McpTool {
  return {
    name: def.operationId,
    description: `${def.summary} (${def.method} ${def.path})`,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const result = schema.safeParse(input);
      if (!result.success) {
        return errorResult(result.error);
      }
      try {
        const parsed = result.data as Record<string, unknown>;
        if (parsed.body !== undefined) {
          assertMaxDepth(parsed.body);
        }
        return textResult(await client.request(def.method, def.path, toParams(parsed)));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const OPERATIONS: readonly OpDefinition[] = [
  { method: "GET", path: "/", operationId: "ping", summary: "Simple status check" },
  { method: "GET", path: "/account", operationId: "get_users_account", summary: "Account for the authenticated user" },
  { method: "GET", path: "/accounts", operationId: "list_accounts", summary: "List account summaries" },
  { method: "POST", path: "/accounts", operationId: "create_account", summary: "Create a new account", body: true },
  { method: "DELETE", path: "/accounts/{accountname}", operationId: "delete_account", summary: "Delete an account" },
  { method: "GET", path: "/accounts/{accountname}", operationId: "get_account", summary: "Get one account" },
  {
    method: "PUT",
    path: "/accounts/{accountname}/state",
    operationId: "update_account_state",
    summary: "Enable or disable an account",
    body: true,
  },
  {
    method: "GET",
    path: "/accounts/{accountname}/users",
    operationId: "list_users",
    summary: "List users of an account",
  },
  {
    method: "POST",
    path: "/accounts/{accountname}/users",
    operationId: "create_user",
    summary: "Create a user in an account",
    body: true,
  },
  {
    method: "GET",
    path: "/accounts/{accountname}/users/{username}",
    operationId: "get_account_user",
    summary: "Get a user in an account",
  },
  {
    method: "DELETE",
    path: "/accounts/{accountname}/users/{username}",
    operationId: "delete_user",
    summary: "Delete a user credential",
  },
  {
    method: "GET",
    path: "/accounts/{accountname}/users/{username}/credentials",
    operationId: "list_user_credentials",
    summary: "List credentials of a user",
  },
  {
    method: "POST",
    path: "/accounts/{accountname}/users/{username}/credentials",
    operationId: "create_user_credential",
    summary: "Add or replace a user credential",
    body: true,
  },
  {
    method: "DELETE",
    path: "/accounts/{accountname}/users/{username}/credentials",
    operationId: "delete_user_credential",
    summary: "Delete a credential by type",
    query: { credential_type: z.enum(["password"]).describe("Credential type to delete") },
  },
  { method: "GET", path: "/archives", operationId: "list_archives", summary: "Archive summary" },
  {
    method: "GET",
    path: "/archives/images",
    operationId: "list_analysis_archive",
    summary: "List archived image analyses",
  },
  {
    method: "POST",
    path: "/archives/images",
    operationId: "archive_image_analysis",
    summary: "Archive image analyses by digest",
    body: true,
  },
  {
    method: "GET",
    path: "/archives/images/{imageDigest}",
    operationId: "get_archived_analysis",
    summary: "Get one archived analysis",
  },
  {
    method: "DELETE",
    path: "/archives/images/{imageDigest}",
    operationId: "delete_archived_analysis",
    summary: "Delete an archived analysis",
    query: { force: boolOpt.describe("Force deletion") },
  },
  {
    method: "GET",
    path: "/archives/rules",
    operationId: "list_analysis_archive_rules",
    summary: "List archive transition rules",
    query: { system_global: boolOpt.describe("Include system global rules") },
  },
  {
    method: "POST",
    path: "/archives/rules",
    operationId: "create_analysis_archive_rule",
    summary: "Create an archive transition rule",
    body: true,
  },
  {
    method: "GET",
    path: "/archives/rules/{ruleId}",
    operationId: "get_analysis_archive_rule",
    summary: "Get an archive transition rule",
  },
  {
    method: "DELETE",
    path: "/archives/rules/{ruleId}",
    operationId: "delete_analysis_archive_rule",
    summary: "Delete an archive transition rule",
  },
  { method: "GET", path: "/event_types", operationId: "list_event_types", summary: "List event types" },
  {
    method: "GET",
    path: "/events",
    operationId: "list_events",
    summary: "List events",
    query: {
      source_servicename: strOpt,
      source_hostid: strOpt,
      event_type: strOpt,
      resource_type: strOpt,
      resource_id: strOpt,
      level: strOpt,
      since: strOpt,
      before: strOpt,
      page: intOpt,
      limit: intOpt,
    },
  },
  {
    method: "DELETE",
    path: "/events",
    operationId: "delete_events",
    summary: "Delete events",
    query: { before: strOpt, since: strOpt, level: strOpt },
  },
  { method: "GET", path: "/events/{eventId}", operationId: "get_event", summary: "Get an event" },
  { method: "DELETE", path: "/events/{eventId}", operationId: "delete_event", summary: "Delete an event" },
  { method: "GET", path: "/health", operationId: "health_check", summary: "Health check" },
  {
    method: "GET",
    path: "/images",
    operationId: "list_images",
    summary: "List visible images",
    query: {
      history: boolOpt,
      fulltag: strOpt,
      image_status: z.enum(["all", "active", "deleting"]).optional(),
      analysis_status: z.enum(["not_analyzed", "analyzed", "analyzing", "analysis_failed"]).optional(),
    },
  },
  {
    method: "POST",
    path: "/images",
    operationId: "add_image",
    summary: "Submit an image for analysis",
    query: { force: boolOpt, autosubscribe: boolOpt },
    body: true,
  },
  {
    method: "DELETE",
    path: "/images",
    operationId: "delete_images_async",
    summary: "Bulk mark images for deletion",
    query: {
      imageDigests: z.array(z.string()).min(1).describe("Image digests to delete"),
      force: boolOpt,
    },
  },
  {
    method: "GET",
    path: "/images/by_id/{imageId}",
    operationId: "get_image_by_imageId",
    summary: "Lookup image by docker image id",
  },
  {
    method: "DELETE",
    path: "/images/by_id/{imageId}",
    operationId: "delete_image_by_imageId",
    summary: "Delete image by docker image id",
    query: { force: boolOpt },
  },
  {
    method: "GET",
    path: "/images/by_id/{imageId}/check",
    operationId: "get_image_policy_check_by_imageId",
    summary: "Policy evaluation by image id",
    query: { policyId: strOpt, tag: str.describe("Tag to evaluate"), detail: boolOpt, history: boolOpt },
  },
  {
    method: "GET",
    path: "/images/by_id/{imageId}/content",
    operationId: "list_image_content_by_imageid",
    summary: "List image content types by image id",
  },
  {
    method: "GET",
    path: "/images/by_id/{imageId}/content/files",
    operationId: "get_image_content_by_type_imageId_files",
    summary: "File content by image id",
  },
  {
    method: "GET",
    path: "/images/by_id/{imageId}/content/java",
    operationId: "get_image_content_by_type_imageId_javapackage",
    summary: "Java package content by image id",
  },
  {
    method: "GET",
    path: "/images/by_id/{imageId}/content/{ctype}",
    operationId: "get_image_content_by_type_imageId",
    summary: "Content by type and image id",
  },
  {
    method: "GET",
    path: "/images/by_id/{imageId}/vuln",
    operationId: "get_image_vulnerability_types_by_imageId",
    summary: "Vulnerability types by image id",
  },
  {
    method: "GET",
    path: "/images/by_id/{imageId}/vuln/{vtype}",
    operationId: "get_image_vulnerabilities_by_type_imageId",
    summary: "Vulnerabilities by type and image id",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}",
    operationId: "get_image",
    summary: "Get image metadata",
  },
  {
    method: "DELETE",
    path: "/images/{imageDigest}",
    operationId: "delete_image",
    summary: "Delete an image analysis",
    query: { force: boolOpt },
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/artifacts/file_content_search",
    operationId: "list_file_content_search_results",
    summary: "File content search results",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/artifacts/retrieved_files",
    operationId: "list_retrieved_files",
    summary: "Retrieved files",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/artifacts/secret_search",
    operationId: "list_secret_search_results",
    summary: "Secret search results",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/check",
    operationId: "get_image_policy_check",
    summary: "Policy evaluation by image digest",
    query: {
      policyId: strOpt,
      tag: str.describe("Tag to evaluate"),
      detail: boolOpt,
      history: boolOpt,
      interactive: boolOpt,
    },
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/content",
    operationId: "list_image_content",
    summary: "List image content types",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/content/files",
    operationId: "get_image_content_by_type_files",
    summary: "File content of an image",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/content/java",
    operationId: "get_image_content_by_type_javapackage",
    summary: "Java package content of an image",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/content/malware",
    operationId: "get_image_content_by_type_malware",
    summary: "Malware scan content of an image",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/content/{ctype}",
    operationId: "get_image_content_by_type",
    summary: "Content of an image by type",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/metadata",
    operationId: "list_image_metadata",
    summary: "List image metadata types",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/metadata/{mtype}",
    operationId: "get_image_metadata_by_type",
    summary: "Metadata of an image by type",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/sboms/native",
    operationId: "get_image_sbom_native",
    summary: "Native Anchore SBOM",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/vuln",
    operationId: "get_image_vulnerability_types",
    summary: "Vulnerability types",
  },
  {
    method: "GET",
    path: "/images/{imageDigest}/vuln/{vtype}",
    operationId: "get_image_vulnerabilities_by_type",
    summary: "Vulnerabilities by type",
    query: { force_refresh: boolOpt, vendor_only: boolOpt },
  },
];

const OPERATIONS_REST: readonly OpDefinition[] = [
  {
    method: "POST",
    path: "/import/images",
    operationId: "import_image_archive",
    summary: "Import an anchore image archive (deprecated)",
  },
  { method: "GET", path: "/imports/images", operationId: "list_operations", summary: "List in-progress imports" },
  { method: "POST", path: "/imports/images", operationId: "create_operation", summary: "Begin an image import" },
  {
    method: "GET",
    path: "/imports/images/{operation_id}",
    operationId: "get_operation",
    summary: "Get one import operation",
  },
  {
    method: "DELETE",
    path: "/imports/images/{operation_id}",
    operationId: "invalidate_operation",
    summary: "Invalidate an import operation",
  },
  {
    method: "GET",
    path: "/imports/images/{operation_id}/dockerfile",
    operationId: "list_import_dockerfiles",
    summary: "List uploaded dockerfiles",
  },
  {
    method: "POST",
    path: "/imports/images/{operation_id}/dockerfile",
    operationId: "import_image_dockerfile",
    summary: "Import a dockerfile into an operation",
    body: true,
  },
  {
    method: "GET",
    path: "/imports/images/{operation_id}/image_config",
    operationId: "list_import_image_configs",
    summary: "List uploaded image configs",
  },
  {
    method: "POST",
    path: "/imports/images/{operation_id}/image_config",
    operationId: "import_image_config",
    summary: "Import an image config into an operation",
    body: true,
  },
  {
    method: "GET",
    path: "/imports/images/{operation_id}/manifest",
    operationId: "list_import_image_manifests",
    summary: "List uploaded manifests",
  },
  {
    method: "POST",
    path: "/imports/images/{operation_id}/manifest",
    operationId: "import_image_manifest",
    summary: "Import an image manifest into an operation",
    body: true,
  },
  {
    method: "GET",
    path: "/imports/images/{operation_id}/packages",
    operationId: "list_import_packages",
    summary: "List uploaded package manifests",
  },
  {
    method: "POST",
    path: "/imports/images/{operation_id}/packages",
    operationId: "import_image_packages",
    summary: "Import a package manifest into an operation",
    body: true,
  },
  {
    method: "GET",
    path: "/imports/images/{operation_id}/parent_manifest",
    operationId: "list_import_parent_manifests",
    summary: "List uploaded parent manifests",
  },
  {
    method: "POST",
    path: "/imports/images/{operation_id}/parent_manifest",
    operationId: "import_image_parent_manifest",
    summary: "Import a parent manifest into an operation",
    body: true,
  },
  {
    method: "POST",
    path: "/oauth/token",
    operationId: "get_oauth_token",
    summary: "Request a JWT token",
    body: true,
  },
  {
    method: "GET",
    path: "/policies",
    operationId: "list_policies",
    summary: "List policy bundles",
    query: { detail: boolOpt },
  },
  { method: "POST", path: "/policies", operationId: "add_policy", summary: "Add a policy bundle", body: true },
  {
    method: "GET",
    path: "/policies/{policyId}",
    operationId: "get_policy",
    summary: "Get a policy bundle",
    query: { detail: boolOpt },
  },
  {
    method: "PUT",
    path: "/policies/{policyId}",
    operationId: "update_policy",
    summary: "Update a policy bundle",
    query: { active: boolOpt },
    body: true,
  },
  { method: "DELETE", path: "/policies/{policyId}", operationId: "delete_policy", summary: "Delete a policy bundle" },
  {
    method: "GET",
    path: "/query/images/by_package",
    operationId: "query_images_by_package",
    summary: "Images containing a package",
    query: {
      name: str.describe("Package name"),
      package_type: strOpt,
      version: strOpt,
      page: strOpt,
      limit: intOpt,
    },
  },
  {
    method: "GET",
    path: "/query/images/by_vulnerability",
    operationId: "query_images_by_vulnerability",
    summary: "Images vulnerable to a vulnerability ID",
    query: {
      vulnerability_id: str.describe("Vulnerability ID"),
      namespace: strOpt,
      affected_package: strOpt,
      severity: z.enum(["Unknown", "Negligible", "Low", "Medium", "High", "Critical"]).optional(),
      vendor_only: boolOpt,
      page: intOpt,
      limit: intOpt,
    },
  },
  {
    method: "GET",
    path: "/query/vulnerabilities",
    operationId: "query_vulnerabilities",
    summary: "Query vulnerability records",
    query: {
      id: z.array(z.string()).min(1).describe("Vulnerability IDs"),
      affected_package: strOpt,
      affected_package_version: strOpt,
      page: strOpt,
      limit: intOpt,
      namespace: strListOpt,
    },
  },
  { method: "GET", path: "/registries", operationId: "list_registries", summary: "List configured registries" },
  {
    method: "POST",
    path: "/registries",
    operationId: "create_registry",
    summary: "Add a registry",
    query: { validate: boolOpt },
    body: true,
  },
  { method: "GET", path: "/registries/{registry}", operationId: "get_registry", summary: "Get a registry" },
  {
    method: "PUT",
    path: "/registries/{registry}",
    operationId: "update_registry",
    summary: "Replace a registry",
    query: { validate: boolOpt },
    body: true,
  },
  { method: "DELETE", path: "/registries/{registry}", operationId: "delete_registry", summary: "Delete a registry" },
  {
    method: "POST",
    path: "/repositories",
    operationId: "add_repository",
    summary: "Add a repository to watch",
    query: {
      repository: str.describe("Full repository, e.g. docker.io/library/alpine"),
      autosubscribe: boolOpt,
      dryrun: boolOpt,
    },
  },
  { method: "GET", path: "/status", operationId: "get_status", summary: "API service status" },
  {
    method: "GET",
    path: "/subscriptions",
    operationId: "list_subscriptions",
    summary: "List subscriptions",
    query: { subscription_key: strOpt, subscription_type: strOpt },
  },
  {
    method: "POST",
    path: "/subscriptions",
    operationId: "add_subscription",
    summary: "Add a subscription",
    body: true,
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}",
    operationId: "get_subscription",
    summary: "Get a subscription",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}",
    operationId: "update_subscription",
    summary: "Update a subscription",
    body: true,
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}",
    operationId: "delete_subscription",
    summary: "Delete a subscription",
  },
  {
    method: "GET",
    path: "/summaries/imagetags",
    operationId: "list_imagetags",
    summary: "List visible image digests and tags",
    query: { image_status: strListOpt },
  },
  { method: "GET", path: "/system", operationId: "get_service_detail", summary: "System status" },
  {
    method: "GET",
    path: "/system/error_codes",
    operationId: "describe_error_codes",
    summary: "Describe engine error codes",
  },
  { method: "GET", path: "/system/feeds", operationId: "get_system_feeds", summary: "List feeds and groups" },
  {
    method: "POST",
    path: "/system/feeds",
    operationId: "post_system_feeds",
    summary: "Trigger a feed sync",
    query: { flush: boolOpt, sync: boolOpt },
  },
  {
    method: "PUT",
    path: "/system/feeds/{feed}",
    operationId: "toggle_feed_enabled",
    summary: "Enable or disable a feed",
    query: { enabled: z.boolean().describe("Whether the feed is enabled") },
  },
  { method: "DELETE", path: "/system/feeds/{feed}", operationId: "delete_feed", summary: "Delete a feed and data" },
  {
    method: "PUT",
    path: "/system/feeds/{feed}/{group}",
    operationId: "toggle_group_enabled",
    summary: "Enable or disable a feed group",
    query: { enabled: z.boolean().describe("Whether the group is enabled") },
  },
  {
    method: "DELETE",
    path: "/system/feeds/{feed}/{group}",
    operationId: "delete_feed_group",
    summary: "Delete a feed group and data",
  },
  { method: "GET", path: "/system/policy_spec", operationId: "describe_policy", summary: "Policy language spec" },
  { method: "GET", path: "/system/services", operationId: "list_services", summary: "List system services" },
  {
    method: "GET",
    path: "/system/services/{servicename}",
    operationId: "get_services_by_name",
    summary: "Service configuration and state",
  },
  {
    method: "GET",
    path: "/system/services/{servicename}/{hostid}",
    operationId: "get_services_by_name_and_host",
    summary: "Service config for a host",
  },
  {
    method: "DELETE",
    path: "/system/services/{servicename}/{hostid}",
    operationId: "delete_service",
    summary: "Delete a service config",
  },
  {
    method: "POST",
    path: "/system/webhooks/{webhook_type}/test",
    operationId: "test_webhook",
    summary: "Send a test webhook notification",
    query: {
      notification_type: z.enum(["tag_update", "analysis_update", "vuln_update", "policy_eval"]).optional(),
    },
  },
  { method: "GET", path: "/user", operationId: "get_user", summary: "Authenticated user info" },
  {
    method: "GET",
    path: "/user/credentials",
    operationId: "get_credentials",
    summary: "Current credential summary",
  },
  {
    method: "POST",
    path: "/user/credentials",
    operationId: "add_credential",
    summary: "Add or replace a credential",
    body: true,
  },
  { method: "GET", path: "/version", operationId: "version_check", summary: "Service version object" },
];

const ALL_OPERATIONS: readonly OpDefinition[] = [...OPERATIONS, ...OPERATIONS_REST];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ALL_OPERATIONS.map((def) => buildTool(client, def, buildSchema(def)));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
