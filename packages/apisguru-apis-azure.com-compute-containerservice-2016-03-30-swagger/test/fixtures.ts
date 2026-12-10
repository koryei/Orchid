import type { ContainerService, ContainerServiceListResult } from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const SERVICE_NAME = "test-container-service";
export const LOCATION = "westus";

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/containerServices/${SERVICE_NAME}`;

export const SERVICE: ContainerService = {
  id: SERVICE_PATH,
  location: LOCATION,
  name: SERVICE_NAME,
  type: "Microsoft.ContainerService/ContainerServices",
  tags: { purpose: "test" },
  properties: {
    provisioningState: "Succeeded",
    masterProfile: {
      count: 1,
      dnsPrefix: "master",
      fqdn: "master.westus.cloudapp.azure.com",
    },
    agentPoolProfiles: [
      {
        name: "agentpool1",
        count: 2,
        dnsPrefix: "agents",
        vmSize: "Standard_D2",
        fqdn: "agents.westus.cloudapp.azure.com",
      },
    ],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: {
        publicKeys: [{ keyData: "ssh-rsa AAAAB3NzaC1yc2E test" }],
      },
    },
    orchestratorProfile: { orchestratorType: "Swarm" },
    diagnosticsProfile: { vmDiagnostics: { enabled: true, storageUri: "https://storage.blob.core.windows.net" } },
  },
};

export const SERVICE_LIST: ContainerServiceListResult = { value: [SERVICE] };

export const CREATE_BODY: ContainerService = {
  location: LOCATION,
  tags: { env: "test" },
  properties: {
    masterProfile: { dnsPrefix: "master" },
    agentPoolProfiles: [{ name: "agentpool1", dnsPrefix: "agents", vmSize: "Standard_D2" }],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAAB3NzaC1yc2E test" }] },
    },
    orchestratorProfile: { orchestratorType: "DCOS" },
  },
};
