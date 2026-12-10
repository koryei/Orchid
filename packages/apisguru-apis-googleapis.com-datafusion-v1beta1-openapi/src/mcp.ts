/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Data Fusion API v1beta1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link DataFusionClient}.
 */
import { z } from "zod";
import { DataFusionClient } from "./client";

/** A single MCP tool exposing one Data Fusion operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: DataFusionClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: DataFusionClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: DataFusionClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .max(512)
  .describe("Resource name, e.g. projects/{project}/locations/{location}/instances/{instance}");

const pageSize = z.number().int().positive().max(1000).optional().describe("Maximum number of items to return");
const pageToken = z.string().min(1).optional().describe("Token for the next page of results");
const filter = z.string().optional().describe("Standard list filter expression (AIP-160)");
const updateMask = z.string().optional().describe("Field mask of the fields to overwrite");

const statusSchema = z
  .object({
    code: z.number().int().optional(),
    message: z.string().optional(),
    details: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .strict();

const exprSchema = z
  .object({
    expression: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    location: z.string().optional(),
  })
  .strict();

const bindingSchema = z
  .object({
    role: z.string().optional(),
    members: z.array(z.string()).optional(),
    condition: exprSchema.optional(),
  })
  .strict();

const auditLogConfigSchema = z
  .object({
    logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
    exemptedMembers: z.array(z.string()).optional(),
  })
  .strict();

const auditConfigSchema = z
  .object({
    service: z.string().optional(),
    auditLogConfigs: z.array(auditLogConfigSchema).optional(),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().min(0).max(3).optional(),
    bindings: z.array(bindingSchema).optional(),
    auditConfigs: z.array(auditConfigSchema).optional(),
    etag: z.string().optional(),
  })
  .strict();

const instanceSchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional(),
    description: z.string().optional(),
    type: z.enum(["TYPE_UNSPECIFIED", "BASIC", "ENTERPRISE", "DEVELOPER"]).optional(),
    version: z.string().optional(),
    zone: z.string().optional(),
    privateInstance: z.boolean().optional(),
    enableStackdriverLogging: z.boolean().optional(),
    enableStackdriverMonitoring: z.boolean().optional(),
    enableZoneSeparation: z.boolean().optional(),
    enableRbac: z.boolean().optional(),
    dataplexDataLineageIntegrationEnabled: z.boolean().optional(),
    dataprocServiceAccount: z.string().optional(),
    patchRevision: z.string().optional(),
    labels: z.record(z.string(), z.string()).optional(),
    options: z.record(z.string(), z.string()).optional(),
    cryptoKeyConfig: z.object({ keyReference: z.string().optional() }).strict().optional(),
    networkConfig: z
      .object({
        network: z.string().optional(),
        ipAllocation: z.string().optional(),
        connectionType: z
          .enum(["CONNECTION_TYPE_UNSPECIFIED", "VPC_PEERING", "PRIVATE_SERVICE_CONNECT_INTERFACES"])
          .optional(),
        privateServiceConnectConfig: z
          .object({
            networkAttachment: z.string().optional(),
            unreachableCidrBlock: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    eventPublishConfig: z
      .object({ enabled: z.boolean().optional(), topic: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const dnsPeeringSchema = z
  .object({
    name: z.string().optional(),
    domain: z.string().min(1),
    description: z.string().optional(),
    targetProject: z.string().optional(),
    targetNetwork: z.string().optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_operation",
    description: "Deletes a long-running operation. The operation result is discarded, not cancelled.",
    method: "DELETE",
    path: "/v1beta1/{name}",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input, client) => client.deleteOperation(input.name),
  }),
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running operation so callers can poll its result.",
    method: "GET",
    path: "/v1beta1/{name}",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input, client) => client.getOperation(input.name),
  }),
  defineTool({
    name: "patch_instance",
    description: "Updates a single Data Fusion instance (labels and options by default).",
    method: "PATCH",
    path: "/v1beta1/{name}",
    inputSchema: z.object({ name: resourceName, updateMask, body: instanceSchema }).strict(),
    handler: (input, client) => client.updateInstance(input.name, input.body, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "list_locations",
    description: "Lists information about the supported locations for the Data Fusion service.",
    method: "GET",
    path: "/v1beta1/{name}/locations",
    inputSchema: z
      .object({
        name: resourceName,
        filter,
        includeUnrevealedLocations: z.boolean().optional(),
        pageSize,
        pageToken,
      })
      .strict(),
    handler: (input, client) =>
      client.listLocations(input.name, {
        filter: input.filter,
        includeUnrevealedLocations: input.includeUnrevealedLocations,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "list_operations",
    description: "Lists operations that match the specified filter in the request.",
    method: "GET",
    path: "/v1beta1/{name}/operations",
    inputSchema: z.object({ name: resourceName, filter, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listOperations(input.name, { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v1beta1/{name}:cancel",
    inputSchema: z.object({ name: resourceName, body: z.object({ requestId: z.string().optional() }).strict().optional() }).strict(),
    handler: (input, client) => client.cancelOperation(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "restart_instance",
    description: "Restarts a single Data Fusion instance; the instance is fully restarted when the operation ends.",
    method: "POST",
    path: "/v1beta1/{name}:restart",
    inputSchema: z.object({ name: resourceName, body: z.object({ requestId: z.string().optional() }).strict().optional() }).strict(),
    handler: (input, client) => client.restartInstance(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "upgrade_instance",
    description: "Upgrades a Data Fusion instance to the latest stable version.",
    method: "POST",
    path: "/v1beta1/{name}:upgrade",
    inputSchema: z.object({ name: resourceName, body: z.object({ requestId: z.string().optional() }).strict().optional() }).strict(),
    handler: (input, client) => client.upgradeInstance(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "list_dns_peerings",
    description: "Lists the DNS peerings configured on a Data Fusion instance.",
    method: "GET",
    path: "/v1beta1/{parent}/dnsPeerings",
    inputSchema: z.object({ parent: resourceName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listDnsPeerings(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "create_dns_peering",
    description: "Creates a DNS peering zone on the given Data Fusion instance.",
    method: "POST",
    path: "/v1beta1/{parent}/dnsPeerings",
    inputSchema: z.object({ parent: resourceName, dnsPeeringId: z.string().min(1).optional(), body: dnsPeeringSchema }).strict(),
    handler: (input, client) => client.createDnsPeering(input.parent, input.body, { dnsPeeringId: input.dnsPeeringId }),
  }),
  defineTool({
    name: "list_instances",
    description: "Lists Data Fusion instances in the specified project and location.",
    method: "GET",
    path: "/v1beta1/{parent}/instances",
    inputSchema: z.object({ parent: resourceName, filter, orderBy: z.string().optional(), pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listInstances(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_instance",
    description: "Creates a new Data Fusion instance in the specified project and location.",
    method: "POST",
    path: "/v1beta1/{parent}/instances",
    inputSchema: z.object({ parent: resourceName, instanceId: z.string().min(1).optional(), body: instanceSchema }).strict(),
    handler: (input, client) => client.createInstance(input.parent, input.body, { instanceId: input.instanceId }),
  }),
  defineTool({
    name: "list_namespaces",
    description: "Lists the namespaces of a Data Fusion instance.",
    method: "GET",
    path: "/v1beta1/{parent}/namespaces",
    inputSchema: z
      .object({
        parent: resourceName,
        pageSize,
        pageToken,
        view: z.enum(["NAMESPACE_VIEW_UNSPECIFIED", "NAMESPACE_VIEW_BASIC", "NAMESPACE_VIEW_FULL"]).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listNamespaces(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken, view: input.view }),
  }),
  defineTool({
    name: "list_available_versions",
    description: "Lists the Data Fusion versions available in the specified project and location.",
    method: "GET",
    path: "/v1beta1/{parent}/versions",
    inputSchema: z.object({ parent: resourceName, latestPatchOnly: z.boolean().optional(), pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listAvailableVersions(input.parent, {
        latestPatchOnly: input.latestPatchOnly,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the IAM access control policy for a namespace resource.",
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    inputSchema: z.object({ resource: resourceName, requestedPolicyVersion: z.number().int().min(0).max(3).optional() }).strict(),
    handler: (input, client) =>
      client.getIamPolicy(input.resource, { "options.requestedPolicyVersion": input.requestedPolicyVersion }),
  }),
  defineTool({
    name: "remove_iam_policy",
    description: "Removes the IAM policy currently attached to the given resource.",
    method: "POST",
    path: "/v1beta1/{resource}:removeIamPolicy",
    inputSchema: z.object({ resource: resourceName, body: z.object({ force: z.boolean().optional() }).strict().optional() }).strict(),
    handler: (input, client) => client.removeIamPolicy(input.resource, input.body ?? {}),
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the IAM access control policy on a namespace resource, replacing any existing policy.",
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    inputSchema: z.object({ resource: resourceName, body: z.object({ policy: policySchema, updateMask }).strict() }).strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the subset of requested permissions that the caller holds on a resource.",
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    inputSchema: z.object({ resource: resourceName, body: z.object({ permissions: z.array(z.string()).optional() }).strict() }).strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: DataFusionClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
