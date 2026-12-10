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

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group name"),
  operationalInsightsResourceProvider: z
    .string()
    .min(1)
    .describe("Workspace resource provider namespace, e.g. Microsoft.OperationalInsights"),
  workspaceName: z.string().min(1).describe("Log Analytics workspace name"),
};

const odataShape = {
  filter: z.string().optional().describe("OData $filter expression"),
  orderBy: z.string().optional().describe("OData $orderby expression"),
  top: z.number().int().positive().optional().describe("OData $top page size"),
  skipToken: z.string().optional().describe("OData $skipToken continuation token"),
};

const userInfo = z
  .object({
    email: z.string().optional(),
    name: z.string().optional(),
    objectId: z.string().nullable().optional(),
  })
  .strict();

const alertRuleProperties = z
  .object({
    alertRuleTemplateName: z.string().optional(),
    description: z.string().optional(),
    displayName: z.string().optional(),
    enabled: z.boolean().optional(),
    lastModifiedUtc: z.string().optional(),
    severity: z.enum(["High", "Medium", "Low", "Informational"]).optional(),
    query: z.string().optional(),
    queryFrequency: z.string().optional(),
    queryPeriod: z.string().optional(),
    suppressionDuration: z.string().optional(),
    suppressionEnabled: z.boolean().optional(),
    tactics: z.array(z.string()).optional(),
    triggerOperator: z.enum(["GreaterThan", "LessThan", "Equal", "NotEqual"]).optional(),
    triggerThreshold: z.number().int().optional(),
    productFilter: z.string().optional(),
    displayNamesFilter: z.array(z.string()).optional(),
    severitiesFilter: z.array(z.enum(["High", "Medium", "Low", "Informational"])).optional(),
  })
  .strict();

const alertRule = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    kind: z.enum(["Scheduled", "MicrosoftSecurityIncidentCreation", "Fusion"]).optional(),
    properties: alertRuleProperties.optional(),
  })
  .strict();

const actionRequest = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z.object({ triggerUri: z.string().optional() }).strict().optional(),
  })
  .strict();

const bookmark = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        created: z.string().optional(),
        displayName: z.string().min(1),
        labels: z.array(z.string()).optional(),
        notes: z.string().optional(),
        query: z.string().min(1),
        queryResult: z.string().optional(),
        updated: z.string().optional(),
        createdBy: userInfo.optional(),
        updatedBy: userInfo.optional(),
        incidentInfo: z
          .object({
            incidentId: z.string(),
            relationName: z.string(),
            severity: z.enum(["Critical", "High", "Medium", "Low", "Informational"]),
            title: z.string(),
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

const caseResource = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        caseNumber: z.number().int().optional(),
        closeReason: z.enum(["Resolved", "Dismissed", "TruePositive", "FalsePositive", "Other"]).optional(),
        closedReasonText: z.string().optional(),
        createdTimeUtc: z.string().optional(),
        description: z.string().optional(),
        endTimeUtc: z.string().optional(),
        labels: z.array(z.string()).optional(),
        lastComment: z.string().optional(),
        lastUpdatedTimeUtc: z.string().optional(),
        owner: userInfo.optional(),
        relatedAlertIds: z.array(z.string()).optional(),
        severity: z.enum(["Critical", "High", "Medium", "Low", "Informational"]),
        startTimeUtc: z.string(),
        status: z.enum(["Draft", "New", "InProgress", "Closed"]),
        title: z.string().min(1),
        totalComments: z.number().int().optional(),
      })
      .strict(),
  })
  .strict();

const caseComment = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        createdTimeUtc: z.string().optional(),
        message: z.string().min(1),
        userInfo: userInfo.optional(),
      })
      .strict(),
  })
  .strict();

const relationNode = z
  .object({
    etag: z.string().optional(),
    relationNodeId: z.string().optional(),
    relationNodeKind: z.enum(["Case", "Bookmark"]).optional(),
    relationAdditionalProperties: z.record(z.string()).optional(),
  })
  .strict();

const relationsModelInput = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    kind: z.enum(["CasesToBookmarks"]).optional(),
    properties: z
      .object({
        relationName: z.string().optional(),
        sourceRelationNode: relationNode.optional(),
        targetRelationNode: relationNode.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const dataConnector = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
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
        tenantId: z.string().optional(),
        subscriptionId: z.string().optional(),
        awsRoleArn: z.string().optional(),
        dataTypes: z.record(z.unknown()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const entityExpandParameters = z
  .object({
    endTime: z.string().optional(),
    expansionId: z.string().optional(),
    startTime: z.string().optional(),
  })
  .strict();

const settings = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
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

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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

function scopeOf(parsed: WorkspaceScope): WorkspaceScope {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    operationalInsightsResourceProvider: parsed.operationalInsightsResourceProvider,
    workspaceName: parsed.workspaceName,
  };
}

const operationsListSchema = z.object({}).strict();

const aggregationSchema = z
  .object({ ...scopeShape, aggregationsName: z.string().min(1).describe("The aggregation name, supports Cases") })
  .strict();

const alertRuleTemplateListSchema = z.object({ ...scopeShape }).strict();
const alertRuleTemplateGetSchema = z
  .object({ ...scopeShape, alertRuleTemplateId: z.string().min(1).describe("Alert rule template id") })
  .strict();

const alertRuleListSchema = z.object({ ...scopeShape }).strict();
const alertRuleKeySchema = z.object({ ...scopeShape, ruleId: z.string().min(1).describe("Alert rule id") }).strict();
const alertRulePutSchema = z
  .object({ ...scopeShape, ruleId: z.string().min(1), body: alertRule })
  .strict();

const actionsListSchema = z.object({ ...scopeShape, ruleId: z.string().min(1) }).strict();
const actionKeySchema = z
  .object({ ...scopeShape, ruleId: z.string().min(1), actionId: z.string().min(1).describe("Action id") })
  .strict();
const actionPutSchema = z
  .object({ ...scopeShape, ruleId: z.string().min(1), actionId: z.string().min(1), body: actionRequest })
  .strict();

const bookmarkListSchema = z.object({ ...scopeShape }).strict();
const bookmarkKeySchema = z
  .object({ ...scopeShape, bookmarkId: z.string().min(1).describe("Bookmark id") })
  .strict();
const bookmarkPutSchema = z.object({ ...scopeShape, bookmarkId: z.string().min(1), body: bookmark }).strict();
const bookmarkRelationsListSchema = z
  .object({ ...scopeShape, bookmarkId: z.string().min(1), ...odataShape })
  .strict();
const bookmarkRelationKeySchema = z
  .object({ ...scopeShape, bookmarkId: z.string().min(1), relationName: z.string().min(1) })
  .strict();
const bookmarkRelationPutSchema = z
  .object({ ...scopeShape, bookmarkId: z.string().min(1), relationName: z.string().min(1), body: relationsModelInput })
  .strict();

const caseListSchema = z.object({ ...scopeShape, ...odataShape }).strict();
const caseKeySchema = z.object({ ...scopeShape, caseId: z.string().min(1).describe("Case id") }).strict();
const casePutSchema = z.object({ ...scopeShape, caseId: z.string().min(1), body: caseResource }).strict();
const caseCommentsListSchema = z.object({ ...scopeShape, caseId: z.string().min(1), ...odataShape }).strict();
const caseCommentKeySchema = z
  .object({ ...scopeShape, caseId: z.string().min(1), caseCommentId: z.string().min(1) })
  .strict();
const caseCommentPutSchema = z
  .object({ ...scopeShape, caseId: z.string().min(1), caseCommentId: z.string().min(1), body: caseComment })
  .strict();
const caseRelationsListSchema = z.object({ ...scopeShape, caseId: z.string().min(1), ...odataShape }).strict();
const caseRelationKeySchema = z
  .object({ ...scopeShape, caseId: z.string().min(1), relationName: z.string().min(1) })
  .strict();
const caseRelationPutSchema = z
  .object({ ...scopeShape, caseId: z.string().min(1), relationName: z.string().min(1), body: relationsModelInput })
  .strict();

const dataConnectorListSchema = z.object({ ...scopeShape }).strict();
const dataConnectorKeySchema = z
  .object({ ...scopeShape, dataConnectorId: z.string().min(1).describe("Data connector id") })
  .strict();
const dataConnectorPutSchema = z
  .object({ ...scopeShape, dataConnectorId: z.string().min(1), body: dataConnector })
  .strict();

const entityListSchema = z.object({ ...scopeShape }).strict();
const entityKeySchema = z.object({ ...scopeShape, entityId: z.string().min(1).describe("Entity id") }).strict();
const entityExpandSchema = z
  .object({ ...scopeShape, entityId: z.string().min(1), body: entityExpandParameters })
  .strict();

const entityQueryListSchema = z.object({ ...scopeShape }).strict();
const entityQueryKeySchema = z.object({ ...scopeShape, entityQueryId: z.string().min(1) }).strict();

const officeConsentListSchema = z.object({ ...scopeShape }).strict();
const officeConsentKeySchema = z.object({ ...scopeShape, consentId: z.string().min(1) }).strict();

const settingKeySchema = z
  .object({ ...scopeShape, settingsName: z.string().min(1).describe("Setting name, supports Fusion, UEBA") })
  .strict();
const settingPutSchema = z.object({ ...scopeShape, settingsName: z.string().min(1), body: settings }).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "List all operations available from the Microsoft.SecurityInsights resource provider.",
      method: "GET",
      path: "/providers/Microsoft.SecurityInsights/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationsList> => client.listOperations()),
    },
    {
      name: "cases_aggregations_get",
      description: "Get the aggregative result (by severity and status) for cases in a workspace.",
      method: "GET",
      path: `${W}/aggregations/{aggregationsName}`,
      operationId: "CasesAggregations_Get",
      inputSchema: aggregationSchema,
      handler: (input) =>
        run(
          aggregationSchema,
          input,
          async (parsed): Promise<Aggregations> =>
            client.getAggregations(parsed.aggregationsName, scopeOf(parsed))
        ),
    },
    {
      name: "alert_rule_templates_list",
      description: "List every alert rule template available in the workspace.",
      method: "GET",
      path: `${W}/alertRuleTemplates`,
      operationId: "AlertRuleTemplates_List",
      inputSchema: alertRuleTemplateListSchema,
      handler: (input) =>
        run(
          alertRuleTemplateListSchema,
          input,
          async (parsed): Promise<AlertRuleTemplatesList> => client.listAlertRuleTemplates(scopeOf(parsed))
        ),
    },
    {
      name: "alert_rule_templates_get",
      description: "Get a single alert rule template by id.",
      method: "GET",
      path: `${W}/alertRuleTemplates/{alertRuleTemplateId}`,
      operationId: "AlertRuleTemplates_Get",
      inputSchema: alertRuleTemplateGetSchema,
      handler: (input) =>
        run(
          alertRuleTemplateGetSchema,
          input,
          async (parsed): Promise<AlertRuleTemplate> =>
            client.getAlertRuleTemplate(parsed.alertRuleTemplateId, scopeOf(parsed))
        ),
    },
    {
      name: "alert_rules_list",
      description: "List all alert rules configured in the workspace.",
      method: "GET",
      path: `${W}/alertRules`,
      operationId: "AlertRules_List",
      inputSchema: alertRuleListSchema,
      handler: (input) =>
        run(alertRuleListSchema, input, async (parsed): Promise<AlertRulesList> => client.listAlertRules(scopeOf(parsed))),
    },
    {
      name: "alert_rules_delete",
      description: "Delete an alert rule.",
      method: "DELETE",
      path: `${W}/alertRules/{ruleId}`,
      operationId: "AlertRules_Delete",
      inputSchema: alertRuleKeySchema,
      handler: (input) =>
        run(alertRuleKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteAlertRule(parsed.ruleId, scopeOf(parsed));
        }),
    },
    {
      name: "alert_rules_get",
      description: "Get a single alert rule.",
      method: "GET",
      path: `${W}/alertRules/{ruleId}`,
      operationId: "AlertRules_Get",
      inputSchema: alertRuleKeySchema,
      handler: (input) =>
        run(
          alertRuleKeySchema,
          input,
          async (parsed): Promise<AlertRule> => client.getAlertRule(parsed.ruleId, scopeOf(parsed))
        ),
    },
    {
      name: "alert_rules_create_or_update",
      description: "Create or update an alert rule.",
      method: "PUT",
      path: `${W}/alertRules/{ruleId}`,
      operationId: "AlertRules_CreateOrUpdate",
      inputSchema: alertRulePutSchema,
      handler: (input) =>
        run(
          alertRulePutSchema,
          input,
          async (parsed): Promise<AlertRule> =>
            client.createOrUpdateAlertRule(parsed.ruleId, parsed.body as AlertRule, scopeOf(parsed))
        ),
    },
    {
      name: "actions_list_by_alert_rule",
      description: "List all actions attached to an alert rule.",
      method: "GET",
      path: `${W}/alertRules/{ruleId}/actions`,
      operationId: "Actions_ListByAlertRule",
      inputSchema: actionsListSchema,
      handler: (input) =>
        run(
          actionsListSchema,
          input,
          async (parsed): Promise<ActionsList> => client.listActions(parsed.ruleId, scopeOf(parsed))
        ),
    },
    {
      name: "alert_rules_delete_action",
      description: "Delete an action of an alert rule.",
      method: "DELETE",
      path: `${W}/alertRules/{ruleId}/actions/{actionId}`,
      operationId: "AlertRules_DeleteAction",
      inputSchema: actionKeySchema,
      handler: (input) =>
        run(actionKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteAction(parsed.ruleId, parsed.actionId, scopeOf(parsed));
        }),
    },
    {
      name: "alert_rules_get_action",
      description: "Get an action of an alert rule.",
      method: "GET",
      path: `${W}/alertRules/{ruleId}/actions/{actionId}`,
      operationId: "AlertRules_GetAction",
      inputSchema: actionKeySchema,
      handler: (input) =>
        run(
          actionKeySchema,
          input,
          async (parsed): Promise<ActionResponse> => client.getAction(parsed.ruleId, parsed.actionId, scopeOf(parsed))
        ),
    },
    {
      name: "alert_rules_create_or_update_action",
      description: "Create or update an action of an alert rule.",
      method: "PUT",
      path: `${W}/alertRules/{ruleId}/actions/{actionId}`,
      operationId: "AlertRules_CreateOrUpdateAction",
      inputSchema: actionPutSchema,
      handler: (input) =>
        run(
          actionPutSchema,
          input,
          async (parsed): Promise<ActionResponse> =>
            client.createOrUpdateAction(
              parsed.ruleId,
              parsed.actionId,
              parsed.body as ActionRequest,
              scopeOf(parsed)
            )
        ),
    },
    {
      name: "bookmarks_list",
      description: "List all bookmarks in the workspace.",
      method: "GET",
      path: `${W}/bookmarks`,
      operationId: "Bookmarks_List",
      inputSchema: bookmarkListSchema,
      handler: (input) =>
        run(bookmarkListSchema, input, async (parsed): Promise<BookmarkList> => client.listBookmarks(scopeOf(parsed))),
    },
    {
      name: "bookmarks_delete",
      description: "Delete a bookmark.",
      method: "DELETE",
      path: `${W}/bookmarks/{bookmarkId}`,
      operationId: "Bookmarks_Delete",
      inputSchema: bookmarkKeySchema,
      handler: (input) =>
        run(bookmarkKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteBookmark(parsed.bookmarkId, scopeOf(parsed));
        }),
    },
    {
      name: "bookmarks_get",
      description: "Get a bookmark.",
      method: "GET",
      path: `${W}/bookmarks/{bookmarkId}`,
      operationId: "Bookmarks_Get",
      inputSchema: bookmarkKeySchema,
      handler: (input) =>
        run(
          bookmarkKeySchema,
          input,
          async (parsed): Promise<Bookmark> => client.getBookmark(parsed.bookmarkId, scopeOf(parsed))
        ),
    },
    {
      name: "bookmarks_create_or_update",
      description: "Create or update a bookmark.",
      method: "PUT",
      path: `${W}/bookmarks/{bookmarkId}`,
      operationId: "Bookmarks_CreateOrUpdate",
      inputSchema: bookmarkPutSchema,
      handler: (input) =>
        run(
          bookmarkPutSchema,
          input,
          async (parsed): Promise<Bookmark> =>
            client.createOrUpdateBookmark(parsed.bookmarkId, parsed.body as Bookmark, scopeOf(parsed))
        ),
    },
    {
      name: "bookmark_relations_list",
      description: "List all relations of a bookmark with OData filtering and paging.",
      method: "GET",
      path: `${W}/bookmarks/{bookmarkId}/relations`,
      operationId: "BookmarkRelations_List",
      inputSchema: bookmarkRelationsListSchema,
      handler: (input) =>
        run(
          bookmarkRelationsListSchema,
          input,
          async (parsed): Promise<BookmarkRelationList> =>
            client.listBookmarkRelations(
              parsed.bookmarkId,
              { filter: parsed.filter, orderBy: parsed.orderBy, top: parsed.top, skipToken: parsed.skipToken },
              scopeOf(parsed)
            )
        ),
    },
    {
      name: "bookmark_relations_delete",
      description: "Delete a bookmark relation.",
      method: "DELETE",
      path: `${W}/bookmarks/{bookmarkId}/relations/{relationName}`,
      operationId: "BookmarkRelations_DeleteRelation",
      inputSchema: bookmarkRelationKeySchema,
      handler: (input) =>
        run(bookmarkRelationKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteBookmarkRelation(parsed.bookmarkId, parsed.relationName, scopeOf(parsed));
        }),
    },
    {
      name: "bookmark_relations_get",
      description: "Get a bookmark relation.",
      method: "GET",
      path: `${W}/bookmarks/{bookmarkId}/relations/{relationName}`,
      operationId: "BookmarkRelations_GetRelation",
      inputSchema: bookmarkRelationKeySchema,
      handler: (input) =>
        run(
          bookmarkRelationKeySchema,
          input,
          async (parsed): Promise<BookmarkRelation> =>
            client.getBookmarkRelation(parsed.bookmarkId, parsed.relationName, scopeOf(parsed))
        ),
    },
    {
      name: "bookmark_relations_create_or_update",
      description: "Create or update a bookmark relation.",
      method: "PUT",
      path: `${W}/bookmarks/{bookmarkId}/relations/{relationName}`,
      operationId: "BookmarkRelations_CreateOrUpdateRelation",
      inputSchema: bookmarkRelationPutSchema,
      handler: (input) =>
        run(
          bookmarkRelationPutSchema,
          input,
          async (parsed): Promise<BookmarkRelation> =>
            client.createOrUpdateBookmarkRelation(
              parsed.bookmarkId,
              parsed.relationName,
              parsed.body as RelationsModelInput,
              scopeOf(parsed)
            )
        ),
    },
    {
      name: "cases_list",
      description: "List all cases in the workspace with OData filtering and paging.",
      method: "GET",
      path: `${W}/cases`,
      operationId: "Cases_List",
      inputSchema: caseListSchema,
      handler: (input) =>
        run(
          caseListSchema,
          input,
          async (parsed): Promise<CaseList> =>
            client.listCases(
              { filter: parsed.filter, orderBy: parsed.orderBy, top: parsed.top, skipToken: parsed.skipToken },
              scopeOf(parsed)
            )
        ),
    },
    {
      name: "cases_delete",
      description: "Delete a case.",
      method: "DELETE",
      path: `${W}/cases/{caseId}`,
      operationId: "Cases_Delete",
      inputSchema: caseKeySchema,
      handler: (input) =>
        run(caseKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteCase(parsed.caseId, scopeOf(parsed));
        }),
    },
    {
      name: "cases_get",
      description: "Get a case.",
      method: "GET",
      path: `${W}/cases/{caseId}`,
      operationId: "Cases_Get",
      inputSchema: caseKeySchema,
      handler: (input) =>
        run(caseKeySchema, input, async (parsed): Promise<Case> => client.getCase(parsed.caseId, scopeOf(parsed))),
    },
    {
      name: "cases_create_or_update",
      description: "Create or update a case.",
      method: "PUT",
      path: `${W}/cases/{caseId}`,
      operationId: "Cases_CreateOrUpdate",
      inputSchema: casePutSchema,
      handler: (input) =>
        run(
          casePutSchema,
          input,
          async (parsed): Promise<Case> =>
            client.createOrUpdateCase(parsed.caseId, parsed.body as Case, scopeOf(parsed))
        ),
    },
    {
      name: "comments_list_by_case",
      description: "List all comments of a case.",
      method: "GET",
      path: `${W}/cases/{caseId}/comments`,
      operationId: "Comments_ListByCase",
      inputSchema: caseCommentsListSchema,
      handler: (input) =>
        run(
          caseCommentsListSchema,
          input,
          async (parsed): Promise<CaseCommentList> =>
            client.listCaseComments(
              parsed.caseId,
              { filter: parsed.filter, orderBy: parsed.orderBy, top: parsed.top, skipToken: parsed.skipToken },
              scopeOf(parsed)
            )
        ),
    },
    {
      name: "cases_get_comment",
      description: "Get a comment of a case.",
      method: "GET",
      path: `${W}/cases/{caseId}/comments/{caseCommentId}`,
      operationId: "Cases_GetComment",
      inputSchema: caseCommentKeySchema,
      handler: (input) =>
        run(
          caseCommentKeySchema,
          input,
          async (parsed): Promise<CaseComment> =>
            client.getCaseComment(parsed.caseId, parsed.caseCommentId, scopeOf(parsed))
        ),
    },
    {
      name: "case_comments_create",
      description: "Create a comment on a case.",
      method: "PUT",
      path: `${W}/cases/{caseId}/comments/{caseCommentId}`,
      operationId: "CaseComments_CreateComment",
      inputSchema: caseCommentPutSchema,
      handler: (input) =>
        run(
          caseCommentPutSchema,
          input,
          async (parsed): Promise<CaseComment> =>
            client.createCaseComment(
              parsed.caseId,
              parsed.caseCommentId,
              parsed.body as CaseComment,
              scopeOf(parsed)
            )
        ),
    },
    {
      name: "case_relations_list",
      description: "List all relations of a case.",
      method: "GET",
      path: `${W}/cases/{caseId}/relations`,
      operationId: "CaseRelations_List",
      inputSchema: caseRelationsListSchema,
      handler: (input) =>
        run(
          caseRelationsListSchema,
          input,
          async (parsed): Promise<CaseRelationList> =>
            client.listCaseRelations(
              parsed.caseId,
              { filter: parsed.filter, orderBy: parsed.orderBy, top: parsed.top, skipToken: parsed.skipToken },
              scopeOf(parsed)
            )
        ),
    },
    {
      name: "case_relations_delete",
      description: "Delete a case relation.",
      method: "DELETE",
      path: `${W}/cases/{caseId}/relations/{relationName}`,
      operationId: "CaseRelations_DeleteRelation",
      inputSchema: caseRelationKeySchema,
      handler: (input) =>
        run(caseRelationKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteCaseRelation(parsed.caseId, parsed.relationName, scopeOf(parsed));
        }),
    },
    {
      name: "case_relations_get",
      description: "Get a case relation.",
      method: "GET",
      path: `${W}/cases/{caseId}/relations/{relationName}`,
      operationId: "CaseRelations_GetRelation",
      inputSchema: caseRelationKeySchema,
      handler: (input) =>
        run(
          caseRelationKeySchema,
          input,
          async (parsed): Promise<CaseRelation> =>
            client.getCaseRelation(parsed.caseId, parsed.relationName, scopeOf(parsed))
        ),
    },
    {
      name: "case_relations_create_or_update",
      description: "Create or update a case relation.",
      method: "PUT",
      path: `${W}/cases/{caseId}/relations/{relationName}`,
      operationId: "CaseRelations_CreateOrUpdateRelation",
      inputSchema: caseRelationPutSchema,
      handler: (input) =>
        run(
          caseRelationPutSchema,
          input,
          async (parsed): Promise<CaseRelation> =>
            client.createOrUpdateCaseRelation(
              parsed.caseId,
              parsed.relationName,
              parsed.body as RelationsModelInput,
              scopeOf(parsed)
            )
        ),
    },
    {
      name: "data_connectors_list",
      description: "List all data connectors in the workspace.",
      method: "GET",
      path: `${W}/dataConnectors`,
      operationId: "DataConnectors_List",
      inputSchema: dataConnectorListSchema,
      handler: (input) =>
        run(
          dataConnectorListSchema,
          input,
          async (parsed): Promise<DataConnectorList> => client.listDataConnectors(scopeOf(parsed))
        ),
    },
    {
      name: "data_connectors_delete",
      description: "Delete a data connector.",
      method: "DELETE",
      path: `${W}/dataConnectors/{dataConnectorId}`,
      operationId: "DataConnectors_Delete",
      inputSchema: dataConnectorKeySchema,
      handler: (input) =>
        run(dataConnectorKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteDataConnector(parsed.dataConnectorId, scopeOf(parsed));
        }),
    },
    {
      name: "data_connectors_get",
      description: "Get a data connector.",
      method: "GET",
      path: `${W}/dataConnectors/{dataConnectorId}`,
      operationId: "DataConnectors_Get",
      inputSchema: dataConnectorKeySchema,
      handler: (input) =>
        run(
          dataConnectorKeySchema,
          input,
          async (parsed): Promise<DataConnector> =>
            client.getDataConnector(parsed.dataConnectorId, scopeOf(parsed))
        ),
    },
    {
      name: "data_connectors_create_or_update",
      description: "Create or update a data connector.",
      method: "PUT",
      path: `${W}/dataConnectors/{dataConnectorId}`,
      operationId: "DataConnectors_CreateOrUpdate",
      inputSchema: dataConnectorPutSchema,
      handler: (input) =>
        run(
          dataConnectorPutSchema,
          input,
          async (parsed): Promise<DataConnector> =>
            client.createOrUpdateDataConnector(
              parsed.dataConnectorId,
              parsed.body as DataConnector,
              scopeOf(parsed)
            )
        ),
    },
    {
      name: "entities_list",
      description: "List all entities in the workspace.",
      method: "GET",
      path: `${W}/entities`,
      operationId: "Entities_List",
      inputSchema: entityListSchema,
      handler: (input) =>
        run(entityListSchema, input, async (parsed): Promise<EntityList> => client.listEntities(scopeOf(parsed))),
    },
    {
      name: "entities_get",
      description: "Get an entity by id.",
      method: "GET",
      path: `${W}/entities/{entityId}`,
      operationId: "Entities_Get",
      inputSchema: entityKeySchema,
      handler: (input) =>
        run(
          entityKeySchema,
          input,
          async (parsed): Promise<Entity> => client.getEntity(parsed.entityId, scopeOf(parsed))
        ),
    },
    {
      name: "entities_expand",
      description: "Expand an entity to discover related entities.",
      method: "POST",
      path: `${W}/entities/{entityId}/expand`,
      operationId: "Entities_Expand",
      inputSchema: entityExpandSchema,
      handler: (input) =>
        run(
          entityExpandSchema,
          input,
          async (parsed): Promise<EntityExpandResponse> =>
            client.expandEntity(parsed.entityId, parsed.body as EntityExpandParameters, scopeOf(parsed))
        ),
    },
    {
      name: "entity_queries_list",
      description: "List all entity queries in the workspace.",
      method: "GET",
      path: `${W}/entityQueries`,
      operationId: "EntityQueries_List",
      inputSchema: entityQueryListSchema,
      handler: (input) =>
        run(
          entityQueryListSchema,
          input,
          async (parsed): Promise<EntityQueryList> => client.listEntityQueries(scopeOf(parsed))
        ),
    },
    {
      name: "entity_queries_get",
      description: "Get an entity query by id.",
      method: "GET",
      path: `${W}/entityQueries/{entityQueryId}`,
      operationId: "EntityQueries_Get",
      inputSchema: entityQueryKeySchema,
      handler: (input) =>
        run(
          entityQueryKeySchema,
          input,
          async (parsed): Promise<EntityQuery> => client.getEntityQuery(parsed.entityQueryId, scopeOf(parsed))
        ),
    },
    {
      name: "office_consents_list",
      description: "List all Office 365 consents in the workspace.",
      method: "GET",
      path: `${W}/officeConsents`,
      operationId: "OfficeConsents_List",
      inputSchema: officeConsentListSchema,
      handler: (input) =>
        run(
          officeConsentListSchema,
          input,
          async (parsed): Promise<OfficeConsentList> => client.listOfficeConsents(scopeOf(parsed))
        ),
    },
    {
      name: "office_consents_delete",
      description: "Delete an Office 365 consent.",
      method: "DELETE",
      path: `${W}/officeConsents/{consentId}`,
      operationId: "OfficeConsents_Delete",
      inputSchema: officeConsentKeySchema,
      handler: (input) =>
        run(officeConsentKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteOfficeConsent(parsed.consentId, scopeOf(parsed));
        }),
    },
    {
      name: "office_consents_get",
      description: "Get an Office 365 consent.",
      method: "GET",
      path: `${W}/officeConsents/{consentId}`,
      operationId: "OfficeConsents_Get",
      inputSchema: officeConsentKeySchema,
      handler: (input) =>
        run(
          officeConsentKeySchema,
          input,
          async (parsed): Promise<OfficeConsent> => client.getOfficeConsent(parsed.consentId, scopeOf(parsed))
        ),
    },
    {
      name: "product_settings_get",
      description: "Get a product setting (Fusion or UEBA).",
      method: "GET",
      path: `${W}/settings/{settingsName}`,
      operationId: "ProductSettings_Get",
      inputSchema: settingKeySchema,
      handler: (input) =>
        run(
          settingKeySchema,
          input,
          async (parsed): Promise<Settings> => client.getSetting(parsed.settingsName, scopeOf(parsed))
        ),
    },
    {
      name: "product_settings_update",
      description: "Update a product setting (Fusion or UEBA).",
      method: "PUT",
      path: `${W}/settings/{settingsName}`,
      operationId: "ProductSettings_Update",
      inputSchema: settingPutSchema,
      handler: (input) =>
        run(
          settingPutSchema,
          input,
          async (parsed): Promise<Settings> =>
            client.updateSetting(parsed.settingsName, parsed.body as Settings, scopeOf(parsed))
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
