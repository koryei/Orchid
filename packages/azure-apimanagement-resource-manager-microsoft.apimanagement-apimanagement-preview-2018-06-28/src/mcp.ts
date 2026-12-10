import { z } from "zod";
import {
  ApiManagementClient,
  ApiError,
  type EndpointParams,
  type JsonObject,
  type OperationResponse,
  type PortalSetting,
  type PortalSettingMethod,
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

/** Semantic MCP server exposing every operation of the Portal Settings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-28";
const SERVER_VERSION = "0.0.1";

const PATH_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";

const pathSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const readSchema = pathSchema;

const writeSchema = pathSchema
  .extend({
    ifMatch: z.string().min(1).optional().describe("ETag from a previous read, sent as the If-Match header"),
    body: z.record(z.string(), z.unknown()).describe("Portal settings document to send as the JSON request body"),
  })
  .strict();

interface ToolDescriptor {
  readonly setting: PortalSetting;
  readonly method: PortalSettingMethod;
  readonly name: string;
  readonly operationId: string;
  readonly description: string;
  readonly write: boolean;
}

const TOOL_DESCRIPTORS: readonly ToolDescriptor[] = [
  {
    setting: "signin",
    method: "HEAD",
    name: "sign_in_settings_get_entity_tag",
    operationId: "SignInSettings_GetEntityTag",
    description: "Get the entity state (ETag) of the Sign-In settings of the developer portal.",
    write: false,
  },
  {
    setting: "signin",
    method: "GET",
    name: "sign_in_settings_get",
    operationId: "SignInSettings_Get",
    description: "Get the Sign-In settings of the developer portal.",
    write: false,
  },
  {
    setting: "signin",
    method: "PATCH",
    name: "sign_in_settings_update",
    operationId: "SignInSettings_Update",
    description: "Update the Sign-In settings of the developer portal.",
    write: true,
  },
  {
    setting: "signin",
    method: "PUT",
    name: "sign_in_settings_create_or_update",
    operationId: "SignInSettings_CreateOrUpdate",
    description: "Create or update the Sign-In settings of the developer portal.",
    write: true,
  },
  {
    setting: "signup",
    method: "HEAD",
    name: "sign_up_settings_get_entity_tag",
    operationId: "SignUpSettings_GetEntityTag",
    description: "Get the entity state (ETag) of the Sign-Up settings of the developer portal.",
    write: false,
  },
  {
    setting: "signup",
    method: "GET",
    name: "sign_up_settings_get",
    operationId: "SignUpSettings_Get",
    description: "Get the Sign-Up settings of the developer portal.",
    write: false,
  },
  {
    setting: "signup",
    method: "PATCH",
    name: "sign_up_settings_update",
    operationId: "SignUpSettings_Update",
    description: "Update the Sign-Up settings of the developer portal.",
    write: true,
  },
  {
    setting: "signup",
    method: "PUT",
    name: "sign_up_settings_create_or_update",
    operationId: "SignUpSettings_CreateOrUpdate",
    description: "Create or update the Sign-Up settings of the developer portal.",
    write: true,
  },
  {
    setting: "delegation",
    method: "HEAD",
    name: "delegation_settings_get_entity_tag",
    operationId: "DelegationSettings_GetEntityTag",
    description: "Get the entity state (ETag) of the Delegation settings of the developer portal.",
    write: false,
  },
  {
    setting: "delegation",
    method: "GET",
    name: "delegation_settings_get",
    operationId: "DelegationSettings_Get",
    description: "Get the Delegation settings of the developer portal.",
    write: false,
  },
  {
    setting: "delegation",
    method: "PATCH",
    name: "delegation_settings_update",
    operationId: "DelegationSettings_Update",
    description: "Update the Delegation settings of the developer portal.",
    write: true,
  },
  {
    setting: "delegation",
    method: "PUT",
    name: "delegation_settings_create_or_update",
    operationId: "DelegationSettings_CreateOrUpdate",
    description: "Create or update the Delegation settings of the developer portal.",
    write: true,
  },
];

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
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function toParams(parsed: z.infer<typeof pathSchema>): EndpointParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function summarize(response: OperationResponse): Record<string, unknown> {
  const summary: Record<string, unknown> = { status: response.status };
  if (response.etag !== undefined) {
    summary.etag = response.etag;
  }
  if (response.data !== undefined) {
    summary.data = response.data;
  }
  return summary;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return TOOL_DESCRIPTORS.map((descriptor) => {
    const path = `${PATH_PREFIX}/${descriptor.setting}`;
    if (descriptor.write) {
      return {
        name: descriptor.name,
        description: descriptor.description,
        method: descriptor.method,
        path,
        operationId: descriptor.operationId,
        inputSchema: writeSchema,
        handler: (input) =>
          run(writeSchema, input, async (parsed) =>
            summarize(
              await client.call(descriptor.method, descriptor.setting, toParams(parsed), {}, {
                body: parsed.body as JsonObject,
                ifMatch: parsed.ifMatch,
              })
            )
          ),
      };
    }
    return {
      name: descriptor.name,
      description: descriptor.description,
      method: descriptor.method,
      path,
      operationId: descriptor.operationId,
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed) => summarize(await client.call(descriptor.method, descriptor.setting, toParams(parsed)))),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementClient());
