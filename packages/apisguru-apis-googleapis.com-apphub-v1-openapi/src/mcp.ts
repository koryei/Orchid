/**
 * Semantic MCP server for the Google Cloud App Hub API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Both are generated from the compact row table in `./endpoints`, so adding an
 * operation never means writing a tool by hand.
 */
import { z } from "zod";
import type { AppHubClient } from "./client";
import { AppHubClient as AppHubClientImpl } from "./client";
import { ROWS, templateKeys } from "./endpoints";
import { MCP_JSON_LIMITS, assertSafeJson } from "./security";

/** Upper bound for free-form query strings. */
const MAX_TEXT = 8192;

/** Upper bound for a single path parameter. */
const MAX_PATH_PARAM = 2048;

/** Upper bound for an array element count in an untrusted payload. */
const MAX_ARRAY = 500;

function hasNoCrlf(value: string): boolean {
  return !/[\r\n]/.test(value);
}

const safeText = z.string().max(MAX_TEXT).refine(hasNoCrlf, "must not contain CRLF");

/** Contact information of stakeholders. */
export const contactInfoSchema = z
  .object({
    displayName: z.string().max(63).optional(),
    email: z.string().min(1).max(320),
  })
  .strict();

/** Consumer provided attributes. */
export const attributesSchema = z
  .object({
    criticality: z
      .object({ type: z.enum(["TYPE_UNSPECIFIED", "MISSION_CRITICAL", "HIGH", "MEDIUM", "LOW"]).optional() })
      .strict()
      .optional(),
    environment: z
      .object({ type: z.enum(["TYPE_UNSPECIFIED", "PRODUCTION", "STAGING", "TEST", "DEVELOPMENT"]).optional() })
      .strict()
      .optional(),
    developerOwners: z.array(contactInfoSchema).max(MAX_ARRAY).optional(),
    operatorOwners: z.array(contactInfoSchema).max(MAX_ARRAY).optional(),
    businessOwners: z.array(contactInfoSchema).max(MAX_ARRAY).optional(),
  })
  .strict();

/** Governance boundary for App Hub entities. */
export const applicationSchema = z
  .object({
    name: z.string().max(MAX_TEXT).optional(),
    displayName: z.string().max(63).optional(),
    description: z.string().max(2048).optional(),
    attributes: attributesSchema.optional(),
    scope: z.object({ type: z.enum(["TYPE_UNSPECIFIED", "REGIONAL"]).optional() }).strict().optional(),
    state: z.enum(["STATE_UNSPECIFIED", "CREATING", "ACTIVE", "DELETING"]).optional(),
    uid: z.string().max(MAX_TEXT).optional(),
    createTime: z.string().max(64).optional(),
    updateTime: z.string().max(64).optional(),
  })
  .strict();

/** App Hub data model for a Service. */
export const serviceSchema = z
  .object({
    name: z.string().max(MAX_TEXT).optional(),
    displayName: z.string().max(63).optional(),
    description: z.string().max(2048).optional(),
    attributes: attributesSchema.optional(),
    discoveredService: z.string().max(MAX_TEXT).optional(),
    serviceProperties: z
      .object({
        gcpProject: z.string().max(MAX_TEXT).optional(),
        location: z.string().max(256).optional(),
        zone: z.string().max(256).optional(),
      })
      .strict()
      .optional(),
    serviceReference: z.object({ uri: z.string().max(MAX_TEXT).optional() }).strict().optional(),
    state: z.enum(["STATE_UNSPECIFIED", "CREATING", "ACTIVE", "DELETING", "DETACHED"]).optional(),
    uid: z.string().max(MAX_TEXT).optional(),
    createTime: z.string().max(64).optional(),
    updateTime: z.string().max(64).optional(),
  })
  .strict();

/** App Hub data model for a Workload. */
export const workloadSchema = z
  .object({
    name: z.string().max(MAX_TEXT).optional(),
    displayName: z.string().max(63).optional(),
    description: z.string().max(2048).optional(),
    attributes: attributesSchema.optional(),
    discoveredWorkload: z.string().max(MAX_TEXT).optional(),
    workloadProperties: z
      .object({
        gcpProject: z.string().max(MAX_TEXT).optional(),
        location: z.string().max(256).optional(),
        zone: z.string().max(256).optional(),
      })
      .strict()
      .optional(),
    workloadReference: z.object({ uri: z.string().max(MAX_TEXT).optional() }).strict().optional(),
    state: z.enum(["STATE_UNSPECIFIED", "CREATING", "ACTIVE", "DELETING", "DETACHED"]).optional(),
    uid: z.string().max(MAX_TEXT).optional(),
    createTime: z.string().max(64).optional(),
    updateTime: z.string().max(64).optional(),
  })
  .strict();

/** Attachment from a service project to a host project. */
export const serviceProjectAttachmentSchema = z
  .object({
    name: z.string().max(MAX_TEXT).optional(),
    serviceProject: z.string().max(MAX_TEXT).optional(),
    state: z.enum(["STATE_UNSPECIFIED", "CREATING", "ACTIVE", "DELETING"]).optional(),
    uid: z.string().max(MAX_TEXT).optional(),
    createTime: z.string().max(64).optional(),
  })
  .strict();

/** An Identity and Access Management policy. */
export const policySchema = z
  .object({
    version: z.number().int().min(0).max(3).optional(),
    bindings: z
      .array(
        z
          .object({
            role: z.string().max(256).optional(),
            members: z.array(z.string().max(MAX_TEXT)).max(MAX_ARRAY).optional(),
            condition: z
              .object({
                expression: z.string().max(MAX_TEXT).optional(),
                title: z.string().max(256).optional(),
                description: z.string().max(MAX_TEXT).optional(),
                location: z.string().max(256).optional(),
              })
              .strict()
              .optional(),
          })
          .strict(),
      )
      .max(MAX_ARRAY)
      .optional(),
    auditConfigs: z
      .array(
        z
          .object({
            service: z.string().max(256).optional(),
            auditLogConfigs: z
              .array(
                z
                  .object({
                    logType: z
                      .enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"])
                      .optional(),
                    exemptedMembers: z.array(z.string().max(MAX_TEXT)).max(MAX_ARRAY).optional(),
                  })
                  .strict(),
              )
              .max(MAX_ARRAY)
              .optional(),
          })
          .strict(),
      )
      .max(MAX_ARRAY)
      .optional(),
    etag: z.string().max(256).optional(),
  })
  .strict();

/** Request message for `SetIamPolicy`. */
export const setIamPolicyRequestSchema = z
  .object({ policy: policySchema.optional(), updateMask: z.string().max(MAX_TEXT).optional() })
  .strict();

/** Request message for `TestIamPermissions`. */
export const testIamPermissionsRequestSchema = z
  .object({ permissions: z.array(z.string().max(256)).max(MAX_ARRAY).optional() })
  .strict();

/** Empty request message used by body-carrying operations without fields. */
export const emptyInputSchema = z.object({}).strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  readonly handler: (client: AppHubClient, args: unknown) => Promise<unknown>;
}

/** Body schema for each operation that accepts one. */
const BODY_SCHEMAS: Record<string, z.ZodType<unknown, z.ZodTypeDef, unknown>> = {
  patch_workload: workloadSchema,
  cancel_operation: emptyInputSchema,
  detach_service_project_attachment: emptyInputSchema,
  create_application: applicationSchema,
  create_service_project_attachment: serviceProjectAttachmentSchema,
  create_service: serviceSchema,
  create_workload: workloadSchema,
  set_iam_policy: setIamPolicyRequestSchema,
  test_iam_permissions: testIamPermissionsRequestSchema,
};

/** Nominal type of a request body carried by an MCP tool argument. */
interface RequestBody {
  readonly [key: string]: unknown;
}

/** Argument name carrying the request body for each operation. */
const BODY_ARG: Record<string, string> = {
  patch_workload: "workload",
  create_application: "application",
  create_service_project_attachment: "serviceProjectAttachment",
  create_service: "service",
  create_workload: "workload",
};

/** Optional operation-specific fields beyond the path and common ones. */
function extraShape(name: string): Record<string, z.ZodTypeAny> {
  if (name.startsWith("list_")) {
    return {
      filter: safeText.optional(),
      orderBy: safeText.optional(),
      pageSize: z.number().int().positive().max(1000).optional(),
      pageToken: safeText.optional(),
    };
  }
  if (name.startsWith("create_")) {
    const idField = `${name.slice("create_".length)}Id`;
    return { [idField]: safeText.optional(), requestId: z.string().max(64).uuid().optional() };
  }
  if (name === "delete_service_project_attachment") {
    return { requestId: z.string().max(64).uuid().optional() };
  }
  if (name === "patch_workload") {
    return { requestId: z.string().max(64).uuid().optional(), updateMask: safeText.optional() };
  }
  if (name === "get_iam_policy") {
    return { "options.requestedPolicyVersion": z.number().int().min(0).max(3).optional() };
  }
  return {};
}

/** Query parameters accepted by every operation. */
const COMMON_SHAPE = {
  "$.xgafv": z.enum(["1", "2"]).optional(),
  access_token: safeText.optional(),
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: safeText.optional(),
  fields: safeText.optional(),
  key: safeText.optional(),
  oauth_token: safeText.optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: safeText.optional(),
  upload_protocol: safeText.optional(),
  uploadType: safeText.optional(),
};

function buildInputSchema(name: string, path: string): z.ZodType<unknown, z.ZodTypeDef, unknown> {
  const shape: Record<string, z.ZodTypeAny> = { ...COMMON_SHAPE, ...extraShape(name) };
  for (const key of templateKeys(path)) {
    shape[key] = z.string().min(1).max(MAX_PATH_PARAM).refine(hasNoCrlf, "must not contain CRLF");
  }
  const bodySchema = BODY_SCHEMAS[name];
  if (bodySchema) shape[BODY_ARG[name] ?? "body"] = bodySchema.optional();
  return z.object(shape).strict() as unknown as z.ZodType<unknown, z.ZodTypeDef, unknown>;
}

function buildTool(method: string, path: string, name: string): McpTool {
  const inputSchema = buildInputSchema(name, path);
  const keys = templateKeys(path);
  const bodyArg = BODY_ARG[name] ?? "body";
  const takesBody = Boolean(BODY_SCHEMAS[name]);
  return {
    name,
    description: `App Hub operation \`${name}\` (${name.replace(/_/g, " ")}).`,
    method,
    path,
    operationId: `apphub.projects.locations.${name.replace(/_/g, ".")}`,
    inputSchema,
    handler: async (client, args) => {
      const parsed = inputSchema.parse(args) as Record<string, unknown>;
      const query: Record<string, unknown> = {};
      const pathParams: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (takesBody && key === bodyArg) continue;
        if (keys.includes(key)) {
          if (typeof value === "string") pathParams[key] = value;
          continue;
        }
        query[key] = value;
      }
      const body = takesBody ? ((parsed[bodyArg] as RequestBody | undefined) ?? {}) : undefined;
      return client.request<unknown>(
        { method, path, operationId: name },
        { pathParams, query, body },
      );
    },
  };
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = ROWS.map((row) => buildTool(row[0], row[1], row[2]));

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/**
 * Validate tool arguments and run the matching handler.
 *
 * Arguments are first scanned for prototype-pollution keys and
 * denial-of-service shapes, then validated by the tool's strict Zod schema.
 */
export async function callTool(client: AppHubClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  assertSafeJson(args, MCP_JSON_LIMITS);
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: AppHubClient = new AppHubClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
