/**
 * Semantic MCP (Model Context Protocol) server surface for the Looker
 * (Google Cloud core) API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link LookerClient}.
 */
import { z } from "zod";
import { LookerClient } from "./client";
import type { Instance, SetIamPolicyRequest, TestIamPermissionsRequest } from "./client";

/** A single MCP tool exposing one Looker operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: LookerClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: LookerClient) => Promise<unknown>;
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
    handler: (args: unknown, client: LookerClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/** A Google resource name such as `projects/p/locations/l/instances/i`. */
const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .refine((value) => !value.includes("..") && !value.includes("\\") && !value.includes("%"), {
    message: "Resource name must not contain traversal, backslash or percent escapes",
  })
  .describe("Google resource name, e.g. projects/my-project/locations/us/instances/my-instance");

/** The 11 global query parameters shared by every operation. */
const globalParams = {
  "$.xgafv": z.enum(["1", "2"]).optional(),
  access_token: z.string().optional(),
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: z.string().optional(),
  fields: z.string().optional(),
  key: z.string().optional(),
  oauth_token: z.string().optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().max(40).optional(),
  upload_protocol: z.string().optional(),
  uploadType: z.string().optional(),
};

const dateSchema = z
  .object({ year: z.number().int().optional(), month: z.number().int().optional(), day: z.number().int().optional() })
  .strict();

const timeOfDaySchema = z
  .object({
    hours: z.number().int().optional(),
    minutes: z.number().int().optional(),
    seconds: z.number().int().optional(),
    nanos: z.number().int().optional(),
  })
  .strict();

const instanceSchema: z.ZodType<Instance> = z
  .object({
    name: z.string().optional(),
    platformEdition: z
      .enum([
        "PLATFORM_EDITION_UNSPECIFIED",
        "LOOKER_CORE_TRIAL",
        "LOOKER_CORE_STANDARD",
        "LOOKER_CORE_STANDARD_ANNUAL",
        "LOOKER_CORE_ENTERPRISE_ANNUAL",
        "LOOKER_CORE_EMBED_ANNUAL",
      ])
      .optional(),
    publicIpEnabled: z.boolean().optional(),
    privateIpEnabled: z.boolean().optional(),
    pscEnabled: z.boolean().optional(),
    consumerNetwork: z.string().optional(),
    reservedRange: z.string().optional(),
    adminSettings: z.object({ allowedEmailDomains: z.array(z.string()).optional() }).optional(),
    customDomain: z
      .object({
        domain: z.string().optional(),
        state: z
          .enum([
            "CUSTOM_DOMAIN_STATE_UNSPECIFIED",
            "UNVERIFIED",
            "VERIFIED",
            "MODIFYING",
            "AVAILABLE",
            "UNAVAILABLE",
            "UNKNOWN",
          ])
          .optional(),
      })
      .optional(),
    denyMaintenancePeriod: z
      .object({ startDate: dateSchema.optional(), endDate: dateSchema.optional(), time: timeOfDaySchema.optional() })
      .optional(),
    maintenanceWindow: z
      .object({
        dayOfWeek: z
          .enum([
            "DAY_OF_WEEK_UNSPECIFIED",
            "MONDAY",
            "TUESDAY",
            "WEDNESDAY",
            "THURSDAY",
            "FRIDAY",
            "SATURDAY",
            "SUNDAY",
          ])
          .optional(),
        startTime: timeOfDaySchema.optional(),
      })
      .optional(),
    maintenanceSchedule: z.object({ startTime: z.string().optional(), endTime: z.string().optional() }).optional(),
    oauthConfig: z.object({ clientId: z.string().optional(), clientSecret: z.string().optional() }).optional(),
    pscConfig: z
      .object({
        allowedVpcs: z.array(z.string()).optional(),
        serviceAttachments: z
          .array(
            z.object({
              localFqdn: z.string(),
              targetServiceAttachmentUri: z.string(),
            })
          )
          .optional(),
      })
      .optional(),
    userMetadata: z
      .object({
        additionalDeveloperUserCount: z.number().int().optional(),
        additionalStandardUserCount: z.number().int().optional(),
        additionalViewerUserCount: z.number().int().optional(),
      })
      .optional(),
  })
  .passthrough();

const exprSchema = z
  .object({
    expression: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    location: z.string().optional(),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional(),
    etag: z.string().optional(),
    bindings: z
      .array(z.object({ role: z.string().optional(), members: z.array(z.string()).optional(), condition: exprSchema.optional() }))
      .optional(),
    auditConfigs: z
      .array(
        z.object({
          service: z.string().optional(),
          auditLogConfigs: z
            .array(
              z.object({
                logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
                exemptedMembers: z.array(z.string()).optional(),
              })
            )
            .optional(),
        })
      )
      .optional(),
  })
  .strict();

const setIamPolicyBody: z.ZodType<SetIamPolicyRequest> = z
  .object({ policy: policySchema.optional(), updateMask: z.string().optional() })
  .strict();

const testIamPermissionsBody: z.ZodType<TestIamPermissionsRequest> = z
  .object({ permissions: z.array(z.string()).optional() })
  .strict();

const exportBody = z
  .object({ gcsUri: z.string().optional(), encryptionConfig: z.object({ kmsKeyName: z.string() }).optional() })
  .strict();

const importBody = z.object({ gcsUri: z.string().optional() }).strict();

const cancelBody = z.object({}).strict();

const restartBody = z.object({}).strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_operation",
    description: "Deletes a long-running operation; the client is no longer interested in its result.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, force: z.boolean().optional(), ...globalParams }).strict(),
    handler: (input, client) => client.deleteOperation(input.name, { force: input.force }),
  }),
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running operation so callers can poll its result.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, ...globalParams }).strict(),
    handler: (input, client) => client.getOperation(input.name),
  }),
  defineTool({
    name: "patch_instance",
    description: "Updates fields of a Looker instance using a field mask.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({ name: resourceName, updateMask: z.string().optional(), body: instanceSchema, ...globalParams })
      .strict(),
    handler: (input, client) => client.patchInstance(input.name, input.body, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "list_locations",
    description: "Lists the Google Cloud locations available for the Looker service.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z
      .object({
        name: resourceName,
        filter: z.string().optional(),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) =>
      client.listLocations(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "list_operations",
    description: "Lists long-running operations that match the given filter.",
    method: "GET",
    path: "/v1/{name}/operations",
    inputSchema: z
      .object({
        name: resourceName,
        filter: z.string().optional(),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) =>
      client.listOperations(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation of a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z.object({ name: resourceName, body: cancelBody.optional(), ...globalParams }).strict(),
    handler: (input, client) => client.cancelOperation(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "export_instance",
    description: "Exports the data of a Looker instance into a Cloud Storage folder.",
    method: "POST",
    path: "/v1/{name}:export",
    inputSchema: z.object({ name: resourceName, body: exportBody, ...globalParams }).strict(),
    handler: (input, client) => client.exportInstance(input.name, input.body),
  }),
  defineTool({
    name: "import_instance",
    description: "Imports Looker data from a Cloud Storage folder into an instance.",
    method: "POST",
    path: "/v1/{name}:import",
    inputSchema: z.object({ name: resourceName, body: importBody, ...globalParams }).strict(),
    handler: (input, client) => client.importInstance(input.name, input.body),
  }),
  defineTool({
    name: "restart_instance",
    description: "Restarts a Looker instance.",
    method: "POST",
    path: "/v1/{name}:restart",
    inputSchema: z.object({ name: resourceName, body: restartBody.optional(), ...globalParams }).strict(),
    handler: (input, client) => client.restartInstance(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "list_instances",
    description: "Lists Looker instances in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/instances",
    inputSchema: z
      .object({
        parent: resourceName,
        pageSize: z.number().int().positive().max(2048).optional(),
        pageToken: z.string().optional(),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => client.listInstances(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "create_instance",
    description: "Creates a new Looker instance in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/instances",
    inputSchema: z
      .object({ parent: resourceName, instanceId: z.string().optional(), body: instanceSchema, ...globalParams })
      .strict(),
    handler: (input, client) => client.createInstance(input.parent, input.body, { instanceId: input.instanceId }),
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the IAM access control policy for a resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        "options.requestedPolicyVersion": z.number().int().min(0).max(3).optional(),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) =>
      client.getIamPolicy(input.resource, {
        "options.requestedPolicyVersion": input["options.requestedPolicyVersion"],
      }),
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the IAM access control policy on a resource, replacing any existing policy.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z.object({ resource: resourceName, body: setIamPolicyBody, ...globalParams }).strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the permissions that a caller has on a resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z.object({ resource: resourceName, body: testIamPermissionsBody, ...globalParams }).strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: LookerClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
