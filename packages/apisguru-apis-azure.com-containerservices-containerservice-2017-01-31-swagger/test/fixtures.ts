import type { ContainerService, ContainerServiceListResult } from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const CONTAINER_SERVICE_NAME = "acs1";
export const LOCATION = "westus";

export const CONTAINER_SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/containerServices/${CONTAINER_SERVICE_NAME}`;

export const CONTAINER_SERVICE: ContainerService = {
  id: CONTAINER_SERVICE_PATH,
  location: LOCATION,
  name: CONTAINER_SERVICE_NAME,
  type: "Microsoft.ContainerService/ContainerServices",
  tags: { purpose: "test" },
  properties: {
    provisioningState: "Succeeded",
    orchestratorProfile: { orchestratorType: "DCOS" },
    masterProfile: {
      count: 1,
      dnsPrefix: `${CONTAINER_SERVICE_NAME}-mgmt`,
      fqdn: `${CONTAINER_SERVICE_NAME}-mgmt.${LOCATION}.cloudapp.azure.com`,
    },
    agentPoolProfiles: [
      {
        name: "agentpool0",
        count: 3,
        dnsPrefix: `${CONTAINER_SERVICE_NAME}-agent`,
        vmSize: "Standard_D2_v2",
        fqdn: `${CONTAINER_SERVICE_NAME}-agent.${LOCATION}.cloudapp.azure.com`,
      },
    ],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAAB3NzaC1yc2E test@host" }] },
    },
  },
};

export const CONTAINER_SERVICE_LIST: ContainerServiceListResult = {
  value: [CONTAINER_SERVICE],
  nextLink: "https://management.azure.com/next",
};
