import { z } from "zod";
import {
  ApiError,
  LgtmClient,
  type Analysis,
  type CodeReview,
  type Health,
  type Metric,
  type MetricsList,
  type Operation,
  type ProjectDetails,
  type ProjectList,
  type QueryJob,
  type QueryJobProjectResults,
  type QueryJobResultsOverview,
  type UploadSession,
  type Version,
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

/** Semantic MCP server exposing every operation of the LGTM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-lgtm.com-v1.0-openapi";
const SERVER_VERSION = "1.0.0";

const projectId = z.number().int().min(1).describe("Numeric LGTM project identifier");
const analysisId = z
  .string()
  .length(40)
  .regex(/^[a-f0-9]+$/)
  .describe("40 character hexadecimal analysis identifier");
const queryjobId = z.string().min(1).describe("Query job identifier from the POST /queryjobs response");
const sessionId = z.string().min(1).describe("Upload session identifier");

const emptyInput = z.object({}).strict();

const getAnalysisInput = z.object({ analysisId }).strict();

const getAlertsInput = z
  .object({
    analysisId: z.string().min(1).describe("Analysis identifier"),
    sarifVersion: z.enum(["1.0.0", "2.0.0", "2.1.0"]).optional().describe("Desired SARIF format version"),
    excludedFiles: z
      .boolean()
      .optional()
      .describe("Include results in test code and generated files that are excluded by default"),
  })
  .strict();

const requestAnalysisInput = z
  .object({
    projectId,
    commit: z.string().min(1).describe("Identifier of the commit to analyze"),
    language: z.array(z.string().min(1)).max(10).optional().describe("Language codes to analyze (max 10)"),
  })
  .strict();

const getAnalysisForCommitInput = z
  .object({
    projectId,
    commitId: z.string().min(1).describe("Commit identifier, or `latest` for the most recent analyzed commit"),
  })
  .strict();

const requestReviewInput = z
  .object({
    projectId,
    base: z.string().min(1).describe("Identifier of the base commit"),
    externalId: z.number().int().describe("Your reference number for the code review"),
    reviewUrl: z.string().url().optional().describe("Informative back-link to an external system"),
    callbackUrl: z.string().url().optional().describe("Callback URL posted to on completion of the review"),
    callbackSecret: z
      .string()
      .min(1)
      .optional()
      .describe("Secret used to sign the callback with HMAC-SHA1 (x-lgtm-signature header)"),
    patch: z.string().min(1).describe("Patch generated with `git diff --binary`"),
  })
  .strict();

const getCodeReviewInput = z.object({ reviewId: z.string().min(1).describe("Review identifier") }).strict();

const getIssueInput = z
  .object({
    projectId,
    alertKey: z.string().min(1).describe("Opaque alert key (URL encoded by the SDK)"),
  })
  .strict();

const getOperationInput = z.object({ operationId: z.number().int().describe("Operation identifier") }).strict();

const getProjectsInput = z
  .object({
    limit: z.number().int().min(1).max(100).optional().describe("Maximum projects per response (1-100, default 100)"),
    start: z.string().min(1).optional().describe("Opaque pagination identifier from nextPageUrl"),
  })
  .strict();

const addProjectInput = z
  .object({
    repository: z.string().url().describe("URL of the repository to analyze"),
    language: z.array(z.string().min(1)).optional().describe("Language codes to analyze"),
    mode: z.enum(["full", "sparse", "upload"]).optional().describe("Analysis mode of the new project"),
    commit: z.string().min(1).optional().describe("Required when mode=upload: commit used to generate the database"),
    date: z.string().min(1).optional().describe("Optional when mode=upload: date and time of the commit"),
    workerLabel: z.array(z.string().min(1)).optional().describe("Worker labels required to analyze this project"),
    lgtmYml: z.string().optional().describe("Optional lgtm.yml project configuration"),
  })
  .strict();

const projectIdInput = z.object({ projectId }).strict();

const getProjectConfigInput = z
  .object({
    projectId: z.number().int().describe("Numeric LGTM project identifier"),
    source: z
      .enum(["repository", "administrator"])
      .optional()
      .describe("Configuration source; omit for the effective configuration"),
  })
  .strict();

const setProjectConfigInput = z
  .object({
    projectId: z.number().int().describe("Numeric LGTM project identifier"),
    config: z.string().describe("Administrator project configuration in YAML"),
  })
  .strict();

const getProjectByUrlIdentifierInput = z
  .object({
    provider: z.string().min(1).describe("Repository host, e.g. `g`"),
    org: z.string().min(1).describe("Organization, e.g. `apache`"),
    name: z.string().min(1).describe("Repository name, e.g. `commons-io`"),
  })
  .strict();

const createQueryJobInput = z
  .object({
    language: z.string().min(1).describe("Language you want to analyze"),
    query: z.string().min(1).describe("The CodeQL query text"),
    projectId: z.array(z.number().int()).max(200).optional().describe("Project identifiers to analyze"),
    projectsList: z.string().min(1).optional().describe("Name of the list containing the projects to analyze"),
  })
  .strict();

const getQueryJobInput = z.object({ queryjobId }).strict();

const getQueryJobResultsOverviewInput = z
  .object({
    queryjobId,
    start: z.string().min(1).optional().describe("Opaque pagination identifier"),
    limit: z.number().int().optional().describe("Number of results to return (default 100)"),
    filter: z.string().min(1).optional().describe("Subset of results: w-results, wo-results or error"),
  })
  .strict();

const getQueryJobResultsForProjectInput = z
  .object({
    queryjobId,
    projectId: z.string().min(1).describe("Project identifier"),
    start: z.number().int().optional().describe("Start point for the page of results"),
    limit: z.number().int().optional().describe("Maximum number of results to display (default 100)"),
    nofilter: z.boolean().optional().describe("Include results that are not part of the source tree"),
  })
  .strict();

const sessionIdInput = z.object({ sessionId }).strict();

const uploadPartInput = z
  .object({
    sessionId,
    part: z.string().min(1).describe("Database part content to upload"),
    contentType: z
      .enum(["application/octet-stream", "application/zip"])
      .optional()
      .describe("Media type of the uploaded part"),
  })
  .strict();

const getSnapshotInput = z
  .object({
    projectId: z.number().int().describe("Numeric LGTM project identifier"),
    language: z.string().min(1).describe("Language of the database to download"),
  })
  .strict();

const initSnapshotUploadInput = z
  .object({
    projectId: z.number().int().describe("Numeric LGTM project identifier"),
    language: z.string().min(1).describe("Language of the database to upload"),
    commit: z.string().min(1).describe("Identifier of the analyzed commit"),
    date: z.string().min(1).optional().describe("Date and time of the analyzed commit"),
  })
  .strict();

const getMetricInput = z.object({ metricId: z.string().min(1).describe("Metric identifier") }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
export function createMcpTools(client: LgtmClient): readonly McpTool[] {
  return [
    {
      name: "get_version",
      description: "Get the version information of the LGTM API (GET /).",
      method: "GET",
      path: "/",
      operationId: "getVersion",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, async (): Promise<Version> => client.getVersion()),
    },
    {
      name: "get_spec",
      description: "Get the specification of the LGTM API in OpenAPI format (GET /openapi).",
      method: "GET",
      path: "/openapi",
      operationId: "getSpec",
      inputSchema: emptyInput,
      handler: (input) =>
        run(emptyInput, input, async (): Promise<Record<string, unknown>> => client.getSpec()),
    },
    {
      name: "get_analysis",
      description: "Get a summary of the analysis results for a specific analysis identifier (GET /analyses/{analysis-id}).",
      method: "GET",
      path: "/analyses/{analysis-id}",
      operationId: "getAnalysis",
      inputSchema: getAnalysisInput,
      handler: (input) =>
        run(getAnalysisInput, input, async (parsed): Promise<Analysis> => client.getAnalysis(parsed.analysisId)),
    },
    {
      name: "get_alerts",
      description:
        "Download all the alerts found by an analysis as SARIF or CSV, honouring the Accept header (GET /analyses/{analysis-id}/alerts).",
      method: "GET",
      path: "/analyses/{analysis-id}/alerts",
      operationId: "getAlerts",
      inputSchema: getAlertsInput,
      handler: (input) =>
        run(getAlertsInput, input, async (parsed): Promise<unknown> =>
          client.getAlerts(
            parsed.analysisId,
            { sarifVersion: parsed.sarifVersion, excludedFiles: parsed.excludedFiles }
          )
        ),
    },
    {
      name: "request_analysis",
      description: "Trigger the analysis of a specific commit to a project (POST /analyses/{project-id}).",
      method: "POST",
      path: "/analyses/{project-id}",
      operationId: "requestAnalysis",
      inputSchema: requestAnalysisInput,
      handler: (input) =>
        run(requestAnalysisInput, input, async (parsed): Promise<Operation> =>
          client.requestAnalysis(parsed.projectId, { commit: parsed.commit, language: parsed.language })
        ),
    },
    {
      name: "get_analysis_for_commit",
      description:
        "Get a summary of the analysis results for a specific commit, or the latest commit, of a project (GET /analyses/{project-id}/commits/{commit-id}).",
      method: "GET",
      path: "/analyses/{project-id}/commits/{commit-id}",
      operationId: "getAnalysisForCommit",
      inputSchema: getAnalysisForCommitInput,
      handler: (input) =>
        run(getAnalysisForCommitInput, input, async (parsed): Promise<Analysis> =>
          client.getAnalysisForCommit(parsed.projectId, parsed.commitId)
        ),
    },
    {
      name: "request_review",
      description: "Trigger the code review of a patch for a project (POST /codereviews/{project-id}).",
      method: "POST",
      path: "/codereviews/{project-id}",
      operationId: "requestReview",
      inputSchema: requestReviewInput,
      handler: (input) =>
        run(requestReviewInput, input, async (parsed): Promise<Operation> =>
          client.requestReview(parsed.projectId, {
            base: parsed.base,
            externalId: parsed.externalId,
            reviewUrl: parsed.reviewUrl,
            callbackUrl: parsed.callbackUrl,
            callbackSecret: parsed.callbackSecret,
            patch: parsed.patch,
          })
        ),
    },
    {
      name: "get_code_review",
      description: "Get the results of a code review using its review identifier (GET /codereviews/{review-id}).",
      method: "GET",
      path: "/codereviews/{review-id}",
      operationId: "getCodeReview",
      inputSchema: getCodeReviewInput,
      handler: (input) =>
        run(getCodeReviewInput, input, async (parsed): Promise<CodeReview[]> => client.getCodeReview(parsed.reviewId)),
    },
    {
      name: "get_issue",
      description:
        "Fetch the alert information for an issue in SARIF format (GET /issues/{project-id}/{alert-key}).",
      method: "GET",
      path: "/issues/{project-id}/{alert-key}",
      operationId: "getIssue",
      inputSchema: getIssueInput,
      handler: (input) =>
        run(getIssueInput, input, async (parsed): Promise<unknown> =>
          client.getIssue(parsed.projectId, parsed.alertKey)
        ),
    },
    {
      name: "get_operation",
      description: "Track progress of a long-running operation (GET /operations/{operation-id}).",
      method: "GET",
      path: "/operations/{operation-id}",
      operationId: "getOperation",
      inputSchema: getOperationInput,
      handler: (input) =>
        run(getOperationInput, input, async (parsed): Promise<Operation> => client.getOperation(parsed.operationId)),
    },
    {
      name: "get_projects",
      description: "List the projects the current user can view, with pagination (GET /projects).",
      method: "GET",
      path: "/projects",
      operationId: "getProjects",
      inputSchema: getProjectsInput,
      handler: (input) =>
        run(getProjectsInput, input, async (parsed): Promise<ProjectList> =>
          client.getProjects({ limit: parsed.limit, start: parsed.start })
        ),
    },
    {
      name: "add_project",
      description: "Add a new project to LGTM by repository URL (POST /projects).",
      method: "POST",
      path: "/projects",
      operationId: "addProject",
      inputSchema: addProjectInput,
      handler: (input) =>
        run(addProjectInput, input, async (parsed): Promise<Operation> =>
          client.addProject({
            repository: parsed.repository,
            language: parsed.language,
            mode: parsed.mode,
            commit: parsed.commit,
            date: parsed.date,
            workerLabel: parsed.workerLabel,
            lgtmYml: parsed.lgtmYml,
          })
        ),
    },
    {
      name: "delete_project",
      description: "Delete a project by numeric identifier (DELETE /projects/{project-id}).",
      method: "DELETE",
      path: "/projects/{project-id}",
      operationId: "deleteProject",
      inputSchema: projectIdInput,
      handler: (input) =>
        run(projectIdInput, input, async (parsed): Promise<ProjectDetails> =>
          client.deleteProject(parsed.projectId)
        ),
    },
    {
      name: "get_project",
      description: "Get the latest summary for a project by numeric identifier (GET /projects/{project-id}).",
      method: "GET",
      path: "/projects/{project-id}",
      operationId: "getProject",
      inputSchema: projectIdInput,
      handler: (input) =>
        run(projectIdInput, input, async (parsed): Promise<ProjectDetails> => client.getProject(parsed.projectId)),
    },
    {
      name: "get_project_config",
      description:
        "Get the analysis configuration of a project as YAML, optionally for a specific source (GET /projects/{project-id}/settings/analysis-configuration).",
      method: "GET",
      path: "/projects/{project-id}/settings/analysis-configuration",
      operationId: "getProjectConfig",
      inputSchema: getProjectConfigInput,
      handler: (input) =>
        run(getProjectConfigInput, input, async (parsed): Promise<string> =>
          client.getProjectConfig(parsed.projectId, { source: parsed.source })
        ),
    },
    {
      name: "set_project_config",
      description:
        "Set the administrator analysis configuration of a project (PUT /projects/{project-id}/settings/analysis-configuration).",
      method: "PUT",
      path: "/projects/{project-id}/settings/analysis-configuration",
      operationId: "setProjectConfig",
      inputSchema: setProjectConfigInput,
      handler: (input) =>
        run(setProjectConfigInput, input, async (parsed): Promise<string> =>
          client.setProjectConfig(parsed.projectId, parsed.config)
        ),
    },
    {
      name: "get_project_by_url_identifier",
      description: "Get the latest summary for a project by URL identifier (GET /projects/{provider}/{org}/{name}).",
      method: "GET",
      path: "/projects/{provider}/{org}/{name}",
      operationId: "getProjectByUrlIdentifier",
      inputSchema: getProjectByUrlIdentifierInput,
      handler: (input) =>
        run(getProjectByUrlIdentifierInput, input, async (parsed): Promise<ProjectDetails> =>
          client.getProjectByUrlIdentifier(parsed.provider, parsed.org, parsed.name)
        ),
    },
    {
      name: "create_query_job",
      description: "Submit a CodeQL query to run on one or more projects (POST /queryjobs).",
      method: "POST",
      path: "/queryjobs",
      operationId: "createQueryJob",
      inputSchema: createQueryJobInput,
      handler: (input) =>
        run(createQueryJobInput, input, async (parsed): Promise<Operation> =>
          client.createQueryJob({
            language: parsed.language,
            query: parsed.query,
            projectId: parsed.projectId,
            projectsList: parsed.projectsList,
          })
        ),
    },
    {
      name: "get_query_job",
      description: "Get the status of a query job (GET /queryjobs/{queryjob-id}).",
      method: "GET",
      path: "/queryjobs/{queryjob-id}",
      operationId: "getQueryJob",
      inputSchema: getQueryJobInput,
      handler: (input) =>
        run(getQueryJobInput, input, async (parsed): Promise<QueryJob> => client.getQueryJob(parsed.queryjobId)),
    },
    {
      name: "get_query_job_results_overview",
      description: "Summarize the results of each project in a query job (GET /queryjobs/{queryjob-id}/results).",
      method: "GET",
      path: "/queryjobs/{queryjob-id}/results",
      operationId: "getQueryJobResultsOverview",
      inputSchema: getQueryJobResultsOverviewInput,
      handler: (input) =>
        run(getQueryJobResultsOverviewInput, input, async (parsed): Promise<QueryJobResultsOverview> =>
          client.getQueryJobResultsOverview(parsed.queryjobId, {
            start: parsed.start,
            limit: parsed.limit,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "get_query_job_results_for_project",
      description:
        "Fetch the results of a query job for a specific project (GET /queryjobs/{queryjob-id}/results/{project-id}).",
      method: "GET",
      path: "/queryjobs/{queryjob-id}/results/{project-id}",
      operationId: "getQueryJobResultsForProject",
      inputSchema: getQueryJobResultsForProjectInput,
      handler: (input) =>
        run(getQueryJobResultsForProjectInput, input, async (parsed): Promise<QueryJobProjectResults> =>
          client.getQueryJobResultsForProject(parsed.queryjobId, parsed.projectId, {
            start: parsed.start,
            limit: parsed.limit,
            nofilter: parsed.nofilter,
          })
        ),
    },
    {
      name: "abort_upload",
      description: "Abort a database upload session and delete uploaded parts (DELETE /snapshots/uploads/{session-id}).",
      method: "DELETE",
      path: "/snapshots/uploads/{session-id}",
      operationId: "abortUpload",
      inputSchema: sessionIdInput,
      handler: (input) =>
        run(sessionIdInput, input, async (parsed): Promise<Operation> => client.abortUpload(parsed.sessionId)),
    },
    {
      name: "complete_upload",
      description: "Complete a database upload session and schedule analysis (POST /snapshots/uploads/{session-id}).",
      method: "POST",
      path: "/snapshots/uploads/{session-id}",
      operationId: "completeUpload",
      inputSchema: sessionIdInput,
      handler: (input) =>
        run(sessionIdInput, input, async (parsed): Promise<Operation> => client.completeUpload(parsed.sessionId)),
    },
    {
      name: "upload_part",
      description: "Upload one part of a database to an upload session (PUT /snapshots/uploads/{session-id}).",
      method: "PUT",
      path: "/snapshots/uploads/{session-id}",
      operationId: "uploadPart",
      inputSchema: uploadPartInput,
      handler: (input) =>
        run(uploadPartInput, input, async (parsed): Promise<{ uploaded: boolean }> => {
          await client.uploadPart(parsed.sessionId, parsed.part, parsed.contentType);
          return { uploaded: true };
        }),
    },
    {
      name: "get_snapshot",
      description: "Download a snapshot of a project as a CodeQL database (GET /snapshots/{project-id}/{language}).",
      method: "GET",
      path: "/snapshots/{project-id}/{language}",
      operationId: "getSnapshot",
      inputSchema: getSnapshotInput,
      handler: (input) =>
        run(getSnapshotInput, input, async (parsed): Promise<{ location: string }> => ({
          location: await client.getSnapshot(parsed.projectId, parsed.language),
        })),
    },
    {
      name: "init_snapshot_upload",
      description: "Start an upload session for an externally-built database (POST /snapshots/{project-id}/{language}).",
      method: "POST",
      path: "/snapshots/{project-id}/{language}",
      operationId: "initSnapshotUpload",
      inputSchema: initSnapshotUploadInput,
      handler: (input) =>
        run(initSnapshotUploadInput, input, async (parsed): Promise<UploadSession> =>
          client.initSnapshotUpload(parsed.projectId, parsed.language, {
            commit: parsed.commit,
            date: parsed.date,
          })
        ),
    },
    {
      name: "get_health",
      description: "Get a summary of the application's health (GET /system/health).",
      method: "GET",
      path: "/system/health",
      operationId: "getHealth",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, async (): Promise<Health> => client.getHealth()),
    },
    {
      name: "get_metrics",
      description: "Get the identifiers and descriptions of the usage metrics (GET /system/metrics).",
      method: "GET",
      path: "/system/metrics",
      operationId: "getMetrics",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, async (): Promise<MetricsList> => client.getMetrics()),
    },
    {
      name: "get_metric",
      description: "Get the computed values of the specified metric (GET /system/metrics/{metric-id}).",
      method: "GET",
      path: "/system/metrics/{metric-id}",
      operationId: "getMetric",
      inputSchema: getMetricInput,
      handler: (input) =>
        run(getMetricInput, input, async (parsed): Promise<Metric> => client.getMetric(parsed.metricId)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LgtmClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LgtmClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LgtmClient());
