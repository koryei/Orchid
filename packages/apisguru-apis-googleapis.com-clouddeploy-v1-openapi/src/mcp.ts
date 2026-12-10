import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryValue } from "./client";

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

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function queryOf(
  data: Record<string, unknown>,
  pathKeys: readonly string[],
  bodyKey: string | undefined
): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(data)) {
    if (pathKeys.includes(key)) continue;
    if (bodyKey !== undefined && key === bodyKey) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Static description of one operation-backed MCP tool. */
interface OperationToolConfig<Schema extends z.ZodTypeAny> {
  readonly client: OrchidClient;
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly pathKeys: readonly string[];
  readonly bodyKey?: string;
}

/**
 * Bind one OpenAPI operation to an executable MCP tool: the Zod schema is
 * strictly validated, path/query/body fields are split, and the call is
 * dispatched through the zero-dependency SDK client.
 */
function operationTool<Schema extends z.ZodTypeAny>(config: OperationToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.message));
      }
      const data = asRecord(parsed.data);
      const pathParams: Record<string, string> = {};
      for (const key of config.pathKeys) {
        const value = data[key];
        if (value === undefined || value === null || value === "") {
          return errorResult(new Error(`Missing required path parameter: ${key}`));
        }
        pathParams[key] = String(value);
      }
      const query = queryOf(data, config.pathKeys, config.bodyKey);
      const body = config.bodyKey === undefined ? undefined : data[config.bodyKey];
      try {
        const result = await config.client.request<unknown>(config.method, config.path, {
          path: pathParams,
          query,
          body,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const globalQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project for quota and reports."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Arbitrary quota identity, at most 40 characters."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  upload_protocol: z.string().optional().describe("Upload protocol for media."),
};

const pageShape = {
  filter: z.string().optional().describe("Filter expression in AIP-160 syntax."),
  orderBy: z.string().optional().describe("Field to sort results by."),
  pageSize: z.number().int().min(1).optional().describe("Maximum number of results to return."),
  pageToken: z.string().optional().describe("Page token received from a previous call."),
};

const namePath = { name: z.string().min(1).describe("Required. Resource name of the object.") };
const parentPath = { parent: z.string().min(1).describe("Required. Parent resource name.") };
const resourcePath = { resource: z.string().min(1).describe("Required. Resource whose IAM policy is accessed.") };
const rolloutPath = { rollout: z.string().min(1).describe("Required. Rollout resource name.") };

const targetBody = z
  .object({
    name: z.string().optional().describe("Target resource name."),
    description: z.string().optional().describe("Short description of the Target."),
    requireApproval: z.boolean().optional().describe("Whether the Target requires approval."),
    etag: z.string().optional().describe("Optimistic concurrency checksum."),
    annotations: z.record(z.string()).optional().describe("User annotations."),
    labels: z.record(z.string()).optional().describe("User labels."),
    deployParameters: z.record(z.string()).optional().describe("Deploy parameters for this target."),
  })
  .passthrough()
  .describe("Cloud Deploy Target resource body.");

const deliveryPipelineBody = z
  .object({
    name: z.string().optional().describe("DeliveryPipeline resource name."),
    description: z.string().optional().describe("Short description of the pipeline."),
    suspended: z.boolean().optional().describe("Suspends creation of new releases and rollouts."),
    etag: z.string().optional().describe("Optimistic concurrency checksum."),
    annotations: z.record(z.string()).optional().describe("User annotations."),
    labels: z.record(z.string()).optional().describe("User labels."),
  })
  .passthrough()
  .describe("Cloud Deploy DeliveryPipeline resource body.");

const releaseBody = z
  .object({
    name: z.string().optional().describe("Release resource name."),
    description: z.string().optional().describe("Short description of the Release."),
    skaffoldVersion: z.string().optional().describe("Skaffold version to render with."),
    skaffoldConfigUri: z.string().optional().describe("Cloud Storage URI of the Skaffold archive."),
    skaffoldConfigPath: z.string().optional().describe("Path of the Skaffold config inside the archive."),
    etag: z.string().optional().describe("Optimistic concurrency checksum."),
    labels: z.record(z.string()).optional().describe("User labels."),
    annotations: z.record(z.string()).optional().describe("User annotations."),
  })
  .passthrough()
  .describe("Cloud Deploy Release resource body.");

const rolloutBody = z
  .object({
    name: z.string().optional().describe("Rollout resource name."),
    description: z.string().optional().describe("Short description of the Rollout."),
    targetId: z.string().optional().describe("ID of the Target being deployed to."),
    etag: z.string().optional().describe("Optimistic concurrency checksum."),
    labels: z.record(z.string()).optional().describe("User labels."),
    annotations: z.record(z.string()).optional().describe("User annotations."),
  })
  .passthrough()
  .describe("Cloud Deploy Rollout resource body.");

const automationBody = z
  .object({
    name: z.string().optional().describe("Automation resource name."),
    description: z.string().optional().describe("Short description of the Automation."),
    serviceAccount: z.string().optional().describe("IAM service account used by the automation."),
    suspended: z.boolean().optional().describe("Deactivates the automation when true."),
    etag: z.string().optional().describe("Optimistic concurrency checksum."),
    labels: z.record(z.string()).optional().describe("User labels."),
    annotations: z.record(z.string()).optional().describe("User annotations."),
  })
  .passthrough()
  .describe("Cloud Deploy Automation resource body.");

const customTargetTypeBody = z
  .object({
    name: z.string().optional().describe("CustomTargetType resource name."),
    description: z.string().optional().describe("Short description of the custom target type."),
    etag: z.string().optional().describe("Optimistic concurrency checksum."),
    labels: z.record(z.string()).optional().describe("User labels."),
    annotations: z.record(z.string()).optional().describe("User annotations."),
  })
  .passthrough()
  .describe("Cloud Deploy CustomTargetType resource body.");

const policyBody = z
  .object({
    version: z.number().int().optional().describe("IAM policy version."),
    etag: z.string().optional().describe("Policy checksum."),
    bindings: z
      .array(
        z
          .object({
            role: z.string().optional().describe("Role granted to the members."),
            members: z.array(z.string()).optional().describe("Principals receiving the role."),
            condition: z.record(z.unknown()).optional().describe("Optional IAM condition."),
          })
          .passthrough()
      )
      .optional()
      .describe("Role-to-principal bindings."),
  })
  .passthrough()
  .describe("IAM policy document.");

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    operationTool({
      client,
      name: "delete_target",
      description: "Deletes a single Target (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "clouddeploy.projects.locations.targets.delete",
      schema: z
        .object({
          ...namePath,
          ...globalQueryShape,
          allowMissing: z.boolean().optional().describe("Succeed when the Target is already deleted."),
          etag: z.string().optional().describe("Checksum of the Target to delete."),
          requestId: z.string().optional().describe("Unique UUID to deduplicate retries."),
          validateOnly: z.boolean().optional().describe("Validate without deleting."),
        })
        .strict(),
      pathKeys: ["name"],
    }),
    operationTool({
      client,
      name: "get_target",
      description: "Gets details of a single Target (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "clouddeploy.projects.locations.targets.get",
      schema: z.object({ ...namePath, ...globalQueryShape }).strict(),
      pathKeys: ["name"],
    }),
    operationTool({
      client,
      name: "patch_target",
      description: "Updates the parameters of a single Target (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "clouddeploy.projects.locations.targets.patch",
      schema: z
        .object({
          ...namePath,
          ...globalQueryShape,
          allowMissing: z.boolean().optional().describe("Create the Target when it does not exist."),
          requestId: z.string().optional().describe("Unique UUID to deduplicate retries."),
          updateMask: z.string().optional().describe("Field mask of the fields to overwrite."),
          validateOnly: z.boolean().optional().describe("Validate without applying the update."),
          body: targetBody,
        })
        .strict(),
      pathKeys: ["name"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "list_locations",
      description: "Lists information about the supported locations for this service (GET /v1/{name}/locations).",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "clouddeploy.projects.locations.list",
      schema: z.object({ ...namePath, ...globalQueryShape, ...pageShape }).strict(),
      pathKeys: ["name"],
    }),
    operationTool({
      client,
      name: "list_operations",
      description: "Lists operations that match the specified filter (GET /v1/{name}/operations).",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "clouddeploy.projects.locations.operations.list",
      schema: z.object({ ...namePath, ...globalQueryShape, ...pageShape }).strict(),
      pathKeys: ["name"],
    }),
    operationTool({
      client,
      name: "abandon_release",
      description: "Abandons a Release in the Delivery Pipeline (POST /v1/{name}:abandon).",
      method: "POST",
      path: "/v1/{name}:abandon",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.abandon",
      schema: z
        .object({
          ...namePath,
          ...globalQueryShape,
          body: z.record(z.unknown()).describe("AbandonReleaseRequest body."),
        })
        .strict(),
      pathKeys: ["name"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "advance_rollout",
      description: "Advances a Rollout in a given project and location (POST /v1/{name}:advance).",
      method: "POST",
      path: "/v1/{name}:advance",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.advance",
      schema: z
        .object({
          ...namePath,
          ...globalQueryShape,
          body: z
            .object({ phaseId: z.string().optional().describe("Phase ID to advance the Rollout to.") })
            .passthrough()
            .describe("AdvanceRolloutRequest body."),
        })
        .strict(),
      pathKeys: ["name"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "approve_rollout",
      description: "Approves a Rollout (POST /v1/{name}:approve).",
      method: "POST",
      path: "/v1/{name}:approve",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.approve",
      schema: z
        .object({
          ...namePath,
          ...globalQueryShape,
          body: z
            .object({ approved: z.boolean().optional().describe("True approves, false rejects.") })
            .passthrough()
            .describe("ApproveRolloutRequest body."),
        })
        .strict(),
      pathKeys: ["name"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "cancel_operation",
      description: "Starts asynchronous cancellation on a long-running operation (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "clouddeploy.projects.locations.operations.cancel",
      schema: z
        .object({
          ...namePath,
          ...globalQueryShape,
          body: z.record(z.unknown()).describe("CancelOperationRequest body."),
        })
        .strict(),
      pathKeys: ["name"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "rollback_target",
      description: "Creates a Rollout to roll back the specified target (POST /v1/{name}:rollbackTarget).",
      method: "POST",
      path: "/v1/{name}:rollbackTarget",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.rollbackTarget",
      schema: z
        .object({
          ...namePath,
          ...globalQueryShape,
          body: z
            .object({
              releaseId: z.string().optional().describe("Release to roll back to."),
              rolloutId: z.string().optional().describe("ID of the rollback Rollout to create."),
              rolloutToRollBack: z.string().optional().describe("Latest Rollout on the Target."),
              targetId: z.string().optional().describe("Target being rolled back."),
              validateOnly: z.boolean().optional().describe("Validate without creating the Rollout."),
              rollbackConfig: z.record(z.unknown()).optional().describe("Rollback rollout configuration."),
            })
            .passthrough()
            .describe("RollbackTargetRequest body."),
        })
        .strict(),
      pathKeys: ["name"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "terminate_job_run",
      description: "Terminates a Job Run in a given project and location (POST /v1/{name}:terminate).",
      method: "POST",
      path: "/v1/{name}:terminate",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.jobRuns.terminate",
      schema: z
        .object({
          ...namePath,
          ...globalQueryShape,
          body: z.record(z.unknown()).describe("TerminateJobRunRequest body."),
        })
        .strict(),
      pathKeys: ["name"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "list_automation_runs",
      description: "Lists AutomationRuns in a given project and location (GET /v1/{parent}/automationRuns).",
      method: "GET",
      path: "/v1/{parent}/automationRuns",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.automationRuns.list",
      schema: z.object({ ...parentPath, ...globalQueryShape, ...pageShape }).strict(),
      pathKeys: ["parent"],
    }),
    operationTool({
      client,
      name: "list_automations",
      description: "Lists Automations in a given project and location (GET /v1/{parent}/automations).",
      method: "GET",
      path: "/v1/{parent}/automations",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.automations.list",
      schema: z.object({ ...parentPath, ...globalQueryShape, ...pageShape }).strict(),
      pathKeys: ["parent"],
    }),
    operationTool({
      client,
      name: "create_automation",
      description: "Creates a new Automation in a given project and location (POST /v1/{parent}/automations).",
      method: "POST",
      path: "/v1/{parent}/automations",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.automations.create",
      schema: z
        .object({
          ...parentPath,
          ...globalQueryShape,
          automationId: z.string().optional().describe("Required. ID of the Automation."),
          requestId: z.string().optional().describe("Unique UUID to deduplicate retries."),
          validateOnly: z.boolean().optional().describe("Validate without creating."),
          body: automationBody,
        })
        .strict(),
      pathKeys: ["parent"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "list_custom_target_types",
      description: "Lists CustomTargetTypes in a given project and location (GET /v1/{parent}/customTargetTypes).",
      method: "GET",
      path: "/v1/{parent}/customTargetTypes",
      operationId: "clouddeploy.projects.locations.customTargetTypes.list",
      schema: z.object({ ...parentPath, ...globalQueryShape, ...pageShape }).strict(),
      pathKeys: ["parent"],
    }),
    operationTool({
      client,
      name: "create_custom_target_type",
      description: "Creates a new CustomTargetType in a given project and location (POST /v1/{parent}/customTargetTypes).",
      method: "POST",
      path: "/v1/{parent}/customTargetTypes",
      operationId: "clouddeploy.projects.locations.customTargetTypes.create",
      schema: z
        .object({
          ...parentPath,
          ...globalQueryShape,
          customTargetTypeId: z.string().optional().describe("Required. ID of the CustomTargetType."),
          requestId: z.string().optional().describe("Unique UUID to deduplicate retries."),
          validateOnly: z.boolean().optional().describe("Validate without creating."),
          body: customTargetTypeBody,
        })
        .strict(),
      pathKeys: ["parent"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "list_delivery_pipelines",
      description: "Lists DeliveryPipelines in a given project and location (GET /v1/{parent}/deliveryPipelines).",
      method: "GET",
      path: "/v1/{parent}/deliveryPipelines",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.list",
      schema: z.object({ ...parentPath, ...globalQueryShape, ...pageShape }).strict(),
      pathKeys: ["parent"],
    }),
    operationTool({
      client,
      name: "create_delivery_pipeline",
      description: "Creates a new DeliveryPipeline in a given project and location (POST /v1/{parent}/deliveryPipelines).",
      method: "POST",
      path: "/v1/{parent}/deliveryPipelines",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.create",
      schema: z
        .object({
          ...parentPath,
          ...globalQueryShape,
          deliveryPipelineId: z.string().optional().describe("Required. ID of the DeliveryPipeline."),
          requestId: z.string().optional().describe("Unique UUID to deduplicate retries."),
          validateOnly: z.boolean().optional().describe("Validate without creating."),
          body: deliveryPipelineBody,
        })
        .strict(),
      pathKeys: ["parent"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "list_job_runs",
      description: "Lists JobRuns in a given project and location (GET /v1/{parent}/jobRuns).",
      method: "GET",
      path: "/v1/{parent}/jobRuns",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.jobRuns.list",
      schema: z.object({ ...parentPath, ...globalQueryShape, ...pageShape }).strict(),
      pathKeys: ["parent"],
    }),
    operationTool({
      client,
      name: "list_releases",
      description: "Lists Releases in a given project and location (GET /v1/{parent}/releases).",
      method: "GET",
      path: "/v1/{parent}/releases",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.list",
      schema: z.object({ ...parentPath, ...globalQueryShape, ...pageShape }).strict(),
      pathKeys: ["parent"],
    }),
    operationTool({
      client,
      name: "create_release",
      description: "Creates a new Release in a given project and location (POST /v1/{parent}/releases).",
      method: "POST",
      path: "/v1/{parent}/releases",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.create",
      schema: z
        .object({
          ...parentPath,
          ...globalQueryShape,
          releaseId: z.string().optional().describe("Required. ID of the Release."),
          requestId: z.string().optional().describe("Unique UUID to deduplicate retries."),
          validateOnly: z.boolean().optional().describe("Validate without creating."),
          body: releaseBody,
        })
        .strict(),
      pathKeys: ["parent"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "list_rollouts",
      description: "Lists Rollouts in a given project and location (GET /v1/{parent}/rollouts).",
      method: "GET",
      path: "/v1/{parent}/rollouts",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.list",
      schema: z.object({ ...parentPath, ...globalQueryShape, ...pageShape }).strict(),
      pathKeys: ["parent"],
    }),
    operationTool({
      client,
      name: "create_rollout",
      description: "Creates a new Rollout in a given project and location (POST /v1/{parent}/rollouts).",
      method: "POST",
      path: "/v1/{parent}/rollouts",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.create",
      schema: z
        .object({
          ...parentPath,
          ...globalQueryShape,
          requestId: z.string().optional().describe("Unique UUID to deduplicate retries."),
          rolloutId: z.string().optional().describe("Required. ID of the Rollout."),
          startingPhaseId: z.string().optional().describe("Starting phase ID, first phase when empty."),
          validateOnly: z.boolean().optional().describe("Validate without creating."),
          body: rolloutBody,
        })
        .strict(),
      pathKeys: ["parent"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "list_targets",
      description: "Lists Targets in a given project and location (GET /v1/{parent}/targets).",
      method: "GET",
      path: "/v1/{parent}/targets",
      operationId: "clouddeploy.projects.locations.targets.list",
      schema: z.object({ ...parentPath, ...globalQueryShape, ...pageShape }).strict(),
      pathKeys: ["parent"],
    }),
    operationTool({
      client,
      name: "create_target",
      description: "Creates a new Target in a given project and location (POST /v1/{parent}/targets).",
      method: "POST",
      path: "/v1/{parent}/targets",
      operationId: "clouddeploy.projects.locations.targets.create",
      schema: z
        .object({
          ...parentPath,
          ...globalQueryShape,
          requestId: z.string().optional().describe("Unique UUID to deduplicate retries."),
          targetId: z.string().optional().describe("Required. ID of the Target."),
          validateOnly: z.boolean().optional().describe("Validate without creating."),
          body: targetBody,
        })
        .strict(),
      pathKeys: ["parent"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "get_iam_policy",
      description: "Gets the access control policy for a resource (GET /v1/{resource}:getIamPolicy).",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "clouddeploy.projects.locations.targets.getIamPolicy",
      schema: z
        .object({
          ...resourcePath,
          ...globalQueryShape,
          "options.requestedPolicyVersion": z
            .number()
            .int()
            .optional()
            .describe("Maximum IAM policy version to format the policy with."),
        })
        .strict(),
      pathKeys: ["resource"],
    }),
    operationTool({
      client,
      name: "set_iam_policy",
      description: "Sets the access control policy on the specified resource (POST /v1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "clouddeploy.projects.locations.targets.setIamPolicy",
      schema: z
        .object({
          ...resourcePath,
          ...globalQueryShape,
          body: z
            .object({
              policy: policyBody.optional(),
              updateMask: z.string().optional().describe("Field mask of the policy fields to modify."),
            })
            .passthrough()
            .describe("SetIamPolicyRequest body."),
        })
        .strict(),
      pathKeys: ["resource"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "test_iam_permissions",
      description: "Returns permissions that a caller has on the resource (POST /v1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "clouddeploy.projects.locations.targets.testIamPermissions",
      schema: z
        .object({
          ...resourcePath,
          ...globalQueryShape,
          body: z
            .object({
              permissions: z.array(z.string()).optional().describe("Permissions to check for the resource."),
            })
            .passthrough()
            .describe("TestIamPermissionsRequest body."),
        })
        .strict(),
      pathKeys: ["resource"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "ignore_job",
      description: "Ignores the specified Job in a Rollout (POST /v1/{rollout}:ignoreJob).",
      method: "POST",
      path: "/v1/{rollout}:ignoreJob",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.ignoreJob",
      schema: z
        .object({
          ...rolloutPath,
          ...globalQueryShape,
          body: z
            .object({
              jobId: z.string().optional().describe("Job ID to ignore."),
              phaseId: z.string().optional().describe("Phase ID the Job belongs to."),
            })
            .passthrough()
            .describe("IgnoreJobRequest body."),
        })
        .strict(),
      pathKeys: ["rollout"],
      bodyKey: "body",
    }),
    operationTool({
      client,
      name: "retry_job",
      description: "Retries the specified Job in a Rollout (POST /v1/{rollout}:retryJob).",
      method: "POST",
      path: "/v1/{rollout}:retryJob",
      operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.retryJob",
      schema: z
        .object({
          ...rolloutPath,
          ...globalQueryShape,
          body: z
            .object({
              jobId: z.string().optional().describe("Job ID to retry."),
              phaseId: z.string().optional().describe("Phase ID the Job belongs to."),
            })
            .passthrough()
            .describe("RetryJobRequest body."),
        })
        .strict(),
      pathKeys: ["rollout"],
      bodyKey: "body",
    }),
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
