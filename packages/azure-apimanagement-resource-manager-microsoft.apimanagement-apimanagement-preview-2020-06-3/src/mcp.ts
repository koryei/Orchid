/**
 * Semantic MCP server for the Azure API Management Group API
 * (Microsoft.ApiManagement 2020-06-01-preview).
 *
 * Every tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  GROUP_PATH,
  GROUP_USERS_PATH,
  GROUP_USER_PATH,
  GROUPS_PATH,
  type GroupCollection,
  type GroupContract,
  type GroupCreateParameters,
  type GroupUpdateParameters,
  type ListOptions,
  type SDKConfig,
  type UserCollection,
  type UserContract,
} from "./client";

const serviceScopeSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier."),
    resourceGroupName: z.string().min(1).describe("Resource group that holds the service."),
    serviceName: z.string().min(1).describe("API Management service instance name."),
  })
  .strict();

const groupScopeSchema = z
  .object({
    subscriptionId: z.string().min(1),
    resourceGroupName: z.string().min(1),
    serviceName: z.string().min(1),
    groupId: z.string().min(1).describe("Group identifier, unique within the service."),
  })
  .strict();

const groupUserScopeSchema = z
  .object({
    subscriptionId: z.string().min(1),
    resourceGroupName: z.string().min(1),
    serviceName: z.string().min(1),
    groupId: z.string().min(1),
    userId: z.string().min(1).describe("User identifier, unique within the service."),
  })
  .strict();

const listOptionsShape = {
  filter: z.string().optional().describe("OData filter expression."),
  top: z.number().int().nonnegative().optional().describe("Maximum number of records to return."),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip."),
};

const groupTypeSchema = z.enum(["system", "custom", "external"]);

const groupCreateSchema = z
  .object({
    properties: z
      .object({
        displayName: z.string().min(1).max(300).describe("Group name."),
        description: z.string().optional().describe("Group description."),
        type: groupTypeSchema.optional(),
        externalId: z.string().optional().describe("Identifier of the external identity provider group."),
      })
      .strict(),
  })
  .strict();

const groupUpdateSchema = z
  .object({
    properties: z
      .object({
        displayName: z.string().min(1).max(300).optional(),
        description: z.string().optional(),
        type: groupTypeSchema.optional(),
        externalId: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const listGroupsInput = z.object({ ...serviceScopeSchema.shape, ...listOptionsShape }).strict();

export const getGroupEntityTagInput = groupScopeSchema;

export const getGroupInput = groupScopeSchema;

export const createOrUpdateGroupInput = z
  .object({ ...groupScopeSchema.shape, ifMatch: z.string().optional(), body: groupCreateSchema })
  .strict();

export const updateGroupInput = z
  .object({ ...groupScopeSchema.shape, ifMatch: z.string().min(1), body: groupUpdateSchema })
  .strict();

export const deleteGroupInput = z.object({ ...groupScopeSchema.shape, ifMatch: z.string().min(1) }).strict();

export const listGroupUsersInput = z.object({ ...groupScopeSchema.shape, ...listOptionsShape }).strict();

export const checkGroupUserEntityExistsInput = groupUserScopeSchema;

export const addUserToGroupInput = groupUserScopeSchema;

export const removeUserFromGroupInput = groupUserScopeSchema;

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function toListOptions(input: { filter?: string; top?: number; skip?: number }): ListOptions {
  return {
    ...(input.filter !== undefined ? { filter: input.filter } : {}),
    ...(input.top !== undefined ? { top: input.top } : {}),
    ...(input.skip !== undefined ? { skip: input.skip } : {}),
  };
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new ApiManagementClient(config);
  return [
    {
      name: "listGroups",
      description: "List every group defined in an API Management service instance, with OData paging.",
      method: "GET",
      path: GROUPS_PATH,
      inputSchema: listGroupsInput,
      handler: async (input: unknown): Promise<GroupCollection> => {
        const parsed = listGroupsInput.parse(input);
        return client.listGroups(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
          },
          toListOptions(parsed)
        );
      },
    },
    {
      name: "getGroupEntityTag",
      description: "Read the current ETag of a group so conditional requests can be issued safely.",
      method: "HEAD",
      path: GROUP_PATH,
      inputSchema: getGroupEntityTagInput,
      handler: async (input: unknown) => {
        const parsed = getGroupEntityTagInput.parse(input);
        return client.getGroupEntityTag(parsed);
      },
    },
    {
      name: "getGroup",
      description: "Fetch the details of a single group by its identifier.",
      method: "GET",
      path: GROUP_PATH,
      inputSchema: getGroupInput,
      handler: async (input: unknown): Promise<GroupContract> => {
        const parsed = getGroupInput.parse(input);
        return client.getGroup(parsed);
      },
    },
    {
      name: "createOrUpdateGroup",
      description: "Create a new group or replace an existing one, optionally conditional on an ETag.",
      method: "PUT",
      path: GROUP_PATH,
      inputSchema: createOrUpdateGroupInput,
      handler: async (input: unknown): Promise<GroupContract> => {
        const parsed = createOrUpdateGroupInput.parse(input);
        const body: GroupCreateParameters = parsed.body;
        return client.createOrUpdateGroup(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
          },
          body,
          parsed.ifMatch
        );
      },
    },
    {
      name: "updateGroup",
      description: "Patch the display name, description, type or external id of an existing group.",
      method: "PATCH",
      path: GROUP_PATH,
      inputSchema: updateGroupInput,
      handler: async (input: unknown): Promise<GroupContract> => {
        const parsed = updateGroupInput.parse(input);
        const body: GroupUpdateParameters = parsed.body;
        return client.updateGroup(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
          },
          body,
          parsed.ifMatch
        );
      },
    },
    {
      name: "deleteGroup",
      description: "Delete a group from the API Management service instance using an ETag precondition.",
      method: "DELETE",
      path: GROUP_PATH,
      inputSchema: deleteGroupInput,
      handler: async (input: unknown): Promise<{ deleted: boolean }> => {
        const parsed = deleteGroupInput.parse(input);
        await client.deleteGroup(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
          },
          parsed.ifMatch
        );
        return { deleted: true };
      },
    },
    {
      name: "listGroupUsers",
      description: "List the users that are members of a group, with OData paging.",
      method: "GET",
      path: GROUP_USERS_PATH,
      inputSchema: listGroupUsersInput,
      handler: async (input: unknown): Promise<UserCollection> => {
        const parsed = listGroupUsersInput.parse(input);
        return client.listGroupUsers(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
          },
          toListOptions(parsed)
        );
      },
    },
    {
      name: "checkGroupUserEntityExists",
      description: "Check whether a user is already a member of a group.",
      method: "HEAD",
      path: GROUP_USER_PATH,
      inputSchema: checkGroupUserEntityExistsInput,
      handler: async (input: unknown): Promise<{ exists: boolean }> => {
        const parsed = checkGroupUserEntityExistsInput.parse(input);
        return { exists: await client.checkGroupUserEntityExists(parsed) };
      },
    },
    {
      name: "addUserToGroup",
      description: "Add an existing user to an existing group.",
      method: "PUT",
      path: GROUP_USER_PATH,
      inputSchema: addUserToGroupInput,
      handler: async (input: unknown): Promise<UserContract> => {
        const parsed = addUserToGroupInput.parse(input);
        return client.addUserToGroup(parsed);
      },
    },
    {
      name: "removeUserFromGroup",
      description: "Remove an existing user from an existing group.",
      method: "DELETE",
      path: GROUP_USER_PATH,
      inputSchema: removeUserFromGroupInput,
      handler: async (input: unknown): Promise<{ removed: boolean }> => {
        const parsed = removeUserFromGroupInput.parse(input);
        await client.removeUserFromGroup(parsed);
        return { removed: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
