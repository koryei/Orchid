/**
 * Semantic MCP server for the Google Cloud Tasks API (v2beta2).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { CloudTasksClient } from "./client";
import { CloudTasksClient as CloudTasksClientImpl } from "./client";

/** Free-form JSON object. */
const jsonObject = z.record(z.string(), z.unknown());

const httpBody = z.object({
  contentType: z.string().optional(),
  data: z.string().optional(),
  extensions: z.array(jsonObject).optional(),
});

const expr = z.object({
  expression: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  location: z.string().optional(),
});

const binding = z.object({
  role: z.string().optional(),
  members: z.array(z.string()).optional(),
  condition: expr.optional(),
});

const policy = z.object({
  version: z.number().int().optional(),
  bindings: z.array(binding).optional(),
  etag: z.string().optional(),
});

const appEngineRouting = z.object({
  service: z.string().optional(),
  version: z.string().optional(),
  instance: z.string().optional(),
  host: z.string().optional(),
});

const oauthToken = z.object({
  serviceAccountEmail: z.string().optional(),
  scope: z.string().optional(),
});

const oidcToken = z.object({
  serviceAccountEmail: z.string().optional(),
  audience: z.string().optional(),
});

const httpMethod = z.enum([
  "HTTP_METHOD_UNSPECIFIED",
  "POST",
  "GET",
  "HEAD",
  "PUT",
  "DELETE",
  "PATCH",
  "OPTIONS",
]);

const responseView = z.enum(["VIEW_UNSPECIFIED", "BASIC", "FULL"]);

const httpRequest = z.object({
  url: z.string().optional(),
  httpMethod: httpMethod.optional(),
  headers: z.record(z.string(), z.string()).optional(),
  body: z.string().optional(),
  oauthToken: oauthToken.optional(),
  oidcToken: oidcToken.optional(),
});

const appEngineHttpRequest = z.object({
  httpMethod: httpMethod.optional(),
  relativeUrl: z.string().optional(),
  headers: z.record(z.string(), z.string()).optional(),
  payload: z.string().optional(),
  appEngineRouting: appEngineRouting.optional(),
});

const pullMessage = z.object({
  payload: z.string().optional(),
  tag: z.string().optional(),
});

const task = z.object({
  name: z.string().optional(),
  scheduleTime: z.string().optional(),
  createTime: z.string().optional(),
  appEngineHttpRequest: appEngineHttpRequest.optional(),
  httpRequest: httpRequest.optional(),
  pullMessage: pullMessage.optional(),
  view: z.string().optional(),
});

const rateLimits = z.object({
  maxDispatchesPerSecond: z.number().optional(),
  maxBurstSize: z.number().int().optional(),
  maxConcurrentTasks: z.number().int().optional(),
});

const retryConfig = z.object({
  maxAttempts: z.number().int().optional(),
  maxRetryDuration: z.string().optional(),
  minBackoff: z.string().optional(),
  maxBackoff: z.string().optional(),
  maxDoublings: z.number().int().optional(),
  unlimitedAttempts: z.boolean().optional(),
});

const queue = z.object({
  name: z.string().optional(),
  rateLimits: rateLimits.optional(),
  retryConfig: retryConfig.optional(),
  state: z.enum(["STATE_UNSPECIFIED", "RUNNING", "PAUSED", "DISABLED"]).optional(),
  taskTtl: z.string().optional(),
  tombstoneTtl: z.string().optional(),
  appEngineHttpTarget: z.object({ appEngineRoutingOverride: appEngineRouting.optional() }).optional(),
  pullTarget: z.object({}).optional(),
  httpTarget: z
    .object({
      uriOverride: z
        .object({
          scheme: z.enum(["SCHEME_UNSPECIFIED", "HTTP", "HTTPS"]).optional(),
          host: z.string().optional(),
          port: z.string().optional(),
          pathOverride: z.object({ path: z.string().optional() }).optional(),
          queryOverride: z.object({ queryParams: z.string().optional() }).optional(),
          uriOverrideEnforceMode: z
            .enum(["URI_OVERRIDE_ENFORCE_MODE_UNSPECIFIED", "IF_NOT_EXISTS", "ALWAYS"])
            .optional(),
        })
        .optional(),
      httpMethod: httpMethod.optional(),
      headerOverrides: z
        .array(
          z.object({
            header: z.object({ key: z.string().optional(), value: z.string().optional() }).optional(),
          }),
        )
        .optional(),
      oauthToken: oauthToken.optional(),
      oidcToken: oidcToken.optional(),
    })
    .optional(),
});

/** A resource name path parameter (`projects/.../locations/...`). */
const resourceName = z.string().min(1);

/** Query parameters common to every Google API method. */
const commonQuery = {
  "$.xgafv": z.string().optional(),
  access_token: z.string().optional(),
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: z.string().optional(),
  fields: z.string().optional(),
  key: z.string().optional(),
  oauth_token: z.string().optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().optional(),
  upload_protocol: z.string().optional(),
  uploadType: z.string().optional(),
};

const COMMON_QUERY_KEYS = Object.keys(commonQuery);

/** Build a strict input schema from path, body and query fields. */
function inputSchema<R extends z.ZodRawShape>(shape: R): z.ZodObject<R> {
  return z.object(shape).strict();
}

/** Collect the common Google query parameters from parsed tool input. */
function commonQueryOf(input: Record<string, unknown>): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  for (const key of COMMON_QUERY_KEYS) {
    const value = input[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
}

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
  readonly handler: (client: CloudTasksClient, args: unknown) => Promise<unknown>;
}

interface ToolInit<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: S;
  run: (client: CloudTasksClient, input: z.infer<S>) => Promise<unknown>;
}

/** Define a tool whose handler receives the parsed input. */
function tool<S extends z.ZodTypeAny>(init: ToolInit<S>): McpTool {
  return {
    name: init.name,
    description: init.description,
    method: init.method,
    path: init.path,
    operationId: init.operationId,
    inputSchema: init.inputSchema,
    handler: async (client, args) => init.run(client, init.inputSchema.parse(args)),
  };
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  tool({
    name: "update_queue_yaml",
    description:
      "Update queue list by uploading a queue.yaml file supplied as a YAML encoded string in the request body. New clients should use create_queue instead.",
    method: "POST",
    path: "/api/queue/update",
    operationId: "cloudtasks.api.queue.update",
    inputSchema: inputSchema({ body: httpBody, appId: z.string().optional(), ...commonQuery }),
    run: (client, input) =>
      client.updateQueue(input.body, { appId: input.appId }, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "delete_task",
    description:
      "Deletes a task. A task can be deleted if it is scheduled or dispatched, but not if it has completed successfully or permanently failed.",
    method: "DELETE",
    path: "/v2beta2/{name}",
    operationId: "cloudtasks.projects.locations.queues.tasks.delete",
    inputSchema: inputSchema({ name: resourceName, ...commonQuery }),
    run: (client, input) => client.deleteTask(input.name, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "get_task",
    description: "Gets a task, optionally selecting the response view (BASIC by default, FULL for payloads).",
    method: "GET",
    path: "/v2beta2/{name}",
    operationId: "cloudtasks.projects.locations.queues.tasks.get",
    inputSchema: inputSchema({ name: resourceName, responseView: responseView.optional(), ...commonQuery }),
    run: (client, input) =>
      client.getTask(input.name, { responseView: input.responseView }, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "patch_queue",
    description:
      "Updates a queue, creating it when it does not exist. A field mask selects which queue fields are updated.",
    method: "PATCH",
    path: "/v2beta2/{name}",
    operationId: "cloudtasks.projects.locations.queues.patch",
    inputSchema: inputSchema({ name: resourceName, queue, updateMask: z.string().optional(), ...commonQuery }),
    run: (client, input) =>
      client.patchQueue(input.name, input.queue, { updateMask: input.updateMask }, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "list_locations",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v2beta2/{name}/locations",
    operationId: "cloudtasks.projects.locations.list",
    inputSchema: inputSchema({
      name: resourceName,
      filter: z.string().optional(),
      pageSize: z.number().int().optional(),
      pageToken: z.string().optional(),
      ...commonQuery,
    }),
    run: (client, input) =>
      client.listLocations(
        input.name,
        { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken },
        { query: commonQueryOf(input) },
      ),
  }),
  tool({
    name: "acknowledge_task",
    description:
      "Acknowledges a pull task. The worker holding the lease must call this within the lease duration to mark the work finished.",
    method: "POST",
    path: "/v2beta2/{name}:acknowledge",
    operationId: "cloudtasks.projects.locations.queues.tasks.acknowledge",
    inputSchema: inputSchema({ name: resourceName, scheduleTime: z.string().optional(), ...commonQuery }),
    run: (client, input) =>
      client.acknowledgeTask(input.name, { scheduleTime: input.scheduleTime }, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "cancel_lease",
    description: "Cancels a pull task's lease by setting its schedule_time to now so another worker can lease it.",
    method: "POST",
    path: "/v2beta2/{name}:cancelLease",
    operationId: "cloudtasks.projects.locations.queues.tasks.cancelLease",
    inputSchema: inputSchema({
      name: resourceName,
      scheduleTime: z.string().optional(),
      responseView: responseView.optional(),
      ...commonQuery,
    }),
    run: (client, input) =>
      client.cancelLease(
        input.name,
        { scheduleTime: input.scheduleTime, responseView: input.responseView },
        { query: commonQueryOf(input) },
      ),
  }),
  tool({
    name: "pause_queue",
    description: "Pauses the queue, stopping task dispatch until it is resumed. Tasks can still be added.",
    method: "POST",
    path: "/v2beta2/{name}:pause",
    operationId: "cloudtasks.projects.locations.queues.pause",
    inputSchema: inputSchema({ name: resourceName, ...commonQuery }),
    run: (client, input) => client.pauseQueue(input.name, {}, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "purge_queue",
    description: "Purges a queue by deleting all of its tasks. A purge is irreversible and can take a minute.",
    method: "POST",
    path: "/v2beta2/{name}:purge",
    operationId: "cloudtasks.projects.locations.queues.purge",
    inputSchema: inputSchema({ name: resourceName, ...commonQuery }),
    run: (client, input) => client.purgeQueue(input.name, {}, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "renew_lease",
    description: "Renews the current lease of a pull task, extending it by a new duration starting from now.",
    method: "POST",
    path: "/v2beta2/{name}:renewLease",
    operationId: "cloudtasks.projects.locations.queues.tasks.renewLease",
    inputSchema: inputSchema({
      name: resourceName,
      scheduleTime: z.string().optional(),
      leaseDuration: z.string().optional(),
      responseView: responseView.optional(),
      ...commonQuery,
    }),
    run: (client, input) =>
      client.renewLease(
        input.name,
        { scheduleTime: input.scheduleTime, leaseDuration: input.leaseDuration, responseView: input.responseView },
        { query: commonQueryOf(input) },
      ),
  }),
  tool({
    name: "resume_queue",
    description: "Resumes a queue after it has been paused or disabled; the queue state becomes RUNNING.",
    method: "POST",
    path: "/v2beta2/{name}:resume",
    operationId: "cloudtasks.projects.locations.queues.resume",
    inputSchema: inputSchema({ name: resourceName, ...commonQuery }),
    run: (client, input) => client.resumeQueue(input.name, {}, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "run_task",
    description: "Forces a task to run now, even when the queue reached its rate limits or is paused.",
    method: "POST",
    path: "/v2beta2/{name}:run",
    operationId: "cloudtasks.projects.locations.queues.tasks.run",
    inputSchema: inputSchema({ name: resourceName, responseView: responseView.optional(), ...commonQuery }),
    run: (client, input) =>
      client.runTask(input.name, { responseView: input.responseView }, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "list_queues",
    description: "Lists queues in a location, returned in lexicographical order.",
    method: "GET",
    path: "/v2beta2/{parent}/queues",
    operationId: "cloudtasks.projects.locations.queues.list",
    inputSchema: inputSchema({
      parent: resourceName,
      filter: z.string().optional(),
      pageSize: z.number().int().optional(),
      pageToken: z.string().optional(),
      readMask: z.string().optional(),
      ...commonQuery,
    }),
    run: (client, input) =>
      client.listQueues(
        input.parent,
        {
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
          readMask: input.readMask,
        },
        { query: commonQueryOf(input) },
      ),
  }),
  tool({
    name: "create_queue",
    description: "Creates a queue in the given location. Tasks in the queue live at most 31 days.",
    method: "POST",
    path: "/v2beta2/{parent}/queues",
    operationId: "cloudtasks.projects.locations.queues.create",
    inputSchema: inputSchema({ parent: resourceName, queue, ...commonQuery }),
    run: (client, input) => client.createQueue(input.parent, input.queue, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "list_tasks",
    description: "Lists the tasks in a queue. Only the BASIC view is retrieved by default.",
    method: "GET",
    path: "/v2beta2/{parent}/tasks",
    operationId: "cloudtasks.projects.locations.queues.tasks.list",
    inputSchema: inputSchema({
      parent: resourceName,
      pageSize: z.number().int().optional(),
      pageToken: z.string().optional(),
      responseView: responseView.optional(),
      ...commonQuery,
    }),
    run: (client, input) =>
      client.listTasks(
        input.parent,
        { pageSize: input.pageSize, pageToken: input.pageToken, responseView: input.responseView },
        { query: commonQueryOf(input) },
      ),
  }),
  tool({
    name: "create_task",
    description: "Creates a task and adds it to a queue. Tasks cannot be updated after creation.",
    method: "POST",
    path: "/v2beta2/{parent}/tasks",
    operationId: "cloudtasks.projects.locations.queues.tasks.create",
    inputSchema: inputSchema({
      parent: resourceName,
      task: task.optional(),
      responseView: responseView.optional(),
      ...commonQuery,
    }),
    run: (client, input) =>
      client.createTask(
        input.parent,
        { task: input.task, responseView: input.responseView },
        { query: commonQueryOf(input) },
      ),
  }),
  tool({
    name: "lease_tasks",
    description: "Leases tasks from a pull queue for lease_duration so a worker can process them.",
    method: "POST",
    path: "/v2beta2/{parent}/tasks:lease",
    operationId: "cloudtasks.projects.locations.queues.tasks.lease",
    inputSchema: inputSchema({
      parent: resourceName,
      maxTasks: z.number().int().optional(),
      leaseDuration: z.string().optional(),
      filter: z.string().optional(),
      responseView: responseView.optional(),
      ...commonQuery,
    }),
    run: (client, input) =>
      client.leaseTasks(
        input.parent,
        {
          maxTasks: input.maxTasks,
          leaseDuration: input.leaseDuration,
          filter: input.filter,
          responseView: input.responseView,
        },
        { query: commonQueryOf(input) },
      ),
  }),
  tool({
    name: "buffer_task",
    description:
      "Creates and buffers a new task without an explicit Task message. The queue must have an HTTP target.",
    method: "POST",
    path: "/v2beta2/{queue}/tasks/{taskId}:buffer",
    operationId: "cloudtasks.projects.locations.queues.tasks.buffer",
    inputSchema: inputSchema({
      queue: resourceName,
      taskId: z.string().min(1),
      body: httpBody.optional(),
      ...commonQuery,
    }),
    run: (client, input) =>
      client.bufferTask(input.queue, input.taskId, { body: input.body }, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "get_iam_policy",
    description: "Gets the access control policy for a queue, returning an empty policy if none is set.",
    method: "POST",
    path: "/v2beta2/{resource}:getIamPolicy",
    operationId: "cloudtasks.projects.locations.queues.getIamPolicy",
    inputSchema: inputSchema({
      resource: resourceName,
      options: z.object({ requestedPolicyVersion: z.number().int().optional() }).optional(),
      ...commonQuery,
    }),
    run: (client, input) =>
      client.getIamPolicy(input.resource, { options: input.options }, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "set_iam_policy",
    description: "Sets the access control policy for a queue, replacing any existing policy.",
    method: "POST",
    path: "/v2beta2/{resource}:setIamPolicy",
    operationId: "cloudtasks.projects.locations.queues.setIamPolicy",
    inputSchema: inputSchema({ resource: resourceName, policy: policy.optional(), ...commonQuery }),
    run: (client, input) =>
      client.setIamPolicy(input.resource, { policy: input.policy }, { query: commonQueryOf(input) }),
  }),
  tool({
    name: "test_iam_permissions",
    description: "Returns the subset of requested permissions that the caller has on a queue.",
    method: "POST",
    path: "/v2beta2/{resource}:testIamPermissions",
    operationId: "cloudtasks.projects.locations.queues.testIamPermissions",
    inputSchema: inputSchema({
      resource: resourceName,
      permissions: z.array(z.string()).optional(),
      ...commonQuery,
    }),
    run: (client, input) =>
      client.testIamPermissions(input.resource, { permissions: input.permissions }, { query: commonQueryOf(input) }),
  }),
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: CloudTasksClient, name: string, args: unknown): Promise<unknown> {
  const entry = findTool(name);
  if (!entry) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return entry.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: CloudTasksClient = new CloudTasksClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
