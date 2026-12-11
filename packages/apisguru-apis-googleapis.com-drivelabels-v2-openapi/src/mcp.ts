import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Label,
  type LabelLimits,
  type LabelLock,
  type LabelPermission,
  type ListLabelsResponse,
  type ListLabelLocksResponse,
  type ListLabelPermissionsResponse,
  type UserCapabilities,
} from "./client";
import { isBoundedInput, sanitizeError } from "./security";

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

/** Semantic MCP server exposing every operation of the Drive Labels API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-drivelabels-v2-openapi";
const SERVER_VERSION = "0.0.1";

/** Longest resource name accepted by a path parameter. */
const MAX_NAME = 1024;
/** Longest free-form token (page tokens, update masks, revision ids). */
const MAX_TOKEN = 4096;
/** Longest language code. */
const MAX_LANGUAGE = 35;
/** Largest batch accepted by a batch mutation. */
const MAX_BATCH = 500;

const labelView = z.enum(["LABEL_VIEW_BASIC", "LABEL_VIEW_FULL"]);
const labelRole = z.enum(["LABEL_ROLE_UNSPECIFIED", "READER", "APPLIER", "ORGANIZER", "EDITOR"]);
const copyMode = z.enum([
  "COPY_MODE_UNSPECIFIED",
  "DO_NOT_COPY",
  "ALWAYS_COPY",
  "COPY_APPLIABLE",
]);

const nameField = (summary: string): z.ZodString =>
  z.string().min(1).max(MAX_NAME).describe(summary);

const disabledPolicySchema = z
  .object({
    hideInSearch: z.boolean().optional(),
    showInApply: z.boolean().optional(),
  })
  .strict();

const writeControlSchema = z
  .object({ requiredRevisionId: z.string().min(1).max(MAX_TOKEN).optional() })
  .strict();

const labelPropertiesSchema = z
  .object({
    title: z.string().min(1).max(MAX_NAME).optional(),
    description: z.string().max(MAX_TOKEN).optional(),
  })
  .strict();

const labelSchema = z
  .object({
    labelType: z.enum(["LABEL_TYPE_UNSPECIFIED", "SHARED", "ADMIN", "GOOGLE_APP"]).optional(),
    learnMoreUri: z.string().max(MAX_TOKEN).optional(),
    properties: labelPropertiesSchema.optional(),
    fields: z.array(z.record(z.string(), z.unknown())).max(MAX_BATCH).optional(),
  })
  .strict();

const permissionSchema = z
  .object({
    name: z.string().min(1).max(MAX_NAME).optional(),
    audience: z.string().min(1).max(MAX_NAME).optional(),
    email: z.string().min(1).max(MAX_NAME).optional(),
    group: z.string().min(1).max(MAX_NAME).optional(),
    person: z.string().min(1).max(MAX_NAME).optional(),
    role: labelRole.optional(),
  })
  .strict();

const adminToggle = z
  .boolean()
  .optional()
  .describe("Set to true to act with the user's admin credentials");

const languageCodeField = z
  .string()
  .min(2)
  .max(MAX_LANGUAGE)
  .optional()
  .describe("BCP-47 language code used to evaluate localized field labels");

const pageSizeField = (max: number, summary: string): z.ZodOptional<z.ZodNumber> =>
  z.number().int().min(1).max(max).optional().describe(`${summary} Maximum ${max}.`);

const pageTokenField = z
  .string()
  .min(1)
  .max(MAX_TOKEN)
  .optional()
  .describe("Token of the page to return");

const listLabelsSchema = z
  .object({
    customer: z
      .string()
      .min(1)
      .max(MAX_NAME)
      .optional()
      .describe('Customer scope, for example "customers/abcd1234"'),
    languageCode: languageCodeField,
    minimumRole: labelRole.optional(),
    pageSize: pageSizeField(200, "Maximum number of labels to return per page."),
    pageToken: pageTokenField,
    publishedOnly: z.boolean().optional(),
    useAdminAccess: adminToggle,
    view: labelView.optional(),
  })
  .strict();

const createLabelSchema = z
  .object({
    label: labelSchema.describe("Label resource to create"),
    languageCode: languageCodeField,
    useAdminAccess: adminToggle,
  })
  .strict();

const getLabelLimitsSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .max(MAX_NAME)
      .optional()
      .describe('Required by the API. Label revision resource name, must be "limits/label"'),
  })
  .strict();

const deleteLabelPermissionSchema = z
  .object({
    name: nameField("Label permission resource name"),
    useAdminAccess: adminToggle,
    requiredRevisionId: z.string().min(1).max(MAX_TOKEN).optional(),
  })
  .strict();

const getUserCapabilitiesSchema = z
  .object({
    name: nameField('Resource name of the user. Only "users/me/capabilities" is supported'),
    customer: z.string().min(1).max(MAX_NAME).optional(),
    useAdminAccess: adminToggle,
    view: labelView.optional(),
  })
  .strict();

const deltaUpdateLabelSchema = z
  .object({
    name: nameField("Label resource name to update"),
    requests: z.array(z.record(z.string(), z.unknown())).max(MAX_BATCH).optional(),
    languageCode: languageCodeField,
    useAdminAccess: adminToggle,
    view: labelView.optional(),
    writeControl: writeControlSchema.optional(),
  })
  .strict();

const disableLabelSchema = z
  .object({
    name: nameField("Label resource name"),
    disabledPolicy: disabledPolicySchema.optional(),
    languageCode: languageCodeField,
    updateMask: z.string().min(1).max(MAX_TOKEN).optional(),
    useAdminAccess: adminToggle,
    writeControl: writeControlSchema.optional(),
  })
  .strict();

const enableLabelSchema = z
  .object({
    name: nameField("Label resource name"),
    languageCode: languageCodeField,
    useAdminAccess: adminToggle,
    writeControl: writeControlSchema.optional(),
  })
  .strict();

const publishLabelSchema = z
  .object({
    name: nameField("Label resource name"),
    languageCode: languageCodeField,
    useAdminAccess: adminToggle,
    writeControl: writeControlSchema.optional(),
  })
  .strict();

const updateLabelCopyModeSchema = z
  .object({
    name: nameField("Label resource name"),
    copyMode: copyMode.describe("How applied labels are copied with Drive items"),
    languageCode: languageCodeField,
    useAdminAccess: adminToggle,
    view: labelView.optional(),
  })
  .strict();

const listLabelLocksSchema = z
  .object({
    parent: nameField("Label on which locks are applied, format labels/{label}"),
    pageSize: pageSizeField(200, "Maximum number of locks to return per page."),
    pageToken: pageTokenField,
  })
  .strict();

const listLabelPermissionsSchema = z
  .object({
    parent: nameField("Label resource name, format labels/{label}"),
    pageSize: pageSizeField(200, "Maximum number of permissions to return per page."),
    pageToken: pageTokenField,
    useAdminAccess: adminToggle,
  })
  .strict();

const labelPermissionMutationSchema = z
  .object({
    parent: nameField("Label resource name, format labels/{label}"),
    permission: permissionSchema.describe("Permission to create or update"),
    useAdminAccess: adminToggle,
  })
  .strict();

const batchDeletePermissionsSchema = z
  .object({
    parent: nameField("Label resource name shared by all permissions"),
    requests: z
      .array(z.record(z.string(), z.unknown()))
      .min(1)
      .max(MAX_BATCH)
      .describe("DeleteLabelPermissionRequest messages"),
    useAdminAccess: adminToggle,
  })
  .strict();

const batchUpdatePermissionsSchema = z
  .object({
    parent: nameField("Label resource name shared by all permissions"),
    requests: z
      .array(z.record(z.string(), z.unknown()))
      .min(1)
      .max(MAX_BATCH)
      .describe("UpdateLabelPermissionRequest messages"),
    useAdminAccess: adminToggle,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = sanitizeError(error, []).message;
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  if (!isBoundedInput(input)) {
    return {
      content: [{ type: "text", text: "Input rejected: oversized or unsafe structure" }],
      isError: true,
    };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_labels",
      description: "List labels, optionally scoped to a customer or filtered by minimum role.",
      method: "GET",
      path: "/v2/labels",
      operationId: "drivelabels.labels.list",
      inputSchema: listLabelsSchema,
      handler: (input) =>
        run(listLabelsSchema, input, async (parsed): Promise<ListLabelsResponse> =>
          client.listLabels(parsed)
        ),
    },
    {
      name: "create_label",
      description: "Create a new label with the given properties, fields and label type.",
      method: "POST",
      path: "/v2/labels",
      operationId: "drivelabels.labels.create",
      inputSchema: createLabelSchema,
      handler: (input) =>
        run(createLabelSchema, input, async (parsed): Promise<Label> =>
          client.createLabel(parsed.label as Label, {
            languageCode: parsed.languageCode,
            useAdminAccess: parsed.useAdminAccess,
          })
        ),
    },
    {
      name: "get_label_limits",
      description:
        "Get the constraints on the structure of a label, such as maximum fields and title length.",
      method: "GET",
      path: "/v2/limits/label",
      operationId: "drivelabels.limits.getLabel",
      inputSchema: getLabelLimitsSchema,
      handler: (input) =>
        run(getLabelLimitsSchema, input, async (parsed): Promise<LabelLimits> =>
          client.getLabelLimits({ name: parsed.name })
        ),
    },
    {
      name: "delete_label_permission",
      description: "Delete a label permission. Permissions are not revisioned.",
      method: "DELETE",
      path: "/v2/{name}",
      operationId: "drivelabels.labels.revisions.permissions.delete",
      inputSchema: deleteLabelPermissionSchema,
      handler: (input) =>
        run(deleteLabelPermissionSchema, input, async (parsed) =>
          client.deleteLabelPermission({
            name: parsed.name,
            useAdminAccess: parsed.useAdminAccess,
            requiredRevisionId: parsed.requiredRevisionId,
          })
        ),
    },
    {
      name: "get_user_capabilities",
      description: "Get the label capabilities of the current user.",
      method: "GET",
      path: "/v2/{name}",
      operationId: "drivelabels.users.getCapabilities",
      inputSchema: getUserCapabilitiesSchema,
      handler: (input) =>
        run(getUserCapabilitiesSchema, input, async (parsed): Promise<UserCapabilities> =>
          client.getUserCapabilities({
            name: parsed.name,
            customer: parsed.customer,
            useAdminAccess: parsed.useAdminAccess,
            view: parsed.view,
          })
        ),
    },
    {
      name: "delta_update_label",
      description:
        "Apply a set of update requests to a label, producing a new draft revision (all-or-nothing).",
      method: "POST",
      path: "/v2/{name}:delta",
      operationId: "drivelabels.labels.delta",
      inputSchema: deltaUpdateLabelSchema,
      handler: (input) =>
        run(deltaUpdateLabelSchema, input, async (parsed) =>
          client.deltaUpdateLabel(
            {
              name: parsed.name,
              useAdminAccess: parsed.useAdminAccess,
              languageCode: parsed.languageCode,
            },
            {
              requests: parsed.requests,
              languageCode: parsed.languageCode,
              useAdminAccess: parsed.useAdminAccess,
              view: parsed.view,
              writeControl: parsed.writeControl,
            }
          )
        ),
    },
    {
      name: "disable_label",
      description: "Disable a published label, producing a new disabled published revision.",
      method: "POST",
      path: "/v2/{name}:disable",
      operationId: "drivelabels.labels.disable",
      inputSchema: disableLabelSchema,
      handler: (input) =>
        run(disableLabelSchema, input, async (parsed): Promise<Label> =>
          client.disableLabel(
            {
              name: parsed.name,
              useAdminAccess: parsed.useAdminAccess,
              languageCode: parsed.languageCode,
            },
            {
              disabledPolicy: parsed.disabledPolicy,
              languageCode: parsed.languageCode,
              updateMask: parsed.updateMask,
              useAdminAccess: parsed.useAdminAccess,
              writeControl: parsed.writeControl,
            }
          )
        ),
    },
    {
      name: "enable_label",
      description: "Enable a disabled label and restore it to its published state.",
      method: "POST",
      path: "/v2/{name}:enable",
      operationId: "drivelabels.labels.enable",
      inputSchema: enableLabelSchema,
      handler: (input) =>
        run(enableLabelSchema, input, async (parsed): Promise<Label> =>
          client.enableLabel(
            {
              name: parsed.name,
              useAdminAccess: parsed.useAdminAccess,
              languageCode: parsed.languageCode,
            },
            {
              languageCode: parsed.languageCode,
              useAdminAccess: parsed.useAdminAccess,
              writeControl: parsed.writeControl,
            }
          )
        ),
    },
    {
      name: "publish_label",
      description: "Publish all draft changes to a label, creating a new published revision.",
      method: "POST",
      path: "/v2/{name}:publish",
      operationId: "drivelabels.labels.publish",
      inputSchema: publishLabelSchema,
      handler: (input) =>
        run(publishLabelSchema, input, async (parsed): Promise<Label> =>
          client.publishLabel(
            {
              name: parsed.name,
              useAdminAccess: parsed.useAdminAccess,
              languageCode: parsed.languageCode,
            },
            {
              languageCode: parsed.languageCode,
              useAdminAccess: parsed.useAdminAccess,
              writeControl: parsed.writeControl,
            }
          )
        ),
    },
    {
      name: "update_label_copy_mode",
      description:
        "Update a label copy mode. Changes take effect immediately and are not revisioned.",
      method: "POST",
      path: "/v2/{name}:updateLabelCopyMode",
      operationId: "drivelabels.labels.updateLabelCopyMode",
      inputSchema: updateLabelCopyModeSchema,
      handler: (input) =>
        run(updateLabelCopyModeSchema, input, async (parsed): Promise<Label> =>
          client.updateLabelCopyMode(
            {
              name: parsed.name,
              useAdminAccess: parsed.useAdminAccess,
              languageCode: parsed.languageCode,
            },
            {
              copyMode: parsed.copyMode,
              languageCode: parsed.languageCode,
              useAdminAccess: parsed.useAdminAccess,
              view: parsed.view,
            }
          )
        ),
    },
    {
      name: "list_label_locks",
      description: "List the label locks applied to a label.",
      method: "GET",
      path: "/v2/{parent}/locks",
      operationId: "drivelabels.labels.revisions.locks.list",
      inputSchema: listLabelLocksSchema,
      handler: (input) =>
        run(listLabelLocksSchema, input, async (parsed): Promise<ListLabelLocksResponse> =>
          client.listLabelLocks({
            parent: parsed.parent,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "list_label_permissions",
      description: "List the permissions on a label.",
      method: "GET",
      path: "/v2/{parent}/permissions",
      operationId: "drivelabels.labels.revisions.permissions.list",
      inputSchema: listLabelPermissionsSchema,
      handler: (input) =>
        run(
          listLabelPermissionsSchema,
          input,
          async (parsed): Promise<ListLabelPermissionsResponse> =>
            client.listLabelPermissions({
              parent: parsed.parent,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
              useAdminAccess: parsed.useAdminAccess,
            })
        ),
    },
    {
      name: "update_label_permissions",
      description: "Update a label permission, creating it when it does not exist.",
      method: "PATCH",
      path: "/v2/{parent}/permissions",
      operationId: "drivelabels.labels.revisions.updatePermissions",
      inputSchema: labelPermissionMutationSchema,
      handler: (input) =>
        run(labelPermissionMutationSchema, input, async (parsed): Promise<LabelPermission> =>
          client.updateLabelPermissions(
            { parent: parsed.parent, useAdminAccess: parsed.useAdminAccess },
            parsed.permission as LabelPermission
          )
        ),
    },
    {
      name: "create_label_permission",
      description: "Create a label permission for a principal on a label.",
      method: "POST",
      path: "/v2/{parent}/permissions",
      operationId: "drivelabels.labels.revisions.permissions.create",
      inputSchema: labelPermissionMutationSchema,
      handler: (input) =>
        run(labelPermissionMutationSchema, input, async (parsed): Promise<LabelPermission> =>
          client.createLabelPermission(
            { parent: parsed.parent, useAdminAccess: parsed.useAdminAccess },
            parsed.permission as LabelPermission
          )
        ),
    },
    {
      name: "batch_delete_label_permissions",
      description: "Delete one or more label permissions in a single request.",
      method: "POST",
      path: "/v2/{parent}/permissions:batchDelete",
      operationId: "drivelabels.labels.revisions.permissions.batchDelete",
      inputSchema: batchDeletePermissionsSchema,
      handler: (input) =>
        run(batchDeletePermissionsSchema, input, async (parsed) =>
          client.batchDeleteLabelPermissions(
            { parent: parsed.parent, useAdminAccess: parsed.useAdminAccess },
            { requests: parsed.requests, useAdminAccess: parsed.useAdminAccess }
          )
        ),
    },
    {
      name: "batch_update_label_permissions",
      description: "Update one or more label permissions in a single request.",
      method: "POST",
      path: "/v2/{parent}/permissions:batchUpdate",
      operationId: "drivelabels.labels.revisions.permissions.batchUpdate",
      inputSchema: batchUpdatePermissionsSchema,
      handler: (input) =>
        run(batchUpdatePermissionsSchema, input, async (parsed) =>
          client.batchUpdateLabelPermissions(
            { parent: parsed.parent, useAdminAccess: parsed.useAdminAccess },
            { requests: parsed.requests, useAdminAccess: parsed.useAdminAccess }
          )
        ),
    },
  ];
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

export type { ClientOptions, LabelLock };
