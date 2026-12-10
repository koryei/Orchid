/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Access
 * Context Manager API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link AccessContextManagerClient}.
 */
import { z } from "zod";
import { AccessContextManagerClient } from "./client";
import type { GoogleSystemParameters } from "./client";

/** A single MCP tool exposing one Access Context Manager operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AccessContextManagerClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AccessContextManagerClient) => Promise<unknown>;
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
    handler: (args: unknown, client: AccessContextManagerClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

/** The shared Google header/query parameters accepted by every operation. */
const systemShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented responses"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket for server-side applications"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

type SystemFields = GoogleSystemParameters;

const nameParam = z
  .string()
  .min(1)
  .describe('Resource name, for example "organizations/256/gcpUserAccessBindings/b3-BhcX_Ud5N"');
const parentParam = z.string().min(1).describe('Parent resource, for example "accessPolicies/9522" or "organizations/256"');
const resourceParam = z
  .string()
  .min(1)
  .describe('Target resource for the IAM call, for example "accessPolicies/9522"');
const pageSize = z.number().int().positive().optional().describe("Maximum number of items to return");
const pageToken = z.string().optional().describe("Token from a previous list call");

const exprSchema = z
  .object({
    expression: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    location: z.string().optional(),
  })
  .strict();

const accessPolicySchema = z
  .object({
    name: z.string().optional().describe("Output only resource name"),
    parent: z.string().optional().describe('Required parent, for example "organizations/123"'),
    title: z.string().optional().describe("Human readable title"),
    scopes: z.array(z.string()).optional().describe("Scopes this policy can restrict"),
    etag: z.string().optional().describe("Output only opaque version identifier"),
  })
  .strict();

const conditionSchema = z
  .object({
    ipSubnetworks: z.array(z.string()).optional(),
    members: z.array(z.string()).optional(),
    negate: z.boolean().optional(),
    regions: z.array(z.string()).optional(),
    requiredAccessLevels: z.array(z.string()).optional(),
    devicePolicy: z.record(z.string(), z.unknown()).optional(),
    vpcNetworkSources: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .strict();

const accessLevelSchema = z
  .object({
    name: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    basic: z
      .object({
        combiningFunction: z.enum(["AND", "OR"]).optional(),
        conditions: z.array(conditionSchema).optional(),
      })
      .strict()
      .optional(),
    custom: z.object({ expr: exprSchema.optional() }).strict().optional(),
  })
  .strict();

const authorizedOrgsDescSchema = z
  .object({
    name: z.string().optional(),
    orgs: z.array(z.string()).optional(),
    assetType: z.enum(["ASSET_TYPE_UNSPECIFIED", "ASSET_TYPE_DEVICE", "ASSET_TYPE_CREDENTIAL_STRENGTH"]).optional(),
    authorizationType: z.enum(["AUTHORIZATION_TYPE_UNSPECIFIED", "AUTHORIZATION_TYPE_TRUST"]).optional(),
    authorizationDirection: z
      .enum(["AUTHORIZATION_DIRECTION_UNSPECIFIED", "AUTHORIZATION_DIRECTION_TO", "AUTHORIZATION_DIRECTION_FROM"])
      .optional(),
  })
  .strict();

const gcpUserAccessBindingSchema = z
  .object({
    name: z.string().optional(),
    groupKey: z.string().optional().describe("Immutable Google Group id"),
    accessLevels: z.array(z.string()).optional(),
    dryRunAccessLevels: z.array(z.string()).optional(),
  })
  .strict();

const servicePerimeterConfigSchema = z
  .object({
    resources: z.array(z.string()).optional(),
    accessLevels: z.array(z.string()).optional(),
    restrictedServices: z.array(z.string()).optional(),
    egressPolicies: z.array(z.record(z.string(), z.unknown())).optional(),
    ingressPolicies: z.array(z.record(z.string(), z.unknown())).optional(),
    vpcAccessibleServices: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const servicePerimeterSchema = z
  .object({
    name: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    perimeterType: z.enum(["PERIMETER_TYPE_REGULAR", "PERIMETER_TYPE_BRIDGE"]).optional(),
    status: servicePerimeterConfigSchema.optional(),
    spec: servicePerimeterConfigSchema.optional(),
    useExplicitDryRunSpec: z.boolean().optional(),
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

const policySchema = z
  .object({
    version: z.number().int().optional(),
    etag: z.string().optional(),
    bindings: z.array(bindingSchema).optional(),
    auditConfigs: z
      .array(z.object({ service: z.string().optional(), auditLogConfigs: z.array(auditLogConfigSchema).optional() }).strict())
      .optional(),
  })
  .strict();

const getIamPolicyBodySchema = z
  .object({ options: z.object({ requestedPolicyVersion: z.number().int().optional() }).strict().optional() })
  .strict();

const setIamPolicyBodySchema = z
  .object({ policy: policySchema.optional(), updateMask: z.string().optional() })
  .strict();

const testIamPermissionsBodySchema = z.object({ permissions: z.array(z.string()).optional() }).strict();

const cancelOperationBodySchema = z.object({}).strict();

const commitBodySchema = z.object({ etag: z.string().optional() }).strict();

const replaceAccessLevelsBodySchema = z
  .object({ accessLevels: z.array(accessLevelSchema).optional(), etag: z.string().optional() })
  .strict();

const replaceServicePerimetersBodySchema = z
  .object({ servicePerimeters: z.array(servicePerimeterSchema).optional(), etag: z.string().optional() })
  .strict();

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_access_policies",
    description: "Lists all access policies in an organization.",
    method: "GET",
    path: "/v1/accessPolicies",
    inputSchema: z
      .object({ ...systemShape, parent: z.string().optional().describe('Required container, for example "organizations/123"'), pageSize, pageToken })
      .strict(),
    handler: (input, client) => client.listAccessPolicies({ pageSize: input.pageSize, pageToken: input.pageToken, parent: input.parent }, input as SystemFields),
  }),
  defineTool({
    name: "create_access_policy",
    description: "Creates an access policy for an organization; fails when one already exists.",
    method: "POST",
    path: "/v1/accessPolicies",
    inputSchema: z.object({ ...systemShape, body: accessPolicySchema }).strict(),
    handler: (input, client) => client.createAccessPolicy(input.body, input as SystemFields),
  }),
  defineTool({
    name: "list_services",
    description: "Lists all VPC Service Controls supported services.",
    method: "GET",
    path: "/v1/services",
    inputSchema: z.object({ ...systemShape, pageSize, pageToken }).strict(),
    handler: (input, client) => client.listServices({ pageSize: input.pageSize, pageToken: input.pageToken }, input as SystemFields),
  }),
  defineTool({
    name: "get_service",
    description: "Returns a VPC Service Controls supported service by name.",
    method: "GET",
    path: "/v1/services/{name}",
    inputSchema: z
      .object({ ...systemShape, name: z.string().min(1).describe('Service name, for example "storage.googleapis.com"') })
      .strict(),
    handler: (input, client) => client.getService(input.name, input as SystemFields),
  }),
  defineTool({
    name: "delete_gcp_user_access_binding",
    description: "Deletes a GcpUserAccessBinding as a long-running operation.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ ...systemShape, name: nameParam }).strict(),
    handler: (input, client) => client.deleteGcpUserAccessBinding(input.name, input as SystemFields),
  }),
  defineTool({
    name: "get_gcp_user_access_binding",
    description: "Gets the GcpUserAccessBinding with the given name.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        ...systemShape,
        name: nameParam,
        filter: z.enum(["LEVEL_FORMAT_UNSPECIFIED", "AS_DEFINED", "CEL"]).optional().describe("Access level format filter"),
        pageSize,
        pageToken,
      })
      .strict(),
    handler: (input, client) =>
      client.getGcpUserAccessBinding(
        input.name,
        { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken },
        input as SystemFields
      ),
  }),
  defineTool({
    name: "patch_gcp_user_access_binding",
    description: "Updates a GcpUserAccessBinding as a long-running operation.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        ...systemShape,
        name: nameParam,
        updateMask: z.string().optional().describe('Fields to update, for example "access_levels"'),
        body: gcpUserAccessBindingSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.patchGcpUserAccessBinding(input.name, input.body, { updateMask: input.updateMask }, input as SystemFields),
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation of a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z.object({ ...systemShape, name: nameParam, body: cancelOperationBodySchema }).strict(),
    handler: (input, client) => client.cancelOperation(input.name, input.body, input as SystemFields),
  }),
  defineTool({
    name: "list_access_levels",
    description: "Lists all access levels for an access policy.",
    method: "GET",
    path: "/v1/{parent}/accessLevels",
    inputSchema: z
      .object({
        ...systemShape,
        parent: parentParam,
        accessLevelFormat: z.enum(["LEVEL_FORMAT_UNSPECIFIED", "AS_DEFINED", "CEL"]).optional(),
        pageSize,
        pageToken,
      })
      .strict(),
    handler: (input, client) =>
      client.listAccessLevels(
        input.parent,
        { accessLevelFormat: input.accessLevelFormat, pageSize: input.pageSize, pageToken: input.pageToken },
        input as SystemFields
      ),
  }),
  defineTool({
    name: "create_access_level",
    description: "Creates an access level inside an access policy.",
    method: "POST",
    path: "/v1/{parent}/accessLevels",
    inputSchema: z.object({ ...systemShape, parent: parentParam, body: accessLevelSchema }).strict(),
    handler: (input, client) => client.createAccessLevel(input.parent, input.body, input as SystemFields),
  }),
  defineTool({
    name: "replace_all_access_levels",
    description: "Atomically replaces every access level in an access policy.",
    method: "POST",
    path: "/v1/{parent}/accessLevels:replaceAll",
    inputSchema: z.object({ ...systemShape, parent: parentParam, body: replaceAccessLevelsBodySchema }).strict(),
    handler: (input, client) => client.replaceAllAccessLevels(input.parent, input.body, input as SystemFields),
  }),
  defineTool({
    name: "list_authorized_orgs_descs",
    description: "Lists all authorized orgs descs for an access policy.",
    method: "GET",
    path: "/v1/{parent}/authorizedOrgsDescs",
    inputSchema: z.object({ ...systemShape, parent: parentParam, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listAuthorizedOrgsDescs(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }, input as SystemFields),
  }),
  defineTool({
    name: "create_authorized_orgs_desc",
    description: "Creates an authorized orgs desc inside an access policy.",
    method: "POST",
    path: "/v1/{parent}/authorizedOrgsDescs",
    inputSchema: z.object({ ...systemShape, parent: parentParam, body: authorizedOrgsDescSchema }).strict(),
    handler: (input, client) => client.createAuthorizedOrgsDesc(input.parent, input.body, input as SystemFields),
  }),
  defineTool({
    name: "list_gcp_user_access_bindings",
    description: "Lists all GcpUserAccessBindings for a Google Cloud organization.",
    method: "GET",
    path: "/v1/{parent}/gcpUserAccessBindings",
    inputSchema: z.object({ ...systemShape, parent: parentParam, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listGcpUserAccessBindings(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }, input as SystemFields),
  }),
  defineTool({
    name: "create_gcp_user_access_binding",
    description: "Creates a GcpUserAccessBinding for an organization.",
    method: "POST",
    path: "/v1/{parent}/gcpUserAccessBindings",
    inputSchema: z.object({ ...systemShape, parent: parentParam, body: gcpUserAccessBindingSchema }).strict(),
    handler: (input, client) => client.createGcpUserAccessBinding(input.parent, input.body, input as SystemFields),
  }),
  defineTool({
    name: "list_service_perimeters",
    description: "Lists all service perimeters for an access policy.",
    method: "GET",
    path: "/v1/{parent}/servicePerimeters",
    inputSchema: z.object({ ...systemShape, parent: parentParam, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listServicePerimeters(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }, input as SystemFields),
  }),
  defineTool({
    name: "create_service_perimeter",
    description: "Creates a service perimeter inside an access policy.",
    method: "POST",
    path: "/v1/{parent}/servicePerimeters",
    inputSchema: z.object({ ...systemShape, parent: parentParam, body: servicePerimeterSchema }).strict(),
    handler: (input, client) => client.createServicePerimeter(input.parent, input.body, input as SystemFields),
  }),
  defineTool({
    name: "commit_service_perimeters",
    description: "Commits the dry-run specification of all service perimeters in an access policy.",
    method: "POST",
    path: "/v1/{parent}/servicePerimeters:commit",
    inputSchema: z.object({ ...systemShape, parent: parentParam, body: commitBodySchema }).strict(),
    handler: (input, client) => client.commitServicePerimeters(input.parent, input.body, input as SystemFields),
  }),
  defineTool({
    name: "replace_all_service_perimeters",
    description: "Atomically replaces every service perimeter in an access policy.",
    method: "POST",
    path: "/v1/{parent}/servicePerimeters:replaceAll",
    inputSchema: z.object({ ...systemShape, parent: parentParam, body: replaceServicePerimetersBodySchema }).strict(),
    handler: (input, client) => client.replaceAllServicePerimeters(input.parent, input.body, input as SystemFields),
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the IAM policy for the specified Access Context Manager resource.",
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z.object({ ...systemShape, resource: resourceParam, body: getIamPolicyBodySchema }).strict(),
    handler: (input, client) => client.getIamPolicy(input.resource, input.body, input as SystemFields),
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Replaces the IAM policy for the specified Access Context Manager resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z.object({ ...systemShape, resource: resourceParam, body: setIamPolicyBodySchema }).strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body, input as SystemFields),
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the IAM permissions the caller has on an Access Context Manager resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z.object({ ...systemShape, resource: resourceParam, body: testIamPermissionsBodySchema }).strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body, input as SystemFields),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AccessContextManagerClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
