/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Resource Manager API v2beta1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link CloudResourceManagerClient}.
 */
import { z } from "zod";
import { CloudResourceManagerClient } from "./client";

/** A single MCP tool exposing one Resource Manager operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: CloudResourceManagerClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: CloudResourceManagerClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: CloudResourceManagerClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/**
 * A Google resource name such as `folders/1234`, `organizations/42` or
 * `operations/abc`. Slashes are allowed as segment separators, but traversal
 * segments, backslashes and control characters are rejected up front.
 */
function resourceName(label: string, max = 512) {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !/[\\\r\n\u0000]/.test(value), { message: "Resource name contains forbidden characters" })
    .refine((value) => value.split("/").every((segment) => segment.length > 0 && segment !== "." && segment !== ".."), {
      message: "Resource name contains an empty or traversal segment",
    })
    .describe(label);
}

const operationName = resourceName("Operation resource name, e.g. operations/abc");
const folderId = resourceName("Folder resource name, e.g. folders/1234", 256);

const lifecycleState = z
  .enum(["LIFECYCLE_STATE_UNSPECIFIED", "ACTIVE", "DELETE_REQUESTED"])
  .describe("Lifecycle state of a folder");

const logType = z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).describe("Audit log type");

const folderBody = z
  .object({
    displayName: z
      .string()
      .min(1)
      .max(30)
      .optional()
      .describe("The folder's display name, unique amongst its siblings"),
    parent: z.string().min(1).optional().describe("The Folder's parent resource name"),
  })
  .strict();

const folderPatchBody = z
  .object({
    displayName: z.string().min(1).max(30).optional().describe("The new display name for the folder"),
  })
  .strict();

const searchFoldersBody = z
  .object({
    pageSize: z.number().int().nonnegative().optional().describe("Maximum number of folders to return"),
    pageToken: z.string().optional().describe("Pagination token from a previous search"),
    query: z
      .string()
      .optional()
      .describe("Search expression over displayName, lifecycleState and parent using =, NOT, AND, OR and *"),
  })
  .strict();

const moveFolderBody = z
  .object({
    destinationParent: z
      .string()
      .min(1)
      .describe("Required. Resource name of the Folder or Organization to reparent under"),
  })
  .strict();

const undeleteFolderBody = z.object({}).strict();

const exprSchema = z
  .object({
    description: z.string().optional().describe("Longer description of the expression"),
    expression: z.string().optional().describe("Textual representation in Common Expression Language syntax"),
    location: z.string().optional().describe("Location of the expression for error reporting"),
    title: z.string().optional().describe("Short title describing the expression's purpose"),
  })
  .strict();

const bindingSchema = z
  .object({
    condition: exprSchema.optional().describe("Condition under which this binding applies"),
    members: z.array(z.string()).optional().describe("Principals granted the role"),
    role: z.string().optional().describe("Role assigned to the members, e.g. roles/viewer"),
  })
  .strict();

const auditLogConfigSchema = z
  .object({
    exemptedMembers: z.array(z.string()).optional().describe("Identities exempt from this log type"),
    logType: logType.optional(),
  })
  .strict();

const auditConfigSchema = z
  .object({
    auditLogConfigs: z.array(auditLogConfigSchema).optional().describe("Log configuration per permission type"),
    service: z.string().optional().describe("Service enabled for audit logging, e.g. allServices"),
  })
  .strict();

const policySchema = z
  .object({
    auditConfigs: z.array(auditConfigSchema).optional().describe("Cloud audit logging configuration"),
    bindings: z.array(bindingSchema).optional().describe("Role bindings associating members with roles"),
    etag: z.string().optional().describe("Optimistic concurrency token"),
    version: z.number().int().nonnegative().optional().describe("Policy format version: 0, 1 or 3"),
  })
  .strict();

const getIamPolicyBody = z
  .object({
    options: z
      .object({
        requestedPolicyVersion: z
          .number()
          .int()
          .nonnegative()
          .optional()
          .describe("Maximum policy version used to format the policy"),
      })
      .strict()
      .optional()
      .describe("Options for GetIamPolicy"),
  })
  .strict();

const setIamPolicyBody = z
  .object({
    policy: policySchema.optional().describe("Required. The complete policy to apply to the resource"),
    updateMask: z.string().optional().describe("Field mask restricting which policy fields are modified"),
  })
  .strict();

const testIamPermissionsBody = z
  .object({
    permissions: z.array(z.string().min(1)).optional().describe("Permissions to check, wildcards are not allowed"),
  })
  .strict();

const optionalQueryString = (label: string) => z.string().max(1024).optional().describe(label);

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running Resource Manager operation so it can be polled.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: operationName }).strict(),
    handler: (input, client) => client.getOperation(input.name),
  }),
  defineTool({
    name: "list_folders",
    description: "Lists the Folders that are direct descendants of the supplied Organization or Folder.",
    method: "GET",
    path: "/v2/folders",
    inputSchema: z
      .object({
        pageSize: z.number().int().positive().optional().describe("Maximum number of Folders to return"),
        pageToken: optionalQueryString("Pagination token from a previous ListFolders call"),
        parent: z.string().min(1).optional().describe("Required. Resource name of the Organization or Folder listed"),
        showDeleted: z.boolean().optional().describe("Include Folders in the DELETE_REQUESTED state"),
      })
      .strict(),
    handler: (input, client) =>
      client.listFolders({
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        parent: input.parent,
        showDeleted: input.showDeleted,
      }),
  }),
  defineTool({
    name: "create_folder",
    description: "Creates a Folder in the resource hierarchy and returns a long-running Operation.",
    method: "POST",
    path: "/v2/folders",
    inputSchema: z
      .object({
        parent: z
          .string()
          .min(1)
          .optional()
          .describe("Required. Resource name of the new Folder's parent, e.g. organizations/42"),
        body: folderBody,
      })
      .strict(),
    handler: (input, client) => client.createFolder(input.body, input.parent),
  }),
  defineTool({
    name: "search_folders",
    description: "Searches for folders that match specific filter criteria across the accessible hierarchy.",
    method: "POST",
    path: "/v2/folders:search",
    inputSchema: z.object({ body: searchFoldersBody }).strict(),
    handler: (input, client) => client.searchFolders(input.body),
  }),
  defineTool({
    name: "delete_folder",
    description: "Requests deletion of a Folder, moving it into the DELETE_REQUESTED state.",
    method: "DELETE",
    path: "/v2/{name}",
    inputSchema: z.object({ name: folderId }).strict(),
    handler: (input, client) => client.deleteFolder(input.name),
  }),
  defineTool({
    name: "get_folder",
    description: "Retrieves a Folder identified by the supplied resource name.",
    method: "GET",
    path: "/v2/{name}",
    inputSchema: z.object({ name: folderId }).strict(),
    handler: (input, client) => client.getFolder(input.name),
  }),
  defineTool({
    name: "patch_folder",
    description: "Updates a Folder, changing its display name.",
    method: "PATCH",
    path: "/v2/{name}",
    inputSchema: z
      .object({
        name: folderId,
        updateMask: z.string().optional().describe("Required. Fields to be updated; only display_name is allowed"),
        body: folderPatchBody,
      })
      .strict(),
    handler: (input, client) => client.patchFolder(input.name, input.body, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "move_folder",
    description: "Moves a Folder under a new resource parent and returns a long-running Operation.",
    method: "POST",
    path: "/v2/{name}:move",
    inputSchema: z.object({ name: folderId, body: moveFolderBody }).strict(),
    handler: (input, client) => client.moveFolder(input.name, input.body),
  }),
  defineTool({
    name: "undelete_folder",
    description: "Cancels the deletion request for a Folder in the DELETE_REQUESTED state.",
    method: "POST",
    path: "/v2/{name}:undelete",
    inputSchema: z.object({ name: folderId, body: undeleteFolderBody.optional() }).strict(),
    handler: (input, client) => client.undeleteFolder(input.name),
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the IAM access control policy for a Folder.",
    method: "POST",
    path: "/v2/{resource}:getIamPolicy",
    inputSchema: z.object({ resource: folderId, body: getIamPolicyBody.optional() }).strict(),
    handler: (input, client) => client.getIamPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the IAM access control policy on a Folder, replacing the existing policy.",
    method: "POST",
    path: "/v2/{resource}:setIamPolicy",
    inputSchema: z.object({ resource: folderId, body: setIamPolicyBody }).strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the permissions that a caller has on the specified Folder.",
    method: "POST",
    path: "/v2/{resource}:testIamPermissions",
    inputSchema: z.object({ resource: folderId, body: testIamPermissionsBody }).strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: CloudResourceManagerClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}

/** Lifecycle-state enum re-exported for tool consumers. */
export const MCP_LIFECYCLE_STATES: readonly z.infer<typeof lifecycleState>[] = lifecycleState.options;
