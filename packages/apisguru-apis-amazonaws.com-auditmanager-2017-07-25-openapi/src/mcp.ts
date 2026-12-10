/**
 * Semantic MCP server for the AWS Audit Manager API (2017-07-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AuditManagerClient,
  SDK_ENDPOINTS,
  type CallInput,
  type JsonObject,
} from "./client";
import type { QueryValue } from "./url";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AuditManagerClient;
}

/** Normalised tool input after Zod validation. */
export interface ToolInput {
  pathParams?: Record<string, string>;
  queryParams?: Record<string, QueryValue>;
  body?: JsonObject;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AuditManagerClient) => Promise<unknown>;
}

const uuidSchema = z
  .string()
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .describe("UUID-formatted resource identifier.");

const tokenSchema = z
  .string()
  .min(1)
  .max(1000)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of results to return on this page.");

const controlSetIdSchema = z
  .string()
  .min(1)
  .max(300)
  .describe("Identifier of a control set, which is its name in plain string form.");

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("Amazon Resource Name of the target resource.");

const pagination = {
  nextToken: tokenSchema.optional(),
  maxResults: maxResultsSchema.optional(),
};

const jsonBodySchema = z
  .record(z.unknown())
  .describe("JSON request payload for the operation, matching the OpenAPI request body.");

const pathSchemas: Record<string, z.ZodTypeAny> = {
  assessmentId: uuidSchema,
  assessmentReportId: uuidSchema,
  controlId: uuidSchema,
  evidenceFolderId: uuidSchema,
  evidenceId: uuidSchema,
  frameworkId: uuidSchema,
  requestId: uuidSchema,
  controlSetId: controlSetIdSchema,
  resourceArn: arnSchema,
};

function pathParamSchema(name: string): z.ZodTypeAny {
  return pathSchemas[name] ?? z.string().min(1).describe(`Path parameter ${name}.`);
}

interface OpSpec {
  readonly operationId: string;
  readonly summary: string;
  readonly pathParams?: readonly string[];
  readonly queryParams?: z.ZodRawShape;
  readonly requiresQueryParams?: boolean;
  readonly body?: boolean;
  readonly run: (client: AuditManagerClient, input: ToolInput) => Promise<JsonObject>;
}

function pickPath<K extends string>(input: ToolInput, ...names: K[]): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const name of names) {
    const value = input.pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    out[name] = value;
  }
  return out;
}

const OPERATIONS: readonly OpSpec[] = [
  {
    operationId: "AssociateAssessmentReportEvidenceFolder",
    summary: "Associates an evidence folder to an assessment report in an Audit Manager assessment.",
    pathParams: ["assessmentId"],
    body: true,
    run: (c, i) => c.AssociateAssessmentReportEvidenceFolder({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "BatchAssociateAssessmentReportEvidence",
    summary: "Associates a list of evidence to an assessment report in an Audit Manager assessment.",
    pathParams: ["assessmentId"],
    body: true,
    run: (c, i) => c.BatchAssociateAssessmentReportEvidence({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "BatchCreateDelegationByAssessment",
    summary: "Creates a batch of delegations for an assessment in Audit Manager.",
    pathParams: ["assessmentId"],
    body: true,
    run: (c, i) => c.BatchCreateDelegationByAssessment({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "BatchDeleteDelegationByAssessment",
    summary: "Deletes a batch of delegations for an assessment in Audit Manager.",
    pathParams: ["assessmentId"],
    body: true,
    run: (c, i) => c.BatchDeleteDelegationByAssessment({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "BatchDisassociateAssessmentReportEvidence",
    summary: "Disassociates a list of evidence from an assessment report in Audit Manager.",
    pathParams: ["assessmentId"],
    body: true,
    run: (c, i) => c.BatchDisassociateAssessmentReportEvidence({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "BatchImportEvidenceToAssessmentControl",
    summary: "Adds one or more pieces of evidence to a control in an Audit Manager assessment.",
    pathParams: ["assessmentId", "controlSetId", "controlId"],
    body: true,
    run: (c, i) =>
      c.BatchImportEvidenceToAssessmentControl({
        ...i,
        pathParams: pickPath(i, "assessmentId", "controlSetId", "controlId"),
      }),
  },
  {
    operationId: "CreateAssessment",
    summary: "Creates an assessment in Audit Manager.",
    body: true,
    run: (c, i) => c.CreateAssessment(i),
  },
  {
    operationId: "ListAssessments",
    summary: "Returns a list of current and past assessments from Audit Manager.",
    queryParams: {
      status: z.enum(["ACTIVE", "INACTIVE"]).optional().describe("Filter by assessment status."),
      ...pagination,
    },
    run: (c, i) => c.ListAssessments(i),
  },
  {
    operationId: "CreateAssessmentFramework",
    summary: "Creates a custom framework in Audit Manager.",
    body: true,
    run: (c, i) => c.CreateAssessmentFramework(i),
  },
  {
    operationId: "CreateAssessmentReport",
    summary: "Creates an assessment report for the specified assessment.",
    pathParams: ["assessmentId"],
    body: true,
    run: (c, i) => c.CreateAssessmentReport({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "CreateControl",
    summary: "Creates a new custom control in Audit Manager.",
    body: true,
    run: (c, i) => c.CreateControl(i),
  },
  {
    operationId: "DeleteAssessment",
    summary: "Deletes an assessment in Audit Manager.",
    pathParams: ["assessmentId"],
    run: (c, i) => c.DeleteAssessment({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "GetAssessment",
    summary: "Gets information about a specified assessment.",
    pathParams: ["assessmentId"],
    run: (c, i) => c.GetAssessment({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "UpdateAssessment",
    summary: "Edits an Audit Manager assessment.",
    pathParams: ["assessmentId"],
    body: true,
    run: (c, i) => c.UpdateAssessment({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "DeleteAssessmentFramework",
    summary: "Deletes a custom framework in Audit Manager.",
    pathParams: ["frameworkId"],
    run: (c, i) => c.DeleteAssessmentFramework({ ...i, pathParams: pickPath(i, "frameworkId") }),
  },
  {
    operationId: "GetAssessmentFramework",
    summary: "Gets information about a specified framework.",
    pathParams: ["frameworkId"],
    run: (c, i) => c.GetAssessmentFramework({ ...i, pathParams: pickPath(i, "frameworkId") }),
  },
  {
    operationId: "UpdateAssessmentFramework",
    summary: "Updates a custom framework in Audit Manager.",
    pathParams: ["frameworkId"],
    body: true,
    run: (c, i) => c.UpdateAssessmentFramework({ ...i, pathParams: pickPath(i, "frameworkId") }),
  },
  {
    operationId: "DeleteAssessmentFrameworkShare",
    summary: "Deletes a share request for a custom framework in Audit Manager.",
    pathParams: ["requestId"],
    queryParams: {
      requestType: z.enum(["SENT", "RECEIVED"]).describe("Whether the share request was sent or received."),
    },
    requiresQueryParams: true,
    run: (c, i) => c.DeleteAssessmentFrameworkShare({ ...i, pathParams: pickPath(i, "requestId") }),
  },
  {
    operationId: "DeleteAssessmentReport",
    summary: "Deletes an assessment report in Audit Manager.",
    pathParams: ["assessmentId", "assessmentReportId"],
    run: (c, i) =>
      c.DeleteAssessmentReport({
        ...i,
        pathParams: pickPath(i, "assessmentId", "assessmentReportId"),
      }),
  },
  {
    operationId: "DeleteControl",
    summary: "Deletes a custom control in Audit Manager.",
    pathParams: ["controlId"],
    run: (c, i) => c.DeleteControl({ ...i, pathParams: pickPath(i, "controlId") }),
  },
  {
    operationId: "GetControl",
    summary: "Gets information about a specified control.",
    pathParams: ["controlId"],
    run: (c, i) => c.GetControl({ ...i, pathParams: pickPath(i, "controlId") }),
  },
  {
    operationId: "UpdateControl",
    summary: "Updates a custom control in Audit Manager.",
    pathParams: ["controlId"],
    body: true,
    run: (c, i) => c.UpdateControl({ ...i, pathParams: pickPath(i, "controlId") }),
  },
  {
    operationId: "DeregisterAccount",
    summary: "Deregisters an account in Audit Manager.",
    run: (c, i) => c.DeregisterAccount(i),
  },
  {
    operationId: "DeregisterOrganizationAdminAccount",
    summary: "Removes the specified account as a delegated administrator for Audit Manager.",
    body: true,
    run: (c, i) => c.DeregisterOrganizationAdminAccount(i),
  },
  {
    operationId: "DisassociateAssessmentReportEvidenceFolder",
    summary: "Disassociates an evidence folder from the specified assessment report.",
    pathParams: ["assessmentId"],
    body: true,
    run: (c, i) =>
      c.DisassociateAssessmentReportEvidenceFolder({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "GetAccountStatus",
    summary: "Gets the registration status of an account in Audit Manager.",
    run: (c, i) => c.GetAccountStatus(i),
  },
  {
    operationId: "GetAssessmentReportUrl",
    summary: "Gets the URL of an assessment report in Audit Manager.",
    pathParams: ["assessmentId", "assessmentReportId"],
    run: (c, i) =>
      c.GetAssessmentReportUrl({
        ...i,
        pathParams: pickPath(i, "assessmentId", "assessmentReportId"),
      }),
  },
  {
    operationId: "GetChangeLogs",
    summary: "Gets a list of changelogs from Audit Manager.",
    pathParams: ["assessmentId"],
    queryParams: {
      controlSetId: controlSetIdSchema.optional(),
      controlId: uuidSchema.optional(),
      ...pagination,
    },
    run: (c, i) => c.GetChangeLogs({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "GetDelegations",
    summary: "Gets a list of delegations from an audit owner to a delegate.",
    queryParams: { ...pagination },
    run: (c, i) => c.GetDelegations(i),
  },
  {
    operationId: "GetEvidence",
    summary: "Gets information about a specified evidence item.",
    pathParams: ["assessmentId", "controlSetId", "evidenceFolderId", "evidenceId"],
    run: (c, i) =>
      c.GetEvidence({
        ...i,
        pathParams: pickPath(i, "assessmentId", "controlSetId", "evidenceFolderId", "evidenceId"),
      }),
  },
  {
    operationId: "GetEvidenceByEvidenceFolder",
    summary: "Gets all evidence from a specified evidence folder in Audit Manager.",
    pathParams: ["assessmentId", "controlSetId", "evidenceFolderId"],
    queryParams: { ...pagination },
    run: (c, i) =>
      c.GetEvidenceByEvidenceFolder({
        ...i,
        pathParams: pickPath(i, "assessmentId", "controlSetId", "evidenceFolderId"),
      }),
  },
  {
    operationId: "GetEvidenceFileUploadUrl",
    summary: "Creates a presigned S3 URL that can be used to upload a file as manual evidence.",
    queryParams: {
      fileName: z
        .string()
        .min(1)
        .max(300)
        .describe("Name of the file to upload as manual evidence."),
    },
    requiresQueryParams: true,
    run: (c, i) => c.GetEvidenceFileUploadUrl(i),
  },
  {
    operationId: "GetEvidenceFolder",
    summary: "Gets an evidence folder from a specified assessment in Audit Manager.",
    pathParams: ["assessmentId", "controlSetId", "evidenceFolderId"],
    run: (c, i) =>
      c.GetEvidenceFolder({
        ...i,
        pathParams: pickPath(i, "assessmentId", "controlSetId", "evidenceFolderId"),
      }),
  },
  {
    operationId: "GetEvidenceFoldersByAssessment",
    summary: "Gets the evidence folders from a specified assessment in Audit Manager.",
    pathParams: ["assessmentId"],
    queryParams: { ...pagination },
    run: (c, i) =>
      c.GetEvidenceFoldersByAssessment({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "GetEvidenceFoldersByAssessmentControl",
    summary: "Gets evidence folders associated with a specified control in an assessment.",
    pathParams: ["assessmentId", "controlSetId", "controlId"],
    queryParams: { ...pagination },
    run: (c, i) =>
      c.GetEvidenceFoldersByAssessmentControl({
        ...i,
        pathParams: pickPath(i, "assessmentId", "controlSetId", "controlId"),
      }),
  },
  {
    operationId: "GetInsights",
    summary: "Gets the latest analytics data for all your current active assessments.",
    run: (c, i) => c.GetInsights(i),
  },
  {
    operationId: "GetInsightsByAssessment",
    summary: "Gets the latest analytics data for a specific active assessment.",
    pathParams: ["assessmentId"],
    run: (c, i) => c.GetInsightsByAssessment({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "GetOrganizationAdminAccount",
    summary: "Gets the delegated administrator account for a specified organization.",
    run: (c, i) => c.GetOrganizationAdminAccount(i),
  },
  {
    operationId: "GetServicesInScope",
    summary: "Gets the Amazon Web Services that can be included in an assessment.",
    run: (c, i) => c.GetServicesInScope(i),
  },
  {
    operationId: "GetSettings",
    summary: "Gets the settings for a specified Amazon Web Services account.",
    pathParams: ["attribute"],
    run: (c, i) => c.GetSettings({ ...i, pathParams: pickPath(i, "attribute") }),
  },
  {
    operationId: "ListAssessmentControlInsightsByControlDomain",
    summary: "Lists analytics data for controls in a control domain and active assessment.",
    queryParams: {
      controlDomainId: uuidSchema,
      assessmentId: uuidSchema,
      ...pagination,
    },
    requiresQueryParams: true,
    run: (c, i) => c.ListAssessmentControlInsightsByControlDomain(i),
  },
  {
    operationId: "ListAssessmentFrameworkShareRequests",
    summary: "Returns a list of sent or received share requests for custom frameworks.",
    queryParams: {
      requestType: z.enum(["SENT", "RECEIVED"]).describe("Whether to list sent or received requests."),
      ...pagination,
    },
    requiresQueryParams: true,
    run: (c, i) => c.ListAssessmentFrameworkShareRequests(i),
  },
  {
    operationId: "ListAssessmentFrameworks",
    summary: "Returns a list of the frameworks available in the Audit Manager library.",
    queryParams: {
      frameworkType: z.enum(["Standard", "Custom"]).describe("Type of framework to list."),
      ...pagination,
    },
    requiresQueryParams: true,
    run: (c, i) => c.ListAssessmentFrameworks(i),
  },
  {
    operationId: "ListAssessmentReports",
    summary: "Returns a list of assessment reports created in Audit Manager.",
    queryParams: { ...pagination },
    run: (c, i) => c.ListAssessmentReports(i),
  },
  {
    operationId: "ListControlDomainInsights",
    summary: "Lists analytics data for control domains across all active assessments.",
    queryParams: { ...pagination },
    run: (c, i) => c.ListControlDomainInsights(i),
  },
  {
    operationId: "ListControlDomainInsightsByAssessment",
    summary: "Lists analytics data for control domains within a specified active assessment.",
    queryParams: {
      assessmentId: uuidSchema,
      ...pagination,
    },
    requiresQueryParams: true,
    run: (c, i) => c.ListControlDomainInsightsByAssessment(i),
  },
  {
    operationId: "ListControlInsightsByControlDomain",
    summary: "Lists analytics data for controls within a control domain across all assessments.",
    queryParams: {
      controlDomainId: uuidSchema,
      ...pagination,
    },
    requiresQueryParams: true,
    run: (c, i) => c.ListControlInsightsByControlDomain(i),
  },
  {
    operationId: "ListControls",
    summary: "Returns a list of controls from Audit Manager.",
    queryParams: {
      controlType: z.enum(["Standard", "Custom"]).describe("Type of control to list."),
      ...pagination,
    },
    requiresQueryParams: true,
    run: (c, i) => c.ListControls(i),
  },
  {
    operationId: "ListKeywordsForDataSource",
    summary: "Returns keywords that are pre-mapped to a control data source.",
    queryParams: {
      source: z
        .enum(["AWS_Cloudtrail", "AWS_Config", "AWS_Security_Hub", "AWS_API_Call", "MANUAL"])
        .describe("Control mapping data source the keywords apply to."),
      ...pagination,
    },
    requiresQueryParams: true,
    run: (c, i) => c.ListKeywordsForDataSource(i),
  },
  {
    operationId: "ListNotifications",
    summary: "Returns a list of all Audit Manager notifications.",
    queryParams: { ...pagination },
    run: (c, i) => c.ListNotifications(i),
  },
  {
    operationId: "ListTagsForResource",
    summary: "Returns a list of tags for the specified resource in Audit Manager.",
    pathParams: ["resourceArn"],
    run: (c, i) => c.ListTagsForResource({ ...i, pathParams: pickPath(i, "resourceArn") }),
  },
  {
    operationId: "TagResource",
    summary: "Tags the specified resource in Audit Manager.",
    pathParams: ["resourceArn"],
    body: true,
    run: (c, i) => c.TagResource({ ...i, pathParams: pickPath(i, "resourceArn") }),
  },
  {
    operationId: "RegisterAccount",
    summary: "Enables Audit Manager for the specified Amazon Web Services account.",
    body: true,
    run: (c, i) => c.RegisterAccount(i),
  },
  {
    operationId: "RegisterOrganizationAdminAccount",
    summary: "Enables an account within the organization as delegated administrator.",
    body: true,
    run: (c, i) => c.RegisterOrganizationAdminAccount(i),
  },
  {
    operationId: "StartAssessmentFrameworkShare",
    summary: "Creates a share request for a custom framework in Audit Manager.",
    pathParams: ["frameworkId"],
    body: true,
    run: (c, i) => c.StartAssessmentFrameworkShare({ ...i, pathParams: pickPath(i, "frameworkId") }),
  },
  {
    operationId: "UntagResource",
    summary: "Removes a tag from a resource in Audit Manager.",
    pathParams: ["resourceArn"],
    queryParams: {
      tagKeys: z.array(z.string().min(1).max(128)).min(1).max(50).describe("Tag keys to remove."),
    },
    requiresQueryParams: true,
    run: (c, i) => c.UntagResource({ ...i, pathParams: pickPath(i, "resourceArn") }),
  },
  {
    operationId: "UpdateAssessmentControl",
    summary: "Updates a control within an assessment in Audit Manager.",
    pathParams: ["assessmentId", "controlSetId", "controlId"],
    body: true,
    run: (c, i) =>
      c.UpdateAssessmentControl({
        ...i,
        pathParams: pickPath(i, "assessmentId", "controlSetId", "controlId"),
      }),
  },
  {
    operationId: "UpdateAssessmentControlSetStatus",
    summary: "Updates the status of a control set in an Audit Manager assessment.",
    pathParams: ["assessmentId", "controlSetId"],
    body: true,
    run: (c, i) =>
      c.UpdateAssessmentControlSetStatus({
        ...i,
        pathParams: pickPath(i, "assessmentId", "controlSetId"),
      }),
  },
  {
    operationId: "UpdateAssessmentFrameworkShare",
    summary: "Updates a share request for a custom framework in Audit Manager.",
    pathParams: ["requestId"],
    body: true,
    run: (c, i) => c.UpdateAssessmentFrameworkShare({ ...i, pathParams: pickPath(i, "requestId") }),
  },
  {
    operationId: "UpdateAssessmentStatus",
    summary: "Updates the status of an assessment in Audit Manager.",
    pathParams: ["assessmentId"],
    body: true,
    run: (c, i) => c.UpdateAssessmentStatus({ ...i, pathParams: pickPath(i, "assessmentId") }),
  },
  {
    operationId: "UpdateSettings",
    summary: "Updates Audit Manager settings for the current account.",
    body: true,
    run: (c, i) => c.UpdateSettings(i),
  },
  {
    operationId: "ValidateAssessmentReportIntegrity",
    summary: "Validates the integrity of an assessment report in Audit Manager.",
    body: true,
    run: (c, i) => c.ValidateAssessmentReportIntegrity(i),
  },
];

function endpointFor(operationId: string): { method: string; path: string } {
  const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (endpoint === undefined) {
    throw new Error(`No SDK endpoint registered for operation ${operationId}`);
  }
  return { method: endpoint.method, path: endpoint.path };
}

function inputSchemaFor(spec: OpSpec): z.ZodTypeAny {
  const shape: z.ZodRawShape = {};
  if (spec.pathParams !== undefined && spec.pathParams.length > 0) {
    const pathShape: z.ZodRawShape = {};
    for (const name of spec.pathParams) {
      pathShape[name] = pathParamSchema(name);
    }
    shape.pathParams = z.object(pathShape).strict();
  }
  if (spec.queryParams !== undefined) {
    const querySchema = z.object(spec.queryParams).strict();
    shape.queryParams = spec.requiresQueryParams === true ? querySchema : querySchema.optional();
  }
  if (spec.body === true) {
    shape.body = jsonBodySchema;
  }
  return z.object(shape).strict();
}

let sharedClient: AuditManagerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AuditManagerClient {
  if (sharedClient === null) {
    sharedClient = new AuditManagerClient();
  }
  return sharedClient;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.map((spec) => {
  const schema = inputSchemaFor(spec);
  const endpoint = endpointFor(spec.operationId);
  return {
    name: spec.operationId,
    description: spec.summary,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: (input: unknown, client?: AuditManagerClient): Promise<unknown> => {
      const parsed = schema.parse(input) as ToolInput;
      return spec.run(client ?? getSharedClient(), parsed);
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AuditManagerClient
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

/** Re-exported input type for consumers building typed call payloads. */
export type { CallInput };
