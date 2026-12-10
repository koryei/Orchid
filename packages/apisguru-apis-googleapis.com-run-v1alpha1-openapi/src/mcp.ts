/**
 * Semantic MCP server for the Cloud Run Admin API (v1alpha1).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client. Tools carry the `method` and `path` of the operation they wrap so the
 * MCP surface can be matched against the OpenAPI document one to one.
 */
import { z } from "zod";
import { RunClient, expandPath, type Empty, type Job, type JsonObject, type ListJobsResponse } from "./client";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RunClient) => Promise<unknown>;
}

let sharedClient: RunClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RunClient {
  if (sharedClient === null) {
    sharedClient = new RunClient();
  }
  return sharedClient;
}

const JOB_NAME_PATH = "/apis/run.googleapis.com/v1alpha1/{name}";
const JOBS_PATH = "/apis/run.googleapis.com/v1alpha1/{parent}/jobs";

const requestParamsShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z
    .string()
    .optional()
    .describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key of the calling project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Arbitrary string of at most 40 characters used for quota purposes."),
  upload_protocol: z.string().optional().describe("Upload protocol, for example raw."),
  uploadType: z.string().optional().describe("Legacy upload protocol, for example media."),
};

const requestParamsSchema = z.object(requestParamsShape);

const nameSchema = z
  .string()
  .min(1)
  .describe(
    "Required. The name of the job. For Cloud Run (fully managed), replace {namespace_id} with the project ID or number."
  );

const parentSchema = z
  .string()
  .min(1)
  .describe(
    "Required. The namespace of the jobs. For Cloud Run (fully managed), replace {namespace_id} with the project ID or number."
  );

const resourceQuantitySchema = z
  .object({
    limits: z
      .record(z.string())
      .optional()
      .describe("Maximum amount of compute resources allowed (memory and CPU)."),
    requests: z
      .record(z.string())
      .optional()
      .describe("Minimum amount of compute resources required (memory and CPU)."),
  })
  .describe("Compute resource requirements of a container.");

const localObjectReferenceSchema = z
  .object({ name: z.string().optional().describe("Name of the referent.") })
  .describe("Reference to another object in the same namespace.");

const configMapKeySelectorSchema = z
  .object({
    key: z.string().optional().describe("The key to select."),
    localObjectReference: localObjectReferenceSchema.optional(),
    name: z.string().optional().describe("The ConfigMap to select from."),
    optional: z.boolean().optional().describe("Whether the ConfigMap or its key must be defined."),
  })
  .describe("Selects a key of a ConfigMap.");

const secretKeySelectorSchema = z
  .object({
    key: z.string().optional().describe("The key of the secret to select from."),
    localObjectReference: localObjectReferenceSchema.optional(),
    name: z.string().optional().describe("The name of the secret in Cloud Secret Manager."),
    optional: z.boolean().optional().describe("Whether the Secret or its key must be defined."),
  })
  .describe("Selects a key of a Secret.");

const envVarSchema = z
  .object({
    name: z.string().describe("Name of the environment variable. Must be a C_IDENTIFIER."),
    value: z.string().optional().describe("Value of the environment variable."),
    valueFrom: z
      .object({
        configMapKeyRef: configMapKeySelectorSchema.optional(),
        secretKeyRef: secretKeySelectorSchema.optional(),
      })
      .optional()
      .describe("Source for the environment variable's value."),
  })
  .describe("An environment variable present in a container.");

const containerPortSchema = z
  .object({
    containerPort: z.number().int().optional().describe("Port the container listens on."),
    name: z.string().optional().describe("Protocol name: http1 or h2c."),
    protocol: z.string().optional().describe("Protocol for the port. Must be TCP."),
  })
  .describe("A network port in a single container.");

const probeSchema = z
  .object({
    exec: z.object({ command: z.array(z.string()).optional() }).optional(),
    failureThreshold: z.number().int().optional(),
    grpc: z.object({ port: z.number().int().optional(), service: z.string().optional() }).optional(),
    httpGet: z
      .object({
        host: z.string().optional(),
        httpHeaders: z
          .array(z.object({ name: z.string().optional(), value: z.string().optional() }))
          .optional(),
        path: z.string().optional(),
        scheme: z.string().optional(),
      })
      .optional(),
    initialDelaySeconds: z.number().int().optional(),
    periodSeconds: z.number().int().optional(),
    successThreshold: z.number().int().optional(),
    tcpSocket: z
      .object({ host: z.string().optional(), port: z.number().int().optional() })
      .optional(),
    timeoutSeconds: z.number().int().optional(),
  })
  .describe("A health check performed against a container.");

const volumeMountSchema = z
  .object({
    mountPath: z.string().optional().describe("Path at which the volume is mounted."),
    name: z.string().optional().describe("Name of the volume to mount."),
    readOnly: z.boolean().optional().describe("Whether the mount is read-only."),
    subPath: z.string().optional().describe("Sub-path of the volume to mount."),
  })
  .describe("A mounting of a volume within a container.");

const containerSchema = z
  .object({
    args: z.array(z.string()).optional().describe("Arguments to the entrypoint."),
    command: z.array(z.string()).optional().describe("Entrypoint array."),
    env: z.array(envVarSchema).optional().describe("Environment variables to set."),
    envFrom: z
      .array(
        z.object({
          configMapRef: z
            .object({
              localObjectReference: localObjectReferenceSchema.optional(),
              name: z.string().optional(),
              optional: z.boolean().optional(),
            })
            .optional(),
          prefix: z.string().optional(),
          secretRef: z
            .object({
              localObjectReference: localObjectReferenceSchema.optional(),
              name: z.string().optional(),
              optional: z.boolean().optional(),
            })
            .optional(),
        })
      )
      .optional()
      .describe("Sources populating the container environment."),
    image: z.string().optional().describe("Container image URL."),
    imagePullPolicy: z.string().optional().describe("Always, Never or IfNotPresent."),
    livenessProbe: probeSchema.optional(),
    name: z.string().optional().describe("Name of the container as a DNS_LABEL."),
    ports: z.array(containerPortSchema).optional().describe("Ports to expose."),
    readinessProbe: probeSchema.optional(),
    resources: resourceQuantitySchema.optional(),
    securityContext: z
      .object({ runAsUser: z.number().int().optional() })
      .optional()
      .describe("Security options the container runs with."),
    startupProbe: probeSchema.optional(),
    terminationMessagePath: z.string().optional(),
    terminationMessagePolicy: z.string().optional(),
    volumeMounts: z.array(volumeMountSchema).optional(),
    workingDir: z.string().optional().describe("Working directory of the container."),
  })
  .describe("A single application container.");

const keyToPathSchema = z
  .object({
    key: z.string().optional().describe("The key to project."),
    mode: z.number().int().optional().describe("Mode bits to use on this file."),
    path: z.string().optional().describe("Relative path of the file to map the key to."),
  })
  .describe("Maps a string key to a path within a volume.");

const volumeSchema = z
  .object({
    configMap: z
      .object({
        defaultMode: z.number().int().optional(),
        items: z.array(keyToPathSchema).optional(),
        name: z.string().optional(),
        optional: z.boolean().optional(),
      })
      .optional(),
    name: z.string().optional().describe("Name of the volume."),
    secret: z
      .object({
        defaultMode: z.number().int().optional(),
        items: z.array(keyToPathSchema).optional(),
        optional: z.boolean().optional(),
        secretName: z.string().optional(),
      })
      .optional(),
  })
  .describe("A named volume in a container.");

const instanceSpecSchema = z
  .object({
    activeDeadlineSeconds: z.string().optional().describe("int64 duration as a string."),
    containers: z
      .array(containerSchema)
      .max(1)
      .optional()
      .describe("Containers belonging to the instance. Only one is allowed."),
    restartPolicy: z.string().optional().describe("OnFailure or Never."),
    serviceAccountName: z.string().optional().describe("IAM service account email."),
    terminationGracePeriodSeconds: z.string().optional().describe("int64 duration as a string."),
    volumes: z.array(volumeSchema).optional(),
  })
  .describe("Description of an instance.");

const jobConditionSchema = z
  .object({
    lastTransitionTime: z.string().optional(),
    message: z.string().optional(),
    reason: z.string().optional(),
    severity: z.string().optional().describe("One of Error, Warning or Info."),
    status: z.string().optional().describe("One of True, False or Unknown."),
    type: z.string().optional(),
  })
  .describe("A readiness condition of a job.");

const objectMetaSchema = z
  .object({
    annotations: z.record(z.string()).optional(),
    clusterName: z.string().optional(),
    creationTimestamp: z.string().optional(),
    deletionGracePeriodSeconds: z.number().int().optional(),
    deletionTimestamp: z.string().optional(),
    finalizers: z.array(z.string()).optional(),
    generateName: z.string().optional(),
    generation: z.number().int().optional(),
    labels: z.record(z.string()).optional(),
    name: z.string().optional(),
    namespace: z.string().optional(),
    ownerReferences: z
      .array(
        z.object({
          apiVersion: z.string().optional(),
          blockOwnerDeletion: z.boolean().optional(),
          controller: z.boolean().optional(),
          kind: z.string().optional(),
          name: z.string().optional(),
          uid: z.string().optional(),
        })
      )
      .optional(),
    resourceVersion: z.string().optional(),
    selfLink: z.string().optional(),
    uid: z.string().optional(),
  })
  .describe("Metadata every persisted resource carries.");

const jobSchema = z
  .object({
    apiVersion: z.string().optional(),
    kind: z.string().optional(),
    metadata: objectMetaSchema.optional(),
    spec: z
      .object({
        activeDeadlineSeconds: z.string().optional(),
        backoffLimit: z.number().int().optional(),
        completions: z.number().int().optional(),
        parallelism: z.number().int().optional(),
        template: z.object({ spec: instanceSpecSchema.optional() }).optional(),
        ttlSecondsAfterFinished: z.number().int().optional(),
      })
      .optional()
      .describe("Desired behaviour of the job."),
    status: z
      .object({
        active: z.number().int().optional(),
        completionTime: z.string().optional(),
        conditions: z.array(jobConditionSchema).optional(),
        failed: z.number().int().optional(),
        imageDigest: z.string().optional(),
        instances: z
          .array(
            z.object({
              completionTime: z.string().optional(),
              failed: z.number().int().optional(),
              index: z.number().int().optional(),
              lastExitCode: z.number().int().optional(),
              restarted: z.number().int().optional(),
              startTime: z.string().optional(),
              succeeded: z.number().int().optional(),
            })
          )
          .optional(),
        observedGeneration: z.number().int().optional(),
        startTime: z.string().optional(),
        succeeded: z.number().int().optional(),
      })
      .optional()
      .describe("Current status of the job."),
  })
  .describe("A Cloud Run job: an immutable resource running a container to completion.");

const deleteJobSchema = requestParamsSchema.extend({
  name: nameSchema,
  apiVersion: z.string().optional().describe("Optional. Ignored by Cloud Run."),
  kind: z.string().optional().describe("Optional. Ignored by Cloud Run."),
  propagationPolicy: z
    .string()
    .optional()
    .describe("Optional. Ignored by Cloud Run, which always deletes in the background."),
});

const getJobSchema = requestParamsSchema.extend({ name: nameSchema });

const listJobsSchema = requestParamsSchema.extend({
  parent: parentSchema,
  continue: z.string().optional().describe("Optional encoded string to continue paging."),
  fieldSelector: z
    .string()
    .optional()
    .describe("Optional filter on a specific field value, in query string format."),
  includeUninitialized: z.boolean().optional().describe("Optional. Not currently used."),
  labelSelector: z
    .string()
    .optional()
    .describe("Optional label filter. Supports =, !=, exists, in and notIn."),
  limit: z.number().int().optional().describe("Optional maximum number of records returned."),
  resourceVersion: z
    .string()
    .optional()
    .describe("Optional baseline resource version for the list or watch operation."),
  watch: z.boolean().optional().describe("Optional flag requesting a watch on the resource."),
});

const createJobSchema = requestParamsSchema.extend({ parent: parentSchema, body: jobSchema });

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  {
    name: "run_namespaces_jobs_delete",
    description:
      "Delete a Cloud Run job in the given namespace (DELETE /apis/run.googleapis.com/v1alpha1/{name}).",
    method: "DELETE",
    path: JOB_NAME_PATH,
    inputSchema: deleteJobSchema,
    handler: async (input: unknown, client?: RunClient): Promise<Empty> => {
      const { name, ...params } = deleteJobSchema.parse(input);
      const active = client ?? getSharedClient();
      return active.deleteJob(name, params);
    },
  },
  {
    name: "run_namespaces_jobs_get",
    description:
      "Get information about a Cloud Run job (GET /apis/run.googleapis.com/v1alpha1/{name}).",
    method: "GET",
    path: JOB_NAME_PATH,
    inputSchema: getJobSchema,
    handler: async (input: unknown, client?: RunClient): Promise<Job> => {
      const { name, ...params } = getJobSchema.parse(input);
      const active = client ?? getSharedClient();
      return active.getJob(name, params);
    },
  },
  {
    name: "run_namespaces_jobs_list",
    description:
      "List the jobs of a namespace (GET /apis/run.googleapis.com/v1alpha1/{parent}/jobs).",
    method: "GET",
    path: JOBS_PATH,
    inputSchema: listJobsSchema,
    handler: async (input: unknown, client?: RunClient): Promise<ListJobsResponse> => {
      const { parent, ...params } = listJobsSchema.parse(input);
      const active = client ?? getSharedClient();
      return active.listJobs(parent, params);
    },
  },
  {
    name: "run_namespaces_jobs_create",
    description:
      "Create a job in a namespace (POST /apis/run.googleapis.com/v1alpha1/{parent}/jobs).",
    method: "POST",
    path: JOBS_PATH,
    inputSchema: createJobSchema,
    handler: async (input: unknown, client?: RunClient): Promise<Job> => {
      const { parent, body, ...params } = createJobSchema.parse(input);
      const active = client ?? getSharedClient();
      return active.createJob(parent, body, params);
    },
  },
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: RunClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Renders an MCP tool's OpenAPI path for a concrete set of path values. */
export function toolPath(tool: McpTool, values: Record<string, string>): string {
  return expandPath(tool.path, values);
}
