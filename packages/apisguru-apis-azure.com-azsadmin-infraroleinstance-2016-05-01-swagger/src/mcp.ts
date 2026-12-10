import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type InfraRoleInstance,
  type InfraRoleInstanceList,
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

/** Semantic MCP server exposing every operation of the Fabric Admin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-infraroleinstance-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoleInstances";

const subscriptionId = z.string().min(1).describe("Subscription credentials that uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("Name of the resource group, e.g. System.local.");
const location = z.string().min(1).describe("Location of the resource, e.g. local.");
const infraRoleInstance = z.string().min(1).describe("Name of an infrastructure role instance, e.g. AzS-NC01.");
const apiVersion = z.string().min(1).optional().describe("Client API version, defaults to 2016-05-01.");

const scopeShape = {
  subscriptionId,
  resourceGroupName,
  location,
};

const instanceShape = {
  ...scopeShape,
  infraRoleInstance,
};

const listSchema = z
  .object({
    ...scopeShape,
    apiVersion,
    filter: z.string().min(1).optional().describe("OData filter parameter."),
  })
  .strict();

const getSchema = z
  .object({
    ...instanceShape,
    apiVersion,
  })
  .strict();

const actionSchema = z
  .object({
    ...instanceShape,
    apiVersion,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "{}" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "infra_role_instances_list",
      description:
        "Returns a list of all infrastructure role instances at a location (InfraRoleInstances_List).",
      method: "GET",
      path: BASE_PATH,
      operationId: "InfraRoleInstances_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<InfraRoleInstanceList> =>
          client.listInfraRoleInstances({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "infra_role_instances_get",
      description: "Return the requested infrastructure role instance (InfraRoleInstances_Get).",
      method: "GET",
      path: `${BASE_PATH}/{infraRoleInstance}`,
      operationId: "InfraRoleInstances_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<InfraRoleInstance> =>
          client.getInfraRoleInstance({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            infraRoleInstance: parsed.infraRoleInstance,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "infra_role_instances_power_off",
      description: "Power off an infrastructure role instance (InfraRoleInstances_PowerOff).",
      method: "POST",
      path: `${BASE_PATH}/{infraRoleInstance}/PowerOff`,
      operationId: "InfraRoleInstances_PowerOff",
      inputSchema: actionSchema,
      handler: (input) =>
        run(actionSchema, input, async (parsed): Promise<unknown> =>
          client.powerOffInfraRoleInstance({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            infraRoleInstance: parsed.infraRoleInstance,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "infra_role_instances_power_on",
      description: "Power on an infrastructure role instance (InfraRoleInstances_PowerOn).",
      method: "POST",
      path: `${BASE_PATH}/{infraRoleInstance}/PowerOn`,
      operationId: "InfraRoleInstances_PowerOn",
      inputSchema: actionSchema,
      handler: (input) =>
        run(actionSchema, input, async (parsed): Promise<unknown> =>
          client.powerOnInfraRoleInstance({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            infraRoleInstance: parsed.infraRoleInstance,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "infra_role_instances_reboot",
      description: "Reboot an infrastructure role instance (InfraRoleInstances_Reboot).",
      method: "POST",
      path: `${BASE_PATH}/{infraRoleInstance}/Reboot`,
      operationId: "InfraRoleInstances_Reboot",
      inputSchema: actionSchema,
      handler: (input) =>
        run(actionSchema, input, async (parsed): Promise<unknown> =>
          client.rebootInfraRoleInstance({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            infraRoleInstance: parsed.infraRoleInstance,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "infra_role_instances_shutdown",
      description: "Shut down an infrastructure role instance (InfraRoleInstances_Shutdown).",
      method: "POST",
      path: `${BASE_PATH}/{infraRoleInstance}/Shutdown`,
      operationId: "InfraRoleInstances_Shutdown",
      inputSchema: actionSchema,
      handler: (input) =>
        run(actionSchema, input, async (parsed): Promise<unknown> =>
          client.shutdownInfraRoleInstance({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            infraRoleInstance: parsed.infraRoleInstance,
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
