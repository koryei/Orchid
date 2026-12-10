import { z } from "zod";
import {
  ApiError,
  ManagementGroupsClient,
  type CheckNameAvailabilityRequest,
  type CheckNameAvailabilityResult,
  type CreateManagementGroupChildInfo,
  type EntityListResult,
  type ManagementGroup,
  type ManagementGroupListResult,
  type OperationListResult,
  type PatchManagementGroupRequest,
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

/** Semantic MCP server exposing every operation of the Management Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-managementgroups-management-2018-01-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const groupIdSchema = z.string().min(1).describe("Management Group ID.");
const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const cacheControlSchema = z
  .string()
  .optional()
  .describe("Indicates that the request shouldn't utilize any caches.");

const childTypeSchema = z.enum([
  "/providers/Microsoft.Management/managementGroups",
  "/subscriptions",
]);

const createManagementGroupChildInfoSchema: z.ZodType<CreateManagementGroupChildInfo> = z.lazy(() =>
  z
    .object({
      children: z.array(createManagementGroupChildInfoSchema).optional().describe("The list of children."),
      displayName: z.string().optional(),
      id: z.string().optional(),
      name: z.string().optional(),
      roles: z.array(z.string()).optional(),
      type: childTypeSchema.optional(),
    })
    .strict()
);

const nameAvailabilityRequestSchema: z.ZodType<CheckNameAvailabilityRequest> = z
  .object({
    name: z.string().optional().describe("The name to check for availability."),
    type: z
      .literal("/providers/Microsoft.Management/managementGroups")
      .optional()
      .describe("Fully qualified resource type which includes the provider namespace."),
  })
  .strict();

const createManagementGroupRequestSchema = z
  .object({
    id: z.string().optional().describe("The fully qualified ID for the management group."),
    name: z.string().optional().describe("The name of the management group."),
    properties: z
      .object({
        displayName: z.string().nullable().optional().describe("The friendly name of the management group."),
        details: z
          .object({
            parent: z
              .object({
                displayName: z.string().optional(),
                id: z.string().optional().describe("The fully qualified ID for the parent group."),
                name: z.string().optional(),
              })
              .strict()
              .optional(),
            updatedBy: z.string().optional(),
            updatedTime: z.string().optional(),
            version: z.number().optional(),
          })
          .strict()
          .optional(),
        children: z.array(createManagementGroupChildInfoSchema).nullable().optional(),
        roles: z.array(z.string()).nullable().optional(),
        tenantId: z.string().optional(),
      })
      .strict()
      .optional(),
    type: z.string().optional(),
  })
  .strict();

const patchManagementGroupRequestSchema: z.ZodType<PatchManagementGroupRequest> = z
  .object({
    displayName: z.string().nullable().optional().describe("The friendly name of the management group."),
    parentId: z
      .string()
      .nullable()
      .optional()
      .describe("The fully qualified ID for the parent management group."),
  })
  .strict();

const checkNameAvailabilitySchema = z.object({ body: nameAvailabilityRequestSchema }).strict();

const listEntitiesSchema = z
  .object({
    skipToken: z.string().optional().describe("Page continuation token ($skiptoken)."),
    groupName: z.string().optional().describe("Filter entities for a specific group."),
    cacheControl: cacheControlSchema,
  })
  .strict();

const listManagementGroupsSchema = z
  .object({
    skipToken: z.string().optional().describe("Page continuation token ($skiptoken)."),
    cacheControl: cacheControlSchema,
  })
  .strict();

const getManagementGroupSchema = z
  .object({
    groupId: groupIdSchema,
    expand: z.literal("children").optional().describe("Include children in the response payload."),
    recurse: z.boolean().optional().describe("Include the entire hierarchy in the response payload."),
    filter: z.string().optional().describe("Filter expression (e.g. children.childType ne Subscription)."),
    cacheControl: cacheControlSchema,
  })
  .strict();

const createOrUpdateManagementGroupSchema = z
  .object({
    groupId: groupIdSchema,
    body: createManagementGroupRequestSchema.describe("Management group creation parameters."),
    cacheControl: cacheControlSchema,
  })
  .strict();

const updateManagementGroupSchema = z
  .object({
    groupId: groupIdSchema,
    body: patchManagementGroupRequestSchema.describe("Management group patch parameters."),
    cacheControl: cacheControlSchema,
  })
  .strict();

const deleteManagementGroupSchema = z
  .object({ groupId: groupIdSchema, cacheControl: cacheControlSchema })
  .strict();

const subscriptionAssociationSchema = z
  .object({
    groupId: groupIdSchema,
    subscriptionId: subscriptionIdSchema,
    cacheControl: cacheControlSchema,
  })
  .strict();

const listOperationsSchema = z.object({}).strict();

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
export function createMcpTools(client: ManagementGroupsClient): readonly McpTool[] {
  return [
    {
      name: "check_name_availability",
      description: "Checks if the specified management group name is valid and unique.",
      method: "POST",
      path: "/providers/Microsoft.Management/checkNameAvailability",
      operationId: "CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<CheckNameAvailabilityResult> =>
            client.checkNameAvailability(parsed.body)
        ),
    },
    {
      name: "entities_list",
      description: "List all entities (Management Groups, Subscriptions, etc.) for the authenticated user.",
      method: "POST",
      path: "/providers/Microsoft.Management/getEntities",
      operationId: "Entities_List",
      inputSchema: listEntitiesSchema,
      handler: (input) =>
        run(listEntitiesSchema, input, async (parsed): Promise<EntityListResult> =>
          client.listEntities({
            skipToken: parsed.skipToken,
            groupName: parsed.groupName,
            cacheControl: parsed.cacheControl,
          })
        ),
    },
    {
      name: "management_groups_list",
      description: "List management groups for the authenticated user.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups",
      operationId: "ManagementGroups_List",
      inputSchema: listManagementGroupsSchema,
      handler: (input) =>
        run(listManagementGroupsSchema, input, async (parsed): Promise<ManagementGroupListResult> =>
          client.listManagementGroups({ skipToken: parsed.skipToken, cacheControl: parsed.cacheControl })
        ),
    },
    {
      name: "management_groups_get",
      description: "Get the details of a management group, optionally expanding children and recursing.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_Get",
      inputSchema: getManagementGroupSchema,
      handler: (input) =>
        run(getManagementGroupSchema, input, async (parsed): Promise<ManagementGroup> =>
          client.getManagementGroup(parsed.groupId, {
            expand: parsed.expand,
            recurse: parsed.recurse,
            filter: parsed.filter,
            cacheControl: parsed.cacheControl,
          })
        ),
    },
    {
      name: "management_groups_create_or_update",
      description:
        "Create or update a management group. Existing properties are replaced when the group already exists.",
      method: "PUT",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_CreateOrUpdate",
      inputSchema: createOrUpdateManagementGroupSchema,
      handler: (input) =>
        run(createOrUpdateManagementGroupSchema, input, async (parsed): Promise<ManagementGroup> =>
          client.createOrUpdateManagementGroup(parsed.groupId, {
            body: parsed.body,
            cacheControl: parsed.cacheControl,
          })
        ),
    },
    {
      name: "management_groups_update",
      description: "Update the display name or parent of a management group.",
      method: "PATCH",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_Update",
      inputSchema: updateManagementGroupSchema,
      handler: (input) =>
        run(updateManagementGroupSchema, input, async (parsed): Promise<ManagementGroup> =>
          client.updateManagementGroup(parsed.groupId, {
            body: parsed.body,
            cacheControl: parsed.cacheControl,
          })
        ),
    },
    {
      name: "management_groups_delete",
      description: "Delete a management group. Fails when the group still contains child resources.",
      method: "DELETE",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_Delete",
      inputSchema: deleteManagementGroupSchema,
      handler: (input) =>
        run(deleteManagementGroupSchema, input, async (parsed): Promise<null> => {
          await client.deleteManagementGroup(parsed.groupId, { cacheControl: parsed.cacheControl });
          return null;
        }),
    },
    {
      name: "management_group_subscriptions_create",
      description: "Associates an existing subscription with the management group.",
      method: "PUT",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      operationId: "ManagementGroupSubscriptions_Create",
      inputSchema: subscriptionAssociationSchema,
      handler: (input) =>
        run(subscriptionAssociationSchema, input, async (parsed): Promise<null> => {
          await client.createManagementGroupSubscription(parsed.groupId, parsed.subscriptionId, {
            cacheControl: parsed.cacheControl,
          });
          return null;
        }),
    },
    {
      name: "management_group_subscriptions_delete",
      description: "De-associates a subscription from the management group.",
      method: "DELETE",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      operationId: "ManagementGroupSubscriptions_Delete",
      inputSchema: subscriptionAssociationSchema,
      handler: (input) =>
        run(subscriptionAssociationSchema, input, async (parsed): Promise<null> => {
          await client.deleteManagementGroupSubscription(parsed.groupId, parsed.subscriptionId, {
            cacheControl: parsed.cacheControl,
          });
          return null;
        }),
    },
    {
      name: "operations_list",
      description: "Lists all of the available Management REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Management/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ManagementGroupsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ManagementGroupsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ManagementGroupsClient());
