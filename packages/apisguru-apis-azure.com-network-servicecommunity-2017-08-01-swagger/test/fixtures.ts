import type { BgpServiceCommunityListResult } from "../src/client";

export const SUB_ID = "subid";
export const API_VERSION = "2017-08-01";

export const COMMUNITIES_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/bgpServiceCommunities`;

export const SERVICE_COMMUNITIES: BgpServiceCommunityListResult = {
  value: [
    {
      id: `/subscriptions/${SUB_ID}/providers/Microsoft.Network/bgpServiceCommunities/skype`,
      name: "skype",
      type: "Microsoft.Network/bgpServiceCommunities",
      properties: {
        serviceName: "skype",
        bgpCommunities: [
          {
            communityName: "Skype For Business Online",
            communityPrefixes: ["13.67.56.225/32", "13.67.186.105/32"],
            communityValue: "12076:5030",
            isAuthorizedToUse: true,
            serviceGroup: "O365",
            serviceSupportedRegion: "Global",
          },
        ],
      },
    },
    {
      id: `/subscriptions/${SUB_ID}/providers/Microsoft.Network/bgpServiceCommunities/exchange`,
      name: "exchange",
      type: "Microsoft.Network/bgpServiceCommunities",
      properties: {
        serviceName: "exchange",
        bgpCommunities: [
          {
            communityName: "Exchange Online",
            communityPrefixes: ["13.67.56.225/32"],
            communityValue: "12076:5040",
            isAuthorizedToUse: true,
            serviceGroup: "O365",
            serviceSupportedRegion: "Global",
          },
        ],
      },
    },
  ],
};

export const PAGED_COMMUNITIES: BgpServiceCommunityListResult = {
  value: SERVICE_COMMUNITIES.value?.slice(0, 1),
  nextLink: `https://management.azure.com${COMMUNITIES_PATH}?api-version=${API_VERSION}&$skiptoken=abc`,
};
