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

/** Semantic MCP server exposing every operation of the ASG provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-network-applicationsecuritygroup-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups";
const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-11-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const applicationSecurityGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the application security group");

const tagsSchema = z
  .record(z.string(), z.string())
  .describe("Resource tags as a string map");

const groupPropertiesSchema = z
  .object({
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
  })
  .strict()
  .optional()
  .describe("Application security group properties");

const groupSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: groupPropertiesSchema,
  })
  .strict()
  .describe("An application security group in a resource group");

const tagsObjectSchema = z
  .object({ tags: tagsSchema.optional() })
  .strict()
  .describe("Tags object for patch operations");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationSecurityGroupName: applicationSecurityGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupBodyParamsSchema = groupParamsSchema
  .extend({ body: groupSchema })
  .describe("Path parameters plus the application security group payload");

const tagsBodyParamsSchema = groupParamsSchema
  .extend({ body: tagsObjectSchema })
  .describe("Path parameters plus the tags payload");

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
      name: "application_security_groups_list_all",
      description:
        "Gets all application security groups in a subscription from GET " + `${LIST_ALL_PATH}.`,
      method: "GET",
      path: LIST_ALL_PATH,
      operationId: "ApplicationSecurityGroups_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ApplicationSecurityGroupListResult> =>
          client.applicationSecurityGroupsListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_security_groups_list",
      description:
        "Gets all the application security groups in a resource group from GET " + `${LIST_PATH}.`,
      method: "GET",
      path: LIST_PATH,
      operationId: "ApplicationSecurityGroups_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ApplicationSecurityGroupListResult> =>
          client.applicationSecurityGroupsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_security_groups_get",
      description:
        "Gets information about the specified application security group from GET " + `${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "ApplicationSecurityGroups_Get",
      inputSchema: groupParamsSchema,
      handler: (input) =>
        run(groupParamsSchema, input, async (parsed): Promise<ApplicationSecurityGroup> =>
          client.applicationSecurityGroupsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationSecurityGroupName: parsed.applicationSecurityGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_security_groups_create_or_update",
      description:
        "Creates or updates an application security group from PUT " + `${GROUP_PATH}.`,
      method: "PUT",
      path: GROUP_PATH,
      operationId: "ApplicationSecurityGroups_CreateOrUpdate",
      inputSchema: groupBodyParamsSchema,
      handler: (input) =>
        run(groupBodyParamsSchema, input, async (parsed): Promise<ApplicationSecurityGroup> =>
          client.applicationSecurityGroupsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationSecurityGroupName: parsed.applicationSecurityGroupName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ApplicationSecurityGroup
          )
        ),
    },
    {
      name: "application_security_groups_update_tags",
      description:
        "Updates an application security group's tags from PATCH " + `${GROUP_PATH}.`,
      method: "PATCH",
      path: GROUP_PATH,
      operationId: "ApplicationSecurityGroups_UpdateTags",
      inputSchema: tagsBodyParamsSchema,
      handler: (input) =>
        run(tagsBodyParamsSchema, input, async (parsed): Promise<ApplicationSecurityGroup> =>
          client.applicationSecurityGroupsUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationSecurityGroupName: parsed.applicationSecurityGroupName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "application_security_groups_delete",
      description:
        "Deletes the specified application security group from DELETE " + `${GROUP_PATH}.`,
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "ApplicationSecurityGroups_Delete",
      inputSchema: groupParamsSchema,
      handler: (input) =>
        run(groupParamsSchema, input, async (parsed): Promise<ApplicationSecurityGroup | undefined> =>
          client.applicationSecurityGroupsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationSecurityGroupName: parsed.applicationSecurityGroupName,
            apiVersion: parsed.apiVersion,
          })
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
