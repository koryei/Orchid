import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationSecurityGroup,
  type ApplicationSecurityGroupListResult,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Application Security Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationsecuritygroup-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups";
const GROUP_ITEM = `${GROUP_BASE}/{applicationSecurityGroupName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .regex(/^\d{4}-\d{2}-\d{2}(-[a-z]+)?$/)
  .optional()
  .describe("Client API version override (defaults to 2018-04-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const applicationSecurityGroupNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the application security group");

const propertiesSchema = z
  .object({
    provisioningState: z.string().optional().describe("Read-only provisioning state of the resource"),
    resourceGuid: z.string().optional().describe("Read-only unique identifier of the resource"),
  })
  .strict();

const applicationSecurityGroupSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().min(1).optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: propertiesSchema.optional(),
  })
  .strict()
  .describe("An application security group in a resource group");

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationSecurityGroupName: applicationSecurityGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationSecurityGroupName: applicationSecurityGroupNameSchema,
    parameters: applicationSecurityGroupSchema.describe(
      "Parameters supplied to the create or update ApplicationSecurityGroup operation"
    ),
    apiVersion: apiVersionSchema,
  })
  .strict();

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
      description: "Gets all application security groups in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_BASE,
      operationId: "ApplicationSecurityGroups_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ApplicationSecurityGroupListResult> =>
          client.listAll({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_security_groups_list",
      description: "Gets all the application security groups in a resource group.",
      method: "GET",
      path: GROUP_BASE,
      operationId: "ApplicationSecurityGroups_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ApplicationSecurityGroupListResult> =>
          client.list(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_security_groups_delete",
      description: "Deletes the specified application security group (long running operation).",
      method: "DELETE",
      path: GROUP_ITEM,
      operationId: "ApplicationSecurityGroups_Delete",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<null> => {
          await client.delete(
            {
              resourceGroupName: parsed.resourceGroupName,
              applicationSecurityGroupName: parsed.applicationSecurityGroupName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "application_security_groups_get",
      description: "Gets information about the specified application security group.",
      method: "GET",
      path: GROUP_ITEM,
      operationId: "ApplicationSecurityGroups_Get",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<ApplicationSecurityGroup> =>
          client.get(
            {
              resourceGroupName: parsed.resourceGroupName,
              applicationSecurityGroupName: parsed.applicationSecurityGroupName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_security_groups_create_or_update",
      description: "Creates or updates an application security group (long running operation).",
      method: "PUT",
      path: GROUP_ITEM,
      operationId: "ApplicationSecurityGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ApplicationSecurityGroup> => {
          const body: ApplicationSecurityGroup = parsed.parameters;
          return client.createOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              applicationSecurityGroupName: parsed.applicationSecurityGroupName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
