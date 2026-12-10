import type { OperationListResult } from "../src/client";

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.Network/localnetworkgateways/read",
      origin: "user,system",
      display: {
        provider: "Microsoft Network",
        resource: "LocalNetworkGateway",
        operation: "Get LocalNetworkGateway",
        description: "Gets LocalNetworkGateway",
      },
    },
    {
      name: "Microsoft.Network/networkInterfaces/providers/Microsoft.Insights/metricDefinitions/read",
      origin: "system",
      display: {
        provider: "Microsoft Network",
        resource: "Network Interface metric definition",
        operation: "Read Network Interface metric definitions",
        description: "Gets available metrics for the Network Interface",
      },
      properties: {
        serviceSpecification: {
          metricSpecifications: [
            {
              name: "BytesSentRate",
              displayName: "Bytes Sent",
              displayDescription: "Number of bytes the Network Interface sent",
              unit: "Count",
              aggregationType: "Total",
              fillGapWithZero: false,
              enableRegionalMdmAccount: false,
              isInternal: false,
              metricFilterPattern: "^__Ready__$",
              dimensions: [],
              availabilities: [
                { timeGrain: "00:01:00", retention: "00:00:00", blobDuration: "01:00:00" },
                { timeGrain: "01:00:00", retention: "00:00:00", blobDuration: "1.00:00:00" },
              ],
            },
          ],
        },
      },
    },
    {
      name: "Microsoft.Network/networksecuritygroups/providers/Microsoft.Insights/logDefinitions/read",
      origin: "system",
      display: {
        provider: "Microsoft Network",
        resource: "Network Security Groups Log Definitions",
        operation: "Get Network Security Group Event Log Definitions",
        description: "Gets the events for network security group",
      },
      properties: {
        serviceSpecification: {
          logSpecifications: [
            { name: "NetworkSecurityGroupEvent", displayName: "Network Security Group Event", blobDuration: "PT1H" },
            { name: "NetworkSecurityGroupRuleCounter", displayName: "Network Security Group Rule Counter", blobDuration: "PT1H" },
          ],
        },
      },
    },
  ],
};

export const SECOND_PAGE: OperationListResult = {
  nextLink: "https://management.azure.com/providers/Microsoft.Network/operations?$skiptoken=page-three",
  value: [
    {
      name: "Microsoft.Network/virtualNetworks/read",
      display: { provider: "Microsoft Network", resource: "VirtualNetwork", operation: "Get VirtualNetwork" },
    },
  ],
};

export const FINAL_PAGE: OperationListResult = {
  value: [
    {
      name: "Microsoft.Network/publicIPAddresses/read",
      display: { provider: "Microsoft Network", resource: "PublicIPAddress", operation: "Get PublicIPAddress" },
    },
  ],
};

export const API_VERSION = "2017-11-01";
