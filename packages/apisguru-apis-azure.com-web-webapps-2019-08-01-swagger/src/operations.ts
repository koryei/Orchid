/**
 * Operation metadata for the Azure App Service Web Apps API (2019-08-01),
 * derived from `specs/valid/apisguru-apis-azure.com-web-webapps-2019-08-01-swagger.json`.
 *
 * `query` lists the non-`api-version` query parameters declared by the spec,
 * `body` flags operations accepting a request body, and `summary` is the
 * human readable operation summary used for MCP tool descriptions.
 */

/** JSON type of a query parameter declared by the specification. */
export type QueryParamType = "string" | "number" | "boolean";

/** Static metadata attached to a single OpenAPI operation. */
export interface OperationMeta {
  readonly query: readonly (readonly [string, QueryParamType])[];
  readonly body: boolean;
  readonly summary: string;
}

/** Metadata keyed by OpenAPI operation id. */
export const OPERATION_META: Readonly<Record<string, OperationMeta>> = {
  "WebApps_List": {
    query: [],
    body: false,
    summary: "Get all apps for a subscription.",
  },
  "WebApps_ListByResourceGroup": {
    query: [["includeSlots", "boolean"]],
    body: false,
    summary: "Gets all web, mobile, and API apps in the specified resource group.",
  },
  "WebApps_Get": {
    query: [],
    body: false,
    summary: "Gets the details of a web, mobile, or API app.",
  },
  "WebApps_CreateOrUpdate": {
    query: [],
    body: true,
    summary: "Creates a new web, mobile, or API app in an existing resource group, or updates an existing app.",
  },
  "WebApps_Update": {
    query: [],
    body: true,
    summary: "Creates a new web, mobile, or API app in an existing resource group, or updates an existing app.",
  },
  "WebApps_Delete": {
    query: [["deleteMetrics", "boolean"], ["deleteEmptyServerFarm", "boolean"]],
    body: false,
    summary: "Deletes a web, mobile, or API app, or one of the deployment slots.",
  },
  "WebApps_AnalyzeCustomHostname": {
    query: [["hostName", "string"]],
    body: false,
    summary: "Analyze a custom hostname.",
  },
  "WebApps_ApplySlotConfigToProduction": {
    query: [],
    body: true,
    summary: "Applies the configuration settings from the target slot onto the current slot.",
  },
  "WebApps_Backup": {
    query: [],
    body: true,
    summary: "Creates a backup of an app.",
  },
  "WebApps_ListBackups": {
    query: [],
    body: false,
    summary: "Gets existing backups of an app.",
  },
  "WebApps_GetBackupStatus": {
    query: [],
    body: false,
    summary: "Gets a backup of an app by its ID.",
  },
  "WebApps_DeleteBackup": {
    query: [],
    body: false,
    summary: "Deletes a backup of an app by its ID.",
  },
  "WebApps_ListBackupStatusSecrets": {
    query: [],
    body: true,
    summary: "Gets status of a web app backup that may be in progress, including secrets associated with the backup, such...",
  },
  "WebApps_Restore": {
    query: [],
    body: true,
    summary: "Restores a specific backup to another app (or deployment slot, if specified).",
  },
  "WebApps_ListConfigurations": {
    query: [],
    body: false,
    summary: "List the configurations of an app",
  },
  "WebApps_UpdateApplicationSettings": {
    query: [],
    body: true,
    summary: "Replaces the application settings of an app.",
  },
  "WebApps_ListApplicationSettings": {
    query: [],
    body: false,
    summary: "Gets the application settings of an app.",
  },
  "WebApps_UpdateAuthSettings": {
    query: [],
    body: true,
    summary: "Updates the Authentication / Authorization settings associated with web app.",
  },
  "WebApps_GetAuthSettings": {
    query: [],
    body: false,
    summary: "Gets the Authentication/Authorization settings of an app.",
  },
  "WebApps_UpdateAzureStorageAccounts": {
    query: [],
    body: true,
    summary: "Updates the Azure storage account configurations of an app.",
  },
  "WebApps_ListAzureStorageAccounts": {
    query: [],
    body: false,
    summary: "Gets the Azure storage account configurations of an app.",
  },
  "WebApps_UpdateBackupConfiguration": {
    query: [],
    body: true,
    summary: "Updates the backup configuration of an app.",
  },
  "WebApps_DeleteBackupConfiguration": {
    query: [],
    body: false,
    summary: "Deletes the backup configuration of an app.",
  },
  "WebApps_GetBackupConfiguration": {
    query: [],
    body: false,
    summary: "Gets the backup configuration of an app.",
  },
  "WebApps_GetAppSettingsKeyVaultReferences": {
    query: [],
    body: false,
    summary: "Gets the config reference app settings and status of an app",
  },
  "WebApps_GetAppSettingKeyVaultReference": {
    query: [],
    body: false,
    summary: "Gets the config reference and status of an app",
  },
  "WebApps_UpdateConnectionStrings": {
    query: [],
    body: true,
    summary: "Replaces the connection strings of an app.",
  },
  "WebApps_ListConnectionStrings": {
    query: [],
    body: false,
    summary: "Gets the connection strings of an app.",
  },
  "WebApps_GetDiagnosticLogsConfiguration": {
    query: [],
    body: false,
    summary: "Gets the logging configuration of an app.",
  },
  "WebApps_UpdateDiagnosticLogsConfig": {
    query: [],
    body: true,
    summary: "Updates the logging configuration of an app.",
  },
  "WebApps_UpdateMetadata": {
    query: [],
    body: true,
    summary: "Replaces the metadata of an app.",
  },
  "WebApps_ListMetadata": {
    query: [],
    body: false,
    summary: "Gets the metadata of an app.",
  },
  "WebApps_ListPublishingCredentials": {
    query: [],
    body: false,
    summary: "Gets the Git/FTP publishing credentials of an app.",
  },
  "WebApps_UpdateSitePushSettings": {
    query: [],
    body: true,
    summary: "Updates the Push settings associated with web app.",
  },
  "WebApps_ListSitePushSettings": {
    query: [],
    body: false,
    summary: "Gets the Push settings associated with web app.",
  },
  "WebApps_ListSlotConfigurationNames": {
    query: [],
    body: false,
    summary: "Gets the names of app settings and connection strings that stick to the slot (not swapped).",
  },
  "WebApps_UpdateSlotConfigurationNames": {
    query: [],
    body: true,
    summary: "Updates the names of application settings and connection string that remain with the slot during swap opera...",
  },
  "WebApps_GetConfiguration": {
    query: [],
    body: false,
    summary: "Gets the configuration of an app, such as platform version and bitness, default documents, virtual applicat...",
  },
  "WebApps_CreateOrUpdateConfiguration": {
    query: [],
    body: true,
    summary: "Updates the configuration of an app.",
  },
  "WebApps_UpdateConfiguration": {
    query: [],
    body: true,
    summary: "Updates the configuration of an app.",
  },
  "WebApps_ListConfigurationSnapshotInfo": {
    query: [],
    body: false,
    summary: "Gets a list of web app configuration snapshots identifiers. Each element of the list contains a timestamp a...",
  },
  "WebApps_GetConfigurationSnapshot": {
    query: [],
    body: false,
    summary: "Gets a snapshot of the configuration of an app at a previous point in time.",
  },
  "WebApps_RecoverSiteConfigurationSnapshot": {
    query: [],
    body: false,
    summary: "Reverts the configuration of an app to a previous snapshot.",
  },
  "WebApps_GetWebSiteContainerLogs": {
    query: [],
    body: false,
    summary: "Gets the last lines of docker logs for the given site",
  },
  "WebApps_GetContainerLogsZip": {
    query: [],
    body: false,
    summary: "Gets the ZIP archived docker log files for the given site",
  },
  "WebApps_ListContinuousWebJobs": {
    query: [],
    body: false,
    summary: "List continuous web jobs for an app, or a deployment slot.",
  },
  "WebApps_GetContinuousWebJob": {
    query: [],
    body: false,
    summary: "Gets a continuous web job by its ID for an app, or a deployment slot.",
  },
  "WebApps_DeleteContinuousWebJob": {
    query: [],
    body: false,
    summary: "Delete a continuous web job by its ID for an app, or a deployment slot.",
  },
  "WebApps_StartContinuousWebJob": {
    query: [],
    body: false,
    summary: "Start a continuous web job for an app, or a deployment slot.",
  },
  "WebApps_StopContinuousWebJob": {
    query: [],
    body: false,
    summary: "Stop a continuous web job for an app, or a deployment slot.",
  },
  "WebApps_ListDeployments": {
    query: [],
    body: false,
    summary: "List deployments for an app, or a deployment slot.",
  },
  "WebApps_GetDeployment": {
    query: [],
    body: false,
    summary: "Get a deployment by its ID for an app, or a deployment slot.",
  },
  "WebApps_CreateDeployment": {
    query: [],
    body: true,
    summary: "Create a deployment for an app, or a deployment slot.",
  },
  "WebApps_DeleteDeployment": {
    query: [],
    body: false,
    summary: "Delete a deployment by its ID for an app, or a deployment slot.",
  },
  "WebApps_ListDeploymentLog": {
    query: [],
    body: false,
    summary: "List deployment log for specific deployment for an app, or a deployment slot.",
  },
  "WebApps_DiscoverBackup": {
    query: [],
    body: true,
    summary: "Discovers an existing app backup that can be restored from a blob in Azure storage. Use this to get informa...",
  },
  "WebApps_ListDomainOwnershipIdentifiers": {
    query: [],
    body: false,
    summary: "Lists ownership identifiers for domain associated with web app.",
  },
  "WebApps_GetDomainOwnershipIdentifier": {
    query: [],
    body: false,
    summary: "Get domain ownership identifier for web app.",
  },
  "WebApps_CreateOrUpdateDomainOwnershipIdentifier": {
    query: [],
    body: true,
    summary: "Creates a domain ownership identifier for web app, or updates an existing ownership identifier.",
  },
  "WebApps_UpdateDomainOwnershipIdentifier": {
    query: [],
    body: true,
    summary: "Creates a domain ownership identifier for web app, or updates an existing ownership identifier.",
  },
  "WebApps_DeleteDomainOwnershipIdentifier": {
    query: [],
    body: false,
    summary: "Deletes a domain ownership identifier for a web app.",
  },
  "WebApps_GetMSDeployStatus": {
    query: [],
    body: false,
    summary: "Get the status of the last MSDeploy operation.",
  },
  "WebApps_CreateMSDeployOperation": {
    query: [],
    body: true,
    summary: "Invoke the MSDeploy web app extension.",
  },
  "WebApps_GetMSDeployLog": {
    query: [],
    body: false,
    summary: "Get the MSDeploy Log for the last MSDeploy operation.",
  },
  "WebApps_ListFunctions": {
    query: [],
    body: false,
    summary: "List the functions for a web site, or a deployment slot.",
  },
  "WebApps_GetFunctionsAdminToken": {
    query: [],
    body: false,
    summary: "Fetch a short lived token that can be exchanged for a master key.",
  },
  "WebApps_GetFunction": {
    query: [],
    body: false,
    summary: "Get function information by its ID for web site, or a deployment slot.",
  },
  "WebApps_CreateFunction": {
    query: [],
    body: true,
    summary: "Create function for web site, or a deployment slot.",
  },
  "WebApps_DeleteFunction": {
    query: [],
    body: false,
    summary: "Delete a function for web site, or a deployment slot.",
  },
  "WebApps_CreateOrUpdateFunctionSecret": {
    query: [],
    body: true,
    summary: "Add or update a function secret.",
  },
  "WebApps_DeleteFunctionSecret": {
    query: [],
    body: false,
    summary: "Delete a function secret.",
  },
  "WebApps_ListFunctionKeys": {
    query: [],
    body: false,
    summary: "Get function keys for a function in a web site, or a deployment slot.",
  },
  "WebApps_ListFunctionSecrets": {
    query: [],
    body: false,
    summary: "Get function secrets for a function in a web site, or a deployment slot.",
  },
  "WebApps_ListHostKeys": {
    query: [],
    body: false,
    summary: "Get host secrets for a function app.",
  },
  "WebApps_ListSyncStatus": {
    query: [],
    body: false,
    summary: "This is to allow calling via powershell and ARM template.",
  },
  "WebApps_SyncFunctions": {
    query: [],
    body: false,
    summary: "Syncs function trigger metadata to the management database",
  },
  "WebApps_CreateOrUpdateHostSecret": {
    query: [],
    body: true,
    summary: "Add or update a host level secret.",
  },
  "WebApps_DeleteHostSecret": {
    query: [],
    body: false,
    summary: "Delete a host level secret.",
  },
  "WebApps_ListHostNameBindings": {
    query: [],
    body: false,
    summary: "Get hostname bindings for an app or a deployment slot.",
  },
  "WebApps_GetHostNameBinding": {
    query: [],
    body: false,
    summary: "Get the named hostname binding for an app (or deployment slot, if specified).",
  },
  "WebApps_CreateOrUpdateHostNameBinding": {
    query: [],
    body: true,
    summary: "Creates a hostname binding for an app.",
  },
  "WebApps_DeleteHostNameBinding": {
    query: [],
    body: false,
    summary: "Deletes a hostname binding for an app.",
  },
  "WebApps_GetHybridConnection": {
    query: [],
    body: false,
    summary: "Retrieves a specific Service Bus Hybrid Connection used by this Web App.",
  },
  "WebApps_CreateOrUpdateHybridConnection": {
    query: [],
    body: true,
    summary: "Creates a new Hybrid Connection using a Service Bus relay.",
  },
  "WebApps_UpdateHybridConnection": {
    query: [],
    body: true,
    summary: "Creates a new Hybrid Connection using a Service Bus relay.",
  },
  "WebApps_DeleteHybridConnection": {
    query: [],
    body: false,
    summary: "Removes a Hybrid Connection from this site.",
  },
  "WebApps_ListHybridConnections": {
    query: [],
    body: false,
    summary: "Retrieves all Service Bus Hybrid Connections used by this Web App.",
  },
  "WebApps_ListRelayServiceConnections": {
    query: [],
    body: false,
    summary: "Gets hybrid connections configured for an app (or deployment slot, if specified).",
  },
  "WebApps_GetRelayServiceConnection": {
    query: [],
    body: false,
    summary: "Gets a hybrid connection configuration by its name.",
  },
  "WebApps_CreateOrUpdateRelayServiceConnection": {
    query: [],
    body: true,
    summary: "Creates a new hybrid connection configuration (PUT), or updates an existing one (PATCH).",
  },
  "WebApps_UpdateRelayServiceConnection": {
    query: [],
    body: true,
    summary: "Creates a new hybrid connection configuration (PUT), or updates an existing one (PATCH).",
  },
  "WebApps_DeleteRelayServiceConnection": {
    query: [],
    body: false,
    summary: "Deletes a relay service connection by its name.",
  },
  "WebApps_ListInstanceIdentifiers": {
    query: [],
    body: false,
    summary: "Gets all scale-out instances of an app.",
  },
  "WebApps_GetInstanceInfo": {
    query: [],
    body: false,
    summary: "Gets all scale-out instances of an app.",
  },
  "WebApps_GetInstanceMsDeployStatus": {
    query: [],
    body: false,
    summary: "Get the status of the last MSDeploy operation.",
  },
  "WebApps_CreateInstanceMSDeployOperation": {
    query: [],
    body: true,
    summary: "Invoke the MSDeploy web app extension.",
  },
  "WebApps_GetInstanceMSDeployLog": {
    query: [],
    body: false,
    summary: "Get the MSDeploy Log for the last MSDeploy operation.",
  },
  "WebApps_ListInstanceProcesses": {
    query: [],
    body: false,
    summary: "Get list of processes for a web site, or a deployment slot, or for a specific scaled-out instance in a web ...",
  },
  "WebApps_GetInstanceProcess": {
    query: [],
    body: false,
    summary: "Get process information by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_DeleteInstanceProcess": {
    query: [],
    body: false,
    summary: "Terminate a process by its ID for a web site, or a deployment slot, or specific scaled-out instance in a we...",
  },
  "WebApps_GetInstanceProcessDump": {
    query: [],
    body: false,
    summary: "Get a memory dump of a process by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_ListInstanceProcessModules": {
    query: [],
    body: false,
    summary: "List module information for a process by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_GetInstanceProcessModule": {
    query: [],
    body: false,
    summary: "Get process information by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_ListInstanceProcessThreads": {
    query: [],
    body: false,
    summary: "List the threads in a process by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_IsCloneable": {
    query: [],
    body: false,
    summary: "Shows whether an app can be cloned to another resource group or subscription.",
  },
  "WebApps_ListSiteBackups": {
    query: [],
    body: false,
    summary: "Gets existing backups of an app.",
  },
  "WebApps_ListSyncFunctionTriggers": {
    query: [],
    body: false,
    summary: "This is to allow calling via powershell and ARM template.",
  },
  "WebApps_MigrateStorage": {
    query: [["subscriptionName", "string"]],
    body: true,
    summary: "Restores a web app.",
  },
  "WebApps_MigrateMySql": {
    query: [],
    body: true,
    summary: "Migrates a local (in-app) MySql database to a remote MySql database.",
  },
  "WebApps_GetMigrateMySqlStatus": {
    query: [],
    body: false,
    summary: "Returns the status of MySql in app migration, if one is active, and whether or not MySql in app is enabled",
  },
  "WebApps_GetSwiftVirtualNetworkConnection": {
    query: [],
    body: false,
    summary: "Gets a Swift Virtual Network connection.",
  },
  "WebApps_CreateOrUpdateSwiftVirtualNetworkConnection": {
    query: [],
    body: true,
    summary: "Integrates this Web App with a Virtual Network. This requires that 1) \"swiftSupported\" is true when doing a...",
  },
  "WebApps_UpdateSwiftVirtualNetworkConnection": {
    query: [],
    body: true,
    summary: "Integrates this Web App with a Virtual Network. This requires that 1) \"swiftSupported\" is true when doing a...",
  },
  "WebApps_DeleteSwiftVirtualNetwork": {
    query: [],
    body: false,
    summary: "Deletes a Swift Virtual Network connection from an app (or deployment slot).",
  },
  "WebApps_ListNetworkFeatures": {
    query: [],
    body: false,
    summary: "Gets all network features used by the app (or deployment slot, if specified).",
  },
  "WebApps_GetNetworkTraceOperation": {
    query: [],
    body: false,
    summary: "Gets a named operation for a network trace capturing (or deployment slot, if specified).",
  },
  "WebApps_StartWebSiteNetworkTrace": {
    query: [["durationInSeconds", "number"], ["maxFrameLength", "number"], ["sasUrl", "string"]],
    body: false,
    summary: "Start capturing network packets for the site (To be deprecated).",
  },
  "WebApps_StartWebSiteNetworkTraceOperation": {
    query: [["durationInSeconds", "number"], ["maxFrameLength", "number"], ["sasUrl", "string"]],
    body: false,
    summary: "Start capturing network packets for the site.",
  },
  "WebApps_StopWebSiteNetworkTrace": {
    query: [],
    body: false,
    summary: "Stop ongoing capturing network packets for the site.",
  },
  "WebApps_GetNetworkTraces": {
    query: [],
    body: false,
    summary: "Gets a named operation for a network trace capturing (or deployment slot, if specified).",
  },
  "WebApps_GetNetworkTraceOperationV2": {
    query: [],
    body: false,
    summary: "Gets a named operation for a network trace capturing (or deployment slot, if specified).",
  },
  "WebApps_GetNetworkTracesV2": {
    query: [],
    body: false,
    summary: "Gets a named operation for a network trace capturing (or deployment slot, if specified).",
  },
  "WebApps_GenerateNewSitePublishingPassword": {
    query: [],
    body: false,
    summary: "Generates a new publishing password for an app (or deployment slot, if specified).",
  },
  "WebApps_ListPerfMonCounters": {
    query: [["$filter", "string"]],
    body: false,
    summary: "Gets perfmon counters for web app.",
  },
  "WebApps_GetSitePhpErrorLogFlag": {
    query: [],
    body: false,
    summary: "Gets web app's event logs.",
  },
  "WebApps_ListPremierAddOns": {
    query: [],
    body: false,
    summary: "Gets the premier add-ons of an app.",
  },
  "WebApps_GetPremierAddOn": {
    query: [],
    body: false,
    summary: "Gets a named add-on of an app.",
  },
  "WebApps_AddPremierAddOn": {
    query: [],
    body: true,
    summary: "Updates a named add-on of an app.",
  },
  "WebApps_UpdatePremierAddOn": {
    query: [],
    body: true,
    summary: "Updates a named add-on of an app.",
  },
  "WebApps_DeletePremierAddOn": {
    query: [],
    body: false,
    summary: "Delete a premier add-on from an app.",
  },
  "WebApps_GetPrivateAccess": {
    query: [],
    body: false,
    summary: "Gets data around private site access enablement and authorized Virtual Networks that can access the site.",
  },
  "WebApps_PutPrivateAccessVnet": {
    query: [],
    body: true,
    summary: "Sets data around private site access enablement and authorized Virtual Networks that can access the site.",
  },
  "WebApps_ListProcesses": {
    query: [],
    body: false,
    summary: "Get list of processes for a web site, or a deployment slot, or for a specific scaled-out instance in a web ...",
  },
  "WebApps_GetProcess": {
    query: [],
    body: false,
    summary: "Get process information by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_DeleteProcess": {
    query: [],
    body: false,
    summary: "Terminate a process by its ID for a web site, or a deployment slot, or specific scaled-out instance in a we...",
  },
  "WebApps_GetProcessDump": {
    query: [],
    body: false,
    summary: "Get a memory dump of a process by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_ListProcessModules": {
    query: [],
    body: false,
    summary: "List module information for a process by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_GetProcessModule": {
    query: [],
    body: false,
    summary: "Get process information by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_ListProcessThreads": {
    query: [],
    body: false,
    summary: "List the threads in a process by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_ListPublicCertificates": {
    query: [],
    body: false,
    summary: "Get public certificates for an app or a deployment slot.",
  },
  "WebApps_GetPublicCertificate": {
    query: [],
    body: false,
    summary: "Get the named public certificate for an app (or deployment slot, if specified).",
  },
  "WebApps_CreateOrUpdatePublicCertificate": {
    query: [],
    body: true,
    summary: "Creates a hostname binding for an app.",
  },
  "WebApps_DeletePublicCertificate": {
    query: [],
    body: false,
    summary: "Deletes a hostname binding for an app.",
  },
  "WebApps_ListPublishingProfileXmlWithSecrets": {
    query: [],
    body: true,
    summary: "Gets the publishing profile for an app (or deployment slot, if specified).",
  },
  "WebApps_ResetProductionSlotConfig": {
    query: [],
    body: false,
    summary: "Resets the configuration settings of the current slot if they were previously modified by calling the API w...",
  },
  "WebApps_Restart": {
    query: [["softRestart", "boolean"], ["synchronous", "boolean"]],
    body: false,
    summary: "Restarts an app (or deployment slot, if specified).",
  },
  "WebApps_RestoreFromBackupBlob": {
    query: [],
    body: true,
    summary: "Restores an app from a backup blob in Azure Storage.",
  },
  "WebApps_RestoreFromDeletedApp": {
    query: [],
    body: true,
    summary: "Restores a deleted web app to this web app.",
  },
  "WebApps_RestoreSnapshot": {
    query: [],
    body: true,
    summary: "Restores a web app from a snapshot.",
  },
  "WebApps_ListSiteExtensions": {
    query: [],
    body: false,
    summary: "Get list of siteextensions for a web site, or a deployment slot.",
  },
  "WebApps_GetSiteExtension": {
    query: [],
    body: false,
    summary: "Get site extension information by its ID for a web site, or a deployment slot.",
  },
  "WebApps_InstallSiteExtension": {
    query: [],
    body: false,
    summary: "Install site extension on a web site, or a deployment slot.",
  },
  "WebApps_DeleteSiteExtension": {
    query: [],
    body: false,
    summary: "Remove a site extension from a web site, or a deployment slot.",
  },
  "WebApps_CopyProductionSlot": {
    query: [],
    body: true,
    summary: "Copies a deployment slot to another deployment slot of an app.",
  },
  "WebApps_ListSlots": {
    query: [],
    body: false,
    summary: "Gets an app's deployment slots.",
  },
  "WebApps_GetSlot": {
    query: [],
    body: false,
    summary: "Gets the details of a web, mobile, or API app.",
  },
  "WebApps_CreateOrUpdateSlot": {
    query: [],
    body: true,
    summary: "Creates a new web, mobile, or API app in an existing resource group, or updates an existing app.",
  },
  "WebApps_UpdateSlot": {
    query: [],
    body: true,
    summary: "Creates a new web, mobile, or API app in an existing resource group, or updates an existing app.",
  },
  "WebApps_DeleteSlot": {
    query: [["deleteMetrics", "boolean"], ["deleteEmptyServerFarm", "boolean"]],
    body: false,
    summary: "Deletes a web, mobile, or API app, or one of the deployment slots.",
  },
  "WebApps_AnalyzeCustomHostnameSlot": {
    query: [["hostName", "string"]],
    body: false,
    summary: "Analyze a custom hostname.",
  },
  "WebApps_ApplySlotConfigurationSlot": {
    query: [],
    body: true,
    summary: "Applies the configuration settings from the target slot onto the current slot.",
  },
  "WebApps_BackupSlot": {
    query: [],
    body: true,
    summary: "Creates a backup of an app.",
  },
  "WebApps_ListBackupsSlot": {
    query: [],
    body: false,
    summary: "Gets existing backups of an app.",
  },
  "WebApps_GetBackupStatusSlot": {
    query: [],
    body: false,
    summary: "Gets a backup of an app by its ID.",
  },
  "WebApps_DeleteBackupSlot": {
    query: [],
    body: false,
    summary: "Deletes a backup of an app by its ID.",
  },
  "WebApps_ListBackupStatusSecretsSlot": {
    query: [],
    body: true,
    summary: "Gets status of a web app backup that may be in progress, including secrets associated with the backup, such...",
  },
  "WebApps_RestoreSlot": {
    query: [],
    body: true,
    summary: "Restores a specific backup to another app (or deployment slot, if specified).",
  },
  "WebApps_ListConfigurationsSlot": {
    query: [],
    body: false,
    summary: "List the configurations of an app",
  },
  "WebApps_UpdateApplicationSettingsSlot": {
    query: [],
    body: true,
    summary: "Replaces the application settings of an app.",
  },
  "WebApps_ListApplicationSettingsSlot": {
    query: [],
    body: false,
    summary: "Gets the application settings of an app.",
  },
  "WebApps_UpdateAuthSettingsSlot": {
    query: [],
    body: true,
    summary: "Updates the Authentication / Authorization settings associated with web app.",
  },
  "WebApps_GetAuthSettingsSlot": {
    query: [],
    body: false,
    summary: "Gets the Authentication/Authorization settings of an app.",
  },
  "WebApps_UpdateAzureStorageAccountsSlot": {
    query: [],
    body: true,
    summary: "Updates the Azure storage account configurations of an app.",
  },
  "WebApps_ListAzureStorageAccountsSlot": {
    query: [],
    body: false,
    summary: "Gets the Azure storage account configurations of an app.",
  },
  "WebApps_UpdateBackupConfigurationSlot": {
    query: [],
    body: true,
    summary: "Updates the backup configuration of an app.",
  },
  "WebApps_DeleteBackupConfigurationSlot": {
    query: [],
    body: false,
    summary: "Deletes the backup configuration of an app.",
  },
  "WebApps_GetBackupConfigurationSlot": {
    query: [],
    body: false,
    summary: "Gets the backup configuration of an app.",
  },
  "WebApps_UpdateConnectionStringsSlot": {
    query: [],
    body: true,
    summary: "Replaces the connection strings of an app.",
  },
  "WebApps_ListConnectionStringsSlot": {
    query: [],
    body: false,
    summary: "Gets the connection strings of an app.",
  },
  "WebApps_GetDiagnosticLogsConfigurationSlot": {
    query: [],
    body: false,
    summary: "Gets the logging configuration of an app.",
  },
  "WebApps_UpdateDiagnosticLogsConfigSlot": {
    query: [],
    body: true,
    summary: "Updates the logging configuration of an app.",
  },
  "WebApps_UpdateMetadataSlot": {
    query: [],
    body: true,
    summary: "Replaces the metadata of an app.",
  },
  "WebApps_ListMetadataSlot": {
    query: [],
    body: false,
    summary: "Gets the metadata of an app.",
  },
  "WebApps_ListPublishingCredentialsSlot": {
    query: [],
    body: false,
    summary: "Gets the Git/FTP publishing credentials of an app.",
  },
  "WebApps_UpdateSitePushSettingsSlot": {
    query: [],
    body: true,
    summary: "Updates the Push settings associated with web app.",
  },
  "WebApps_ListSitePushSettingsSlot": {
    query: [],
    body: false,
    summary: "Gets the Push settings associated with web app.",
  },
  "WebApps_GetConfigurationSlot": {
    query: [],
    body: false,
    summary: "Gets the configuration of an app, such as platform version and bitness, default documents, virtual applicat...",
  },
  "WebApps_CreateOrUpdateConfigurationSlot": {
    query: [],
    body: true,
    summary: "Updates the configuration of an app.",
  },
  "WebApps_UpdateConfigurationSlot": {
    query: [],
    body: true,
    summary: "Updates the configuration of an app.",
  },
  "WebApps_ListConfigurationSnapshotInfoSlot": {
    query: [],
    body: false,
    summary: "Gets a list of web app configuration snapshots identifiers. Each element of the list contains a timestamp a...",
  },
  "WebApps_GetConfigurationSnapshotSlot": {
    query: [],
    body: false,
    summary: "Gets a snapshot of the configuration of an app at a previous point in time.",
  },
  "WebApps_RecoverSiteConfigurationSnapshotSlot": {
    query: [],
    body: false,
    summary: "Reverts the configuration of an app to a previous snapshot.",
  },
  "WebApps_GetWebSiteContainerLogsSlot": {
    query: [],
    body: false,
    summary: "Gets the last lines of docker logs for the given site",
  },
  "WebApps_GetContainerLogsZipSlot": {
    query: [],
    body: false,
    summary: "Gets the ZIP archived docker log files for the given site",
  },
  "WebApps_ListContinuousWebJobsSlot": {
    query: [],
    body: false,
    summary: "List continuous web jobs for an app, or a deployment slot.",
  },
  "WebApps_GetContinuousWebJobSlot": {
    query: [],
    body: false,
    summary: "Gets a continuous web job by its ID for an app, or a deployment slot.",
  },
  "WebApps_DeleteContinuousWebJobSlot": {
    query: [],
    body: false,
    summary: "Delete a continuous web job by its ID for an app, or a deployment slot.",
  },
  "WebApps_StartContinuousWebJobSlot": {
    query: [],
    body: false,
    summary: "Start a continuous web job for an app, or a deployment slot.",
  },
  "WebApps_StopContinuousWebJobSlot": {
    query: [],
    body: false,
    summary: "Stop a continuous web job for an app, or a deployment slot.",
  },
  "WebApps_ListDeploymentsSlot": {
    query: [],
    body: false,
    summary: "List deployments for an app, or a deployment slot.",
  },
  "WebApps_GetDeploymentSlot": {
    query: [],
    body: false,
    summary: "Get a deployment by its ID for an app, or a deployment slot.",
  },
  "WebApps_CreateDeploymentSlot": {
    query: [],
    body: true,
    summary: "Create a deployment for an app, or a deployment slot.",
  },
  "WebApps_DeleteDeploymentSlot": {
    query: [],
    body: false,
    summary: "Delete a deployment by its ID for an app, or a deployment slot.",
  },
  "WebApps_ListDeploymentLogSlot": {
    query: [],
    body: false,
    summary: "List deployment log for specific deployment for an app, or a deployment slot.",
  },
  "WebApps_DiscoverBackupSlot": {
    query: [],
    body: true,
    summary: "Discovers an existing app backup that can be restored from a blob in Azure storage. Use this to get informa...",
  },
  "WebApps_ListDomainOwnershipIdentifiersSlot": {
    query: [],
    body: false,
    summary: "Lists ownership identifiers for domain associated with web app.",
  },
  "WebApps_GetDomainOwnershipIdentifierSlot": {
    query: [],
    body: false,
    summary: "Get domain ownership identifier for web app.",
  },
  "WebApps_CreateOrUpdateDomainOwnershipIdentifierSlot": {
    query: [],
    body: true,
    summary: "Creates a domain ownership identifier for web app, or updates an existing ownership identifier.",
  },
  "WebApps_UpdateDomainOwnershipIdentifierSlot": {
    query: [],
    body: true,
    summary: "Creates a domain ownership identifier for web app, or updates an existing ownership identifier.",
  },
  "WebApps_DeleteDomainOwnershipIdentifierSlot": {
    query: [],
    body: false,
    summary: "Deletes a domain ownership identifier for a web app.",
  },
  "WebApps_GetMSDeployStatusSlot": {
    query: [],
    body: false,
    summary: "Get the status of the last MSDeploy operation.",
  },
  "WebApps_CreateMSDeployOperationSlot": {
    query: [],
    body: true,
    summary: "Invoke the MSDeploy web app extension.",
  },
  "WebApps_GetMSDeployLogSlot": {
    query: [],
    body: false,
    summary: "Get the MSDeploy Log for the last MSDeploy operation.",
  },
  "WebApps_ListInstanceFunctionsSlot": {
    query: [],
    body: false,
    summary: "List the functions for a web site, or a deployment slot.",
  },
  "WebApps_GetFunctionsAdminTokenSlot": {
    query: [],
    body: false,
    summary: "Fetch a short lived token that can be exchanged for a master key.",
  },
  "WebApps_GetInstanceFunctionSlot": {
    query: [],
    body: false,
    summary: "Get function information by its ID for web site, or a deployment slot.",
  },
  "WebApps_CreateInstanceFunctionSlot": {
    query: [],
    body: true,
    summary: "Create function for web site, or a deployment slot.",
  },
  "WebApps_DeleteInstanceFunctionSlot": {
    query: [],
    body: false,
    summary: "Delete a function for web site, or a deployment slot.",
  },
  "WebApps_CreateOrUpdateFunctionSecretSlot": {
    query: [],
    body: true,
    summary: "Add or update a function secret.",
  },
  "WebApps_DeleteFunctionSecretSlot": {
    query: [],
    body: false,
    summary: "Delete a function secret.",
  },
  "WebApps_ListFunctionKeysSlot": {
    query: [],
    body: false,
    summary: "Get function keys for a function in a web site, or a deployment slot.",
  },
  "WebApps_ListFunctionSecretsSlot": {
    query: [],
    body: false,
    summary: "Get function secrets for a function in a web site, or a deployment slot.",
  },
  "WebApps_ListHostKeysSlot": {
    query: [],
    body: false,
    summary: "Get host secrets for a function app.",
  },
  "WebApps_ListSyncStatusSlot": {
    query: [],
    body: false,
    summary: "This is to allow calling via powershell and ARM template.",
  },
  "WebApps_SyncFunctionsSlot": {
    query: [],
    body: false,
    summary: "Syncs function trigger metadata to the management database",
  },
  "WebApps_CreateOrUpdateHostSecretSlot": {
    query: [],
    body: true,
    summary: "Add or update a host level secret.",
  },
  "WebApps_DeleteHostSecretSlot": {
    query: [],
    body: false,
    summary: "Delete a host level secret.",
  },
  "WebApps_ListHostNameBindingsSlot": {
    query: [],
    body: false,
    summary: "Get hostname bindings for an app or a deployment slot.",
  },
  "WebApps_GetHostNameBindingSlot": {
    query: [],
    body: false,
    summary: "Get the named hostname binding for an app (or deployment slot, if specified).",
  },
  "WebApps_CreateOrUpdateHostNameBindingSlot": {
    query: [],
    body: true,
    summary: "Creates a hostname binding for an app.",
  },
  "WebApps_DeleteHostNameBindingSlot": {
    query: [],
    body: false,
    summary: "Deletes a hostname binding for an app.",
  },
  "WebApps_GetHybridConnectionSlot": {
    query: [],
    body: false,
    summary: "Retrieves a specific Service Bus Hybrid Connection used by this Web App.",
  },
  "WebApps_CreateOrUpdateHybridConnectionSlot": {
    query: [],
    body: true,
    summary: "Creates a new Hybrid Connection using a Service Bus relay.",
  },
  "WebApps_UpdateHybridConnectionSlot": {
    query: [],
    body: true,
    summary: "Creates a new Hybrid Connection using a Service Bus relay.",
  },
  "WebApps_DeleteHybridConnectionSlot": {
    query: [],
    body: false,
    summary: "Removes a Hybrid Connection from this site.",
  },
  "WebApps_ListHybridConnectionsSlot": {
    query: [],
    body: false,
    summary: "Retrieves all Service Bus Hybrid Connections used by this Web App.",
  },
  "WebApps_ListRelayServiceConnectionsSlot": {
    query: [],
    body: false,
    summary: "Gets hybrid connections configured for an app (or deployment slot, if specified).",
  },
  "WebApps_GetRelayServiceConnectionSlot": {
    query: [],
    body: false,
    summary: "Gets a hybrid connection configuration by its name.",
  },
  "WebApps_CreateOrUpdateRelayServiceConnectionSlot": {
    query: [],
    body: true,
    summary: "Creates a new hybrid connection configuration (PUT), or updates an existing one (PATCH).",
  },
  "WebApps_UpdateRelayServiceConnectionSlot": {
    query: [],
    body: true,
    summary: "Creates a new hybrid connection configuration (PUT), or updates an existing one (PATCH).",
  },
  "WebApps_DeleteRelayServiceConnectionSlot": {
    query: [],
    body: false,
    summary: "Deletes a relay service connection by its name.",
  },
  "WebApps_ListInstanceIdentifiersSlot": {
    query: [],
    body: false,
    summary: "Gets all scale-out instances of an app.",
  },
  "WebApps_GetInstanceInfoSlot": {
    query: [],
    body: false,
    summary: "Gets all scale-out instances of an app.",
  },
  "WebApps_GetInstanceMsDeployStatusSlot": {
    query: [],
    body: false,
    summary: "Get the status of the last MSDeploy operation.",
  },
  "WebApps_CreateInstanceMSDeployOperationSlot": {
    query: [],
    body: true,
    summary: "Invoke the MSDeploy web app extension.",
  },
  "WebApps_GetInstanceMSDeployLogSlot": {
    query: [],
    body: false,
    summary: "Get the MSDeploy Log for the last MSDeploy operation.",
  },
  "WebApps_ListInstanceProcessesSlot": {
    query: [],
    body: false,
    summary: "Get list of processes for a web site, or a deployment slot, or for a specific scaled-out instance in a web ...",
  },
  "WebApps_GetInstanceProcessSlot": {
    query: [],
    body: false,
    summary: "Get process information by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_DeleteInstanceProcessSlot": {
    query: [],
    body: false,
    summary: "Terminate a process by its ID for a web site, or a deployment slot, or specific scaled-out instance in a we...",
  },
  "WebApps_GetInstanceProcessDumpSlot": {
    query: [],
    body: false,
    summary: "Get a memory dump of a process by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_ListInstanceProcessModulesSlot": {
    query: [],
    body: false,
    summary: "List module information for a process by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_GetInstanceProcessModuleSlot": {
    query: [],
    body: false,
    summary: "Get process information by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_ListInstanceProcessThreadsSlot": {
    query: [],
    body: false,
    summary: "List the threads in a process by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_IsCloneableSlot": {
    query: [],
    body: false,
    summary: "Shows whether an app can be cloned to another resource group or subscription.",
  },
  "WebApps_ListSiteBackupsSlot": {
    query: [],
    body: false,
    summary: "Gets existing backups of an app.",
  },
  "WebApps_ListSyncFunctionTriggersSlot": {
    query: [],
    body: false,
    summary: "This is to allow calling via powershell and ARM template.",
  },
  "WebApps_GetMigrateMySqlStatusSlot": {
    query: [],
    body: false,
    summary: "Returns the status of MySql in app migration, if one is active, and whether or not MySql in app is enabled",
  },
  "WebApps_GetSwiftVirtualNetworkConnectionSlot": {
    query: [],
    body: false,
    summary: "Gets a Swift Virtual Network connection.",
  },
  "WebApps_CreateOrUpdateSwiftVirtualNetworkConnectionSlot": {
    query: [],
    body: true,
    summary: "Integrates this Web App with a Virtual Network. This requires that 1) \"swiftSupported\" is true when doing a...",
  },
  "WebApps_UpdateSwiftVirtualNetworkConnectionSlot": {
    query: [],
    body: true,
    summary: "Integrates this Web App with a Virtual Network. This requires that 1) \"swiftSupported\" is true when doing a...",
  },
  "WebApps_DeleteSwiftVirtualNetworkSlot": {
    query: [],
    body: false,
    summary: "Deletes a Swift Virtual Network connection from an app (or deployment slot).",
  },
  "WebApps_ListNetworkFeaturesSlot": {
    query: [],
    body: false,
    summary: "Gets all network features used by the app (or deployment slot, if specified).",
  },
  "WebApps_GetNetworkTraceOperationSlot": {
    query: [],
    body: false,
    summary: "Gets a named operation for a network trace capturing (or deployment slot, if specified).",
  },
  "WebApps_StartWebSiteNetworkTraceSlot": {
    query: [["durationInSeconds", "number"], ["maxFrameLength", "number"], ["sasUrl", "string"]],
    body: false,
    summary: "Start capturing network packets for the site (To be deprecated).",
  },
  "WebApps_StartWebSiteNetworkTraceOperationSlot": {
    query: [["durationInSeconds", "number"], ["maxFrameLength", "number"], ["sasUrl", "string"]],
    body: false,
    summary: "Start capturing network packets for the site.",
  },
  "WebApps_StopWebSiteNetworkTraceSlot": {
    query: [],
    body: false,
    summary: "Stop ongoing capturing network packets for the site.",
  },
  "WebApps_GetNetworkTracesSlot": {
    query: [],
    body: false,
    summary: "Gets a named operation for a network trace capturing (or deployment slot, if specified).",
  },
  "WebApps_GetNetworkTraceOperationSlotV2": {
    query: [],
    body: false,
    summary: "Gets a named operation for a network trace capturing (or deployment slot, if specified).",
  },
  "WebApps_GetNetworkTracesSlotV2": {
    query: [],
    body: false,
    summary: "Gets a named operation for a network trace capturing (or deployment slot, if specified).",
  },
  "WebApps_GenerateNewSitePublishingPasswordSlot": {
    query: [],
    body: false,
    summary: "Generates a new publishing password for an app (or deployment slot, if specified).",
  },
  "WebApps_ListPerfMonCountersSlot": {
    query: [["$filter", "string"]],
    body: false,
    summary: "Gets perfmon counters for web app.",
  },
  "WebApps_GetSitePhpErrorLogFlagSlot": {
    query: [],
    body: false,
    summary: "Gets web app's event logs.",
  },
  "WebApps_ListPremierAddOnsSlot": {
    query: [],
    body: false,
    summary: "Gets the premier add-ons of an app.",
  },
  "WebApps_GetPremierAddOnSlot": {
    query: [],
    body: false,
    summary: "Gets a named add-on of an app.",
  },
  "WebApps_AddPremierAddOnSlot": {
    query: [],
    body: true,
    summary: "Updates a named add-on of an app.",
  },
  "WebApps_UpdatePremierAddOnSlot": {
    query: [],
    body: true,
    summary: "Updates a named add-on of an app.",
  },
  "WebApps_DeletePremierAddOnSlot": {
    query: [],
    body: false,
    summary: "Delete a premier add-on from an app.",
  },
  "WebApps_GetPrivateAccessSlot": {
    query: [],
    body: false,
    summary: "Gets data around private site access enablement and authorized Virtual Networks that can access the site.",
  },
  "WebApps_PutPrivateAccessVnetSlot": {
    query: [],
    body: true,
    summary: "Sets data around private site access enablement and authorized Virtual Networks that can access the site.",
  },
  "WebApps_ListProcessesSlot": {
    query: [],
    body: false,
    summary: "Get list of processes for a web site, or a deployment slot, or for a specific scaled-out instance in a web ...",
  },
  "WebApps_GetProcessSlot": {
    query: [],
    body: false,
    summary: "Get process information by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_DeleteProcessSlot": {
    query: [],
    body: false,
    summary: "Terminate a process by its ID for a web site, or a deployment slot, or specific scaled-out instance in a we...",
  },
  "WebApps_GetProcessDumpSlot": {
    query: [],
    body: false,
    summary: "Get a memory dump of a process by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_ListProcessModulesSlot": {
    query: [],
    body: false,
    summary: "List module information for a process by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_GetProcessModuleSlot": {
    query: [],
    body: false,
    summary: "Get process information by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_ListProcessThreadsSlot": {
    query: [],
    body: false,
    summary: "List the threads in a process by its ID for a specific scaled-out instance in a web site.",
  },
  "WebApps_ListPublicCertificatesSlot": {
    query: [],
    body: false,
    summary: "Get public certificates for an app or a deployment slot.",
  },
  "WebApps_GetPublicCertificateSlot": {
    query: [],
    body: false,
    summary: "Get the named public certificate for an app (or deployment slot, if specified).",
  },
  "WebApps_CreateOrUpdatePublicCertificateSlot": {
    query: [],
    body: true,
    summary: "Creates a hostname binding for an app.",
  },
  "WebApps_DeletePublicCertificateSlot": {
    query: [],
    body: false,
    summary: "Deletes a hostname binding for an app.",
  },
  "WebApps_ListPublishingProfileXmlWithSecretsSlot": {
    query: [],
    body: true,
    summary: "Gets the publishing profile for an app (or deployment slot, if specified).",
  },
  "WebApps_ResetSlotConfigurationSlot": {
    query: [],
    body: false,
    summary: "Resets the configuration settings of the current slot if they were previously modified by calling the API w...",
  },
  "WebApps_RestartSlot": {
    query: [["softRestart", "boolean"], ["synchronous", "boolean"]],
    body: false,
    summary: "Restarts an app (or deployment slot, if specified).",
  },
  "WebApps_RestoreFromBackupBlobSlot": {
    query: [],
    body: true,
    summary: "Restores an app from a backup blob in Azure Storage.",
  },
  "WebApps_RestoreFromDeletedAppSlot": {
    query: [],
    body: true,
    summary: "Restores a deleted web app to this web app.",
  },
  "WebApps_RestoreSnapshotSlot": {
    query: [],
    body: true,
    summary: "Restores a web app from a snapshot.",
  },
  "WebApps_ListSiteExtensionsSlot": {
    query: [],
    body: false,
    summary: "Get list of siteextensions for a web site, or a deployment slot.",
  },
  "WebApps_GetSiteExtensionSlot": {
    query: [],
    body: false,
    summary: "Get site extension information by its ID for a web site, or a deployment slot.",
  },
  "WebApps_InstallSiteExtensionSlot": {
    query: [],
    body: false,
    summary: "Install site extension on a web site, or a deployment slot.",
  },
  "WebApps_DeleteSiteExtensionSlot": {
    query: [],
    body: false,
    summary: "Remove a site extension from a web site, or a deployment slot.",
  },
  "WebApps_CopySlotSlot": {
    query: [],
    body: true,
    summary: "Copies a deployment slot to another deployment slot of an app.",
  },
  "WebApps_ListSlotDifferencesSlot": {
    query: [],
    body: true,
    summary: "Get the difference in configuration settings between two web app slots.",
  },
  "WebApps_SwapSlotSlot": {
    query: [],
    body: true,
    summary: "Swaps two deployment slots of an app.",
  },
  "WebApps_ListSnapshotsSlot": {
    query: [],
    body: false,
    summary: "Returns all Snapshots to the user.",
  },
  "WebApps_ListSnapshotsFromDRSecondarySlot": {
    query: [],
    body: false,
    summary: "Returns all Snapshots to the user from DRSecondary endpoint.",
  },
  "WebApps_GetSourceControlSlot": {
    query: [],
    body: false,
    summary: "Gets the source control configuration of an app.",
  },
  "WebApps_CreateOrUpdateSourceControlSlot": {
    query: [],
    body: true,
    summary: "Updates the source control configuration of an app.",
  },
  "WebApps_UpdateSourceControlSlot": {
    query: [],
    body: true,
    summary: "Updates the source control configuration of an app.",
  },
  "WebApps_DeleteSourceControlSlot": {
    query: [],
    body: false,
    summary: "Deletes the source control configuration of an app.",
  },
  "WebApps_StartSlot": {
    query: [],
    body: false,
    summary: "Starts an app (or deployment slot, if specified).",
  },
  "WebApps_StartNetworkTraceSlot": {
    query: [["durationInSeconds", "number"], ["maxFrameLength", "number"], ["sasUrl", "string"]],
    body: false,
    summary: "Start capturing network packets for the site.",
  },
  "WebApps_StopSlot": {
    query: [],
    body: false,
    summary: "Stops an app (or deployment slot, if specified).",
  },
  "WebApps_StopNetworkTraceSlot": {
    query: [],
    body: false,
    summary: "Stop ongoing capturing network packets for the site.",
  },
  "WebApps_SyncRepositorySlot": {
    query: [],
    body: false,
    summary: "Sync web app repository.",
  },
  "WebApps_SyncFunctionTriggersSlot": {
    query: [],
    body: false,
    summary: "Syncs function trigger metadata to the management database",
  },
  "WebApps_ListTriggeredWebJobsSlot": {
    query: [],
    body: false,
    summary: "List triggered web jobs for an app, or a deployment slot.",
  },
  "WebApps_GetTriggeredWebJobSlot": {
    query: [],
    body: false,
    summary: "Gets a triggered web job by its ID for an app, or a deployment slot.",
  },
  "WebApps_DeleteTriggeredWebJobSlot": {
    query: [],
    body: false,
    summary: "Delete a triggered web job by its ID for an app, or a deployment slot.",
  },
  "WebApps_ListTriggeredWebJobHistorySlot": {
    query: [],
    body: false,
    summary: "List a triggered web job's history for an app, or a deployment slot.",
  },
  "WebApps_GetTriggeredWebJobHistorySlot": {
    query: [],
    body: false,
    summary: "Gets a triggered web job's history by its ID for an app, , or a deployment slot.",
  },
  "WebApps_RunTriggeredWebJobSlot": {
    query: [],
    body: false,
    summary: "Run a triggered web job for an app, or a deployment slot.",
  },
  "WebApps_ListUsagesSlot": {
    query: [["$filter", "string"]],
    body: false,
    summary: "Gets the quota usage information of an app (or deployment slot, if specified).",
  },
  "WebApps_ListVnetConnectionsSlot": {
    query: [],
    body: false,
    summary: "Gets the virtual networks the app (or deployment slot) is connected to.",
  },
  "WebApps_GetVnetConnectionSlot": {
    query: [],
    body: false,
    summary: "Gets a virtual network the app (or deployment slot) is connected to by name.",
  },
  "WebApps_CreateOrUpdateVnetConnectionSlot": {
    query: [],
    body: true,
    summary: "Adds a Virtual Network connection to an app or slot (PUT) or updates the connection properties (PATCH).",
  },
  "WebApps_UpdateVnetConnectionSlot": {
    query: [],
    body: true,
    summary: "Adds a Virtual Network connection to an app or slot (PUT) or updates the connection properties (PATCH).",
  },
  "WebApps_DeleteVnetConnectionSlot": {
    query: [],
    body: false,
    summary: "Deletes a connection from an app (or deployment slot to a named virtual network.",
  },
  "WebApps_GetVnetConnectionGatewaySlot": {
    query: [],
    body: false,
    summary: "Gets an app's Virtual Network gateway.",
  },
  "WebApps_CreateOrUpdateVnetConnectionGatewaySlot": {
    query: [],
    body: true,
    summary: "Adds a gateway to a connected Virtual Network (PUT) or updates it (PATCH).",
  },
  "WebApps_UpdateVnetConnectionGatewaySlot": {
    query: [],
    body: true,
    summary: "Adds a gateway to a connected Virtual Network (PUT) or updates it (PATCH).",
  },
  "WebApps_ListWebJobsSlot": {
    query: [],
    body: false,
    summary: "List webjobs for an app, or a deployment slot.",
  },
  "WebApps_GetWebJobSlot": {
    query: [],
    body: false,
    summary: "Get webjob information for an app, or a deployment slot.",
  },
  "WebApps_ListSlotDifferencesFromProduction": {
    query: [],
    body: true,
    summary: "Get the difference in configuration settings between two web app slots.",
  },
  "WebApps_SwapSlotWithProduction": {
    query: [],
    body: true,
    summary: "Swaps two deployment slots of an app.",
  },
  "WebApps_ListSnapshots": {
    query: [],
    body: false,
    summary: "Returns all Snapshots to the user.",
  },
  "WebApps_ListSnapshotsFromDRSecondary": {
    query: [],
    body: false,
    summary: "Returns all Snapshots to the user from DRSecondary endpoint.",
  },
  "WebApps_GetSourceControl": {
    query: [],
    body: false,
    summary: "Gets the source control configuration of an app.",
  },
  "WebApps_CreateOrUpdateSourceControl": {
    query: [],
    body: true,
    summary: "Updates the source control configuration of an app.",
  },
  "WebApps_UpdateSourceControl": {
    query: [],
    body: true,
    summary: "Updates the source control configuration of an app.",
  },
  "WebApps_DeleteSourceControl": {
    query: [],
    body: false,
    summary: "Deletes the source control configuration of an app.",
  },
  "WebApps_Start": {
    query: [],
    body: false,
    summary: "Starts an app (or deployment slot, if specified).",
  },
  "WebApps_StartNetworkTrace": {
    query: [["durationInSeconds", "number"], ["maxFrameLength", "number"], ["sasUrl", "string"]],
    body: false,
    summary: "Start capturing network packets for the site.",
  },
  "WebApps_Stop": {
    query: [],
    body: false,
    summary: "Stops an app (or deployment slot, if specified).",
  },
  "WebApps_StopNetworkTrace": {
    query: [],
    body: false,
    summary: "Stop ongoing capturing network packets for the site.",
  },
  "WebApps_SyncRepository": {
    query: [],
    body: false,
    summary: "Sync web app repository.",
  },
  "WebApps_SyncFunctionTriggers": {
    query: [],
    body: false,
    summary: "Syncs function trigger metadata to the management database",
  },
  "WebApps_ListTriggeredWebJobs": {
    query: [],
    body: false,
    summary: "List triggered web jobs for an app, or a deployment slot.",
  },
  "WebApps_GetTriggeredWebJob": {
    query: [],
    body: false,
    summary: "Gets a triggered web job by its ID for an app, or a deployment slot.",
  },
  "WebApps_DeleteTriggeredWebJob": {
    query: [],
    body: false,
    summary: "Delete a triggered web job by its ID for an app, or a deployment slot.",
  },
  "WebApps_ListTriggeredWebJobHistory": {
    query: [],
    body: false,
    summary: "List a triggered web job's history for an app, or a deployment slot.",
  },
  "WebApps_GetTriggeredWebJobHistory": {
    query: [],
    body: false,
    summary: "Gets a triggered web job's history by its ID for an app, , or a deployment slot.",
  },
  "WebApps_RunTriggeredWebJob": {
    query: [],
    body: false,
    summary: "Run a triggered web job for an app, or a deployment slot.",
  },
  "WebApps_ListUsages": {
    query: [["$filter", "string"]],
    body: false,
    summary: "Gets the quota usage information of an app (or deployment slot, if specified).",
  },
  "WebApps_ListVnetConnections": {
    query: [],
    body: false,
    summary: "Gets the virtual networks the app (or deployment slot) is connected to.",
  },
  "WebApps_GetVnetConnection": {
    query: [],
    body: false,
    summary: "Gets a virtual network the app (or deployment slot) is connected to by name.",
  },
  "WebApps_CreateOrUpdateVnetConnection": {
    query: [],
    body: true,
    summary: "Adds a Virtual Network connection to an app or slot (PUT) or updates the connection properties (PATCH).",
  },
  "WebApps_UpdateVnetConnection": {
    query: [],
    body: true,
    summary: "Adds a Virtual Network connection to an app or slot (PUT) or updates the connection properties (PATCH).",
  },
  "WebApps_DeleteVnetConnection": {
    query: [],
    body: false,
    summary: "Deletes a connection from an app (or deployment slot to a named virtual network.",
  },
  "WebApps_GetVnetConnectionGateway": {
    query: [],
    body: false,
    summary: "Gets an app's Virtual Network gateway.",
  },
  "WebApps_CreateOrUpdateVnetConnectionGateway": {
    query: [],
    body: true,
    summary: "Adds a gateway to a connected Virtual Network (PUT) or updates it (PATCH).",
  },
  "WebApps_UpdateVnetConnectionGateway": {
    query: [],
    body: true,
    summary: "Adds a gateway to a connected Virtual Network (PUT) or updates it (PATCH).",
  },
  "WebApps_ListWebJobs": {
    query: [],
    body: false,
    summary: "List webjobs for an app, or a deployment slot.",
  },
  "WebApps_GetWebJob": {
    query: [],
    body: false,
    summary: "Get webjob information for an app, or a deployment slot.",
  },
};
