import type {
  AvailableProvidersList,
  AzureReachabilityReport,
  ConnectionMonitorListResult,
  ConnectionMonitorQueryResult,
  ConnectionMonitorResult,
  ConnectivityInformation,
  FlowLogInformation,
  NetworkWatcher,
  NetworkWatcherListResult,
  NextHopResult,
  PacketCaptureListResult,
  PacketCaptureQueryStatusResult,
  PacketCaptureResult,
  SecurityGroupViewResult,
  Topology,
  TroubleshootingResult,
  VerificationIPFlowResult,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RG = "rg1";
export const NW = "nw1";
export const CM = "cm1";
export const PC = "pc1";

export const WATCHERS =
  `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers`;
export const WATCHER = `${WATCHERS}/${NW}`;
export const CONNECTION_MONITORS = `${WATCHER}/connectionMonitors`;
export const CONNECTION_MONITOR = `${CONNECTION_MONITORS}/${CM}`;
export const PACKET_CAPTURES = `${WATCHER}/packetCaptures`;
export const PACKET_CAPTURE = `${PACKET_CAPTURES}/${PC}`;

export const TEMPLATES = {
  listAll: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
  watchers: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
  watcher:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
  connectionMonitors:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors",
  connectionMonitor:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
  packetCaptures:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures",
  packetCapture:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
} as const;

export const SERVICE = { subscriptionId: SUB_ID, resourceGroupName: RG, networkWatcherName: NW } as const;
export const CONNECTION_MONITOR_PARAMS = { ...SERVICE, connectionMonitorName: CM } as const;
export const PACKET_CAPTURE_PARAMS = { ...SERVICE, packetCaptureName: PC } as const;

export const WATCHER_RESOURCE: NetworkWatcher = {
  etag: 'W/"00000000-0000-0000-0000-000000000000"',
  id: WATCHER,
  location: "eastus",
  name: NW,
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.Network/networkWatchers",
};

export const WATCHER_LIST: NetworkWatcherListResult = { value: [WATCHER_RESOURCE] };

export const CONNECTION_MONITOR_RESOURCE: ConnectionMonitorResult = {
  etag: 'W/"00000000-0000-0000-0000-000000000000"',
  id: CONNECTION_MONITOR,
  location: "centraluseuap",
  name: CM,
  properties: {
    source: { port: 0, resourceId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Compute/virtualMachines/vm1" },
    destination: { address: "bing.com", port: 80 },
    autoStart: true,
    monitoringIntervalInSeconds: 60,
    monitoringStatus: "Running",
    provisioningState: "Succeeded",
  },
  type: "Microsoft.Network/networkWatchers/connectionMonitors",
};

export const CONNECTION_MONITOR_LIST: ConnectionMonitorListResult = { value: [CONNECTION_MONITOR_RESOURCE] };

export const CONNECTION_MONITOR_QUERY: ConnectionMonitorQueryResult = {
  states: [
    {
      connectionState: "Reachable",
      evaluationState: "Completed",
      hops: [
        {
          address: "10.1.1.4",
          id: "7dbbe7aa-60ba-4650-831e-63d775d38e9e",
          issues: [],
          nextHopIds: ["75c8d819-b208-4584-a311-1aa45ce753f9"],
          resourceId: "subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/nic0/ipConfigurations/ipconfig1",
          type: "Source",
        },
      ],
    },
  ],
};

export const PACKET_CAPTURE_RESOURCE: PacketCaptureResult = {
  etag: 'W/"00000000-0000-0000-0000-000000000000"',
  id: PACKET_CAPTURE,
  name: PC,
  properties: {
    target: "/subscriptions/subid/resourceGroups/rg2/providers/Microsoft.Compute/virtualMachines/vm1",
    storageLocation: { storageId: "/subscriptions/subid/resourceGroups/rg2/providers/Microsoft.Storage/storageAccounts/pcstore" },
    bytesToCapturePerPacket: 10000,
    timeLimitInSeconds: 100,
    totalBytesPerSession: 100000,
    provisioningState: "Updating",
  },
};

export const PACKET_CAPTURE_LIST: PacketCaptureListResult = { value: [PACKET_CAPTURE_RESOURCE] };

export const PACKET_CAPTURE_STATUS: PacketCaptureQueryStatusResult = {
  captureStartTime: "2016-01-08T03:42:33.3387305Z",
  id: PACKET_CAPTURE,
  name: PC,
  packetCaptureError: [],
  packetCaptureStatus: "Stopped",
  stopReason: "TimeExceeded",
};

export const CONNECTIVITY: ConnectivityInformation = {
  avgLatencyInMs: 1,
  connectionStatus: "Connected",
  hops: [{ address: "10.1.1.4", id: "7dbbe7aa", type: "Source" }],
  maxLatencyInMs: 4,
  minLatencyInMs: 1,
  probesFailed: 0,
  probesSent: 100,
};

export const IP_FLOW: VerificationIPFlowResult = { access: "Allow", ruleName: "Rule1" };

export const NEXT_HOP: NextHopResult = {
  nextHopIpAddress: "10.0.0.1",
  nextHopType: "VnetLocal",
  routeTableId: "/subscriptions/subid/resourceGroups/rg2/providers/Microsoft.Network/routeTables/rt1",
};

export const FLOW_LOG: FlowLogInformation = {
  targetResourceId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/nsg1",
  properties: {
    enabled: true,
    storageId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Storage/storageAccounts/st1",
  },
  flowAnalyticsConfiguration: {
    networkWatcherFlowAnalyticsConfiguration: {
      enabled: true,
      workspaceId: "00000000-0000-0000-0000-000000000000",
      workspaceRegion: "location1",
      workspaceResourceId:
        "/subscriptions/ws_subid/resourcegroups/ws_rg/providers/microsoft.operationalinsights/workspaces/ws1",
    },
  },
};

export const TROUBLESHOOT: TroubleshootingResult = {
  code: "UnHealthy",
  endTime: "2017-01-12T00:20:09.914Z",
  results: [{ id: "000000", reasonType: "VipUnResponsive", summary: "We are sorry, your VPN gateway is unreachable" }],
  startTime: "2017-01-12T00:19:47.0442834Z",
};

export const SECURITY_GROUP_VIEW: SecurityGroupViewResult = {
  networkInterfaces: [{ id: "/subscriptions/subid/resourceGroups/rg2/providers/Microsoft.Network/networkInterfaces/nic1" }],
};

export const TOPOLOGY: Topology = {
  createdDateTime: "2017-08-02T19:31:55.9461781Z",
  id: "ce592f46-8164-4bf2-ad36-b8e4acf6fb68",
  lastModified: "2017-05-27T00:00:13.2005337Z",
  resources: [{ id: "/subscriptions/subid/resourceGroups/rg2/providers/Microsoft.Compute/virtualMachines/MultiTierApp0", location: "westus", name: "MultiTierApp0" }],
};

export const PROVIDERS: AvailableProvidersList = {
  countries: [
    {
      countryName: "United States",
      providers: ["Frontier Communications of America, Inc. - ASN 5650"],
      states: [{ stateName: "washington", cities: [{ cityName: "seattle", providers: ["Comcast"] }] }],
    },
  ],
};

export const REACHABILITY: AzureReachabilityReport = {
  aggregationLevel: "State",
  providerLocation: { country: "United States", state: "washington" },
  reachabilityReport: [
    {
      azureLocation: "West US",
      provider: "Frontier Communications of America, Inc. - ASN 5650",
      latencies: [{ score: 94, timeStamp: "2017-09-07T00:00:00Z" }],
    },
  ],
};

export const WATCHER_BODY: NetworkWatcher = { location: "eastus", tags: { tag1: "value1" } };

export const CONNECTION_MONITOR_BODY = {
  location: "centraluseuap",
  properties: {
    source: { resourceId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Compute/virtualMachines/vm1", port: 0 },
    destination: { address: "bing.com", port: 80 },
    autoStart: true,
  },
} as const;

export const PACKET_CAPTURE_BODY = {
  properties: {
    target: "/subscriptions/subid/resourceGroups/rg2/providers/Microsoft.Compute/virtualMachines/vm1",
    storageLocation: { storageId: "/subscriptions/subid/resourceGroups/rg2/providers/Microsoft.Storage/storageAccounts/pcstore" },
    bytesToCapturePerPacket: 10000,
  },
} as const;
