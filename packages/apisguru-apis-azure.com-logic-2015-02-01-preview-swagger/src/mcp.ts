import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  type ClientOptions,
  type Workflow,
  type WorkflowAccessKey,
  type WorkflowAccessKeyListResult,
  type WorkflowListResult,
  type WorkflowRun,
  type WorkflowRunAction,
  type WorkflowRunActionListResult,
  type WorkflowRunListResult,
  type WorkflowSecretKeys,
  type WorkflowTrigger,
  type WorkflowTriggerHistory,
  type WorkflowTriggerHistoryListResult,
  type WorkflowTriggerListResult,
  type WorkflowVersion,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Logic Apps service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-logic-2015-02-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic`;
const WF = `${RG}/workflows/{workflowName}`;
const AK = `${WF}/accessKeys/{accessKeyName}`;
const RUN = `${WF}/runs/{runName}`;
const TRG = `${WF}/triggers/{triggerName}`;

const pathSegment = (description: string, max: number): z.ZodString =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[0-9a-zA-Z._()-]+$/)
    .describe(description);

const subscriptionIdSchema = pathSegment("The subscription id", 256);
const resourceGroupNameSchema = pathSegment("The resource group name", 90);
const workflowNameSchema = pathSegment("The workflow name", 80);
const accessKeyNameSchema = pathSegment("The workflow access key name", 80);
const runNameSchema = pathSegment("The workflow run name", 80);
const actionNameSchema = pathSegment("The workflow run action name", 80);
const triggerNameSchema = pathSegment("The workflow trigger name", 80);
const historyNameSchema = pathSegment("The workflow trigger history name", 80);
const versionIdSchema = pathSegment("The workflow version id", 80);

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Client API version override (defaults to 2015-02-01-preview)");

const listFields = {
  top: z.number().int().positive().optional().describe("The number of items to be included in the result"),
  filter: z.string().max(2048).optional().describe("The filter to apply on the operation"),
};

const MAX_JSON_DEPTH = 8;
const MAX_ARRAY_ITEMS = 256;
const MAX_COLLECTION_KEYS = 256;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Iteratively bound a free-form JSON value: rejects prototype-polluting keys,
 * excessive nesting (stack exhaustion) and oversized collections.
 */
function boundJsonIssue(value: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    if (item.depth > MAX_JSON_DEPTH) {
      return `JSON payload nesting exceeds ${MAX_JSON_DEPTH} levels`;
    }
    if (Array.isArray(item.value)) {
      if (item.value.length > MAX_ARRAY_ITEMS) {
        return "JSON array too large";
      }
      for (const entry of item.value) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    } else if (item.value !== null && typeof item.value === "object") {
      const keys = Object.keys(item.value);
      if (keys.length > MAX_COLLECTION_KEYS) {
        return "JSON object has too many keys";
      }
      for (const key of keys) {
        if (DANGEROUS_KEYS.has(key)) {
          return `Unsafe object key: ${key}`;
        }
        stack.push({ value: (item.value as Record<string, unknown>)[key], depth: item.depth + 1 });
      }
    }
  }
  return null;
}

const jsonObjectSchema = z
  .record(z.unknown())
  .superRefine((value, ctx) => {
    const issue = boundJsonIssue(value);
    if (issue) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
    }
  })
  .describe("Free-form JSON object (bounded depth, no prototype keys)");

const shortText = z.string().max(1024);

const workflowStateSchema = z.enum(["NotSpecified", "Enabled", "Disabled", "Deleted", "Suspended"]);
const workflowParameterTypeSchema = z.enum([
  "NotSpecified",
  "String",
  "SecureString",
  "Int",
  "Float",
  "Bool",
  "Array",
  "Object",
  "SecureObject",
]);
const keyTypeSchema = z.enum(["NotSpecified", "Primary", "Secondary"]);

const workflowParameterSchema = z
  .object({
    metadata: jsonObjectSchema.optional(),
    type: workflowParameterTypeSchema.optional(),
    value: jsonObjectSchema.optional(),
  })
  .strict();

const workflowBodySchema = z
  .object({
    id: shortText.optional(),
    location: shortText.optional(),
    name: shortText.optional(),
    tags: z.record(shortText).optional(),
    type: shortText.optional(),
    properties: z
      .object({
        accessEndpoint: shortText.optional(),
        changedTime: shortText.optional(),
        createdTime: shortText.optional(),
        definition: jsonObjectSchema.optional(),
        parameters: z.record(workflowParameterSchema).optional(),
        provisioningState: z.enum(["NotSpecified", "Moving", "Succeeded"]).optional(),
        state: workflowStateSchema.optional(),
        version: shortText.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The workflow resource payload");

const accessKeyBodySchema = z
  .object({
    id: shortText.optional(),
    name: shortText.optional(),
    type: shortText.optional(),
    properties: z
      .object({
        notAfter: shortText.optional(),
        notBefore: shortText.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The workflow access key payload");

const regenerateSchema = z
  .object({ keyType: keyTypeSchema.optional() })
  .strict()
  .describe("The secret key regeneration parameters");

const runWorkflowSchema = z
  .object({
    name: z.string().max(256).optional().describe("The name of the workflow run trigger"),
    outputs: jsonObjectSchema.optional().describe("The outputs of the workflow run trigger"),
  })
  .strict()
  .describe("The workflow run parameters");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw).slice(0, 500);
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();
  const resourceGroupSchema = z
    .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema, apiVersion: apiVersionSchema })
    .strict();
  const workflowSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      workflowName: workflowNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict();
  const workflowListSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      workflowName: workflowNameSchema,
      ...listFields,
      apiVersion: apiVersionSchema,
    })
    .strict();
  const accessKeySchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      workflowName: workflowNameSchema,
      accessKeyName: accessKeyNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict();
  const runSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      workflowName: workflowNameSchema,
      runName: runNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict();
  const triggerSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      workflowName: workflowNameSchema,
      triggerName: triggerNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict();

  return [
    {
      name: "workflows_list_by_subscription",
      description: `Gets a list of workflows by subscription from GET ${SUB}/providers/Microsoft.Logic/workflows.`,
      method: "GET",
      path: `${SUB}/providers/Microsoft.Logic/workflows`,
      operationId: "Workflows_ListBySubscription",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema, ...listFields, apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema, ...listFields, apiVersion: apiVersionSchema }).strict(),
          input,
          async (p): Promise<WorkflowListResult> =>
            client.workflowsListBySubscription(
              { subscriptionId: p.subscriptionId },
              { top: p.top, filter: p.filter },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "workflows_list_by_resource_group",
      description: `Gets a list of workflows by resource group from GET ${RG}/workflows.`,
      method: "GET",
      path: `${RG}/workflows`,
      operationId: "Workflows_ListByResourceGroup",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          ...listFields,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              ...listFields,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<WorkflowListResult> =>
            client.workflowsListByResourceGroup(
              { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
              { top: p.top, filter: p.filter },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "workflows_delete",
      description: `Deletes a workflow via DELETE ${WF}.`,
      method: "DELETE",
      path: WF,
      operationId: "Workflows_Delete",
      inputSchema: workflowSchema,
      handler: (input) =>
        run(workflowSchema, input, async (p): Promise<null> => {
          await client.workflowsDelete(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, workflowName: p.workflowName },
            { apiVersion: p.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "workflows_get",
      description: `Gets a workflow via GET ${WF}.`,
      method: "GET",
      path: WF,
      operationId: "Workflows_Get",
      inputSchema: workflowSchema,
      handler: (input) =>
        run(workflowSchema, input, async (p): Promise<Workflow> =>
          client.workflowsGet(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, workflowName: p.workflowName },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "workflows_update",
      description: `Updates a workflow via PATCH ${WF}.`,
      method: "PATCH",
      path: WF,
      operationId: "Workflows_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workflowName: workflowNameSchema,
          body: workflowBodySchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workflowName: workflowNameSchema,
              body: workflowBodySchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<Workflow> =>
            client.workflowsUpdate(
              { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, workflowName: p.workflowName },
              p.body,
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "workflows_create_or_update",
      description: `Creates or updates a workflow via PUT ${WF}.`,
      method: "PUT",
      path: WF,
      operationId: "Workflows_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workflowName: workflowNameSchema,
          body: workflowBodySchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workflowName: workflowNameSchema,
              body: workflowBodySchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<Workflow> =>
            client.workflowsCreateOrUpdate(
              { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, workflowName: p.workflowName },
              p.body,
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "workflow_access_keys_list",
      description: `Gets a list of workflow access keys from GET ${WF}/accessKeys.`,
      method: "GET",
      path: `${WF}/accessKeys`,
      operationId: "WorkflowAccessKeys_List",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workflowName: workflowNameSchema,
          top: listFields.top,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workflowName: workflowNameSchema,
              top: listFields.top,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<WorkflowAccessKeyListResult> =>
            client.workflowAccessKeysList(
              { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, workflowName: p.workflowName },
              p.top,
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "workflow_access_keys_delete",
      description: `Deletes a workflow access key via DELETE ${AK}.`,
      method: "DELETE",
      path: AK,
      operationId: "WorkflowAccessKeys_Delete",
      inputSchema: accessKeySchema,
      handler: (input) =>
        run(accessKeySchema, input, async (p): Promise<null> => {
          await client.workflowAccessKeysDelete(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              workflowName: p.workflowName,
              accessKeyName: p.accessKeyName,
            },
            { apiVersion: p.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "workflow_access_keys_get",
      description: `Gets a workflow access key via GET ${AK}.`,
      method: "GET",
      path: AK,
      operationId: "WorkflowAccessKeys_Get",
      inputSchema: accessKeySchema,
      handler: (input) =>
        run(accessKeySchema, input, async (p): Promise<WorkflowAccessKey> =>
          client.workflowAccessKeysGet(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              workflowName: p.workflowName,
              accessKeyName: p.accessKeyName,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "workflow_access_keys_create_or_update",
      description: `Creates or updates a workflow access key via PUT ${AK}.`,
      method: "PUT",
      path: AK,
      operationId: "WorkflowAccessKeys_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workflowName: workflowNameSchema,
          accessKeyName: accessKeyNameSchema,
          body: accessKeyBodySchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workflowName: workflowNameSchema,
              accessKeyName: accessKeyNameSchema,
              body: accessKeyBodySchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<WorkflowAccessKey> =>
            client.workflowAccessKeysCreateOrUpdate(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                workflowName: p.workflowName,
                accessKeyName: p.accessKeyName,
              },
              p.body,
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "workflow_access_keys_list_secret_keys",
      description: `Lists secret keys via POST ${AK}/list.`,
      method: "POST",
      path: `${AK}/list`,
      operationId: "WorkflowAccessKeys_ListSecretKeys",
      inputSchema: accessKeySchema,
      handler: (input) =>
        run(accessKeySchema, input, async (p): Promise<WorkflowSecretKeys> =>
          client.workflowAccessKeysListSecretKeys(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              workflowName: p.workflowName,
              accessKeyName: p.accessKeyName,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "workflow_access_keys_regenerate_secret_key",
      description: `Regenerates a secret key via POST ${AK}/regenerate.`,
      method: "POST",
      path: `${AK}/regenerate`,
      operationId: "WorkflowAccessKeys_RegenerateSecretKey",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workflowName: workflowNameSchema,
          accessKeyName: accessKeyNameSchema,
          body: regenerateSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workflowName: workflowNameSchema,
              accessKeyName: accessKeyNameSchema,
              body: regenerateSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<WorkflowSecretKeys> =>
            client.workflowAccessKeysRegenerateSecretKey(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                workflowName: p.workflowName,
                accessKeyName: p.accessKeyName,
              },
              p.body,
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "workflows_disable",
      description: `Disables a workflow via POST ${WF}/disable.`,
      method: "POST",
      path: `${WF}/disable`,
      operationId: "Workflows_Disable",
      inputSchema: workflowSchema,
      handler: (input) =>
        run(workflowSchema, input, async (p): Promise<null> => {
          await client.workflowsDisable(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, workflowName: p.workflowName },
            { apiVersion: p.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "workflows_enable",
      description: `Enables a workflow via POST ${WF}/enable.`,
      method: "POST",
      path: `${WF}/enable`,
      operationId: "Workflows_Enable",
      inputSchema: workflowSchema,
      handler: (input) =>
        run(workflowSchema, input, async (p): Promise<null> => {
          await client.workflowsEnable(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, workflowName: p.workflowName },
            { apiVersion: p.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "workflows_run",
      description: `Runs a workflow via POST ${WF}/run.`,
      method: "POST",
      path: `${WF}/run`,
      operationId: "Workflows_Run",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workflowName: workflowNameSchema,
          body: runWorkflowSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workflowName: workflowNameSchema,
              body: runWorkflowSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<WorkflowRun> =>
            client.workflowsRun(
              { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, workflowName: p.workflowName },
              p.body,
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "workflow_runs_list",
      description: `Gets a list of workflow runs from GET ${WF}/runs.`,
      method: "GET",
      path: `${WF}/runs`,
      operationId: "WorkflowRuns_List",
      inputSchema: workflowListSchema,
      handler: (input) =>
        run(workflowListSchema, input, async (p): Promise<WorkflowRunListResult> =>
          client.workflowRunsList(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, workflowName: p.workflowName },
            { top: p.top, filter: p.filter },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "workflow_runs_get",
      description: `Gets a workflow run via GET ${RUN}.`,
      method: "GET",
      path: RUN,
      operationId: "WorkflowRuns_Get",
      inputSchema: runSchema,
      handler: (input) =>
        run(runSchema, input, async (p): Promise<WorkflowRun> =>
          client.workflowRunsGet(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              workflowName: p.workflowName,
              runName: p.runName,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "workflow_run_actions_list",
      description: `Gets a list of workflow run actions from GET ${RUN}/actions.`,
      method: "GET",
      path: `${RUN}/actions`,
      operationId: "WorkflowRunActions_List",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workflowName: workflowNameSchema,
          runName: runNameSchema,
          ...listFields,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workflowName: workflowNameSchema,
              runName: runNameSchema,
              ...listFields,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<WorkflowRunActionListResult> =>
            client.workflowRunActionsList(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                workflowName: p.workflowName,
                runName: p.runName,
              },
              { top: p.top, filter: p.filter },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "workflow_run_actions_get",
      description: `Gets a workflow run action via GET ${RUN}/actions/{actionName}.`,
      method: "GET",
      path: `${RUN}/actions/{actionName}`,
      operationId: "WorkflowRunActions_Get",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workflowName: workflowNameSchema,
          runName: runNameSchema,
          actionName: actionNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workflowName: workflowNameSchema,
              runName: runNameSchema,
              actionName: actionNameSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<WorkflowRunAction> =>
            client.workflowRunActionsGet(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                workflowName: p.workflowName,
                runName: p.runName,
                actionName: p.actionName,
              },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "workflow_runs_cancel",
      description: `Cancels a workflow run via POST ${RUN}/cancel.`,
      method: "POST",
      path: `${RUN}/cancel`,
      operationId: "WorkflowRuns_Cancel",
      inputSchema: runSchema,
      handler: (input) =>
        run(runSchema, input, async (p): Promise<null> => {
          await client.workflowRunsCancel(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              workflowName: p.workflowName,
              runName: p.runName,
            },
            { apiVersion: p.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "workflow_triggers_list",
      description: `Gets a list of workflow triggers from GET ${WF}/triggers/.`,
      method: "GET",
      path: `${WF}/triggers/`,
      operationId: "WorkflowTriggers_List",
      inputSchema: workflowListSchema,
      handler: (input) =>
        run(workflowListSchema, input, async (p): Promise<WorkflowTriggerListResult> =>
          client.workflowTriggersList(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, workflowName: p.workflowName },
            { top: p.top, filter: p.filter },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "workflow_triggers_get",
      description: `Gets a workflow trigger via GET ${TRG}.`,
      method: "GET",
      path: TRG,
      operationId: "WorkflowTriggers_Get",
      inputSchema: triggerSchema,
      handler: (input) =>
        run(triggerSchema, input, async (p): Promise<WorkflowTrigger> =>
          client.workflowTriggersGet(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              workflowName: p.workflowName,
              triggerName: p.triggerName,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "workflow_trigger_histories_list",
      description: `Gets a list of workflow trigger histories from GET ${TRG}/histories.`,
      method: "GET",
      path: `${TRG}/histories`,
      operationId: "WorkflowTriggerHistories_List",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workflowName: workflowNameSchema,
          triggerName: triggerNameSchema,
          ...listFields,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workflowName: workflowNameSchema,
              triggerName: triggerNameSchema,
              ...listFields,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<WorkflowTriggerHistoryListResult> =>
            client.workflowTriggerHistoriesList(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                workflowName: p.workflowName,
                triggerName: p.triggerName,
              },
              { top: p.top, filter: p.filter },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "workflow_trigger_histories_get",
      description: `Gets a workflow trigger history via GET ${TRG}/histories/{historyName}.`,
      method: "GET",
      path: `${TRG}/histories/{historyName}`,
      operationId: "WorkflowTriggerHistories_Get",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workflowName: workflowNameSchema,
          triggerName: triggerNameSchema,
          historyName: historyNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workflowName: workflowNameSchema,
              triggerName: triggerNameSchema,
              historyName: historyNameSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<WorkflowTriggerHistory> =>
            client.workflowTriggerHistoriesGet(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                workflowName: p.workflowName,
                triggerName: p.triggerName,
                historyName: p.historyName,
              },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "workflow_triggers_run",
      description: `Runs a workflow trigger via POST ${TRG}/run.`,
      method: "POST",
      path: `${TRG}/run`,
      operationId: "WorkflowTriggers_Run",
      inputSchema: triggerSchema,
      handler: (input) =>
        run(triggerSchema, input, async (p): Promise<null> => {
          await client.workflowTriggersRun(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              workflowName: p.workflowName,
              triggerName: p.triggerName,
            },
            { apiVersion: p.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "workflows_validate",
      description: `Validates a workflow via POST ${WF}/validate.`,
      method: "POST",
      path: `${WF}/validate`,
      operationId: "Workflows_Validate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workflowName: workflowNameSchema,
          body: workflowBodySchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workflowName: workflowNameSchema,
              body: workflowBodySchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<null> => {
            await client.workflowsValidate(
              { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, workflowName: p.workflowName },
              p.body,
              { apiVersion: p.apiVersion }
            );
            return null;
          }
        ),
    },
    {
      name: "workflow_versions_get",
      description: `Gets a workflow version via GET ${WF}/versions/{versionId}.`,
      method: "GET",
      path: `${WF}/versions/{versionId}`,
      operationId: "WorkflowVersions_Get",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          workflowName: workflowNameSchema,
          versionId: versionIdSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              workflowName: workflowNameSchema,
              versionId: versionIdSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<WorkflowVersion> =>
            client.workflowVersionsGet(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                workflowName: p.workflowName,
                versionId: p.versionId,
              },
              { apiVersion: p.apiVersion }
            )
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
