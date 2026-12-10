import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BatchDeleteJobsParams,
  type ClientOptions,
  type CompleteQueryParams,
  type CreateClientEventParams,
  type CreateCompanyParams,
  type CreateJobParams,
  type DeleteJobParams,
  type GetOperationParams,
  type JsonObject,
  type ListCompaniesParams,
  type ListJobsParams,
  type PatchJobParams,
  type SearchJobsForAlertParams,
  type SearchJobsParams,
  type SystemParams,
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

/** Semantic MCP server exposing every operation of the Cloud Talent Solution API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Structural view of the Google system query parameters shared by every tool. */
interface SystemInput {
  readonly dollarXgafv?: string;
  readonly accessToken?: string;
  readonly alt?: string;
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-jobs-v3p1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const jsonObject = z.record(z.unknown());

const systemShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key identifying your project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary quota string, at most 40 characters."),
  uploadProtocol: z.enum(["raw", "multipart"]).optional().describe("Upload protocol."),
  uploadType: z.enum(["media", "multipart"]).optional().describe("Legacy upload protocol."),
};

const namePath = z.string().min(1).describe("Resource name, e.g. projects/api-test-project/jobs/1234.");
const parentPath = z.string().min(1).describe("Parent project resource name, e.g. projects/api-test-project.");

const deleteJobSchema = z.object({ name: namePath, ...systemShape }).strict();
const getOperationSchema = z
  .object({
    name: z.string().min(1).describe("The name of the long-running operation resource."),
    ...systemShape,
  })
  .strict();
const patchJobSchema = z
  .object({
    name: namePath,
    job: jsonObject.optional().describe("The Job fields to write."),
    updateMask: z.string().min(1).optional().describe("Field mask restricting which Job fields are updated."),
    ...systemShape,
  })
  .strict();
const completeQuerySchema = z
  .object({
    name: z.string().min(1).describe("Project resource name the completion is performed within."),
    companyName: z.string().min(1).optional().describe("Restrict completion to a company resource name."),
    languageCode: z.string().min(1).optional().describe("Deprecated single query language (BCP-47)."),
    languageCodes: z.array(z.string().min(1)).min(1).optional().describe("Query languages (BCP-47)."),
    pageSize: z.number().int().min(1).max(10).optional().describe("Completion result count, at most 10."),
    query: z.string().min(1).max(255).optional().describe("Prefix to complete."),
    scope: z
      .enum(["COMPLETION_SCOPE_UNSPECIFIED", "TENANT", "PUBLIC"])
      .optional()
      .describe("Scope of the completion."),
    type: z
      .enum(["COMPLETION_TYPE_UNSPECIFIED", "JOB_TITLE", "COMPANY_NAME", "COMBINED"])
      .optional()
      .describe("Completion topic."),
    ...systemShape,
  })
  .strict();
const createClientEventSchema = z
  .object({
    parent: parentPath,
    clientEvent: jsonObject.optional().describe("The ClientEvent issued by the end user interaction."),
    ...systemShape,
  })
  .strict();
const listCompaniesSchema = z
  .object({
    parent: parentPath,
    pageSize: z.number().int().optional().describe("Maximum companies per page, at most 100."),
    pageToken: z.string().min(1).optional().describe("Token for the next page of results."),
    requireOpenJobs: z.boolean().optional().describe("Only return companies that have open jobs."),
    ...systemShape,
  })
  .strict();
const createCompanySchema = z
  .object({
    parent: parentPath,
    company: jsonObject.optional().describe("The company entity to create."),
    ...systemShape,
  })
  .strict();
const listJobsSchema = z
  .object({
    parent: parentPath,
    filter: z.string().min(1).optional().describe("Filter on companyName, requisitionId or status."),
    jobView: z
      .enum(["JOB_VIEW_UNSPECIFIED", "JOB_VIEW_ID_ONLY", "JOB_VIEW_MINIMAL", "JOB_VIEW_SMALL", "JOB_VIEW_FULL"])
      .optional()
      .describe("Desired job attributes in the response."),
    pageSize: z.number().int().optional().describe("Maximum jobs per page."),
    pageToken: z.string().min(1).optional().describe("Token for the next page of results."),
    ...systemShape,
  })
  .strict();
const createJobSchema = z
  .object({
    parent: parentPath,
    job: jsonObject.optional().describe("The Job to create."),
    ...systemShape,
  })
  .strict();
const batchDeleteJobsSchema = z
  .object({
    parent: parentPath,
    filter: z.string().min(1).optional().describe("Filter selecting the jobs to delete."),
    ...systemShape,
  })
  .strict();
const searchJobsSchema = z
  .object({
    parent: parentPath,
    searchJobsRequest: jsonObject.optional().describe("The SearchJobsRequest payload."),
    ...systemShape,
  })
  .strict();
const searchJobsForAlertSchema = z
  .object({
    parent: parentPath,
    searchJobsRequest: jsonObject.optional().describe("The SearchJobsRequest payload."),
    ...systemShape,
  })
  .strict();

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

/** Project a parsed input onto the SDK's Google system query parameters. */
function systemParams(input: SystemInput): SystemParams {
  const out: SystemParams = {};
  if (input.dollarXgafv !== undefined) out.dollarXgafv = input.dollarXgafv;
  if (input.accessToken !== undefined) out.accessToken = input.accessToken;
  if (input.alt !== undefined) out.alt = input.alt;
  if (input.callback !== undefined) out.callback = input.callback;
  if (input.fields !== undefined) out.fields = input.fields;
  if (input.key !== undefined) out.key = input.key;
  if (input.oauthToken !== undefined) out.oauthToken = input.oauthToken;
  if (input.prettyPrint !== undefined) out.prettyPrint = input.prettyPrint;
  if (input.quotaUser !== undefined) out.quotaUser = input.quotaUser;
  if (input.uploadProtocol !== undefined) out.uploadProtocol = input.uploadProtocol;
  if (input.uploadType !== undefined) out.uploadType = input.uploadType;
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_job",
      description: "Delete the specified job posting via DELETE /v3p1beta1/{name}.",
      method: "DELETE",
      path: "/v3p1beta1/{name}",
      operationId: "jobs.projects.jobs.delete",
      inputSchema: deleteJobSchema,
      handler: (input) =>
        run(deleteJobSchema, input, async (parsed) => {
          const params: DeleteJobParams = { name: parsed.name, ...systemParams(parsed) };
          return client.deleteJob(params);
        }),
    },
    {
      name: "get_operation",
      description: "Poll a long-running operation's latest state via GET /v3p1beta1/{name}.",
      method: "GET",
      path: "/v3p1beta1/{name}",
      operationId: "jobs.projects.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed) => {
          const params: GetOperationParams = { name: parsed.name, ...systemParams(parsed) };
          return client.getOperation(params);
        }),
    },
    {
      name: "patch_job",
      description: "Update the specified job posting via PATCH /v3p1beta1/{name}.",
      method: "PATCH",
      path: "/v3p1beta1/{name}",
      operationId: "jobs.projects.jobs.patch",
      inputSchema: patchJobSchema,
      handler: (input) =>
        run(patchJobSchema, input, async (parsed) => {
          const params: PatchJobParams = { name: parsed.name, ...systemParams(parsed) };
          if (parsed.job !== undefined) params.job = parsed.job;
          if (parsed.updateMask !== undefined) params.updateMask = parsed.updateMask;
          return client.patchJob(params);
        }),
    },
    {
      name: "complete_query",
      description: "Complete a search prefix with keyword suggestions via GET /v3p1beta1/{name}:complete.",
      method: "GET",
      path: "/v3p1beta1/{name}:complete",
      operationId: "jobs.projects.complete",
      inputSchema: completeQuerySchema,
      handler: (input) =>
        run(completeQuerySchema, input, async (parsed) => {
          const params: CompleteQueryParams = { name: parsed.name, ...systemParams(parsed) };
          if (parsed.companyName !== undefined) params.companyName = parsed.companyName;
          if (parsed.languageCode !== undefined) params.languageCode = parsed.languageCode;
          if (parsed.languageCodes !== undefined) params.languageCodes = parsed.languageCodes;
          if (parsed.pageSize !== undefined) params.pageSize = parsed.pageSize;
          if (parsed.query !== undefined) params.query = parsed.query;
          if (parsed.scope !== undefined) params.scope = parsed.scope;
          if (parsed.type !== undefined) params.type = parsed.type;
          return client.completeQuery(params);
        }),
    },
    {
      name: "create_client_event",
      description: "Report an end-user interaction event via POST /v3p1beta1/{parent}/clientEvents.",
      method: "POST",
      path: "/v3p1beta1/{parent}/clientEvents",
      operationId: "jobs.projects.clientEvents.create",
      inputSchema: createClientEventSchema,
      handler: (input) =>
        run(createClientEventSchema, input, async (parsed) => {
          const params: CreateClientEventParams = { parent: parsed.parent, ...systemParams(parsed) };
          if (parsed.clientEvent !== undefined) params.clientEvent = parsed.clientEvent;
          return client.createClientEvent(params);
        }),
    },
    {
      name: "list_companies",
      description: "List every company associated with the project via GET /v3p1beta1/{parent}/companies.",
      method: "GET",
      path: "/v3p1beta1/{parent}/companies",
      operationId: "jobs.projects.companies.list",
      inputSchema: listCompaniesSchema,
      handler: (input) =>
        run(listCompaniesSchema, input, async (parsed) => {
          const params: ListCompaniesParams = { parent: parsed.parent, ...systemParams(parsed) };
          if (parsed.pageSize !== undefined) params.pageSize = parsed.pageSize;
          if (parsed.pageToken !== undefined) params.pageToken = parsed.pageToken;
          if (parsed.requireOpenJobs !== undefined) params.requireOpenJobs = parsed.requireOpenJobs;
          return client.listCompanies(params);
        }),
    },
    {
      name: "create_company",
      description: "Create a new company entity via POST /v3p1beta1/{parent}/companies.",
      method: "POST",
      path: "/v3p1beta1/{parent}/companies",
      operationId: "jobs.projects.companies.create",
      inputSchema: createCompanySchema,
      handler: (input) =>
        run(createCompanySchema, input, async (parsed) => {
          const params: CreateCompanyParams = { parent: parsed.parent, ...systemParams(parsed) };
          if (parsed.company !== undefined) params.company = parsed.company;
          return client.createCompany(params);
        }),
    },
    {
      name: "list_jobs",
      description: "List jobs matching a filter via GET /v3p1beta1/{parent}/jobs.",
      method: "GET",
      path: "/v3p1beta1/{parent}/jobs",
      operationId: "jobs.projects.jobs.list",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(listJobsSchema, input, async (parsed) => {
          const params: ListJobsParams = { parent: parsed.parent, ...systemParams(parsed) };
          if (parsed.filter !== undefined) params.filter = parsed.filter;
          if (parsed.jobView !== undefined) params.jobView = parsed.jobView;
          if (parsed.pageSize !== undefined) params.pageSize = parsed.pageSize;
          if (parsed.pageToken !== undefined) params.pageToken = parsed.pageToken;
          return client.listJobs(params);
        }),
    },
    {
      name: "create_job",
      description: "Create a new job posting via POST /v3p1beta1/{parent}/jobs.",
      method: "POST",
      path: "/v3p1beta1/{parent}/jobs",
      operationId: "jobs.projects.jobs.create",
      inputSchema: createJobSchema,
      handler: (input) =>
        run(createJobSchema, input, async (parsed) => {
          const params: CreateJobParams = { parent: parsed.parent, ...systemParams(parsed) };
          if (parsed.job !== undefined) params.job = parsed.job;
          return client.createJob(params);
        }),
    },
    {
      name: "batch_delete_jobs",
      description: "Delete a list of jobs by filter via POST /v3p1beta1/{parent}/jobs:batchDelete.",
      method: "POST",
      path: "/v3p1beta1/{parent}/jobs:batchDelete",
      operationId: "jobs.projects.jobs.batchDelete",
      inputSchema: batchDeleteJobsSchema,
      handler: (input) =>
        run(batchDeleteJobsSchema, input, async (parsed) => {
          const params: BatchDeleteJobsParams = { parent: parsed.parent, ...systemParams(parsed) };
          if (parsed.filter !== undefined) params.filter = parsed.filter;
          return client.batchDeleteJobs(params);
        }),
    },
    {
      name: "search_jobs",
      description: "Search jobs for the caller's visible postings via POST /v3p1beta1/{parent}/jobs:search.",
      method: "POST",
      path: "/v3p1beta1/{parent}/jobs:search",
      operationId: "jobs.projects.jobs.search",
      inputSchema: searchJobsSchema,
      handler: (input) =>
        run(searchJobsSchema, input, async (parsed) => {
          const params: SearchJobsParams = { parent: parsed.parent, ...systemParams(parsed) };
          if (parsed.searchJobsRequest !== undefined) params.searchJobsRequest = parsed.searchJobsRequest;
          return client.searchJobs(params);
        }),
    },
    {
      name: "search_jobs_for_alert",
      description: "Search jobs targeting passive seekers via POST /v3p1beta1/{parent}/jobs:searchForAlert.",
      method: "POST",
      path: "/v3p1beta1/{parent}/jobs:searchForAlert",
      operationId: "jobs.projects.jobs.searchForAlert",
      inputSchema: searchJobsForAlertSchema,
      handler: (input) =>
        run(searchJobsForAlertSchema, input, async (parsed) => {
          const params: SearchJobsForAlertParams = { parent: parsed.parent, ...systemParams(parsed) };
          if (parsed.searchJobsRequest !== undefined) params.searchJobsRequest = parsed.searchJobsRequest;
          return client.searchJobsForAlert(params);
        }),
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

export type { ClientOptions, JsonObject };
