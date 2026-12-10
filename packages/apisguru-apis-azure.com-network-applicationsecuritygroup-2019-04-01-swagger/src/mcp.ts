import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationSecurityGroup,
  type ApplicationSecurityGroupListResult,
  type ClientOptions,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the Azure ASG API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationsecuritygroup-2019-04-01-swagger";
const SERVER_VERSION = "0.1.0";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const applicationSecurityGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the application security group.");

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const resourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationSecurityGroupName: applicationSecurityGroupNameSchema,
  })
  .strict();

const applicationSecurityGroupBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: z
      .object({
        provisioningState: z.string().optional().describe("The provisioning state of the resource."),
        resourceGuid: z.string().optional().describe("The resource GUID property of the resource."),
      })
      .strict()
      .optional()
      .describe("Application security group properties."),
  })
  .strict();

const tagsBodySchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const createOrUpdateSchema = resourceSchema.extend({ body: applicationSecurityGroupBodySchema });
const updateTagsSchema = resourceSchema.extend({ body: tagsBodySchema });

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "application_security_groups_list_all",
      description:
        "Gets all application security groups in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups",
      operationId: "ApplicationSecurityGroups_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ApplicationSecurityGroupListResult> =>
            client.applicationSecurityGroupsListAll({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "application_security_groups_list",
      description:
        "Gets all the application security groups in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups",
      operationId: "ApplicationSecurityGroups_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ApplicationSecurityGroupListResult> =>
            client.applicationSecurityGroupsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
            })
        ),
    },
    {
      name: "application_security_groups_get",
      description:
        "Gets information about the specified application security group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_Get",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(
          resourceSchema,
          input,
          async (parsed): Promise<ApplicationSecurityGroup> =>
            client.applicationSecurityGroupsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationSecurityGroupName: parsed.applicationSecurityGroupName,
            })
        ),
    },
    {
      name: "application_security_groups_create_or_update",
      description:
        "Creates or updates an application security group from PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ApplicationSecurityGroup> =>
            client.applicationSecurityGroupsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                applicationSecurityGroupName: parsed.applicationSecurityGroupName,
              },
              parsed.body as ApplicationSecurityGroup
            )
        ),
    },
    {
      name: "application_security_groups_update_tags",
      description:
        "Updates an application security group's tags from PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<ApplicationSecurityGroup> =>
            client.applicationSecurityGroupsUpdateTags(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                applicationSecurityGroupName: parsed.applicationSecurityGroupName,
              },
              parsed.body as TagsObject
            )
        ),
    },
    {
      name: "application_security_groups_delete",
      description:
        "Deletes the specified application security group from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      operationId: "ApplicationSecurityGroups_Delete",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, async (parsed) => {
          await client.applicationSecurityGroupsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationSecurityGroupName: parsed.applicationSecurityGroupName,
          });
          return { deleted: true, applicationSecurityGroupName: parsed.applicationSecurityGroupName };
        }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
