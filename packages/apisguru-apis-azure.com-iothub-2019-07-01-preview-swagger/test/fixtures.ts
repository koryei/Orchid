import type {
  CertificateDescription,
  CertificateListDescription,
  EndpointHealthDataListResult,
  EventHubConsumerGroupInfo,
  EventHubConsumerGroupsListResult,
  IotHubDescription,
  IotHubDescriptionListResult,
  IotHubNameAvailabilityInfo,
  IotHubQuotaMetricInfoListResult,
  IotHubSkuDescriptionListResult,
  JobResponse,
  JobResponseListResult,
  OperationListResult,
  RegistryStatistics,
  SharedAccessSignatureAuthorizationRule,
  SharedAccessSignatureAuthorizationRuleListResult,
  UserSubscriptionQuotaListResult,
} from "../src/client";

export const SUB_ID = "91d12660-3dec-467a-be2a-213b5544ddc0";
export const RG = "myResourceGroup";
export const HUB_NAME = "testHub";
export const NAMED_HUB = "namedHub";
export const CERT_NAME = "cert";
export const KEY_NAME = "iothubowner";
export const JOB_ID = "test";
export const EH_ENDPOINT = "events";
export const CG_NAME = "test";

export const RG_HUBS = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Devices/IotHubs`;
export const SUB_HUBS = `/subscriptions/${SUB_ID}/providers/Microsoft.Devices/IotHubs`;
export const HUB_PATH = `${RG_HUBS}/${HUB_NAME}`;
export const NAMED_HUB_PATH = `${RG_HUBS}/${NAMED_HUB}`;
export const CERT_PATH = `${HUB_PATH}/certificates/${CERT_NAME}`;
export const CG_PATH = `${HUB_PATH}/eventHubEndpoints/${EH_ENDPOINT}/ConsumerGroups/${CG_NAME}`;
export const OPERATIONS_PATH = "/providers/Microsoft.Devices/operations";

export const HUB_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  resourceName: HUB_NAME,
} as const;

export const NAMED_HUB_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  iotHubName: NAMED_HUB,
} as const;

export const CERT_PARAMS = { ...HUB_PARAMS, certificateName: CERT_NAME } as const;

export const CG_PARAMS = {
  ...HUB_PARAMS,
  eventHubEndpointName: EH_ENDPOINT,
  consumerGroupName: CG_NAME,
} as const;

export const HUB: IotHubDescription = {
  id: HUB_PATH,
  name: HUB_NAME,
  type: "Microsoft.Devices/IotHubs",
  location: "centraluseuap",
  etag: "AAAAAAFD6M4=",
  sku: { name: "S1", tier: "Standard", capacity: 1 },
  tags: {},
  properties: {
    hostName: "iot-dps-cit-hub-1.azure-devices.net",
    provisioningState: "Succeeded",
    state: "Active",
    features: "None",
    enableFileUploadNotifications: false,
  },
};

export const HUBS: IotHubDescriptionListResult = { value: [HUB] };

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.Devices/iotHubs/Read",
      display: {
        provider: "Microsoft Devices",
        resource: "IotHubs",
        operation: "Get IotHub(s)",
        description: "Gets the IotHub resource(s)",
      },
    },
  ],
};

export const NAME_AVAILABILITY: IotHubNameAvailabilityInfo = {
  nameAvailable: true,
  reason: "Invalid",
  message: "",
};

export const QUOTAS: UserSubscriptionQuotaListResult = {
  value: [
    {
      id: "/subscription/x/providers/Microsoft.Devices/usages/freeHubCount",
      type: "/subscription/x/providers/Microsoft.Devices/usages",
      unit: "count",
      currentValue: 1,
      limit: 1,
      name: { value: "FreeHubCount", localizedValue: "Free Hub Count" },
    },
  ],
};

export const ENDPOINT_HEALTH: EndpointHealthDataListResult = {
  value: [
    { endpointId: "id1", healthStatus: "healthy" },
    { endpointId: "id2", healthStatus: "unknown" },
  ],
};

export const KEYS: SharedAccessSignatureAuthorizationRuleListResult = {
  value: [{ keyName: KEY_NAME, primaryKey: "primary", secondaryKey: "secondary", rights: "RegistryWrite" }],
};

export const KEY: SharedAccessSignatureAuthorizationRule = {
  keyName: KEY_NAME,
  primaryKey: "primary",
  secondaryKey: "secondary",
  rights: "RegistryWrite, ServiceConnect, DeviceConnect",
};

export const STATS: RegistryStatistics = {
  totalDeviceCount: 0,
  enabledDeviceCount: 0,
  disabledDeviceCount: 0,
};

export const CERTIFICATES: CertificateListDescription = {
  value: [{ id: CERT_PATH, name: CERT_NAME, type: "Microsoft.Devices/IotHubs/Certificates" }],
};

export const CERTIFICATE: CertificateDescription = {
  id: CERT_PATH,
  name: CERT_NAME,
  type: "Microsoft.Devices/IotHubs/Certificates",
  etag: "AAAAAAExpNs=",
  properties: { subject: "CN=testdevice1", isVerified: false },
};

export const CONSUMER_GROUPS: EventHubConsumerGroupsListResult = {
  value: [{ id: CG_PATH, name: CG_NAME, properties: { created: "Thu, 15 Jun 2017 19:20:58 GMT" } }],
};

export const CONSUMER_GROUP: EventHubConsumerGroupInfo = {
  id: CG_PATH,
  name: CG_NAME,
  properties: { created: "Thu, 15 Jun 2017 19:20:58 GMT" },
};

export const JOB: JobResponse = {
  jobId: JOB_ID,
  startTimeUtc: "Thu, 15 Jun 2017 19:20:58 GMT",
  endTimeUtc: "Thu, 15 Jun 2017 19:20:58 GMT",
  status: "unknown",
  type: "unknown",
};

export const JOBS: JobResponseListResult = { value: [JOB] };

export const QUOTA_METRICS: IotHubQuotaMetricInfoListResult = {
  value: [
    { name: "TotalMessages", currentValue: 0, maxValue: 400000 },
    { name: "TotalDeviceCount", currentValue: 0, maxValue: 500000 },
  ],
};

export const SKUS: IotHubSkuDescriptionListResult = {
  value: [
    { resourceType: "Microsoft.Devices/IotHubs", sku: { name: "S1", tier: "Standard" }, capacity: { default: 1 } },
  ],
};
