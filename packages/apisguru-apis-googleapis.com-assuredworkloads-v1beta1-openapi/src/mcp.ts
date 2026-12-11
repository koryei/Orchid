/**
 * Semantic MCP server for the Google Assured Workloads API (v1beta1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Untrusted tool input is shape-bounded and prototype-sanitised before Zod
 * ever walks it.
 */
import { z } from "zod";
import {
  AssuredWorkloadsClient,
  SDK_ENDPOINTS,
  type AcknowledgeViolationRequest,
  type JsonObject,
  type RestrictAllowedResourcesRequest,
  type Workload,
} from "./client";
import { assertSafeInput, sanitizeJson } from "./security";

/** Upper bound on entries in a user supplied label map. */
const MAX_LABEL_ENTRIES = 100;

const resourceNameSchema = z
  .string()
  .min(1)
  .max(500)
  .describe(
    "Google API resource name, e.g. organizations/123/locations/us-east1/workloads/assured-workload-1."
  );

const etagSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Opaque etag of the workload; when provided it must match the server's etag.");

const updateMaskSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Comma-separated list of fields to update, e.g. displayName,labels.");

const filterSchema = z.string().min(1).max(1024).describe("Standard list filter expression.");

const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of results to return in one page.");

const pageTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("Page token returned by a previous call.");

const timestampSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("RFC 3339 timestamp, e.g. 2024-01-02T03:04:05Z.");

const labelMapSchema = z
  .record(z.string().max(256))
  .refine(
    (labels) => Object.keys(labels).length <= MAX_LABEL_ENTRIES,
    `at most ${MAX_LABEL_ENTRIES} labels are accepted`
  )
  .describe("Labels applied to the workload as a string map.");

const complianceRegimeSchema = z
  .enum([
    "COMPLIANCE_REGIME_UNSPECIFIED",
    "IL4",
    "CJIS",
    "FEDRAMP_HIGH",
    "FEDRAMP_MODERATE",
    "US_REGIONAL_ACCESS",
    "HIPAA",
    "HITRUST",
    "EU_REGIONS_AND_SUPPORT",
    "CA_REGIONS_AND_SUPPORT",
    "ITAR",
    "AU_REGIONS_AND_US_SUPPORT",
    "ASSURED_WORKLOADS_FOR_PARTNERS",
    "ISR_REGIONS",
    "ISR_REGIONS_AND_SUPPORT",
    "CA_PROTECTED_B",
    "IL5",
    "IL2",
    "JP_REGIONS_AND_SUPPORT",
  ])
  .describe("Compliance regime associated with the workload.");

const resourceSettingsSchema = z
  .object({
    resourceType: z
      .enum([
        "RESOURCE_TYPE_UNSPECIFIED",
        "CONSUMER_PROJECT",
        "CONSUMER_FOLDER",
        "ENCRYPTION_KEYS_PROJECT",
        "KEYRING",
      ])
      .optional()
      .describe("Type of the resource to create."),
    displayName: z
      .string()
      .max(256)
      .optional()
      .describe("User-assigned display name of the resource."),
    resourceId: z
      .string()
      .max(256)
      .optional()
      .describe("Resource identifier, e.g. a project id or keyring id."),
  })
  .describe("Custom settings for a resource created by the workload.");

const workloadSchema = z
  .object({
    name: z
      .string()
      .max(500)
      .optional()
      .describe("Resource name of an existing workload; read-only on create."),
    displayName: z
      .string()
      .min(4)
      .max(30)
      .optional()
      .describe("User-assigned display name, 4 to 30 characters."),
    complianceRegime: complianceRegimeSchema.optional(),
    billingAccount: z
      .string()
      .max(256)
      .optional()
      .describe("Billing account, e.g. billingAccounts/012345-567890-ABCDEF."),
    etag: etagSchema.optional(),
    labels: labelMapSchema.optional(),
    provisionedResourcesParent: z
      .string()
      .max(256)
      .optional()
      .describe("Parent folder for the resources managed by the workload, folders/{id}."),
    resourceSettings: z.array(resourceSettingsSchema).max(50).optional(),
    partner: z
      .enum([
        "PARTNER_UNSPECIFIED",
        "LOCAL_CONTROLS_BY_S3NS",
        "SOVEREIGN_CONTROLS_BY_T_SYSTEMS",
        "SOVEREIGN_CONTROLS_BY_SIA_MINSAIT",
        "SOVEREIGN_CONTROLS_BY_PSN",
      ])
      .optional()
      .describe("Partner regime associated with the workload."),
    violationNotificationsEnabled: z
      .boolean()
      .optional()
      .describe("Whether e-mail notifications for violations are enabled."),
    enableSovereignControls: z
      .boolean()
      .optional()
      .describe("Sovereignty status of the workload."),
  })
  .describe("Workload payload accepted by create and patch.");

const acknowledgeTypeSchema = z
  .enum([
    "ACKNOWLEDGE_TYPE_UNSPECIFIED",
    "SINGLE_VIOLATION",
    "EXISTING_CHILD_RESOURCE_VIOLATIONS",
  ])
  .describe("Acknowledge type of the specified violation.");

const acknowledgeViolationRequestSchema = z
  .object({
    comment: z
      .string()
      .min(1)
      .max(1024)
      .describe("Business justification explaining the need for acknowledgement."),
    nonCompliantOrgPolicy: z
      .string()
      .max(500)
      .optional()
      .describe("Deprecated. Org policy modified with a non-compliant change."),
    acknowledgeType: acknowledgeTypeSchema.optional(),
  })
  .strict()
  .describe("Request for acknowledging a violation.");

const restrictAllowedResourcesRequestSchema = z
  .object({
    restrictionType: z
      .enum([
        "RESTRICTION_TYPE_UNSPECIFIED",
        "ALLOW_ALL_GCP_RESOURCES",
        "ALLOW_COMPLIANT_RESOURCES",
        "APPEND_COMPLIANT_RESOURCES",
      ])
      .describe("Type of restriction for using GCP products in the environment."),
  })
  .strict()
  .describe("Request for restricting the list of available resources.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AssuredWorkloadsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: AssuredWorkloadsClient) => Promise<unknown>;
}

let sharedClient: AssuredWorkloadsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AssuredWorkloadsClient {
  if (sharedClient === null) {
    sharedClient = new AssuredWorkloadsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: AssuredWorkloadsClient): Promise<unknown> => {
      assertSafeInput(input);
      const clean = sanitizeJson(input);
      const parsed = spec.inputSchema.parse(clean) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const namePath = z.object({ name: resourceNameSchema });

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "deleteWorkload",
    description:
      "Deletes a workload whose direct children are already deleted; removes the associated Assured Workloads OrgPolicies.",
    method: "DELETE",
    path: "/v1beta1/{name}",
    inputSchema: z.object({
      name: resourceNameSchema.describe(
        "Required. Workload name: organizations/{org_id}/locations/{location_id}/workloads/{workload_id}."
      ),
      etag: etagSchema.optional(),
    }),
    handler: (input, client) => client.deleteWorkload(input),
  }),
  defineTool({
    name: "getViolation",
    description: "Retrieves an Assured Workloads violation by resource name.",
    method: "GET",
    path: "/v1beta1/{name}",
    inputSchema: z.object({
      name: resourceNameSchema.describe(
        "Required. Violation name: organizations/{org}/locations/{location}/workloads/{workload}/violations/{violation}."
      ),
    }),
    handler: (input, client) => client.getViolation(input),
  }),
  defineTool({
    name: "patchWorkload",
    description:
      "Updates an existing workload, currently display_name and labels; omit etag for a force update.",
    method: "PATCH",
    path: "/v1beta1/{name}",
    inputSchema: z.object({
      name: resourceNameSchema.describe(
        "Required. Workload name: organizations/{org}/locations/{location}/workloads/{workload}."
      ),
      updateMask: updateMaskSchema.optional(),
      body: workloadSchema,
    }),
    handler: (input, client) =>
      client.patchWorkload(
        { name: input.name, updateMask: input.updateMask },
        input.body as Workload
      ),
  }),
  defineTool({
    name: "listOperations",
    description: "Lists long-running operations that match the specified filter.",
    method: "GET",
    path: "/v1beta1/{name}/operations",
    inputSchema: z.object({
      name: resourceNameSchema.describe("Required. Name of the operation's parent resource."),
      filter: filterSchema.optional(),
      pageSize: pageSizeSchema.optional(),
      pageToken: pageTokenSchema.optional(),
    }),
    handler: (input, client) => client.listOperations(input),
  }),
  defineTool({
    name: "acknowledgeViolation",
    description:
      "Acknowledges an existing violation permanently, recording the business justification.",
    method: "POST",
    path: "/v1beta1/{name}:acknowledge",
    inputSchema: z.object({
      name: resourceNameSchema.describe(
        "Required. Violation name: organizations/{org}/locations/{location}/workloads/{workload}/violations/{violation}."
      ),
      body: acknowledgeViolationRequestSchema,
    }),
    handler: (input, client) =>
      client.acknowledgeViolation(
        { name: input.name },
        input.body as AcknowledgeViolationRequest
      ),
  }),
  defineTool({
    name: "enableResourceMonitoring",
    description: "Enables resource violation monitoring for a workload.",
    method: "POST",
    path: "/v1beta1/{name}:enableResourceMonitoring",
    inputSchema: namePath,
    handler: (input, client) => client.enableResourceMonitoring({ name: input.name }),
  }),
  defineTool({
    name: "restrictAllowedResources",
    description:
      "Restricts the list of resources allowed in the workload environment to compliant products.",
    method: "POST",
    path: "/v1beta1/{name}:restrictAllowedResources",
    inputSchema: z.object({
      name: resourceNameSchema.describe(
        "Required. Workload name: organizations/{org}/locations/{location}/workloads/{workload}."
      ),
      body: restrictAllowedResourcesRequestSchema,
    }),
    handler: (input, client) =>
      client.restrictAllowedResources(
        { name: input.name },
        input.body as RestrictAllowedResourcesRequest
      ),
  }),
  defineTool({
    name: "listViolations",
    description:
      "Lists the violations in the Assured Workloads environment, optionally across workloads using '-' as a wildcard.",
    method: "GET",
    path: "/v1beta1/{parent}/violations",
    inputSchema: z.object({
      parent: resourceNameSchema.describe(
        "Required. Workload name: organizations/{org}/locations/{location}/workloads/{workload}."
      ),
      filter: filterSchema.optional(),
      intervalStartTime: timestampSchema.optional().describe("The start of the time window."),
      intervalEndTime: timestampSchema.optional().describe("The end of the time window."),
      pageSize: pageSizeSchema.optional(),
      pageToken: pageTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listViolations({
        parent: input.parent,
        filter: input.filter,
        "interval.startTime": input.intervalStartTime,
        "interval.endTime": input.intervalEndTime,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "listWorkloads",
    description: "Lists Assured Workloads under a CRM node.",
    method: "GET",
    path: "/v1beta1/{parent}/workloads",
    inputSchema: z.object({
      parent: resourceNameSchema.describe(
        "Required. Parent resource: organizations/{org_id}/locations/{location}."
      ),
      filter: filterSchema.optional(),
      pageSize: pageSizeSchema.optional(),
      pageToken: pageTokenSchema.optional(),
    }),
    handler: (input, client) => client.listWorkloads(input),
  }),
  defineTool({
    name: "createWorkload",
    description: "Creates an Assured Workload and returns a long-running operation.",
    method: "POST",
    path: "/v1beta1/{parent}/workloads",
    inputSchema: z.object({
      parent: resourceNameSchema.describe(
        "Required. Parent of the new workload: organizations/{org_id}/locations/{location_id}."
      ),
      externalId: z
        .string()
        .max(256)
        .optional()
        .describe("Identifier used to break down billing costs for the workload."),
      body: workloadSchema,
    }),
    handler: (input, client) =>
      client.createWorkload(
        { parent: input.parent, externalId: input.externalId },
        input.body as Workload
      ),
  }),
  defineTool({
    name: "analyzeWorkloadMove",
    description:
      "Analyzes a hypothetical move of a source resource to a target workload to surface compliance risks.",
    method: "GET",
    path: "/v1beta1/{target}:analyzeWorkloadMove",
    inputSchema: z.object({
      target: resourceNameSchema.describe(
        "Required. Destination workload: organizations/{org}/locations/{location}/workloads/{workload}."
      ),
      assetTypes: z
        .array(z.string().min(1).max(256))
        .optional()
        .describe("Asset types to analyze; all assets are analyzed when empty."),
      pageSize: pageSizeSchema.optional(),
      pageToken: pageTokenSchema.optional(),
      project: z
        .string()
        .max(256)
        .optional()
        .describe("Source project, projects/{PROJECT_NUMBER} or projects/{PROJECT_ID}."),
    }),
    handler: (input, client) => client.analyzeWorkloadMove(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AssuredWorkloadsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Tool names in specification order, matching {@link SDK_ENDPOINTS}. */
export const MCP_TOOL_NAMES: readonly string[] = MCP_TOOLS.map((tool) => tool.name);

/** Asserts at load time that the MCP surface mirrors the SDK surface exactly. */
if (MCP_TOOLS.length !== SDK_ENDPOINTS.length) {
  throw new Error("MCP tool count does not match the SDK endpoint count");
}
