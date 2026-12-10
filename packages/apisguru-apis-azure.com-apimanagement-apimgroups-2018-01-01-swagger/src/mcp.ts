import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type GroupContract,
  type GroupCreateParameters,
  type GroupUpdateParameters,
  type UserContract,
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

/** Semantic MCP server exposing every operation of the Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimgroups-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const entityId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^(?:[\w]+|[\w][\w-]+[\w])$/);
const groupId = entityId.describe("Group identifier. Must be unique in the API Management service instance.");
const uid = entityId.describe("User identifier. Must be unique in the API Management service instance.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request (default 2018-01-01).");
const ifMatch = z
  .string()
  .min(1)
  .describe(
    "ETag of the entity. Should match the current entity state from the GET response header or be * for unconditional update."
  );
const filter = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter expression using ge, le, eq, ne, gt, lt and string functions.");
const top = z.number().int().min(1).optional().describe("Number of records to return.");
const skip = z.number().int().min(0).optional().describe("Number of records to skip.");

const groupType = z
  .enum(["custom", "system", "external"])
  .describe("Group type: custom, system or external.");

const createProperties = z
  .object({
    description: z.string().optional().describe("Group description."),
    displayName: z.string().min(1).max(300).optional().describe("Group name."),
    externalId: z
      .string()
      .optional()
      .describe("Identifier of the group in the external identity provider."),
    type: groupType.optional(),
  })
  .strict();

const updateProperties = z
  .object({
    description: z.string().optional().describe("Group description."),
    displayName: z.string().min(1).max(300).optional().describe("Group name."),
    externalId: z
      .string()
      .optional()
      .describe("Identifier of the group in the external identity provider."),
    type: groupType.optional(),
  })
  .strict();

const listSchema = z.object({ subscriptionId, resourceGroupName, serviceName, filter, top, skip, apiVersion }).strict();

const getSchema = z.object({ subscriptionId, resourceGroupName, serviceName, groupId, apiVersion }).strict();

const getEntityTagSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, groupId, apiVersion })
  .strict();

const deleteSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, groupId, ifMatch, apiVersion })
  .strict();

const updateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    groupId,
    ifMatch,
    apiVersion,
    body: z.object({ properties: updateProperties.optional() }).strict().describe("Update parameters."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    groupId,
    ifMatch: ifMatch.optional(),
    apiVersion,
    body: z.object({ properties: createProperties.optional() }).strict().describe("Create parameters."),
  })
  .strict();

const listUsersSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, groupId, filter, top, skip, apiVersion })
  .strict();

const groupUserSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, groupId, uid, apiVersion })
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    const output = await execute(parsed);
    return textResult(output === undefined ? { status: "ok" } : output);
  } catch (error) {
    return errorResult(error);
  }
}

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "group_list_by_service",
      description:
        "Lists a collection of groups defined within an Azure API Management service instance, with OData filtering and paging.",
      ...endpoint("Group_ListByService"),
      operationId: "Group_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "group_get",
      description: "Gets the details of the group specified by its identifier.",
      ...endpoint("Group_Get"),
      operationId: "Group_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.get(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "group_get_entity_tag",
      description: "Gets the entity state (ETag) version of the group specified by its identifier.",
      ...endpoint("Group_GetEntityTag"),
      operationId: "Group_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed) =>
          client.getEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "group_delete",
      description: "Deletes a specific group of the API Management service instance.",
      ...endpoint("Group_Delete"),
      operationId: "Group_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.delete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "group_update",
      description: "Updates the details of the group specified by its identifier.",
      ...endpoint("Group_Update"),
      operationId: "Group_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.update(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              ifMatch: parsed.ifMatch,
              body: parsed.body as GroupUpdateParameters,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "group_create_or_update",
      description: "Creates or updates a group of the API Management service instance.",
      ...endpoint("Group_CreateOrUpdate"),
      operationId: "Group_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              ifMatch: parsed.ifMatch,
              body: parsed.body as GroupCreateParameters,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "group_user_list",
      description: "Lists a collection of the members of the group, specified by its identifier.",
      ...endpoint("GroupUser_List"),
      operationId: "GroupUser_List",
      inputSchema: listUsersSchema,
      handler: (input) =>
        run(listUsersSchema, input, async (parsed) =>
          client.listUsers(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "group_user_create",
      description: "Adds a user to the specified group.",
      ...endpoint("GroupUser_Create"),
      operationId: "GroupUser_Create",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed) =>
          client.addUser(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              uid: parsed.uid,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "group_user_check_entity_exists",
      description: "Checks that the user entity specified by identifier is associated with the group entity.",
      ...endpoint("GroupUser_CheckEntityExists"),
      operationId: "GroupUser_CheckEntityExists",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed) =>
          client.checkUser(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              uid: parsed.uid,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "group_user_delete",
      description: "Removes an existing user from an existing group.",
      ...endpoint("GroupUser_Delete"),
      operationId: "GroupUser_Delete",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed) =>
          client.removeUser(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              uid: parsed.uid,
            },
            { apiVersion: parsed.apiVersion }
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

export type { GroupContract, UserContract };
