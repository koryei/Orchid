/**
 * Semantic MCP server for the Google Cloud App Hub API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { AppHubClient } from "./client";
import { AppHubClient as AppHubClientImpl } from "./client";
import { MCP_JSON_LIMITS, assertSafeJson } from "./security";

/** Upper bound for free-form query strings. */
const MAX_TEXT = 8192;

/** Upper bound for a single path parameter. */
const MAX_PATH_PARAM = 2048;

/** Upper bound for an array element count in an untrusted payload. */
const MAX_ARRAY = 500;

function hasNoCrlf(value: string): boolean {
  return !/[\r\n]/.test(value);
}

/** Bounded, CRLF-free free-form text. */
const safeText = z.string().max(MAX_TEXT).refine(hasNoCrlf, "must not contain CRLF");

/** Optional bounded text. */
const optionalText = safeText.optional();

/** A single resource-name path parameter. */
const pathParam = z.string().min(1).max(MAX_PATH_PARAM).refine(hasNoCrlf, "must not contain CRLF");

/** Query parameters accepted by every App Hub operation. */
const commonQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional(),
  access_token: optionalText,
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: optionalText,
  fields: optionalText,
  key: optionalText,
  oauth_token: optionalText,
  prettyPrint: z.boolean().optional(),
  quotaUser: optionalText,
  upload_protocol: optionalText,
  uploadType: optionalText,
};

/** Standard list paging parameters. */
const pagingShape = {
  pageSize: z.number().int().positive().max(1000).optional(),
  pageToken: optionalText,
};

/** Optional request id used for idempotent retries. */
const requestIdSchema = z.string().max(64).uuid().optional();

/** Contact information of stakeholders. */
export const contactInfoSchema = z
  .object({
    displayName: z.string().max(63).optional(),
    email: z.string().min(1).max(320),
  })
  .strict();

/** Consumer provided attributes. */
export const attributesSchema = z
  .object({
    criticality: z
      .object({ type: z.enum(["TYPE_UNSPECIFIED", "MISSION_CRITICAL", "HIGH", "MEDIUM", "LOW"]).optional() })
      .strict()
      .optional(),
    environment: z
      .object({ type: z.enum(["TYPE_UNSPECIFIED", "PRODUCTION", "STAGING", "TEST", "DEVELOPMENT"]).optional() })
      .strict()
      .optional(),
    developerOwners: z.array(contactInfoSchema).max(MAX_ARRAY).optional(),
    operatorOwners: z.array(contactInfoSchema).max(MAX_ARRAY).optional(),
    businessOwners: z.array(contactInfoSchema).max(MAX_ARRAY).optional(),
  })
  .strict();

/** Governance boundary for App Hub entities. */
export const applicationSchema = z
  .object({
    name: z.string().max(MAX_TEXT).optional(),
    displayName: z.string().max(63).optional(),
    description: z.string().max(2048).optional(),
    attributes: attributesSchema.optional(),
    scope: z.object({ type: z.enum(["TYPE_UNSPECIFIED", "REGIONAL"]).optional() }).strict().optional(),
    state: z.enum(["STATE_UNSPECIFIED", "CREATING", "ACTIVE", "DELETING"]).optional(),
    uid: z.string().max(MAX_TEXT).optional(),
    createTime: z.string().max(64).optional(),
    updateTime: z.string().max(64).optional(),
  })
  .strict();

/** App Hub data model for a Service. */
export const serviceSchema = z
  .object({
    name: z.string().max(MAX_TEXT).optional(),
    displayName: z.string().max(63).optional(),
    description: z.string().max(2048).optional(),
    attributes: attributesSchema.optional(),
    discoveredService: z.string().max(MAX_TEXT).optional(),
    serviceProperties: z
      .object({
        gcpProject: z.string().max(MAX_TEXT).optional(),
        location: z.string().max(256).optional(),
        zone: z.string().max(256).optional(),
      })
      .strict()
      .optional(),
    serviceReference: z.object({ uri: z.string().max(MAX_TEXT).optional() }).strict().optional(),
    state: z.enum(["STATE_UNSPECIFIED", "CREATING", "ACTIVE", "DELETING", "DETACHED"]).optional(),
    uid: z.string().max(MAX_TEXT).optional(),
    createTime: z.string().max(64).optional(),
    updateTime: z.string().max(64).optional(),
  })
  .strict();

/** App Hub data model for a Workload. */
export const workloadSchema = z
  .object({
    name: z.string().max(MAX_TEXT).optional(),
    displayName: z.string().max(63).optional(),
    description: z.string().max(2048).optional(),
    attributes: attributesSchema.optional(),
    discoveredWorkload: z.string().max(MAX_TEXT).optional(),
    workloadProperties: z
      .object({
        gcpProject: z.string().max(MAX_TEXT).optional(),
        location: z.string().max(256).optional(),
        zone: z.string().max(256).optional(),
      })
      .strict()
      .optional(),
    workloadReference: z.object({ uri: z.string().max(MAX_TEXT).optional() }).strict().optional(),
    state: z.enum(["STATE_UNSPECIFIED", "CREATING", "ACTIVE", "DELETING", "DETACHED"]).optional(),
    uid: z.string().max(MAX_TEXT).optional(),
    createTime: z.string().max(64).optional(),
    updateTime: z.string().max(64).optional(),
  })
  .strict();

/** Attachment from a service project to a host project. */
export const serviceProjectAttachmentSchema = z
  .object({
    name: z.string().max(MAX_TEXT).optional(),
    serviceProject: z.string().max(MAX_TEXT).optional(),
    state: z.enum(["STATE_UNSPECIFIED", "CREATING", "ACTIVE", "DELETING"]).optional(),
    uid: z.string().max(MAX_TEXT).optional(),
    createTime: z.string().max(64).optional(),
  })
  .strict();

/** An Identity and Access Management policy. */
export const policySchema = z
  .object({
    version: z.number().int().min(0).max(3).optional(),
    bindings: z
      .array(
        z
          .object({
            role: z.string().max(256).optional(),
            members: z.array(z.string().max(MAX_TEXT)).max(MAX_ARRAY).optional(),
            condition: z
              .object({
                expression: z.string().max(MAX_TEXT).optional(),
                title: z.string().max(256).optional(),
                description: z.string().max(MAX_TEXT).optional(),
                location: z.string().max(256).optional(),
              })
              .strict()
              .optional(),
          })
          .strict(),
      )
      .max(MAX_ARRAY)
      .optional(),
    auditConfigs: z
      .array(
        z
          .object({
            service: z.string().max(256).optional(),
            auditLogConfigs: z
              .array(
                z
                  .object({
                    logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
                    exemptedMembers: z.array(z.string().max(MAX_TEXT)).max(MAX_ARRAY).optional(),
                  })
                  .strict(),
              )
              .max(MAX_ARRAY)
              .optional(),
          })
          .strict(),
      )
      .max(MAX_ARRAY)
      .optional(),
    etag: z.string().max(256).optional(),
  })
  .strict();

/** Request message for `SetIamPolicy`. */
export const setIamPolicyRequestSchema = z
  .object({ policy: policySchema.optional(), updateMask: z.string().max(MAX_TEXT).optional() })
  .strict();

/** Request message for `TestIamPermissions`. */
export const testIamPermissionsRequestSchema = z
  .object({ permissions: z.array(z.string().max(256)).max(MAX_ARRAY).optional() })
  .strict();

/** Request message for `CancelOperation`. */
export const cancelOperationRequestSchema = z.object({}).strict();

/** Request message for `DetachServiceProjectAttachment`. */
export const detachServiceProjectAttachmentRequestSchema = z.object({}).strict();

/** Schema for tools that take no request body. */
export const emptyInputSchema = z.object({}).strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: AppHubClient, args: unknown) => Promise<unknown>;
}

const deleteServiceProjectAttachmentInput = z
  .object({ name: pathParam, requestId: requestIdSchema, ...commonQueryShape })
  .strict();

const getServiceProjectAttachmentInput = z
  .object({ name: pathParam, ...commonQueryShape })
  .strict();

const patchWorkloadInput = z
  .object({
    name: pathParam,
    requestId: requestIdSchema,
    updateMask: optionalText,
    workload: workloadSchema,
    ...commonQueryShape,
  })
  .strict();

const listLocationsInput = z
  .object({
    name: pathParam,
    filter: optionalText,
    ...pagingShape,
    ...commonQueryShape,
  })
  .strict();

const listOperationsInput = z
  .object({
    name: pathParam,
    filter: optionalText,
    ...pagingShape,
    ...commonQueryShape,
  })
  .strict();

const cancelOperationInput = z
  .object({ name: pathParam, body: cancelOperationRequestSchema.optional(), ...commonQueryShape })
  .strict();

const detachServiceProjectAttachmentInput = z
  .object({
    name: pathParam,
    body: detachServiceProjectAttachmentRequestSchema.optional(),
    ...commonQueryShape,
  })
  .strict();

const lookupServiceProjectAttachmentInput = z
  .object({ name: pathParam, ...commonQueryShape })
  .strict();

const listApplicationsInput = z
  .object({
    parent: pathParam,
    filter: optionalText,
    orderBy: optionalText,
    ...pagingShape,
    ...commonQueryShape,
  })
  .strict();

const createApplicationInput = z
  .object({
    parent: pathParam,
    applicationId: optionalText,
    requestId: requestIdSchema,
    application: applicationSchema,
    ...commonQueryShape,
  })
  .strict();

const listDiscoveredServicesInput = z
  .object({
    parent: pathParam,
    filter: optionalText,
    orderBy: optionalText,
    ...pagingShape,
    ...commonQueryShape,
  })
  .strict();

const listDiscoveredWorkloadsInput = z
  .object({
    parent: pathParam,
    filter: optionalText,
    orderBy: optionalText,
    ...pagingShape,
    ...commonQueryShape,
  })
  .strict();

const listServiceProjectAttachmentsInput = z
  .object({
    parent: pathParam,
    filter: optionalText,
    orderBy: optionalText,
    ...pagingShape,
    ...commonQueryShape,
  })
  .strict();

const createServiceProjectAttachmentInput = z
  .object({
    parent: pathParam,
    serviceProjectAttachmentId: optionalText,
    requestId: requestIdSchema,
    serviceProjectAttachment: serviceProjectAttachmentSchema,
    ...commonQueryShape,
  })
  .strict();

const listServicesInput = z
  .object({
    parent: pathParam,
    filter: optionalText,
    orderBy: optionalText,
    ...pagingShape,
    ...commonQueryShape,
  })
  .strict();

const createServiceInput = z
  .object({
    parent: pathParam,
    serviceId: optionalText,
    requestId: requestIdSchema,
    service: serviceSchema,
    ...commonQueryShape,
  })
  .strict();

const listWorkloadsInput = z
  .object({
    parent: pathParam,
    filter: optionalText,
    orderBy: optionalText,
    ...pagingShape,
    ...commonQueryShape,
  })
  .strict();

const createWorkloadInput = z
  .object({
    parent: pathParam,
    workloadId: optionalText,
    requestId: requestIdSchema,
    workload: workloadSchema,
    ...commonQueryShape,
  })
  .strict();

const getIamPolicyInput = z
  .object({
    resource: pathParam,
    "options.requestedPolicyVersion": z.number().int().min(0).max(3).optional(),
    ...commonQueryShape,
  })
  .strict();

const setIamPolicyInput = z
  .object({ resource: pathParam, body: setIamPolicyRequestSchema, ...commonQueryShape })
  .strict();

const testIamPermissionsInput = z
  .object({ resource: pathParam, body: testIamPermissionsRequestSchema, ...commonQueryShape })
  .strict();

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "delete_service_project_attachment",
    description: "Deletes a service project attached to the host project.",
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "apphub.projects.locations.serviceProjectAttachments.delete",
    inputSchema: deleteServiceProjectAttachmentInput,
    handler: async (client, args) => {
      const { name, ...query } = deleteServiceProjectAttachmentInput.parse(args);
      return client.deleteServiceProjectAttachment({ name, ...query });
    },
  },
  {
    name: "get_service_project_attachment",
    description: "Gets a service project attached to the host project.",
    method: "GET",
    path: "/v1/{name}",
    operationId: "apphub.projects.locations.serviceProjectAttachments.get",
    inputSchema: getServiceProjectAttachmentInput,
    handler: async (client, args) => {
      const { name, ...query } = getServiceProjectAttachmentInput.parse(args);
      return client.getServiceProjectAttachment({ name, ...query });
    },
  },
  {
    name: "patch_workload",
    description: "Updates a Workload in an Application using the supplied field mask.",
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "apphub.projects.locations.applications.workloads.patch",
    inputSchema: patchWorkloadInput,
    handler: async (client, args) => {
      const { name, workload, ...query } = patchWorkloadInput.parse(args);
      return client.patchWorkload({ name, ...query }, workload);
    },
  },
  {
    name: "list_locations",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v1/{name}/locations",
    operationId: "apphub.projects.locations.list",
    inputSchema: listLocationsInput,
    handler: async (client, args) => {
      const { name, ...query } = listLocationsInput.parse(args);
      return client.listLocations({ name, ...query });
    },
  },
  {
    name: "list_operations",
    description: "Lists operations that match the specified filter in the request.",
    method: "GET",
    path: "/v1/{name}/operations",
    operationId: "apphub.projects.locations.operations.list",
    inputSchema: listOperationsInput,
    handler: async (client, args) => {
      const { name, ...query } = listOperationsInput.parse(args);
      return client.listOperations({ name, ...query });
    },
  },
  {
    name: "cancel_operation",
    description: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "apphub.projects.locations.operations.cancel",
    inputSchema: cancelOperationInput,
    handler: async (client, args) => {
      const { name, body, ...query } = cancelOperationInput.parse(args);
      return client.cancelOperation({ name, ...query }, body ?? {});
    },
  },
  {
    name: "detach_service_project_attachment",
    description: "Detaches a service project from a host project.",
    method: "POST",
    path: "/v1/{name}:detachServiceProjectAttachment",
    operationId: "apphub.projects.locations.detachServiceProjectAttachment",
    inputSchema: detachServiceProjectAttachmentInput,
    handler: async (client, args) => {
      const { name, body, ...query } = detachServiceProjectAttachmentInput.parse(args);
      return client.detachServiceProjectAttachment({ name, ...query }, body ?? {});
    },
  },
  {
    name: "lookup_service_project_attachment",
    description: "Looks up a service project attachment from either a host or service project.",
    method: "GET",
    path: "/v1/{name}:lookupServiceProjectAttachment",
    operationId: "apphub.projects.locations.lookupServiceProjectAttachment",
    inputSchema: lookupServiceProjectAttachmentInput,
    handler: async (client, args) => {
      const { name, ...query } = lookupServiceProjectAttachmentInput.parse(args);
      return client.lookupServiceProjectAttachment({ name, ...query });
    },
  },
  {
    name: "list_applications",
    description: "Lists Applications in a host project and location.",
    method: "GET",
    path: "/v1/{parent}/applications",
    operationId: "apphub.projects.locations.applications.list",
    inputSchema: listApplicationsInput,
    handler: async (client, args) => {
      const { parent, ...query } = listApplicationsInput.parse(args);
      return client.listApplications({ parent, ...query });
    },
  },
  {
    name: "create_application",
    description: "Creates an Application in a host project and location.",
    method: "POST",
    path: "/v1/{parent}/applications",
    operationId: "apphub.projects.locations.applications.create",
    inputSchema: createApplicationInput,
    handler: async (client, args) => {
      const { parent, application, ...query } = createApplicationInput.parse(args);
      return client.createApplication({ parent, ...query }, application);
    },
  },
  {
    name: "list_discovered_services",
    description: "Lists discovered services that can be added to an application.",
    method: "GET",
    path: "/v1/{parent}/discoveredServices",
    operationId: "apphub.projects.locations.discoveredServices.list",
    inputSchema: listDiscoveredServicesInput,
    handler: async (client, args) => {
      const { parent, ...query } = listDiscoveredServicesInput.parse(args);
      return client.listDiscoveredServices({ parent, ...query });
    },
  },
  {
    name: "list_discovered_workloads",
    description: "Lists discovered workloads that can be added to an application.",
    method: "GET",
    path: "/v1/{parent}/discoveredWorkloads",
    operationId: "apphub.projects.locations.discoveredWorkloads.list",
    inputSchema: listDiscoveredWorkloadsInput,
    handler: async (client, args) => {
      const { parent, ...query } = listDiscoveredWorkloadsInput.parse(args);
      return client.listDiscoveredWorkloads({ parent, ...query });
    },
  },
  {
    name: "list_service_project_attachments",
    description: "Lists service projects attached to the host project.",
    method: "GET",
    path: "/v1/{parent}/serviceProjectAttachments",
    operationId: "apphub.projects.locations.serviceProjectAttachments.list",
    inputSchema: listServiceProjectAttachmentsInput,
    handler: async (client, args) => {
      const { parent, ...query } = listServiceProjectAttachmentsInput.parse(args);
      return client.listServiceProjectAttachments({ parent, ...query });
    },
  },
  {
    name: "create_service_project_attachment",
    description: "Attaches a service project to the host project.",
    method: "POST",
    path: "/v1/{parent}/serviceProjectAttachments",
    operationId: "apphub.projects.locations.serviceProjectAttachments.create",
    inputSchema: createServiceProjectAttachmentInput,
    handler: async (client, args) => {
      const { parent, serviceProjectAttachment, ...query } = createServiceProjectAttachmentInput.parse(args);
      return client.createServiceProjectAttachment({ parent, ...query }, serviceProjectAttachment);
    },
  },
  {
    name: "list_services",
    description: "Lists Services in an Application.",
    method: "GET",
    path: "/v1/{parent}/services",
    operationId: "apphub.projects.locations.applications.services.list",
    inputSchema: listServicesInput,
    handler: async (client, args) => {
      const { parent, ...query } = listServicesInput.parse(args);
      return client.listServices({ parent, ...query });
    },
  },
  {
    name: "create_service",
    description: "Creates a Service in an Application.",
    method: "POST",
    path: "/v1/{parent}/services",
    operationId: "apphub.projects.locations.applications.services.create",
    inputSchema: createServiceInput,
    handler: async (client, args) => {
      const { parent, service, ...query } = createServiceInput.parse(args);
      return client.createService({ parent, ...query }, service);
    },
  },
  {
    name: "list_workloads",
    description: "Lists Workloads in an Application.",
    method: "GET",
    path: "/v1/{parent}/workloads",
    operationId: "apphub.projects.locations.applications.workloads.list",
    inputSchema: listWorkloadsInput,
    handler: async (client, args) => {
      const { parent, ...query } = listWorkloadsInput.parse(args);
      return client.listWorkloads({ parent, ...query });
    },
  },
  {
    name: "create_workload",
    description: "Creates a Workload in an Application.",
    method: "POST",
    path: "/v1/{parent}/workloads",
    operationId: "apphub.projects.locations.applications.workloads.create",
    inputSchema: createWorkloadInput,
    handler: async (client, args) => {
      const { parent, workload, ...query } = createWorkloadInput.parse(args);
      return client.createWorkload({ parent, ...query }, workload);
    },
  },
  {
    name: "get_iam_policy",
    description: "Gets the access control policy for a resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "apphub.projects.locations.applications.getIamPolicy",
    inputSchema: getIamPolicyInput,
    handler: async (client, args) => {
      const { resource, ...query } = getIamPolicyInput.parse(args);
      return client.getIamPolicy({ resource, ...query });
    },
  },
  {
    name: "set_iam_policy",
    description: "Sets the access control policy on the specified resource, replacing any existing policy.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "apphub.projects.locations.applications.setIamPolicy",
    inputSchema: setIamPolicyInput,
    handler: async (client, args) => {
      const { resource, body, ...query } = setIamPolicyInput.parse(args);
      return client.setIamPolicy({ resource, ...query }, body);
    },
  },
  {
    name: "test_iam_permissions",
    description: "Returns permissions that a caller has on the specified resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "apphub.projects.locations.applications.testIamPermissions",
    inputSchema: testIamPermissionsInput,
    handler: async (client, args) => {
      const { resource, body, ...query } = testIamPermissionsInput.parse(args);
      return client.testIamPermissions({ resource, ...query }, body);
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/**
 * Validate tool arguments and run the matching handler.
 *
 * Arguments are first scanned for prototype-pollution keys and
 * denial-of-service shapes, then validated by the tool's strict Zod schema.
 */
export async function callTool(client: AppHubClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  assertSafeJson(args, MCP_JSON_LIMITS);
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: AppHubClient = new AppHubClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
