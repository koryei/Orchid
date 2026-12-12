/**
 * Reusable Zod fragments and request body schemas of the DataShare MCP tools.
 *
 * Path and query parameters are assembled from {@link PATH_PARAMS} by the
 * schema builder, so only the body shapes and the per-operation flags are
 * declared here.
 */
import { z } from "zod";

/** Optional `api-version` query parameter. */
export const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("api-version query parameter; defaults to 2018-11-01-preview");

/** Optional continuation token of a paged list operation. */
export const skipTokenSchema = z.string().optional().describe("Continuation token for the next page of results");

/** Schema of every path parameter used by the OpenAPI document. */
export const PATH_PARAMS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: z.string().min(1).describe("The subscription identifier"),
  resourceGroupName: z.string().min(1).describe("The resource group name"),
  accountName: z.string().min(1).describe("The name of the DataShare account"),
  shareName: z.string().min(1).describe("The name of the share"),
  shareSubscriptionName: z.string().min(1).describe("The name of the share subscription"),
  location: z.string().min(1).describe("Location of the invitation"),
  invitationId: z.string().min(1).describe("The invitation id"),
  dataSetMappingName: z.string().min(1).describe("The name of the dataSetMapping"),
  triggerName: z.string().min(1).describe("The name of the trigger"),
  synchronizationSettingName: z.string().min(1).describe("The name of the synchronization setting"),
  dataSetName: z.string().min(1).describe("The name of the data set"),
  invitationName: z.string().min(1).describe("The name of the invitation"),
  providerShareSubscriptionId: z.string().min(1).describe("To locate shareSubscription"),
};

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

const provisioningState = z.enum(["Succeeded", "Creating", "Deleting", "Moving", "Failed"]).optional();

const invitationStatus = z.enum(["Pending", "Accepted", "Rejected", "Withdrawn"]).optional();

const synchronizationMode = z.enum(["Incremental", "FullSync"]).optional();

const accountProperties = z
  .object({
    createdAt: z.string().optional(),
    provisioningState,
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
        provisioningState,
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
        provisioningState,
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
        invitationStatus,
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
        synchronizationMode,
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
        invitationStatus,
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
    synchronizationMode,
  })
  .strict()
  .describe("Share Subscription Synchronization payload");

const synchronizeBody = z
  .object({ synchronizationMode })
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
    synchronizationMode,
  })
  .strict()
  .describe("Share Synchronization payload");

/** Body schema of every operation that accepts a JSON payload. */
export const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  rejectConsumerInvitation: consumerInvitationBody,
  accountsUpdate: accountUpdateBody,
  accountsCreate: accountBody,
  shareSubscriptionsCreate: shareSubscriptionBody,
  shareSubscriptionsSynchronize: synchronizeBody,
  shareSubscriptionsCancelSynchronization: synchronizationBody,
  shareSubscriptionsListSynchronizationDetails: synchronizationBody,
  dataSetMappingsCreate: dataSetMappingBody,
  triggersCreate: triggerBody,
  sharesCreate: shareBody,
  sharesListSynchronizationDetails: shareSynchronizationBody,
  invitationsCreate: invitationBody,
  dataSetsCreate: dataSetBody,
  synchronizationSettingsCreate: synchronizationSettingBody,
};

/** Operations whose body is optional rather than required. */
export const OPTIONAL_BODY_OPS: ReadonlySet<string> = new Set(["shareSubscriptionsListSynchronizationDetails"]);

/** Operations that accept the `$skipToken` continuation token. */
export const PAGED_OPS: ReadonlySet<string> = new Set([
  "listConsumerInvitations",
  "accountsListBySubscription",
  "accountsListByResourceGroup",
  "shareSubscriptionsListByAccount",
  "consumerSourceDataSetsList",
  "shareSubscriptionsListSourceShareSynchronizationSettings",
  "shareSubscriptionsListSynchronizationDetails",
  "shareSubscriptionsListSynchronizations",
  "dataSetMappingsList",
  "triggersList",
  "sharesListByAccount",
  "sharesListSynchronizationDetails",
  "sharesListSynchronizations",
  "providerShareSubscriptionsList",
  "synchronizationSettingsList",
  "dataSetsList",
  "invitationsList",
]);
