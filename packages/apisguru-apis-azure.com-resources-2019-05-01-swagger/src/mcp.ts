import { z } from "zod";
import {
  ApiError,
  ResourceManagementClient,
  type ClientOptions,
  type JsonObject,
} from "./client";
import {
  MAX_PARAM_LENGTH,
  isDangerousKey,
  isSafePathParam,
  isSafePayload,
  redactBearer,
  redactSecrets,
  safeStringify,
} from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Resource Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-2019-05-01-swagger";
const SERVER_VERSION = "2019-05-01";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourcegroups/{resourceGroupName}`;
const RG_UPPER = `${SUB}/resourceGroups/{resourceGroupName}`;
const SRC_RG = `${SUB}/resourceGroups/{sourceResourceGroupName}`;
const MG = "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments";
const SUB_DEPLOY = `${SUB}/providers/Microsoft.Resources/deployments`;
const RG_DEPLOY = `${RG}/providers/Microsoft.Resources/deployments`;
const RES = `${RG}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}`;

type ToolTuple = readonly [
  operationId: string,
  method: string,
  path: string,
  clientMethod: string,
  queryParams?: readonly string[],
  hasBody?: boolean,
];

const TOOL_TABLE: readonly ToolTuple[] = [
  ["Deployments_ListAtManagementGroupScope", "GET", `${MG}/`, "deploymentsListAtManagementGroupScope", ["filter", "top"]],
  ["Deployments_DeleteAtManagementGroupScope", "DELETE", `${MG}/{deploymentName}`, "deploymentsDeleteAtManagementGroupScope"],
  ["Deployments_GetAtManagementGroupScope", "GET", `${MG}/{deploymentName}`, "deploymentsGetAtManagementGroupScope"],
  ["Deployments_CheckExistenceAtManagementGroupScope", "HEAD", `${MG}/{deploymentName}`, "deploymentsCheckExistenceAtManagementGroupScope"],
  ["Deployments_CreateOrUpdateAtManagementGroupScope", "PUT", `${MG}/{deploymentName}`, "deploymentsCreateOrUpdateAtManagementGroupScope", [], true],
  ["Deployments_CancelAtManagementGroupScope", "POST", `${MG}/{deploymentName}/cancel`, "deploymentsCancelAtManagementGroupScope"],
  ["Deployments_ExportTemplateAtManagementGroupScope", "POST", `${MG}/{deploymentName}/exportTemplate`, "deploymentsExportTemplateAtManagementGroupScope"],
  ["DeploymentOperations_ListAtManagementGroupScope", "GET", `${MG}/{deploymentName}/operations`, "deploymentOperationsListAtManagementGroupScope", ["top"]],
  ["DeploymentOperations_GetAtManagementGroupScope", "GET", `${MG}/{deploymentName}/operations/{operationId}`, "deploymentOperationsGetAtManagementGroupScope"],
  ["Deployments_ValidateAtManagementGroupScope", "POST", `${MG}/{deploymentName}/validate`, "deploymentsValidateAtManagementGroupScope", [], true],
  ["Deployments_CalculateTemplateHash", "POST", "/providers/Microsoft.Resources/calculateTemplateHash", "deploymentsCalculateTemplateHash", [], true],
  ["Operations_List", "GET", "/providers/Microsoft.Resources/operations", "operationsList"],
  ["Providers_List", "GET", `${SUB}/providers`, "providersList", ["top", "expand"]],
  ["Deployments_ListAtSubscriptionScope", "GET", `${SUB_DEPLOY}/`, "deploymentsListAtSubscriptionScope", ["filter", "top"]],
  ["Deployments_DeleteAtSubscriptionScope", "DELETE", `${SUB_DEPLOY}/{deploymentName}`, "deploymentsDeleteAtSubscriptionScope"],
  ["Deployments_GetAtSubscriptionScope", "GET", `${SUB_DEPLOY}/{deploymentName}`, "deploymentsGetAtSubscriptionScope"],
  ["Deployments_CheckExistenceAtSubscriptionScope", "HEAD", `${SUB_DEPLOY}/{deploymentName}`, "deploymentsCheckExistenceAtSubscriptionScope"],
  ["Deployments_CreateOrUpdateAtSubscriptionScope", "PUT", `${SUB_DEPLOY}/{deploymentName}`, "deploymentsCreateOrUpdateAtSubscriptionScope", [], true],
  ["Deployments_CancelAtSubscriptionScope", "POST", `${SUB_DEPLOY}/{deploymentName}/cancel`, "deploymentsCancelAtSubscriptionScope"],
  ["Deployments_ExportTemplateAtSubscriptionScope", "POST", `${SUB_DEPLOY}/{deploymentName}/exportTemplate`, "deploymentsExportTemplateAtSubscriptionScope"],
  ["DeploymentOperations_ListAtSubscriptionScope", "GET", `${SUB_DEPLOY}/{deploymentName}/operations`, "deploymentOperationsListAtSubscriptionScope", ["top"]],
  ["DeploymentOperations_GetAtSubscriptionScope", "GET", `${SUB_DEPLOY}/{deploymentName}/operations/{operationId}`, "deploymentOperationsGetAtSubscriptionScope"],
  ["Deployments_ValidateAtSubscriptionScope", "POST", `${SUB_DEPLOY}/{deploymentName}/validate`, "deploymentsValidateAtSubscriptionScope", [], true],
  ["Providers_Get", "GET", `${SUB}/providers/{resourceProviderNamespace}`, "providersGet", ["expand"]],
  ["Providers_Register", "POST", `${SUB}/providers/{resourceProviderNamespace}/register`, "providersRegister"],
  ["Providers_Unregister", "POST", `${SUB}/providers/{resourceProviderNamespace}/unregister`, "providersUnregister"],
  ["Resources_ListByResourceGroup", "GET", `${RG_UPPER}/resources`, "resourcesListByResourceGroup", ["filter", "expand", "top"]],
  ["Resources_MoveResources", "POST", `${SRC_RG}/moveResources`, "resourcesMoveResources", [], true],
  ["Resources_ValidateMoveResources", "POST", `${SRC_RG}/validateMoveResources`, "resourcesValidateMoveResources", [], true],
  ["ResourceGroups_List", "GET", `${SUB}/resourcegroups`, "resourceGroupsList", ["filter", "top"]],
  ["ResourceGroups_Delete", "DELETE", RG, "resourceGroupsDelete"],
  ["ResourceGroups_Get", "GET", RG, "resourceGroupsGet"],
  ["ResourceGroups_CheckExistence", "HEAD", RG, "resourceGroupsCheckExistence"],
  ["ResourceGroups_Update", "PATCH", RG, "resourceGroupsUpdate", [], true],
  ["ResourceGroups_CreateOrUpdate", "PUT", RG, "resourceGroupsCreateOrUpdate", [], true],
  ["DeploymentOperations_List", "GET", `${RG}/deployments/{deploymentName}/operations`, "deploymentOperationsList", ["top"]],
  ["DeploymentOperations_Get", "GET", `${RG}/deployments/{deploymentName}/operations/{operationId}`, "deploymentOperationsGet"],
  ["ResourceGroups_ExportTemplate", "POST", `${RG}/exportTemplate`, "resourceGroupsExportTemplate", [], true],
  ["Deployments_ListByResourceGroup", "GET", `${RG_DEPLOY}/`, "deploymentsListByResourceGroup", ["filter", "top"]],
  ["Deployments_Delete", "DELETE", `${RG_DEPLOY}/{deploymentName}`, "deploymentsDelete"],
  ["Deployments_Get", "GET", `${RG_DEPLOY}/{deploymentName}`, "deploymentsGet"],
  ["Deployments_CheckExistence", "HEAD", `${RG_DEPLOY}/{deploymentName}`, "deploymentsCheckExistence"],
  ["Deployments_CreateOrUpdate", "PUT", `${RG_DEPLOY}/{deploymentName}`, "deploymentsCreateOrUpdate", [], true],
  ["Deployments_Cancel", "POST", `${RG_DEPLOY}/{deploymentName}/cancel`, "deploymentsCancel"],
  ["Deployments_ExportTemplate", "POST", `${RG_DEPLOY}/{deploymentName}/exportTemplate`, "deploymentsExportTemplate"],
  ["Deployments_Validate", "POST", `${RG_DEPLOY}/{deploymentName}/validate`, "deploymentsValidate", [], true],
  ["Resources_Delete", "DELETE", RES, "resourcesDelete"],
  ["Resources_Get", "GET", RES, "resourcesGet"],
  ["Resources_CheckExistence", "HEAD", RES, "resourcesCheckExistence"],
  ["Resources_Update", "PATCH", RES, "resourcesUpdate", [], true],
  ["Resources_CreateOrUpdate", "PUT", RES, "resourcesCreateOrUpdate", [], true],
  ["Resources_List", "GET", `${SUB}/resources`, "resourcesList", ["filter", "expand", "top"]],
  ["Tags_List", "GET", `${SUB}/tagNames`, "tagsList"],
  ["Tags_Delete", "DELETE", `${SUB}/tagNames/{tagName}`, "tagsDelete"],
  ["Tags_CreateOrUpdate", "PUT", `${SUB}/tagNames/{tagName}`, "tagsCreateOrUpdate"],
  ["Tags_DeleteValue", "DELETE", `${SUB}/tagNames/{tagName}/tagValues/{tagValue}`, "tagsDeleteValue"],
  ["Tags_CreateOrUpdateValue", "PUT", `${SUB}/tagNames/{tagName}/tagValues/{tagValue}`, "tagsCreateOrUpdateValue"],
  ["Resources_DeleteById", "DELETE", "/{resourceId}", "resourcesDeleteById"],
  ["Resources_GetById", "GET", "/{resourceId}", "resourcesGetById"],
  ["Resources_CheckExistenceById", "HEAD", "/{resourceId}", "resourcesCheckExistenceById"],
  ["Resources_UpdateById", "PATCH", "/{resourceId}", "resourcesUpdateById", [], true],
  ["Resources_CreateOrUpdateById", "PUT", "/{resourceId}", "resourcesCreateOrUpdateById", [], true],
];

interface ToolSpec {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly clientMethod: string;
  readonly queryParams: readonly string[];
  readonly hasBody: boolean;
  readonly pathParams: readonly string[];
  readonly name: string;
  readonly description: string;
}

type ParsedInput = Record<string, unknown>;

type ClientCall = (...args: unknown[]) => Promise<unknown>;

function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)]
    .map((match) => match[1])
    .filter((value): value is string => typeof value === "string");
}

function words(operationId: string): string[] {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function toolName(operationId: string): string {
  return words(operationId).join("_").toLowerCase();
}

function humanize(operationId: string): string {
  const list = words(operationId);
  const head = list.shift() ?? operationId;
  const rest = list.join(" ").toLowerCase();
  const title = head.charAt(0).toUpperCase() + head.slice(1);
  return rest.length > 0 ? `${title}: ${rest}` : title;
}

function toSpec(tuple: ToolTuple): ToolSpec {
  const [operationId, method, path, clientMethod, queryParams, hasBody] = tuple;
  return {
    operationId,
    method,
    path,
    clientMethod,
    queryParams: queryParams ?? [],
    hasBody: hasBody === true,
    pathParams: pathParamNames(path),
    name: toolName(operationId),
    description: `${humanize(operationId)}. Azure Resource Management operation ${operationId} (${method} ${path}).`,
  };
}

function buildSchema(spec: ToolSpec): z.ZodType<ParsedInput> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of spec.pathParams) {
    shape[name] = z
      .string()
      .min(1)
      .max(MAX_PARAM_LENGTH)
      .refine(isSafePathParam, { message: `${name} must be a safe path segment` })
      .describe(`Path parameter \`${name}\` of ${spec.method} ${spec.path}`);
  }
  for (const name of spec.queryParams) {
    shape[name] = z
      .union([z.string().max(MAX_PARAM_LENGTH), z.number().finite()])
      .optional()
      .describe(`Optional query parameter \`${name}\` of ${spec.method} ${spec.path}`);
  }
  if (spec.hasBody) {
    shape["body"] = z
      .record(z.unknown())
      .refine(isSafePayload, { message: "body must be a bounded JSON object" })
      .describe(`JSON request body for ${spec.method} ${spec.path}`);
  }
  return z.object(shape).strict() as unknown as z.ZodType<ParsedInput>;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : safeStringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secrets: readonly string[] = []): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactBearer(redactSecrets(raw, secrets));
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function resolveCall(client: ResourceManagementClient, name: string): ClientCall {
  if (isDangerousKey(name)) {
    throw new Error("Unknown client method");
  }
  const table = client as unknown as Record<string, ClientCall | undefined>;
  const fn = table[name];
  if (typeof fn !== "function") {
    throw new Error(`Unknown client method: ${name}`);
  }
  return fn.bind(client) as ClientCall;
}

function buildArgs(spec: ToolSpec, input: ParsedInput): unknown[] {
  const args: unknown[] = [];
  for (const name of spec.pathParams) {
    args.push(input[name]);
  }
  if (spec.queryParams.length > 0) {
    const query: Record<string, string | number> = {};
    for (const key of spec.queryParams) {
      const value = input[key];
      if (typeof value === "string" || typeof value === "number") {
        query[key] = value;
      }
    }
    args.push(query);
  }
  if (spec.hasBody) {
    args.push(input["body"] ?? {});
  }
  return args;
}

function makeTool(client: ResourceManagementClient, spec: ToolSpec): McpTool {
  const inputSchema = buildSchema(spec);
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        const issues = parsed.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; ");
        return errorResult(new Error(`Invalid input for ${spec.name}: ${issues}`));
      }
      try {
        const call = resolveCall(client, spec.clientMethod);
        return textResult(await call(...buildArgs(spec, parsed.data)));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ResourceManagementClient): readonly McpTool[] {
  return TOOL_TABLE.map((tuple) => makeTool(client, toSpec(tuple)));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ResourceManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ResourceManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ResourceManagementClient());

/** JSON value type used by MCP tool payloads. */
export type { JsonObject, ClientOptions };
