import type { NetworkInterface, NetworkInterfaceListResult } from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const SCALE_SET = "testvmss";
export const VM_INDEX = "0";
export const NIC_NAME = "nic-0";

export const SCALE_SET_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.Compute/virtualMachineScaleSets/${SCALE_SET}`;
export const VM_PATH = `${SCALE_SET_PATH}/virtualMachines/${VM_INDEX}`;
export const NIC_PATH = `${VM_PATH}/networkInterfaces/${NIC_NAME}`;

export const NETWORK_INTERFACE: NetworkInterface = {
  id: NIC_PATH,
  name: NIC_NAME,
  type: "Microsoft.Network/networkInterfaces",
  location: "westus",
  etag: "W/\"etag-1\"",
  tags: { purpose: "test" },
  properties: {
    macAddress: "00-0D-3A-12-34-56",
    primary: true,
    provisioningState: "Succeeded",
    resourceGuid: "9f8e7d6c-1234-4abc-9def-0123456789ab",
    ipConfigurations: [{ id: `${NIC_PATH}/ipConfigurations/ipconfig1`, name: "ipconfig1" }],
    virtualMachine: { id: `${SCALE_SET_PATH}/virtualMachines/${VM_INDEX}` },
  },
};

export const NETWORK_INTERFACE_LIST: NetworkInterfaceListResult = {
  value: [NETWORK_INTERFACE],
  nextLink: `https://management.azure.com${VM_PATH}/networkInterfaces?api-version=2016-09-01&page=2`,
};
