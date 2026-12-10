import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConsumerInvitation,
  type ConsumerSourceDataSet,
  type DataSet,
  type DataSetMapping,
  type Invitation,
  type OperationModel,
  type OperationResponse,
  type ProviderShareSubscription,
  type Share,
  type ShareSubscription,
  type ShareSubscriptionSynchronization,
  type ShareSynchronization,
  type SourceShareSynchronizationSetting,
  type SynchronizationDetails,
  type SynchronizationSetting,
  type Trigger,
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

/** Semantic MCP server exposing every operation of the Azure Data Share RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datashare-datashare-2019-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const P_LIST_INVITATIONS = "/providers/Microsoft.DataShare/ListInvitations";
const P_REJECT_INVITATION = "/providers/Microsoft.DataShare/locations/{location}/RejectInvitation";
const P_CONSUMER_INVITATION =
  "/providers/Microsoft.DataShare/locations/{location}/consumerInvitations/{invitationId}";
const P_OPERATIONS = "/providers/Microsoft.DataShare/operations";
const P_ACCOUNTS_BY_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.DataShare/accounts";
const P_ACCOUNTS_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts";
const P_ACCOUNT = `${P_ACCOUNTS_BY_RESOURCE_GROUP}/{accountName}`;
const P_SHARE_SUBSCRIPTIONS = `${P_ACCOUNT}/shareSubscriptions`;
const P_SHARE_SUBSCRIPTION = `${P_SHARE_SUBSCRIPTIONS}/{shareSubscriptionName}`;
const P_CONSUMER_SOURCE_DATA_SETS = `${P_SHARE_SUBSCRIPTION}/ConsumerSourceDataSets`;
const P_SYNCHRONIZE = `${P_SHARE_SUBSCRIPTION}/Synchronize`;
const P_CANCEL_SYNCHRONIZATION = `${P_SHARE_SUBSCRIPTION}/cancelSynchronization`;
const P_DATA_SET_MAPPINGS = `${P_SHARE_SUBSCRIPTION}/dataSetMappings`;
const P_DATA_SET_MAPPING = `${P_DATA_SET_MAPPINGS}/{dataSetMappingName}`;
const P_SS_SOURCE_SYNC_SETTINGS = `${P_SHARE_SUBSCRIPTION}/listSourceShareSynchronizationSettings`;
const P_SS_SYNC_DETAILS = `${P_SHARE_SUBSCRIPTION}/listSynchronizationDetails`;
const P_SS_SYNCHRONIZATIONS = `${P_SHARE_SUBSCRIPTION}/listSynchronizations`;
const P_TRIGGERS = `${P_SHARE_SUBSCRIPTION}/triggers`;
const P_TRIGGER = `${P_TRIGGERS}/{triggerName}`;
const P_SHARES = `${P_ACCOUNT}/shares`;
const P_SHARE = `${P_SHARES}/{shareName}`;
const P_DATA_SETS = `${P_SHARE}/dataSets`;
const P_DATA_SET = `${P_DATA_SETS}/{dataSetName}`;
const P_INVITATIONS = `${P_SHARE}/invitations`;
const P_INVITATION = `${P_INVITATIONS}/{invitationName}`;
const P_SHARE_SYNC_DETAILS = `${P_SHARE}/listSynchronizationDetails`;
const P_SHARE_SYNCHRONIZATIONS = `${P_SHARE}/listSynchronizations`;
const P_PROVIDER_SHARE_SUBSCRIPTIONS = `${P_SHARE}/providerShareSubscriptions`;
const P_PROVIDER_SHARE_SUBSCRIPTION = `${P_PROVIDER_SHARE_SUBSCRIPTIONS}/{providerShareSubscriptionId}`;
const P_PROVIDER_SHARE_SUBSCRIPTION_REINSTATE = `${P_PROVIDER_SHARE_SUBSCRIPTION}/reinstate`;
const P_PROVIDER_SHARE_SUBSCRIPTION_REVOKE = `${P_PROVIDER_SHARE_SUBSCRIPTION}/revoke`;
const P_SYNC_SETTINGS = `${P_SHARE}/synchronizationSettings`;
const P_SYNC_SETTING = `${P_SYNC_SETTINGS}/{synchronizationSettingName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version query parameter; defaults to 2019-11-01 when omitted.");

const skipTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Continuation token returned by a previous page of results.");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription identifier that owns the Data Share resource.");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the Azure resource group.");

const accountNameSchema = z.string().min(1).describe("The name of the Data Share account.");

const shareSubscriptionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the share subscription.");

const dataSetMappingNameSchema = z.string().min(1).describe("The name of the data set mapping.");

const triggerNameSchema = z.string().min(1).describe("The name of the trigger.");

const shareNameSchema = z.string().min(1).describe("The name of the share.");

const dataSetNameSchema = z.string().min(1).describe("The name of the data set.");

const invitationNameSchema = z.string().min(1).describe("The name of the invitation.");

const synchronizationSettingNameSchema = z
  .string()
  .min(1)
  .describe("The name of the synchronization setting.");

const providerShareSubscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Identifier used to locate the share subscription on the provider side.");

const locationSchema = z.string().min(1).describe("Location of the invitation, for example 'East US 2'.");

const invitationIdSchema = z.string().min(1).describe("An invitation id.");

const jsonBodySchema = z
  .record(z.unknown())
  .describe("JSON request body as defined by the Data Share resource provider.");

const accountScope = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
};

const shareSubscriptionScope = { ...accountScope, shareSubscriptionName: shareSubscriptionNameSchema };

const shareScope = { ...accountScope, shareName: shareNameSchema };

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(def: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input) => run(def.inputSchema, input, def.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "consumer_invitations_list_invitations",
      description: "Lists the invitations sent to the caller from GET /providers/Microsoft.DataShare/ListInvitations.",
      method: "GET",
      path: P_LIST_INVITATIONS,
      operationId: "ConsumerInvitations_ListInvitations",
      inputSchema: z.object({ apiVersion: apiVersionSchema, skipToken: skipTokenSchema }).strict(),
      execute: (p): Promise<unknown> =>
        client.consumerInvitationsListInvitations({ apiVersion: p.apiVersion, skipToken: p.skipToken }),
    }),
    defineTool({
      name: "consumer_invitations_reject_invitation",
      description:
        "Rejects an invitation identified by location and invitation payload from POST " +
        `${P_REJECT_INVITATION}.`,
      method: "POST",
      path: P_REJECT_INVITATION,
      operationId: "ConsumerInvitations_RejectInvitation",
      inputSchema: z
        .object({ location: locationSchema, apiVersion: apiVersionSchema, body: jsonBodySchema })
        .strict(),
      execute: (p): Promise<ConsumerInvitation> =>
        client.consumerInvitationsRejectInvitation({
          location: p.location,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    defineTool({
      name: "consumer_invitations_get",
      description: `Gets the invitation identified by invitationId from GET ${P_CONSUMER_INVITATION}.`,
      method: "GET",
      path: P_CONSUMER_INVITATION,
      operationId: "ConsumerInvitations_Get",
      inputSchema: z
        .object({ location: locationSchema, invitationId: invitationIdSchema, apiVersion: apiVersionSchema })
        .strict(),
      execute: (p): Promise<ConsumerInvitation> =>
        client.consumerInvitationsGet({
          location: p.location,
          invitationId: p.invitationId,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "operations_list",
      description: "Lists the operations available on the Data Share resource provider.",
      method: "GET",
      path: P_OPERATIONS,
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      execute: (p): Promise<{ value: readonly OperationModel[]; nextLink?: string }> =>
        client.operationsList({ apiVersion: p.apiVersion }),
    }),
    defineTool({
      name: "accounts_list_by_subscription",
      description: "Lists the Data Share accounts in a subscription.",
      method: "GET",
      path: P_ACCOUNTS_BY_SUBSCRIPTION,
      operationId: "Accounts_ListBySubscription",
      inputSchema: z
        .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema, skipToken: skipTokenSchema })
        .strict(),
      execute: (p): Promise<unknown> =>
        client.accountsListBySubscription({
          subscriptionId: p.subscriptionId,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "accounts_list_by_resource_group",
      description: "Lists the Data Share accounts in a resource group.",
      method: "GET",
      path: P_ACCOUNTS_BY_RESOURCE_GROUP,
      operationId: "Accounts_ListByResourceGroup",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          apiVersion: apiVersionSchema,
          skipToken: skipTokenSchema,
        })
        .strict(),
      execute: (p): Promise<unknown> =>
        client.accountsListByResourceGroup({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "accounts_get",
      description: "Gets a Data Share account under a resource group.",
      method: "GET",
      path: P_ACCOUNT,
      operationId: "Accounts_Get",
      inputSchema: z.object({ ...accountScope, apiVersion: apiVersionSchema }).strict(),
      execute: (p): Promise<unknown> => client.accountsGet(p),
    }),
    defineTool({
      name: "accounts_create",
      description: "Creates a Data Share account in the given resource group (long-running operation).",
      method: "PUT",
      path: P_ACCOUNT,
      operationId: "Accounts_Create",
      inputSchema: z.object({ ...accountScope, apiVersion: apiVersionSchema, body: jsonBodySchema }).strict(),
      execute: (p): Promise<unknown> =>
        client.accountsCreate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    defineTool({
      name: "accounts_update",
      description: "Patches a Data Share account, for example to replace its tags.",
      method: "PATCH",
      path: P_ACCOUNT,
      operationId: "Accounts_Update",
      inputSchema: z
        .object({
          ...accountScope,
          apiVersion: apiVersionSchema,
          body: z.object({ tags: z.record(z.string()).optional() }).strict(),
        })
        .strict(),
      execute: (p): Promise<unknown> =>
        client.accountsUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    defineTool({
      name: "accounts_delete",
      description: "Deletes a Data Share account (long-running operation).",
      method: "DELETE",
      path: P_ACCOUNT,
      operationId: "Accounts_Delete",
      inputSchema: z.object({ ...accountScope, apiVersion: apiVersionSchema }).strict(),
      execute: (p): Promise<OperationResponse | undefined> => client.accountsDelete(p),
    }),
    defineTool({
      name: "share_subscriptions_list_by_account",
      description: "Lists the share subscriptions that live in an account.",
      method: "GET",
      path: P_SHARE_SUBSCRIPTIONS,
      operationId: "ShareSubscriptions_ListByAccount",
      inputSchema: z
        .object({ ...accountScope, apiVersion: apiVersionSchema, skipToken: skipTokenSchema })
        .strict(),
      execute: (p): Promise<unknown> =>
        client.shareSubscriptionsListByAccount({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "share_subscriptions_get",
      description: "Gets a share subscription in an account.",
      method: "GET",
      path: P_SHARE_SUBSCRIPTION,
      operationId: "ShareSubscriptions_Get",
      inputSchema: z.object({ ...shareSubscriptionScope, apiVersion: apiVersionSchema }).strict(),
      execute: (p): Promise<ShareSubscription> => client.shareSubscriptionsGet(p),
    }),
    defineTool({
      name: "share_subscriptions_create",
      description: "Creates a share subscription in an account from an invitation payload.",
      method: "PUT",
      path: P_SHARE_SUBSCRIPTION,
      operationId: "ShareSubscriptions_Create",
      inputSchema: z
        .object({ ...shareSubscriptionScope, apiVersion: apiVersionSchema, body: jsonBodySchema })
        .strict(),
      execute: (p): Promise<ShareSubscription> =>
        client.shareSubscriptionsCreate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareSubscriptionName: p.shareSubscriptionName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    defineTool({
      name: "share_subscriptions_delete",
      description: "Deletes a share subscription in an account (long-running operation).",
      method: "DELETE",
      path: P_SHARE_SUBSCRIPTION,
      operationId: "ShareSubscriptions_Delete",
      inputSchema: z.object({ ...shareSubscriptionScope, apiVersion: apiVersionSchema }).strict(),
      execute: (p): Promise<OperationResponse | undefined> => client.shareSubscriptionsDelete(p),
    }),
    defineTool({
      name: "consumer_source_data_sets_list_by_share_subscription",
      description: "Lists the source data sets visible to a share subscription.",
      method: "GET",
      path: P_CONSUMER_SOURCE_DATA_SETS,
      operationId: "ConsumerSourceDataSets_ListByShareSubscription",
      inputSchema: z
        .object({ ...shareSubscriptionScope, apiVersion: apiVersionSchema, skipToken: skipTokenSchema })
        .strict(),
      execute: (p): Promise<{ value: readonly ConsumerSourceDataSet[]; nextLink?: string }> =>
        client.consumerSourceDataSetsListByShareSubscription({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareSubscriptionName: p.shareSubscriptionName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "share_subscriptions_synchronize",
      description: "Initiates an asynchronous data share copy job for a share subscription.",
      method: "POST",
      path: P_SYNCHRONIZE,
      operationId: "ShareSubscriptions_Synchronize",
      inputSchema: z
        .object({
          ...shareSubscriptionScope,
          apiVersion: apiVersionSchema,
          body: z
            .object({ synchronizationMode: z.enum(["Incremental", "FullSync"]).optional() })
            .strict()
            .describe("Synchronization mode; incremental by default."),
        })
        .strict(),
      execute: (p): Promise<ShareSubscriptionSynchronization> =>
        client.shareSubscriptionsSynchronize({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareSubscriptionName: p.shareSubscriptionName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    defineTool({
      name: "share_subscriptions_cancel_synchronization",
      description: "Requests cancellation of a running share subscription synchronization.",
      method: "POST",
      path: P_CANCEL_SYNCHRONIZATION,
      operationId: "ShareSubscriptions_CancelSynchronization",
      inputSchema: z
        .object({ ...shareSubscriptionScope, apiVersion: apiVersionSchema, body: jsonBodySchema })
        .strict(),
      execute: (p): Promise<ShareSubscriptionSynchronization> =>
        client.shareSubscriptionsCancelSynchronization({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareSubscriptionName: p.shareSubscriptionName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    defineTool({
      name: "data_set_mappings_list_by_share_subscription",
      description: "Lists the data set mappings of a share subscription.",
      method: "GET",
      path: P_DATA_SET_MAPPINGS,
      operationId: "DataSetMappings_ListByShareSubscription",
      inputSchema: z
        .object({ ...shareSubscriptionScope, apiVersion: apiVersionSchema, skipToken: skipTokenSchema })
        .strict(),
      execute: (p): Promise<{ value: readonly DataSetMapping[]; nextLink?: string }> =>
        client.dataSetMappingsListByShareSubscription({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareSubscriptionName: p.shareSubscriptionName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "data_set_mappings_get",
      description: "Gets one data set mapping of a share subscription.",
      method: "GET",
      path: P_DATA_SET_MAPPING,
      operationId: "DataSetMappings_Get",
      inputSchema: z
        .object({
          ...shareSubscriptionScope,
          dataSetMappingName: dataSetMappingNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (p): Promise<DataSetMapping> => client.dataSetMappingsGet(p),
    }),
    defineTool({
      name: "data_set_mappings_create",
      description:
        "Maps a source data set to a sink data set so the data can be copied from source to destination.",
      method: "PUT",
      path: P_DATA_SET_MAPPING,
      operationId: "DataSetMappings_Create",
      inputSchema: z
        .object({
          ...shareSubscriptionScope,
          dataSetMappingName: dataSetMappingNameSchema,
          apiVersion: apiVersionSchema,
          body: jsonBodySchema,
        })
        .strict(),
      execute: (p): Promise<DataSetMapping> =>
        client.dataSetMappingsCreate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareSubscriptionName: p.shareSubscriptionName,
          dataSetMappingName: p.dataSetMappingName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    defineTool({
      name: "data_set_mappings_delete",
      description: "Deletes a data set mapping from a share subscription.",
      method: "DELETE",
      path: P_DATA_SET_MAPPING,
      operationId: "DataSetMappings_Delete",
      inputSchema: z
        .object({
          ...shareSubscriptionScope,
          dataSetMappingName: dataSetMappingNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (p): Promise<undefined> => client.dataSetMappingsDelete(p),
    }),
    defineTool({
      name: "share_subscriptions_list_source_share_synchronization_settings",
      description: "Gets the synchronization settings configured on the source share of a share subscription.",
      method: "POST",
      path: P_SS_SOURCE_SYNC_SETTINGS,
      operationId: "ShareSubscriptions_ListSourceShareSynchronizationSettings",
      inputSchema: z
        .object({ ...shareSubscriptionScope, apiVersion: apiVersionSchema, skipToken: skipTokenSchema })
        .strict(),
      execute: (p): Promise<{ value: readonly SourceShareSynchronizationSetting[]; nextLink?: string }> =>
        client.shareSubscriptionsListSourceShareSynchronizationSettings({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareSubscriptionName: p.shareSubscriptionName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "share_subscriptions_list_synchronization_details",
      description: "Lists data set level details for one share subscription synchronization.",
      method: "POST",
      path: P_SS_SYNC_DETAILS,
      operationId: "ShareSubscriptions_ListSynchronizationDetails",
      inputSchema: z
        .object({
          ...shareSubscriptionScope,
          apiVersion: apiVersionSchema,
          skipToken: skipTokenSchema,
          body: jsonBodySchema,
        })
        .strict(),
      execute: (p): Promise<{ value: readonly SynchronizationDetails[]; nextLink?: string }> =>
        client.shareSubscriptionsListSynchronizationDetails({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareSubscriptionName: p.shareSubscriptionName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
          body: p.body,
        }),
    }),
    defineTool({
      name: "share_subscriptions_list_synchronizations",
      description: "Lists the synchronizations of a share subscription.",
      method: "POST",
      path: P_SS_SYNCHRONIZATIONS,
      operationId: "ShareSubscriptions_ListSynchronizations",
      inputSchema: z
        .object({ ...shareSubscriptionScope, apiVersion: apiVersionSchema, skipToken: skipTokenSchema })
        .strict(),
      execute: (p): Promise<{ value: readonly ShareSubscriptionSynchronization[]; nextLink?: string }> =>
        client.shareSubscriptionsListSynchronizations({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareSubscriptionName: p.shareSubscriptionName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "triggers_list_by_share_subscription",
      description: "Lists the triggers of a share subscription.",
      method: "GET",
      path: P_TRIGGERS,
      operationId: "Triggers_ListByShareSubscription",
      inputSchema: z
        .object({ ...shareSubscriptionScope, apiVersion: apiVersionSchema, skipToken: skipTokenSchema })
        .strict(),
      execute: (p): Promise<{ value: readonly Trigger[]; nextLink?: string }> =>
        client.triggersListByShareSubscription({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareSubscriptionName: p.shareSubscriptionName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "triggers_get",
      description: "Gets a trigger of a share subscription.",
      method: "GET",
      path: P_TRIGGER,
      operationId: "Triggers_Get",
      inputSchema: z
        .object({ ...shareSubscriptionScope, triggerName: triggerNameSchema, apiVersion: apiVersionSchema })
        .strict(),
      execute: (p): Promise<Trigger> => client.triggersGet(p),
    }),
    defineTool({
      name: "triggers_create",
      description: "Creates a trigger for a share subscription (long-running operation).",
      method: "PUT",
      path: P_TRIGGER,
      operationId: "Triggers_Create",
      inputSchema: z
        .object({
          ...shareSubscriptionScope,
          triggerName: triggerNameSchema,
          apiVersion: apiVersionSchema,
          body: jsonBodySchema,
        })
        .strict(),
      execute: (p): Promise<Trigger> =>
        client.triggersCreate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareSubscriptionName: p.shareSubscriptionName,
          triggerName: p.triggerName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    defineTool({
      name: "triggers_delete",
      description: "Deletes a trigger from a share subscription (long-running operation).",
      method: "DELETE",
      path: P_TRIGGER,
      operationId: "Triggers_Delete",
      inputSchema: z
        .object({ ...shareSubscriptionScope, triggerName: triggerNameSchema, apiVersion: apiVersionSchema })
        .strict(),
      execute: (p): Promise<OperationResponse | undefined> => client.triggersDelete(p),
    }),
    defineTool({
      name: "shares_list_by_account",
      description: "Lists the shares that belong to an account.",
      method: "GET",
      path: P_SHARES,
      operationId: "Shares_ListByAccount",
      inputSchema: z
        .object({ ...accountScope, apiVersion: apiVersionSchema, skipToken: skipTokenSchema })
        .strict(),
      execute: (p): Promise<{ value: readonly Share[]; nextLink?: string }> =>
        client.sharesListByAccount({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "shares_get",
      description: "Gets a share by name.",
      method: "GET",
      path: P_SHARE,
      operationId: "Shares_Get",
      inputSchema: z.object({ ...shareScope, apiVersion: apiVersionSchema }).strict(),
      execute: (p): Promise<Share> => client.sharesGet(p),
    }),
    defineTool({
      name: "shares_create",
      description: "Creates a share in the given account.",
      method: "PUT",
      path: P_SHARE,
      operationId: "Shares_Create",
      inputSchema: z.object({ ...shareScope, apiVersion: apiVersionSchema, body: jsonBodySchema }).strict(),
      execute: (p): Promise<Share> =>
        client.sharesCreate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareName: p.shareName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    defineTool({
      name: "shares_delete",
      description: "Deletes a share (long-running operation).",
      method: "DELETE",
      path: P_SHARE,
      operationId: "Shares_Delete",
      inputSchema: z.object({ ...shareScope, apiVersion: apiVersionSchema }).strict(),
      execute: (p): Promise<OperationResponse | undefined> => client.sharesDelete(p),
    }),
    defineTool({
      name: "data_sets_list_by_share",
      description: "Lists the data sets of a share.",
      method: "GET",
      path: P_DATA_SETS,
      operationId: "DataSets_ListByShare",
      inputSchema: z.object({ ...shareScope, apiVersion: apiVersionSchema, skipToken: skipTokenSchema }).strict(),
      execute: (p): Promise<{ value: readonly DataSet[]; nextLink?: string }> =>
        client.dataSetsListByShare({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareName: p.shareName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "data_sets_get",
      description: "Gets a data set of a share.",
      method: "GET",
      path: P_DATA_SET,
      operationId: "DataSets_Get",
      inputSchema: z
        .object({ ...shareScope, dataSetName: dataSetNameSchema, apiVersion: apiVersionSchema })
        .strict(),
      execute: (p): Promise<DataSet> => client.dataSetsGet(p),
    }),
    defineTool({
      name: "data_sets_create",
      description: "Adds a new data set to an existing share or updates it when it already exists.",
      method: "PUT",
      path: P_DATA_SET,
      operationId: "DataSets_Create",
      inputSchema: z
        .object({
          ...shareScope,
          dataSetName: dataSetNameSchema,
          apiVersion: apiVersionSchema,
          body: jsonBodySchema,
        })
        .strict(),
      execute: (p): Promise<DataSet> =>
        client.dataSetsCreate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareName: p.shareName,
          dataSetName: p.dataSetName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    defineTool({
      name: "data_sets_delete",
      description: "Deletes a data set from a share (long-running operation).",
      method: "DELETE",
      path: P_DATA_SET,
      operationId: "DataSets_Delete",
      inputSchema: z
        .object({ ...shareScope, dataSetName: dataSetNameSchema, apiVersion: apiVersionSchema })
        .strict(),
      execute: (p): Promise<undefined> => client.dataSetsDelete(p),
    }),
    defineTool({
      name: "invitations_list_by_share",
      description: "Lists the invitations of a share.",
      method: "GET",
      path: P_INVITATIONS,
      operationId: "Invitations_ListByShare",
      inputSchema: z.object({ ...shareScope, apiVersion: apiVersionSchema, skipToken: skipTokenSchema }).strict(),
      execute: (p): Promise<{ value: readonly Invitation[]; nextLink?: string }> =>
        client.invitationsListByShare({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareName: p.shareName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "invitations_get",
      description: "Gets an invitation of a share.",
      method: "GET",
      path: P_INVITATION,
      operationId: "Invitations_Get",
      inputSchema: z
        .object({ ...shareScope, invitationName: invitationNameSchema, apiVersion: apiVersionSchema })
        .strict(),
      execute: (p): Promise<Invitation> => client.invitationsGet(p),
    }),
    defineTool({
      name: "invitations_create",
      description: "Sends a new invitation to a recipient so they can access a share.",
      method: "PUT",
      path: P_INVITATION,
      operationId: "Invitations_Create",
      inputSchema: z
        .object({
          ...shareScope,
          invitationName: invitationNameSchema,
          apiVersion: apiVersionSchema,
          body: jsonBodySchema,
        })
        .strict(),
      execute: (p): Promise<Invitation> =>
        client.invitationsCreate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareName: p.shareName,
          invitationName: p.invitationName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    defineTool({
      name: "invitations_delete",
      description: "Deletes an invitation from a share.",
      method: "DELETE",
      path: P_INVITATION,
      operationId: "Invitations_Delete",
      inputSchema: z
        .object({ ...shareScope, invitationName: invitationNameSchema, apiVersion: apiVersionSchema })
        .strict(),
      execute: (p): Promise<undefined> => client.invitationsDelete(p),
    }),
    defineTool({
      name: "shares_list_synchronization_details",
      description: "Lists data set level details for a share synchronization.",
      method: "POST",
      path: P_SHARE_SYNC_DETAILS,
      operationId: "Shares_ListSynchronizationDetails",
      inputSchema: z
        .object({
          ...shareScope,
          apiVersion: apiVersionSchema,
          skipToken: skipTokenSchema,
          body: jsonBodySchema,
        })
        .strict(),
      execute: (p): Promise<{ value: readonly SynchronizationDetails[]; nextLink?: string }> =>
        client.sharesListSynchronizationDetails({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareName: p.shareName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
          body: p.body,
        }),
    }),
    defineTool({
      name: "shares_list_synchronizations",
      description: "Lists the synchronizations of a share.",
      method: "POST",
      path: P_SHARE_SYNCHRONIZATIONS,
      operationId: "Shares_ListSynchronizations",
      inputSchema: z.object({ ...shareScope, apiVersion: apiVersionSchema, skipToken: skipTokenSchema }).strict(),
      execute: (p): Promise<{ value: readonly ShareSynchronization[]; nextLink?: string }> =>
        client.sharesListSynchronizations({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareName: p.shareName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "provider_share_subscriptions_list_by_share",
      description: "Lists the share subscriptions attached to a provider share.",
      method: "GET",
      path: P_PROVIDER_SHARE_SUBSCRIPTIONS,
      operationId: "ProviderShareSubscriptions_ListByShare",
      inputSchema: z.object({ ...shareScope, apiVersion: apiVersionSchema, skipToken: skipTokenSchema }).strict(),
      execute: (p): Promise<{ value: readonly ProviderShareSubscription[]; nextLink?: string }> =>
        client.providerShareSubscriptionsListByShare({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareName: p.shareName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "provider_share_subscriptions_get_by_share",
      description: "Gets one share subscription attached to a provider share.",
      method: "GET",
      path: P_PROVIDER_SHARE_SUBSCRIPTION,
      operationId: "ProviderShareSubscriptions_GetByShare",
      inputSchema: z
        .object({
          ...shareScope,
          providerShareSubscriptionId: providerShareSubscriptionIdSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (p): Promise<ProviderShareSubscription> => client.providerShareSubscriptionsGetByShare(p),
    }),
    defineTool({
      name: "provider_share_subscriptions_reinstate",
      description: "Reinstates a revoked share subscription on the provider side.",
      method: "POST",
      path: P_PROVIDER_SHARE_SUBSCRIPTION_REINSTATE,
      operationId: "ProviderShareSubscriptions_Reinstate",
      inputSchema: z
        .object({
          ...shareScope,
          providerShareSubscriptionId: providerShareSubscriptionIdSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (p): Promise<ProviderShareSubscription> => client.providerShareSubscriptionsReinstate(p),
    }),
    defineTool({
      name: "provider_share_subscriptions_revoke",
      description: "Revokes a share subscription on the provider side (long-running operation).",
      method: "POST",
      path: P_PROVIDER_SHARE_SUBSCRIPTION_REVOKE,
      operationId: "ProviderShareSubscriptions_Revoke",
      inputSchema: z
        .object({
          ...shareScope,
          providerShareSubscriptionId: providerShareSubscriptionIdSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (p): Promise<ProviderShareSubscription> => client.providerShareSubscriptionsRevoke(p),
    }),
    defineTool({
      name: "synchronization_settings_list_by_share",
      description: "Lists the synchronization settings of a share.",
      method: "GET",
      path: P_SYNC_SETTINGS,
      operationId: "SynchronizationSettings_ListByShare",
      inputSchema: z.object({ ...shareScope, apiVersion: apiVersionSchema, skipToken: skipTokenSchema }).strict(),
      execute: (p): Promise<{ value: readonly SynchronizationSetting[]; nextLink?: string }> =>
        client.synchronizationSettingsListByShare({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareName: p.shareName,
          apiVersion: p.apiVersion,
          skipToken: p.skipToken,
        }),
    }),
    defineTool({
      name: "synchronization_settings_get",
      description: "Gets one synchronization setting of a share.",
      method: "GET",
      path: P_SYNC_SETTING,
      operationId: "SynchronizationSettings_Get",
      inputSchema: z
        .object({
          ...shareScope,
          synchronizationSettingName: synchronizationSettingNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (p): Promise<SynchronizationSetting> => client.synchronizationSettingsGet(p),
    }),
    defineTool({
      name: "synchronization_settings_create",
      description: "Adds a synchronization setting to a share or updates it when it already exists.",
      method: "PUT",
      path: P_SYNC_SETTING,
      operationId: "SynchronizationSettings_Create",
      inputSchema: z
        .object({
          ...shareScope,
          synchronizationSettingName: synchronizationSettingNameSchema,
          apiVersion: apiVersionSchema,
          body: jsonBodySchema,
        })
        .strict(),
      execute: (p): Promise<SynchronizationSetting> =>
        client.synchronizationSettingsCreate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          accountName: p.accountName,
          shareName: p.shareName,
          synchronizationSettingName: p.synchronizationSettingName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    defineTool({
      name: "synchronization_settings_delete",
      description: "Deletes a synchronization setting from a share (long-running operation).",
      method: "DELETE",
      path: P_SYNC_SETTING,
      operationId: "SynchronizationSettings_Delete",
      inputSchema: z
        .object({
          ...shareScope,
          synchronizationSettingName: synchronizationSettingNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (p): Promise<OperationResponse | undefined> => client.synchronizationSettingsDelete(p),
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

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
