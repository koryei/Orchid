import type { GeoBackupPolicy, GeoBackupPolicyListResult } from "../src/client";

export const SUB_ID = "00000000-1111-2222-3333-444444444444";
export const RG = "sqlcrudtest-4799";
export const SERVER_NAME = "sqlcrudtest-5961";
export const DATABASE_NAME = "testdw";
export const POLICY_NAME = "Default" as const;

export const DATABASE_TEMPLATE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}`;
export const POLICIES_TEMPLATE = `${DATABASE_TEMPLATE}/geoBackupPolicies`;
export const POLICY_TEMPLATE = `${POLICIES_TEMPLATE}/{geoBackupPolicyName}`;

export const DATABASE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Sql/servers/${SERVER_NAME}/databases/${DATABASE_NAME}`;
export const POLICIES_PATH = `${DATABASE_PATH}/geoBackupPolicies`;
export const POLICY_PATH = `${POLICIES_PATH}/${POLICY_NAME}`;

export const POLICY: GeoBackupPolicy = {
  id: POLICY_PATH,
  location: "Central US",
  name: POLICY_NAME,
  properties: { state: "Enabled", storageType: "Premium" },
  type: "Microsoft.Sql/servers/databases/geoBackupPolicies",
};

export const POLICIES: GeoBackupPolicyListResult = { value: [POLICY] };

export const DATABASE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  serverName: SERVER_NAME,
  databaseName: DATABASE_NAME,
} as const;

export const POLICY_PARAMS = { ...DATABASE_PARAMS, geoBackupPolicyName: POLICY_NAME } as const;

export const UPDATE_BODY: GeoBackupPolicy = {
  name: POLICY_NAME,
  properties: { state: "Disabled" },
  type: "Microsoft.Sql/servers/databases/geoBackupPolicies",
};
