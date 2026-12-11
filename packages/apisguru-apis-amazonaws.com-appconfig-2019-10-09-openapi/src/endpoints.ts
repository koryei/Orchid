/**
 * Compact endpoint table: 100% of the `(METHOD, path, operationId)` triples of
 * the AppConfig OpenAPI document, one short row each.
 *
 * A trailing `#marker` is OpenAPI's way of disambiguating two operations that
 * share a URL template (the marker names the differing header or query key);
 * it is stripped from the request target but kept in the manifest so parity
 * with the specification is exact.
 */
export const ROWS = [
  ["POST", "/applications", "CreateApplication"],
  ["GET", "/applications", "ListApplications"],
  ["POST", "/applications/{ApplicationId}/configurationprofiles", "CreateConfigurationProfile"],
  ["GET", "/applications/{ApplicationId}/configurationprofiles", "ListConfigurationProfiles"],
  ["POST", "/deploymentstrategies", "CreateDeploymentStrategy"],
  ["GET", "/deploymentstrategies", "ListDeploymentStrategies"],
  ["POST", "/applications/{ApplicationId}/environments", "CreateEnvironment"],
  ["GET", "/applications/{ApplicationId}/environments", "ListEnvironments"],
  ["POST", "/extensions", "CreateExtension"],
  ["GET", "/extensions", "ListExtensions"],
  ["POST", "/extensionassociations", "CreateExtensionAssociation"],
  ["GET", "/extensionassociations", "ListExtensionAssociations"],
  ["POST", "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions#Content-Type", "CreateHostedConfigurationVersion"],
  ["DELETE", "/applications/{ApplicationId}", "DeleteApplication"],
  ["GET", "/applications/{ApplicationId}", "GetApplication"],
  ["PATCH", "/applications/{ApplicationId}", "UpdateApplication"],
  ["DELETE", "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}", "DeleteConfigurationProfile"],
  ["GET", "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}", "GetConfigurationProfile"],
  ["PATCH", "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}", "UpdateConfigurationProfile"],
  ["DELETE", "/deployementstrategies/{DeploymentStrategyId}", "DeleteDeploymentStrategy"],
  ["DELETE", "/applications/{ApplicationId}/environments/{EnvironmentId}", "DeleteEnvironment"],
  ["GET", "/applications/{ApplicationId}/environments/{EnvironmentId}", "GetEnvironment"],
  ["PATCH", "/applications/{ApplicationId}/environments/{EnvironmentId}", "UpdateEnvironment"],
  ["DELETE", "/extensions/{ExtensionIdentifier}", "DeleteExtension"],
  ["GET", "/extensions/{ExtensionIdentifier}", "GetExtension"],
  ["PATCH", "/extensions/{ExtensionIdentifier}", "UpdateExtension"],
  ["DELETE", "/extensionassociations/{ExtensionAssociationId}", "DeleteExtensionAssociation"],
  ["GET", "/extensionassociations/{ExtensionAssociationId}", "GetExtensionAssociation"],
  ["PATCH", "/extensionassociations/{ExtensionAssociationId}", "UpdateExtensionAssociation"],
  ["DELETE", "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions/{VersionNumber}", "DeleteHostedConfigurationVersion"],
  ["GET", "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions/{VersionNumber}", "GetHostedConfigurationVersion"],
  ["GET", "/applications/{Application}/environments/{Environment}/configurations/{Configuration}#client_id", "GetConfiguration"],
  ["GET", "/applications/{ApplicationId}/environments/{EnvironmentId}/deployments/{DeploymentNumber}", "GetDeployment"],
  ["DELETE", "/applications/{ApplicationId}/environments/{EnvironmentId}/deployments/{DeploymentNumber}", "StopDeployment"],
  ["GET", "/deploymentstrategies/{DeploymentStrategyId}", "GetDeploymentStrategy"],
  ["PATCH", "/deploymentstrategies/{DeploymentStrategyId}", "UpdateDeploymentStrategy"],
  ["GET", "/applications/{ApplicationId}/environments/{EnvironmentId}/deployments", "ListDeployments"],
  ["POST", "/applications/{ApplicationId}/environments/{EnvironmentId}/deployments", "StartDeployment"],
  ["GET", "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions", "ListHostedConfigurationVersions"],
  ["GET", "/tags/{ResourceArn}", "ListTagsForResource"],
  ["POST", "/tags/{ResourceArn}", "TagResource"],
  ["DELETE", "/tags/{ResourceArn}#tagKeys", "UntagResource"],
  ["POST", "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/validators#configuration_version", "ValidateConfiguration"],
] as const;
