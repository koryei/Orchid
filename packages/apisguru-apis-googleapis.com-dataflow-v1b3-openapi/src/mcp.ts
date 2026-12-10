import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Dataflow API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-dataflow-v1b3-openapi";
const SERVER_VERSION = "0.1.0";

// Shared Zod fragments -------------------------------------------------------

const projectId = z.string().min(1).describe("The ID of the Google Cloud project.");
const locationPath = z
  .string()
  .min(1)
  .describe("The regional endpoint that contains the resource, e.g. us-central1.");
const jobId = z.string().min(1).describe("The ID of the Cloud Dataflow job.");
const snapshotId = z.string().min(1).describe("The ID of the snapshot.");
const stageId = z.string().min(1).describe("The stage for which to fetch information.");
const jobView = z
  .enum(["JOB_VIEW_UNKNOWN", "JOB_VIEW_SUMMARY", "JOB_VIEW_ALL", "JOB_VIEW_DESCRIPTION"])
  .optional()
  .describe("The level of information requested in the response.");
const jobFilter = z
  .enum(["UNKNOWN", "ALL", "TERMINATED", "ACTIVE"])
  .optional()
  .describe("The kind of filter to use.");
const messageImportance = z
  .enum([
    "JOB_MESSAGE_IMPORTANCE_UNKNOWN",
    "JOB_MESSAGE_DEBUG",
    "JOB_MESSAGE_DETAILED",
    "JOB_MESSAGE_BASIC",
    "JOB_MESSAGE_WARNING",
    "JOB_MESSAGE_ERROR",
  ])
  .optional()
  .describe("Filter to only get messages with importance >= level.");
const pageSize = z.number().int().optional().describe("Maximum number of results to return.");
const pageToken = z.string().optional().describe("Value of next_page_token from a previous response.");
const timestamp = z.string().optional().describe("RFC 3339 timestamp.");
const requestBody = z
  .record(z.unknown())
  .optional()
  .describe("JSON request body payload forwarded verbatim to the API.");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<S extends z.ZodTypeAny>(
  schema: S,
  input: unknown,
  execute: (parsed: z.infer<S>) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: z.infer<S>;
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

function tool<S extends z.ZodTypeAny>(def: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: S;
  exec: (parsed: z.infer<S>) => Promise<unknown>;
}): McpTool<S> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input) => run(def.schema, input, def.exec),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool({
      name: "send_worker_messages",
      description: "Send a worker_message to the Dataflow service for a project.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/WorkerMessages",
      operationId: "dataflow.projects.workerMessages",
      schema: z.object({ projectId, body: requestBody }).strict(),
      exec: (p) => client.workerMessages({ projectId: p.projectId }, p.body),
    }),
    tool({
      name: "list_jobs",
      description: "List the jobs of a project in the default region.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/jobs",
      operationId: "dataflow.projects.jobs.list",
      schema: z
        .object({
          projectId,
          filter: jobFilter,
          location: z.string().optional().describe("Regional endpoint containing the jobs."),
          name: z.string().optional().describe("Optional job name filter."),
          pageSize,
          pageToken,
          view: jobView,
        })
        .strict(),
      exec: (p) => client.listJobs(p),
    }),
    tool({
      name: "create_job",
      description: "Create a Cloud Dataflow job in a project.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/jobs",
      operationId: "dataflow.projects.jobs.create",
      schema: z
        .object({
          projectId,
          location: z.string().optional().describe("Regional endpoint that contains this job."),
          replaceJobId: z.string().optional().describe("Deprecated replacement job id."),
          view: jobView,
          body: requestBody,
        })
        .strict(),
      exec: (p) =>
        client.createJob(
          { projectId: p.projectId, location: p.location, replaceJobId: p.replaceJobId, view: p.view },
          p.body
        ),
    }),
    tool({
      name: "get_job",
      description: "Get the state of a specific Cloud Dataflow job.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/jobs/{jobId}",
      operationId: "dataflow.projects.jobs.get",
      schema: z
        .object({
          projectId,
          jobId,
          location: z.string().optional().describe("Regional endpoint that contains this job."),
          view: jobView,
        })
        .strict(),
      exec: (p) => client.getJob(p),
    }),
    tool({
      name: "update_job",
      description: "Update the state of an existing Cloud Dataflow job.",
      method: "PUT",
      path: "/v1b3/projects/{projectId}/jobs/{jobId}",
      operationId: "dataflow.projects.jobs.update",
      schema: z
        .object({
          projectId,
          jobId,
          location: z.string().optional().describe("Regional endpoint that contains this job."),
          updateMask: z.string().optional().describe("Fields to update relative to Job."),
          body: requestBody,
        })
        .strict(),
      exec: (p) =>
        client.updateJob(
          { projectId: p.projectId, jobId: p.jobId, location: p.location, updateMask: p.updateMask },
          p.body
        ),
    }),
    tool({
      name: "get_debug_config",
      description: "Get the encoded debug configuration for a component. Not cacheable.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/jobs/{jobId}/debug/getConfig",
      operationId: "dataflow.projects.jobs.debug.getConfig",
      schema: z.object({ projectId, jobId, body: requestBody }).strict(),
      exec: (p) => client.getDebugConfig({ projectId: p.projectId, jobId: p.jobId }, p.body),
    }),
    tool({
      name: "send_debug_capture",
      description: "Send encoded debug capture data for a component.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/jobs/{jobId}/debug/sendCapture",
      operationId: "dataflow.projects.jobs.debug.sendCapture",
      schema: z.object({ projectId, jobId, body: requestBody }).strict(),
      exec: (p) => client.sendDebugCapture({ projectId: p.projectId, jobId: p.jobId }, p.body),
    }),
    tool({
      name: "list_job_messages",
      description: "Request the status messages of a job.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/jobs/{jobId}/messages",
      operationId: "dataflow.projects.jobs.messages.list",
      schema: z
        .object({
          projectId,
          jobId,
          endTime: timestamp.describe("Return only messages with timestamps < end_time."),
          location: z.string().optional().describe("Regional endpoint containing the job."),
          minimumImportance: messageImportance,
          pageSize,
          pageToken,
          startTime: timestamp.describe("Return only messages with timestamps >= start_time."),
        })
        .strict(),
      exec: (p) => client.listJobMessages(p),
    }),
    tool({
      name: "get_job_metrics",
      description: "Request the metrics of a job.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/jobs/{jobId}/metrics",
      operationId: "dataflow.projects.jobs.getMetrics",
      schema: z
        .object({
          projectId,
          jobId,
          location: z.string().optional().describe("Regional endpoint containing the job."),
          startTime: timestamp.describe("Return only metric data changed since this time."),
        })
        .strict(),
      exec: (p) => client.getJobMetrics(p),
    }),
    tool({
      name: "lease_work_items",
      description: "Lease a dataflow WorkItem to run for a job.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/jobs/{jobId}/workItems:lease",
      operationId: "dataflow.projects.jobs.workItems.lease",
      schema: z.object({ projectId, jobId, body: requestBody }).strict(),
      exec: (p) => client.leaseWorkItems({ projectId: p.projectId, jobId: p.jobId }, p.body),
    }),
    tool({
      name: "report_work_item_status",
      description: "Report the status of dataflow WorkItems leased by a worker.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/jobs/{jobId}/workItems:reportStatus",
      operationId: "dataflow.projects.jobs.workItems.reportStatus",
      schema: z.object({ projectId, jobId, body: requestBody }).strict(),
      exec: (p) => client.reportWorkItemStatus({ projectId: p.projectId, jobId: p.jobId }, p.body),
    }),
    tool({
      name: "snapshot_job",
      description: "Snapshot the state of a streaming job.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/jobs/{jobId}:snapshot",
      operationId: "dataflow.projects.jobs.snapshot",
      schema: z.object({ projectId, jobId, body: requestBody }).strict(),
      exec: (p) => client.snapshotJob({ projectId: p.projectId, jobId: p.jobId }, p.body),
    }),
    tool({
      name: "aggregated_jobs",
      description: "List the jobs of a project across all regions.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/jobs:aggregated",
      operationId: "dataflow.projects.jobs.aggregated",
      schema: z
        .object({
          projectId,
          filter: jobFilter,
          location: z.string().optional().describe("Regional endpoint that contains the jobs."),
          name: z.string().optional().describe("Optional job name filter."),
          pageSize,
          pageToken,
          view: jobView,
        })
        .strict(),
      exec: (p) => client.aggregatedJobs(p),
    }),
    tool({
      name: "send_location_worker_messages",
      description: "Send a worker_message to the service in a specific region.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/locations/{location}/WorkerMessages",
      operationId: "dataflow.projects.locations.workerMessages",
      schema: z.object({ projectId, location: locationPath, body: requestBody }).strict(),
      exec: (p) => client.locationWorkerMessages({ projectId: p.projectId, location: p.location }, p.body),
    }),
    tool({
      name: "launch_flex_template",
      description: "Launch a job with a FlexTemplate.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/locations/{location}/flexTemplates:launch",
      operationId: "dataflow.projects.locations.flexTemplates.launch",
      schema: z.object({ projectId, location: locationPath, body: requestBody }).strict(),
      exec: (p) => client.launchFlexTemplate({ projectId: p.projectId, location: p.location }, p.body),
    }),
    tool({
      name: "list_location_jobs",
      description: "List the jobs of a project in a region.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs",
      operationId: "dataflow.projects.locations.jobs.list",
      schema: z
        .object({
          projectId,
          location: locationPath,
          filter: jobFilter,
          name: z.string().optional().describe("Optional job name filter."),
          pageSize,
          pageToken,
          view: jobView,
        })
        .strict(),
      exec: (p) => client.listLocationJobs(p),
    }),
    tool({
      name: "create_location_job",
      description: "Create a Cloud Dataflow job in a region.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs",
      operationId: "dataflow.projects.locations.jobs.create",
      schema: z
        .object({
          projectId,
          location: locationPath,
          replaceJobId: z.string().optional().describe("Deprecated replacement job id."),
          view: jobView,
          body: requestBody,
        })
        .strict(),
      exec: (p) =>
        client.createLocationJob(
          { projectId: p.projectId, location: p.location, replaceJobId: p.replaceJobId, view: p.view },
          p.body
        ),
    }),
    tool({
      name: "get_location_job",
      description: "Get the state of a Cloud Dataflow job in a region.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}",
      operationId: "dataflow.projects.locations.jobs.get",
      schema: z.object({ projectId, location: locationPath, jobId, view: jobView }).strict(),
      exec: (p) => client.getLocationJob(p),
    }),
    tool({
      name: "update_location_job",
      description: "Update the state of an existing Cloud Dataflow job in a region.",
      method: "PUT",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}",
      operationId: "dataflow.projects.locations.jobs.update",
      schema: z
        .object({
          projectId,
          location: locationPath,
          jobId,
          updateMask: z.string().optional().describe("Fields to update relative to Job."),
          body: requestBody,
        })
        .strict(),
      exec: (p) =>
        client.updateLocationJob(
          { projectId: p.projectId, location: p.location, jobId: p.jobId, updateMask: p.updateMask },
          p.body
        ),
    }),
    tool({
      name: "get_location_debug_config",
      description: "Get the encoded debug configuration for a component in a region.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/debug/getConfig",
      operationId: "dataflow.projects.locations.jobs.debug.getConfig",
      schema: z.object({ projectId, location: locationPath, jobId, body: requestBody }).strict(),
      exec: (p) =>
        client.getLocationDebugConfig({ projectId: p.projectId, location: p.location, jobId: p.jobId }, p.body),
    }),
    tool({
      name: "send_location_debug_capture",
      description: "Send encoded debug capture data for a component in a region.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/debug/sendCapture",
      operationId: "dataflow.projects.locations.jobs.debug.sendCapture",
      schema: z.object({ projectId, location: locationPath, jobId, body: requestBody }).strict(),
      exec: (p) =>
        client.sendLocationDebugCapture(
          { projectId: p.projectId, location: p.location, jobId: p.jobId },
          p.body
        ),
    }),
    tool({
      name: "get_execution_details",
      description: "Request detailed execution status information for a job. EXPERIMENTAL.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/executionDetails",
      operationId: "dataflow.projects.locations.jobs.getExecutionDetails",
      schema: z
        .object({ projectId, location: locationPath, jobId, pageSize, pageToken })
        .strict(),
      exec: (p) => client.getExecutionDetails(p),
    }),
    tool({
      name: "list_location_job_messages",
      description: "Request the status messages of a job in a region.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/messages",
      operationId: "dataflow.projects.locations.jobs.messages.list",
      schema: z
        .object({
          projectId,
          location: locationPath,
          jobId,
          endTime: timestamp.describe("Return only messages with timestamps < end_time."),
          minimumImportance: messageImportance,
          pageSize,
          pageToken,
          startTime: timestamp.describe("Return only messages with timestamps >= start_time."),
        })
        .strict(),
      exec: (p) => client.listLocationJobMessages(p),
    }),
    tool({
      name: "get_location_job_metrics",
      description: "Request the metrics of a job in a region.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/metrics",
      operationId: "dataflow.projects.locations.jobs.getMetrics",
      schema: z
        .object({
          projectId,
          location: locationPath,
          jobId,
          startTime: timestamp.describe("Return only metric data changed since this time."),
        })
        .strict(),
      exec: (p) => client.getLocationJobMetrics(p),
    }),
    tool({
      name: "list_job_snapshots",
      description: "List the snapshots created from a job in a region.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/snapshots",
      operationId: "dataflow.projects.locations.jobs.snapshots.list",
      schema: z.object({ projectId, location: locationPath, jobId }).strict(),
      exec: (p) => client.listJobSnapshots(p),
    }),
    tool({
      name: "get_stage_execution_details",
      description: "Request detailed execution status information for a stage of a job. EXPERIMENTAL.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/stages/{stageId}/executionDetails",
      operationId: "dataflow.projects.locations.jobs.stages.getExecutionDetails",
      schema: z
        .object({
          projectId,
          location: locationPath,
          jobId,
          stageId,
          endTime: timestamp.describe("Upper time bound of work items to include, by start time."),
          pageSize,
          pageToken,
          startTime: timestamp.describe("Lower time bound of work items to include, by start time."),
        })
        .strict(),
      exec: (p) => client.getStageExecutionDetails(p),
    }),
    tool({
      name: "lease_location_work_items",
      description: "Lease a dataflow WorkItem to run for a job in a region.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/workItems:lease",
      operationId: "dataflow.projects.locations.jobs.workItems.lease",
      schema: z.object({ projectId, location: locationPath, jobId, body: requestBody }).strict(),
      exec: (p) =>
        client.leaseLocationWorkItems(
          { projectId: p.projectId, location: p.location, jobId: p.jobId },
          p.body
        ),
    }),
    tool({
      name: "report_location_work_item_status",
      description: "Report the status of dataflow WorkItems leased by a worker in a region.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/workItems:reportStatus",
      operationId: "dataflow.projects.locations.jobs.workItems.reportStatus",
      schema: z.object({ projectId, location: locationPath, jobId, body: requestBody }).strict(),
      exec: (p) =>
        client.reportLocationWorkItemStatus(
          { projectId: p.projectId, location: p.location, jobId: p.jobId },
          p.body
        ),
    }),
    tool({
      name: "snapshot_location_job",
      description: "Snapshot the state of a streaming job in a region.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}:snapshot",
      operationId: "dataflow.projects.locations.jobs.snapshot",
      schema: z.object({ projectId, location: locationPath, jobId, body: requestBody }).strict(),
      exec: (p) =>
        client.snapshotLocationJob({ projectId: p.projectId, location: p.location, jobId: p.jobId }, p.body),
    }),
    tool({
      name: "list_location_snapshots",
      description: "List snapshots in a region.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/locations/{location}/snapshots",
      operationId: "dataflow.projects.locations.snapshots.list",
      schema: z
        .object({
          projectId,
          location: locationPath,
          jobId: z.string().optional().describe("List snapshots created from this job."),
        })
        .strict(),
      exec: (p) => client.listLocationSnapshots(p),
    }),
    tool({
      name: "delete_location_snapshot",
      description: "Delete a snapshot in a region.",
      method: "DELETE",
      path: "/v1b3/projects/{projectId}/locations/{location}/snapshots/{snapshotId}",
      operationId: "dataflow.projects.locations.snapshots.delete",
      schema: z.object({ projectId, location: locationPath, snapshotId }).strict(),
      exec: (p) => client.deleteLocationSnapshot(p),
    }),
    tool({
      name: "get_location_snapshot",
      description: "Get information about a snapshot in a region.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/locations/{location}/snapshots/{snapshotId}",
      operationId: "dataflow.projects.locations.snapshots.get",
      schema: z.object({ projectId, location: locationPath, snapshotId }).strict(),
      exec: (p) => client.getLocationSnapshot(p),
    }),
    tool({
      name: "create_location_template_job",
      description: "Create a Cloud Dataflow job from a template in a region.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/locations/{location}/templates",
      operationId: "dataflow.projects.locations.templates.create",
      schema: z.object({ projectId, location: locationPath, body: requestBody }).strict(),
      exec: (p) => client.createLocationTemplateJob({ projectId: p.projectId, location: p.location }, p.body),
    }),
    tool({
      name: "get_location_template",
      description: "Get the template associated with a template in a region.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/locations/{location}/templates:get",
      operationId: "dataflow.projects.locations.templates.get",
      schema: z
        .object({
          projectId,
          location: locationPath,
          gcsPath: z.string().optional().describe("Cloud Storage path to the template, e.g. gs://bucket/template."),
          view: z.enum(["METADATA_ONLY"]).optional().describe("The view to retrieve."),
        })
        .strict(),
      exec: (p) => client.getLocationTemplate(p),
    }),
    tool({
      name: "launch_location_template",
      description: "Launch a template in a region.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/locations/{location}/templates:launch",
      operationId: "dataflow.projects.locations.templates.launch",
      schema: z
        .object({
          projectId,
          location: locationPath,
          dynamicTemplateGcsPath: z.string().optional().describe("Path to a dynamic template spec file."),
          dynamicTemplateStagingLocation: z.string().optional().describe("Staging location for dependencies."),
          gcsPath: z.string().optional().describe("Cloud Storage path to the template."),
          validateOnly: z.boolean().optional().describe("Validate without executing when true."),
          body: requestBody,
        })
        .strict(),
      exec: (p) => client.launchLocationTemplate(p, p.body),
    }),
    tool({
      name: "delete_snapshots",
      description: "Delete a snapshot in the default region.",
      method: "DELETE",
      path: "/v1b3/projects/{projectId}/snapshots",
      operationId: "dataflow.projects.deleteSnapshots",
      schema: z
        .object({
          projectId,
          location: z.string().optional().describe("The location that contains this snapshot."),
          snapshotId: z.string().optional().describe("The ID of the snapshot."),
        })
        .strict(),
      exec: (p) => client.deleteSnapshots(p),
    }),
    tool({
      name: "list_snapshots",
      description: "List snapshots in the default region.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/snapshots",
      operationId: "dataflow.projects.snapshots.list",
      schema: z
        .object({
          projectId,
          jobId: z.string().optional().describe("List snapshots created from this job."),
          location: z.string().optional().describe("The location to list snapshots in."),
        })
        .strict(),
      exec: (p) => client.listSnapshots(p),
    }),
    tool({
      name: "get_snapshot",
      description: "Get information about a snapshot in the default region.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/snapshots/{snapshotId}",
      operationId: "dataflow.projects.snapshots.get",
      schema: z
        .object({
          projectId,
          snapshotId,
          location: z.string().optional().describe("The location that contains this snapshot."),
        })
        .strict(),
      exec: (p) => client.getSnapshot(p),
    }),
    tool({
      name: "create_template_job",
      description: "Create a Cloud Dataflow job from a template.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/templates",
      operationId: "dataflow.projects.templates.create",
      schema: z.object({ projectId, body: requestBody }).strict(),
      exec: (p) => client.createTemplateJob({ projectId: p.projectId }, p.body),
    }),
    tool({
      name: "get_template",
      description: "Get the template associated with a template.",
      method: "GET",
      path: "/v1b3/projects/{projectId}/templates:get",
      operationId: "dataflow.projects.templates.get",
      schema: z
        .object({
          projectId,
          gcsPath: z.string().optional().describe("Cloud Storage path to the template, e.g. gs://bucket/template."),
          location: z.string().optional().describe("Regional endpoint to which to direct the request."),
          view: z.enum(["METADATA_ONLY"]).optional().describe("The view to retrieve."),
        })
        .strict(),
      exec: (p) => client.getTemplate(p),
    }),
    tool({
      name: "launch_template",
      description: "Launch a template.",
      method: "POST",
      path: "/v1b3/projects/{projectId}/templates:launch",
      operationId: "dataflow.projects.templates.launch",
      schema: z
        .object({
          projectId,
          dynamicTemplateGcsPath: z.string().optional().describe("Path to a dynamic template spec file."),
          dynamicTemplateStagingLocation: z.string().optional().describe("Staging location for dependencies."),
          gcsPath: z.string().optional().describe("Cloud Storage path to the template."),
          location: z.string().optional().describe("Regional endpoint to which to direct the request."),
          validateOnly: z.boolean().optional().describe("Validate without executing when true."),
          body: requestBody,
        })
        .strict(),
      exec: (p) => client.launchTemplate(p, p.body),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
