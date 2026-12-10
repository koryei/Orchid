import { z } from "zod";
import {
  API_PATHS as P,
  ApiError,
  OrchidClient,
  redactSecrets,
  type Account,
  type AccountList,
  type AccountUpdateParameters,
  type ConsumerInvitation,
  type ConsumerInvitationList,
  type ConsumerSourceDataSetList,
  type ClientOptions,
  type DataSet,
  type DataSetList,
  type DataSetMapping,
  type DataSetMappingList,
  type Invitation,
  type InvitationList,
  type OperationList,
  type OperationResponse,
  type ProviderShareSubscription,
  type ProviderShareSubscriptionList,
  type Share,
  type ShareList,
  type ShareSynchronization,
  type ShareSynchronizationList,
  type ShareSubscription,
  type ShareSubscriptionList,
  type ShareSubscriptionSynchronization,
  type ShareSubscriptionSynchronizationList,
  type SourceShareSynchronizationSettingList,
  type SynchronizationDetailsList,
  type SynchronizationSetting,
  type SynchronizationSettingList,
  type Synchronize,
  type Trigger,
  type TriggerList,
} from "./client";
import { boundedSchema } from "./guard";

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

/** Semantic MCP server exposing every operation of the DataShare API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

// --- Reusable schema fragments ---------------------------------------------

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("api-version query parameter; defaults to 2018-11-01-preview");

const skipToken = z.string().optional().describe("Continuation token for the next page of results");

const subscriptionId = z.string().min(1).describe("The subscription identifier");

const resourceGroupName = z.string().min(1).describe("The resource group name");

const accountName = z.string().min(1).describe("The name of the DataShare account");

const shareName = z.string().min(1).describe("The name of the share");

const shareSubscriptionName = z.string().min(1).describe("The name of the share subscription");

const accountScope = { subscriptionId, resourceGroupName, accountName, apiVersion };

const subscriptionScope = { subscriptionId, apiVersion };

const shareSubscriptionScope = { ...accountScope, shareSubscriptionName };

const shareScope = { ...accountScope, shareName };

const tags = z.record(z.string()).describe("Tags on the azure resource");

const resourceIdentity = z
  .object({ type: z.enum(["SystemAssigned"]).optional() })
  .strict()
  .describe("Managed identity of the account");

const resourceFields = {
  id: z.string().optional().describe("The resource id of the azure resource"),
  name: z.string().optional().describe("Name of the azure resource"),
  type: z.string().optional().describe("Type of the azure resource"),
};

const trackableFields = { ...resourceFields, location: z.string().optional(), tags: tags.optional() };

const accountProperties = z
  .object({
    createdAt: z.string().optional(),
    provisioningState: z.enum(["Succeeded", "Creating", "Deleting", "Moving", "Failed"]).optional(),
    userEmail: z.string().optional(),
    userName: z.string().optional(),
  })
  .strict()
  .describe("Account property bag");

const accountBody = z
  .object({ ...trackableFields, identity: resourceIdentity.optional(), properties: accountProperties.optional() })
  .strict()
  .describe("The account payload");

const accountUpdateBody = z.object({ tags: tags.optional() }).strict().describe("The account update parameters");

const kindEnum = z.enum([
  "Blob",
  "Container",
  "BlobFolder",
  "AdlsGen2FileSystem",
  "AdlsGen2Folder",
  "AdlsGen2File",
  "AdlsGen1Folder",
  "AdlsGen1File",
  "KustoCluster",
  "KustoDatabase",
  "SqlDBTable",
  "SqlDWTable",
]);

const shareSubscriptionBody = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        invitationId: z.string().min(1).describe("The invitation id"),
        createdAt: z.string().optional(),
        providerEmail: z.string().optional(),
        providerName: z.string().optional(),
        providerTenantName: z.string().optional(),
        provisioningState: z.enum(["Succeeded", "Creating", "Deleting", "Moving", "Failed"]).optional(),
        shareDescription: z.string().optional(),
        shareKind: z.enum(["CopyBased", "InPlace"]).optional(),
        shareName: z.string().optional(),
        shareSubscriptionStatus: z.enum(["Active", "Revoked", "SourceDeleted", "Revoking"]).optional(),
        shareTerms: z.string().optional(),
        userEmail: z.string().optional(),
        userName: z.string().optional(),
      })
      .strict(),
  })
  .strict()
  .describe("create parameters for shareSubscription");

const shareBody = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        createdAt: z.string().optional(),
        description: z.string().optional(),
        provisioningState: z.enum(["Succeeded", "Creating", "Deleting", "Moving", "Failed"]).optional(),
        shareKind: z.enum(["CopyBased", "InPlace"]).optional(),
        terms: z.string().optional(),
        userEmail: z.string().optional(),
        userName: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The share payload");

const dataSetBody = z
  .object({
    ...resourceFields,
    kind: kindEnum.describe("Kind of data set"),
    properties: z.record(z.unknown()).optional().describe("Kind specific data set properties"),
  })
  .strict()
  .describe("The new data set information");

const dataSetMappingBody = z
  .object({
    ...resourceFields,
    kind: kindEnum.describe("Kind of data set mapping"),
    properties: z.record(z.unknown()).optional().describe("Kind specific data set mapping properties"),
  })
  .strict()
  .describe("Destination data set configuration details");

const invitationBody = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        invitationId: z.string().optional(),
        invitationStatus: z.enum(["Pending", "Accepted", "Rejected", "Withdrawn"]).optional(),
        respondedAt: z.string().optional(),
        sentAt: z.string().optional(),
        targetActiveDirectoryId: z.string().optional(),
        targetEmail: z.string().optional(),
        targetObjectId: z.string().optional(),
        userEmail: z.string().optional(),
        userName: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Invitation details");

const triggerBody = z
  .object({
    ...resourceFields,
    kind: z.enum(["ScheduleBased"]).describe("Kind of synchronization"),
    properties: z
      .object({
        recurrenceInterval: z.enum(["Hour", "Day"]).optional(),
        synchronizationMode: z.enum(["Incremental", "FullSync"]).optional(),
        synchronizationTime: z.string().optional(),
      })
      .passthrough()
      .optional(),
  })
  .strict()
  .describe("Trigger details");

const synchronizationSettingBody = z
  .object({
    ...resourceFields,
    kind: z.enum(["ScheduleBased"]).describe("Kind of synchronization"),
    properties: z
      .object({
        recurrenceInterval: z.enum(["Hour", "Day"]).optional(),
        synchronizationTime: z.string().optional(),
      })
      .passthrough()
      .optional(),
  })
  .strict()
  .describe("The new synchronization setting information");

const consumerInvitationBody = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        invitationId: z.string().min(1).describe("Unique id of the invitation"),
        description: z.string().optional(),
        invitationStatus: z.enum(["Pending", "Accepted", "Rejected", "Withdrawn"]).optional(),
        location: z.string().optional(),
        providerEmail: z.string().optional(),
        providerName: z.string().optional(),
        providerTenantName: z.string().optional(),
        respondedAt: z.string().optional(),
        sentAt: z.string().optional(),
        shareName: z.string().optional(),
        termsOfUse: z.string().optional(),
        userEmail: z.string().optional(),
        userName: z.string().optional(),
      })
      .strict(),
  })
  .strict()
  .describe("An invitation payload");

const synchronizationBody = z
  .object({
    durationMs: z.number().int().optional(),
    endTime: z.string().optional(),
    message: z.string().optional(),
    startTime: z.string().optional(),
    status: z.string().optional(),
    synchronizationId: z.string().min(1).describe("Synchronization id"),
    synchronizationMode: z.enum(["Incremental", "FullSync"]).optional(),
  })
  .strict()
  .describe("Share Subscription Synchronization payload");

const synchronizeBody = z
  .object({ synchronizationMode: z.enum(["Incremental", "FullSync"]).optional() })
  .strict()
  .describe("Synchronize payload");

const shareSynchronizationBody = z
  .object({
    consumerEmail: z.string().optional(),
    consumerName: z.string().optional(),
    consumerTenantName: z.string().optional(),
    durationMs: z.number().int().optional(),
    endTime: z.string().optional(),
    message: z.string().optional(),
    startTime: z.string().optional(),
    status: z.string().optional(),
    synchronizationId: z.string().optional(),
    synchronizationMode: z.enum(["Incremental", "FullSync"]).optional(),
  })
  .strict()
  .describe("Share Synchronization payload");

// --- Result helpers --------------------------------------------------------

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  if (typeof data === "string") {
    return { content: [{ type: "text", text: data }] };
  }
  return { content: [{ type: "text", text: JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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

function defineTool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, execute),
  };
}

// --- Schemas for scoped operations ------------------------------------------

const accountParamsSchema = z.object(accountScope).strict();
const accountListSchema = z.object({ ...subscriptionScope, skipToken }).strict();
const accountListByGroupSchema = z.object({ subscriptionId, resourceGroupName, skipToken, apiVersion }).strict();
const shareSubscriptionParamsSchema = z.object(shareSubscriptionScope).strict();
const shareSubscriptionListSchema = z.object({ ...shareSubscriptionScope, skipToken }).strict();
const shareParamsSchema = z.object(shareScope).strict();
const shareListSchema = z.object({ ...shareScope, skipToken }).strict();
const dataSetMappingParamsSchema = z
  .object({ ...shareSubscriptionScope, dataSetMappingName: z.string().min(1).describe("The name of the dataSetMapping") })
  .strict();
const dataSetMappingBodySchema = z
  .object({
    ...shareSubscriptionScope,
    dataSetMappingName: z.string().min(1),
    body: dataSetMappingBody,
  })
  .strict();
const triggerParamsSchema = z
  .object({ ...shareSubscriptionScope, triggerName: z.string().min(1).describe("The name of the trigger") })
  .strict();
const triggerBodySchema = z
  .object({ ...shareSubscriptionScope, triggerName: z.string().min(1), body: triggerBody })
  .strict();
const synchronizationSettingParamsSchema = z
  .object({
    ...shareScope,
    synchronizationSettingName: z.string().min(1).describe("The name of the synchronization setting"),
  })
  .strict();
const synchronizationSettingBodySchema = z
  .object({
    ...shareScope,
    synchronizationSettingName: z.string().min(1),
    body: synchronizationSettingBody,
  })
  .strict();
const dataSetParamsSchema = z
  .object({ ...shareScope, dataSetName: z.string().min(1).describe("The name of the data set") })
  .strict();
const dataSetBodySchema = z
  .object({ ...shareScope, dataSetName: z.string().min(1), body: dataSetBody })
  .strict();
const invitationParamsSchema = z
  .object({ ...shareScope, invitationName: z.string().min(1).describe("The name of the invitation") })
  .strict();
const invitationBodySchema = z
  .object({ ...shareScope, invitationName: z.string().min(1), body: invitationBody })
  .strict();
const providerShareSubscriptionParamsSchema = z
  .object({
    ...shareScope,
    providerShareSubscriptionId: z.string().min(1).describe("To locate shareSubscription"),
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      "consumer_invitations_list_invitations",
      `Lists invitations from GET ${P.listInvitations}.`,
      "GET",
      P.listInvitations,
      "ConsumerInvitations_ListInvitations",
      z.object({ skipToken, apiVersion }).strict(),
      (i): Promise<ConsumerInvitationList> => client.listConsumerInvitations(i)
    ),
    defineTool(
      "consumer_invitations_reject_invitation",
      `Rejects the invitation identified by invitationId from POST ${P.rejectInvitation}.`,
      "POST",
      P.rejectInvitation,
      "ConsumerInvitations_RejectInvitation",
      z.object({ location: z.string().min(1), body: consumerInvitationBody, apiVersion }).strict(),
      (i): Promise<ConsumerInvitation> =>
        client.rejectConsumerInvitation({ location: i.location, body: i.body, apiVersion: i.apiVersion })
    ),
    defineTool(
      "consumer_invitations_get",
      `Gets the invitation identified by invitationId from GET ${P.getInvitation}.`,
      "GET",
      P.getInvitation,
      "ConsumerInvitations_Get",
      z.object({ location: z.string().min(1), invitationId: z.string().min(1), apiVersion }).strict(),
      (i): Promise<ConsumerInvitation> =>
        client.getConsumerInvitation({
          location: i.location,
          invitationId: i.invitationId,
          apiVersion: i.apiVersion,
        })
    ),
    defineTool(
      "operations_list",
      `Lists the available operations from GET ${P.operations}.`,
      "GET",
      P.operations,
      "Operations_List",
      z.object({ apiVersion }).strict(),
      (i): Promise<OperationList> => client.operationsList(i)
    ),
    defineTool(
      "accounts_list_by_subscription",
      `Lists accounts in a subscription from GET ${P.accountsBySubscription}.`,
      "GET",
      P.accountsBySubscription,
      "Accounts_ListBySubscription",
      accountListSchema,
      (i): Promise<AccountList> =>
        client.accountsListBySubscription({
          subscriptionId: i.subscriptionId,
          skipToken: i.skipToken,
          apiVersion: i.apiVersion,
        })
    ),
    defineTool(
      "accounts_list_by_resource_group",
      `Lists accounts in a resource group from GET ${P.accountsByResourceGroup}.`,
      "GET",
      P.accountsByResourceGroup,
      "Accounts_ListByResourceGroup",
      accountListByGroupSchema,
      (i): Promise<AccountList> =>
        client.accountsListByResourceGroup({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          skipToken: i.skipToken,
          apiVersion: i.apiVersion,
        })
    ),
    defineTool(
      "accounts_delete",
      `Deletes an account with DELETE ${P.account}.`,
      "DELETE",
      P.account,
      "Accounts_Delete",
      accountParamsSchema,
      (i): Promise<OperationResponse | undefined> => client.accountsDelete(i)
    ),
    defineTool(
      "accounts_get",
      `Gets an account under a resource group with GET ${P.account}.`,
      "GET",
      P.account,
      "Accounts_Get",
      accountParamsSchema,
      (i): Promise<Account> => client.accountsGet(i)
    ),
    defineTool(
      "accounts_update",
      `Patches an account with PATCH ${P.account}.`,
      "PATCH",
      P.account,
      "Accounts_Update",
      z.object({ ...accountScope, body: accountUpdateBody }).strict(),
      (i): Promise<Account> => client.accountsUpdate({ ...i, body: i.body as AccountUpdateParameters })
    ),
    defineTool(
      "accounts_create",
      `Creates an account in the given resource group with PUT ${P.account}.`,
      "PUT",
      P.account,
      "Accounts_Create",
      z.object({ ...accountScope, body: accountBody }).strict(),
      (i): Promise<Account> => client.accountsCreate({ ...i, body: i.body as Account })
    ),
    defineTool(
      "share_subscriptions_list_by_account",
      `Lists share subscriptions in an account from GET ${P.shareSubscriptions}.`,
      "GET",
      P.shareSubscriptions,
      "ShareSubscriptions_ListByAccount",
      z.object({ ...accountScope, skipToken }).strict(),
      (i): Promise<ShareSubscriptionList> => client.shareSubscriptionsListByAccount(i)
    ),
    defineTool(
      "share_subscriptions_delete",
      `Deletes a share subscription in an account with DELETE ${P.shareSubscription}.`,
      "DELETE",
      P.shareSubscription,
      "ShareSubscriptions_Delete",
      shareSubscriptionParamsSchema,
      (i): Promise<OperationResponse | undefined> => client.shareSubscriptionsDelete(i)
    ),
    defineTool(
      "share_subscriptions_get",
      `Gets a share subscription in an account with GET ${P.shareSubscription}.`,
      "GET",
      P.shareSubscription,
      "ShareSubscriptions_Get",
      shareSubscriptionParamsSchema,
      (i): Promise<ShareSubscription> => client.shareSubscriptionsGet(i)
    ),
    defineTool(
      "share_subscriptions_create",
      `Creates a share subscription in an account with PUT ${P.shareSubscription}.`,
      "PUT",
      P.shareSubscription,
      "ShareSubscriptions_Create",
      z.object({ ...shareSubscriptionScope, body: shareSubscriptionBody }).strict(),
      (i): Promise<ShareSubscription> =>
        client.shareSubscriptionsCreate({ ...i, body: i.body as ShareSubscription })
    ),
    defineTool(
      "consumer_source_data_sets_list_by_share_subscription",
      `Gets the source data sets of a share subscription from GET ${P.consumerSourceDataSets}.`,
      "GET",
      P.consumerSourceDataSets,
      "ConsumerSourceDataSets_ListByShareSubscription",
      shareSubscriptionListSchema,
      (i): Promise<ConsumerSourceDataSetList> => client.consumerSourceDataSetsList(i)
    ),
    defineTool(
      "share_subscriptions_synchronize",
      `Initiates an asynchronous data share job with POST ${P.synchronize}.`,
      "POST",
      P.synchronize,
      "ShareSubscriptions_Synchronize",
      z.object({ ...shareSubscriptionScope, body: synchronizeBody }).strict(),
      (i): Promise<ShareSubscriptionSynchronization> =>
        client.shareSubscriptionsSynchronize({ ...i, body: i.body as Synchronize })
    ),
    defineTool(
      "share_subscriptions_cancel_synchronization",
      `Requests cancellation of a data share snapshot with POST ${P.cancelSynchronization}.`,
      "POST",
      P.cancelSynchronization,
      "ShareSubscriptions_CancelSynchronization",
      z.object({ ...shareSubscriptionScope, body: synchronizationBody }).strict(),
      (i): Promise<ShareSubscriptionSynchronization> =>
        client.shareSubscriptionsCancelSynchronization({ ...i, body: i.body as ShareSubscriptionSynchronization })
    ),
    defineTool(
      "data_set_mappings_list_by_share_subscription",
      `Lists data set mappings in a share subscription from GET ${P.dataSetMappings}.`,
      "GET",
      P.dataSetMappings,
      "DataSetMappings_ListByShareSubscription",
      shareSubscriptionListSchema,
      (i): Promise<DataSetMappingList> => client.dataSetMappingsList(i)
    ),
    defineTool(
      "data_set_mappings_delete",
      `Deletes a data set mapping in a share subscription with DELETE ${P.dataSetMapping}.`,
      "DELETE",
      P.dataSetMapping,
      "DataSetMappings_Delete",
      dataSetMappingParamsSchema,
      (i): Promise<void> => client.dataSetMappingsDelete(i)
    ),
    defineTool(
      "data_set_mappings_get",
      `Gets a data set mapping in a share subscription with GET ${P.dataSetMapping}.`,
      "GET",
      P.dataSetMapping,
      "DataSetMappings_Get",
      dataSetMappingParamsSchema,
      (i): Promise<DataSetMapping> => client.dataSetMappingsGet(i)
    ),
    defineTool(
      "data_set_mappings_create",
      `Creates a data set mapping in a share subscription with PUT ${P.dataSetMapping}.`,
      "PUT",
      P.dataSetMapping,
      "DataSetMappings_Create",
      dataSetMappingBodySchema,
      (i): Promise<DataSetMapping> => client.dataSetMappingsCreate({ ...i, body: i.body as DataSetMapping })
    ),
    defineTool(
      "share_subscriptions_list_source_share_synchronization_settings",
      `Gets source share synchronization settings for a share subscription from POST ${P.sourceShareSynchronizationSettings}.`,
      "POST",
      P.sourceShareSynchronizationSettings,
      "ShareSubscriptions_ListSourceShareSynchronizationSettings",
      shareSubscriptionListSchema,
      (i): Promise<SourceShareSynchronizationSettingList> =>
        client.shareSubscriptionsListSourceShareSynchronizationSettings(i)
    ),
    defineTool(
      "share_subscriptions_list_synchronization_details",
      `Lists data set level details for a share subscription synchronization with POST ${P.shareSubscriptionSynchronizationDetails}.`,
      "POST",
      P.shareSubscriptionSynchronizationDetails,
      "ShareSubscriptions_ListSynchronizationDetails",
      z.object({ ...shareSubscriptionScope, skipToken, body: synchronizationBody.optional() }).strict(),
      (i): Promise<SynchronizationDetailsList> =>
        client.shareSubscriptionsListSynchronizationDetails({
          ...i,
          body: i.body as ShareSubscriptionSynchronization | undefined,
        })
    ),
    defineTool(
      "share_subscriptions_list_synchronizations",
      `Lists synchronizations of a share subscription with POST ${P.shareSubscriptionSynchronizations}.`,
      "POST",
      P.shareSubscriptionSynchronizations,
      "ShareSubscriptions_ListSynchronizations",
      shareSubscriptionListSchema,
      (i): Promise<ShareSubscriptionSynchronizationList> => client.shareSubscriptionsListSynchronizations(i)
    ),
    defineTool(
      "triggers_list_by_share_subscription",
      `Lists triggers in a share subscription from GET ${P.triggers}.`,
      "GET",
      P.triggers,
      "Triggers_ListByShareSubscription",
      shareSubscriptionListSchema,
      (i): Promise<TriggerList> => client.triggersList(i)
    ),
    defineTool(
      "triggers_delete",
      `Deletes a trigger in a share subscription with DELETE ${P.trigger}.`,
      "DELETE",
      P.trigger,
      "Triggers_Delete",
      triggerParamsSchema,
      (i): Promise<OperationResponse | undefined> => client.triggersDelete(i)
    ),
    defineTool(
      "triggers_get",
      `Gets a trigger in a share subscription with GET ${P.trigger}.`,
      "GET",
      P.trigger,
      "Triggers_Get",
      triggerParamsSchema,
      (i): Promise<Trigger> => client.triggersGet(i)
    ),
    defineTool(
      "triggers_create",
      `Creates a trigger for a share subscription with PUT ${P.trigger}.`,
      "PUT",
      P.trigger,
      "Triggers_Create",
      triggerBodySchema,
      (i): Promise<Trigger> => client.triggersCreate({ ...i, body: i.body as Trigger })
    ),
    defineTool(
      "shares_list_by_account",
      `Lists shares under an account from GET ${P.shares}.`,
      "GET",
      P.shares,
      "Shares_ListByAccount",
      z.object({ ...accountScope, skipToken }).strict(),
      (i): Promise<ShareList> => client.sharesListByAccount(i)
    ),
    defineTool(
      "shares_delete",
      `Deletes a share with DELETE ${P.share}.`,
      "DELETE",
      P.share,
      "Shares_Delete",
      shareParamsSchema,
      (i): Promise<OperationResponse | undefined> => client.sharesDelete(i)
    ),
    defineTool(
      "shares_get",
      `Gets a specified share with GET ${P.share}.`,
      "GET",
      P.share,
      "Shares_Get",
      shareParamsSchema,
      (i): Promise<Share> => client.sharesGet(i)
    ),
    defineTool(
      "shares_create",
      `Creates a share in the given account with PUT ${P.share}.`,
      "PUT",
      P.share,
      "Shares_Create",
      z.object({ ...shareScope, body: shareBody }).strict(),
      (i): Promise<Share> => client.sharesCreate({ ...i, body: i.body as Share })
    ),
    defineTool(
      "data_sets_list_by_share",
      `Lists data sets in a share from GET ${P.dataSets}.`,
      "GET",
      P.dataSets,
      "DataSets_ListByShare",
      shareListSchema,
      (i): Promise<DataSetList> => client.dataSetsList(i)
    ),
    defineTool(
      "data_sets_delete",
      `Deletes a data set in a share with DELETE ${P.dataSet}.`,
      "DELETE",
      P.dataSet,
      "DataSets_Delete",
      dataSetParamsSchema,
      (i): Promise<void> => client.dataSetsDelete(i)
    ),
    defineTool(
      "data_sets_get",
      `Gets a data set in a share with GET ${P.dataSet}.`,
      "GET",
      P.dataSet,
      "DataSets_Get",
      dataSetParamsSchema,
      (i): Promise<DataSet> => client.dataSetsGet(i)
    ),
    defineTool(
      "data_sets_create",
      `Adds or updates a data set in a share with PUT ${P.dataSet}.`,
      "PUT",
      P.dataSet,
      "DataSets_Create",
      dataSetBodySchema,
      (i): Promise<DataSet> => client.dataSetsCreate({ ...i, body: i.body as DataSet })
    ),
    defineTool(
      "invitations_list_by_share",
      `Lists all invitations in a share from GET ${P.invitations}.`,
      "GET",
      P.invitations,
      "Invitations_ListByShare",
      shareListSchema,
      (i): Promise<InvitationList> => client.invitationsList(i)
    ),
    defineTool(
      "invitations_delete",
      `Deletes an invitation in a share with DELETE ${P.invitation}.`,
      "DELETE",
      P.invitation,
      "Invitations_Delete",
      invitationParamsSchema,
      (i): Promise<void> => client.invitationsDelete(i)
    ),
    defineTool(
      "invitations_get",
      `Gets an invitation in a share with GET ${P.invitation}.`,
      "GET",
      P.invitation,
      "Invitations_Get",
      invitationParamsSchema,
      (i): Promise<Invitation> => client.invitationsGet(i)
    ),
    defineTool(
      "invitations_create",
      `Sends a new invitation to a recipient with PUT ${P.invitation}.`,
      "PUT",
      P.invitation,
      "Invitations_Create",
      invitationBodySchema,
      (i): Promise<Invitation> => client.invitationsCreate({ ...i, body: i.body as Invitation })
    ),
    defineTool(
      "shares_list_synchronization_details",
      `Lists data set level details for a share synchronization with POST ${P.shareSynchronizationDetails}.`,
      "POST",
      P.shareSynchronizationDetails,
      "Shares_ListSynchronizationDetails",
      z.object({ ...shareScope, skipToken, body: shareSynchronizationBody }).strict(),
      (i): Promise<SynchronizationDetailsList> =>
        client.sharesListSynchronizationDetails({ ...i, body: i.body as ShareSynchronization })
    ),
    defineTool(
      "shares_list_synchronizations",
      `Lists synchronizations in a share with POST ${P.shareSynchronizations}.`,
      "POST",
      P.shareSynchronizations,
      "Shares_ListSynchronizations",
      shareListSchema,
      (i): Promise<ShareSynchronizationList> => client.sharesListSynchronizations(i)
    ),
    defineTool(
      "provider_share_subscriptions_list_by_share",
      `Lists share subscriptions in a provider share from GET ${P.providerShareSubscriptions}.`,
      "GET",
      P.providerShareSubscriptions,
      "ProviderShareSubscriptions_ListByShare",
      shareListSchema,
      (i): Promise<ProviderShareSubscriptionList> => client.providerShareSubscriptionsList(i)
    ),
    defineTool(
      "provider_share_subscriptions_get_by_share",
      `Gets a share subscription in a provider share with GET ${P.providerShareSubscription}.`,
      "GET",
      P.providerShareSubscription,
      "ProviderShareSubscriptions_GetByShare",
      providerShareSubscriptionParamsSchema,
      (i): Promise<ProviderShareSubscription> => client.providerShareSubscriptionsGet(i)
    ),
    defineTool(
      "provider_share_subscriptions_reinstate",
      `Reinstates a share subscription in a provider share with POST ${P.reinstate}.`,
      "POST",
      P.reinstate,
      "ProviderShareSubscriptions_Reinstate",
      providerShareSubscriptionParamsSchema,
      (i): Promise<ProviderShareSubscription> => client.providerShareSubscriptionsReinstate(i)
    ),
    defineTool(
      "provider_share_subscriptions_revoke",
      `Revokes a share subscription in a provider share with POST ${P.revoke}.`,
      "POST",
      P.revoke,
      "ProviderShareSubscriptions_Revoke",
      providerShareSubscriptionParamsSchema,
      (i): Promise<ProviderShareSubscription> => client.providerShareSubscriptionsRevoke(i)
    ),
    defineTool(
      "synchronization_settings_list_by_share",
      `Lists synchronization settings in a share from GET ${P.synchronizationSettings}.`,
      "GET",
      P.synchronizationSettings,
      "SynchronizationSettings_ListByShare",
      shareListSchema,
      (i): Promise<SynchronizationSettingList> => client.synchronizationSettingsList(i)
    ),
    defineTool(
      "synchronization_settings_delete",
      `Deletes a synchronization setting in a share with DELETE ${P.synchronizationSetting}.`,
      "DELETE",
      P.synchronizationSetting,
      "SynchronizationSettings_Delete",
      synchronizationSettingParamsSchema,
      (i): Promise<OperationResponse | undefined> => client.synchronizationSettingsDelete(i)
    ),
    defineTool(
      "synchronization_settings_get",
      `Gets a synchronization setting in a share with GET ${P.synchronizationSetting}.`,
      "GET",
      P.synchronizationSetting,
      "SynchronizationSettings_Get",
      synchronizationSettingParamsSchema,
      (i): Promise<SynchronizationSetting> => client.synchronizationSettingsGet(i)
    ),
    defineTool(
      "synchronization_settings_create",
      `Adds or updates a synchronization setting in a share with PUT ${P.synchronizationSetting}.`,
      "PUT",
      P.synchronizationSetting,
      "SynchronizationSettings_Create",
      synchronizationSettingBodySchema,
      (i): Promise<SynchronizationSetting> =>
        client.synchronizationSettingsCreate({ ...i, body: i.body as SynchronizationSetting })
    ),
  ];
}

/**
 * Wrap every tool schema with the bounded-input guard so oversized, deeply
 * nested or prototype-polluting MCP payloads are rejected before parsing.
 */
export function createGuardedMcpTools(client: OrchidClient): readonly McpTool[] {
  return createMcpTools(client).map((tool) => ({ ...tool, inputSchema: boundedSchema(tool.inputSchema) }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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

/** Build a hardened MCP server that rejects hostile payloads before parsing. */
export function createGuardedMcpServer(client: OrchidClient): McpServer {
  const tools = createGuardedMcpTools(client);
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Hardened tool catalogue rejecting oversized or polluted input. */
export const GUARDED_MCP_TOOLS: readonly McpTool[] = createGuardedMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Hardened semantic MCP server instance. */
export const GUARDED_MCP_SERVER: McpServer = createGuardedMcpServer(new OrchidClient());

export type { ClientOptions };
