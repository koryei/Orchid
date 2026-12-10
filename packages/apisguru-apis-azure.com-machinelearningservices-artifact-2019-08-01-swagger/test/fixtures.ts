import type {
  Artifact,
  ArtifactContainerSas,
  ArtifactContentInformation,
  BatchArtifactContentInformationResult,
  PaginatedArtifactContentInformationList,
  PaginatedArtifactList,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const WORKSPACE = "mlworkspace";
export const ORIGIN = "ExperimentRun";
export const CONTAINER = "artifact-container";
export const ARTIFACT_PATH = "model/output.bin";

export const ROOT_PATH = `/artifact/v2.0/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearningServices/workspaces/${WORKSPACE}/artifacts`;
export const ITEM_PATH = `${ROOT_PATH}/${ORIGIN}/${CONTAINER}`;

export const ARTIFACT: Artifact = {
  artifactId: `${ORIGIN}/${CONTAINER}/${ARTIFACT_PATH}`,
  container: CONTAINER,
  origin: ORIGIN,
  path: ARTIFACT_PATH,
  etag: "0x8D9A1",
  createdTime: "2024-01-01T00:00:00Z",
  dataPath: { dataStoreName: "workspaceblobstore", relativePath: "artifact/model" },
};

export const ARTIFACT_LIST: PaginatedArtifactList = {
  value: [ARTIFACT],
  continuationToken: "next-token",
  nextLink: "https://azure.local/next",
};

export const CONTENT_INFORMATION: ArtifactContentInformation = {
  container: CONTAINER,
  origin: ORIGIN,
  path: ARTIFACT_PATH,
  contentUri: "https://storage.blob.core.windows.net/container/model/output.bin",
};

export const CONTENT_INFORMATION_LIST: PaginatedArtifactContentInformationList = {
  value: [CONTENT_INFORMATION],
  continuationToken: "info-token",
};

export const BATCH_RESULT: BatchArtifactContentInformationResult = {
  artifactContentInformation: { [`${ORIGIN}/${CONTAINER}/${ARTIFACT_PATH}`]: CONTENT_INFORMATION },
  artifacts: { [`${ORIGIN}/${CONTAINER}/${ARTIFACT_PATH}`]: ARTIFACT },
  errors: {},
};

export const CONTAINER_SAS: ArtifactContainerSas = {
  containerSas: "sv=2024-01-01&sig=abc",
  containerUri: "https://storage.blob.core.windows.net/container",
  artifactPrefix: "artifact",
  prefix: "blobs",
};

export const ERROR_BODY = {
  error: { code: "UserError", message: "The artifact was not found." },
  environment: "test",
  location: "westus",
};
