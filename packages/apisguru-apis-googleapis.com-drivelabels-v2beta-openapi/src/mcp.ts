/**
 * Semantic MCP server for the Drive Labels API (v2beta).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { DriveLabelsClient } from "./client";
import { DriveLabelsClient as DriveLabelsClientImpl } from "./client";
import type {
  BatchDeleteLabelPermissionsRequest,
  BatchUpdateLabelPermissionsRequest,
  DeltaUpdateLabelRequest,
  DisableLabelRequest,
  EnableLabelRequest,
  Label,
  LabelPermission,
  PublishLabelRequest,
  UpdateLabelCopyModeRequest,
  WriteControl,
} from "./types";

/** Any JSON value accepted by a Google API request body. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Recursive validator for arbitrary JSON payloads. */
export const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValueSchema), z.record(jsonValueSchema)]),
);

/** Builds a strict object schema typed as `T`, rejecting unknown keys. */
function strictBody<T>(shape: z.ZodRawShape): z.ZodType<T> {
  return z.object(shape).strict() as unknown as z.ZodType<T>;
}

/** Builds a strict object schema from a list of top-level keys typed as `T`. */
function strictKeys<T>(keys: readonly string[]): z.ZodType<T> {
  const shape: z.ZodRawShape = {};
  for (const key of keys) {
    shape[key] = jsonValueSchema.optional();
  }
  return strictBody<T>(shape);
}

/** Query parameters shared by every Drive Labels operation. */
export const commonParamsShape = {
  dollarXgafv: z.enum(["1", "2"]).optional(),
  accessToken: z.string().optional(),
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: z.string().optional(),
  fields: z.string().optional(),
  key: z.string().optional(),
  oauthToken: z.string().optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().max(40).optional(),
  uploadProtocol: z.string().optional(),
  uploadType: z.string().optional(),
};

/** View selector for Label reads. */
export const labelViewSchema = z.enum(["LABEL_VIEW_BASIC", "LABEL_VIEW_FULL"]);

/** Role a principal holds on a Label. */
export const labelRoleSchema = z.enum(["LABEL_ROLE_UNSPECIFIED", "READER", "APPLIER", "ORGANIZER", "EDITOR"]);

/** Copy mode of an applied Label. */
export const copyModeSchema = z.enum(["COPY_MODE_UNSPECIFIED", "DO_NOT_COPY", "ALWAYS_COPY", "COPY_APPLIABLE"]);

/** Write control for revisioned writes. */
export const writeControlSchema = z.object({ requiredRevisionId: z.string().optional() }).strict();

/** Disabled policy for a Label, Field or Choice. */
export const disabledPolicySchema = z
  .object({ hideInSearch: z.boolean().optional(), showInApply: z.boolean().optional() })
  .strict();

/** Request body of `labels.create` (GoogleAppsDriveLabelsV2betaLabel). */
export const labelBodySchema = strictKeys<Label>([
  "appliedCapabilities",
  "appliedLabelPolicy",
  "createTime",
  "creator",
  "customer",
  "disableTime",
  "disabler",
  "displayHints",
  "fields",
  "id",
  "labelType",
  "learnMoreUri",
  "lifecycle",
  "lockStatus",
  "name",
  "properties",
  "publishTime",
  "publisher",
  "revisionCreateTime",
  "revisionCreator",
  "revisionId",
  "schemaCapabilities",
]);

/** Request body of the Label permission endpoints. */
export const labelPermissionBodySchema = strictBody<LabelPermission>({
  audience: z.string().optional(),
  email: z.string().optional(),
  group: z.string().optional(),
  name: z.string().optional(),
  person: z.string().optional(),
  role: labelRoleSchema.optional(),
});

/** Request body of `labels.delta`. */
export const deltaUpdateLabelBodySchema = strictBody<DeltaUpdateLabelRequest>({
  languageCode: z.string().optional(),
  requests: z.array(jsonValueSchema).optional(),
  useAdminAccess: z.boolean().optional(),
  view: labelViewSchema.optional(),
  writeControl: writeControlSchema.optional(),
});

/** Request body of `labels.disable`. */
export const disableLabelBodySchema = strictBody<DisableLabelRequest>({
  disabledPolicy: disabledPolicySchema.optional(),
  languageCode: z.string().optional(),
  updateMask: z.string().optional(),
  useAdminAccess: z.boolean().optional(),
  writeControl: writeControlSchema.optional(),
});

/** Request body of `labels.enable` and `labels.publish`. */
export const labelWriteBodySchema = strictBody<EnableLabelRequest & PublishLabelRequest>({
  languageCode: z.string().optional(),
  useAdminAccess: z.boolean().optional(),
  writeControl: writeControlSchema.optional(),
});

/** Request body of `labels.updateLabelCopyMode`. */
export const updateLabelCopyModeBodySchema = strictBody<UpdateLabelCopyModeRequest>({
  copyMode: copyModeSchema,
  languageCode: z.string().optional(),
  useAdminAccess: z.boolean().optional(),
  view: labelViewSchema.optional(),
});

/** Request body of `labels.revisions.permissions.batchDelete`. */
export const batchDeletePermissionsBodySchema = strictBody<BatchDeleteLabelPermissionsRequest>({
  requests: z
    .array(z.object({ name: z.string().optional(), useAdminAccess: z.boolean().optional() }).strict())
    .optional(),
  useAdminAccess: z.boolean().optional(),
});

/** Request body of `labels.revisions.permissions.batchUpdate`. */
export const batchUpdatePermissionsBodySchema = strictBody<BatchUpdateLabelPermissionsRequest>({
  requests: z
    .array(
      z
        .object({
          labelPermission: labelPermissionBodySchema.optional(),
          parent: z.string().optional(),
          useAdminAccess: z.boolean().optional(),
        })
        .strict(),
    )
    .optional(),
  useAdminAccess: z.boolean().optional(),
});

const listLabelsInput = z
  .object({
    ...commonParamsShape,
    customer: z.string().optional(),
    languageCode: z.string().optional(),
    minimumRole: labelRoleSchema.optional(),
    pageSize: z.number().int().min(0).optional(),
    pageToken: z.string().optional(),
    publishedOnly: z.boolean().optional(),
    useAdminAccess: z.boolean().optional(),
    view: labelViewSchema.optional(),
  })
  .strict();

const createLabelInput = z
  .object({
    ...commonParamsShape,
    languageCode: z.string().optional(),
    useAdminAccess: z.boolean().optional(),
    body: labelBodySchema,
  })
  .strict();

const getLabelLimitsInput = z.object({ ...commonParamsShape, name: z.string().min(1) }).strict();

const deleteLabelPermissionInput = z
  .object({
    ...commonParamsShape,
    name: z.string().min(1),
    useAdminAccess: z.boolean().optional(),
    writeControlRequiredRevisionId: z.string().optional(),
  })
  .strict();

const getUserCapabilitiesInput = z
  .object({
    ...commonParamsShape,
    name: z.string().min(1),
    customer: z.string().optional(),
    useAdminAccess: z.boolean().optional(),
    view: labelViewSchema.optional(),
  })
  .strict();

const deltaUpdateLabelInput = z
  .object({ ...commonParamsShape, name: z.string().min(1), body: deltaUpdateLabelBodySchema })
  .strict();

const disableLabelInput = z
  .object({ ...commonParamsShape, name: z.string().min(1), body: disableLabelBodySchema.optional() })
  .strict();

const enableLabelInput = z
  .object({ ...commonParamsShape, name: z.string().min(1), body: labelWriteBodySchema.optional() })
  .strict();

const publishLabelInput = z
  .object({ ...commonParamsShape, name: z.string().min(1), body: labelWriteBodySchema.optional() })
  .strict();

const updateLabelCopyModeInput = z
  .object({ ...commonParamsShape, name: z.string().min(1), body: updateLabelCopyModeBodySchema })
  .strict();

const listLabelLocksInput = z
  .object({
    ...commonParamsShape,
    parent: z.string().min(1),
    pageSize: z.number().int().min(0).optional(),
    pageToken: z.string().optional(),
  })
  .strict();

const listLabelPermissionsInput = z
  .object({
    ...commonParamsShape,
    parent: z.string().min(1),
    pageSize: z.number().int().min(0).optional(),
    pageToken: z.string().optional(),
    useAdminAccess: z.boolean().optional(),
  })
  .strict();

const updateLabelPermissionsInput = z
  .object({
    ...commonParamsShape,
    parent: z.string().min(1),
    useAdminAccess: z.boolean().optional(),
    body: labelPermissionBodySchema,
  })
  .strict();

const createLabelPermissionInput = z
  .object({
    ...commonParamsShape,
    parent: z.string().min(1),
    useAdminAccess: z.boolean().optional(),
    body: labelPermissionBodySchema,
  })
  .strict();

const batchDeleteLabelPermissionsInput = z
  .object({ ...commonParamsShape, parent: z.string().min(1), body: batchDeletePermissionsBodySchema })
  .strict();

const batchUpdateLabelPermissionsInput = z
  .object({ ...commonParamsShape, parent: z.string().min(1), body: batchUpdatePermissionsBodySchema })
  .strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: DriveLabelsClient, args: unknown) => Promise<unknown>;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "list_labels",
    description:
      "Lists Labels, optionally scoped to a customer and filtered by minimum role, published state or view.",
    method: "GET",
    path: "/v2beta/labels",
    operationId: "drivelabels.labels.list",
    inputSchema: listLabelsInput,
    handler: async (client, args) => client.listLabels(listLabelsInput.parse(args)),
  },
  {
    name: "create_label",
    description: "Creates a new Label.",
    method: "POST",
    path: "/v2beta/labels",
    operationId: "drivelabels.labels.create",
    inputSchema: createLabelInput,
    handler: async (client, args) => {
      const { body, ...params } = createLabelInput.parse(args);
      return client.createLabel(body, params);
    },
  },
  {
    name: "get_label_limits",
    description:
      "Gets the constraints on the structure of a Label: maximum Fields, maximum title and description length, draft revisions kept.",
    method: "GET",
    path: "/v2beta/limits/label",
    operationId: "drivelabels.limits.getLabel",
    inputSchema: getLabelLimitsInput,
    handler: async (client, args) => client.getLabelLimits(getLabelLimitsInput.parse(args)),
  },
  {
    name: "delete_label_permission",
    description:
      "Deletes a Label's permission. Permissions affect the Label as a whole, are not revisioned and need no publishing.",
    method: "DELETE",
    path: "/v2beta/{name}",
    operationId: "drivelabels.labels.revisions.permissions.delete",
    inputSchema: deleteLabelPermissionInput,
    handler: async (client, args) => client.deleteLabelPermission(deleteLabelPermissionInput.parse(args)),
  },
  {
    name: "get_user_capabilities",
    description: "Gets the user capabilities. Only the resource name users/me/capabilities is supported.",
    method: "GET",
    path: "/v2beta/{name}",
    operationId: "drivelabels.users.getCapabilities",
    inputSchema: getUserCapabilitiesInput,
    handler: async (client, args) => {
      const { name, ...query } = getUserCapabilitiesInput.parse(args);
      return client.getUserCapabilities({ name, ...query });
    },
  },
  {
    name: "delta_update_label",
    description:
      "Applies a set of update requests to a Label, producing a new draft revision. The batch is all-or-nothing.",
    method: "POST",
    path: "/v2beta/{name}:delta",
    operationId: "drivelabels.labels.delta",
    inputSchema: deltaUpdateLabelInput,
    handler: async (client, args) => {
      const { name, body, ...query } = deltaUpdateLabelInput.parse(args);
      return client.deltaUpdateLabel({ name, ...query }, body);
    },
  },
  {
    name: "disable_label",
    description:
      "Disables a published Label, producing a new disabled published revision. A disabled Label may then be deleted.",
    method: "POST",
    path: "/v2beta/{name}:disable",
    operationId: "drivelabels.labels.disable",
    inputSchema: disableLabelInput,
    handler: async (client, args) => {
      const { name, body, ...query } = disableLabelInput.parse(args);
      const payload: DisableLabelRequest = body ?? {};
      return client.disableLabel({ name, ...query }, payload);
    },
  },
  {
    name: "enable_label",
    description: "Enables a disabled Label and restores it to its published state.",
    method: "POST",
    path: "/v2beta/{name}:enable",
    operationId: "drivelabels.labels.enable",
    inputSchema: enableLabelInput,
    handler: async (client, args) => {
      const { name, body, ...query } = enableLabelInput.parse(args);
      const payload: EnableLabelRequest = body ?? {};
      return client.enableLabel({ name, ...query }, payload);
    },
  },
  {
    name: "publish_label",
    description:
      "Publishes all draft changes to the Label. Once published, the Label may not return to its draft state.",
    method: "POST",
    path: "/v2beta/{name}:publish",
    operationId: "drivelabels.labels.publish",
    inputSchema: publishLabelInput,
    handler: async (client, args) => {
      const { name, body, ...query } = publishLabelInput.parse(args);
      const payload: PublishLabelRequest = body ?? {};
      return client.publishLabel({ name, ...query }, payload);
    },
  },
  {
    name: "update_label_copy_mode",
    description:
      "Updates a Label's copy mode. Changes are not revisioned, need no publishing and take effect immediately.",
    method: "POST",
    path: "/v2beta/{name}:updateLabelCopyMode",
    operationId: "drivelabels.labels.updateLabelCopyMode",
    inputSchema: updateLabelCopyModeInput,
    handler: async (client, args) => {
      const { name, body, ...query } = updateLabelCopyModeInput.parse(args);
      return client.updateLabelCopyMode({ name, ...query }, body);
    },
  },
  {
    name: "list_label_locks",
    description: "Lists the LabelLocks on a Label.",
    method: "GET",
    path: "/v2beta/{parent}/locks",
    operationId: "drivelabels.labels.revisions.locks.list",
    inputSchema: listLabelLocksInput,
    handler: async (client, args) => {
      const { parent, ...query } = listLabelLocksInput.parse(args);
      return client.listLabelLocks({ parent, ...query });
    },
  },
  {
    name: "list_label_permissions",
    description: "Lists a Label's permissions.",
    method: "GET",
    path: "/v2beta/{parent}/permissions",
    operationId: "drivelabels.labels.revisions.permissions.list",
    inputSchema: listLabelPermissionsInput,
    handler: async (client, args) => {
      const { parent, ...query } = listLabelPermissionsInput.parse(args);
      return client.listLabelPermissions({ parent, ...query });
    },
  },
  {
    name: "update_label_permissions",
    description:
      "Updates a Label's permissions (PATCH). Creates the permission when absent, otherwise updates the existing one.",
    method: "PATCH",
    path: "/v2beta/{parent}/permissions",
    operationId: "drivelabels.labels.revisions.updatePermissions",
    inputSchema: updateLabelPermissionsInput,
    handler: async (client, args) => {
      const { parent, body, ...query } = updateLabelPermissionsInput.parse(args);
      return client.updateLabelPermissions({ parent, ...query }, body);
    },
  },
  {
    name: "create_label_permission",
    description:
      "Updates a Label's permissions (POST). Creates the permission when absent, otherwise updates the existing one.",
    method: "POST",
    path: "/v2beta/{parent}/permissions",
    operationId: "drivelabels.labels.revisions.permissions.create",
    inputSchema: createLabelPermissionInput,
    handler: async (client, args) => {
      const { parent, body, ...query } = createLabelPermissionInput.parse(args);
      return client.createLabelPermission({ parent, ...query }, body);
    },
  },
  {
    name: "batch_delete_label_permissions",
    description: "Deletes one or more Label permissions.",
    method: "POST",
    path: "/v2beta/{parent}/permissions:batchDelete",
    operationId: "drivelabels.labels.revisions.permissions.batchDelete",
    inputSchema: batchDeleteLabelPermissionsInput,
    handler: async (client, args) => {
      const { parent, body, ...query } = batchDeleteLabelPermissionsInput.parse(args);
      return client.batchDeleteLabelPermissions({ parent, ...query }, body);
    },
  },
  {
    name: "batch_update_label_permissions",
    description: "Updates one or more Label permissions.",
    method: "POST",
    path: "/v2beta/{parent}/permissions:batchUpdate",
    operationId: "drivelabels.labels.revisions.permissions.batchUpdate",
    inputSchema: batchUpdateLabelPermissionsInput,
    handler: async (client, args) => {
      const { parent, body, ...query } = batchUpdateLabelPermissionsInput.parse(args);
      return client.batchUpdateLabelPermissions({ parent, ...query }, body);
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: DriveLabelsClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: DriveLabelsClient = new DriveLabelsClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
