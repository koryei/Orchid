import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryValue } from "./client";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the IoE² IoT API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ijenko.net-3.0.0-swagger";
const SERVER_VERSION = "0.0.1";
const PATH_PARAM = /\{([^}]+)\}/g;

/** Largest string accepted by any MCP schema (denial-of-service guard). */
export const MAX_STRING_CHARS = 4_096;

/** Largest array or record accepted by any MCP schema (denial-of-service guard). */
export const MAX_ARRAY_ITEMS = 256;

/** Deepest object/array accepted by any MCP schema. */
export const MAX_INPUT_DEPTH = 32;

/** Largest serialized tool input accepted by the MCP server. */
export const MAX_INPUT_CHARS = 1_048_576;

/** Keys that could pollute an object prototype. */
const UNSAFE_KEYS = ["__proto__", "constructor", "prototype"];

// --- reusable schemas ------------------------------------------------------

/** Bounded string: length-limited, no backtracking-prone pattern. */
const boundedString = z.string().max(MAX_STRING_CHARS);

/** Bounded identifier: non-empty and length-limited. */
const idSchema = z.string().min(1).max(MAX_STRING_CHARS);

/** Bounded free-form JSON object. */
const jsonObjectSchema = z
  .record(z.unknown())
  .refine((record) => Object.keys(record).length <= MAX_ARRAY_ITEMS, {
    message: `at most ${MAX_ARRAY_ITEMS} keys`,
  });

const metadataSchema = jsonObjectSchema.describe(
  "Free-form metadata object; keys are tag-like names, values any JSON value"
);

const metadataPatchSchema = z
  .object({
    add: metadataSchema.optional().describe("Key/value pairs to add or replace"),
    remove: z.array(idSchema).max(MAX_ARRAY_ITEMS).optional().describe("Keys to remove"),
  })
  .strict();

const tagsPatchSchema = z
  .object({
    add: z.array(idSchema).max(MAX_ARRAY_ITEMS).optional().describe("Tags to add"),
    remove: z.array(idSchema).max(MAX_ARRAY_ITEMS).optional().describe("Tags to remove"),
  })
  .strict();

const actionArgsSchema = z
  .array(z.unknown())
  .max(MAX_ARRAY_ITEMS)
  .describe("Positional arguments passed to the action, e.g. [true, 1, \"hello\"]");

const spanSchema = z
  .enum(["H", "D", "Wmo", "Wsu", "M", "Y"])
  .describe("Timespan: H (hour), D (day), Wmo/Wsu (week), M (month), Y (year)");

const electricityFlowSchema = z.enum([
  "battery_charge",
  "battery_discharge",
  "battery_grid",
  "elec_total_gen",
  "elec_total_usage",
  "elec_feed_in",
  "elec_drawn",
  "elec_local",
  "elec_from_household",
  "elec_to_pv",
  "elec_usage",
]);

const embedMetadataSchema = z
  .array(idSchema)
  .max(MAX_ARRAY_ITEMS)
  .describe("Metadata keys to embed in the response; unknown keys are ignored");

const selectorSchema = idSchema.describe(
  "Tags, classes or 22-character ids separated by '|' and combined with OR; '*' matches any"
);

// --- helpers ---------------------------------------------------------------

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/**
 * Measure the nesting depth of a JSON value iteratively (no recursion, so a
 * hostile input can never blow the stack).
 */
function depthOf(value: unknown): number {
  let deepest = 0;
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 1 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    deepest = Math.max(deepest, entry.depth);
    const current = entry.value;
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      for (const item of Object.values(current as Record<string, unknown>)) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    }
  }
  return deepest;
}

/** Collect every object key of a JSON value iteratively. */
function allKeys(value: unknown): string[] {
  const found: string[] = [];
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (Array.isArray(current)) {
      stack.push(...current);
    } else if (current !== null && typeof current === "object") {
      for (const [key, item] of Object.entries(current as Record<string, unknown>)) {
        found.push(key);
        stack.push(item);
      }
    }
  }
  return found;
}

/**
 * Validate a tool input before any schema runs: bounded size, bounded depth
 * and no prototype-polluting keys. Linear in the size of the input.
 */
export function assertSafeInput(input: unknown): void {
  if (depthOf(input) > MAX_INPUT_DEPTH) {
    throw new Error("Invalid input: nesting too deep");
  }
  if (allKeys(input).some((key) => UNSAFE_KEYS.includes(key))) {
    throw new Error("Invalid input: unsafe key");
  }
  if (JSON.stringify(input ?? null).length > MAX_INPUT_CHARS) {
    throw new Error("Invalid input: too large");
  }
}

/** Path parameters must stay a single, non-traversing URL segment. */
export function assertSafePathValue(key: string, value: string): string {
  if (value === "." || value === ".." || /[/\\\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return value;
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: unknown) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    assertSafeInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input: ${detail}`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function pathKeys(path: string): readonly string[] {
  return [...path.matchAll(PATH_PARAM)].map((match) => match[1] ?? "");
}

function asPath(value: unknown, keys: readonly string[]): Record<string, string> {
  const source = value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const out: Record<string, string> = {};
  for (const key of keys) {
    const raw = source[key];
    if (typeof raw !== "string" || raw.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    out[key] = assertSafePathValue(key, raw);
  }
  return out;
}

function asQuery(value: unknown, rename: Record<string, string>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  if (value === null || typeof value !== "object") {
    return out;
  }
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (UNSAFE_KEYS.includes(key)) {
      continue;
    }
    const wireName = rename[key] ?? key;
    if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
      out[wireName] = raw;
    } else if (Array.isArray(raw)) {
      out[wireName] = raw.map((entry) => String(entry));
    }
  }
  return out;
}

interface OperationSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathShape?: z.ZodRawShape;
  readonly queryShape?: z.ZodRawShape;
  readonly queryRename?: Record<string, string>;
  readonly body?: z.ZodTypeAny;
}

function operation(client: OrchidClient, spec: OperationSpec): McpTool {
  const shape: z.ZodRawShape = {};
  if (spec.pathShape) {
    shape.path = z.object(spec.pathShape).strict();
  }
  if (spec.queryShape) {
    shape.query = z.object(spec.queryShape).strict();
  }
  if (spec.body) {
    shape.body = spec.body;
  }
  const schema = z.object(shape).strict();
  const keys = pathKeys(spec.path);
  const rename = spec.queryRename ?? {};

  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const record = parsed !== null && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
        return client.request(spec.method, spec.path, {
          path: asPath(record.path, keys),
          query: asQuery(record.query, rename),
          body: record.body,
        });
      }),
  };
}

// --- operation catalogue (100% of the OpenAPI document) --------------------

function catalogue(client: OrchidClient): readonly McpTool[] {
  return [
    operation(client, {
      name: "account_change_password",
      description: "Set a new password for the account (requires full access to the Account).",
      method: "POST",
      path: "/account/change-password",
      operationId: "Account.changePassword",
      body: z
        .object({ oldPassword: z.string().min(5).max(MAX_STRING_CHARS), newPassword: z.string().min(5).max(MAX_STRING_CHARS) })
        .strict()
        .describe("Old and new password"),
    }),
    operation(client, {
      name: "account_list_places",
      description: "List the Places of the account (requires full access to the Account).",
      method: "GET",
      path: "/account/places",
      operationId: "Account.places",
    }),
    operation(client, {
      name: "account_create_place",
      description:
        "Create a Place; a MINT Device with address 0 is automatically attached (requires full Account access).",
      method: "POST",
      path: "/account/places",
      operationId: "Account.newPlace",
      body: z
        .object({
          name: idSchema,
          zipCode: boundedString,
          country: z.string().length(2),
          timeZone: z.string().min(2).max(MAX_STRING_CHARS),
          metadata: metadataSchema.optional(),
        })
        .strict(),
    }),
    operation(client, {
      name: "account_list_tokens",
      description: "List the active Tokens on the account (requires full access to the Account).",
      method: "GET",
      path: "/account/tokens",
      operationId: "Account.tokens",
    }),
    operation(client, {
      name: "account_revoke_token",
      description: "Revoke the given Token (requires full access to the Account).",
      method: "DELETE",
      path: "/account/tokens/{tokenId}",
      operationId: "Account.revokeToken",
      pathShape: { tokenId: idSchema.describe("Identifier of the token") },
    }),
    operation(client, {
      name: "account_list_users",
      description: "List the Users of the account.",
      method: "GET",
      path: "/account/users",
      operationId: "Account.users",
      queryShape: { embedMetadata: embedMetadataSchema.optional() },
      queryRename: { embedMetadata: "embed-metadata" },
    }),
    operation(client, {
      name: "account_create_user",
      description: "Add a User to the account (requires full access to the Account).",
      method: "POST",
      path: "/account/users",
      operationId: "Account.newUser",
      body: z
        .object({
          email: z.string().min(6).max(MAX_STRING_CHARS),
          name: idSchema,
          locale: z.string().min(2).max(MAX_STRING_CHARS),
          metadata: metadataSchema.optional(),
          phoneNumber: z.string().min(6).max(MAX_STRING_CHARS).optional(),
        })
        .strict(),
    }),
    operation(client, {
      name: "account_delete_user",
      description: "Delete a User from the account and revoke all their Tokens (requires full Account access).",
      method: "DELETE",
      path: "/account/users/{userId}",
      operationId: "Account.deleteUser",
      pathShape: { userId: idSchema.describe("Unique identifier of a User") },
    }),
    operation(client, {
      name: "account_get_user",
      description: "Get information about a User in the same account.",
      method: "GET",
      path: "/account/users/{userId}",
      operationId: "Account.getUser",
      pathShape: { userId: idSchema.describe("Unique identifier of a User") },
    }),
    operation(client, {
      name: "account_patch_user",
      description: "Modify a User (requires full access to the Account). Returns 304 when nothing changed.",
      method: "PATCH",
      path: "/account/users/{userId}",
      operationId: "Account.patchUser",
      pathShape: { userId: idSchema.describe("Unique identifier of a User") },
      body: z
        .object({
          email: z.string().min(6).max(MAX_STRING_CHARS).optional(),
          locale: z.string().min(2).max(MAX_STRING_CHARS).optional(),
          name: idSchema.optional(),
          phoneNumber: z.string().min(6).max(MAX_STRING_CHARS).optional(),
        })
        .strict(),
    }),
    operation(client, {
      name: "user_get_metadata",
      description: "Get the metadata of a User.",
      method: "GET",
      path: "/account/users/{userId}/metadata",
      operationId: "User.getMetadata",
      pathShape: { userId: idSchema.describe("Unique identifier of a User") },
    }),
    operation(client, {
      name: "user_patch_metadata",
      description: "Modify the metadata of a User and return the new metadata.",
      method: "PATCH",
      path: "/account/users/{userId}/metadata",
      operationId: "User.patchMetadata",
      pathShape: { userId: idSchema.describe("Unique identifier of a User") },
      body: metadataPatchSchema,
    }),
    operation(client, {
      name: "auth_login",
      description:
        "Exchange login and password for an access token and a refresh token; optionally shorten the refresh token lifetime with ttl.",
      method: "POST",
      path: "/auth/login",
      operationId: "AuthAccountLogin",
      body: z
        .object({
          login: idSchema,
          password: z.string().min(5).max(MAX_STRING_CHARS),
          appId: idSchema,
          ttl: z.number().int().min(0).optional().describe("Desired maximum lifetime in seconds of the refresh token"),
        })
        .strict(),
    }),
    operation(client, {
      name: "auth_refresh",
      description: "Get a new access token from a valid refresh token; the previous access token is invalidated.",
      method: "POST",
      path: "/auth/refresh",
      operationId: "AuthRefreshToken",
      body: z.object({ refreshToken: idSchema, appId: idSchema }).strict(),
    }),
    operation(client, {
      name: "auth_reset_password",
      description: "Ask for a new password; either the login or the e-mail of the account must be given.",
      method: "POST",
      path: "/auth/reset-password",
      operationId: "AuthResetPassword",
      body: z
        .object({
          appId: idSchema,
          email: z.string().min(6).max(MAX_STRING_CHARS).optional(),
          login: idSchema.optional(),
        })
        .strict(),
    }),
    operation(client, {
      name: "auth_revoke",
      description: "Invalidate the access token and refresh token used for the request (logout).",
      method: "POST",
      path: "/auth/revoke",
      operationId: "AuthRevokeToken",
    }),
    operation(client, {
      name: "devices_get",
      description: "Get information about a Device.",
      method: "GET",
      path: "/devices/{deviceId}",
      operationId: "Devices.get",
      pathShape: { deviceId: idSchema.describe("Unique identifier of a Device") },
    }),
    operation(client, {
      name: "devices_patch",
      description: "Modify the name of a Device; returns 304 when nothing changed.",
      method: "PATCH",
      path: "/devices/{deviceId}",
      operationId: "Devices.patch",
      pathShape: { deviceId: idSchema.describe("Unique identifier of a Device") },
      body: z.object({ name: z.string().min(2).max(MAX_STRING_CHARS).optional() }).strict(),
    }),
    operation(client, {
      name: "device_add_functionality",
      description:
        "Add a Functionality to a Device; requires the functionality class and endpoint (requires full Account access).",
      method: "POST",
      path: "/devices/{deviceId}/functionalities",
      operationId: "Device.addFunctionality",
      pathShape: { deviceId: idSchema.describe("Unique identifier of a Device") },
      body: z
        .object({
          class: z.string().min(2).max(MAX_STRING_CHARS).describe("Functionality class, e.g. CurrentPeriod or ElectricityRates"),
          endpoint: z.number().int().min(0).max(255),
          metadata: metadataSchema.optional(),
          name: boundedString.optional(),
          tags: z.array(idSchema).max(MAX_ARRAY_ITEMS).optional(),
        })
        .strict(),
    }),
    operation(client, {
      name: "device_get_metadata",
      description: "Get the metadata of a Device.",
      method: "GET",
      path: "/devices/{deviceId}/metadata",
      operationId: "Device.getMetadata",
      pathShape: { deviceId: idSchema.describe("Unique identifier of a Device") },
    }),
    operation(client, {
      name: "device_patch_metadata",
      description: "Modify the metadata of a Device and return the new metadata.",
      method: "PATCH",
      path: "/devices/{deviceId}/metadata",
      operationId: "Device.patchMetadata",
      pathShape: { deviceId: idSchema.describe("Unique identifier of a Device") },
      body: metadataPatchSchema,
    }),
    operation(client, {
      name: "device_run",
      description:
        "Run an Action on zero, one or multiple Functionalities of a Device selected with tags or classes.",
      method: "POST",
      path: "/devices/{deviceId}/run/{action}",
      operationId: "Device.run",
      pathShape: {
        deviceId: idSchema.describe("Unique identifier of a Device"),
        action: idSchema.describe("Identifier of an Action inside a Functionality"),
      },
      queryShape: { functionalities: selectorSchema },
      body: actionArgsSchema,
    }),
    operation(client, {
      name: "device_get_tags",
      description: "Get the tags of a Device.",
      method: "GET",
      path: "/devices/{deviceId}/tags",
      operationId: "Device.getTags",
      pathShape: { deviceId: idSchema.describe("Unique identifier of a Device") },
    }),
    operation(client, {
      name: "device_patch_tags",
      description: "Modify the tags of a Device and return the new tag list.",
      method: "PATCH",
      path: "/devices/{deviceId}/tags",
      operationId: "Device.patchTags",
      pathShape: { deviceId: idSchema.describe("Unique identifier of a Device") },
      body: tagsPatchSchema,
    }),
    operation(client, {
      name: "functionalities_get",
      description: "Get information about a Functionality.",
      method: "GET",
      path: "/functionalities/{functionalityId}",
      operationId: "Functionalities.get",
      pathShape: { functionalityId: idSchema.describe("Unique identifier of a Functionality") },
    }),
    operation(client, {
      name: "functionality_patch",
      description: "Modify the name of a Functionality; returns 304 when nothing changed.",
      method: "PATCH",
      path: "/functionalities/{functionalityId}",
      operationId: "Functionality.patch",
      pathShape: { functionalityId: idSchema.describe("Unique identifier of a Functionality") },
      body: z.object({ name: boundedString.optional() }).strict(),
    }),
    operation(client, {
      name: "functionality_values",
      description: "Get the values of multiple Attributes and their history; omit names to get every attribute.",
      method: "GET",
      path: "/functionalities/{functionalityId}/attributes",
      operationId: "Functionality.values",
      pathShape: { functionalityId: idSchema.describe("Unique identifier of a Functionality") },
      queryShape: {
        names: z.array(idSchema).max(MAX_ARRAY_ITEMS).optional().describe("Attribute names, comma separated on the wire"),
        from: boundedString.optional().describe("Beginning of the time interval (ISO date-time)"),
        to: boundedString.optional().describe("End of the interval (ISO date-time); requires from"),
        surround: z.boolean().optional().describe("Also return one value before from and one after to"),
      },
    }),
    operation(client, {
      name: "functionality_value",
      description: "Get an Attribute value and the last time it changed.",
      method: "GET",
      path: "/functionalities/{functionalityId}/attributes/{attributeName}",
      operationId: "Functionality.value",
      pathShape: {
        functionalityId: idSchema.describe("Unique identifier of a Functionality"),
        attributeName: idSchema.describe("Identifier of an Attribute inside a Functionality"),
      },
    }),
    operation(client, {
      name: "functionality_set",
      description: "Modify the value of an Attribute; fails with 405 when the Attribute is not writable.",
      method: "PUT",
      path: "/functionalities/{functionalityId}/attributes/{attributeName}",
      operationId: "Functionality.set",
      pathShape: {
        functionalityId: idSchema.describe("Unique identifier of a Functionality"),
        attributeName: idSchema.describe("Identifier of an Attribute inside a Functionality"),
      },
      body: z.unknown().describe("New JSON value for the Attribute"),
    }),
    operation(client, {
      name: "functionality_get_metadata",
      description: "Get the metadata of a Functionality.",
      method: "GET",
      path: "/functionalities/{functionalityId}/metadata",
      operationId: "Functionality.getMetadata",
      pathShape: { functionalityId: idSchema.describe("Unique identifier of a Functionality") },
    }),
    operation(client, {
      name: "functionality_patch_metadata",
      description: "Modify the metadata of a Functionality and return the new metadata.",
      method: "PATCH",
      path: "/functionalities/{functionalityId}/metadata",
      operationId: "Functionality.patchMetadata",
      pathShape: { functionalityId: idSchema.describe("Unique identifier of a Functionality") },
      body: metadataPatchSchema,
    }),
    operation(client, {
      name: "functionality_run",
      description: "Run an action on a Functionality.",
      method: "POST",
      path: "/functionalities/{functionalityId}/run/{action}",
      operationId: "Functionality.run",
      pathShape: {
        functionalityId: idSchema.describe("Unique identifier of a Functionality"),
        action: idSchema.describe("Identifier of an Action inside a Functionality"),
      },
      body: actionArgsSchema,
    }),
    operation(client, {
      name: "functionality_get_tags",
      description: "Get the tags of a Functionality.",
      method: "GET",
      path: "/functionalities/{functionalityId}/tags",
      operationId: "Functionality.getTags",
      pathShape: { functionalityId: idSchema.describe("Unique identifier of a Functionality") },
    }),
    operation(client, {
      name: "functionality_patch_tags",
      description: "Modify the tags of a Functionality and return the new tag list.",
      method: "PATCH",
      path: "/functionalities/{functionalityId}/tags",
      operationId: "Functionality.patchTags",
      pathShape: { functionalityId: idSchema.describe("Unique identifier of a Functionality") },
      body: tagsPatchSchema,
    }),
    operation(client, {
      name: "me_get",
      description: "Get information about the authenticated User; login is only returned to account administrators.",
      method: "GET",
      path: "/me",
      operationId: "Me.get",
    }),
    operation(client, {
      name: "me_patch",
      description: "Update the authenticated User information (locale); returns 304 when nothing changed.",
      method: "PATCH",
      path: "/me",
      operationId: "Me.patch",
      body: z.object({ locale: z.string().min(2).max(MAX_STRING_CHARS).optional() }).strict(),
    }),
    operation(client, {
      name: "notification_delete",
      description: "Delete a Notification.",
      method: "DELETE",
      path: "/notifications/{notificationId}",
      operationId: "Notification.delete",
      pathShape: { notificationId: idSchema.describe("Unique identifier of a Notification") },
    }),
    operation(client, {
      name: "notifications_get",
      description: "Get information about a Notification.",
      method: "GET",
      path: "/notifications/{notificationId}",
      operationId: "Notifications.get",
      pathShape: { notificationId: idSchema.describe("Unique identifier of a Notification") },
    }),
    operation(client, {
      name: "notification_patch",
      description: "Modify a Notification; returns 304 when nothing changed.",
      method: "PATCH",
      path: "/notifications/{notificationId}",
      operationId: "Notification.patch",
      pathShape: { notificationId: idSchema.describe("Unique identifier of a Notification") },
      body: z
        .object({
          data: jsonObjectSchema.optional(),
          name: idSchema.optional(),
          routing: boundedString.optional().describe("Routing URI"),
        })
        .strict(),
    }),
    operation(client, {
      name: "notification_get_metadata",
      description: "Get the metadata of a Notification.",
      method: "GET",
      path: "/notifications/{notificationId}/metadata",
      operationId: "Notification.getMetadata",
      pathShape: { notificationId: idSchema.describe("Unique identifier of a Notification") },
    }),
    operation(client, {
      name: "notification_patch_metadata",
      description: "Modify the metadata of a Notification and return the new metadata.",
      method: "PATCH",
      path: "/notifications/{notificationId}/metadata",
      operationId: "Notification.patchMetadata",
      pathShape: { notificationId: idSchema.describe("Unique identifier of a Notification") },
      body: metadataPatchSchema,
    }),
    operation(client, {
      name: "me_list_places",
      description: "List the Places to which the token has access.",
      method: "GET",
      path: "/places",
      operationId: "Me.places",
      queryShape: { embedMetadata: embedMetadataSchema.optional() },
      queryRename: { embedMetadata: "embed-metadata" },
    }),
    operation(client, {
      name: "places_get",
      description: "Get information about a Place.",
      method: "GET",
      path: "/places/{placeId}",
      operationId: "Places.get",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
    }),
    operation(client, {
      name: "place_patch",
      description: "Change information about a Place (requires full access to the Account).",
      method: "PATCH",
      path: "/places/{placeId}",
      operationId: "Place.patch",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
      body: z
        .object({
          country: z.string().length(2).optional(),
          name: idSchema.optional(),
          timeZone: z.string().min(2).max(MAX_STRING_CHARS).optional(),
          zipCode: boundedString.optional(),
        })
        .strict(),
    }),
    operation(client, {
      name: "place_buses",
      description: "List the Buses available on the gateway of a Place; withPairing keeps only pairable buses.",
      method: "GET",
      path: "/places/{placeId}/buses",
      operationId: "Place.buses",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
      queryShape: { withPairing: z.boolean().optional().describe("Filter out buses without pairing window") },
    }),
    operation(client, {
      name: "place_pairing_state",
      description: "Get the state of the pairing window of a Bus (requires full access to the Account).",
      method: "GET",
      path: "/places/{placeId}/buses/{busId}/pairing",
      operationId: "Place.pairing",
      pathShape: {
        placeId: idSchema.describe("Unique identifier of a Place"),
        busId: z.string().min(3).max(MAX_STRING_CHARS).describe("Unique identifier of a Bus"),
      },
    }),
    operation(client, {
      name: "place_open_pairing",
      description: "Open or close the pairing window of a Bus (requires full access to the Account).",
      method: "PUT",
      path: "/places/{placeId}/buses/{busId}/pairing",
      operationId: "Place.openPairing",
      pathShape: {
        placeId: idSchema.describe("Unique identifier of a Place"),
        busId: z.string().min(3).max(MAX_STRING_CHARS).describe("Unique identifier of a Bus"),
      },
      body: z
        .object({ enabled: z.boolean(), duration: z.number().int().optional().describe("Pairing window duration") })
        .strict(),
    }),
    operation(client, {
      name: "place_devices",
      description: "List the Devices available in a Place.",
      method: "GET",
      path: "/places/{placeId}/devices",
      operationId: "Place.devices",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
      queryShape: {
        devices: selectorSchema.optional(),
        embedMetadata: embedMetadataSchema.optional(),
      },
      queryRename: { embedMetadata: "embed-metadata" },
    }),
    operation(client, {
      name: "place_electricity_autonomy",
      description: "Compute the autonomy rate of a Place over a time span: autonomy = 1 - elec_drawn / elec_total_usage.",
      method: "GET",
      path: "/places/{placeId}/electricity/autonomy",
      operationId: "Place.Electricity.autonomy",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
      queryShape: {
        when: idSchema.describe("A time part of the time span (ISO date-time)"),
        span: spanSchema,
      },
    }),
    operation(client, {
      name: "place_electricity_flows",
      description: "Get the mapping of virtual electricity flows to functionalities for the requested flow names.",
      method: "GET",
      path: "/places/{placeId}/electricity/flows",
      operationId: "Place.Electricity.getFlows",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
      queryShape: {
        flows: z.array(electricityFlowSchema).min(1).max(MAX_ARRAY_ITEMS).describe("Names of the flows requested"),
      },
    }),
    operation(client, {
      name: "place_electricity_flows_setup",
      description: "Get the mapping of functionalities to electricity flows; a functionality is attached to at most one flow.",
      method: "GET",
      path: "/places/{placeId}/electricity/flows/setup",
      operationId: "Place.Electricity.getFlowsSetup",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
    }),
    operation(client, {
      name: "place_electricity_self_consumption",
      description:
        "Compute the self-consumption rate of a Place over a time span: selfConsumption = 1 - elec_feed_in / elec_total_usage.",
      method: "GET",
      path: "/places/{placeId}/electricity/self-consumption",
      operationId: "Place.Electricity.selfConsumption",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
      queryShape: {
        when: idSchema.describe("A time part of the time span (ISO date-time)"),
        span: spanSchema,
      },
    }),
    operation(client, {
      name: "place_functionalities",
      description: "List the Functionalities available in a Place, optionally filtered by devices and functionalities.",
      method: "GET",
      path: "/places/{placeId}/functionalities",
      operationId: "Place.functionalities",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
      queryShape: {
        devices: selectorSchema.optional(),
        functionalities: selectorSchema.optional(),
        embedMetadata: embedMetadataSchema.optional(),
      },
      queryRename: { embedMetadata: "embed-metadata" },
    }),
    operation(client, {
      name: "place_get_metadata",
      description: "Get the metadata of a Place.",
      method: "GET",
      path: "/places/{placeId}/metadata",
      operationId: "Place.getMetadata",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
    }),
    operation(client, {
      name: "place_patch_metadata",
      description: "Modify the metadata of a Place and return the new metadata.",
      method: "PATCH",
      path: "/places/{placeId}/metadata",
      operationId: "Place.patchMetadata",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
      body: metadataPatchSchema,
    }),
    operation(client, {
      name: "place_notifications",
      description: "List the Notifications available in a Place.",
      method: "GET",
      path: "/places/{placeId}/notifications",
      operationId: "Place.notifications",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
      queryShape: { embedMetadata: embedMetadataSchema.optional() },
      queryRename: { embedMetadata: "embed-metadata" },
    }),
    operation(client, {
      name: "place_create_notification",
      description: "Create a Notification in a Place.",
      method: "POST",
      path: "/places/{placeId}/notifications",
      operationId: "Place.newNotification",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
      body: z
        .object({
          name: idSchema,
          data: jsonObjectSchema.optional(),
          metadata: metadataSchema.optional(),
          routing: boundedString.optional().describe("Routing URI"),
        })
        .strict(),
    }),
    operation(client, {
      name: "place_programs",
      description: "List the Programs available in a Place.",
      method: "GET",
      path: "/places/{placeId}/programs",
      operationId: "Place.programs",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
      queryShape: { embedMetadata: embedMetadataSchema.optional() },
      queryRename: { embedMetadata: "embed-metadata" },
    }),
    operation(client, {
      name: "place_create_program",
      description: "Create a Program in a Place (requires full access to the Account).",
      method: "POST",
      path: "/places/{placeId}/programs",
      operationId: "Place.newProgram",
      pathShape: { placeId: idSchema.describe("Unique identifier of a Place") },
      body: z
        .object({
          name: idSchema,
          code: z.unknown().describe("Program code (any JSON value)"),
          enabled: z.boolean().optional(),
          metadata: metadataSchema.optional(),
        })
        .strict(),
    }),
    operation(client, {
      name: "place_run",
      description:
        "Run an Action on Functionalities of a Place; device and functionality selections are combined with AND.",
      method: "POST",
      path: "/places/{placeId}/run/{action}",
      operationId: "Place.run",
      pathShape: {
        placeId: idSchema.describe("Unique identifier of a Place"),
        action: idSchema.describe("Identifier of an Action inside a Functionality"),
      },
      queryShape: { devices: selectorSchema, functionalities: selectorSchema },
      body: actionArgsSchema,
    }),
    operation(client, {
      name: "program_delete",
      description: "Delete a Program (requires full access to the Account).",
      method: "DELETE",
      path: "/programs/{programId}",
      operationId: "Program.delete",
      pathShape: { programId: idSchema.describe("Unique identifier of a Program") },
    }),
    operation(client, {
      name: "programs_get",
      description: "Get information about a Program.",
      method: "GET",
      path: "/programs/{programId}",
      operationId: "Programs.get",
      pathShape: { programId: idSchema.describe("Unique identifier of a Program") },
    }),
    operation(client, {
      name: "program_patch",
      description: "Modify a Program's name, status or code (requires full access to the Account).",
      method: "PATCH",
      path: "/programs/{programId}",
      operationId: "Program.patch",
      pathShape: { programId: idSchema.describe("Unique identifier of a Program") },
      body: z
        .object({
          code: z.unknown().optional(),
          enabled: z.boolean().optional(),
          name: idSchema.optional(),
        })
        .strict(),
    }),
    operation(client, {
      name: "program_log",
      description: "Get the execution history of a Program.",
      method: "GET",
      path: "/programs/{programId}/log",
      operationId: "Program.log",
      pathShape: { programId: idSchema.describe("Unique identifier of a Program") },
      queryShape: {
        from: idSchema.describe("Beginning of the time interval (ISO date-time)"),
        to: boundedString.optional().describe("End of the interval (ISO date-time)"),
      },
    }),
    operation(client, {
      name: "program_get_metadata",
      description: "Get the metadata of a Program.",
      method: "GET",
      path: "/programs/{programId}/metadata",
      operationId: "Program.getMetadata",
      pathShape: { programId: idSchema.describe("Unique identifier of a Program") },
    }),
    operation(client, {
      name: "program_patch_metadata",
      description: "Modify the metadata of a Program and return the new metadata.",
      method: "PATCH",
      path: "/programs/{programId}/metadata",
      operationId: "Program.patchMetadata",
      pathShape: { programId: idSchema.describe("Unique identifier of a Program") },
      body: metadataPatchSchema,
    }),
    operation(client, {
      name: "program_run",
      description: "Launch a Program; the result is available later in the run history.",
      method: "POST",
      path: "/programs/{programId}/run",
      operationId: "Program.run",
      pathShape: { programId: idSchema.describe("Unique identifier of a Program") },
    }),
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return catalogue(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
