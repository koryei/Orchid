import { z } from "zod";
import {
  ApiError,
  MacieClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  type OperationId,
  type QueryValue,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: OperationId;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** A tool listing entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Amazon Macie 2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-macie2-2020-01-01-openapi";
const SERVER_VERSION = "2020-01-01";

/** Shape metadata of one operation: parameters, body and summary. */
interface OperationMeta {
  readonly summary: string;
  readonly pathParams?: readonly string[];
  readonly query?: readonly string[];
  readonly requiredQuery?: readonly string[];
  readonly body?: boolean;
}

const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  id: "The unique identifier for the Amazon Macie resource that the request applies to.",
  jobId: "The unique identifier for the classification job.",
  findingId: "The unique identifier for the finding.",
  resourceArn: "The Amazon Resource Name (ARN) of the resource.",
  adminAccountId: "The Amazon Web Services account ID of the delegated Macie administrator account.",
  tagKeys: "One or more tag keys to remove from the resource.",
  maxResults: "The maximum number of items to include in each page of a paginated response.",
  nextToken: "The nextToken string that specifies which page of results to return.",
  ignoreJobChecks: "Force deletion of the allow list even if active classification jobs use it.",
  onlyAssociated: "Whether to include all accounts or only current member accounts.",
  timeRange: "The inclusive time period to retrieve usage data for.",
  name: "The name of the classification scope.",
};

const OPERATIONS: Readonly<Record<OperationId, OperationMeta>> = {
  AcceptInvitation: { summary: "Accept a Macie membership invitation.", body: true },
  BatchGetCustomDataIdentifiers: { summary: "Retrieve one or more custom data identifiers.", body: true },
  CreateAllowList: { summary: "Create an allow list with its criteria and settings.", body: true },
  ListAllowLists: { summary: "List the allow lists for an account.", query: ["maxResults", "nextToken"] },
  CreateClassificationJob: { summary: "Create a classification job.", body: true },
  CreateCustomDataIdentifier: { summary: "Create a custom data identifier.", body: true },
  CreateFindingsFilter: { summary: "Create a findings filter.", body: true },
  ListFindingsFilters: {
    summary: "List the findings filters for an account.",
    query: ["maxResults", "nextToken"],
  },
  CreateInvitations: { summary: "Send Macie membership invitations to accounts.", body: true },
  ListInvitations: { summary: "List received membership invitations.", query: ["maxResults", "nextToken"] },
  CreateMember: { summary: "Associate an account with the administrator account.", body: true },
  ListMembers: {
    summary: "List accounts associated with the administrator account.",
    query: ["maxResults", "nextToken", "onlyAssociated"],
  },
  CreateSampleFindings: { summary: "Create sample findings.", body: true },
  DeclineInvitations: { summary: "Decline membership invitations.", body: true },
  DeleteAllowList: {
    summary: "Delete an allow list.",
    pathParams: ["id"],
    query: ["ignoreJobChecks"],
  },
  GetAllowList: { summary: "Retrieve the settings and status of an allow list.", pathParams: ["id"] },
  UpdateAllowList: { summary: "Update the settings of an allow list.", pathParams: ["id"], body: true },
  DeleteCustomDataIdentifier: {
    summary: "Soft delete a custom data identifier.",
    pathParams: ["id"],
  },
  GetCustomDataIdentifier: {
    summary: "Retrieve a custom data identifier.",
    pathParams: ["id"],
  },
  DeleteFindingsFilter: { summary: "Delete a findings filter.", pathParams: ["id"] },
  GetFindingsFilter: { summary: "Retrieve a findings filter.", pathParams: ["id"] },
  UpdateFindingsFilter: { summary: "Update a findings filter.", pathParams: ["id"], body: true },
  DeleteInvitations: { summary: "Delete membership invitations.", body: true },
  DeleteMember: { summary: "Delete an administrator/member association.", pathParams: ["id"] },
  GetMember: { summary: "Retrieve an associated account.", pathParams: ["id"] },
  DescribeBuckets: {
    summary: "Query statistics about monitored S3 buckets.",
    query: ["maxResults", "nextToken"],
    body: true,
  },
  DescribeClassificationJob: {
    summary: "Retrieve the status and settings of a classification job.",
    pathParams: ["jobId"],
  },
  UpdateClassificationJob: {
    summary: "Change the status of a classification job.",
    pathParams: ["jobId"],
    body: true,
  },
  DescribeOrganizationConfiguration: { summary: "Retrieve the organization configuration." },
  UpdateOrganizationConfiguration: { summary: "Update the organization configuration.", body: true },
  DisableMacie: { summary: "Disable Macie and delete its settings and resources." },
  EnableMacie: { summary: "Enable Macie and apply configuration settings.", body: true },
  GetMacieSession: { summary: "Retrieve the status and configuration of the Macie account." },
  UpdateMacieSession: { summary: "Suspend, re-enable or reconfigure Macie.", body: true },
  DisableOrganizationAdminAccount: {
    summary: "Disable a delegated administrator account.",
    query: ["adminAccountId"],
    requiredQuery: ["adminAccountId"],
  },
  DisassociateFromAdministratorAccount: { summary: "Disassociate from the administrator account." },
  DisassociateFromMasterAccount: { summary: "Disassociate from the master account (deprecated)." },
  DisassociateMember: {
    summary: "Disassociate a member account from the administrator.",
    pathParams: ["id"],
  },
  EnableOrganizationAdminAccount: { summary: "Designate a delegated administrator account.", body: true },
  ListOrganizationAdminAccounts: {
    summary: "List delegated administrator accounts.",
    query: ["maxResults", "nextToken"],
  },
  GetAdministratorAccount: { summary: "Retrieve information about the administrator account." },
  GetAutomatedDiscoveryConfiguration: {
    summary: "Retrieve the automated sensitive data discovery configuration.",
  },
  UpdateAutomatedDiscoveryConfiguration: {
    summary: "Enable or disable automated sensitive data discovery.",
    body: true,
  },
  GetBucketStatistics: { summary: "Query aggregated statistics about S3 buckets.", body: true },
  GetClassificationExportConfiguration: {
    summary: "Retrieve the classification export configuration.",
  },
  PutClassificationExportConfiguration: {
    summary: "Create or update the classification export configuration.",
    body: true,
  },
  GetClassificationScope: { summary: "Retrieve the classification scope.", pathParams: ["id"] },
  UpdateClassificationScope: {
    summary: "Update the classification scope.",
    pathParams: ["id"],
    body: true,
  },
  GetFindingStatistics: { summary: "Query aggregated statistics about findings.", body: true },
  GetFindings: { summary: "Retrieve the details of one or more findings.", body: true },
  GetFindingsPublicationConfiguration: {
    summary: "Retrieve the findings publication configuration.",
  },
  PutFindingsPublicationConfiguration: {
    summary: "Update the findings publication configuration.",
    body: true,
  },
  GetInvitationsCount: { summary: "Count received membership invitations." },
  GetMasterAccount: { summary: "Retrieve information about the master account (deprecated)." },
  GetResourceProfile: {
    summary: "Retrieve discovery statistics for an S3 bucket.",
    query: ["resourceArn"],
    requiredQuery: ["resourceArn"],
  },
  UpdateResourceProfile: {
    summary: "Update the sensitivity score of an S3 bucket.",
    query: ["resourceArn"],
    requiredQuery: ["resourceArn"],
    body: true,
  },
  GetRevealConfiguration: { summary: "Retrieve the sensitive data reveal configuration." },
  UpdateRevealConfiguration: { summary: "Update the sensitive data reveal configuration.", body: true },
  GetSensitiveDataOccurrences: {
    summary: "Retrieve occurrences of sensitive data for a finding.",
    pathParams: ["findingId"],
  },
  GetSensitiveDataOccurrencesAvailability: {
    summary: "Check whether sensitive data can be retrieved for a finding.",
    pathParams: ["findingId"],
  },
  GetSensitivityInspectionTemplate: {
    summary: "Retrieve the sensitivity inspection template.",
    pathParams: ["id"],
  },
  UpdateSensitivityInspectionTemplate: {
    summary: "Update the sensitivity inspection template.",
    pathParams: ["id"],
    body: true,
  },
  GetUsageStatistics: {
    summary: "Query quotas and usage data for accounts.",
    query: ["maxResults", "nextToken"],
    body: true,
  },
  GetUsageTotals: { summary: "Query aggregated usage data.", query: ["timeRange"] },
  ListClassificationJobs: {
    summary: "List classification jobs.",
    query: ["maxResults", "nextToken"],
    body: true,
  },
  ListClassificationScopes: { summary: "List classification scopes.", query: ["name", "nextToken"] },
  ListCustomDataIdentifiers: {
    summary: "List custom data identifiers.",
    query: ["maxResults", "nextToken"],
    body: true,
  },
  ListFindings: {
    summary: "List findings matching criteria.",
    query: ["maxResults", "nextToken"],
    body: true,
  },
  ListManagedDataIdentifiers: {
    summary: "List the managed data identifiers Macie provides.",
    query: ["nextToken"],
    body: true,
  },
  ListResourceProfileArtifacts: {
    summary: "List objects selected for automated discovery.",
    query: ["nextToken", "resourceArn"],
    requiredQuery: ["resourceArn"],
  },
  ListResourceProfileDetections: {
    summary: "List sensitive data types found in a bucket.",
    query: ["maxResults", "nextToken", "resourceArn"],
    requiredQuery: ["resourceArn"],
  },
  UpdateResourceProfileDetections: {
    summary: "Update the sensitivity scoring settings of a bucket.",
    query: ["resourceArn"],
    requiredQuery: ["resourceArn"],
    body: true,
  },
  ListSensitivityInspectionTemplates: {
    summary: "List sensitivity inspection templates.",
    query: ["maxResults", "nextToken"],
  },
  ListTagsForResource: {
    summary: "List the tags of a resource.",
    pathParams: ["resourceArn"],
  },
  TagResource: { summary: "Add or update tags on a resource.", pathParams: ["resourceArn"], body: true },
  SearchResources: {
    summary: "Query information about monitored Amazon Web Services resources.",
    query: ["maxResults", "nextToken"],
    body: true,
  },
  TestCustomDataIdentifier: { summary: "Test a custom data identifier.", body: true },
  UntagResource: {
    summary: "Remove tags from a resource.",
    pathParams: ["resourceArn"],
    query: ["tagKeys"],
    requiredQuery: ["tagKeys"],
  },
  UpdateMemberSession: {
    summary: "Suspend or re-enable Macie for a member account.",
    pathParams: ["id"],
    body: true,
  },
};

function toToolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function paramSchema(name: string, required: boolean): z.ZodTypeAny {
  const description = PARAM_DESCRIPTIONS[name] ?? `The ${name} parameter.`;
  if (name === "tagKeys") {
    return z.array(z.string().min(1)).min(1).describe(description);
  }
  if (required) {
    return z.string().min(1).describe(description);
  }
  return z.union([z.string(), z.number(), z.boolean()]).optional().describe(description);
}

function buildSchema(meta: OperationMeta): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of meta.pathParams ?? []) {
    shape[name] = z
      .string()
      .min(1)
      .describe(PARAM_DESCRIPTIONS[name] ?? `The ${name} path parameter.`);
  }
  const requiredQuery = new Set(meta.requiredQuery ?? []);
  for (const name of meta.query ?? []) {
    shape[name] = paramSchema(name, requiredQuery.has(name));
  }
  if (meta.body) {
    shape.body = z
      .record(z.unknown())
      .describe("JSON request body accepted by the operation, as documented by the OpenAPI schema.");
  }
  return z.object(shape).strict();
}

/** Normalise an unknown value into a query-string value. */
function toQueryValue(value: unknown): QueryValue {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.filter((entry): entry is string => typeof entry === "string");
  }
  return undefined;
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined || data === null ? "{}" : JSON.stringify(data);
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

function findEndpoint(operationId: OperationId): { method: string; path: string } {
  const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!endpoint) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: endpoint.method, path: endpoint.path };
}

/**
 * Build the semantic MCP tool catalogue bound to a specific SDK client.
 *
 * Exactly one tool is produced per OpenAPI operation, so the catalogue covers
 * 100% of the endpoints declared in {@link SDK_ENDPOINTS}.
 */
export function createMcpTools(client: MacieClient): readonly McpTool[] {
  return OPERATION_IDS.map((operationId) => {
    const endpoint = findEndpoint(operationId);
    const meta = OPERATIONS[operationId];
    const schema = buildSchema(meta);
    const pathParamNames = meta.pathParams ?? [];
    const queryNames = meta.query ?? [];
    return {
      name: toToolName(operationId),
      description: `${meta.summary} (${endpoint.method} ${endpoint.path})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(
            new Error(
              parsed.error.issues
                .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
                .join("; ")
            )
          );
        }
        const data = parsed.data as Record<string, unknown>;
        const pathParams: Record<string, string> = {};
        for (const name of pathParamNames) {
          const value = data[name];
          if (typeof value === "string") {
            pathParams[name] = value;
          }
        }
        const query: Record<string, QueryValue> = {};
        for (const name of queryNames) {
          const value = toQueryValue(data[name]);
          if (value !== undefined) {
            query[name] = value;
          }
        }
        try {
          const result = await client.request(operationId, {
            pathParams,
            query,
            body: meta.body ? data.body : undefined,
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
export function createMcpServer(client: MacieClient): McpServer {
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
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MacieClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MacieClient());

/** The OpenAPI operation identifiers covered by {@link MCP_TOOLS}. */
export const MCP_OPERATION_IDS: readonly OperationId[] = OPERATION_IDS;
