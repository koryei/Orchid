import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  MAX_BODY_BYTES,
  assertSafeJson,
  redactSecrets,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Firebase App Check API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-firebaseappcheck-v1beta-openapi";
const SERVER_VERSION = "0.0.1";

/** Longest accepted resource name, query value or string body field. */
export const MAX_SCHEMA_STRING = 1_024;
/** Deepest accepted tool input, checked before Zod ever recurses. */
export const MAX_INPUT_DEPTH = 64;
/** Largest accepted tool input, counted in JSON nodes. */
export const MAX_INPUT_NODES = 20_000;
/** Longest error text echoed back to an MCP caller. */
export const MAX_ERROR_TEXT = 512;

/**
 * Rejects path traversal, encoded separators, backslashes and control
 * characters in a resource name.
 */
export function isUnsafeName(value: string): boolean {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  return [value, decoded].some(
    (candidate) =>
      /(^|[/\\])\.\.?([/\\]|$)/.test(candidate) ||
      /%2e%2e|%2f|%5c/i.test(candidate) ||
      /[\\\u0000-\u001f\u007f]/.test(candidate)
  );
}

function safeName(what: string, example: string): z.ZodEffects<z.ZodString, string, string> {
  return z
    .string()
    .min(1)
    .max(MAX_SCHEMA_STRING)
    .refine((value) => !isUnsafeName(value), {
      message: `${what} must not contain path traversal, encoded separators or control characters`,
    })
    .describe(`${what}, e.g. ${example}`);
}

const resourceName = safeName(
  "Relative resource name",
  "projects/123/services/oauth2.googleapis.com/resourcePolicies/abc"
);
const appName = safeName("Relative app resource name", "projects/123/apps/1:1234567890:ios:abcdef");
const parentName = safeName("Relative parent resource name", "projects/123");
const projectName = safeName("Project resource name", "projects/123");

const jsonBody = z
  .record(z.string(), z.unknown())
  .superRefine((value, ctx) => {
    try {
      assertSafeJson(value);
      if (JSON.stringify(value).length > MAX_BODY_BYTES) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `JSON body exceeds ${MAX_BODY_BYTES} bytes`,
        });
      }
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? redactSecrets(error.message) : "Unsafe JSON body",
      });
    }
  })
  .describe("JSON request body forwarded verbatim to the API operation");

const commonFields = {
  fields: z
    .string()
    .min(1)
    .max(MAX_SCHEMA_STRING)
    .optional()
    .describe("Selector specifying which fields to include in a partial response"),
  prettyPrint: z.boolean().optional().describe("Return response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identity for this call"),
};

const pageFields = {
  pageSize: z.number().int().min(1).optional().describe("Maximum number of items to return"),
  pageToken: z
    .string()
    .min(1)
    .max(MAX_SCHEMA_STRING)
    .optional()
    .describe("Token for the next page of results"),
};

const namesField = z
  .array(z.string().min(1).max(MAX_SCHEMA_STRING))
  .min(1)
  .max(100)
  .describe("Relative resource names of the configurations to retrieve (max 100)");

/** Picks the recognised query parameters out of a parsed tool input. */
function queryOf(input: Record<string, unknown>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const key of ["fields", "prettyPrint", "quotaUser", "pageSize", "pageToken", "filter", "etag", "updateMask"]) {
    const value = input[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  const names = input["names"];
  if (Array.isArray(names)) {
    query["names"] = names.filter((entry): entry is string => typeof entry === "string");
  }
  return query;
}

/**
 * Renders a handler result as MCP text content. An empty (204 No Content)
 * response yields an empty text block rather than the string "undefined".
 */
function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function truncate(text: string): string {
  return text.length > MAX_ERROR_TEXT ? `${text.slice(0, MAX_ERROR_TEXT)}[truncated]` : text;
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = truncate(redactSecrets(raw));
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/**
 * Iteratively bounds an untrusted tool input before any schema recursion, so
 * deep nesting or pathological fan-out can never exhaust the stack.
 */
export function exceedsInputBounds(input: unknown): boolean {
  const stack: { node: unknown; depth: number }[] = [{ node: input, depth: 0 }];
  const seen = new WeakSet<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) break;
    const { node, depth } = entry;
    nodes += 1;
    if (nodes > MAX_INPUT_NODES || depth > MAX_INPUT_DEPTH) {
      return true;
    }
    if (node === null || typeof node !== "object") continue;
    if (seen.has(node)) continue;
    seen.add(node);
    const children = Array.isArray(node) ? node : Object.values(node);
    for (const child of children) {
      stack.push({ node: child, depth: depth + 1 });
    }
  }
  return false;
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  if (exceedsInputBounds(input)) {
    return errorResult(new Error("Tool input exceeds maximum depth or size"));
  }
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (
    client: OrchidClient,
    parsed: z.infer<Schema>
  ) => Promise<unknown>;
}

function buildTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>, client: OrchidClient): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input: unknown) => run(spec.schema, input, async (parsed) => spec.execute(client, parsed)),
  };
}

/** The `{app}:verb` operations that share one request shape. */
const APP_OPERATIONS: readonly {
  readonly name: string;
  readonly verb: string;
  readonly operationId: string;
  readonly description: string;
}[] = [
  {
    name: "projects_apps_exchange_app_attest_assertion",
    verb: "exchangeAppAttestAssertion",
    operationId: "firebaseappcheck.projects.apps.exchangeAppAttestAssertion",
    description:
      "Accepts an App Attest assertion and an artifact from ExchangeAppAttestAttestation and verifies them with Apple, returning an AppCheckToken.",
  },
  {
    name: "projects_apps_exchange_app_attest_attestation",
    verb: "exchangeAppAttestAttestation",
    operationId: "firebaseappcheck.projects.apps.exchangeAppAttestAttestation",
    description:
      "Accepts an App Attest CBOR attestation, verifies it with Apple, and returns an artifact plus an AppCheckToken.",
  },
  {
    name: "projects_apps_exchange_custom_token",
    verb: "exchangeCustomToken",
    operationId: "firebaseappcheck.projects.apps.exchangeCustomToken",
    description:
      "Validates a custom token signed with Admin SDK credentials and returns an AppCheckToken.",
  },
  {
    name: "projects_apps_exchange_debug_token",
    verb: "exchangeDebugToken",
    operationId: "firebaseappcheck.projects.apps.exchangeDebugToken",
    description:
      "Validates a debug token secret previously created with CreateDebugToken and returns an AppCheckToken.",
  },
  {
    name: "projects_apps_exchange_device_check_token",
    verb: "exchangeDeviceCheckToken",
    operationId: "firebaseappcheck.projects.apps.exchangeDeviceCheckToken",
    description: "Accepts a DeviceCheck device token and validates it with Apple, returning an AppCheckToken.",
  },
  {
    name: "projects_apps_exchange_play_integrity_token",
    verb: "exchangePlayIntegrityToken",
    operationId: "firebaseappcheck.projects.apps.exchangePlayIntegrityToken",
    description: "Validates a Play Integrity verdict response token and returns an AppCheckToken.",
  },
  {
    name: "projects_apps_exchange_recaptcha_enterprise_token",
    verb: "exchangeRecaptchaEnterpriseToken",
    operationId: "firebaseappcheck.projects.apps.exchangeRecaptchaEnterpriseToken",
    description: "Validates a reCAPTCHA Enterprise response token and returns an AppCheckToken.",
  },
  {
    name: "projects_apps_exchange_recaptcha_token",
    verb: "exchangeRecaptchaToken",
    operationId: "firebaseappcheck.projects.apps.exchangeRecaptchaToken",
    description: "Validates a reCAPTCHA v3 response token and returns an AppCheckToken.",
  },
  {
    name: "projects_apps_exchange_recaptcha_v3_token",
    verb: "exchangeRecaptchaV3Token",
    operationId: "firebaseappcheck.projects.apps.exchangeRecaptchaV3Token",
    description: "Validates a reCAPTCHA v3 response token and returns an AppCheckToken.",
  },
  {
    name: "projects_apps_exchange_safety_net_token",
    verb: "exchangeSafetyNetToken",
    operationId: "firebaseappcheck.projects.apps.exchangeSafetyNetToken",
    description: "Validates a SafetyNet token and returns an AppCheckToken.",
  },
];

/** The `{app}:verb` operations that take no request body. */
const APP_CHALLENGE_OPERATIONS: readonly {
  readonly name: string;
  readonly verb: string;
  readonly operationId: string;
  readonly description: string;
}[] = [
  {
    name: "projects_apps_generate_app_attest_challenge",
    verb: "generateAppAttestChallenge",
    operationId: "firebaseappcheck.projects.apps.generateAppAttestChallenge",
    description:
      "Generates a one-time challenge protecting an immediately following ExchangeAppAttestAttestation or ExchangeAppAttestAssertion call.",
  },
  {
    name: "projects_apps_generate_play_integrity_challenge",
    verb: "generatePlayIntegrityChallenge",
    operationId: "firebaseappcheck.projects.apps.generatePlayIntegrityChallenge",
    description:
      "Generates a one-time challenge protecting an immediately following Play Integrity verdict exchange.",
  },
];

/** The `{parent}/apps/-/{config}:batchGet` operations. */
const CONFIG_BATCH: readonly {
  readonly segment: string;
  readonly label: string;
  readonly operationId: string;
}[] = [
  {
    segment: "appAttestConfig",
    label: "AppAttestConfigs",
    operationId: "firebaseappcheck.projects.apps.appAttestConfig.batchGet",
  },
  {
    segment: "deviceCheckConfig",
    label: "DeviceCheckConfigs",
    operationId: "firebaseappcheck.projects.apps.deviceCheckConfig.batchGet",
  },
  {
    segment: "playIntegrityConfig",
    label: "PlayIntegrityConfigs",
    operationId: "firebaseappcheck.projects.apps.playIntegrityConfig.batchGet",
  },
  {
    segment: "recaptchaConfig",
    label: "RecaptchaConfigs",
    operationId: "firebaseappcheck.projects.apps.recaptchaConfig.batchGet",
  },
  {
    segment: "recaptchaEnterpriseConfig",
    label: "RecaptchaEnterpriseConfigs",
    operationId: "firebaseappcheck.projects.apps.recaptchaEnterpriseConfig.batchGet",
  },
  {
    segment: "recaptchaV3Config",
    label: "RecaptchaV3Configs",
    operationId: "firebaseappcheck.projects.apps.recaptchaV3Config.batchGet",
  },
  {
    segment: "safetyNetConfig",
    label: "SafetyNetConfigs",
    operationId: "firebaseappcheck.projects.apps.safetyNetConfig.batchGet",
  },
];

function snakeCase(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 *
 * Every `(METHOD, path)` pair of the Firebase App Check OpenAPI document is
 * represented exactly once.
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [];

  for (const operation of APP_OPERATIONS) {
    const path = `/v1beta/{app}:${operation.verb}`;
    const schema = z.object({ app: appName, body: jsonBody, ...commonFields }).strict();
    tools.push(
      buildTool(
        {
          name: operation.name,
          description: `${operation.description} (POST ${path})`,
          method: "POST",
          path,
          operationId: operation.operationId,
          schema,
          execute: (c, parsed) =>
            c.call("POST", path, {
              pathParams: { app: parsed.app },
              body: parsed.body,
              query: queryOf(parsed),
            }),
        },
        client
      )
    );
  }

  for (const operation of APP_CHALLENGE_OPERATIONS) {
    const path = `/v1beta/{app}:${operation.verb}`;
    const schema = z.object({ app: appName, ...commonFields }).strict();
    tools.push(
      buildTool(
        {
          name: operation.name,
          description: `${operation.description} (POST ${path})`,
          method: "POST",
          path,
          operationId: operation.operationId,
          schema,
          execute: (c, parsed) =>
            c.call("POST", path, {
              pathParams: { app: parsed.app },
              body: {},
              query: queryOf(parsed),
            }),
        },
        client
      )
    );
  }

  tools.push(
    buildTool(
      {
        name: "projects_services_resource_policies_delete",
        description: "Deletes the specified ResourcePolicy configuration (DELETE /v1beta/{name}).",
        method: "DELETE",
        path: "/v1beta/{name}",
        operationId: "firebaseappcheck.projects.services.resourcePolicies.delete",
        schema: z
          .object({
            name: resourceName,
            etag: z
              .string()
              .min(1)
              .max(256)
              .optional()
              .describe("Checksum validated against the current ResourcePolicy"),
            ...commonFields,
          })
          .strict(),
        execute: (c, parsed) =>
          c.call("DELETE", "/v1beta/{name}", {
            pathParams: { name: parsed.name },
            query: queryOf(parsed),
          }),
      },
      client
    ),
    buildTool(
      {
        name: "projects_services_resource_policies_get",
        description: "Gets the requested ResourcePolicy configuration (GET /v1beta/{name}).",
        method: "GET",
        path: "/v1beta/{name}",
        operationId: "firebaseappcheck.projects.services.resourcePolicies.get",
        schema: z.object({ name: resourceName, ...commonFields }).strict(),
        execute: (c, parsed) =>
          c.call("GET", "/v1beta/{name}", {
            pathParams: { name: parsed.name },
            query: queryOf(parsed),
          }),
      },
      client
    ),
    buildTool(
      {
        name: "projects_services_resource_policies_patch",
        description: "Updates the specified ResourcePolicy configuration (PATCH /v1beta/{name}).",
        method: "PATCH",
        path: "/v1beta/{name}",
        operationId: "firebaseappcheck.projects.services.resourcePolicies.patch",
        schema: z
          .object({
            name: resourceName,
            updateMask: z
              .string()
              .min(1)
              .max(MAX_SCHEMA_STRING)
              .optional()
              .describe("Comma-separated field names to update, e.g. enforcement_mode"),
            body: jsonBody,
            ...commonFields,
          })
          .strict(),
        execute: (c, parsed) =>
          c.call("PATCH", "/v1beta/{name}", {
            pathParams: { name: parsed.name },
            query: queryOf(parsed),
            body: parsed.body,
          }),
      },
      client
    )
  );

  for (const config of CONFIG_BATCH) {
    const path = `/v1beta/{parent}/apps/-/${config.segment}:batchGet`;
    tools.push(
      buildTool(
        {
          name: `projects_apps_${snakeCase(config.segment)}_batch_get`,
          description: `Atomically gets the ${config.label} for the specified list of apps (GET ${path}).`,
          method: "GET",
          path,
          operationId: config.operationId,
          schema: z.object({ parent: parentName, names: namesField, ...commonFields }).strict(),
          execute: (c, parsed) =>
            c.call("GET", path, {
              pathParams: { parent: parsed.parent },
              query: queryOf(parsed),
            }),
        },
        client
      )
    );
  }

  tools.push(
    buildTool(
      {
        name: "projects_apps_debug_tokens_list",
        description: "Lists all DebugTokens for the specified app (GET /v1beta/{parent}/debugTokens).",
        method: "GET",
        path: "/v1beta/{parent}/debugTokens",
        operationId: "firebaseappcheck.projects.apps.debugTokens.list",
        schema: z.object({ parent: parentName, ...pageFields, ...commonFields }).strict(),
        execute: (c, parsed) =>
          c.call("GET", "/v1beta/{parent}/debugTokens", {
            pathParams: { parent: parsed.parent },
            query: queryOf(parsed),
          }),
      },
      client
    ),
    buildTool(
      {
        name: "projects_apps_debug_tokens_create",
        description: "Creates a new DebugToken for the specified app (POST /v1beta/{parent}/debugTokens).",
        method: "POST",
        path: "/v1beta/{parent}/debugTokens",
        operationId: "firebaseappcheck.projects.apps.debugTokens.create",
        schema: z.object({ parent: parentName, body: jsonBody, ...commonFields }).strict(),
        execute: (c, parsed) =>
          c.call("POST", "/v1beta/{parent}/debugTokens", {
            pathParams: { parent: parsed.parent },
            body: parsed.body,
            query: queryOf(parsed),
          }),
      },
      client
    ),
    buildTool(
      {
        name: "projects_services_resource_policies_list",
        description:
          "Lists all ResourcePolicy configurations for the specified project and service (GET /v1beta/{parent}/resourcePolicies).",
        method: "GET",
        path: "/v1beta/{parent}/resourcePolicies",
        operationId: "firebaseappcheck.projects.services.resourcePolicies.list",
        schema: z
          .object({
            parent: parentName,
            filter: z
              .string()
              .min(1)
              .max(MAX_SCHEMA_STRING)
              .optional()
              .describe("AIP-160 filter expression"),
            ...pageFields,
            ...commonFields,
          })
          .strict(),
        execute: (c, parsed) =>
          c.call("GET", "/v1beta/{parent}/resourcePolicies", {
            pathParams: { parent: parsed.parent },
            query: queryOf(parsed),
          }),
      },
      client
    ),
    buildTool(
      {
        name: "projects_services_resource_policies_create",
        description:
          "Creates the specified ResourcePolicy configuration (POST /v1beta/{parent}/resourcePolicies).",
        method: "POST",
        path: "/v1beta/{parent}/resourcePolicies",
        operationId: "firebaseappcheck.projects.services.resourcePolicies.create",
        schema: z.object({ parent: parentName, body: jsonBody, ...commonFields }).strict(),
        execute: (c, parsed) =>
          c.call("POST", "/v1beta/{parent}/resourcePolicies", {
            pathParams: { parent: parsed.parent },
            body: parsed.body,
            query: queryOf(parsed),
          }),
      },
      client
    ),
    buildTool(
      {
        name: "projects_services_resource_policies_batch_update",
        description:
          "Atomically updates the specified ResourcePolicy configurations (POST /v1beta/{parent}/resourcePolicies:batchUpdate).",
        method: "POST",
        path: "/v1beta/{parent}/resourcePolicies:batchUpdate",
        operationId: "firebaseappcheck.projects.services.resourcePolicies.batchUpdate",
        schema: z.object({ parent: parentName, body: jsonBody, ...commonFields }).strict(),
        execute: (c, parsed) =>
          c.call("POST", "/v1beta/{parent}/resourcePolicies:batchUpdate", {
            pathParams: { parent: parsed.parent },
            body: parsed.body,
            query: queryOf(parsed),
          }),
      },
      client
    ),
    buildTool(
      {
        name: "projects_services_list",
        description:
          "Lists all Service configurations for the specified project (GET /v1beta/{parent}/services).",
        method: "GET",
        path: "/v1beta/{parent}/services",
        operationId: "firebaseappcheck.projects.services.list",
        schema: z.object({ parent: parentName, ...pageFields, ...commonFields }).strict(),
        execute: (c, parsed) =>
          c.call("GET", "/v1beta/{parent}/services", {
            pathParams: { parent: parsed.parent },
            query: queryOf(parsed),
          }),
      },
      client
    ),
    buildTool(
      {
        name: "projects_services_batch_update",
        description:
          "Atomically updates the specified Service configurations (POST /v1beta/{parent}/services:batchUpdate).",
        method: "POST",
        path: "/v1beta/{parent}/services:batchUpdate",
        operationId: "firebaseappcheck.projects.services.batchUpdate",
        schema: z.object({ parent: parentName, body: jsonBody, ...commonFields }).strict(),
        execute: (c, parsed) =>
          c.call("POST", "/v1beta/{parent}/services:batchUpdate", {
            pathParams: { parent: parsed.parent },
            body: parsed.body,
            query: queryOf(parsed),
          }),
      },
      client
    ),
    buildTool(
      {
        name: "projects_verify_app_check_token",
        description:
          "Verifies an App Check token and returns token usage signals (POST /v1beta/{project}:verifyAppCheckToken).",
        method: "POST",
        path: "/v1beta/{project}:verifyAppCheckToken",
        operationId: "firebaseappcheck.projects.verifyAppCheckToken",
        schema: z.object({ project: projectName, body: jsonBody, ...commonFields }).strict(),
        execute: (c, parsed) =>
          c.call("POST", "/v1beta/{project}:verifyAppCheckToken", {
            pathParams: { project: parsed.project },
            body: parsed.body,
            query: queryOf(parsed),
          }),
      },
      client
    )
  );

  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
