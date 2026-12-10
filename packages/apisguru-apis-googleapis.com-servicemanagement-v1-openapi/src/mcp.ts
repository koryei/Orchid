/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Service
 * Management API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ServiceManagementClient}.
 */
import { z } from "zod";
import { ServiceManagementClient } from "./client";
import type { StandardQuery } from "./types";

/** A single MCP tool exposing one management operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ServiceManagementClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ServiceManagementClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives validated
 * input, while the exported tool re-validates untrusted arguments.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: ServiceManagementClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

const QUERY_KEYS = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
] as const;

/**
 * Projects validated tool input onto the standard Google query parameters,
 * so body and path fields never leak into the query string.
 */
function queryOf(input: Record<string, unknown>): StandardQuery {
  const out: StandardQuery = {};
  if (typeof input["alt"] === "string") out.alt = input["alt"];
  if (typeof input["callback"] === "string") out.callback = input["callback"];
  if (typeof input["fields"] === "string") out.fields = input["fields"];
  if (typeof input["key"] === "string") out.key = input["key"];
  if (typeof input["prettyPrint"] === "boolean") out.prettyPrint = input["prettyPrint"];
  if (typeof input["quotaUser"] === "string") out.quotaUser = input["quotaUser"];
  return out;
}

// ---- shared schemas ------------------------------------------------------

const serviceName = z
  .string()
  .min(1)
  .max(512)
  .describe("Service resource name, for example example.googleapis.com");
const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .describe("IAM resource name whose policy is being accessed");
const operationName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Long-running operation resource name");
const configId = z.string().min(1).max(256).describe("Service configuration identifier");
const rolloutId = z.string().min(1).max(256).describe("Rollout identifier");

const standardQuery = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  fields: z.string().max(4096).optional().describe("Selector for a partial response"),
  key: z.string().max(512).optional().describe("API key for the calling project"),
  prettyPrint: z.boolean().optional().describe("Indent the JSON response"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identity for server-side apps"),
  callback: z.string().max(256).optional().describe("JSONP callback name"),
};

const viewEnum = z.enum(["BASIC", "FULL"]).describe("Which parts of the service config to return");

const jsonObject = z.record(z.string(), z.unknown()).describe("Arbitrary JSON object");

const managedServiceSchema = z
  .object({
    serviceName: z.string().min(1).max(512).optional(),
    producerProjectId: z.string().min(1).max(256).optional(),
  })
  .strict();

const serviceConfigSchema = z
  .object({
    name: z.string().min(1).max(512).optional(),
    title: z.string().max(512).optional(),
    producerProjectId: z.string().max(256).optional(),
    id: z.string().max(256).optional(),
    configVersion: z.number().int().nonnegative().optional(),
  })
  .passthrough()
  .describe("Google API service configuration document");

const rolloutSchema = z
  .object({
    rolloutId: z.string().max(256).optional(),
    serviceName: z.string().max(512).optional(),
    status: z.string().max(64).optional(),
    trafficPercentStrategy: jsonObject.optional(),
    deleteServiceStrategy: jsonObject.optional(),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().nonnegative().optional(),
    etag: z.string().max(512).optional(),
    bindings: z.array(jsonObject).optional(),
    auditConfigs: z.array(jsonObject).optional(),
  })
  .strict();

const configSourceRequestSchema = z
  .object({
    configSource: jsonObject.optional(),
    validateOnly: z.boolean().optional(),
  })
  .strict();

const generateConfigReportSchema = z
  .object({
    newConfig: jsonObject.describe("Required service configuration to report on"),
    oldConfig: jsonObject.optional().describe("Optional configuration to compare against"),
  })
  .strict();

const getIamPolicySchema = z.object({ options: jsonObject.optional() }).strict();

const setIamPolicySchema = z
  .object({
    policy: policySchema.describe("Complete policy to apply"),
    updateMask: z.string().max(512).optional(),
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    permissions: z.array(z.string().min(1).max(256)).min(1).describe("Permissions to check"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "operations_list",
    description: "Lists service operations matching a filter expression.",
    method: "GET",
    path: "/v1/operations",
    inputSchema: z
      .object({
        filter: z.string().max(2048).optional().describe("Filter on serviceName, startTime and status"),
        name: z.string().max(512).optional().describe("Unused upstream field"),
        pageSize: z.number().int().min(1).max(100).optional(),
        pageToken: z.string().max(2048).optional(),
        ...standardQuery,
      })
      .strict(),
    handler: (input, client) => client.listOperations(input),
  }),
  defineTool({
    name: "operations_get",
    description: "Gets the latest state of a long-running operation.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: operationName, ...standardQuery }).strict(),
    handler: (input, client) => client.getOperation(input.name, queryOf(input)),
  }),
  defineTool({
    name: "services_list",
    description: "Lists managed services visible to the caller.",
    method: "GET",
    path: "/v1/services",
    inputSchema: z
      .object({
        consumerId: z.string().max(256).optional().describe("Include services consumed by this id"),
        producerProjectId: z.string().max(256).optional().describe("Include services produced by this project"),
        pageSize: z.number().int().min(1).max(500).optional(),
        pageToken: z.string().max(2048).optional(),
        ...standardQuery,
      })
      .strict(),
    handler: (input, client) => client.listServices(input),
  }),
  defineTool({
    name: "services_create",
    description: "Creates a new immutable managed service; returns a long-running operation.",
    method: "POST",
    path: "/v1/services",
    inputSchema: z.object({ body: managedServiceSchema, ...standardQuery }).strict(),
    handler: (input, client) => client.createService(input.body, queryOf(input)),
  }),
  defineTool({
    name: "services_get",
    description: "Gets a managed service by name.",
    method: "GET",
    path: "/v1/services/{serviceName}",
    inputSchema: z.object({ serviceName, ...standardQuery }).strict(),
    handler: (input, client) => client.getService(input.serviceName, queryOf(input)),
  }),
  defineTool({
    name: "services_delete",
    description: "Soft-deletes a managed service for a 30-day retention window.",
    method: "DELETE",
    path: "/v1/services/{serviceName}",
    inputSchema: z.object({ serviceName, ...standardQuery }).strict(),
    handler: (input, client) => client.deleteService(input.serviceName, queryOf(input)),
  }),
  defineTool({
    name: "services_undelete",
    description: "Revives a previously deleted managed service.",
    method: "POST",
    path: "/v1/services/{serviceName}:undelete",
    inputSchema: z.object({ serviceName, ...standardQuery }).strict(),
    handler: (input, client) => client.undeleteService(input.serviceName, queryOf(input)),
  }),
  defineTool({
    name: "services_get_config",
    description: "Gets a service configuration version for a managed service.",
    method: "GET",
    path: "/v1/services/{serviceName}/config",
    inputSchema: z
      .object({ serviceName, configId: configId.optional(), view: viewEnum.optional(), ...standardQuery })
      .strict(),
    handler: (input, client) =>
      client.getConfig(input.serviceName, { ...queryOf(input), configId: input.configId, view: input.view }),
  }),
  defineTool({
    name: "services_configs_list",
    description: "Lists the configuration history of a managed service, newest first.",
    method: "GET",
    path: "/v1/services/{serviceName}/configs",
    inputSchema: z
      .object({
        serviceName,
        pageSize: z.number().int().min(1).max(100).optional(),
        pageToken: z.string().max(2048).optional(),
        ...standardQuery,
      })
      .strict(),
    handler: (input, client) => client.listServiceConfigs(input.serviceName, input),
  }),
  defineTool({
    name: "services_configs_create",
    description: "Stores a new service configuration version.",
    method: "POST",
    path: "/v1/services/{serviceName}/configs",
    inputSchema: z.object({ serviceName, body: serviceConfigSchema, ...standardQuery }).strict(),
    handler: (input, client) => client.createServiceConfig(input.serviceName, input.body, queryOf(input)),
  }),
  defineTool({
    name: "services_configs_get",
    description: "Gets a single service configuration version by id.",
    method: "GET",
    path: "/v1/services/{serviceName}/configs/{configId}",
    inputSchema: z.object({ serviceName, configId, view: viewEnum.optional(), ...standardQuery }).strict(),
    handler: (input, client) =>
      client.getServiceConfig(input.serviceName, input.configId, { ...queryOf(input), view: input.view }),
  }),
  defineTool({
    name: "services_configs_submit",
    description: "Compiles user-supplied configuration source files into a service configuration.",
    method: "POST",
    path: "/v1/services/{serviceName}/configs:submit",
    inputSchema: z.object({ serviceName, body: configSourceRequestSchema, ...standardQuery }).strict(),
    handler: (input, client) => client.submitConfigSource(input.serviceName, input.body, queryOf(input)),
  }),
  defineTool({
    name: "services_rollouts_list",
    description: "Lists the configuration rollout history of a managed service.",
    method: "GET",
    path: "/v1/services/{serviceName}/rollouts",
    inputSchema: z
      .object({
        serviceName,
        filter: z.string().max(2048).optional().describe("Filter by status or strategy"),
        pageSize: z.number().int().min(1).max(100).optional(),
        pageToken: z.string().max(2048).optional(),
        ...standardQuery,
      })
      .strict(),
    handler: (input, client) => client.listServiceRollouts(input.serviceName, input),
  }),
  defineTool({
    name: "services_rollouts_create",
    description: "Creates a rollout pushing a configuration version to backend systems.",
    method: "POST",
    path: "/v1/services/{serviceName}/rollouts",
    inputSchema: z.object({ serviceName, body: rolloutSchema, ...standardQuery }).strict(),
    handler: (input, client) => client.createServiceRollout(input.serviceName, input.body, queryOf(input)),
  }),
  defineTool({
    name: "services_rollouts_get",
    description: "Gets a single configuration rollout.",
    method: "GET",
    path: "/v1/services/{serviceName}/rollouts/{rolloutId}",
    inputSchema: z.object({ serviceName, rolloutId, ...standardQuery }).strict(),
    handler: (input, client) => client.getServiceRollout(input.serviceName, input.rolloutId, queryOf(input)),
  }),
  defineTool({
    name: "services_generate_config_report",
    description: "Generates a change report comparing two service configurations.",
    method: "POST",
    path: "/v1/services:generateConfigReport",
    inputSchema: z.object({ body: generateConfigReportSchema, ...standardQuery }).strict(),
    handler: (input, client) => client.generateConfigReport(input.body, queryOf(input)),
  }),
  defineTool({
    name: "consumers_get_iam_policy",
    description: "Gets the IAM access control policy for a resource.",
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z.object({ resource: resourceName, body: getIamPolicySchema.optional(), ...standardQuery }).strict(),
    handler: (input, client) => client.getIamPolicy(input.resource, input.body ?? {}, queryOf(input)),
  }),
  defineTool({
    name: "consumers_set_iam_policy",
    description: "Replaces the IAM access control policy for a resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z.object({ resource: resourceName, body: setIamPolicySchema, ...standardQuery }).strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body, queryOf(input)),
  }),
  defineTool({
    name: "consumers_test_iam_permissions",
    description: "Returns the subset of requested permissions the caller holds on a resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z.object({ resource: resourceName, body: testIamPermissionsSchema, ...standardQuery }).strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body, queryOf(input)),
  }),
];

/** Convenience index of tools by name. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ServiceManagementClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
