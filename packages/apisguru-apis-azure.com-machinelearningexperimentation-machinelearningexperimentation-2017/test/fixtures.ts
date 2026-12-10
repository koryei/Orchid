import type {
  Account,
  AccountListResult,
  OperationListResult,
  Project,
  ProjectListResult,
  Workspace,
  WorkspaceListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const ACCOUNT_NAME = "testaccount1";
export const WORKSPACE_NAME = "testspace1";
export const PROJECT_NAME = "testproject1";
export const LOCATION = "eastus";
export const API_VERSION = "2017-05-01-preview";

export const ACCOUNT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearningExperimentation/accounts/${ACCOUNT_NAME}`;
export const WORKSPACE_PATH = `${ACCOUNT_PATH}/workspaces/${WORKSPACE_NAME}`;
export const PROJECT_PATH = `${WORKSPACE_PATH}/projects/${PROJECT_NAME}`;

export const ACCOUNT: Account = {
  id: ACCOUNT_PATH,
  location: LOCATION,
  name: ACCOUNT_NAME,
  type: "Microsoft.MachineLearningExperimentation/accounts",
  tags: { purpose: "test" },
  properties: {
    accountId: "account-id-1",
    creationDate: "2017-03-01T23:14:37.0707808Z",
    description: "team account",
    discoveryUri: "http://example.com",
    friendlyName: "friendly-account",
    keyVaultId: "/subscriptions/x/providers/Microsoft.KeyVault/vaults/kv1",
    provisioningState: "Succeeded",
    seats: "2",
    storageAccount: {
      accessKey: "key",
      storageAccountId: "/subscriptions/x/providers/Microsoft.Storage/storageAccounts/sa1",
    },
    vsoAccountId: "/subscriptions/x/providers/microsoft.visualstudio/account/vso1",
  },
};

export const ACCOUNT_LIST: AccountListResult = { value: [ACCOUNT] };

export const WORKSPACE: Workspace = {
  id: WORKSPACE_PATH,
  location: LOCATION,
  name: WORKSPACE_NAME,
  type: "Microsoft.MachineLearningExperimentation/accounts/workspaces",
  properties: {
    accountId: "account-id-1",
    creationDate: "2017-03-01T23:14:37.0707808Z",
    friendlyName: "friendly-workspace",
    provisioningState: "Succeeded",
    workspaceId: "workspace-id-1",
  },
};

export const WORKSPACE_LIST: WorkspaceListResult = { value: [WORKSPACE] };

export const PROJECT: Project = {
  id: PROJECT_PATH,
  location: LOCATION,
  name: PROJECT_NAME,
  type: "Microsoft.MachineLearningExperimentation/accounts/workspaces/projects",
  properties: {
    accountId: "account-id-1",
    creationDate: "2017-03-01T23:14:37.0707808Z",
    friendlyName: "friendly-project",
    gitrepo: "https://github.com/example/repo",
    projectId: "project-id-1",
    provisioningState: "Succeeded",
    workspaceId: "workspace-id-1",
  },
};

export const PROJECT_LIST: ProjectListResult = { value: [PROJECT] };

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.MachineLearningExperimentation/accounts/read",
      display: {
        provider: "Microsoft.MachineLearningExperimentation",
        resource: "accounts",
        operation: "read",
        description: "Read team accounts",
      },
    },
  ],
};
