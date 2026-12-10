/**
 * Semantic MCP server for the Azure Network Application Security Groups API.
 *
 * Every MCP tool ships a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client, covering 100% of the OpenAPI
 * operations defined in the 2018-12-01 swagger document.
 */
import { z } from "zod";
import {
  ApplicationSecurityGroupClient,
  type ApplicationSecurityGroup,
  type ApplicationSecurityGroupListResult,
  type ClientOptions,
  type TagsObject,
} from "./client.js";

export const resourceNameSchema = z
  .string()
  .min(1, "must not be empty")
  .max(90, "Azure resource names are limited to 90 characters")
  .regex(/^[A-Za-z0-9_.()-]+$/, "must be a valid Azure resource name");

export const applicationSecurityGroupPropertiesSchema = z
  .object({
    provisioningState: z.string().optional().describe("Provisioning state of the resource."),
    resourceGuid: z.string().optional().describe("Unique identifier of the resource."),
  })
  .strict();

export const applicationSecurityGroupSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("Read-only etag that changes whenever the resource is updated."),
    properties: applicationSecurityGroupPropertiesSchema.optional(),
  })
  .strict();

export const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

export interface McpToolContext {
  client: ApplicationSecurityGroupClient;
}

export interface McpTool {
  name: string;
  title: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  name: string;
  title: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  handler: (input: z.infer<Schema>, context: McpToolContext) => Promise<unknown>;
}

const SUBSCRIPTION_ALL =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups";
const RESOURCE_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups";
const RESOURCE_ITEM = `${RESOURCE_COLLECTION}/{applicationSecurityGroupName}`;

const resourceGroupInput = z
  .object({
    resourceGroupName: resourceNameSchema.describe("The name of the resource group."),
  })
  .strict();

const itemInput = z
  .object({
    resourceGroupName: resourceNameSchema.describe("The name of the resource group."),
    applicationSecurityGroupName: resourceNameSchema.describe("The name of the application security group."),
  })
  .strict();

/**
 * Builds a public MCP tool: the strict schema is always parsed before the
 * typed handler runs, so handlers never receive unvalidated input.
 */
function defineTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool {
  const { handler, ...rest } = definition;
  return {
    ...rest,
    handler: async (input: unknown, context: McpToolContext): Promise<unknown> =>
      handler(definition.inputSchema.parse(input), context),
  };
}

export function createMcpTools(): McpTool[] {
  const listAll = defineTool({
    name: "applicationSecurityGroups_listAll",
    title: "List all application security groups in a subscription",
    description:
      "Gets all application security groups in a subscription. Results are paginated via nextLink.",
    method: "GET",
    path: SUBSCRIPTION_ALL,
    operationId: "ApplicationSecurityGroups_ListAll",
    inputSchema: z.object({}).strict(),
    handler: async (_input, context): Promise<ApplicationSecurityGroupListResult> =>
      context.client.listAll(),
  });

  const list = defineTool({
    name: "applicationSecurityGroups_list",
    title: "List application security groups in a resource group",
    description: "Gets all the application security groups in a resource group.",
    method: "GET",
    path: RESOURCE_COLLECTION,
    operationId: "ApplicationSecurityGroups_List",
    inputSchema: resourceGroupInput,
    handler: async (input, context): Promise<ApplicationSecurityGroupListResult> =>
      context.client.list(input.resourceGroupName),
  });

  const get = defineTool({
    name: "applicationSecurityGroups_get",
    title: "Get an application security group",
    description: "Gets information about the specified application security group.",
    method: "GET",
    path: RESOURCE_ITEM,
    operationId: "ApplicationSecurityGroups_Get",
    inputSchema: itemInput,
    handler: async (input, context): Promise<ApplicationSecurityGroup> =>
      context.client.get(input.resourceGroupName, input.applicationSecurityGroupName),
  });

  const createOrUpdate = defineTool({
    name: "applicationSecurityGroups_createOrUpdate",
    title: "Create or update an application security group",
    description: "Creates or updates an application security group.",
    method: "PUT",
    path: RESOURCE_ITEM,
    operationId: "ApplicationSecurityGroups_CreateOrUpdate",
    inputSchema: itemInput.extend({
      body: applicationSecurityGroupSchema.describe(
        "Parameters supplied to the create or update ApplicationSecurityGroup operation."
      ),
    }),
    handler: async (input, context): Promise<ApplicationSecurityGroup> =>
      context.client.createOrUpdate(
        input.resourceGroupName,
        input.applicationSecurityGroupName,
        input.body
      ),
  });

  const updateTags = defineTool({
    name: "applicationSecurityGroups_updateTags",
    title: "Update application security group tags",
    description: "Updates an application security group's tags.",
    method: "PATCH",
    path: RESOURCE_ITEM,
    operationId: "ApplicationSecurityGroups_UpdateTags",
    inputSchema: itemInput.extend({
      body: tagsObjectSchema.describe("Parameters supplied to update application security group tags."),
    }),
    handler: async (input, context): Promise<ApplicationSecurityGroup> => {
      const body: TagsObject = { tags: input.body.tags };
      return context.client.updateTags(
        input.resourceGroupName,
        input.applicationSecurityGroupName,
        body
      );
    },
  });

  const remove = defineTool({
    name: "applicationSecurityGroups_delete",
    title: "Delete an application security group",
    description: "Deletes the specified application security group.",
    method: "DELETE",
    path: RESOURCE_ITEM,
    operationId: "ApplicationSecurityGroups_Delete",
    inputSchema: itemInput,
    handler: async (input, context): Promise<{ deleted: boolean }> => {
      await context.client.delete(input.resourceGroupName, input.applicationSecurityGroupName);
      return { deleted: true };
    },
  });

  return [listAll, list, get, createOrUpdate, updateTags, remove];
}

export const MCP_TOOLS: McpTool[] = createMcpTools();

export interface McpServer {
  tools: McpTool[];
  callTool: (name: string, input: unknown) => Promise<unknown>;
}

export function createMcpServer(options: ClientOptions): McpServer {
  const client = new ApplicationSecurityGroupClient(options);
  const tools = createMcpTools();
  return {
    tools,
    callTool: async (name: string, input: unknown): Promise<unknown> => {
      const tool = tools.find((candidate) => candidate.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(input, { client });
    },
  };
}
