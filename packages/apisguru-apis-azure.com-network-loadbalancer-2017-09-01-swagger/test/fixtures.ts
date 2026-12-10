import type {
  BackendAddressPool,
  FrontendIPConfiguration,
  InboundNatRule,
  LoadBalancer,
  LoadBalancerListResult,
  LoadBalancingRule,
  NetworkInterfaceListResult,
  Probe,
} from "../src/client";

export const SUB_ID = "00000000-0000-0000-0000-000000000000";
export const RESOURCE_GROUP = "rg1";
export const LB_NAME = "lb1";
export const CHILD_NAME = "child1";

export const LB_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/loadBalancers/${LB_NAME}`;

export const LB: LoadBalancer = {
  id: LB_PATH,
  location: "westus",
  name: LB_NAME,
  type: "Microsoft.Network/loadBalancers",
  etag: "W/\"00000000-0000-0000-0000-000000000000\"",
  tags: { purpose: "test" },
  sku: { name: "Basic" },
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "11111111-1111-1111-1111-111111111111",
  },
};

export const LB_LIST: LoadBalancerListResult = { value: [LB] };

export const BACKEND_POOL: BackendAddressPool = {
  id: `${LB_PATH}/backendAddressPools/${CHILD_NAME}`,
  name: CHILD_NAME,
  etag: "W/\"1\"",
  properties: { provisioningState: "Succeeded" },
};

export const FRONTEND: FrontendIPConfiguration = {
  id: `${LB_PATH}/frontendIPConfigurations/${CHILD_NAME}`,
  name: CHILD_NAME,
  properties: {
    privateIPAllocationMethod: "Dynamic",
    privateIPAddress: "10.0.1.4",
    provisioningState: "Succeeded",
  },
};

export const NAT_RULE: InboundNatRule = {
  id: `${LB_PATH}/inboundNatRules/${CHILD_NAME}`,
  name: CHILD_NAME,
  properties: {
    backendPort: 3389,
    frontendPort: 3390,
    protocol: "Tcp",
    enableFloatingIP: false,
    idleTimeoutInMinutes: 4,
    provisioningState: "Succeeded",
  },
};

export const LB_RULE: LoadBalancingRule = {
  id: `${LB_PATH}/loadBalancingRules/${CHILD_NAME}`,
  name: CHILD_NAME,
  properties: { frontendPort: 80, backendPort: 80, protocol: "Tcp", provisioningState: "Succeeded" },
};

export const PROBE: Probe = {
  id: `${LB_PATH}/probes/${CHILD_NAME}`,
  name: CHILD_NAME,
  properties: {
    port: 80,
    protocol: "Http",
    intervalInSeconds: 15,
    numberOfProbes: 2,
    requestPath: "healthcheck.aspx",
    provisioningState: "Succeeded",
  },
};

export const NIC_LIST: NetworkInterfaceListResult = {
  value: [
    {
      id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkInterfaces/nic1`,
      name: "nic1",
      location: "westus",
      properties: { provisioningState: "Succeeded", primary: true },
    },
  ],
};
