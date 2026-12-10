import type { NetworkProfile, NetworkProfileListResult } from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const PROFILE_NAME = "networkProfile1";

export const PROFILE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkProfiles/${PROFILE_NAME}`;

export const NETWORK_PROFILE: NetworkProfile = {
  etag: 'W/"4d705a71-752f-4e0a-8057-c02b125b1c08"',
  id: PROFILE_PATH,
  location: "centraluseuap",
  name: PROFILE_NAME,
  type: "Microsoft.Network/networkProfiles",
  tags: { tag1: "value1" },
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "1570d8b6-ab8a-4ad2-81d6-d2799b429cbf",
    containerNetworkInterfaceConfigurations: [
      {
        id: `${PROFILE_PATH}/containerNetworkInterfaceConfigurations/eth0`,
        name: "eth0",
        type: "Microsoft.Network/networkProfiles/containerNetworkInterfaceConfigurations",
        properties: {
          provisioningState: "Succeeded",
          containerNetworkInterfaces: [],
          ipConfigurations: [
            {
              name: "ipconfigprofile1",
              properties: {
                provisioningState: "Succeeded",
                subnet: {
                  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/networkProfileVnet/subnets/networkProfileSubnet1",
                },
              },
            },
          ],
        },
      },
    ],
    containerNetworkInterfaces: [],
  },
};

export const NETWORK_PROFILE_LIST: NetworkProfileListResult = {
  value: [NETWORK_PROFILE, { ...NETWORK_PROFILE, name: "networkProfile2", id: `${PROFILE_PATH}2` }],
};
