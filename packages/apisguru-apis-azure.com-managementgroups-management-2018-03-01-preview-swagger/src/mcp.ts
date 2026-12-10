import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type DescendantListResult,
  type EntityListResult,
  type ManagementGroup,
  type ManagementGroupListResult,
  type OperationListResult,
  type OperationResults,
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

const SERVER_NAME = "apisguru-apis-azure.com-managementgroups-management-2018-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CHECK_NAME_PATH = "/providers/Microsoft.Management/checkNameAvailability";
const ENTITIES_PATH = "/providers/Microsoft.Management/getEntities";
const GROUPS_PATH = "/providers/Microsoft.Management/managementGroups";
const GROUP_PATH = "/providers/Microsoft.Management/managementGroups/{groupId}";
const DESCENDANTS_PATH = "/providers/Microsoft.Management/managementGroups/{groupId}/descendants";
const SUBSCRIPTION_PATH =
  "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}";
const OPERATIONS_PATH = "/providers/Microsoft.Management/operations";
const START_BACKFILL_PATH = "/providers/Microsoft.Management/startTenantBackfill";
const BACKFILL_STATUS_PATH = "/providers/Microsoft.Management/tenantBackfillStatus";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2018-03-01-preview");

const groupIdSchema = z.string().min(1).describe("Management Group ID");

const subscriptionIdSchema = z.string().min(1).describe("Subscription ID");

const checkNameAvailabilitySchema = z
  .object({
    name: z.string().optional().describe("the name to check for availability"),
    type: z
      .enum(["/providers/Microsoft.Management/managementGroups"])
      .optional()
      .describe("fully qualified resource type which includes provider namespace"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const entitiesListSchema = z
  .object({
    apiVersion: apiVersionSchema,
    skiptoken: z
      .string()
      .optional()
      .describe("Page continuation token from a previous partial result's nextLink"),
    skip: z.number().int().optional().describe("Number of entities to skip over"),
    top: z.number().int().optional().describe("Number of elements to return"),
    select: z
      .string()
      .optional()
      .describe("Fields to include, e.g. Name,DisplayName,Type,ParentDisplayNameChain,ParentNameChain"),
    search: z
      .enum(["AllowedParents", "AllowedChildren", "ParentAndFirstLevelChildren", "ParentOnly", "ChildrenOnly"])
      .optional()
      .describe("Search mode used together with $filter"),
    filter: z
      .string()
      .optional()
      .describe("Filter on the name or display name fields, e.g. name eq '{entityName}'"),
    view: z
      .enum(["FullHierarchy", "GroupsOnly", "SubscriptionsOnly", "Audit"])
      .optional()
      .describe("Filters the type of data returned by the getEntities call"),
    groupName: z.string().optional().describe("Focus the call on a particular group"),
  })
  .strict();

const groupsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
    skiptoken: z.string().optional().describe("Page continuation token from a previous nextLink"),
  })
  .strict();

const groupGetSchema = z
  .object({
    groupId: groupIdSchema,
    apiVersion: apiVersionSchema,
    expand: z.enum(["children"]).optional().describe("Requests inclusion of children in the response payload"),
    recurse: z
      .boolean()
      .optional()
      .describe("Requests inclusion of the entire hierarchy ($expand=children must be passed)"),
    filter: z
      .string()
      .optional()
      .describe("Excludes subscriptions from results, e.g. children.childType ne Subscription"),
  })
  .strict();

const groupWriteSchema = z
  .object({
    groupId: groupIdSchema,
    apiVersion: apiVersionSchema,
    displayName: z
      .string()
      .nullable()
      .optional()
      .describe("The friendly name of the management group; defaults to the groupId"),
    parentId: z
      .string()
      .nullable()
      .optional()
      .describe("The fully qualified ID of the parent management group"),
  })
  .strict();

const groupDeleteSchema = z
  .object({
    groupId: groupIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const descendantsSchema = z
  .object({
    groupId: groupIdSchema,
    apiVersion: apiVersionSchema,
    skiptoken: z.string().optional().describe("Page continuation token from a previous nextLink"),
    top: z.number().int().optional().describe("Number of elements to return"),
  })
  .strict();

const subscriptionSchema = z
  .object({
    groupId: groupIdSchema,
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const tenantBackfillSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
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
      name: "check_name_availability",
      description:
        `Checks if the specified management group name is valid and unique via POST ${CHECK_NAME_PATH}.`,
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<CheckNameAvailabilityResult> =>
            client.checkNameAvailability(
              {
                name: parsed.name,
                type: parsed.type,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "entities_list",
      description:
        `Lists all entities (Management Groups, Subscriptions, etc.) for the authenticated user via POST ${ENTITIES_PATH}.`,
      method: "POST",
      path: ENTITIES_PATH,
      operationId: "Entities_List",
      inputSchema: entitiesListSchema,
      handler: (input) =>
        run(entitiesListSchema, input, async (parsed): Promise<EntityListResult> =>
          client.entitiesList({
            apiVersion: parsed.apiVersion,
            skiptoken: parsed.skiptoken,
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
      description: `Lists management groups for the authenticated user via GET ${GROUPS_PATH}.`,
      method: "GET",
      path: GROUPS_PATH,
      operationId: "ManagementGroups_List",
      inputSchema: groupsListSchema,
      handler: (input) =>
        run(groupsListSchema, input, async (parsed): Promise<ManagementGroupListResult> =>
          client.managementGroupsList({ apiVersion: parsed.apiVersion, skiptoken: parsed.skiptoken })
        ),
    },
    {
      name: "management_groups_get",
      description: `Gets the details of a management group via GET ${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "ManagementGroups_Get",
      inputSchema: groupGetSchema,
      handler: (input) =>
        run(groupGetSchema, input, async (parsed): Promise<ManagementGroup> =>
          client.managementGroupsGet({
            groupId: parsed.groupId,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
            recurse: parsed.recurse,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "management_groups_create_or_update",
      description: `Creates or updates a management group via PUT ${GROUP_PATH}.`,
      method: "PUT",
      path: GROUP_PATH,
      operationId: "ManagementGroups_CreateOrUpdate",
      inputSchema: groupWriteSchema,
      handler: (input) =>
        run(groupWriteSchema, input, async (parsed): Promise<ManagementGroup> =>
          client.managementGroupsCreateOrUpdate(
            { groupId: parsed.groupId, apiVersion: parsed.apiVersion },
            {
              name: parsed.groupId,
              properties: {
                displayName: parsed.displayName,
                details:
                  parsed.parentId === undefined || parsed.parentId === null
                    ? undefined
                    : { parent: { id: parsed.parentId } },
              },
            }
          )
        ),
    },
    {
      name: "management_groups_update",
      description: `Updates a management group via PATCH ${GROUP_PATH}.`,
      method: "PATCH",
      path: GROUP_PATH,
      operationId: "ManagementGroups_Update",
      inputSchema: groupWriteSchema,
      handler: (input) =>
        run(groupWriteSchema, input, async (parsed): Promise<ManagementGroup> =>
          client.managementGroupsUpdate(
            { groupId: parsed.groupId, apiVersion: parsed.apiVersion },
            { displayName: parsed.displayName, parentId: parsed.parentId }
          )
        ),
    },
    {
      name: "management_groups_delete",
      description: `Deletes a management group via DELETE ${GROUP_PATH}.`,
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "ManagementGroups_Delete",
      inputSchema: groupDeleteSchema,
      handler: (input) =>
        run(groupDeleteSchema, input, async (parsed): Promise<OperationResults | undefined> =>
          client.managementGroupsDelete({ groupId: parsed.groupId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "management_groups_get_descendants",
      description: `Lists all entities that descend from a management group via GET ${DESCENDANTS_PATH}.`,
      method: "GET",
      path: DESCENDANTS_PATH,
      operationId: "ManagementGroups_GetDescendants",
      inputSchema: descendantsSchema,
      handler: (input) =>
        run(descendantsSchema, input, async (parsed): Promise<DescendantListResult> =>
          client.managementGroupsGetDescendants({
            groupId: parsed.groupId,
            apiVersion: parsed.apiVersion,
            skiptoken: parsed.skiptoken,
            top: parsed.top,
          })
        ),
    },
    {
      name: "management_group_subscriptions_create",
      description: `Associates an existing subscription with the management group via PUT ${SUBSCRIPTION_PATH}.`,
      method: "PUT",
      path: SUBSCRIPTION_PATH,
      operationId: "ManagementGroupSubscriptions_Create",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<void> =>
          client.managementGroupSubscriptionsCreate({
            groupId: parsed.groupId,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "management_group_subscriptions_delete",
      description: `De-associates a subscription from the management group via DELETE ${SUBSCRIPTION_PATH}.`,
      method: "DELETE",
      path: SUBSCRIPTION_PATH,
      operationId: "ManagementGroupSubscriptions_Delete",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<void> =>
          client.managementGroupSubscriptionsDelete({
            groupId: parsed.groupId,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "operations_list",
      description: `Lists all available Management REST API operations via GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "start_tenant_backfill",
      description: `Starts backfilling subscriptions for the tenant via POST ${START_BACKFILL_PATH}.`,
      method: "POST",
      path: START_BACKFILL_PATH,
      operationId: "StartTenantBackfill",
      inputSchema: tenantBackfillSchema,
      handler: (input) =>
        run(tenantBackfillSchema, input, async (parsed): Promise<TenantBackfillStatusResult> =>
          client.startTenantBackfill({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tenant_backfill_status",
      description: `Gets the tenant backfill status via POST ${BACKFILL_STATUS_PATH}.`,
      method: "POST",
      path: BACKFILL_STATUS_PATH,
      operationId: "TenantBackfillStatus",
      inputSchema: tenantBackfillSchema,
      handler: (input) =>
        run(tenantBackfillSchema, input, async (parsed): Promise<TenantBackfillStatusResult> =>
          client.tenantBackfillStatus({ apiVersion: parsed.apiVersion })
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
