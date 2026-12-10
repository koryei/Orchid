export const SUB_ID = "00000000-0000-0000-0000-000000000000";
export const RESOURCE_GROUP = "myResourceGroup";
export const CLUSTER_NAME = "myCluster";
export const LOCATION = "West US";
export const API_VERSION = "2017-08-01-preview";

export const CLUSTER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/${CLUSTER_NAME}`;

export const CLUSTER = {
  id: CLUSTER_PATH,
  location: LOCATION,
  name: CLUSTER_NAME,
  type: "Microsoft.MachineLearningCompute/operationalizationClusters",
  tags: { key1: "alpha" },
  properties: {
    clusterType: "ACS",
    description: "My Operationalization Cluster",
    provisioningState: "Succeeded",
    containerService: {
      agentCount: 2,
      agentVmSize: "Standard_D2_v2",
      clusterFqdn: "mycluster.example.test",
      masterCount: 3,
      orchestratorType: "Kubernetes",
    },
  },
} as const;

export const CLUSTER_LIST = {
  nextLink: "https://next.example.test/page2",
  value: [CLUSTER],
};

export const AVAILABLE_OPERATIONS = {
  value: [
    {
      name: "Microsoft.MachineLearningCompute/operationalizationClusters/read",
      origin: "user,system",
      display: {
        provider: "Microsoft Machine Learning Compute Management",
        resource: "Machine Learning Compute Operationalization Cluster",
        operation: "Read the operationalization cluster",
        description: "Read any operationalization cluster",
      },
    },
  ],
};

export const UPDATES_AVAILABLE = { updatesAvailable: "Yes" };

export const CLUSTER_CREDENTIALS = {
  appInsights: { appId: "example-app-id", instrumentationKey: "example-instrumentation-key" },
  containerRegistry: {
    loginServer: "mycluster.example.io",
    password: "placeholder-password",
    password2: "placeholder-password-2",
    username: "placeholder-user",
  },
  containerService: {
    acsKubeConfig: "placeholder-kube-config",
    imagePullSecretName: "placeholder-pull-secret",
  },
  storageAccount: {
    primaryKey: "placeholder-primary-key",
    secondaryKey: "placeholder-secondary-key",
    resourceId: "/subscriptions/example/resourceGroups/example/providers/Microsoft.Storage/storageAccounts/example",
  },
};

export const UPDATE_SYSTEM_SERVICES = {
  updateStartedOn: "2017-05-04T07:12:28.191Z",
  updateCompletedOn: "2017-05-04T07:13:28.191Z",
  updateStatus: "Succeeded",
};
