import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ActionRequest,
  type ActionResponse,
  type ActionsList,
  type Aggregations,
  type AlertRule,
  type AlertRuleTemplate,
  type AlertRuleTemplatesList,
  type AlertRulesList,
  type Bookmark,
  type BookmarkList,
  type BookmarkRelation,
  type BookmarkRelationList,
  type Case,
  type CaseComment,
  type CaseCommentList,
  type CaseList,
  type CaseRelation,
  type CaseRelationList,
  type ClientOptions,
  type DataConnector,
  type DataConnectorList,
  type Entity,
  type EntityExpandParameters,
  type EntityExpandResponse,
  type EntityList,
  type EntityQuery,
  type EntityQueryList,
  type JsonValue,
  type OfficeConsent,
  type OfficeConsentList,
  type OperationsList,
  type RelationsModelInput,
  type Settings,
  type WorkspaceScope,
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

/** Semantic MCP server exposing every operation of the Security Insights API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-securityinsights-securityinsights-2019-01-01-preview-swagger";
const SERVER_VERSION = "2019-01-01-preview";
const W =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/" +
  "{operationalInsightsResourceProvider}/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights";

const MAX_INPUT_DEPTH = 24;
const MAX_INPUT_NODES = 5_000;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const short = z.string().max(256);
const text = z.string().max(4_096);
const id = z.string().min(1).max(256);

const scopeShape = {
  subscriptionId: z.string().min(1).max(128).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).max(256).describe("Resource group name"),
  operationalInsightsResourceProvider: z
    .string()
    .min(1)
    .max(256)
    .describe("Workspace resource provider namespace, e.g. Microsoft.OperationalInsights"),
  workspaceName: z.string().min(1).max(256).describe("Log Analytics workspace name"),
};

const odataShape = {
  filter: text.optional().describe("OData $filter expression"),
  orderBy: text.optional().describe("OData $orderby expression"),
  top: z.number().int().positive().max(1_000).optional().describe("OData $top page size"),
  skipToken: text.optional().describe("OData $skipToken continuation token"),
};

const jsonScalar = z.union([z.string().max(4_096), z.number(), z.boolean(), z.null()]);

const userInfo = z
  .object({
    email: short.optional(),
    name: short.optional(),
    objectId: short.nullable().optional(),
  })
  .strict();

const alertRuleProperties = z
  .object({
    alertRuleTemplateName: short.optional(),
    description: text.optional(),
    displayName: short.optional(),
    enabled: z.boolean().optional(),
    lastModifiedUtc: short.optional(),
    severity: z.enum(["High", "Medium", "Low", "Informational"]).optional(),
    query: text.optional(),
    queryFrequency: short.optional(),
    queryPeriod: short.optional(),
    suppressionDuration: short.optional(),
    suppressionEnabled: z.boolean().optional(),
    tactics: z.array(short).max(32).optional(),
    triggerOperator: z.enum(["GreaterThan", "LessThan", "Equal", "NotEqual"]).optional(),
    triggerThreshold: z.number().int().optional(),
    productFilter: short.optional(),
    displayNamesFilter: z.array(short).max(100).optional(),
    severitiesFilter: z.array(z.enum(["High", "Medium", "Low", "Informational"])).max(4).optional(),
  })
  .strict();

const alertRule = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    kind: z.enum(["Scheduled", "MicrosoftSecurityIncidentCreation", "Fusion"]).optional(),
    properties: alertRuleProperties.optional(),
  })
  .strict();

const actionRequest = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    properties: z.object({ triggerUri: text.optional() }).strict().optional(),
  })
  .strict();

const bookmark = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    properties: z
      .object({
        created: short.optional(),
        displayName: z.string().min(1).max(256),
        labels: z.array(short).max(50).optional(),
        notes: text.optional(),
        query: z.string().min(1).max(4_096),
        queryResult: text.optional(),
        updated: short.optional(),
        createdBy: userInfo.optional(),
        updatedBy: userInfo.optional(),
        incidentInfo: z
          .object({
            incidentId: short,
            relationName: short,
            severity: z.enum(["Critical", "High", "Medium", "Low", "Informational"]),
            title: short,
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

const caseResource = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    properties: z
      .object({
        caseNumber: z.number().int().optional(),
        closeReason: z.enum(["Resolved", "Dismissed", "TruePositive", "FalsePositive", "Other"]).optional(),
        closedReasonText: text.optional(),
        createdTimeUtc: short.optional(),
        description: text.optional(),
        endTimeUtc: short.optional(),
        labels: z.array(short).max(50).optional(),
        lastComment: text.optional(),
        lastUpdatedTimeUtc: short.optional(),
        owner: userInfo.optional(),
        relatedAlertIds: z.array(short).max(100).optional(),
        severity: z.enum(["Critical", "High", "Medium", "Low", "Informational"]),
        startTimeUtc: z.string().min(1).max(64),
        status: z.enum(["Draft", "New", "InProgress", "Closed"]),
        title: z.string().min(1).max(256),
        totalComments: z.number().int().optional(),
      })
      .strict(),
  })
  .strict();

const caseComment = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    properties: z
      .object({
        createdTimeUtc: short.optional(),
        message: z.string().min(1).max(4_096),
        userInfo: userInfo.optional(),
      })
      .strict(),
  })
  .strict();

const relationNode = z
  .object({
    etag: short.optional(),
    relationNodeId: short.optional(),
    relationNodeKind: z.enum(["Case", "Bookmark"]).optional(),
    relationAdditionalProperties: z
      .record(short)
      .refine((value) => Object.keys(value).length <= 50, { message: "Too many relation properties" })
      .optional(),
  })
  .strict();

const relationsModelInput = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    kind: z.enum(["CasesToBookmarks"]).optional(),
    properties: z
      .object({
        relationName: short.optional(),
        sourceRelationNode: relationNode.optional(),
        targetRelationNode: relationNode.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const dataConnector = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    kind: z
      .enum([
        "AzureActiveDirectory",
        "AzureSecurityCenter",
        "MicrosoftCloudAppSecurity",
        "ThreatIntelligence",
        "Office365",
        "AmazonWebServicesCloudTrail",
        "AzureAdvancedThreatProtection",
        "MicrosoftDefenderAdvancedThreatProtection",
      ])
      .optional(),
    properties: z
      .object({
        tenantId: short.optional(),
        subscriptionId: short.optional(),
        awsRoleArn: text.optional(),
        dataTypes: z
          .record(jsonScalar)
          .refine((value) => Object.keys(value).length <= 100, { message: "Too many data types" })
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const entityExpandParameters = z
  .object({
    endTime: short.optional(),
    expansionId: short.optional(),
    startTime: short.optional(),
  })
  .strict();

const settings = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    kind: z.enum(["UebaSettings", "ToggleSettings"]).optional(),
    properties: z
      .object({
        isEnabled: z.boolean().optional(),
        atpLicenseStatus: z.enum(["Enabled", "Disabled"]).optional(),
        statusInMcas: z.enum(["Enabled", "Disabled"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const operationsListSchema = z.object({}).strict();
const aggregationSchema = z
  .object({ ...scopeShape, aggregationsName: z.string().min(1).max(128).describe("Aggregation name, supports Cases") })
  .strict();
const alertRuleTemplateListSchema = z.object({ ...scopeShape }).strict();
const alertRuleTemplateGetSchema = z
  .object({ ...scopeShape, alertRuleTemplateId: id.describe("Alert rule template id") })
  .strict();
const alertRuleListSchema = z.object({ ...scopeShape }).strict();
const alertRuleKeySchema = z.object({ ...scopeShape, ruleId: id.describe("Alert rule id") }).strict();
const alertRulePutSchema = z.object({ ...scopeShape, ruleId: id, body: alertRule }).strict();
const actionsListSchema = z.object({ ...scopeShape, ruleId: id }).strict();
const actionKeySchema = z.object({ ...scopeShape, ruleId: id, actionId: id.describe("Action id") }).strict();
const actionPutSchema = z.object({ ...scopeShape, ruleId: id, actionId: id, body: actionRequest }).strict();
const bookmarkListSchema = z.object({ ...scopeShape }).strict();
const bookmarkKeySchema = z.object({ ...scopeShape, bookmarkId: id.describe("Bookmark id") }).strict();
const bookmarkPutSchema = z.object({ ...scopeShape, bookmarkId: id, body: bookmark }).strict();
const bookmarkRelationsListSchema = z.object({ ...scopeShape, bookmarkId: id, ...odataShape }).strict();
const bookmarkRelationKeySchema = z.object({ ...scopeShape, bookmarkId: id, relationName: id }).strict();
const bookmarkRelationPutSchema = z
  .object({ ...scopeShape, bookmarkId: id, relationName: id, body: relationsModelInput })
  .strict();
const caseListSchema = z.object({ ...scopeShape, ...odataShape }).strict();
const caseKeySchema = z.object({ ...scopeShape, caseId: id.describe("Case id") }).strict();
const casePutSchema = z.object({ ...scopeShape, caseId: id, body: caseResource }).strict();
const caseCommentsListSchema = z.object({ ...scopeShape, caseId: id, ...odataShape }).strict();
const caseCommentKeySchema = z.object({ ...scopeShape, caseId: id, caseCommentId: id }).strict();
const caseCommentPutSchema = z.object({ ...scopeShape, caseId: id, caseCommentId: id, body: caseComment }).strict();
const caseRelationsListSchema = z.object({ ...scopeShape, caseId: id, ...odataShape }).strict();
const caseRelationKeySchema = z.object({ ...scopeShape, caseId: id, relationName: id }).strict();
const caseRelationPutSchema = z
  .object({ ...scopeShape, caseId: id, relationName: id, body: relationsModelInput })
  .strict();
const dataConnectorListSchema = z.object({ ...scopeShape }).strict();
const dataConnectorKeySchema = z.object({ ...scopeShape, dataConnectorId: id.describe("Data connector id") }).strict();
const dataConnectorPutSchema = z.object({ ...scopeShape, dataConnectorId: id, body: dataConnector }).strict();
const entityListSchema = z.object({ ...scopeShape }).strict();
const entityKeySchema = z.object({ ...scopeShape, entityId: id.describe("Entity id") }).strict();
const entityExpandSchema = z.object({ ...scopeShape, entityId: id, body: entityExpandParameters }).strict();
const entityQueryListSchema = z.object({ ...scopeShape }).strict();
const entityQueryKeySchema = z.object({ ...scopeShape, entityQueryId: id }).strict();
const officeConsentListSchema = z.object({ ...scopeShape }).strict();
const officeConsentKeySchema = z.object({ ...scopeShape, consentId: id }).strict();
const settingKeySchema = z
  .object({ ...scopeShape, settingsName: id.describe("Setting name, supports Fusion, UEBA") })
  .strict();
const settingPutSchema = z.object({ ...scopeShape, settingsName: id, body: settings }).strict();

/** Iteratively bound input size, nesting and prototype-polluting keys. */
function guardInput(input: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return "Input payload too large";
    }
    if (item.depth > MAX_INPUT_DEPTH) {
      return "Input nesting too deep";
    }
    const value = item.value;
    if (Array.isArray(value)) {
      for (const child of value) {
        stack.push({ value: child, depth: item.depth + 1 });
      }
      continue;
    }
    if (value !== null && typeof value === "object") {
      const record = value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return `Unsafe object key: ${key}`;
        }
        stack.push({ value: record[key], depth: item.depth + 1 });
      }
    }
  }
  return null;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const rendered = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: rendered }] };
}

function redact(message: string): string {
  return message
    .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
    .replace(/([?&](?:token|access_token|refresh_token|sig|key|code)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\b(?:eyJ[A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9]{8,})\b/g, "[REDACTED]");
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw);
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
  const unsafe = guardInput(input);
  if (unsafe !== null) {
    return errorResult(new Error(unsafe));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function scopeOf(parsed: WorkspaceScope): WorkspaceScope {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    operationalInsightsResourceProvider: parsed.operationalInsightsResourceProvider,
    workspaceName: parsed.workspaceName,
  };
}

function odataOf(parsed: { filter?: string; orderBy?: string; top?: number; skipToken?: string }): {
  filter?: string;
  orderBy?: string;
  top?: number;
  skipToken?: string;
} {
  return { filter: parsed.filter, orderBy: parsed.orderBy, top: parsed.top, skipToken: parsed.skipToken };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  function make<Schema extends z.ZodTypeAny>(
    name: string,
    description: string,
    method: string,
    path: string,
    operationId: string,
    inputSchema: Schema,
    execute: (parsed: z.infer<Schema>, sdk: OrchidClient) => Promise<unknown>
  ): McpTool<Schema> {
    return {
      name,
      description,
      method,
      path,
      operationId,
      inputSchema,
      handler: (input) => run(inputSchema, input, (parsed) => execute(parsed, client)),
    };
  }

  const tools: McpTool[] = [
    make(
      "operations_list",
      "List all operations available from the Microsoft.SecurityInsights resource provider.",
      "GET",
      "/providers/Microsoft.SecurityInsights/operations",
      "Operations_List",
      operationsListSchema,
      async (_parsed, sdk): Promise<OperationsList> => sdk.listOperations()
    ),
    make(
      "cases_aggregations_get",
      "Get the aggregative result (by severity and status) for cases in a workspace.",
      "GET",
      `${W}/aggregations/{aggregationsName}`,
      "CasesAggregations_Get",
      aggregationSchema,
      async (parsed, sdk): Promise<Aggregations> => sdk.getAggregations(parsed.aggregationsName, scopeOf(parsed))
    ),
    make(
      "alert_rule_templates_list",
      "List every alert rule template available in the workspace.",
      "GET",
      `${W}/alertRuleTemplates`,
      "AlertRuleTemplates_List",
      alertRuleTemplateListSchema,
      async (parsed, sdk): Promise<AlertRuleTemplatesList> => sdk.listAlertRuleTemplates(scopeOf(parsed))
    ),
    make(
      "alert_rule_templates_get",
      "Get a single alert rule template by id.",
      "GET",
      `${W}/alertRuleTemplates/{alertRuleTemplateId}`,
      "AlertRuleTemplates_Get",
      alertRuleTemplateGetSchema,
      async (parsed, sdk): Promise<AlertRuleTemplate> =>
        sdk.getAlertRuleTemplate(parsed.alertRuleTemplateId, scopeOf(parsed))
    ),
    make(
      "alert_rules_list",
      "List all alert rules configured in the workspace.",
      "GET",
      `${W}/alertRules`,
      "AlertRules_List",
      alertRuleListSchema,
      async (parsed, sdk): Promise<AlertRulesList> => sdk.listAlertRules(scopeOf(parsed))
    ),
    make(
      "alert_rules_delete",
      "Delete an alert rule.",
      "DELETE",
      `${W}/alertRules/{ruleId}`,
      "AlertRules_Delete",
      alertRuleKeySchema,
      async (parsed, sdk): Promise<void> => {
        await sdk.deleteAlertRule(parsed.ruleId, scopeOf(parsed));
      }
    ),
    make(
      "alert_rules_get",
      "Get a single alert rule.",
      "GET",
      `${W}/alertRules/{ruleId}`,
      "AlertRules_Get",
      alertRuleKeySchema,
      async (parsed, sdk): Promise<AlertRule> => sdk.getAlertRule(parsed.ruleId, scopeOf(parsed))
    ),
    make(
      "alert_rules_create_or_update",
      "Create or update an alert rule.",
      "PUT",
      `${W}/alertRules/{ruleId}`,
      "AlertRules_CreateOrUpdate",
      alertRulePutSchema,
      async (parsed, sdk): Promise<AlertRule> =>
        sdk.createOrUpdateAlertRule(parsed.ruleId, parsed.body as AlertRule, scopeOf(parsed))
    ),
    make(
      "actions_list_by_alert_rule",
      "List all actions attached to an alert rule.",
      "GET",
      `${W}/alertRules/{ruleId}/actions`,
      "Actions_ListByAlertRule",
      actionsListSchema,
      async (parsed, sdk): Promise<ActionsList> => sdk.listActions(parsed.ruleId, scopeOf(parsed))
    ),
    make(
      "alert_rules_delete_action",
      "Delete an action of an alert rule.",
      "DELETE",
      `${W}/alertRules/{ruleId}/actions/{actionId}`,
      "AlertRules_DeleteAction",
      actionKeySchema,
      async (parsed, sdk): Promise<void> => {
        await sdk.deleteAction(parsed.ruleId, parsed.actionId, scopeOf(parsed));
      }
    ),
    make(
      "alert_rules_get_action",
      "Get an action of an alert rule.",
      "GET",
      `${W}/alertRules/{ruleId}/actions/{actionId}`,
      "AlertRules_GetAction",
      actionKeySchema,
      async (parsed, sdk): Promise<ActionResponse> => sdk.getAction(parsed.ruleId, parsed.actionId, scopeOf(parsed))
    ),
    make(
      "alert_rules_create_or_update_action",
      "Create or update an action of an alert rule.",
      "PUT",
      `${W}/alertRules/{ruleId}/actions/{actionId}`,
      "AlertRules_CreateOrUpdateAction",
      actionPutSchema,
      async (parsed, sdk): Promise<ActionResponse> =>
        sdk.createOrUpdateAction(parsed.ruleId, parsed.actionId, parsed.body as ActionRequest, scopeOf(parsed))
    ),
    make(
      "bookmarks_list",
      "List all bookmarks in the workspace.",
      "GET",
      `${W}/bookmarks`,
      "Bookmarks_List",
      bookmarkListSchema,
      async (parsed, sdk): Promise<BookmarkList> => sdk.listBookmarks(scopeOf(parsed))
    ),
    make(
      "bookmarks_delete",
      "Delete a bookmark.",
      "DELETE",
      `${W}/bookmarks/{bookmarkId}`,
      "Bookmarks_Delete",
      bookmarkKeySchema,
      async (parsed, sdk): Promise<void> => {
        await sdk.deleteBookmark(parsed.bookmarkId, scopeOf(parsed));
      }
    ),
    make(
      "bookmarks_get",
      "Get a bookmark.",
      "GET",
      `${W}/bookmarks/{bookmarkId}`,
      "Bookmarks_Get",
      bookmarkKeySchema,
      async (parsed, sdk): Promise<Bookmark> => sdk.getBookmark(parsed.bookmarkId, scopeOf(parsed))
    ),
    make(
      "bookmarks_create_or_update",
      "Create or update a bookmark.",
      "PUT",
      `${W}/bookmarks/{bookmarkId}`,
      "Bookmarks_CreateOrUpdate",
      bookmarkPutSchema,
      async (parsed, sdk): Promise<Bookmark> =>
        sdk.createOrUpdateBookmark(parsed.bookmarkId, parsed.body as Bookmark, scopeOf(parsed))
    ),
    make(
      "bookmark_relations_list",
      "List all relations of a bookmark with OData filtering and paging.",
      "GET",
      `${W}/bookmarks/{bookmarkId}/relations`,
      "BookmarkRelations_List",
      bookmarkRelationsListSchema,
      async (parsed, sdk): Promise<BookmarkRelationList> =>
        sdk.listBookmarkRelations(parsed.bookmarkId, odataOf(parsed), scopeOf(parsed))
    ),
    make(
      "bookmark_relations_delete",
      "Delete a bookmark relation.",
      "DELETE",
      `${W}/bookmarks/{bookmarkId}/relations/{relationName}`,
      "BookmarkRelations_DeleteRelation",
      bookmarkRelationKeySchema,
      async (parsed, sdk): Promise<void> => {
        await sdk.deleteBookmarkRelation(parsed.bookmarkId, parsed.relationName, scopeOf(parsed));
      }
    ),
    make(
      "bookmark_relations_get",
      "Get a bookmark relation.",
      "GET",
      `${W}/bookmarks/{bookmarkId}/relations/{relationName}`,
      "BookmarkRelations_GetRelation",
      bookmarkRelationKeySchema,
      async (parsed, sdk): Promise<BookmarkRelation> =>
        sdk.getBookmarkRelation(parsed.bookmarkId, parsed.relationName, scopeOf(parsed))
    ),
    make(
      "bookmark_relations_create_or_update",
      "Create or update a bookmark relation.",
      "PUT",
      `${W}/bookmarks/{bookmarkId}/relations/{relationName}`,
      "BookmarkRelations_CreateOrUpdateRelation",
      bookmarkRelationPutSchema,
      async (parsed, sdk): Promise<BookmarkRelation> =>
        sdk.createOrUpdateBookmarkRelation(
          parsed.bookmarkId,
          parsed.relationName,
          parsed.body as RelationsModelInput,
          scopeOf(parsed)
        )
    ),
    make(
      "cases_list",
      "List all cases in the workspace with OData filtering and paging.",
      "GET",
      `${W}/cases`,
      "Cases_List",
      caseListSchema,
      async (parsed, sdk): Promise<CaseList> => sdk.listCases(odataOf(parsed), scopeOf(parsed))
    ),
    make(
      "cases_delete",
      "Delete a case.",
      "DELETE",
      `${W}/cases/{caseId}`,
      "Cases_Delete",
      caseKeySchema,
      async (parsed, sdk): Promise<void> => {
        await sdk.deleteCase(parsed.caseId, scopeOf(parsed));
      }
    ),
    make(
      "cases_get",
      "Get a case.",
      "GET",
      `${W}/cases/{caseId}`,
      "Cases_Get",
      caseKeySchema,
      async (parsed, sdk): Promise<Case> => sdk.getCase(parsed.caseId, scopeOf(parsed))
    ),
    make(
      "cases_create_or_update",
      "Create or update a case.",
      "PUT",
      `${W}/cases/{caseId}`,
      "Cases_CreateOrUpdate",
      casePutSchema,
      async (parsed, sdk): Promise<Case> =>
        sdk.createOrUpdateCase(parsed.caseId, parsed.body as Case, scopeOf(parsed))
    ),
    make(
      "comments_list_by_case",
      "List all comments of a case.",
      "GET",
      `${W}/cases/{caseId}/comments`,
      "Comments_ListByCase",
      caseCommentsListSchema,
      async (parsed, sdk): Promise<CaseCommentList> =>
        sdk.listCaseComments(parsed.caseId, odataOf(parsed), scopeOf(parsed))
    ),
    make(
      "cases_get_comment",
      "Get a comment of a case.",
      "GET",
      `${W}/cases/{caseId}/comments/{caseCommentId}`,
      "Cases_GetComment",
      caseCommentKeySchema,
      async (parsed, sdk): Promise<CaseComment> =>
        sdk.getCaseComment(parsed.caseId, parsed.caseCommentId, scopeOf(parsed))
    ),
    make(
      "case_comments_create",
      "Create a comment on a case.",
      "PUT",
      `${W}/cases/{caseId}/comments/{caseCommentId}`,
      "CaseComments_CreateComment",
      caseCommentPutSchema,
      async (parsed, sdk): Promise<CaseComment> =>
        sdk.createCaseComment(parsed.caseId, parsed.caseCommentId, parsed.body as CaseComment, scopeOf(parsed))
    ),
    make(
      "case_relations_list",
      "List all relations of a case.",
      "GET",
      `${W}/cases/{caseId}/relations`,
      "CaseRelations_List",
      caseRelationsListSchema,
      async (parsed, sdk): Promise<CaseRelationList> =>
        sdk.listCaseRelations(parsed.caseId, odataOf(parsed), scopeOf(parsed))
    ),
    make(
      "case_relations_delete",
      "Delete a case relation.",
      "DELETE",
      `${W}/cases/{caseId}/relations/{relationName}`,
      "CaseRelations_DeleteRelation",
      caseRelationKeySchema,
      async (parsed, sdk): Promise<void> => {
        await sdk.deleteCaseRelation(parsed.caseId, parsed.relationName, scopeOf(parsed));
      }
    ),
    make(
      "case_relations_get",
      "Get a case relation.",
      "GET",
      `${W}/cases/{caseId}/relations/{relationName}`,
      "CaseRelations_GetRelation",
      caseRelationKeySchema,
      async (parsed, sdk): Promise<CaseRelation> =>
        sdk.getCaseRelation(parsed.caseId, parsed.relationName, scopeOf(parsed))
    ),
    make(
      "case_relations_create_or_update",
      "Create or update a case relation.",
      "PUT",
      `${W}/cases/{caseId}/relations/{relationName}`,
      "CaseRelations_CreateOrUpdateRelation",
      caseRelationPutSchema,
      async (parsed, sdk): Promise<CaseRelation> =>
        sdk.createOrUpdateCaseRelation(
          parsed.caseId,
          parsed.relationName,
          parsed.body as RelationsModelInput,
          scopeOf(parsed)
        )
    ),
    make(
      "data_connectors_list",
      "List all data connectors in the workspace.",
      "GET",
      `${W}/dataConnectors`,
      "DataConnectors_List",
      dataConnectorListSchema,
      async (parsed, sdk): Promise<DataConnectorList> => sdk.listDataConnectors(scopeOf(parsed))
    ),
    make(
      "data_connectors_delete",
      "Delete a data connector.",
      "DELETE",
      `${W}/dataConnectors/{dataConnectorId}`,
      "DataConnectors_Delete",
      dataConnectorKeySchema,
      async (parsed, sdk): Promise<void> => {
        await sdk.deleteDataConnector(parsed.dataConnectorId, scopeOf(parsed));
      }
    ),
    make(
      "data_connectors_get",
      "Get a data connector.",
      "GET",
      `${W}/dataConnectors/{dataConnectorId}`,
      "DataConnectors_Get",
      dataConnectorKeySchema,
      async (parsed, sdk): Promise<DataConnector> =>
        sdk.getDataConnector(parsed.dataConnectorId, scopeOf(parsed))
    ),
    make(
      "data_connectors_create_or_update",
      "Create or update a data connector.",
      "PUT",
      `${W}/dataConnectors/{dataConnectorId}`,
      "DataConnectors_CreateOrUpdate",
      dataConnectorPutSchema,
      async (parsed, sdk): Promise<DataConnector> =>
        sdk.createOrUpdateDataConnector(parsed.dataConnectorId, parsed.body as DataConnector, scopeOf(parsed))
    ),
    make(
      "entities_list",
      "List all entities in the workspace.",
      "GET",
      `${W}/entities`,
      "Entities_List",
      entityListSchema,
      async (parsed, sdk): Promise<EntityList> => sdk.listEntities(scopeOf(parsed))
    ),
    make(
      "entities_get",
      "Get an entity by id.",
      "GET",
      `${W}/entities/{entityId}`,
      "Entities_Get",
      entityKeySchema,
      async (parsed, sdk): Promise<Entity> => sdk.getEntity(parsed.entityId, scopeOf(parsed))
    ),
    make(
      "entities_expand",
      "Expand an entity to discover related entities.",
      "POST",
      `${W}/entities/{entityId}/expand`,
      "Entities_Expand",
      entityExpandSchema,
      async (parsed, sdk): Promise<EntityExpandResponse> =>
        sdk.expandEntity(parsed.entityId, parsed.body as EntityExpandParameters, scopeOf(parsed))
    ),
    make(
      "entity_queries_list",
      "List all entity queries in the workspace.",
      "GET",
      `${W}/entityQueries`,
      "EntityQueries_List",
      entityQueryListSchema,
      async (parsed, sdk): Promise<EntityQueryList> => sdk.listEntityQueries(scopeOf(parsed))
    ),
    make(
      "entity_queries_get",
      "Get an entity query by id.",
      "GET",
      `${W}/entityQueries/{entityQueryId}`,
      "EntityQueries_Get",
      entityQueryKeySchema,
      async (parsed, sdk): Promise<EntityQuery> => sdk.getEntityQuery(parsed.entityQueryId, scopeOf(parsed))
    ),
    make(
      "office_consents_list",
      "List all Office 365 consents in the workspace.",
      "GET",
      `${W}/officeConsents`,
      "OfficeConsents_List",
      officeConsentListSchema,
      async (parsed, sdk): Promise<OfficeConsentList> => sdk.listOfficeConsents(scopeOf(parsed))
    ),
    make(
      "office_consents_delete",
      "Delete an Office 365 consent.",
      "DELETE",
      `${W}/officeConsents/{consentId}`,
      "OfficeConsents_Delete",
      officeConsentKeySchema,
      async (parsed, sdk): Promise<void> => {
        await sdk.deleteOfficeConsent(parsed.consentId, scopeOf(parsed));
      }
    ),
    make(
      "office_consents_get",
      "Get an Office 365 consent.",
      "GET",
      `${W}/officeConsents/{consentId}`,
      "OfficeConsents_Get",
      officeConsentKeySchema,
      async (parsed, sdk): Promise<OfficeConsent> => sdk.getOfficeConsent(parsed.consentId, scopeOf(parsed))
    ),
    make(
      "product_settings_get",
      "Get a product setting (Fusion or UEBA).",
      "GET",
      `${W}/settings/{settingsName}`,
      "ProductSettings_Get",
      settingKeySchema,
      async (parsed, sdk): Promise<Settings> => sdk.getSetting(parsed.settingsName, scopeOf(parsed))
    ),
    make(
      "product_settings_update",
      "Update a product setting (Fusion or UEBA).",
      "PUT",
      `${W}/settings/{settingsName}`,
      "ProductSettings_Update",
      settingPutSchema,
      async (parsed, sdk): Promise<Settings> =>
        sdk.updateSetting(parsed.settingsName, parsed.body as Settings, scopeOf(parsed))
    ),
  ];
  return tools;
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
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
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
