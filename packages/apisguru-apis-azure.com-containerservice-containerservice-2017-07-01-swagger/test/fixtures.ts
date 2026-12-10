import type {
  ContainerService,
  ContainerServiceListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RG = "TestRG";
export const SERVICE_NAME = "acs1";
export const LOCATION = "location1";

export const SUB_SERVICES_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.ContainerService/containerServices`;
export const RG_SERVICES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.ContainerService/containerServices`;
export const SERVICE_PATH = `${RG_SERVICES_PATH}/${SERVICE_NAME}`;

export const CONTAINER_SERVICE: ContainerService = {
  id: SERVICE_PATH,
  location: LOCATION,
  name: SERVICE_NAME,
  type: "Microsoft.ContainerService/ContainerServices",
  tags: { testKey: "testValue" },
  properties: {
    agentPoolProfiles: [
      {
        count: 3,
        dnsPrefix: "acs1-rg1-e240e5agent",
        fqdn: "acs1-rg1-e240e5agent.location1.cloudapp.azure.com",
        name: "agentpool0",
        osType: "Linux",
        vmSize: "Standard_D2_v2",
      },
    ],
    diagnosticsProfile: { vmDiagnostics: { enabled: true } },
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAA test@host" }] },
    },
    masterProfile: {
      count: 1,
      dnsPrefix: "acs1-rg1-e240e5mgmt",
      fqdn: "acs1-rg1-e240e5mgmt.location1.cloudapp.azure.com",
      vmSize: "Standard_D2_v2",
    },
    orchestratorProfile: { orchestratorType: "DCOS" },
    provisioningState: "Succeeded",
  },
};

export const CONTAINER_SERVICES: ContainerServiceListResult = {
  value: [CONTAINER_SERVICE],
};

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  containerServiceName: SERVICE_NAME,
} as const;

export const CREATE_BODY: ContainerService = {
  location: LOCATION,
  properties: {
    agentPoolProfiles: [{ count: 1, name: "agentpool0", vmSize: "Standard_D2_v2" }],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAA test@host" }] },
    },
    masterProfile: { count: 1, dnsPrefix: "acs1mgmt", vmSize: "Standard_D2_v2" },
    orchestratorProfile: { orchestratorType: "Kubernetes" },
  },
};
