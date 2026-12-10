import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  RAW_PATH_PARAMS,
  operationSpec,
  type ClientOptions,
  type OperationId,
  type ParamValue,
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

/** Semantic MCP server exposing every operation of the Azure Resources API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const pathParamSchema = z.record(z.string().min(1)).optional();
const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z.record(queryValueSchema).optional();
const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown())]).optional();
const headersSchema = z.record(z.string()).optional();

/** Strict, shared input schema for every generated operation tool. */
export const TOOL_INPUT_SCHEMA = z
  .object({
    pathParams: pathParamSchema.describe("Values for {placeholder} segments of the operation path"),
    query: querySchema.describe("Query-string parameters such as $filter, $expand or $top"),
    body: bodySchema.describe("JSON request body for PUT, POST and PATCH operations"),
    headers: headersSchema.describe("Extra HTTP headers for this call"),
  })
  .strict();

/** Parsed input shared by every tool handler. */
export type ToolInput = z.infer<typeof TOOL_INPUT_SCHEMA>;

interface OperationDefinition {
  readonly operationId: OperationId;
  readonly description: string;
}

const OPERATIONS: readonly OperationDefinition[] = [
  { operationId: "Deployments_CalculateTemplateHash", description: "Calculate the hash of the given template." },
  { operationId: "Providers_List", description: "Gets all resource providers for a subscription." },
  { operationId: "Providers_Get", description: "Gets the specified resource provider." },
  { operationId: "Providers_Register", description: "Registers a subscription with a resource provider." },
  { operationId: "Providers_Unregister", description: "Unregisters a subscription from a resource provider." },
  { operationId: "ResourceGroups_ListResources", description: "Get all the resources for a resource group." },
  {
    operationId: "Resources_MoveResources",
    description: "Moves resources from one resource group to another resource group.",
  },
  { operationId: "ResourceGroups_List", description: "Gets all the resource groups for a subscription." },
  { operationId: "ResourceGroups_Delete", description: "Deletes a resource group." },
  { operationId: "ResourceGroups_Get", description: "Gets a resource group." },
  { operationId: "ResourceGroups_CheckExistence", description: "Checks whether a resource group exists." },
  { operationId: "ResourceGroups_Patch", description: "Updates a resource group." },
  { operationId: "ResourceGroups_CreateOrUpdate", description: "Creates a resource group." },
  { operationId: "DeploymentOperations_List", description: "Gets all deployments operations for a deployment." },
  { operationId: "DeploymentOperations_Get", description: "Gets a deployments operation." },
  { operationId: "ResourceGroups_ExportTemplate", description: "Captures the specified resource group as a template." },
  { operationId: "Deployments_List", description: "Get all the deployments for a resource group." },
  { operationId: "Deployments_Delete", description: "Deletes a deployment from the deployment history." },
  { operationId: "Deployments_Get", description: "Gets a deployment." },
  { operationId: "Deployments_CheckExistence", description: "Checks whether the deployment exists." },
  { operationId: "Deployments_CreateOrUpdate", description: "Deploys resources to a resource group." },
  { operationId: "Deployments_Cancel", description: "Cancels a currently running template deployment." },
  { operationId: "Deployments_ExportTemplate", description: "Exports the template used for specified deployment." },
  {
    operationId: "Deployments_Validate",
    description: "Validates whether the specified template is syntactically correct and will be accepted by Azure Resource Manager.",
  },
  { operationId: "Resources_Delete", description: "Deletes a resource." },
  { operationId: "Resources_Get", description: "Gets a resource." },
  { operationId: "Resources_CheckExistence", description: "Checks whether a resource exists." },
  { operationId: "Resources_Update", description: "Updates a resource." },
  { operationId: "Resources_CreateOrUpdate", description: "Creates a resource." },
  { operationId: "Resources_List", description: "Get all the resources in a subscription." },
  { operationId: "Tags_List", description: "Gets the names and values of all resource tags that are defined in a subscription." },
  { operationId: "Tags_Delete", description: "Deletes a tag from the subscription." },
  { operationId: "Tags_CreateOrUpdate", description: "Creates a tag in the subscription." },
  { operationId: "Tags_DeleteValue", description: "Deletes a tag value." },
  { operationId: "Tags_CreateOrUpdateValue", description: "Creates a tag value. The name of the tag must already exist." },
  { operationId: "Resources_DeleteById", description: "Deletes a resource by ID." },
  { operationId: "Resources_GetById", description: "Gets a resource by ID." },
  { operationId: "Resources_CheckExistenceById", description: "Checks by ID whether a resource exists." },
  { operationId: "Resources_UpdateById", description: "Updates a resource by ID." },
  { operationId: "Resources_CreateOrUpdateById", description: "Create a resource by ID." },
];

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

function sanitizeName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function toPathParams(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.pathParams ?? {})) {
    out[key] = value;
  }
  return out;
}

function toQuery(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.query ?? {})) {
    out[key] = value;
  }
  return out;
}

/** Names of the path parameters of an operation that keep their slashes. */
function rawParamsFor(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && RAW_PATH_PARAMS.has(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => {
    const spec = operationSpec(operation.operationId);
    const rawPathParams = rawParamsFor(spec.path);
    return {
      name: sanitizeName(operation.operationId),
      description: `${operation.description} (${spec.method} ${spec.path})`,
      method: spec.method,
      path: spec.path,
      operationId: operation.operationId,
      inputSchema: TOOL_INPUT_SCHEMA,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = TOOL_INPUT_SCHEMA.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          const data = await client.call(spec.method, spec.path, toPathParams(parsed.data), {
            query: toQuery(parsed.data),
            body: parsed.data.body,
            headers: parsed.data.headers,
            rawPathParams,
          });
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
