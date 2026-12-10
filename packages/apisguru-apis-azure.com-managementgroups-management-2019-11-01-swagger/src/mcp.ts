import { z } from "zod";
import {
  ApiError,
  ManagementGroupsClient,
  type CheckNameAvailabilityResult,
  type CreateManagementGroupRequest,
  type DescendantListResult,
  type EntityListResult,
  type ManagementGroup,
  type ManagementGroupListResult,
  type OperationListResult,
  type PatchManagementGroupRequest,
  type TenantBackfillStatusResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-managementgroups-management-2019-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const groupIdSchema = z.string().min(1).describe("Management Group ID.");
const subscriptionIdSchema = z.string().min(1).describe("Azure subscription ID.");
const skipTokenSchema = z.string().optional().describe("Page continuation token from a nextLink.");
const topSchema = z
  .number()
  .int()
  .nonnegative()
  .optional()
  .describe("Number of elements to return; overrides $skipToken.");
const skipSchema = z
  .number()
  .int()
  .nonnegative()
  .optional()
  .describe("Number of entities to skip; overrides $skipToken.");
const selectSchema = z
  .string()
  .optional()
  .describe("Comma separated fields to include, e.g. Name,DisplayName,Type.");

const checkNameAvailabilitySchema = z
  .object({
    name: z.string().min(1).optional().describe("The name to check for availability."),
    type: z
      .literal("Microsoft.Management/managementGroups")
      .optional()
      .describe("Fully qualified resource type including the provider namespace."),
  })
  .strict();

const getEntitiesSchema = z
  .object({
    skipToken: skipTokenSchema,
    skip: skipSchema,
    top: topSchema,
    select: selectSchema,
    search: z
      .enum([
        "AllowedParents",
        "AllowedChildren",
        "ParentAndFirstLevelChildren",
        "ParentOnly",
        "ChildrenOnly",
      ])
      .optional()
      .describe("Search mode used together with $filter."),
    filter: z
      .string()
      .optional()
      .describe("Filter on the name or display name fields, e.g. name eq '{entityName}'."),
    view: z
      .enum(["FullHierarchy", "GroupsOnly", "SubscriptionsOnly", "Audit"])
      .optional()
      .describe("Restricts the type of data returned by getEntities."),
    groupName: z
      .string()
      .optional()
      .describe("Focuses the getEntities call on a particular group."),
  })
  .strict();

const listManagementGroupsSchema = z
  .object({ skipToken: skipTokenSchema })
  .strict();

const groupIdSchemaWrapper = z.object({ groupId: groupIdSchema }).strict();

const getManagementGroupSchema = z
  .object({
    groupId: groupIdSchema,
    expand: z
      .enum(["children", "path"])
      .optional()
      .describe("Requests inclusion of children or the path from the root group."),
    recurse: z
      .boolean()
      .optional()
      .describe("Requests inclusion of the entire hierarchy; requires $expand=children."),
    filter: z
      .string()
      .optional()
      .describe("Excludes subscriptions from results, e.g. children.childType ne Subscription."),
  })
  .strict();

const parentGroupInfoSchema = z
  .object({
    displayName: z.string().optional().describe("Friendly name of the parent management group."),
    id: z.string().optional().describe("Fully qualified ID of the parent management group."),
    name: z.string().optional().describe("Name of the parent management group."),
  })
  .strict();

const createManagementGroupRequestSchema: z.ZodType<CreateManagementGroupRequest> = z
  .object({
    id: z.string().optional().describe("Fully qualified ID for the management group."),
    name: z.string().optional().describe("The name of the management group."),
    type: z.string().optional().describe("The type of the resource."),
    properties: z
      .object({
        displayName: z.string().nullable().optional().describe("Friendly name of the group."),
        details: z
          .object({ parent: parentGroupInfoSchema.optional() })
          .strict()
          .optional()
          .describe("Details used during creation."),
      })
      .strict()
      .optional()
      .describe("Properties used during creation."),
  })
  .strict();

const patchManagementGroupRequestSchema: z.ZodType<PatchManagementGroupRequest> = z
  .object({
    displayName: z.string().nullable().optional().describe("The friendly name of the group."),
    parentId: z
      .string()
      .nullable()
      .optional()
      .describe("Fully qualified ID of the parent management group."),
  })
  .strict();

const getDescendantsSchema = z
  .object({
    groupId: groupIdSchema,
    skipToken: skipTokenSchema,
    top: topSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({ groupId: groupIdSchema, subscriptionId: subscriptionIdSchema })
  .strict();

const emptySchema = z.object({}).strict();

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
            client.checkNameAvailability({
              ...(parsed.name === undefined ? {} : { name: parsed.name }),
              ...(parsed.type === undefined ? {} : { type: parsed.type }),
            })
        ),
    },
    {
      name: "entities_list",
      description:
        "Lists all entities (management groups, subscriptions, etc.) for the authenticated user.",
      method: "POST",
      path: "/providers/Microsoft.Management/getEntities",
      operationId: "Entities_List",
      inputSchema: getEntitiesSchema,
      handler: (input) =>
        run(
          getEntitiesSchema,
          input,
          async (parsed): Promise<EntityListResult> =>
            client.getEntities({
              skipToken: parsed.skipToken,
              skip: parsed.skip,
              top: parsed.top,
              select: parsed.select,
              search: parsed.search,
              filter: parsed.filter,
              view: parsed.view,
              groupName: parsed.groupName,
            })
        ),
    },
    {
      name: "management_groups_list",
      description: "Lists management groups for the authenticated user.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups",
      operationId: "ManagementGroups_List",
      inputSchema: listManagementGroupsSchema,
      handler: (input) =>
        run(
          listManagementGroupsSchema,
          input,
          async (parsed): Promise<ManagementGroupListResult> =>
            client.listManagementGroups({ skipToken: parsed.skipToken })
        ),
    },
    {
      name: "management_groups_delete",
      description:
        "Deletes a management group; the request fails if the group still contains child resources.",
      method: "DELETE",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_Delete",
      inputSchema: groupIdSchemaWrapper,
      handler: (input) =>
        run(groupIdSchemaWrapper, input, async (parsed) =>
          client.deleteManagementGroup(parsed.groupId)
        ),
    },
    {
      name: "management_groups_get",
      description: "Gets the details of a management group.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_Get",
      inputSchema: getManagementGroupSchema,
      handler: (input) =>
        run(
          getManagementGroupSchema,
          input,
          async (parsed): Promise<ManagementGroup> =>
            client.getManagementGroup(parsed.groupId, {
              expand: parsed.expand,
              recurse: parsed.recurse,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "management_groups_update",
      description: "Updates a management group's display name or parent.",
      method: "PATCH",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_Update",
      inputSchema: z
        .object({ groupId: groupIdSchema, body: patchManagementGroupRequestSchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ groupId: groupIdSchema, body: patchManagementGroupRequestSchema }).strict(),
          input,
          async (parsed): Promise<ManagementGroup> =>
            client.updateManagementGroup(parsed.groupId, parsed.body)
        ),
    },
    {
      name: "management_groups_create_or_update",
      description:
        "Creates or updates a management group; differing properties on an existing group are updated.",
      method: "PUT",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_CreateOrUpdate",
      inputSchema: z
        .object({ groupId: groupIdSchema, body: createManagementGroupRequestSchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ groupId: groupIdSchema, body: createManagementGroupRequestSchema }).strict(),
          input,
          async (parsed): Promise<ManagementGroup> =>
            client.createOrUpdateManagementGroup(parsed.groupId, parsed.body)
        ),
    },
    {
      name: "management_groups_get_descendants",
      description: "Lists all entities that descend from a management group.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}/descendants",
      operationId: "ManagementGroups_GetDescendants",
      inputSchema: getDescendantsSchema,
      handler: (input) =>
        run(
          getDescendantsSchema,
          input,
          async (parsed): Promise<DescendantListResult> =>
            client.getDescendants(parsed.groupId, { skipToken: parsed.skipToken, top: parsed.top })
        ),
    },
    {
      name: "management_group_subscriptions_delete",
      description: "De-associates a subscription from the management group.",
      method: "DELETE",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      operationId: "ManagementGroupSubscriptions_Delete",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<null> => {
          await client.removeSubscription(parsed.groupId, parsed.subscriptionId);
          return null;
        }),
    },
    {
      name: "management_group_subscriptions_create",
      description: "Associates an existing subscription with the management group.",
      method: "PUT",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      operationId: "ManagementGroupSubscriptions_Create",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<null> => {
          await client.addSubscription(parsed.groupId, parsed.subscriptionId);
          return null;
        }),
    },
    {
      name: "operations_list",
      description: "Lists all of the available Management REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Management/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(
          emptySchema,
          input,
          async (): Promise<OperationListResult> => client.listOperations()
        ),
    },
    {
      name: "start_tenant_backfill",
      description: "Starts backfilling subscriptions for the tenant.",
      method: "POST",
      path: "/providers/Microsoft.Management/startTenantBackfill",
      operationId: "StartTenantBackfill",
      inputSchema: emptySchema,
      handler: (input) =>
        run(
          emptySchema,
          input,
          async (): Promise<TenantBackfillStatusResult> => client.startTenantBackfill()
        ),
    },
    {
      name: "tenant_backfill_status",
      description: "Gets the tenant backfill status.",
      method: "POST",
      path: "/providers/Microsoft.Management/tenantBackfillStatus",
      operationId: "TenantBackfillStatus",
      inputSchema: emptySchema,
      handler: (input) =>
        run(
          emptySchema,
          input,
          async (): Promise<TenantBackfillStatusResult> => client.getTenantBackfillStatus()
        ),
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
