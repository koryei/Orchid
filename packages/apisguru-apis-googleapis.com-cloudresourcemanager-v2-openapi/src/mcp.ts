import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Folder,
  type JsonObject,
  type ListFoldersResponse,
  type Operation,
  type Policy,
  type SearchFoldersResponse,
  type TestIamPermissionsResponse,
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

/** Semantic MCP server exposing every operation of the Cloud Resource Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudresourcemanager-v2-openapi";
const SERVER_VERSION = "0.0.1";

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  fields: z.string().optional().describe("Selector specifying which fields to include."),
  prettyPrint: z.boolean().optional().describe("Return response with indentation."),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier."),
  callback: z.string().optional().describe("JSONP callback name."),
};

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.unknown());
const folderBodySchema = jsonObjectSchema.describe("Folder resource payload.");

const nameSchema = z
  .string()
  .min(1)
  .describe("Resource name, e.g. folders/1234 or operations/abc.");

const operationsGetSchema = z
  .object({ name: nameSchema, ...commonFields })
  .strict();

const foldersListSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .optional()
      .describe("Resource name of the Organization or Folder being listed, e.g. organizations/123."),
    pageSize: z.number().int().positive().optional().describe("Maximum number of Folders to return."),
    pageToken: z.string().optional().describe("Pagination token from a previous ListFolders call."),
    showDeleted: z.boolean().optional().describe("Include Folders in the DELETE_REQUESTED state."),
    ...commonFields,
  })
  .strict();

const foldersCreateSchema = z
  .object({
    parent: z.string().min(1).optional().describe("Resource name of the new Folder's parent."),
    folder: folderBodySchema.optional(),
    ...commonFields,
  })
  .strict();

const foldersSearchSchema = z
  .object({
    pageSize: z.number().int().positive().optional().describe("Maximum number of folders to return."),
    pageToken: z.string().optional().describe("Pagination token from a previous SearchFolders call."),
    query: z
      .string()
      .optional()
      .describe("Query over displayName, lifecycleState and parent, e.g. lifecycleState=ACTIVE."),
    ...commonFields,
  })
  .strict();

const foldersDeleteSchema = z.object({ name: nameSchema, ...commonFields }).strict();

const foldersGetSchema = z.object({ name: nameSchema, ...commonFields }).strict();

const foldersPatchSchema = z
  .object({
    name: nameSchema,
    updateMask: z.string().optional().describe("Fields to update; only display_name is supported."),
    folder: folderBodySchema.optional(),
    ...commonFields,
  })
  .strict();

const foldersMoveSchema = z
  .object({
    name: nameSchema,
    destinationParent: z
      .string()
      .min(1)
      .describe("Resource name of the Folder or Organization to reparent under."),
    ...commonFields,
  })
  .strict();

const foldersUndeleteSchema = z.object({ name: nameSchema, ...commonFields }).strict();

const resourceSchema = z
  .string()
  .min(1)
  .describe("Folder resource name, e.g. folders/1234.");

const getIamPolicySchema = z
  .object({
    resource: resourceSchema,
    requestedPolicyVersion: z.number().int().min(0).optional().describe("Maximum policy version to format."),
    ...commonFields,
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: resourceSchema,
    policy: jsonObjectSchema.describe("Complete IAM policy to apply."),
    updateMask: z.string().optional().describe("FieldMask limiting which policy fields change."),
    ...commonFields,
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: resourceSchema,
    permissions: z
      .array(z.string().min(1))
      .min(1)
      .describe("Permissions to check, e.g. resourcemanager.folders.get."),
    ...commonFields,
  })
  .strict();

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_get",
      description:
        "Get the latest state of a long-running operation so clients can poll for completion.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "cloudresourcemanager.operations.get",
      inputSchema: operationsGetSchema,
      handler: (input) =>
        run(operationsGetSchema, input, async (parsed): Promise<Operation> =>
          client.operationsGet(parsed.name, { query: parsed })
        ),
    },
    {
      name: "folders_list",
      description:
        "List the Folders that are direct descendants of a parent Organization or Folder, sorted by display name.",
      method: "GET",
      path: "/v2/folders",
      operationId: "cloudresourcemanager.folders.list",
      inputSchema: foldersListSchema,
      handler: (input) =>
        run(foldersListSchema, input, async (parsed): Promise<ListFoldersResponse> =>
          client.foldersList(parsed, { query: parsed })
        ),
    },
    {
      name: "folders_create",
      description:
        "Create a Folder in the resource hierarchy and return the long-running Operation tracking it.",
      method: "POST",
      path: "/v2/folders",
      operationId: "cloudresourcemanager.folders.create",
      inputSchema: foldersCreateSchema,
      handler: (input) =>
        run(foldersCreateSchema, input, async (parsed): Promise<Operation> =>
          client.foldersCreate(
            { parent: parsed.parent, body: parsed.folder as Folder | undefined },
            { query: parsed }
          )
        ),
    },
    {
      name: "folders_search",
      description:
        "Search folders matching filter criteria such as displayName, lifecycleState and parent.",
      method: "POST",
      path: "/v2/folders:search",
      operationId: "cloudresourcemanager.folders.search",
      inputSchema: foldersSearchSchema,
      handler: (input) =>
        run(foldersSearchSchema, input, async (parsed): Promise<SearchFoldersResponse> =>
          client.foldersSearch(
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken, query: parsed.query },
            { query: parsed }
          )
        ),
    },
    {
      name: "folders_delete",
      description: "Request deletion of a Folder, moving it into the DELETE_REQUESTED state.",
      method: "DELETE",
      path: "/v2/{name}",
      operationId: "cloudresourcemanager.folders.delete",
      inputSchema: foldersDeleteSchema,
      handler: (input) =>
        run(foldersDeleteSchema, input, async (parsed): Promise<Folder> =>
          client.foldersDelete(parsed.name, { query: parsed })
        ),
    },
    {
      name: "folders_get",
      description: "Retrieve a Folder identified by its resource name.",
      method: "GET",
      path: "/v2/{name}",
      operationId: "cloudresourcemanager.folders.get",
      inputSchema: foldersGetSchema,
      handler: (input) =>
        run(foldersGetSchema, input, async (parsed): Promise<Folder> =>
          client.foldersGet(parsed.name, { query: parsed })
        ),
    },
    {
      name: "folders_patch",
      description: "Update a Folder's display name using the supplied update mask.",
      method: "PATCH",
      path: "/v2/{name}",
      operationId: "cloudresourcemanager.folders.patch",
      inputSchema: foldersPatchSchema,
      handler: (input) =>
        run(foldersPatchSchema, input, async (parsed): Promise<Folder> =>
          client.foldersPatch(
            parsed.name,
            { updateMask: parsed.updateMask, body: parsed.folder as Folder | undefined },
            { query: parsed }
          )
        ),
    },
    {
      name: "folders_move",
      description: "Move a Folder under a new resource parent and return the tracking Operation.",
      method: "POST",
      path: "/v2/{name}:move",
      operationId: "cloudresourcemanager.folders.move",
      inputSchema: foldersMoveSchema,
      handler: (input) =>
        run(foldersMoveSchema, input, async (parsed): Promise<Operation> =>
          client.foldersMove(parsed.name, { destinationParent: parsed.destinationParent }, { query: parsed })
        ),
    },
    {
      name: "folders_undelete",
      description: "Cancel the deletion request for a Folder in the DELETE_REQUESTED state.",
      method: "POST",
      path: "/v2/{name}:undelete",
      operationId: "cloudresourcemanager.folders.undelete",
      inputSchema: foldersUndeleteSchema,
      handler: (input) =>
        run(foldersUndeleteSchema, input, async (parsed): Promise<Folder> =>
          client.foldersUndelete(parsed.name, {}, { query: parsed })
        ),
    },
    {
      name: "folders_get_iam_policy",
      description: "Get the IAM access control policy for a Folder.",
      method: "POST",
      path: "/v2/{resource}:getIamPolicy",
      operationId: "cloudresourcemanager.folders.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.foldersGetIamPolicy(
            parsed.resource,
            { options: { requestedPolicyVersion: parsed.requestedPolicyVersion } },
            { query: parsed }
          )
        ),
    },
    {
      name: "folders_set_iam_policy",
      description: "Set the IAM access control policy on a Folder, replacing the existing policy.",
      method: "POST",
      path: "/v2/{resource}:setIamPolicy",
      operationId: "cloudresourcemanager.folders.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.foldersSetIamPolicy(
            parsed.resource,
            { policy: parsed.policy as Policy, updateMask: parsed.updateMask },
            { query: parsed }
          )
        ),
    },
    {
      name: "folders_test_iam_permissions",
      description: "Return the subset of permissions the caller holds on a Folder.",
      method: "POST",
      path: "/v2/{resource}:testIamPermissions",
      operationId: "cloudresourcemanager.folders.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed): Promise<TestIamPermissionsResponse> =>
          client.foldersTestIamPermissions(
            parsed.resource,
            { permissions: parsed.permissions },
            { query: parsed }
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

export type { ClientOptions };
