import type { EndpointRow } from "./types";

/** Remaining single-resource methods (IAM, tensorboard, trial, publisher helpers). */
export const PART_3: readonly EndpointRow[] = [
  ["POST", "/v1beta1/{resource}:getIamPolicy", "aiplatform.projects.locations.publishers.models.getIamPolicy"],
  ["POST", "/v1beta1/{resource}:setIamPolicy", "aiplatform.projects.locations.notebookRuntimeTemplates.setIamPolicy"],
  ["POST", "/v1beta1/{resource}:testIamPermissions", "aiplatform.projects.locations.notebookRuntimeTemplates.testIamPermissions"],
  ["POST", "/v1beta1/{tensorboardExperiment}:write", "aiplatform.projects.locations.tensorboards.experiments.write"],
  ["POST", "/v1beta1/{tensorboardRun}:write", "aiplatform.projects.locations.tensorboards.experiments.runs.write"],
  ["POST", "/v1beta1/{tensorboardTimeSeries}:exportTensorboardTimeSeries", "aiplatform.projects.locations.tensorboards.experiments.runs.timeSeries.exportTensorboardTimeSeries"],
  ["GET", "/v1beta1/{tensorboardTimeSeries}:read", "aiplatform.projects.locations.tensorboards.experiments.runs.timeSeries.read"],
  ["GET", "/v1beta1/{tensorboard}:batchRead", "aiplatform.projects.locations.tensorboards.batchRead"],
  ["GET", "/v1beta1/{tensorboard}:readSize", "aiplatform.projects.locations.tensorboards.readSize"],
  ["GET", "/v1beta1/{tensorboard}:readUsage", "aiplatform.projects.locations.tensorboards.readUsage"],
  ["GET", "/v1beta1/{timeSeries}:readBlobData", "aiplatform.projects.locations.tensorboards.experiments.runs.timeSeries.readBlobData"],
  ["POST", "/v1beta1/{trialName}:addTrialMeasurement", "aiplatform.projects.locations.studies.trials.addTrialMeasurement"],
  ["POST", "/v1beta1/{trialName}:checkTrialEarlyStoppingState", "aiplatform.projects.locations.studies.trials.checkTrialEarlyStoppingState"],
];
