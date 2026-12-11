import type { EndpointRow } from "./types";

const IA = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}";

/** Operations, integration accounts and integration account agreements. */
export const PART_1: readonly EndpointRow[] = [
  ["GET", "/providers/Microsoft.Logic/operations", "Operations_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Logic/integrationAccounts", "IntegrationAccounts_ListBySubscription"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Logic/workflows", "Workflows_ListBySubscription"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts", "IntegrationAccounts_ListByResourceGroup"],
  ["DELETE", `${IA}`, "IntegrationAccounts_Delete"],
  ["GET", `${IA}`, "IntegrationAccounts_Get"],
  ["PATCH", `${IA}`, "IntegrationAccounts_Update"],
  ["PUT", `${IA}`, "IntegrationAccounts_CreateOrUpdate"],
  ["GET", `${IA}/agreements`, "IntegrationAccountAgreements_List"],
  ["DELETE", `${IA}/agreements/{agreementName}`, "IntegrationAccountAgreements_Delete"],
  ["GET", `${IA}/agreements/{agreementName}`, "IntegrationAccountAgreements_Get"],
  ["PUT", `${IA}/agreements/{agreementName}`, "IntegrationAccountAgreements_CreateOrUpdate"],
  ["POST", `${IA}/agreements/{agreementName}/listContentCallbackUrl`, "IntegrationAccountAgreements_ListContentCallbackUrl"],
  ["GET", `${IA}/assemblies`, "IntegrationAccountAssemblies_List"],
  ["DELETE", `${IA}/assemblies/{assemblyArtifactName}`, "IntegrationAccountAssemblies_Delete"],
  ["GET", `${IA}/assemblies/{assemblyArtifactName}`, "IntegrationAccountAssemblies_Get"],
  ["PUT", `${IA}/assemblies/{assemblyArtifactName}`, "IntegrationAccountAssemblies_CreateOrUpdate"],
  ["POST", `${IA}/assemblies/{assemblyArtifactName}/listContentCallbackUrl`, "IntegrationAccountAssemblies_ListContentCallbackUrl"],
  ["GET", `${IA}/batchConfigurations`, "IntegrationAccountBatchConfigurations_List"],
  ["DELETE", `${IA}/batchConfigurations/{batchConfigurationName}`, "IntegrationAccountBatchConfigurations_Delete"],
  ["GET", `${IA}/batchConfigurations/{batchConfigurationName}`, "IntegrationAccountBatchConfigurations_Get"],
  ["PUT", `${IA}/batchConfigurations/{batchConfigurationName}`, "IntegrationAccountBatchConfigurations_CreateOrUpdate"],
  ["GET", `${IA}/certificates`, "IntegrationAccountCertificates_List"],
  ["DELETE", `${IA}/certificates/{certificateName}`, "IntegrationAccountCertificates_Delete"],
  ["GET", `${IA}/certificates/{certificateName}`, "IntegrationAccountCertificates_Get"],
  ["PUT", `${IA}/certificates/{certificateName}`, "IntegrationAccountCertificates_CreateOrUpdate"],
];
