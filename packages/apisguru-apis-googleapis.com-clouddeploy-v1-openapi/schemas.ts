/**
 * Zod vocabulary of the Cloud Deploy MCP surface: the shared Google query
 * parameters, the pagination parameters and the request body schemas. The
 * per-tool input schema is assembled from a row's path parameter, its query
 * parameters and its body, so no schema is typed out twice.
 */
import { z } from "zod";
import { MAX_STRING_CHARS } from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/mcp-kit";

const reqStr = (text: string): z.ZodString => z.string().min(1).max(MAX_STRING_CHARS).describe(text);
const optStr = (text: string): z.ZodOptional<z.ZodString> =>
  z.string().max(MAX_STRING_CHARS).optional().describe(text);
const optBool = (text: string): z.ZodOptional<z.ZodBoolean> => z.boolean().optional().describe(text);
const optInt = (text: string): z.ZodOptional<z.ZodNumber> => z.number().int().optional().describe(text);
const stringMap = (text: string): z.ZodOptional<z.ZodRecord<z.ZodString>> =>
  z.record(z.string().max(MAX_STRING_CHARS)).optional().describe(text);

/** Required path parameter schema of one operation. */
export const pathSchema = (param: string): z.ZodString => reqStr(`Required. Resource name for ${param}.`);

/** Query parameters shared by every Google API operation. */
export const globalQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: optStr("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: optStr("JSONP callback name."),
  fields: optStr("Selector specifying which fields to include in a partial response."),
  key: optStr("API key identifying the project for quota and reports."),
  oauth_token: optStr("OAuth 2.0 token for the current user."),
  prettyPrint: optBool("Returns response with indentation and line breaks."),
  quotaUser: optStr("Arbitrary quota identity, at most 40 characters."),
  uploadType: optStr("Legacy upload protocol for media."),
  upload_protocol: optStr("Upload protocol for media."),
};

/** Pagination parameters shared by collection endpoints. */
export const pageShape = {
  filter: optStr("Filter expression in AIP-160 syntax."),
  orderBy: optStr("Field to sort results by."),
  pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum number of results to return."),
  pageToken: optStr("Page token received from a previous call."),
};

/** Query parameters reused across the mutating operations. */
export const requestIdQuery = optStr("Unique UUID to deduplicate retries.");
export const validateOnlyQuery = optBool("Validate without applying the change.");

const recordBody = (label: string): z.ZodTypeAny => z.record(z.unknown()).describe(label);

const resourceBody = (label: string, extra: Record<string, z.ZodTypeAny> = {}): z.ZodTypeAny =>
  z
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

/** Extra query parameters of one operation, keyed by wire name. */
export const extraQueryOf: Readonly<Record<string, Record<string, z.ZodTypeAny>>> = {
  deleteTarget: {
    allowMissing: optBool("Succeed when the Target is already deleted."),
    etag: optStr("Checksum of the Target to delete."),
    requestId: requestIdQuery,
    validateOnly: validateOnlyQuery,
  },
  patchTarget: {
    allowMissing: optBool("Create the Target when it does not exist."),
    requestId: requestIdQuery,
    updateMask: optStr("Field mask of the fields to overwrite."),
    validateOnly: validateOnlyQuery,
  },
  createAutomation: {
    automationId: optStr("Required. ID of the Automation."),
    requestId: requestIdQuery,
    validateOnly: validateOnlyQuery,
  },
  createCustomTargetType: {
    customTargetTypeId: optStr("Required. ID of the CustomTargetType."),
    requestId: requestIdQuery,
    validateOnly: validateOnlyQuery,
  },
  createDeliveryPipeline: {
    deliveryPipelineId: optStr("Required. ID of the DeliveryPipeline."),
    requestId: requestIdQuery,
    validateOnly: validateOnlyQuery,
  },
  createRelease: {
    releaseId: optStr("Required. ID of the Release."),
    requestId: requestIdQuery,
    validateOnly: validateOnlyQuery,
  },
  createRollout: {
    requestId: requestIdQuery,
    rolloutId: optStr("Required. ID of the Rollout."),
    startingPhaseId: optStr("Starting phase ID, first phase when empty."),
    validateOnly: validateOnlyQuery,
  },
  createTarget: {
    requestId: requestIdQuery,
    targetId: optStr("Required. ID of the Target."),
    validateOnly: validateOnlyQuery,
  },
  getIamPolicy: {
    "options.requestedPolicyVersion": optInt("Maximum IAM policy version to format the policy with."),
  },
};

/** Request body schema of one operation, keyed by SDK method name. */
export const bodyOf: Readonly<Record<string, z.ZodTypeAny>> = {
  patchTarget: resourceBody("Cloud Deploy Target resource body.", {
    requireApproval: optBool("Whether the Target requires approval."),
    deployParameters: stringMap("Deploy parameters for this target."),
  }),
  abandonRelease: recordBody("AbandonReleaseRequest body."),
  advanceRollout: z
    .object({ phaseId: optStr("Phase ID to advance the Rollout to.") })
    .passthrough()
    .describe("AdvanceRolloutRequest body."),
  approveRollout: z
    .object({ approved: optBool("True approves, false rejects.") })
    .passthrough()
    .describe("ApproveRolloutRequest body."),
  cancelOperation: recordBody("CancelOperationRequest body."),
  rollbackTarget: z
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
  terminateJobRun: recordBody("TerminateJobRunRequest body."),
  createAutomation: resourceBody("Cloud Deploy Automation resource body.", {
    serviceAccount: optStr("IAM service account used by the automation."),
    suspended: optBool("Deactivates the automation when true."),
  }),
  createCustomTargetType: resourceBody("Cloud Deploy CustomTargetType resource body."),
  createDeliveryPipeline: resourceBody("Cloud Deploy DeliveryPipeline resource body.", {
    suspended: optBool("Suspends creation of new releases and rollouts."),
  }),
  createRelease: resourceBody("Cloud Deploy Release resource body.", {
    skaffoldVersion: optStr("Skaffold version to render with."),
    skaffoldConfigUri: optStr("Cloud Storage URI of the Skaffold archive."),
    skaffoldConfigPath: optStr("Path of the Skaffold config inside the archive."),
  }),
  createRollout: resourceBody("Cloud Deploy Rollout resource body.", {
    targetId: optStr("ID of the Target being deployed to."),
  }),
  createTarget: resourceBody("Cloud Deploy Target resource body.", {
    requireApproval: optBool("Whether the Target requires approval."),
    deployParameters: stringMap("Deploy parameters for this target."),
  }),
  setIamPolicy: z
    .object({
      policy: z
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
        .optional()
        .describe("IAM policy document."),
      updateMask: optStr("Field mask of the policy fields to modify."),
    })
    .passthrough()
    .describe("SetIamPolicyRequest body."),
  testIamPermissions: z
    .object({
      permissions: z.array(z.string().max(MAX_STRING_CHARS)).max(1000).optional().describe("Permissions."),
    })
    .passthrough()
    .describe("TestIamPermissionsRequest body."),
  ignoreJob: z
    .object({ jobId: optStr("Job ID to ignore."), phaseId: optStr("Phase ID the Job belongs to.") })
    .passthrough()
    .describe("IgnoreJobRequest body."),
  retryJob: z
    .object({ jobId: optStr("Job ID to retry."), phaseId: optStr("Phase ID the Job belongs to.") })
    .passthrough()
    .describe("RetryJobRequest body."),
};

/** One line summaries of every operation, keyed by SDK method name. */
export const summaryOf: Readonly<Record<string, string>> = {
  deleteTarget: "Deletes a single Target.",
  getTarget: "Gets details of a single Target.",
  patchTarget: "Updates the parameters of a single Target.",
  listLocations: "Lists information about the supported locations for this service.",
  listOperations: "Lists operations that match the specified filter.",
  abandonRelease: "Abandons a Release in the Delivery Pipeline.",
  advanceRollout: "Advances a Rollout in a given project and location.",
  approveRollout: "Approves a Rollout.",
  cancelOperation: "Starts asynchronous cancellation on a long-running operation.",
  rollbackTarget: "Creates a Rollout to roll back the specified target.",
  terminateJobRun: "Terminates a Job Run in a given project and location.",
  listAutomationRuns: "Lists AutomationRuns in a given project and location.",
  listAutomations: "Lists Automations in a given project and location.",
  createAutomation: "Creates a new Automation in a given project and location.",
  listCustomTargetTypes: "Lists CustomTargetTypes in a given project and location.",
  createCustomTargetType: "Creates a new CustomTargetType in a given project and location.",
  listDeliveryPipelines: "Lists DeliveryPipelines in a given project and location.",
  createDeliveryPipeline: "Creates a new DeliveryPipeline in a given project and location.",
  listJobRuns: "Lists JobRuns in a given project and location.",
  listReleases: "Lists Releases in a given project and location.",
  createRelease: "Creates a new Release in a given project and location.",
  listRollouts: "Lists Rollouts in a given project and location.",
  createRollout: "Creates a new Rollout in a given project and location.",
  listTargets: "Lists Targets in a given project and location.",
  createTarget: "Creates a new Target in a given project and location.",
  getIamPolicy: "Gets the access control policy for a resource.",
  setIamPolicy: "Sets the access control policy on the specified resource.",
  testIamPermissions: "Returns permissions that a caller has on the resource.",
  ignoreJob: "Ignores the specified Job in a Rollout.",
  retryJob: "Retries the specified Job in a Rollout.",
};

/** Operations whose response is a paginated collection. */
export const PAGED: ReadonlySet<string> = new Set<string>([
  "listLocations",
  "listOperations",
  "listAutomationRuns",
  "listAutomations",
  "listCustomTargetTypes",
  "listDeliveryPipelines",
  "listJobRuns",
  "listReleases",
  "listRollouts",
  "listTargets",
]);

/** `listTargets` becomes the MCP tool name `list_targets`. */
export function toolName(methodName: string): string {
  return methodName.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}
