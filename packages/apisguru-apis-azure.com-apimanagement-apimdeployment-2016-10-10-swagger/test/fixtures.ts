import type {
  ApiManagementServiceListResult,
  ApiManagementServiceResource,
  CertificateInformation,
  OperationListResult,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";

export const SUBSCRIPTION_TEMPLATE = "/subscriptions/{subscriptionId}";
export const RESOURCE_GROUP_TEMPLATE = `${SUBSCRIPTION_TEMPLATE}/resourceGroups/{resourceGroupName}`;
export const SERVICE_TEMPLATE = `${RESOURCE_GROUP_TEMPLATE}/providers/Microsoft.ApiManagement/service/{serviceName}`;
export const SERVICE_COLLECTION_TEMPLATE = `${RESOURCE_GROUP_TEMPLATE}/providers/Microsoft.ApiManagement/service/`;
export const SUBSCRIPTION_SERVICES_TEMPLATE = `${SUBSCRIPTION_TEMPLATE}/providers/Microsoft.ApiManagement/service/`;
export const OPERATIONS_TEMPLATE = "/providers/Microsoft.ApiManagement/operations";
export const CHECK_NAME_TEMPLATE = `${SUBSCRIPTION_TEMPLATE}/providers/Microsoft.ApiManagement/checkNameAvailability`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.ApiManagement/service/read",
      display: {
        provider: "Microsoft ApiManagement",
        resource: "service",
        operation: "read",
        description: "Read service metadata",
      },
    },
  ],
};

export const SERVICE: ApiManagementServiceResource = {
  id: SERVICE_PATH,
  name: SERVICE_NAME,
  type: "Microsoft.ApiManagement/service",
  etag: "AAAAAAAV8Yo=",
  location: "West US",
  tags: { pool: "manual" },
  sku: { name: "Premium", capacity: 1 },
  properties: {
    publisherEmail: "admin@example.com",
    publisherName: "Orchid",
    vpnType: "None",
    provisioningState: "Succeeded",
    runtimeUrl: `https://${SERVICE_NAME}.azure-api.net`,
    portalUrl: `https://${SERVICE_NAME}.portal.azure-api.net`,
  },
};

export const SERVICES: ApiManagementServiceListResult = {
  value: [SERVICE],
  nextLink: "https://management.azure.com/next",
};

export const CERTIFICATE: CertificateInformation = {
  expiry: "2028-03-17T21:55:07Z",
  subject: "CN=*.contoso.com",
  thumbprint: "DE57B0000000000000000000000000000000",
};

export const SSO_TOKEN = { redirect_uri: `https://${SERVICE_NAME}.portal.azure-api.net/signin-sso?token=1` };

export const NAME_AVAILABILITY = { nameAvailable: true, reason: "Valid", message: "" };

export const BACKUP_PARAMS = {
  storageAccount: "orchidstorage",
  accessKey: "access-key",
  containerName: "backups",
  backupName: "orchid-backup",
} as const;
