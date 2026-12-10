import type { ContainerService, ContainerServiceListResult } from "../src/client";

export const SUB_ID = "11111111-2222-3333-4444-555555555555";
export const RESOURCE_GROUP = "my-resource-group";
export const SERVICE_NAME = "my-container-service";
export const LOCATION = "westus";

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/containerServices/${SERVICE_NAME}`;

export const SERVICE: ContainerService = {
  id: SERVICE_PATH,
  location: LOCATION,
  name: SERVICE_NAME,
  type: "Microsoft.ContainerService/containerServices",
  tags: { env: "test" },
  properties: {
    provisioningState: "Succeeded",
    orchestratorProfile: { orchestratorType: "Swarm" },
    masterProfile: { count: 1, dnsPrefix: "master", fqdn: "master.westus.cloudapp.azure.com" },
    agentPoolProfiles: [
      { name: "agentpool1", count: 1, dnsPrefix: "agent", vmSize: "Standard_D2_v2", fqdn: "agent.westus.cloudapp.azure.com" },
    ],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAAB3Nza test-key" }] },
    },
  },
};

export const SERVICE_LIST: ContainerServiceListResult = { value: [SERVICE] };

export const SERVICE_BODY: ContainerService = {
  location: LOCATION,
  tags: { env: "test" },
  properties: {
    orchestratorProfile: { orchestratorType: "DCOS" },
    masterProfile: { dnsPrefix: "master" },
    agentPoolProfiles: [{ name: "agentpool1", dnsPrefix: "agent", vmSize: "Standard_A1" }],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAAB3Nza test-key" }] },
    },
  },
};
