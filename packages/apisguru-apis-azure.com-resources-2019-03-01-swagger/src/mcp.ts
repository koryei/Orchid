/**
 * Semantic MCP server for the Azure Resource Management API.
 *
 * Every tool is generated from one short row (operation id plus an optional
 * body kind): the path parameters of the OpenAPI path template become Zod
 * fields, and the handler forwards the parsed input to the matching SDK method.
 */
import { z } from "zod";
import { OrchidClient, SDK_ENDPOINTS } from "./client";
import type { EndpointSpec } from "./client";
import {
  DEFAULT_LIMITS,
  boundedString,
  isBoundedJson,
  jsonObjectSchema,
  pathParamSchema,
  statusOfError,
  tool,
  type McpLimits,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-03-01-swagger/mcp-kit";

export type { McpServer, McpTextContent, McpTool, McpToolResult };

const SERVER_NAME = "apisguru-apis-azure.com-resources-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";
const LIMITS: McpLimits = DEFAULT_LIMITS;

/** `ResourceGroups_Get` -> `resource_groups_get`. */
const snake = (value: string): string => value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

/** Public SDK method name of an operation id (`ResourceGroups_Get` -> `resourceGroupsGet`). */
const methodName = (operationId: string): string =>
  operationId.charAt(0).toLowerCase() + operationId.slice(1).replace(/_/g, "");

/** Path parameter schema by template name. */
const PATH_FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: pathParamSchema("subscription id", 64)
    .optional()
    .describe("Azure subscription id (defaults to the client subscription)"),
  resourceGroupName: pathParamSchema("resource group name", 90, 1).describe("Resource group name"),
  sourceResourceGroupName: pathParamSchema("source resource group name", 90, 1).describe("Source resource group name"),
  deploymentName: pathParamSchema("deployment name", 64, 1).describe("Deployment name"),
  operationId: pathParamSchema("deployment operation id", 128, 1).describe("Deployment operation id"),
  tagName: pathParamSchema("tag name", 512, 1).describe("Tag name"),
  tagValue: pathParamSchema("tag value", 256, 1).describe("Tag value"),
  resourceProviderNamespace: pathParamSchema("resource provider namespace", 128, 1).describe(
    "Resource provider namespace"
  ),
  parentResourcePath: pathParamSchema("parent resource path", LIMITS.maxStringLength).describe(
    "Parent resource identity (already URL-encoded path)"
  ),
  resourceType: pathParamSchema("resource type", 512).describe("Resource type, e.g. Microsoft.Network/virtualNetworks"),
  resourceName: pathParamSchema("resource name", 256, 1).describe("Resource name"),
  resourceId: pathParamSchema("resource id", LIMITS.maxStringLength, 1).describe("Fully qualified resource id"),
};

const apiVersion = z
  .string()
  .min(1)
  .max(LIMITS.maxApiVersionLength)
  .regex(/^[A-Za-z0-9.-]+$/, "api-version must contain only letters, digits, dot and dash")
  .optional()
  .describe("api-version override (defaults to 2019-03-01)");
const filter = boundedString(1024).optional().describe("OData $filter expression");
const expand = boundedString(1024).optional().describe("OData $expand expression");
const top = z.number().int().min(0).max(10_000).optional().describe("Maximum number of results to return");

const jsonObject = jsonObjectSchema(LIMITS);

const unsafeTagKey = (key: string): boolean =>
  key === "__proto__" || key === "constructor" || key === "prototype";

const tagsRecord = z
  .record(boundedString(128), boundedString(256))
  .refine((value) => Object.keys(value).length <= LIMITS.maxObjectKeys, "Too many tags")
  .refine((value) => Object.keys(value).every((key) => !unsafeTagKey(key)), "Unsafe tag key");

const resourceGroupSchema = z
  .object({
    location: boundedString(256, 1).describe("Azure location of the resource group"),
    managedBy: boundedString(LIMITS.maxStringLength).optional().describe("Id of the resource managing this group"),
    tags: tagsRecord.optional().describe("Tags attached to the group"),
    properties: z
      .object({ provisioningState: boundedString(64).optional() })
      .strict()
      .optional()
      .describe("Resource group properties"),
  })
  .strict();

/** Body schemas by row kind. */
const BODIES: Readonly<Record<string, { readonly field: string; readonly schema: z.ZodTypeAny }>> = {
  template: { field: "template", schema: jsonObject },
  deployment: {
    field: "deployment",
    schema: z
      .object({
        location: boundedString(256).optional().describe("The location to store the deployment data"),
        properties: jsonObject.describe("Deployment properties (mode, template, parameters, ...)"),
      })
      .strict(),
  },
  resourceGroup: { field: "resourceGroup", schema: resourceGroupSchema },
  resourceGroupPatch: { field: "resourceGroup", schema: resourceGroupSchema.partial() },
  genericResource: {
    field: "resource",
    schema: z
      .object({
        location: boundedString(256).optional().describe("Resource location"),
        tags: tagsRecord.optional().describe("Resource tags"),
        kind: boundedString(64).optional().describe("The kind of the resource"),
        managedBy: boundedString(LIMITS.maxStringLength).optional().describe("Id of the resource managing this resource"),
        identity: jsonObject.optional().describe("Managed identity"),
        plan: jsonObject.optional().describe("Marketplace plan"),
        sku: jsonObject.optional().describe("SKU of the resource"),
        properties: jsonObject.optional().describe("Resource properties"),
      })
      .strict(),
  },
  moveInfo: {
    field: "moveInfo",
    schema: z
      .object({
        resources: z.array(boundedString(LIMITS.maxStringLength)).max(LIMITS.maxArrayItems).optional(),
        targetResourceGroup: boundedString(LIMITS.maxStringLength).optional(),
      })
      .strict(),
  },
  exportRequest: {
    field: "exportRequest",
    schema: z
      .object({
        resources: z.array(boundedString(LIMITS.maxStringLength)).max(LIMITS.maxArrayItems).optional(),
        options: boundedString(256).optional(),
      })
      .strict(),
  },
};

/** One tool row: operation id and the body kind (`""` when the operation has no body). */
type Row = readonly [operationId: string, body: string];

const ROWS: readonly Row[] = [
  ["Deployments_CalculateTemplateHash", "template"],
  ["Operations_List", ""],
  ["Providers_List", ""],
  ["Deployments_ListAtSubscriptionScope", ""],
  ["Deployments_DeleteAtSubscriptionScope", ""],
  ["Deployments_GetAtSubscriptionScope", ""],
  ["Deployments_CheckExistenceAtSubscriptionScope", ""],
  ["Deployments_CreateOrUpdateAtSubscriptionScope", "deployment"],
  ["Deployments_CancelAtSubscriptionScope", ""],
  ["Deployments_ExportTemplateAtSubscriptionScope", ""],
  ["DeploymentOperations_ListAtSubscriptionScope", ""],
  ["DeploymentOperations_GetAtSubscriptionScope", ""],
  ["Deployments_ValidateAtSubscriptionScope", "deployment"],
  ["Providers_Get", ""],
  ["Providers_Register", ""],
  ["Providers_Unregister", ""],
  ["Resources_ListByResourceGroup", ""],
  ["Resources_MoveResources", "moveInfo"],
  ["Resources_ValidateMoveResources", "moveInfo"],
  ["ResourceGroups_List", ""],
  ["ResourceGroups_Delete", ""],
  ["ResourceGroups_Get", ""],
  ["ResourceGroups_CheckExistence", ""],
  ["ResourceGroups_Update", "resourceGroupPatch"],
  ["ResourceGroups_CreateOrUpdate", "resourceGroup"],
  ["DeploymentOperations_List", ""],
  ["DeploymentOperations_Get", ""],
  ["ResourceGroups_ExportTemplate", "exportRequest"],
  ["Deployments_ListByResourceGroup", ""],
  ["Deployments_Delete", ""],
  ["Deployments_Get", ""],
  ["Deployments_CheckExistence", ""],
  ["Deployments_CreateOrUpdate", "deployment"],
  ["Deployments_Cancel", ""],
  ["Deployments_ExportTemplate", ""],
  ["Deployments_Validate", "deployment"],
  ["Resources_Delete", ""],
  ["Resources_Get", ""],
  ["Resources_CheckExistence", ""],
  ["Resources_Update", "genericResource"],
  ["Resources_CreateOrUpdate", "genericResource"],
  ["Resources_List", ""],
  ["Tags_List", ""],
  ["Tags_Delete", ""],
  ["Tags_CreateOrUpdate", ""],
  ["Tags_DeleteValue", ""],
  ["Tags_CreateOrUpdateValue", ""],
  ["Resources_DeleteById", ""],
  ["Resources_GetById", ""],
  ["Resources_CheckExistenceById", ""],
  ["Resources_UpdateById", "genericResource"],
  ["Resources_CreateOrUpdateById", "genericResource"],
];

const BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Path parameter names of a template, in declaration order. */
const pathNamesOf = (template: string): readonly string[] =>
  [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");

interface Built {
  readonly schema: z.ZodTypeAny;
  readonly bodyField: string | undefined;
}

/** Build the strict input schema of one row from its path template. */
function buildSchema(endpoint: EndpointSpec, bodyKind: string): Built {
  const shape: Record<string, z.ZodTypeAny> = { apiVersion };
  for (const name of pathNamesOf(endpoint.path)) {
    const field = PATH_FIELDS[name];
    if (field === undefined) {
      throw new Error(`No schema for path parameter: ${name}`);
    }
    shape[name] = field;
  }
  if (bodyKind === "") {
    shape["filter"] = filter;
    shape["expand"] = expand;
    shape["top"] = top;
  }
  const body = BODIES[bodyKind];
  if (body !== undefined) {
    shape[body.field] = body.schema;
  }
  return { schema: z.object(shape).strict(), bodyField: body?.field };
}

type Method = (...args: unknown[]) => Promise<unknown>;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const methods = client as unknown as Record<string, Method | undefined>;
  return ROWS.map(([operationId, bodyKind]) => {
    const endpoint = BY_OPERATION.get(operationId);
    const method = methods[methodName(operationId)];
    if (endpoint === undefined || method === undefined) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    const { schema, bodyField } = buildSchema(endpoint, bodyKind);
    const [group = "", action = ""] = operationId.split("_");
    return tool(
      {
        name: `${snake(group)}_${snake(action)}`,
        description: `${operationId.replace(/_/g, " ")} (${endpoint.method} ${endpoint.path}).`,
        method: endpoint.method,
        path: endpoint.path,
        operationId,
        inputSchema: schema,
        execute: async (input: Record<string, unknown>) => {
          const options: Record<string, unknown> = {};
          for (const name of pathNamesOf(endpoint.path)) {
            options[name] = input[name];
          }
          if (input["apiVersion"] !== undefined) {
            options["apiVersion"] = input["apiVersion"];
          }
          for (const name of ["filter", "expand", "top"]) {
            if (input[name] !== undefined) {
              options[name] = input[name];
            }
          }
          const args: unknown[] = bodyField === undefined ? [options] : [input[bodyField], options];
          const result = await method.apply(client, args);
          return endpoint.method === "HEAD" ? true : result;
        },
      },
      LIMITS,
      statusOfError
    );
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
      tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (name: string, input: unknown) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Schema-level payload caps enforced before a handler runs. */
export const PAYLOAD_LIMITS = {
  maxTextLength: LIMITS.maxTextLength,
  maxStringLength: LIMITS.maxStringLength,
  maxObjectKeys: LIMITS.maxObjectKeys,
  maxArrayItems: LIMITS.maxArrayItems,
  maxNestingDepth: LIMITS.maxNestingDepth,
} as const;

/** True when a value carries no unsafe key, no exotic prototype and stays bounded. */
export function isBoundedJsonValue(value: unknown): boolean {
  return isBoundedJson(value, 0, LIMITS);
}
