export const SUB_ID = "00000000-0000-0000-0000-000000000000";
export const RESOURCE_GROUP = "my-resource-group";
export const RESOURCE_NAME = "my-component";
export const EXPORT_ID = "uGOoki0jQsyEs3IdQ83Q4QsNr4=";

export const EXPORT_BASE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/exportconfiguration";
export const EXPORT_ID_TEMPLATE_PATH = `${EXPORT_BASE_TEMPLATE}/{exportId}`;

export const EXPORT_BASE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Insights/components/${RESOURCE_NAME}/exportconfiguration`;
export const EXPORT_ID_PATH = `${EXPORT_BASE_PATH}/${encodeURIComponent(EXPORT_ID)}`;

export const EXPORT_CONFIG = {
  ApplicationName: "my-component",
  ContainerName: "mystorageblob",
  DestinationAccountId: "/subscriptions/subid/resourceGroups/my-resource-group/providers/Microsoft.Storage/storageAccounts/mystorageblob",
  DestinationStorageLocationId: "eastasia",
  DestinationStorageSubscriptionId: "subidc",
  DestinationType: "Blob",
  ExportId: EXPORT_ID,
  ExportStatus: "Preparing",
  InstrumentationKey: "8330b4a4-0b8e-40cf-a643-bbaf60d375c9",
  IsUserEnabled: "False",
  LastGapTime: "9999-12-31T23:59:59.999Z",
  LastSuccessTime: "9999-12-31T23:59:59.999Z",
  LastUserUpdate: "2017-06-05T06:34:26.957Z",
  NotificationQueueEnabled: "False",
  PermanentErrorReason: "None",
  RecordTypes: "Requests, Event, Exceptions, Metrics, PageViews",
  ResourceGroup: RESOURCE_GROUP,
  StorageName: "mystorageblob",
  SubscriptionId: SUB_ID,
} as const;

export const EXPORT_CONFIG_LIST = [EXPORT_CONFIG];

export const EXPORT_REQUEST = {
  DestinationAccountId: "mystorageblob",
  DestinationAddress:
    "https://mystorageblob.blob.core.windows.net/mystorageblob?sv=2015-07-08&sr=c&sig=redacted",
  DestinationStorageLocationId: "eastasia",
  DestinationStorageSubscriptionId: "subidc",
  DestinationType: "Blob",
  IsEnabled: "true",
  NotificationQueueEnabled: "false",
  NotificationQueueUri: "",
  RecordTypes: "Requests",
} as const;
