/**
 * Semantic MCP server of the Azure Data Box Edge management API.
 *
 * Every OpenAPI operation becomes exactly one tool with a strict Zod input
 * schema and a handler wired to the SDK. Tools are generated from the route
 * table and each schema is generated from the row's path parameters, so no
 * operation and no field is typed out by hand.
 */
import { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import { ROUTES, pathParamNames, routePath } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Data Box Edge API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Slug of the served API. */
export const SERVER_NAME = "apisguru-apis-azure.com-databoxedge-2019-08-01-swagger";
/** API version of the served API. */
export const SERVER_VERSION = "2019-08-01";

/** Maximum accepted identifier length (defence against oversized payloads). */
const MAX_IDENTIFIER = 256;

const subscription = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .optional()
  .describe("Azure subscription id; falls back to the client default when omitted");

const resourceGroup = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .optional()
  .describe("Azure resource group name; falls back to the client default when omitted");

const deviceName = z.string().min(1).max(MAX_IDENTIFIER).describe("The Data Box Edge / Gateway device name");

const childName = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .describe("Name of the child resource addressed by the operation");

const storageAccountName = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .describe("The storage account name on the device");

const containerName = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .describe("The container name inside the storage account");

const filter = z
  .string()
  .min(1)
  .optional()
  .describe("OData $filter expression, e.g. \"location eq 'westus'\"");

const expand = z.string().min(1).optional().describe("OData $expand expression, e.g. details");

/** Schema of one path parameter, keyed by the OpenAPI placeholder name. */
const PATH_PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: subscription,
  resourceGroupName: resourceGroup,
  deviceName,
  name: childName,
  storageAccountName,
  containerName,
};

/** Schema of one path parameter, defaulting to a bounded opaque segment. */
function pathParamSchema(name: string): z.ZodTypeAny {
  return PATH_PARAM_SCHEMAS[name] ?? z.string().min(1).max(MAX_IDENTIFIER).describe(`Path parameter ${name}`);
}

/** Query parameters of the operations that expose them. */
const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = { filter, expand };

const asymmetricSecret = z
  .object({
    value: z.string().min(1),
    encryptionAlgorithm: z.string().min(1),
    encryptionCertThumbprint: z.string().optional(),
  })
  .strict();

const deviceBody = z
  .object({
    location: z.string().min(1),
    etag: z.string().optional(),
    sku: z.object({ name: z.string().optional(), tier: z.string().optional() }).strict().optional(),
    tags: z.record(z.string()).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict()
  .describe("The Data Box Edge device resource object");

const devicePatchBody = z
  .object({ tags: z.record(z.string()).optional() })
  .strict()
  .describe("Patch payload (tags) for the device");

const bandwidthBody = z
  .object({
    properties: z
      .object({
        days: z.array(z.string().min(1)),
        rateInMbps: z.number().int(),
        start: z.string().min(1),
        stop: z.string().min(1),
      })
      .strict(),
  })
  .strict()
  .describe("The bandwidth schedule to create or update");

const orderBody = z.record(z.unknown()).describe("The order resource to create or update");

const roleBody = z
  .object({ kind: z.string().min(1), properties: z.record(z.unknown()).optional() })
  .strict()
  .describe("The role to create or update");

const shareBody = z
  .object({
    properties: z
      .object({
        accessProtocol: z.string().min(1),
        monitoringStatus: z.string().min(1),
        shareStatus: z.string().min(1),
        dataPolicy: z.string().optional(),
        description: z.string().optional(),
        azureContainerInfo: z.record(z.unknown()).optional(),
        clientAccessRights: z.array(z.record(z.unknown())).optional(),
        userAccessRights: z.array(z.record(z.unknown())).optional(),
      })
      .strict(),
  })
  .strict()
  .describe("The share to create or update");

const credentialBody = z
  .object({
    properties: z
      .object({
        alias: z.string().min(1),
        accountType: z.string().min(1),
        sslStatus: z.string().min(1),
        accountKey: asymmetricSecret.optional(),
        blobDomainName: z.string().optional(),
        connectionString: z.string().optional(),
        storageAccountId: z.string().optional(),
        userName: z.string().optional(),
      })
      .strict(),
  })
  .strict()
  .describe("The storage account credential to create or update");

const storageAccountBody = z
  .object({
    properties: z
      .object({
        dataPolicy: z.string().optional(),
        description: z.string().optional(),
        storageAccountCredentialId: z.string().optional(),
        storageAccountStatus: z.string().optional(),
      })
      .strict(),
  })
  .strict()
  .describe("The storage account to create or update");

const containerBody = z
  .object({
    properties: z
      .object({
        dataFormat: z.string().min(1),
        refreshDetails: z.record(z.unknown()).optional(),
      })
      .strict(),
  })
  .strict()
  .describe("The container to create or update");

const triggerBody = z
  .object({ kind: z.string().min(1), properties: z.record(z.unknown()).optional() })
  .strict()
  .describe("The trigger to create or update");

const userBody = z
  .object({
    properties: z
      .object({
        userType: z.string().min(1),
        encryptedPassword: asymmetricSecret.optional(),
        shareAccessRights: z.array(z.record(z.unknown())).optional(),
      })
      .strict(),
  })
  .strict()
  .describe("The user to create or update");

const securitySettingsBody = z
  .object({ properties: z.object({ deviceAdminPassword: asymmetricSecret }).strict() })
  .strict()
  .describe("The security settings payload with the new admin password");

const uploadCertificateBody = z
  .object({
    properties: z
      .object({ authenticationType: z.string().optional(), certificate: z.string().min(1) })
      .strict(),
  })
  .strict()
  .describe("The certificate upload request");

/** JSON body schema of one operation; absent when the operation has no body. */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  Devices_CreateOrUpdate: deviceBody,
  Devices_Update: devicePatchBody,
  BandwidthSchedules_CreateOrUpdate: bandwidthBody,
  Orders_CreateOrUpdate: orderBody,
  Roles_CreateOrUpdate: roleBody,
  Shares_CreateOrUpdate: shareBody,
  StorageAccountCredentials_CreateOrUpdate: credentialBody,
  StorageAccounts_CreateOrUpdate: storageAccountBody,
  Containers_CreateOrUpdate: containerBody,
  Triggers_CreateOrUpdate: triggerBody,
  Users_CreateOrUpdate: userBody,
  Devices_CreateOrUpdateSecuritySettings: securitySettingsBody,
  Devices_UploadCertificate: uploadCertificateBody,
};

/** Operations that accept the OData `$filter` query parameter. */
const FILTER_OPERATIONS: ReadonlySet<string> = new Set([
  "Skus_List",
  "Triggers_ListByDataBoxEdgeDevice",
  "Users_ListByDataBoxEdgeDevice",
]);

/** Operations that accept the OData `$expand` query parameter. */
const EXPAND_OPERATIONS: ReadonlySet<string> = new Set([
  "Devices_ListBySubscription",
  "Devices_ListByResourceGroup",
]);

/** Strict input schema of one operation, generated from its path template. */
export function toolSchemaFor(path: string, operationId: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = pathParamSchema(name);
  }
  if (FILTER_OPERATIONS.has(operationId)) {
    shape.filter = QUERY_SCHEMAS.filter ?? filter;
  }
  if (EXPAND_OPERATIONS.has(operationId)) {
    shape.expand = QUERY_SCHEMAS.expand ?? expand;
  }
  const body = BODY_SCHEMAS[operationId];
  if (body !== undefined) {
    shape.body = body;
  }
  return z.object(shape).strict();
}

/** Human description of one operation. */
export function describeOperation(operationId: string, method: string, path: string): string {
  const spaced = operationId.replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return `${spaced.charAt(0).toUpperCase()}${spaced.slice(1)} (${method} ${path}).`;
}

/** `BandwidthSchedules_CreateOrUpdate` becomes `bandwidth_schedules_create_or_update`. */
export function toolNameOf(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/_/g, "_")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Builds one tool from its route row. */
function buildTool(client: OrchidClient, method: string, path: string, operationId: string): McpTool {
  const absolute = routePath(path);
  const inputSchema = toolSchemaFor(absolute, operationId);
  const names = pathParamNames(absolute);
  return {
    name: toolNameOf(operationId),
    description: describeOperation(operationId, method, absolute),
    method,
    path: absolute,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const params: Record<string, unknown> = {};
      for (const name of names) {
        params[name] = values[name];
      }
      if (typeof values.filter === "string") {
        params.filter = values.filter;
      }
      if (typeof values.expand === "string") {
        params.expand = values.expand;
      }
      if (values.body !== undefined) {
        params.body = values.body;
      }
      try {
        const dispatch = client as unknown as Record<
          string,
          (args: Record<string, unknown>) => Promise<unknown>
        >;
        const call = dispatch[methodNameOf(operationId)];
        if (call === undefined) {
          return errorResult(new Error(`Operation not installed: ${operationId}`));
        }
        const data = await call.call(client, params);
        if (data === undefined || data === null) {
          return textResult(completionEnvelope(method, params, names));
        }
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** `BandwidthSchedules_CreateOrUpdate` becomes `bandwidthSchedulesCreateOrUpdate`. */
function methodNameOf(operationId: string): string {
  const parts = operationId.split("_");
  return parts
    .map((part, index) =>
      index === 0 ? part.charAt(0).toLowerCase() + part.slice(1) : part.charAt(0).toUpperCase() + part.slice(1)
    )
    .join("");
}

/** Envelope returned by mutating tools whose operation yields no body. */
function completionEnvelope(
  method: string,
  params: Record<string, unknown>,
  names: readonly string[]
): Record<string, unknown> {
  const last = names[names.length - 1];
  const target = last === undefined ? {} : { [last]: params[last] };
  return { [method === "DELETE" ? "deleted" : "accepted"]: true, ...target };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map(([method, path, operationId]) => buildTool(client, method, path, operationId));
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
