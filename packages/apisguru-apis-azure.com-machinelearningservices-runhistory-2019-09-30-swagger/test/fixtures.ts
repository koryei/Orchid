import type {
  Artifact,
  ArtifactContentInformation,
  Experiment,
  PaginatedArtifactList,
  PaginatedRunList,
  PaginatedRunMetricList,
  Run,
  RunDetails,
  RunMetric,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "test-rg";
export const WORKSPACE = "test-workspace";
export const EXPERIMENT_NAME = "test-experiment";
export const EXPERIMENT_ID = "exp-0001";
export const RUN_ID = "run-0001";
export const METRIC_ID = "3f2504e0-4f89-11d3-9a0c-0305e82c3301";

export const WORKSPACE_PATH = `/history/v1.0/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearningServices/workspaces/${WORKSPACE}`;
export const EXPERIMENT_PATH = `${WORKSPACE_PATH}/experiments/${EXPERIMENT_NAME}`;
export const RUN_PATH = `${EXPERIMENT_PATH}/runs/${RUN_ID}`;
export const ARTIFACT_PATH = `${RUN_PATH}/artifacts`;

export const EXPERIMENT: Experiment = {
  experimentId: EXPERIMENT_ID,
  name: EXPERIMENT_NAME,
  description: "An experiment used by the mock tests",
  createdUtc: "2024-01-01T00:00:00Z",
  latestCreatedRunId: RUN_ID,
  latestCreatedRunCreatedUtc: "2024-01-01T00:05:00Z",
  tags: { team: "orchid" },
};

export const RUN: Run = {
  runId: RUN_ID,
  name: "run-name",
  experimentId: EXPERIMENT_ID,
  status: "Completed",
  runNumber: 1,
  revision: 2,
  createdUtc: "2024-01-01T00:00:00Z",
  startTimeUtc: "2024-01-01T00:00:10Z",
  endTimeUtc: "2024-01-01T00:10:00Z",
  tags: { env: "test" },
  properties: { owner: "orchid" },
};

export const RUN_DETAILS: RunDetails = {
  runId: RUN_ID,
  status: "Completed",
  properties: { owner: "orchid" },
  tags: { env: "test" },
  logFiles: { "stdout.txt": "https://storage.blob.core.windows.net/logs/stdout.txt" },
  warnings: [{ source: "sdk", message: "deprecated option" }],
};

export const RUN_LIST: PaginatedRunList = {
  value: [RUN],
  continuationToken: "next-token",
  nextLink: "https://azure.local/next",
};

export const RUN_METRIC: RunMetric = {
  metricId: METRIC_ID,
  runId: RUN_ID,
  name: "accuracy",
  metricType: "float",
  numCells: 1,
  cells: [{ value: 0.98 }],
};

export const RUN_METRIC_LIST: PaginatedRunMetricList = {
  value: [RUN_METRIC],
  continuationToken: "metric-token",
};

export const ARTIFACT: Artifact = {
  artifactId: "ExperimentRun/container/path/to/file.txt",
  origin: "ExperimentRun",
  container: "container",
  path: "path/to/file.txt",
  etag: "etag-1",
};

export const ARTIFACT_LIST: PaginatedArtifactList = {
  value: [ARTIFACT],
  continuationToken: "artifact-token",
};

export const ARTIFACT_CONTENT: ArtifactContentInformation = {
  container: "container",
  path: "path/to/file.txt",
  origin: "ExperimentRun",
  contentUri: "https://storage.blob.core.windows.net/container/path/to/file.txt",
};

export const SAS_URI = "https://storage.blob.core.windows.net/container/path/to/file.txt?sig=abc";

export const SUBSCRIPTION_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  workspaceName: WORKSPACE,
} as const;

export const EXPERIMENT_PARAMS = {
  ...SUBSCRIPTION_PARAMS,
  experimentName: EXPERIMENT_NAME,
} as const;

export const RUN_PARAMS = {
  ...EXPERIMENT_PARAMS,
  runId: RUN_ID,
} as const;
