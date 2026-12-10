import type {
  Configuration,
  ConfigurationListResult,
  Database,
  DatabaseListResult,
  FirewallRule,
  FirewallRuleListResult,
  NameAvailability,
  OperationListResult,
  PerformanceTierListResult,
  Server,
  ServerListResult,
  ServerSecurityAlertPolicy,
  VirtualNetworkRule,
  VirtualNetworkRuleListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestGroup";
export const SERVER_NAME = "testserver";
export const LOCATION = "WestUS";
export const CONFIG_NAME = "array_nulls";
export const DATABASE_NAME = "db1";
export const FIREWALL_RULE_NAME = "rule1";
export const VNET_RULE_NAME = "vnet-firewall-rule";

const SERVER_BASE = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DBforPostgreSQL/servers/${SERVER_NAME}`;

export const SERVER_PATH = SERVER_BASE;
export const CONFIGURATION_PATH = `${SERVER_BASE}/configurations/${CONFIG_NAME}`;
export const DATABASE_PATH = `${SERVER_BASE}/databases/${DATABASE_NAME}`;
export const FIREWALL_RULE_PATH = `${SERVER_BASE}/firewallRules/${FIREWALL_RULE_NAME}`;
export const VNET_RULE_PATH = `${SERVER_BASE}/virtualNetworkRules/${VNET_RULE_NAME}`;

export const SERVER: Server = {
  id: SERVER_PATH,
  location: "westus",
  name: SERVER_NAME,
  type: "Microsoft.DBforPostgreSQL/servers",
  sku: { capacity: 1, family: "Gen4", name: "B_Gen4_1", tier: "Basic" },
  properties: {
    administratorLogin: "testuser",
    earliestRestoreDate: "2018-03-04T21:00:58.9243541+00:00",
    fullyQualifiedDomainName: `${SERVER_NAME}.postgres.database.azure.com`,
    masterServerId: "",
    replicationRole: "",
    sslEnforcement: "Enabled",
    storageProfile: { backupRetentionDays: 10, geoRedundantBackup: "Disabled", storageMB: 5120 },
    userVisibleState: "Ready",
    version: "9.5",
  },
};

export const SERVER_LIST: ServerListResult = { value: [SERVER] };

export const NAME_AVAILABILITY: NameAvailability = {
  message: "",
  nameAvailable: true,
  reason: "",
};

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.DBforPostgreSQL/servers/read",
      display: {
        provider: "Microsoft DB for PostgreSQL",
        resource: "PostgreSQL Server",
        operation: "List/Get PostgreSQL Servers",
        description: "Return the list of servers or gets the properties for the specified server.",
      },
      origin: "user",
    },
  ],
};

export const PERFORMANCE_TIERS: PerformanceTierListResult = {
  value: [
    {
      id: "Basic",
      serviceLevelObjectives: [
        {
          edition: "Basic",
          hardwareGeneration: "Gen4",
          id: "B_Gen4_1",
          maxBackupRetentionDays: 35,
          maxStorageMB: 1048576,
          minBackupRetentionDays: 7,
          minStorageMB: 5120,
          vCore: 1,
        },
      ],
    },
  ],
};

export const CONFIGURATION: Configuration = {
  id: CONFIGURATION_PATH,
  name: CONFIG_NAME,
  type: "Microsoft.DBforPostgreSQL/servers/configurations",
  properties: {
    allowedValues: "on,off",
    dataType: "Boolean",
    defaultValue: "on",
    description: "Enable input of NULL elements in arrays.",
    source: "system-default",
    value: "on",
  },
};

export const CONFIGURATION_LIST: ConfigurationListResult = { value: [CONFIGURATION] };

export const DATABASE: Database = {
  id: DATABASE_PATH,
  name: DATABASE_NAME,
  type: "Microsoft.DBforPostgreSQL/servers/databases",
  properties: { charset: "UTF8", collation: "English_United States.1252" },
};

export const DATABASE_LIST: DatabaseListResult = { value: [DATABASE] };

export const FIREWALL_RULE: FirewallRule = {
  id: FIREWALL_RULE_PATH,
  name: FIREWALL_RULE_NAME,
  type: "Microsoft.DBforPostgreSQL/servers/firewallRules",
  properties: { endIpAddress: "255.255.255.255", startIpAddress: "0.0.0.0" },
};

export const FIREWALL_RULE_LIST: FirewallRuleListResult = { value: [FIREWALL_RULE] };

export const SECURITY_ALERT_POLICY: ServerSecurityAlertPolicy = {
  id: `${SERVER_BASE}/securityAlertPolicies/Default`,
  name: "Default",
  type: "Microsoft.DBforPostgreSQL/servers/securityAlertPolicies",
  properties: {
    disabledAlerts: ["Access_Anomaly"],
    emailAccountAdmins: true,
    emailAddresses: ["test@microsoft.com"],
    retentionDays: 0,
    state: "Disabled",
    storageEndpoint: "https://mystorage.blob.core.windows.net",
  },
};

export const VNET_RULE: VirtualNetworkRule = {
  id: VNET_RULE_PATH,
  name: VNET_RULE_NAME,
  type: "Microsoft.DBforPostgreSQL/servers/virtualNetworkRules",
  properties: {
    ignoreMissingVnetServiceEndpoint: false,
    state: "Ready",
    virtualNetworkSubnetId:
      "/subscriptions/ffffffff-ffff-ffff-ffff-ffffffffffff/resourceGroups/TestGroup/providers/Microsoft.Network/virtualNetworks/testvnet/subnets/testsubnet",
  },
};

export const VNET_RULE_LIST: VirtualNetworkRuleListResult = {
  value: [VNET_RULE],
  nextLink: "",
};
