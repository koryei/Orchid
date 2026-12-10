import type {
  SyncFullSchemaPropertiesListResult,
  SyncMember,
  SyncMemberListResult,
} from "../src/client";

export const SUB_ID = "00000000-1111-2222-3333-444444444444";
export const RG = "syncgroupcrud-65440";
export const SERVER = "syncgroupcrud-8475";
export const DATABASE = "syncgroupcrud-4328";
export const SYNC_GROUP = "syncgroupcrud-3187";
export const SYNC_MEMBER = "syncgroupcrud-4879";

export const SYNC_MEMBERS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Sql/servers/${SERVER}/databases/${DATABASE}/syncGroups/${SYNC_GROUP}/syncMembers`;
export const SYNC_MEMBER_PATH = `${SYNC_MEMBERS_PATH}/${SYNC_MEMBER}`;

export const GROUP_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  serverName: SERVER,
  databaseName: DATABASE,
  syncGroupName: SYNC_GROUP,
} as const;

export const MEMBER_PARAMS = { ...GROUP_PARAMS, syncMemberName: SYNC_MEMBER } as const;

export const SYNC_MEMBER_RESOURCE: SyncMember = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Sql/servers/${SERVER}/databases/${DATABASE}/syncGroups/${SYNC_GROUP}/syncMembers/${SYNC_MEMBER}`,
  name: SYNC_MEMBER,
  type: "Microsoft.Sql/servers/databases/syncGroups/syncMembers",
  properties: {
    databaseName: "syncgroupcrud-7421",
    databaseType: "AzureSqlDatabase",
    serverName: "syncgroupcrud-3379.database.windows.net",
    syncDirection: "Bidirectional",
    syncState: "UnProvisioned",
    userName: "myUser",
  },
};

export const SYNC_MEMBER_LIST: SyncMemberListResult = {
  value: [SYNC_MEMBER_RESOURCE],
  nextLink: "https://management.azure.com/next-page",
};

export const SYNC_MEMBER_REQUEST: SyncMember = {
  properties: {
    databaseName: "syncgroupcrud-7421",
    databaseType: "AzureSqlDatabase",
    serverName: "syncgroupcrud-3379.database.windows.net",
    syncDirection: "Bidirectional",
    userName: "myUser",
    password: "member-password",
  },
};

export const SCHEMAS: SyncFullSchemaPropertiesListResult = {
  value: [
    {
      lastUpdateTime: "2017-05-30T07:16:08.21Z",
      tables: [
        {
          columns: [
            {
              dataSize: "4",
              dataType: "int",
              hasError: false,
              isPrimaryKey: false,
              name: "intField",
              quotedName: "[intField]",
            },
            {
              dataSize: "100",
              dataType: "nvarchar",
              hasError: false,
              isPrimaryKey: false,
              name: "charField",
              quotedName: "[charField]",
            },
          ],
          errorId: "Schema_TableHasNoPrimaryKey",
          hasError: true,
          name: "dbo.myTable",
          quotedName: "[dbo].[myTable]",
        },
      ],
    },
  ],
};
