import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DirectoryTenant,
  type DirectoryTenantList,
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

/** Semantic MCP server exposing every operation of the DirectoryTenant API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-directorytenant-2015-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("Subscription ID that forms part of the URI");
const resourceGroupName = z.string().min(1).describe("Resource group the resource is located under");
const tenant = z.string().min(1).describe("Directory tenant name, e.g. azurestackci07.onmicrosoft.com");

const listSchema = z.object({ subscriptionId, resourceGroupName }).strict();

const tenantSchema = z.object({ subscriptionId, resourceGroupName, tenant }).strict();

const tenantProperties = z
  .object({ tenantId: z.string().min(1).optional().describe("Tenant unique identifier") })
  .strict();

const directoryTenantBody = z
  .object({
    id: z.string().optional().describe("URI of the resource"),
    location: z.string().optional().describe("Location of the resource"),
    name: z.string().optional().describe("Name of the resource"),
    tags: z.record(z.string()).optional().describe("List of key-value pairs"),
    type: z.string().optional().describe("Type of resource"),
    properties: tenantProperties.optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    tenant,
    body: directoryTenantBody.describe("New directory tenant properties"),
  })
  .strict();

type ListInput = z.infer<typeof listSchema>;
type TenantInput = z.infer<typeof tenantSchema>;
type CreateOrUpdateInput = z.infer<typeof createOrUpdateSchema>;

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "directory_tenants_list",
      description:
        "Lists all the directory tenants under the current subscription and given resource group name (GET .../directoryTenants).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants",
      operationId: "DirectoryTenants_List",
      inputSchema: listSchema,
      handler: (input: unknown) =>
        run(listSchema, input, async (parsed: ListInput): Promise<DirectoryTenantList> =>
          client.listDirectoryTenants(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "directory_tenants_get",
      description: "Get a directory tenant by name (GET .../directoryTenants/{tenant}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants/{tenant}",
      operationId: "DirectoryTenants_Get",
      inputSchema: tenantSchema,
      handler: (input: unknown) =>
        run(tenantSchema, input, async (parsed: TenantInput): Promise<DirectoryTenant> =>
          client.getDirectoryTenant(parsed)
        ),
    },
    {
      name: "directory_tenants_create_or_update",
      description: "Create or updates a directory tenant (PUT .../directoryTenants/{tenant}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants/{tenant}",
      operationId: "DirectoryTenants_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input: unknown) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed: CreateOrUpdateInput): Promise<DirectoryTenant> =>
            client.createOrUpdateDirectoryTenant(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                tenant: parsed.tenant,
              },
              parsed.body
            )
        ),
    },
    {
      name: "directory_tenants_delete",
      description: "Delete a directory tenant under a resource group (DELETE .../directoryTenants/{tenant}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants/{tenant}",
      operationId: "DirectoryTenants_Delete",
      inputSchema: tenantSchema,
      handler: (input: unknown) =>
        run(tenantSchema, input, async (parsed: TenantInput): Promise<string> => {
          await client.deleteDirectoryTenant(parsed);
          return "deleted";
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
