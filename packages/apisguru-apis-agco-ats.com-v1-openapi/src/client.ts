/**
 * Zero-dependency TypeScript SDK for the AGCO API (`v1`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The AGCO API surface is large, so every operation is described declaratively
 * by {@link ROUTES} and dispatched through one generic, typed {@link OrchidClient.call}.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path parameter names of one route, in template order. */
export type RouteParams = readonly string[];

const ROUTES: Record<string, { method: string; path: string; params: RouteParams }> = {
  AftermarketServices_GetCerts: { method: "GET", path: "/api/v2/AftermarketServices/Certificates", params: [] },
  AftermarketServices_PutECU: {
    method: "PUT",
    path: "/api/v2/AftermarketServices/ECUs/{serialNumber}",
    params: ["serialNumber"],
  },
  AftermarketServices_GetEngineIQACodes: {
    method: "GET",
    path: "/api/v2/AftermarketServices/Engines/{serialNumber}/IQACodes",
    params: ["serialNumber"],
  },
  AftermarketServices_PutIQACodes: {
    method: "PUT",
    path: "/api/v2/AftermarketServices/Engines/{serialNumber}/IQACodes",
    params: ["serialNumber"],
  },
  AftermarketServices_GetProductionData: {
    method: "GET",
    path: "/api/v2/AftermarketServices/Engines/{serialNumber}/ProductionData",
    params: ["serialNumber"],
  },
  AftermarketServices_GetConnectionStatus: {
    method: "GET",
    path: "/api/v2/AftermarketServices/Hello",
    params: [],
  },
  AftermarketServices_GetUserStatus: {
    method: "GET",
    path: "/api/v2/AftermarketServices/UserStatuses",
    params: [],
  },
  AftermarketServices_UpdateUserStatus: {
    method: "PUT",
    path: "/api/v2/AftermarketServices/UserStatuses",
    params: [],
  },
  Authentication_PutManageTokens: {
    method: "PUT",
    path: "/api/v2/AuthenticatedUsers/{UserID}/Tokens",
    params: ["UserID"],
  },
  Authentication_Default: { method: "POST", path: "/api/v2/Authentication", params: [] },
  Authentication_IsAlive: { method: "GET", path: "/api/v2/Authentication/IsAlive", params: [] },
  Authentication_RequestPasswordReset: {
    method: "POST",
    path: "/api/v2/Authentication/RequestPasswordReset",
    params: [],
  },
  Authentication_ResetPasword: { method: "POST", path: "/api/v2/Authentication/ResetPasword", params: [] },
  AuthorizationCategories_Get: { method: "GET", path: "/api/v2/AuthorizationCategories", params: [] },
  AuthorizationCategories_Post: { method: "POST", path: "/api/v2/AuthorizationCategories", params: [] },
  AuthorizationCategories_GetUsers: {
    method: "GET",
    path: "/api/v2/AuthorizationCategories/Users",
    params: [],
  },
  AuthorizationCategories_Delete: { method: "DELETE", path: "/api/v2/AuthorizationCategories/{id}", params: ["id"] },
  AuthorizationCategories_Put: { method: "PUT", path: "/api/v2/AuthorizationCategories/{id}", params: ["id"] },
  AuthorizationCategories_RemoveUser: {
    method: "DELETE",
    path: "/api/v2/AuthorizationCategories/{id}/Users/{userID}",
    params: ["id", "userID"],
  },
  AuthorizationCategories_AddUser: {
    method: "POST",
    path: "/api/v2/AuthorizationCategories/{id}/Users/{userID}",
    params: ["id", "userID"],
  },
  AuthorizationCodeDefinitions_GetAuthorizationCodeDefinition: {
    method: "GET",
    path: "/api/v2/AuthorizationCodeDefinitions",
    params: [],
  },
  AuthorizationCodeDefinitions_PostAuthorizationCodeDefinition: {
    method: "POST",
    path: "/api/v2/AuthorizationCodeDefinitions",
    params: [],
  },
  AuthorizationCodeDefinitions_RemoveCategoryFromDefinition: {
    method: "DELETE",
    path: "/api/v2/AuthorizationCodeDefinitions/{ID}/Categories/{categoryID}",
    params: ["ID", "categoryID"],
  },
  AuthorizationCodeDefinitions_AddCategoryToDefinition: {
    method: "POST",
    path: "/api/v2/AuthorizationCodeDefinitions/{ID}/Categories/{categoryID}",
    params: ["ID", "categoryID"],
  },
  AuthorizationCodeDefinitions_DeleteAuthorizationCodeDefinition: {
    method: "DELETE",
    path: "/api/v2/AuthorizationCodeDefinitions/{id}",
    params: ["id"],
  },
  AuthorizationCodeDefinitions_GetById: {
    method: "GET",
    path: "/api/v2/AuthorizationCodeDefinitions/{id}",
    params: ["id"],
  },
  AuthorizationCodeDefinitions_PutAuthorizationCodeDefinition: {
    method: "PUT",
    path: "/api/v2/AuthorizationCodeDefinitions/{id}",
    params: ["id"],
  },
  AuthorizationCodes_GetAuthorizationCodes: { method: "GET", path: "/api/v2/AuthorizationCodes", params: [] },
  AuthorizationCodes_PostAuthorizationCode: { method: "POST", path: "/api/v2/AuthorizationCodes", params: [] },
  AuthorizationCodes_DeleteAuthorizationCode: {
    method: "DELETE",
    path: "/api/v2/AuthorizationCodes/{id}",
    params: ["id"],
  },
  AuthorizationCodes_GetAuthorizationCode: {
    method: "GET",
    path: "/api/v2/AuthorizationCodes/{id}",
    params: ["id"],
  },
  AuthorizationCodes_PutAuthorizationCode: {
    method: "PUT",
    path: "/api/v2/AuthorizationCodes/{id}",
    params: ["id"],
  },
  AuthorizationCodes_GetContactInformation: {
    method: "GET",
    path: "/api/v2/AuthorizationCodes/{id}/ContactInformation",
    params: ["id"],
  },
  AuthorizationCodes_ValidateAuthorizationCode: {
    method: "GET",
    path: "/api/v2/AuthorizationCodes/{id}/Validate",
    params: ["id"],
  },
  AuthorizationContactInformation_Get: {
    method: "GET",
    path: "/api/v2/AuthorizationContactInformation",
    params: [],
  },
  AuthorizationContactInformation_Post: {
    method: "POST",
    path: "/api/v2/AuthorizationContactInformation",
    params: [],
  },
  Brands_Brands: { method: "GET", path: "/api/v2/Brands", params: [] },
  Bundles_GetBundles: { method: "GET", path: "/api/v2/Bundles", params: [] },
  Bundles_PostBundle: { method: "POST", path: "/api/v2/Bundles", params: [] },
  Bundles_DeleteBundle: { method: "DELETE", path: "/api/v2/Bundles/{ID}", params: ["ID"] },
  Bundles_GetBundle: { method: "GET", path: "/api/v2/Bundles/{ID}", params: ["ID"] },
  Bundles_PutBundle: { method: "PUT", path: "/api/v2/Bundles/{ID}", params: ["ID"] },
  Clients_Get: { method: "GET", path: "/api/v2/Clients", params: [] },
  UpdateSystem_GetCachedFiles: {
    method: "GET",
    path: "/api/v2/Clients/{ClientID}/CachedFiles",
    params: ["ClientID"],
  },
  PackageReports_Default: {
    method: "GET",
    path: "/api/v2/Clients/{ClientID}/PackageReports",
    params: ["ClientID"],
  },
  PackageReports_Put: { method: "PUT", path: "/api/v2/Clients/{ClientID}/PackageReports", params: ["ClientID"] },
  PackageReports_Batch: {
    method: "PUT",
    path: "/api/v2/Clients/{ClientID}/PackageReports/Batch",
    params: ["ClientID"],
  },
  Clients_GetClient: { method: "GET", path: "/api/v2/Clients/{ID}", params: ["ID"] },
  Clients_Put: { method: "PUT", path: "/api/v2/Clients/{ID}", params: ["ID"] },
  Clients_GetAvailableSubscriptions: {
    method: "GET",
    path: "/api/v2/Clients/{ID}/AvailableUpdateGroupSubscriptions",
    params: ["ID"],
  },
  Clients_GetSubscriptions: {
    method: "GET",
    path: "/api/v2/Clients/{ID}/UpdateGroupSubscriptions",
    params: ["ID"],
  },
  ContentDefinitions_PutContentDefinitionAttributes: {
    method: "PUT",
    path: "/api/v2/ContentDefinitionAttributes/Batch",
    params: [],
  },
  ContentDefinitions_DeleteContentDefinitionAttribute: {
    method: "DELETE",
    path: "/api/v2/ContentDefinitionAttributes/{contentDefinitionAttributeID}",
    params: ["contentDefinitionAttributeID"],
  },
  ContentDefinitions_PutContentDefinitionAttributeAsync: {
    method: "PUT",
    path: "/api/v2/ContentDefinitionAttributes/{contentDefinitionAttributeID}",
    params: ["contentDefinitionAttributeID"],
  },
  ContentDefinitions_GetContentDefinitions: { method: "GET", path: "/api/v2/ContentDefinitions", params: [] },
  ContentDefinitions_PostContentDefinition: { method: "POST", path: "/api/v2/ContentDefinitions", params: [] },
  ContentDefinitions_DeleteContentDefinition: {
    method: "DELETE",
    path: "/api/v2/ContentDefinitions/{contentDefinitionID}",
    params: ["contentDefinitionID"],
  },
  ContentDefinitions_GetContentDefinition: {
    method: "GET",
    path: "/api/v2/ContentDefinitions/{contentDefinitionID}",
    params: ["contentDefinitionID"],
  },
  ContentDefinitions_PutContentDefinition: {
    method: "PUT",
    path: "/api/v2/ContentDefinitions/{contentDefinitionID}",
    params: ["contentDefinitionID"],
  },
  ContentDefinitions_GetContentDefinitionAttributes: {
    method: "GET",
    path: "/api/v2/ContentDefinitions/{contentDefinitionID}/Attributes",
    params: ["contentDefinitionID"],
  },
  ContentDefinitions_PostContentDefinitionAttribute: {
    method: "POST",
    path: "/api/v2/ContentDefinitions/{contentDefinitionID}/Attributes",
    params: ["contentDefinitionID"],
  },
  ContentDefinitions_PostContentDefinitionAttributes: {
    method: "POST",
    path: "/api/v2/ContentDefinitions/{contentDefinitionID}/Attributes/Batch",
    params: ["contentDefinitionID"],
  },
  ContentRelease_GetContentReleaseVersion: { method: "GET", path: "/api/v2/ContentReleases", params: [] },
  ContentRelease_PostContentRelease: { method: "POST", path: "/api/v2/ContentReleases", params: [] },
  ContentRelease_DeleteContentReleaseVersionn: {
    method: "DELETE",
    path: "/api/v2/ContentReleases/{ContentReleaseId}",
    params: ["ContentReleaseId"],
  },
  ContentRelease_GetById: { method: "GET", path: "/api/v2/ContentReleases/{ContentReleaseId}", params: ["ContentReleaseId"] },
  ContentRelease_PutContentDefinition: {
    method: "PUT",
    path: "/api/v2/ContentReleases/{ContentReleaseId}",
    params: ["ContentReleaseId"],
  },
  ContentSubmissions_PutContentSubmissionAttributes: {
    method: "PUT",
    path: "/api/v2/ContentSubmissionAttributes/Batch",
    params: [],
  },
  ContentSubmissions_DeleteContentSubmissionAttribute: {
    method: "DELETE",
    path: "/api/v2/ContentSubmissionAttributes/{contentSubmissionAttributeID}",
    params: ["contentSubmissionAttributeID"],
  },
  ContentSubmissions_PutContentSubmissionAttributeAsync: {
    method: "PUT",
    path: "/api/v2/ContentSubmissionAttributes/{contentSubmissionAttributeID}",
    params: ["contentSubmissionAttributeID"],
  },
  ContentSubmissionTypes_GetContentSubmissionTypes: {
    method: "GET",
    path: "/api/v2/ContentSubmissionTypes",
    params: [],
  },
  ContentSubmissionTypes_PostContentSubmissionType: {
    method: "POST",
    path: "/api/v2/ContentSubmissionTypes",
    params: [],
  },
  ContentSubmissionTypes_DeleteContentSubmissionType: {
    method: "DELETE",
    path: "/api/v2/ContentSubmissionTypes/{id}",
    params: ["id"],
  },
  ContentSubmissionTypes_GetContentSubmissionType: {
    method: "GET",
    path: "/api/v2/ContentSubmissionTypes/{id}",
    params: ["id"],
  },
  ContentSubmissionTypes_PutContentSubmissionType: {
    method: "PUT",
    path: "/api/v2/ContentSubmissionTypes/{id}",
    params: ["id"],
  },
  ContentSubmissions_GetContentSubmissions: { method: "GET", path: "/api/v2/ContentSubmissions", params: [] },
  ContentSubmissions_PostContentSubmission: { method: "POST", path: "/api/v2/ContentSubmissions", params: [] },
  ContentSubmissions_DeleteContentSubmission: {
    method: "DELETE",
    path: "/api/v2/ContentSubmissions/{contentSubmissionID}",
    params: ["contentSubmissionID"],
  },
  ContentSubmissions_GetContentSubmission: {
    method: "GET",
    path: "/api/v2/ContentSubmissions/{contentSubmissionID}",
    params: ["contentSubmissionID"],
  },
  ContentSubmissions_PutContentSubmission: {
    method: "PUT",
    path: "/api/v2/ContentSubmissions/{contentSubmissionID}",
    params: ["contentSubmissionID"],
  },
  ContentSubmissions_GetContentSubmissionAttributes: {
    method: "GET",
    path: "/api/v2/ContentSubmissions/{contentSubmissionID}/Attributes",
    params: ["contentSubmissionID"],
  },
  ContentSubmissions_PostContentSubmissionAttribute: {
    method: "POST",
    path: "/api/v2/ContentSubmissions/{contentSubmissionID}/Attributes",
    params: ["contentSubmissionID"],
  },
  ContentSubmissions_PostContentSubmissionAttributes: {
    method: "POST",
    path: "/api/v2/ContentSubmissions/{contentSubmissionID}/Attributes/Batch",
    params: ["contentSubmissionID"],
  },
  ContentSubmissions_GetContentSubmissionStatus: {
    method: "GET",
    path: "/api/v2/ContentSubmissions/{contentSubmissionID}/Status",
    params: ["contentSubmissionID"],
  },
  DealerByCountry_GetCountries: { method: "GET", path: "/api/v2/DealerByCountry", params: [] },
  Dealers_GetDealers: { method: "GET", path: "/api/v2/Dealers", params: [] },
  Dealers_GetDealerbyDealerCode: { method: "GET", path: "/api/v2/Dealers/{DealerCode}", params: ["DealerCode"] },
  Files_GetFiles: { method: "GET", path: "/api/v2/Files", params: [] },
  Files_PostFile: { method: "POST", path: "/api/v2/Files", params: [] },
  Files_DeleteFile: { method: "DELETE", path: "/api/v2/Files/{ID}", params: ["ID"] },
  Files_GetFile: { method: "GET", path: "/api/v2/Files/{ID}", params: ["ID"] },
  Files_PutFile: { method: "PUT", path: "/api/v2/Files/{ID}", params: ["ID"] },
  Files_GetFileContents: { method: "GET", path: "/api/v2/Files/{ID}/FileContents", params: ["ID"] },
  Files_PutFileContents: { method: "PUT", path: "/api/v2/Files/{ID}/FileContents", params: ["ID"] },
  GlobalImageCategories_GetFiles: { method: "GET", path: "/api/v2/GlobalImageCategories", params: [] },
  GlobalImageCategories_PostFile: { method: "POST", path: "/api/v2/GlobalImageCategories", params: [] },
  GlobalImageCategories_GetFile: { method: "GET", path: "/api/v2/GlobalImageCategories/{ID}", params: ["ID"] },
  GlobalImages_GetGlobalImages: { method: "GET", path: "/api/v2/GlobalImages", params: [] },
  GlobalImages_PostGlobalImage: { method: "POST", path: "/api/v2/GlobalImages", params: [] },
  GlobalImages_DeleteFile: { method: "DELETE", path: "/api/v2/GlobalImages/{ID}", params: ["ID"] },
  GlobalImages_GetGlobalImage: { method: "GET", path: "/api/v2/GlobalImages/{ID}", params: ["ID"] },
  GlobalImages_PutGlobalImage: { method: "PUT", path: "/api/v2/GlobalImages/{ID}", params: ["ID"] },
  GlobalImages_GetGlobalImageContents: {
    method: "GET",
    path: "/api/v2/GlobalImages/{ID}/ImageContents",
    params: ["ID"],
  },
  GlobalImages_PutGlobalImageContents: {
    method: "PUT",
    path: "/api/v2/GlobalImages/{ID}/ImageContents",
    params: ["ID"],
  },
  Languages_GetLanguages: { method: "GET", path: "/api/v2/Languages", params: [] },
  Languages_CreateLanguage: { method: "POST", path: "/api/v2/Languages", params: [] },
  Languages_DeleteLanguage: { method: "DELETE", path: "/api/v2/Languages/{LocaleID}", params: ["LocaleID"] },
  Languages_GetLanguage: { method: "GET", path: "/api/v2/Languages/{LocaleID}", params: ["LocaleID"] },
  Languages_UpdateLanguage: { method: "PUT", path: "/api/v2/Languages/{LocaleID}", params: ["LocaleID"] },
  LicenseActivations_Post: { method: "POST", path: "/api/v2/LicenseActivations", params: [] },
  LicenseActivations_PostRegisterEDTLite: {
    method: "POST",
    path: "/api/v2/LicenseActivations/RegisterEDTLite",
    params: [],
  },
  LicenseActivations_Put: { method: "PUT", path: "/api/v2/LicenseActivations/{ID}", params: ["ID"] },
  LicenseActivations_PutConfirm: {
    method: "PUT",
    path: "/api/v2/LicenseActivations/{ID}/Confirm",
    params: ["ID"],
  },
  Licenses_Get: { method: "GET", path: "/api/v2/Licenses", params: [] },
  Licenses_GetById: { method: "GET", path: "/api/v2/Licenses/{ID}", params: ["ID"] },
  Logs_GetLogs: { method: "GET", path: "/api/v2/Logs", params: [] },
  Logs_PostLog: { method: "POST", path: "/api/v2/Logs", params: [] },
  Logs_GetLog: { method: "GET", path: "/api/v2/Logs/{ID}", params: ["ID"] },
  Notifications_PostMail: { method: "POST", path: "/api/v2/Notifications", params: [] },
  PackageTypes_Get: { method: "GET", path: "/api/v2/PackageTypes", params: [] },
  PackageTypes_Post: { method: "POST", path: "/api/v2/PackageTypes", params: [] },
  PackageTypes_Delete: { method: "DELETE", path: "/api/v2/PackageTypes/{ID}", params: ["ID"] },
  PackageTypes_GetById: { method: "GET", path: "/api/v2/PackageTypes/{ID}", params: ["ID"] },
  PackageTypes_Put: { method: "PUT", path: "/api/v2/PackageTypes/{ID}", params: ["ID"] },
  PackageTypes_RemovePackageTypeUser: {
    method: "DELETE",
    path: "/api/v2/PackageTypes/{id}/Users/{userID}",
    params: ["id", "userID"],
  },
  PackageTypes_AddPackageTypeUser: {
    method: "POST",
    path: "/api/v2/PackageTypes/{id}/Users/{userID}",
    params: ["id", "userID"],
  },
  PackageTypetoBundles_Delete: { method: "DELETE", path: "/api/v2/PackageTypetoBundles", params: [] },
  PackageTypetoBundles_Get: { method: "GET", path: "/api/v2/PackageTypetoBundles", params: [] },
  PackageTypetoBundles_Post: { method: "POST", path: "/api/v2/PackageTypetoBundles", params: [] },
  PackageTypetoBundles_Put: { method: "PUT", path: "/api/v2/PackageTypetoBundles", params: [] },
  Packages_GetPackages: { method: "GET", path: "/api/v2/Packages", params: [] },
  Packages_PostPackage: { method: "POST", path: "/api/v2/Packages", params: [] },
  Packages_DeletePackage: { method: "DELETE", path: "/api/v2/Packages/{ID}", params: ["ID"] },
  Packages_GetPackage: { method: "GET", path: "/api/v2/Packages/{ID}", params: ["ID"] },
  Packages_PutPackage: { method: "PUT", path: "/api/v2/Packages/{ID}", params: ["ID"] },
  Permissions_GetPermissions: { method: "GET", path: "/api/v2/Permissions", params: [] },
  Permissions_PostPermission: { method: "POST", path: "/api/v2/Permissions", params: [] },
  Permissions_DeletePermission: { method: "DELETE", path: "/api/v2/Permissions/{id}", params: ["id"] },
  Permissions_GetPermission: { method: "GET", path: "/api/v2/Permissions/{id}", params: ["id"] },
  Permissions_PutPermission: { method: "PUT", path: "/api/v2/Permissions/{id}", params: ["id"] },
  PriorityPackages_GetPriorityPackages: { method: "GET", path: "/api/v2/PriorityPackages", params: [] },
  PriorityPackages_PostPriorityPackages: { method: "POST", path: "/api/v2/PriorityPackages", params: [] },
  PriorityPackages_DeletePriorityPackages: {
    method: "DELETE",
    path: "/api/v2/PriorityPackages/{ID}",
    params: ["ID"],
  },
  PriorityPackages_GetPriorityPackage: { method: "GET", path: "/api/v2/PriorityPackages/{ID}", params: ["ID"] },
  Release_GetReleases: { method: "GET", path: "/api/v2/Releases", params: [] },
  Release_PostRelease: { method: "POST", path: "/api/v2/Releases", params: [] },
  Release_GetRelease: { method: "GET", path: "/api/v2/Releases/{ReleaseId}", params: ["ReleaseId"] },
  Release_DeleteReleaseBundle: {
    method: "DELETE",
    path: "/api/v2/Releases/{ReleaseId}/Bundle/{BundleId}",
    params: ["ReleaseId", "BundleId"],
  },
  Release_PostReleaseBundle: {
    method: "POST",
    path: "/api/v2/Releases/{ReleaseId}/Bundle/{BundleId}",
    params: ["ReleaseId", "BundleId"],
  },
  Release_PutContentDefinition: {
    method: "PUT",
    path: "/api/v2/Releases/{releaseId}",
    params: ["releaseId"],
  },
  Reporting_BundleStatusSummary: {
    method: "GET",
    path: "/api/v2/Reporting/BundleStatusSummary",
    params: [],
  },
  Reporting_BundlesInUpdateGroup: {
    method: "GET",
    path: "/api/v2/Reporting/BundlesInUpdateGroup",
    params: [],
  },
  Reporting_ClientInfo: { method: "GET", path: "/api/v2/Reporting/ClientInfo", params: [] },
  Reporting_CurrentPackagesInUpdateGroup: {
    method: "GET",
    path: "/api/v2/Reporting/CurrentPackagesInUpdateGroup",
    params: [],
  },
  Reporting_GetClient: { method: "GET", path: "/api/v2/Reporting/GetClient", params: [] },
  Reporting_GetSubscriptions: { method: "GET", path: "/api/v2/Reporting/GetSubscriptions", params: [] },
  Reporting_PackageStatusSummary: {
    method: "GET",
    path: "/api/v2/Reporting/PackageStatusSummary",
    params: [],
  },
  Reporting_RegisteredClients: { method: "GET", path: "/api/v2/Reporting/RegisteredClients", params: [] },
  Reporting_UpdateGroups: { method: "GET", path: "/api/v2/Reporting/UpdateGroups", params: [] },
  Reporting_UpdateMetrics: { method: "GET", path: "/api/v2/Reporting/UpdateMetrics", params: [] },
  Roles_GetRoles: { method: "GET", path: "/api/v2/Roles", params: [] },
  Roles_PostRole: { method: "POST", path: "/api/v2/Roles", params: [] },
  Roles_DeleteRole: { method: "DELETE", path: "/api/v2/Roles/{id}", params: ["id"] },
  Roles_GetRole: { method: "GET", path: "/api/v2/Roles/{id}", params: ["id"] },
  Roles_PutRole: { method: "PUT", path: "/api/v2/Roles/{id}", params: ["id"] },
  Roles_GetRolePermissions: { method: "GET", path: "/api/v2/Roles/{id}/Permissions", params: ["id"] },
  Roles_PutRolePermissions: { method: "PUT", path: "/api/v2/Roles/{id}/Permissions", params: ["id"] },
  UserPermissions_GetUsers: { method: "GET", path: "/api/v2/Roles/{id}/Users", params: ["id"] },
  UserPermissions_PutRoleUsers: { method: "PUT", path: "/api/v2/Roles/{id}/Users", params: ["id"] },
  StringDefinitions_GetDefinitions: { method: "GET", path: "/api/v2/StringDefinitions", params: [] },
  StringDefinitions_PostDefinition: { method: "POST", path: "/api/v2/StringDefinitions/Batch", params: [] },
  StringDefinitions_UpdateDefinitions: { method: "PUT", path: "/api/v2/StringDefinitions/Batch", params: [] },
  StringDefinitions_GetDefinition: { method: "GET", path: "/api/v2/StringDefinitions/{ID}", params: ["ID"] },
  StringTranslations_GetTranslations: { method: "GET", path: "/api/v2/StringTranslations", params: [] },
  StringTranslations_UpdateTranslations: { method: "PUT", path: "/api/v2/StringTranslations/Batch", params: [] },
  StringTranslations_GetTranslation: {
    method: "GET",
    path: "/api/v2/StringTranslations/{stringId}/{languageId}",
    params: ["stringId", "languageId"],
  },
  StringTranslations_UpdateTranslation: {
    method: "PUT",
    path: "/api/v2/StringTranslations/{stringId}/{languageId}",
    params: ["stringId", "languageId"],
  },
  TranslationKeys_Get: { method: "GET", path: "/api/v2/TranslationKeys", params: [] },
  TranslationKeys_CreateTranslationKey: { method: "POST", path: "/api/v2/TranslationKeys", params: [] },
  TranslationKeys_GetTranslationKey: { method: "GET", path: "/api/v2/TranslationKeys/{ID}", params: ["ID"] },
  TranslationKeys_UpdateTranslationKey: { method: "PUT", path: "/api/v2/TranslationKeys/{ID}", params: ["ID"] },
  TranslationRequests_GetTranslationRequests: {
    method: "GET",
    path: "/api/v2/TranslationRequests",
    params: [],
  },
  TranslationRequests_CreateTranslationRequest: {
    method: "POST",
    path: "/api/v2/TranslationRequests",
    params: [],
  },
  TranslationRequests_GetTranslationRequest: {
    method: "GET",
    path: "/api/v2/TranslationRequests/{Id}",
    params: ["Id"],
  },
  TranslationRequests_UpdateTranslationRequest: {
    method: "PUT",
    path: "/api/v2/TranslationRequests/{Id}",
    params: ["Id"],
  },
  TranslationRequests_UpdateTranslationRequestStrings: {
    method: "PUT",
    path: "/api/v2/TranslationRequests/{Id}/Strings",
    params: ["Id"],
  },
  TranslationSets_UpdateTranslationSetAttributes: {
    method: "PUT",
    path: "/api/v2/TranslationSetAttributes/Batch",
    params: [],
  },
  TranslationSets_DeleteTranslationSetAttribute: {
    method: "DELETE",
    path: "/api/v2/TranslationSetAttributes/{ID}",
    params: ["ID"],
  },
  TranslationSets_UpdateTranslationSetAttribute: {
    method: "PUT",
    path: "/api/v2/TranslationSetAttributes/{ID}",
    params: ["ID"],
  },
  TranslationSets_GetTranslationSets: { method: "GET", path: "/api/v2/TranslationSets", params: [] },
  TranslationSets_GetTranslationSet: { method: "GET", path: "/api/v2/TranslationSets/{ID}", params: ["ID"] },
  TranslationSets_UpdateTranslationSet: { method: "PUT", path: "/api/v2/TranslationSets/{ID}", params: ["ID"] },
  TranslationSets_GetTranslationSetAttributes: {
    method: "GET",
    path: "/api/v2/TranslationSets/{ID}/Attributes",
    params: ["ID"],
  },
  TranslationSets_PostTranslationSetAttribute: {
    method: "POST",
    path: "/api/v2/TranslationSets/{ID}/Attributes",
    params: ["ID"],
  },
  TranslationSets_PostTranslationSetAttributes: {
    method: "POST",
    path: "/api/v2/TranslationSets/{ID}/Attributes/Batch",
    params: ["ID"],
  },
  TranslationSets_GetSourceStrings: {
    method: "GET",
    path: "/api/v2/TranslationSets/{ID}/SourceStrings",
    params: ["ID"],
  },
  TranslationSets_GetStatistics: {
    method: "GET",
    path: "/api/v2/TranslationSets/{ID}/Statistics",
    params: ["ID"],
  },
  TranslationSets_GetTranslationSetStrings: {
    method: "GET",
    path: "/api/v2/TranslationSets/{ID}/Strings",
    params: ["ID"],
  },
  TranslationSets_UpdateTranslationSetStrings: {
    method: "PUT",
    path: "/api/v2/TranslationSets/{ID}/Strings",
    params: ["ID"],
  },
  UpdateGroupClientRelationships_GetSubscriptions: {
    method: "GET",
    path: "/api/v2/UpdateGroupClientRelationships",
    params: [],
  },
  UpdateGroupClientRelationships_PostSubscription: {
    method: "POST",
    path: "/api/v2/UpdateGroupClientRelationships",
    params: [],
  },
  UpdateGroupClientRelationships_PutSubscriptionByClientIDUpdateGroupID: {
    method: "PUT",
    path: "/api/v2/UpdateGroupClientRelationships",
    params: [],
  },
  UpdateGroupClientRelationships_GetSubscription: {
    method: "GET",
    path: "/api/v2/UpdateGroupClientRelationships/{RelationshipID}",
    params: ["RelationshipID"],
  },
  UpdateGroupClientRelationships_PutSubscription: {
    method: "PUT",
    path: "/api/v2/UpdateGroupClientRelationships/{RelationshipID}",
    params: ["RelationshipID"],
  },
  UpdateGroupSubscriptions_GetUpdateGroupSubscriptions: {
    method: "GET",
    path: "/api/v2/UpdateGroupSubscriptions",
    params: [],
  },
  UpdateGroupSubscriptions_PostUpdateGroupSubscription: {
    method: "POST",
    path: "/api/v2/UpdateGroupSubscriptions",
    params: [],
  },
  UpdateGroupSubscriptions_PostUpdateGroupSubscriptions: {
    method: "POST",
    path: "/api/v2/UpdateGroupSubscriptions/Batch",
    params: [],
  },
  UpdateGroupSubscriptions_PutUpdateGroupSubscriptions: {
    method: "PUT",
    path: "/api/v2/UpdateGroupSubscriptions/Batch",
    params: [],
  },
  UpdateGroupSubscriptions_DeleteUpdateGroupSubscription: {
    method: "DELETE",
    path: "/api/v2/UpdateGroupSubscriptions/{UpdateGroupSubscriptionID}",
    params: ["UpdateGroupSubscriptionID"],
  },
  UpdateGroupSubscriptions_GetUpdateGroupSubscription: {
    method: "GET",
    path: "/api/v2/UpdateGroupSubscriptions/{UpdateGroupSubscriptionID}",
    params: ["UpdateGroupSubscriptionID"],
  },
  UpdateGroupSubscriptions_PutUpdateGroupSubscription: {
    method: "PUT",
    path: "/api/v2/UpdateGroupSubscriptions/{UpdateGroupSubscriptionID}",
    params: ["UpdateGroupSubscriptionID"],
  },
  UpdateGroups_Get: { method: "GET", path: "/api/v2/UpdateGroups", params: [] },
  UpdateGroups_Post: { method: "POST", path: "/api/v2/UpdateGroups", params: [] },
  UpdateGroups_Delete: { method: "DELETE", path: "/api/v2/UpdateGroups/{ID}", params: ["ID"] },
  UpdateGroups_GetById: { method: "GET", path: "/api/v2/UpdateGroups/{ID}", params: ["ID"] },
  UpdateGroups_Put: { method: "PUT", path: "/api/v2/UpdateGroups/{ID}", params: ["ID"] },
  UpdateGroups_GetUpdateGroupBundles: { method: "GET", path: "/api/v2/UpdateGroups/{ID}/Bundles", params: ["ID"] },
  UpdateGroups_RemoveUpdateGroupUser: {
    method: "DELETE",
    path: "/api/v2/UpdateGroups/{id}/Users/{userID}",
    params: ["id", "userID"],
  },
  UpdateGroups_AddUpdateGroupUser: {
    method: "POST",
    path: "/api/v2/UpdateGroups/{id}/Users/{userID}",
    params: ["id", "userID"],
  },
  UpdateSystem_GetCheckin: { method: "GET", path: "/api/v2/UpdateSystem", params: [] },
  UserContentDefinitions_GetUserContentDefinitions: {
    method: "GET",
    path: "/api/v2/UserContentDefinitions",
    params: [],
  },
  UserContentDefinitions_PostUserContentDefinition: {
    method: "POST",
    path: "/api/v2/UserContentDefinitions",
    params: [],
  },
  UserContentDefinitions_DeleteUserContentDefinition: {
    method: "DELETE",
    path: "/api/v2/UserContentDefinitions/{userContentDefinitionID}",
    params: ["userContentDefinitionID"],
  },
  UserContentDefinitions_GetUserContentDefinition: {
    method: "GET",
    path: "/api/v2/UserContentDefinitions/{userContentDefinitionID}",
    params: ["userContentDefinitionID"],
  },
  Users_Get: { method: "GET", path: "/api/v2/Users", params: [] },
  Users_Post: { method: "POST", path: "/api/v2/Users", params: [] },
  Users_GetCurrentUser: { method: "GET", path: "/api/v2/Users/Current", params: [] },
  Users_PutCurrentUser: { method: "PUT", path: "/api/v2/Users/Current", params: [] },
  UserPermissions_GetCurrentUserPermissions: {
    method: "GET",
    path: "/api/v2/Users/Current/Permissions",
    params: [],
  },
  UserPermissions_GetCurrentUserRoles: { method: "GET", path: "/api/v2/Users/Current/Roles", params: [] },
  Users_Delete: { method: "DELETE", path: "/api/v2/Users/{id}", params: ["id"] },
  Users_GetById: { method: "GET", path: "/api/v2/Users/{id}", params: ["id"] },
  Users_Put: { method: "PUT", path: "/api/v2/Users/{id}", params: ["id"] },
  UserPermissions_GetPermissions: { method: "GET", path: "/api/v2/Users/{id}/Permissions", params: ["id"] },
  UserPermissions_GetRoles: { method: "GET", path: "/api/v2/Users/{id}/Roles", params: ["id"] },
  UserPermissions_Put: { method: "PUT", path: "/api/v2/Users/{id}/Roles", params: ["id"] },
  VoucherHistory_GetVoucherHistory: { method: "GET", path: "/api/v2/VoucherHistory", params: [] },
  Vouchers_Get: { method: "GET", path: "/api/v2/Vouchers", params: [] },
  Vouchers_Post: { method: "POST", path: "/api/v2/Vouchers", params: [] },
  Vouchers_Delete: { method: "DELETE", path: "/api/v2/Vouchers/{VoucherCode}", params: ["VoucherCode"] },
  Vouchers_GetById: { method: "GET", path: "/api/v2/Vouchers/{VoucherCode}", params: ["VoucherCode"] },
  Vouchers_Put: { method: "PUT", path: "/api/v2/Vouchers/{VoucherCode}", params: ["VoucherCode"] },
  Vouchers_GetVoucherHistory: {
    method: "GET",
    path: "/api/v2/Vouchers/{VoucherCode}/VoucherHistory",
    params: ["VoucherCode"],
  },
  Activities_GetActivities: { method: "GET", path: "/api/v2/activities", params: [] },
  Activities_PostActivity: { method: "POST", path: "/api/v2/activities", params: [] },
  Activities_DeleteActivity: { method: "DELETE", path: "/api/v2/activities/{activityID}", params: ["activityID"] },
  Activities_GetActivity: { method: "GET", path: "/api/v2/activities/{activityID}", params: ["activityID"] },
  Activities_PutActivity: { method: "PUT", path: "/api/v2/activities/{activityID}", params: ["activityID"] },
  ActivityRuns_GetActivityRuns: { method: "GET", path: "/api/v2/activityRuns", params: [] },
  ActivityRuns_GetActivityRun: { method: "GET", path: "/api/v2/activityRuns/{activityRunID}", params: ["activityRunID"] },
  ActivityRuns_PutActivityRun: { method: "PUT", path: "/api/v2/activityRuns/{activityRunID}", params: ["activityRunID"] },
  ActivityRuns_GetActivityRunStatus: {
    method: "GET",
    path: "/api/v2/activityRuns/{activityRunID}/status",
    params: ["activityRunID"],
  },
  ActivityRuns_PutActivityRunStatus: {
    method: "PUT",
    path: "/api/v2/activityRuns/{activityRunID}/status",
    params: ["activityRunID"],
  },
  Agents_GetAgents: { method: "GET", path: "/api/v2/agents", params: [] },
  Agents_PostAgent: { method: "POST", path: "/api/v2/agents", params: [] },
  Agents_GetCurrentAgentAsync: { method: "GET", path: "/api/v2/agents/Current", params: [] },
  Agents_GetCurrentAgentActivityRun: { method: "GET", path: "/api/v2/agents/Current/ActivityRun", params: [] },
  Agents_DeleteAgent: { method: "DELETE", path: "/api/v2/agents/{agentID}", params: ["agentID"] },
  Agents_GetAgentAsync: { method: "GET", path: "/api/v2/agents/{agentID}", params: ["agentID"] },
  Agents_PutAgent: { method: "PUT", path: "/api/v2/agents/{agentID}", params: ["agentID"] },
  Agents_GetAgentActivityRun: {
    method: "GET",
    path: "/api/v2/agents/{agentID}/ActivityRun",
    params: ["agentID"],
  },
  Agents_PutAgentActivityRun: {
    method: "PUT",
    path: "/api/v2/agents/{agentID}/ActivityRun",
    params: ["agentID"],
  },
  Agents_PutAgentStatus: { method: "PUT", path: "/api/v2/agents/{agentID}/Status", params: ["agentID"] },
  JobRuns_GetJobRuns: { method: "GET", path: "/api/v2/jobRuns", params: [] },
  JobRuns_PostJobRun: { method: "POST", path: "/api/v2/jobRuns", params: [] },
  JobRuns_DeleteJobRun: { method: "DELETE", path: "/api/v2/jobRuns/{jobRunID}", params: ["jobRunID"] },
  JobRuns_GetJobRun: { method: "GET", path: "/api/v2/jobRuns/{jobRunID}", params: ["jobRunID"] },
  JobRuns_PutJobRun: { method: "PUT", path: "/api/v2/jobRuns/{jobRunID}", params: ["jobRunID"] },
  Jobs_GetJobs: { method: "GET", path: "/api/v2/jobs", params: [] },
  Jobs_PostJob: { method: "POST", path: "/api/v2/jobs", params: [] },
  Jobs_DeleteJob: { method: "DELETE", path: "/api/v2/jobs/{jobID}", params: ["jobID"] },
  Jobs_GetJob: { method: "GET", path: "/api/v2/jobs/{jobID}", params: ["jobID"] },
  Jobs_PutJob: { method: "PUT", path: "/api/v2/jobs/{jobID}", params: ["jobID"] },
  Steps_GetSteps: { method: "GET", path: "/api/v2/steps", params: [] },
  Steps_PostStep: { method: "POST", path: "/api/v2/steps", params: [] },
  Steps_GetStep: { method: "GET", path: "/api/v2/steps/{stepID}", params: ["stepID"] },
  Steps_PutStep: { method: "PUT", path: "/api/v2/steps/{stepID}", params: ["stepID"] },
};

/**
 * 100% of the operations defined in the OpenAPI document, derived from
 * {@link ROUTES} so the manifest can never drift from the dispatcher.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(ROUTES).map(([operationId, route]) => ({
  method: route.method,
  path: route.path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into `{placeholder}` path segments. */
export type PathValue = string | number | boolean;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent in the `Authorization` header. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Arguments for one {@link OrchidClient.call} invocation. */
export interface CallOptions {
  /** Values for the route's `{placeholder}` path segments. */
  pathParams?: Record<string, PathValue>;
  /** Query-string parameters; `undefined`, `null` and `""` are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON-serialisable request body (sent for methods that accept one). */
  body?: unknown;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://secure.agco-ats.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, pathParams: Record<string, PathValue> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the AGCO API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AGCO_TOKEN });
 * const brands = await client.call("Brands_Brands");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Route metadata (method, path template, path parameter names) for an operation. */
  route(operationId: string): { method: string; path: string; params: RouteParams } {
    const route = ROUTES[operationId];
    if (!route) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return route;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke one of the operations in {@link SDK_ENDPOINTS} by its operation id. */
  async call<T = unknown>(
    operationId: string,
    options: CallOptions = {},
    requestOptions: RequestOptions = {}
  ): Promise<T> {
    const route = this.route(operationId);
    const path = fillPath(route.path, options.pathParams);
    return this.request<T>(route.method, path, options.query ?? {}, options.body, requestOptions);
  }

  /**
   * Escape hatch for operations not covered by the manifest: performs a raw
   * request against the configured origin.
   */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined && method !== "GET" && method !== "HEAD") {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
