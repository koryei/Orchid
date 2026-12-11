import type { ApiResult, CallParams, OrchidClient } from "./client";

/** Typed, one-method-per-operation surface of {@link OrchidClient}. */
export interface ClientMethods {
  apiManagementOperationsList(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceSkusListAvailableServiceSkus(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceRestore(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceBackup(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceCreateOrUpdate(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceUpdate(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceGet(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceDelete(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceMigrateToStv2(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceListByResourceGroup(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceList(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceGetSsoToken(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceCheckNameAvailability(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceGetDomainOwnershipIdentifier(params?: CallParams): Promise<ApiResult>;
  apiManagementServiceApplyNetworkConfigurationUpdates(params?: CallParams): Promise<ApiResult>;
}

type MethodName = keyof ClientMethods;

const OPERATION_OF: Readonly<Record<MethodName, string>> = {
  apiManagementOperationsList: "ApiManagementOperations_List",
  apiManagementServiceSkusListAvailableServiceSkus: "ApiManagementServiceSkus_ListAvailableServiceSkus",
  apiManagementServiceRestore: "ApiManagementService_Restore",
  apiManagementServiceBackup: "ApiManagementService_Backup",
  apiManagementServiceCreateOrUpdate: "ApiManagementService_CreateOrUpdate",
  apiManagementServiceUpdate: "ApiManagementService_Update",
  apiManagementServiceGet: "ApiManagementService_Get",
  apiManagementServiceDelete: "ApiManagementService_Delete",
  apiManagementServiceMigrateToStv2: "ApiManagementService_MigrateToStv2",
  apiManagementServiceListByResourceGroup: "ApiManagementService_ListByResourceGroup",
  apiManagementServiceList: "ApiManagementService_List",
  apiManagementServiceGetSsoToken: "ApiManagementService_GetSsoToken",
  apiManagementServiceCheckNameAvailability: "ApiManagementService_CheckNameAvailability",
  apiManagementServiceGetDomainOwnershipIdentifier: "ApiManagementService_GetDomainOwnershipIdentifier",
  apiManagementServiceApplyNetworkConfigurationUpdates: "ApiManagementService_ApplyNetworkConfigurationUpdates",
};

/** Attach every typed operation method to a client instance. */
export function attachClientMethods(client: OrchidClient): void {
  for (const [methodName, operationId] of Object.entries(OPERATION_OF)) {
    const name = methodName as MethodName;
    client[name] = (params: CallParams = {}): Promise<ApiResult> => client.invoke(operationId, params);
  }
}
