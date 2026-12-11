import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Application,
  type ClientOptions,
  type PageParams,
  type Service,
  type ServiceProjectAttachment,
  type Workload,
} from "./client";
import { checkBounds } from "./hardening";
import { findPoisonKey } from "./safety";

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

/** Semantic MCP server exposing every operation of the App Hub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-apphub-v1alpha-openapi";
const SERVER_VERSION = "0.0.1";

/** Maximum nesting depth accepted by the free-form JSON schema. */
export const MAX_SCHEMA_DEPTH = 8;
/** Maximum node count accepted by the free-form JSON schema. */
export const MAX_SCHEMA_NODES = 2_000;
/** Maximum length of a resource name accepted by a tool schema. */
export const MAX_RESOURCE_NAME = 1_024;
/** Maximum length of a free-text query parameter. */
export const MAX_QUERY_TEXT = 4_096;
/** Maximum number of entries in a list parameter. */
export const MAX_LIST_ITEMS = 256;

const zResourceName = z.string().min(1).max(MAX_RESOURCE_NAME);

/**
 * Free-form JSON object with bounded size, bounded depth and a refusal of
 * prototype-polluting keys. The checks run on the RAW value before Zod turns it
 * into a record, because rebuilding a record would silently drop `__proto__`.
 */
const zJson = z
  .unknown()
  .superRefine((value, ctx) => {
    if (value === undefined) {
      return;
    }
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Expected a JSON object" });
      return;
    }
    if (findPoisonKey(value) !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Prototype-polluting key rejected" });
      return;
    }
    try {
      checkBounds(value, MAX_SCHEMA_DEPTH, MAX_SCHEMA_NODES);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Payload out of bounds",
      });
    }
  })
  .transform((value) => value as Record<string, unknown>);

const zPage = {
  filter: z.string().max(MAX_QUERY_TEXT).optional().describe("Filter expression (AIP-160)"),
  orderBy: z.string().max(MAX_QUERY_TEXT).optional().describe("Hint for how to order the results"),
  pageSize: z.number().int().nonnegative().max(1_000).optional().describe("Maximum number of results to return"),
  pageToken: z.string().max(MAX_QUERY_TEXT).optional().describe("Token identifying the page of results to return"),
};

const zNameOnly = z
  .object({
    name: zResourceName.describe("Resource name, e.g. projects/p/locations/global/serviceProjectAttachments/s"),
  })
  .strict();

const zParentOnly = z
  .object({
    parent: zResourceName.describe("Parent resource, e.g. projects/p/locations/us-east1"),
  })
  .strict();

const zListByName = z.object({ name: zResourceName.describe("Resource that owns the collection"), ...zPage }).strict();
const zListByParent = z.object({ parent: zResourceName.describe("Parent resource"), ...zPage }).strict();

const zDelete = z
  .object({
    name: zResourceName.describe("Resource name of the service project attachment to delete"),
    requestId: z.string().max(MAX_QUERY_TEXT).optional().describe("Idempotency token (UUID) for the request"),
  })
  .strict();

const zAttributes = zJson.optional().describe("Consumer provided attributes");

const zWorkload = z
  .object({
    name: z.string().max(MAX_RESOURCE_NAME).optional(),
    displayName: z.string().max(MAX_QUERY_TEXT).optional(),
    description: z.string().max(MAX_QUERY_TEXT).optional(),
    discoveredWorkload: z.string().max(MAX_RESOURCE_NAME).optional(),
    attributes: zAttributes,
    state: z.string().max(64).optional(),
    uid: z.string().max(128).optional(),
    createTime: z.string().max(64).optional(),
    updateTime: z.string().max(64).optional(),
    workloadReference: zJson.optional(),
    workloadProperties: zJson.optional(),
  })
  .strict();

const zApplication = z
  .object({
    name: z.string().max(MAX_RESOURCE_NAME).optional(),
    displayName: z.string().max(MAX_QUERY_TEXT).optional(),
    description: z.string().max(MAX_QUERY_TEXT).optional(),
    scope: zJson.optional(),
    attributes: zAttributes,
    state: z.string().max(64).optional(),
    uid: z.string().max(128).optional(),
    createTime: z.string().max(64).optional(),
    updateTime: z.string().max(64).optional(),
  })
  .strict();

const zService = z
  .object({
    name: z.string().max(MAX_RESOURCE_NAME).optional(),
    displayName: z.string().max(MAX_QUERY_TEXT).optional(),
    description: z.string().max(MAX_QUERY_TEXT).optional(),
    discoveredService: z.string().max(MAX_RESOURCE_NAME).optional(),
    serviceReference: zJson.optional(),
    serviceProperties: zJson.optional(),
    attributes: zAttributes,
    state: z.string().max(64).optional(),
    uid: z.string().max(128).optional(),
    createTime: z.string().max(64).optional(),
    updateTime: z.string().max(64).optional(),
  })
  .strict();

const zServiceProjectAttachment = z
  .object({
    name: z.string().max(MAX_RESOURCE_NAME).optional(),
    serviceProject: z.string().max(MAX_RESOURCE_NAME).optional(),
    state: z.string().max(64).optional(),
    uid: z.string().max(128).optional(),
    createTime: z.string().max(64).optional(),
  })
  .strict();

const zPolicy = z
  .object({
    version: z.number().int().min(0).max(1_000).optional(),
    bindings: z.array(zJson).max(MAX_LIST_ITEMS).optional(),
    auditConfigs: z.array(zJson).max(MAX_LIST_ITEMS).optional(),
    etag: z.string().max(MAX_QUERY_TEXT).optional(),
  })
  .strict();

const zPatchWorkload = z
  .object({
    name: zResourceName.describe("Resource name of the workload"),
    requestId: z.string().max(MAX_QUERY_TEXT).optional().describe("Idempotency token (UUID) for the request"),
    updateMask: z.string().max(MAX_QUERY_TEXT).optional().describe("Comma separated field mask of the fields to overwrite"),
    workload: zWorkload.describe("Workload resource to apply"),
  })
  .strict();

const zCancelOperation = z
  .object({
    name: zResourceName.describe("Resource name of the operation to cancel"),
  })
  .strict();

const zDetach = z
  .object({
    name: zResourceName.describe("Host or service project resource name"),
  })
  .strict();

const zCreateApplication = z
  .object({
    parent: zResourceName,
    applicationId: z.string().max(MAX_RESOURCE_NAME).optional().describe("Required application identifier"),
    requestId: z.string().max(MAX_QUERY_TEXT).optional(),
    application: zApplication,
  })
  .strict();

const zCreateServiceProjectAttachment = z
  .object({
    parent: zResourceName,
    serviceProjectAttachmentId: z.string().max(MAX_RESOURCE_NAME).optional().describe("Required attachment identifier"),
    requestId: z.string().max(MAX_QUERY_TEXT).optional(),
    serviceProjectAttachment: zServiceProjectAttachment,
  })
  .strict();

const zCreateService = z
  .object({
    parent: zResourceName,
    serviceId: z.string().max(MAX_RESOURCE_NAME).optional().describe("Required service identifier"),
    requestId: z.string().max(MAX_QUERY_TEXT).optional(),
    service: zService,
  })
  .strict();

const zCreateWorkload = z
  .object({
    parent: zResourceName,
    workloadId: z.string().max(MAX_RESOURCE_NAME).optional().describe("Required workload identifier"),
    requestId: z.string().max(MAX_QUERY_TEXT).optional(),
    workload: zWorkload,
  })
  .strict();

const zGetIamPolicy = z
  .object({
    resource: zResourceName,
    requestedPolicyVersion: z.number().int().min(0).max(64).optional().describe("Maximum policy version used to format the policy"),
  })
  .strict();

const zSetIamPolicy = z
  .object({
    resource: zResourceName,
    policy: zPolicy,
    updateMask: z.string().max(MAX_QUERY_TEXT).optional(),
  })
  .strict();

const zTestIamPermissions = z
  .object({
    resource: zResourceName,
    permissions: z.array(z.string().min(1).max(256)).min(1).max(MAX_LIST_ITEMS).describe("Permissions to check for the resource"),
  })
  .strict();

/** Maximum length of an error message echoed back through an MCP result. */
const MAX_ERROR_TEXT = 512;

const SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /(access_token|api_key|apikey|token|password|secret)=([^&\s"']+)/gi,
];

/** Strip credential material from a message before it leaves the process. */
function redactText(text: string): string {
  let output = text;
  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern, (match: string, name?: string): string =>
      name === undefined ? "Bearer [REDACTED]" : `${name}=[REDACTED]`
    );
  }
  return output;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text }] };
}

/** Build an error result that never echoes credentials or oversized messages. */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactText(raw).slice(0, MAX_ERROR_TEXT);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      content: [{ type: "text", text: `Invalid input: ${parsed.error.issues[0]?.message ?? "schema mismatch"}` }],
      isError: true,
    };
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function pageQuery(parsed: z.infer<typeof zListByParent> | z.infer<typeof zListByName>): PageParams {
  return {
    filter: parsed.filter,
    orderBy: parsed.orderBy,
    pageSize: parsed.pageSize,
    pageToken: parsed.pageToken,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_service_project_attachment",
      description: "Deletes a service project attached to the host project (DELETE /v1alpha/{name}).",
      method: "DELETE",
      path: "/v1alpha/{name}",
      operationId: "apphub.projects.locations.serviceProjectAttachments.delete",
      inputSchema: zDelete,
      handler: (input) =>
        run(zDelete, input, async (p) => client.deleteServiceProjectAttachment(p.name, { requestId: p.requestId })),
    },
    {
      name: "get_service_project_attachment",
      description: "Gets a service project attached to the host project (GET /v1alpha/{name}).",
      method: "GET",
      path: "/v1alpha/{name}",
      operationId: "apphub.projects.locations.serviceProjectAttachments.get",
      inputSchema: zNameOnly,
      handler: (input) => run(zNameOnly, input, async (p) => client.getServiceProjectAttachment(p.name)),
    },
    {
      name: "patch_workload",
      description: "Updates a Workload in an Application (PATCH /v1alpha/{name}).",
      method: "PATCH",
      path: "/v1alpha/{name}",
      operationId: "apphub.projects.locations.applications.workloads.patch",
      inputSchema: zPatchWorkload,
      handler: (input) =>
        run(zPatchWorkload, input, async (p) =>
          client.patchWorkload(p.name, p.workload as Workload, { requestId: p.requestId, updateMask: p.updateMask })
        ),
    },
    {
      name: "list_locations",
      description: "Lists information about the supported locations for this service (GET /v1alpha/{name}/locations).",
      method: "GET",
      path: "/v1alpha/{name}/locations",
      operationId: "apphub.projects.locations.list",
      inputSchema: zListByName,
      handler: (input) => run(zListByName, input, async (p) => client.listLocations(p.name, pageQuery(p))),
    },
    {
      name: "list_operations",
      description: "Lists operations that match the specified filter (GET /v1alpha/{name}/operations).",
      method: "GET",
      path: "/v1alpha/{name}/operations",
      operationId: "apphub.projects.locations.operations.list",
      inputSchema: zListByName,
      handler: (input) => run(zListByName, input, async (p) => client.listOperations(p.name, pageQuery(p))),
    },
    {
      name: "cancel_operation",
      description: "Starts asynchronous cancellation on a long-running operation (POST /v1alpha/{name}:cancel).",
      method: "POST",
      path: "/v1alpha/{name}:cancel",
      operationId: "apphub.projects.locations.operations.cancel",
      inputSchema: zCancelOperation,
      handler: (input) => run(zCancelOperation, input, async (p) => client.cancelOperation(p.name, {})),
    },
    {
      name: "detach_service_project_attachment",
      description: "Detaches a service project from a host project (POST /v1alpha/{name}:detachServiceProjectAttachment).",
      method: "POST",
      path: "/v1alpha/{name}:detachServiceProjectAttachment",
      operationId: "apphub.projects.locations.detachServiceProjectAttachment",
      inputSchema: zDetach,
      handler: (input) => run(zDetach, input, async (p) => client.detachServiceProjectAttachment(p.name, {})),
    },
    {
      name: "lookup_service_project_attachment",
      description: "Looks up a service project attachment (GET /v1alpha/{name}:lookupServiceProjectAttachment).",
      method: "GET",
      path: "/v1alpha/{name}:lookupServiceProjectAttachment",
      operationId: "apphub.projects.locations.lookupServiceProjectAttachment",
      inputSchema: zNameOnly,
      handler: (input) => run(zNameOnly, input, async (p) => client.lookupServiceProjectAttachment(p.name)),
    },
    {
      name: "list_applications",
      description: "Lists Applications in a host project and location (GET /v1alpha/{parent}/applications).",
      method: "GET",
      path: "/v1alpha/{parent}/applications",
      operationId: "apphub.projects.locations.applications.list",
      inputSchema: zListByParent,
      handler: (input) => run(zListByParent, input, async (p) => client.listApplications(p.parent, pageQuery(p))),
    },
    {
      name: "create_application",
      description: "Creates an Application in a host project and location (POST /v1alpha/{parent}/applications).",
      method: "POST",
      path: "/v1alpha/{parent}/applications",
      operationId: "apphub.projects.locations.applications.create",
      inputSchema: zCreateApplication,
      handler: (input) =>
        run(zCreateApplication, input, async (p) =>
          client.createApplication(
            p.parent,
            p.application as Application,
            { applicationId: p.applicationId, requestId: p.requestId }
          )
        ),
    },
    {
      name: "list_discovered_services",
      description: "Lists discovered services in a host project and location (GET /v1alpha/{parent}/discoveredServices).",
      method: "GET",
      path: "/v1alpha/{parent}/discoveredServices",
      operationId: "apphub.projects.locations.discoveredServices.list",
      inputSchema: zListByParent,
      handler: (input) => run(zListByParent, input, async (p) => client.listDiscoveredServices(p.parent, pageQuery(p))),
    },
    {
      name: "find_unregistered_services",
      description: "Finds unregistered services in a host project and location (GET /v1alpha/{parent}/discoveredServices:findUnregistered).",
      method: "GET",
      path: "/v1alpha/{parent}/discoveredServices:findUnregistered",
      operationId: "apphub.projects.locations.discoveredServices.findUnregistered",
      inputSchema: zListByParent,
      handler: (input) => run(zListByParent, input, async (p) => client.findUnregisteredServices(p.parent, pageQuery(p))),
    },
    {
      name: "list_discovered_workloads",
      description: "Lists discovered workloads in a host project and location (GET /v1alpha/{parent}/discoveredWorkloads).",
      method: "GET",
      path: "/v1alpha/{parent}/discoveredWorkloads",
      operationId: "apphub.projects.locations.discoveredWorkloads.list",
      inputSchema: zListByParent,
      handler: (input) => run(zListByParent, input, async (p) => client.listDiscoveredWorkloads(p.parent, pageQuery(p))),
    },
    {
      name: "find_unregistered_workloads",
      description: "Finds unregistered workloads in a host project and location (GET /v1alpha/{parent}/discoveredWorkloads:findUnregistered).",
      method: "GET",
      path: "/v1alpha/{parent}/discoveredWorkloads:findUnregistered",
      operationId: "apphub.projects.locations.discoveredWorkloads.findUnregistered",
      inputSchema: zListByParent,
      handler: (input) => run(zListByParent, input, async (p) => client.findUnregisteredWorkloads(p.parent, pageQuery(p))),
    },
    {
      name: "list_service_project_attachments",
      description: "Lists service projects attached to the host project (GET /v1alpha/{parent}/serviceProjectAttachments).",
      method: "GET",
      path: "/v1alpha/{parent}/serviceProjectAttachments",
      operationId: "apphub.projects.locations.serviceProjectAttachments.list",
      inputSchema: zListByParent,
      handler: (input) =>
        run(zListByParent, input, async (p) => client.listServiceProjectAttachments(p.parent, pageQuery(p))),
    },
    {
      name: "create_service_project_attachment",
      description: "Attaches a service project to the host project (POST /v1alpha/{parent}/serviceProjectAttachments).",
      method: "POST",
      path: "/v1alpha/{parent}/serviceProjectAttachments",
      operationId: "apphub.projects.locations.serviceProjectAttachments.create",
      inputSchema: zCreateServiceProjectAttachment,
      handler: (input) =>
        run(zCreateServiceProjectAttachment, input, async (p) =>
          client.createServiceProjectAttachment(
            p.parent,
            p.serviceProjectAttachment as ServiceProjectAttachment,
            { serviceProjectAttachmentId: p.serviceProjectAttachmentId, requestId: p.requestId }
          )
        ),
    },
    {
      name: "list_services",
      description: "Lists Services in an Application (GET /v1alpha/{parent}/services).",
      method: "GET",
      path: "/v1alpha/{parent}/services",
      operationId: "apphub.projects.locations.applications.services.list",
      inputSchema: zListByParent,
      handler: (input) => run(zListByParent, input, async (p) => client.listServices(p.parent, pageQuery(p))),
    },
    {
      name: "create_service",
      description: "Creates a Service in an Application (POST /v1alpha/{parent}/services).",
      method: "POST",
      path: "/v1alpha/{parent}/services",
      operationId: "apphub.projects.locations.applications.services.create",
      inputSchema: zCreateService,
      handler: (input) =>
        run(zCreateService, input, async (p) =>
          client.createService(p.parent, p.service as Service, { serviceId: p.serviceId, requestId: p.requestId })
        ),
    },
    {
      name: "list_workloads",
      description: "Lists Workloads in an Application (GET /v1alpha/{parent}/workloads).",
      method: "GET",
      path: "/v1alpha/{parent}/workloads",
      operationId: "apphub.projects.locations.applications.workloads.list",
      inputSchema: zListByParent,
      handler: (input) => run(zListByParent, input, async (p) => client.listWorkloads(p.parent, pageQuery(p))),
    },
    {
      name: "create_workload",
      description: "Creates a Workload in an Application (POST /v1alpha/{parent}/workloads).",
      method: "POST",
      path: "/v1alpha/{parent}/workloads",
      operationId: "apphub.projects.locations.applications.workloads.create",
      inputSchema: zCreateWorkload,
      handler: (input) =>
        run(zCreateWorkload, input, async (p) =>
          client.createWorkload(p.parent, p.workload as Workload, {
            workloadId: p.workloadId,
            requestId: p.requestId,
          })
        ),
    },
    {
      name: "get_iam_policy",
      description: "Gets the access control policy for a resource (GET /v1alpha/{resource}:getIamPolicy).",
      method: "GET",
      path: "/v1alpha/{resource}:getIamPolicy",
      operationId: "apphub.projects.locations.applications.getIamPolicy",
      inputSchema: zGetIamPolicy,
      handler: (input) =>
        run(zGetIamPolicy, input, async (p) =>
          client.getIamPolicy(p.resource, { "options.requestedPolicyVersion": p.requestedPolicyVersion })
        ),
    },
    {
      name: "set_iam_policy",
      description: "Sets the access control policy on a resource (POST /v1alpha/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1alpha/{resource}:setIamPolicy",
      operationId: "apphub.projects.locations.applications.setIamPolicy",
      inputSchema: zSetIamPolicy,
      handler: (input) =>
        run(zSetIamPolicy, input, async (p) =>
          client.setIamPolicy(p.resource, { policy: p.policy, updateMask: p.updateMask })
        ),
    },
    {
      name: "test_iam_permissions",
      description: "Returns permissions that a caller has on a resource (POST /v1alpha/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1alpha/{resource}:testIamPermissions",
      operationId: "apphub.projects.locations.applications.testIamPermissions",
      inputSchema: zTestIamPermissions,
      handler: (input) =>
        run(zTestIamPermissions, input, async (p) =>
          client.testIamPermissions(p.resource, { permissions: p.permissions })
        ),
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
