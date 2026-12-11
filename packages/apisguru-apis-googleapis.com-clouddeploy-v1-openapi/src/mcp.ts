import { z } from "zod";
import { ApiError, OrchidClient, redactSecrets, type ClientOptions, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Deploy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-clouddeploy-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Maximum number of values accepted in one tool payload. */
const MAX_INPUT_NODES = 5000;
/** Maximum length of one string value accepted in a tool payload. */
const MAX_STRING_CHARS = 8192;
/** Maximum nesting depth accepted in a tool payload. */
const MAX_INPUT_DEPTH = 16;
/** Maximum number of issues reported for one rejected payload. */
const MAX_ISSUES = 3;
/** Keys that would mutate an object prototype when merged. */
const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw).slice(0, 2000);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

/**
 * Walk an untrusted value once and report every denial-of-service or
 * prototype-pollution hazard: oversized trees, deep nesting, huge strings,
 * unsafe keys and polluted prototypes.
 */
function payloadIssues(value: unknown): string[] {
  const issues: string[] = [];
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    if (issues.length >= MAX_ISSUES) return;
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      issues.push("Payload too large");
      return;
    }
    if (depth > MAX_INPUT_DEPTH) {
      issues.push("Payload nesting too deep");
      return;
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING_CHARS) {
        issues.push("String value too long");
      }
      return;
    }
    if (node === null || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    const proto: unknown = Object.getPrototypeOf(node);
    if (proto !== Object.prototype && proto !== null) {
      issues.push("Unsafe object prototype rejected");
      return;
    }
    for (const [key, nested] of Object.entries(node)) {
      if (UNSAFE_KEYS.has(key)) {
        issues.push(`Unsafe object key rejected: ${key}`);
        continue;
      }
      walk(nested, depth + 1);
    }
  };
  walk(value, 0);
  return issues;
}

/** Add the payload guard to any tool schema without changing its output type. */
function harden<Schema extends z.ZodTypeAny>(schema: Schema): z.ZodEffects<Schema> {
  return schema.superRefine((value, ctx) => {
    for (const message of payloadIssues(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    }
  });
}

const reqStr = (text: string): z.ZodString => z.string().min(1).max(MAX_STRING_CHARS).describe(text);
const optStr = (text: string): z.ZodOptional<z.ZodString> =>
  z.string().max(MAX_STRING_CHARS).optional().describe(text);
const optBool = (text: string): z.ZodOptional<z.ZodBoolean> => z.boolean().optional().describe(text);
const optInt = (text: string): z.ZodOptional<z.ZodNumber> => z.number().int().optional().describe(text);
const stringMap = (text: string): z.ZodOptional<z.ZodRecord<z.ZodString>> =>
  z.record(z.string().max(MAX_STRING_CHARS)).optional().describe(text);

const globalQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: optStr("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: optStr("JSONP callback name."),
  fields: optStr("Selector specifying which fields to include in a partial response."),
  key: optStr("API key identifying the project for quota and reports."),
  oauth_token: optStr("OAuth 2.0 token for the current user."),
  prettyPrint: optBool("Returns response with indentations and line breaks."),
  quotaUser: optStr("Arbitrary quota identity, at most 40 characters."),
  uploadType: optStr("Legacy upload protocol for media."),
  upload_protocol: optStr("Upload protocol for media."),
};

const pageShape = {
  filter: optStr("Filter expression in AIP-160 syntax."),
  orderBy: optStr("Field to sort results by."),
  pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum number of results to return."),
  pageToken: optStr("Page token received from a previous call."),
};

const recordBody = (label: string): z.ZodTypeAny => z.record(z.unknown()).describe(label);

function resourceBody(label: string, extra: Record<string, z.ZodTypeAny> = {}): z.ZodTypeAny {
  return z
    .object({
      name: optStr("Resource name."),
      description: optStr("Short description of the resource."),
      etag: optStr("Optimistic concurrency checksum."),
      labels: stringMap("User labels."),
      annotations: stringMap("User annotations."),
      ...extra,
    })
    .passthrough()
    .describe(label);
}

const targetBody = resourceBody("Cloud Deploy Target resource body.", {
  requireApproval: optBool("Whether the Target requires approval."),
  deployParameters: stringMap("Deploy parameters for this target."),
});

const deliveryPipelineBody = resourceBody("Cloud Deploy DeliveryPipeline resource body.", {
  suspended: optBool("Suspends creation of new releases and rollouts."),
});

const releaseBody = resourceBody("Cloud Deploy Release resource body.", {
  skaffoldVersion: optStr("Skaffold version to render with."),
  skaffoldConfigUri: optStr("Cloud Storage URI of the Skaffold archive."),
  skaffoldConfigPath: optStr("Path of the Skaffold config inside the archive."),
});

const rolloutBody = resourceBody("Cloud Deploy Rollout resource body.", {
  targetId: optStr("ID of the Target being deployed to."),
});

const automationBody = resourceBody("Cloud Deploy Automation resource body.", {
  serviceAccount: optStr("IAM service account used by the automation."),
  suspended: optBool("Deactivates the automation when true."),
});

const customTargetTypeBody = resourceBody("Cloud Deploy CustomTargetType resource body.");

const policyBody = z
  .object({
    version: optInt("IAM policy version."),
    etag: optStr("Policy checksum."),
    bindings: z
      .array(
        z
          .object({
            role: optStr("Role granted to the members."),
            members: z.array(z.string().max(MAX_STRING_CHARS)).max(1000).optional().describe("Principals."),
            condition: z.record(z.unknown()).optional().describe("Optional IAM condition."),
          })
          .passthrough()
      )
      .max(1000)
      .optional()
      .describe("Role-to-principal bindings."),
  })
  .passthrough()
  .describe("IAM policy document.");

/** One row of the operation table: everything an MCP tool needs to exist. */
interface ToolRow {
  readonly name: string;
  readonly summary: string;
  readonly method: string;
  readonly path: string;
  readonly param: string;
  readonly operationId: string;
  readonly paged?: boolean;
  readonly extraQuery?: Record<string, z.ZodTypeAny>;
  readonly body?: z.ZodTypeAny;
}

const requestIdQuery = optStr("Unique UUID to deduplicate retries.");
const validateOnlyQuery = optBool("Validate without applying the change.");

const TOOL_ROWS: readonly ToolRow[] = [
  {
    name: "delete_target",
    summary: "Deletes a single Target.",
    method: "DELETE",
    path: "/v1/{name}",
    param: "name",
    operationId: "clouddeploy.projects.locations.targets.delete",
    extraQuery: {
      allowMissing: optBool("Succeed when the Target is already deleted."),
      etag: optStr("Checksum of the Target to delete."),
      requestId: requestIdQuery,
      validateOnly: validateOnlyQuery,
    },
  },
  {
    name: "get_target",
    summary: "Gets details of a single Target.",
    method: "GET",
    path: "/v1/{name}",
    param: "name",
    operationId: "clouddeploy.projects.locations.targets.get",
  },
  {
    name: "patch_target",
    summary: "Updates the parameters of a single Target.",
    method: "PATCH",
    path: "/v1/{name}",
    param: "name",
    operationId: "clouddeploy.projects.locations.targets.patch",
    extraQuery: {
      allowMissing: optBool("Create the Target when it does not exist."),
      requestId: requestIdQuery,
      updateMask: optStr("Field mask of the fields to overwrite."),
      validateOnly: validateOnlyQuery,
    },
    body: targetBody,
  },
  {
    name: "list_locations",
    summary: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v1/{name}/locations",
    param: "name",
    operationId: "clouddeploy.projects.locations.list",
    paged: true,
  },
  {
    name: "list_operations",
    summary: "Lists operations that match the specified filter.",
    method: "GET",
    path: "/v1/{name}/operations",
    param: "name",
    operationId: "clouddeploy.projects.locations.operations.list",
    paged: true,
  },
  {
    name: "abandon_release",
    summary: "Abandons a Release in the Delivery Pipeline.",
    method: "POST",
    path: "/v1/{name}:abandon",
    param: "name",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.abandon",
    body: recordBody("AbandonReleaseRequest body."),
  },
  {
    name: "advance_rollout",
    summary: "Advances a Rollout in a given project and location.",
    method: "POST",
    path: "/v1/{name}:advance",
    param: "name",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.advance",
    body: z
      .object({ phaseId: optStr("Phase ID to advance the Rollout to.") })
      .passthrough()
      .describe("AdvanceRolloutRequest body."),
  },
  {
    name: "approve_rollout",
    summary: "Approves a Rollout.",
    method: "POST",
    path: "/v1/{name}:approve",
    param: "name",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.approve",
    body: z
      .object({ approved: optBool("True approves, false rejects.") })
      .passthrough()
      .describe("ApproveRolloutRequest body."),
  },
  {
    name: "cancel_operation",
    summary: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    param: "name",
    operationId: "clouddeploy.projects.locations.operations.cancel",
    body: recordBody("CancelOperationRequest body."),
  },
  {
    name: "rollback_target",
    summary: "Creates a Rollout to roll back the specified target.",
    method: "POST",
    path: "/v1/{name}:rollbackTarget",
    param: "name",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.rollbackTarget",
    body: z
      .object({
        releaseId: optStr("Release to roll back to."),
        rolloutId: optStr("ID of the rollback Rollout to create."),
        rolloutToRollBack: optStr("Latest Rollout on the Target."),
        targetId: optStr("Target being rolled back."),
        validateOnly: optBool("Validate without creating the Rollout."),
        rollbackConfig: z.record(z.unknown()).optional().describe("Rollback rollout configuration."),
      })
      .passthrough()
      .describe("RollbackTargetRequest body."),
  },
  {
    name: "terminate_job_run",
    summary: "Terminates a Job Run in a given project and location.",
    method: "POST",
    path: "/v1/{name}:terminate",
    param: "name",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.jobRuns.terminate",
    body: recordBody("TerminateJobRunRequest body."),
  },
  {
    name: "list_automation_runs",
    summary: "Lists AutomationRuns in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/automationRuns",
    param: "parent",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.automationRuns.list",
    paged: true,
  },
  {
    name: "list_automations",
    summary: "Lists Automations in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/automations",
    param: "parent",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.automations.list",
    paged: true,
  },
  {
    name: "create_automation",
    summary: "Creates a new Automation in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/automations",
    param: "parent",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.automations.create",
    extraQuery: {
      automationId: optStr("Required. ID of the Automation."),
      requestId: requestIdQuery,
      validateOnly: validateOnlyQuery,
    },
    body: automationBody,
  },
  {
    name: "list_custom_target_types",
    summary: "Lists CustomTargetTypes in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/customTargetTypes",
    param: "parent",
    operationId: "clouddeploy.projects.locations.customTargetTypes.list",
    paged: true,
  },
  {
    name: "create_custom_target_type",
    summary: "Creates a new CustomTargetType in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/customTargetTypes",
    param: "parent",
    operationId: "clouddeploy.projects.locations.customTargetTypes.create",
    extraQuery: {
      customTargetTypeId: optStr("Required. ID of the CustomTargetType."),
      requestId: requestIdQuery,
      validateOnly: validateOnlyQuery,
    },
    body: customTargetTypeBody,
  },
  {
    name: "list_delivery_pipelines",
    summary: "Lists DeliveryPipelines in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/deliveryPipelines",
    param: "parent",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.list",
    paged: true,
  },
  {
    name: "create_delivery_pipeline",
    summary: "Creates a new DeliveryPipeline in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/deliveryPipelines",
    param: "parent",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.create",
    extraQuery: {
      deliveryPipelineId: optStr("Required. ID of the DeliveryPipeline."),
      requestId: requestIdQuery,
      validateOnly: validateOnlyQuery,
    },
    body: deliveryPipelineBody,
  },
  {
    name: "list_job_runs",
    summary: "Lists JobRuns in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/jobRuns",
    param: "parent",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.jobRuns.list",
    paged: true,
  },
  {
    name: "list_releases",
    summary: "Lists Releases in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/releases",
    param: "parent",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.list",
    paged: true,
  },
  {
    name: "create_release",
    summary: "Creates a new Release in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/releases",
    param: "parent",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.create",
    extraQuery: {
      releaseId: optStr("Required. ID of the Release."),
      requestId: requestIdQuery,
      validateOnly: validateOnlyQuery,
    },
    body: releaseBody,
  },
  {
    name: "list_rollouts",
    summary: "Lists Rollouts in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/rollouts",
    param: "parent",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.list",
    paged: true,
  },
  {
    name: "create_rollout",
    summary: "Creates a new Rollout in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/rollouts",
    param: "parent",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.create",
    extraQuery: {
      requestId: requestIdQuery,
      rolloutId: optStr("Required. ID of the Rollout."),
      startingPhaseId: optStr("Starting phase ID, first phase when empty."),
      validateOnly: validateOnlyQuery,
    },
    body: rolloutBody,
  },
  {
    name: "list_targets",
    summary: "Lists Targets in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/targets",
    param: "parent",
    operationId: "clouddeploy.projects.locations.targets.list",
    paged: true,
  },
  {
    name: "create_target",
    summary: "Creates a new Target in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/targets",
    param: "parent",
    operationId: "clouddeploy.projects.locations.targets.create",
    extraQuery: {
      requestId: requestIdQuery,
      targetId: optStr("Required. ID of the Target."),
      validateOnly: validateOnlyQuery,
    },
    body: targetBody,
  },
  {
    name: "get_iam_policy",
    summary: "Gets the access control policy for a resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    param: "resource",
    operationId: "clouddeploy.projects.locations.targets.getIamPolicy",
    extraQuery: {
      "options.requestedPolicyVersion": optInt("Maximum IAM policy version to format the policy with."),
    },
  },
  {
    name: "set_iam_policy",
    summary: "Sets the access control policy on the specified resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    param: "resource",
    operationId: "clouddeploy.projects.locations.targets.setIamPolicy",
    body: z
      .object({
        policy: policyBody.optional(),
        updateMask: optStr("Field mask of the policy fields to modify."),
      })
      .passthrough()
      .describe("SetIamPolicyRequest body."),
  },
  {
    name: "test_iam_permissions",
    summary: "Returns permissions that a caller has on the resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    param: "resource",
    operationId: "clouddeploy.projects.locations.targets.testIamPermissions",
    body: z
      .object({
        permissions: z.array(z.string().max(MAX_STRING_CHARS)).max(1000).optional().describe("Permissions."),
      })
      .passthrough()
      .describe("TestIamPermissionsRequest body."),
  },
  {
    name: "ignore_job",
    summary: "Ignores the specified Job in a Rollout.",
    method: "POST",
    path: "/v1/{rollout}:ignoreJob",
    param: "rollout",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.ignoreJob",
    body: z
      .object({ jobId: optStr("Job ID to ignore."), phaseId: optStr("Phase ID the Job belongs to.") })
      .passthrough()
      .describe("IgnoreJobRequest body."),
  },
  {
    name: "retry_job",
    summary: "Retries the specified Job in a Rollout.",
    method: "POST",
    path: "/v1/{rollout}:retryJob",
    param: "rollout",
    operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.retryJob",
    body: z
      .object({ jobId: optStr("Job ID to retry."), phaseId: optStr("Phase ID the Job belongs to.") })
      .passthrough()
      .describe("RetryJobRequest body."),
  },
];

const BODY_KEY = "body";

/** Build the strict, hardened Zod schema of one operation from its row. */
function schemaOf(row: ToolRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {
    [row.param]: reqStr(`Required. Resource name for ${row.param}.`),
    ...globalQueryShape,
  };
  if (row.paged) {
    Object.assign(shape, pageShape);
  }
  if (row.extraQuery) {
    Object.assign(shape, row.extraQuery);
  }
  if (row.body) {
    shape[BODY_KEY] = row.body;
  }
  return harden(z.object(shape).strict());
}

function queryOf(data: Record<string, unknown>, param: string): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === param || key === BODY_KEY) continue;
    if (UNSAFE_KEYS.has(key)) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_ROWS.map((row): McpTool => {
    const schema = schemaOf(row);
    return {
      name: row.name,
      description: `${row.summary} (${row.method} ${row.path}).`,
      method: row.method,
      path: row.path,
      operationId: row.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          const messages = parsed.error.issues.slice(0, MAX_ISSUES).map((issue) => `${issue.path.join(".")}: ${issue.message}`);
          return errorResult(new Error(`Invalid input: ${messages.join("; ")}`));
        }
        const data = asRecord(parsed.data);
        const id = data[row.param];
        if (id === undefined || id === null || id === "") {
          return errorResult(new Error(`Missing required path parameter: ${row.param}`));
        }
        try {
          const result = await client.request<unknown>(row.method, row.path, {
            path: { [row.param]: String(id) },
            query: queryOf(data, row.param),
            body: row.body ? data[BODY_KEY] : undefined,
          });
          return textResult(result);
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
