import type { LoadBalancer, LoadBalancerListResult } from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const LOAD_BALANCER_NAME = "test-lb";
export const LOCATION = "westus";

export const SUBSCRIPTION_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
export const RESOURCE_GROUP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
export const LOAD_BALANCER_TEMPLATE = `${RESOURCE_GROUP_TEMPLATE}/{loadBalancerName}`;

export const SUBSCRIPTION_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/loadBalancers`;
export const RESOURCE_GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/loadBalancers`;
export const LOAD_BALANCER_PATH = `${RESOURCE_GROUP_PATH}/${LOAD_BALANCER_NAME}`;

export const LOAD_BALANCER: LoadBalancer = {
  id: LOAD_BALANCER_PATH,
  location: LOCATION,
  name: LOAD_BALANCER_NAME,
  type: "Microsoft.Network/loadBalancers",
  tags: { purpose: "test" },
  etag: "W/\"etag-1\"",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000001",
    frontendIPConfigurations: [
      {
        id: `${LOAD_BALANCER_PATH}/frontendIPConfigurations/fe-1`,
        name: "fe-1",
        properties: {
          privateIPAddress: "10.0.0.4",
          privateIPAllocationMethod: "Dynamic",
          provisioningState: "Succeeded",
          inboundNatRules: [{ id: `${LOAD_BALANCER_PATH}/inboundNatRules/rule-1` }],
        },
      },
    ],
    backendAddressPools: [
      {
        id: `${LOAD_BALANCER_PATH}/backendAddressPools/pool-1`,
        name: "pool-1",
        properties: {
          backendIPConfigurations: [{ id: "/subscriptions/x/resourceGroups/y/nics/nic-1" }],
          provisioningState: "Succeeded",
        },
      },
    ],
    loadBalancingRules: [
      {
        id: `${LOAD_BALANCER_PATH}/loadBalancingRules/lb-rule-1`,
        name: "lb-rule-1",
        properties: {
          protocol: "Tcp",
          frontendPort: 80,
          backendPort: 8080,
          loadDistribution: "Default",
          idleTimeoutInMinutes: 4,
          provisioningState: "Succeeded",
        },
      },
    ],
    inboundNatRules: [
      {
        id: `${LOAD_BALANCER_PATH}/inboundNatRules/rule-1`,
        name: "rule-1",
        properties: {
          protocol: "Tcp",
          frontendPort: 3389,
          backendPort: 3389,
          enableFloatingIP: false,
          provisioningState: "Succeeded",
        },
      },
    ],
    inboundNatPools: [
      {
        id: `${LOAD_BALANCER_PATH}/inboundNatPools/pool-1`,
        name: "pool-1",
        properties: {
          protocol: "Tcp",
          frontendPortRangeStart: 50000,
          frontendPortRangeEnd: 50100,
          backendPort: 3389,
          provisioningState: "Succeeded",
        },
      },
    ],
    outboundNatRules: [
      {
        id: `${LOAD_BALANCER_PATH}/outboundNatRules/out-1`,
        name: "out-1",
        properties: { backendAddressPool: { id: `${LOAD_BALANCER_PATH}/backendAddressPools/pool-1` } },
      },
    ],
    probes: [
      {
        id: `${LOAD_BALANCER_PATH}/probes/probe-1`,
        name: "probe-1",
        properties: {
          protocol: "Http",
          port: 80,
          requestPath: "/health",
          intervalInSeconds: 15,
          numberOfProbes: 2,
          provisioningState: "Succeeded",
        },
      },
    ],
  },
};

export const LOAD_BALANCER_LIST: LoadBalancerListResult = {
  value: [LOAD_BALANCER],
  nextLink: "https://management.azure.com/next?page=2",
};
