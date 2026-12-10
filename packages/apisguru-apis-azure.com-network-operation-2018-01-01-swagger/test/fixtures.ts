import type { OperationListResult } from "../src/client";

export const BASE_URL = "https://management.azure.com";
export const OPERATIONS_TEMPLATE = "/providers/Microsoft.Network/operations";

export const OPERATIONS_PAGE: OperationListResult = {
  value: [
    {
      name: "Microsoft.Network/localnetworkgateways/read",
      display: {
        provider: "Microsoft Network",
        resource: "LocalNetworkGateway",
        operation: "Get LocalNetworkGateway",
        description: "Gets LocalNetworkGateway",
      },
    },
    {
      name: "Microsoft.Network/localnetworkgateways/write",
      display: {
        provider: "Microsoft Network",
        resource: "LocalNetworkGateway",
        operation: "Create or update LocalNetworkGateway",
        description: "Creates or updates an existing LocalNetworkGateway",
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
              unit: "Count",
              aggregationType: "Total",
              fillGapWithZero: false,
              availabilities: [{ timeGrain: "00:01:00", retention: "00:00:00", blobDuration: "01:00:00" }],
            },
          ],
        },
      },
    },
  ],
};

export const SECOND_PAGE_LINK = `${BASE_URL}${OPERATIONS_TEMPLATE}?api-version=2018-01-01&$skiptoken=page2`;

export const OPERATIONS_FIRST_PAGE: OperationListResult = {
  ...OPERATIONS_PAGE,
  nextLink: SECOND_PAGE_LINK,
};

export const OPERATIONS_SECOND_PAGE: OperationListResult = {
  value: [
    {
      name: "Microsoft.Network/networkSecurityGroups/providers/Microsoft.Insights/logDefinitions/read",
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
          ],
        },
      },
    },
  ],
};
