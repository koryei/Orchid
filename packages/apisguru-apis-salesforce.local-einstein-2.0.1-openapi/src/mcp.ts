/**
 * Semantic MCP server for the Salesforce Einstein Vision & Language API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link EinsteinClient}.
 */
import { z } from "zod";
import {
  EinsteinClient,
  type ClientConfig,
  type IntentPredictRequest,
  type SentimentPredictRequest,
  type ImageClassificationRequest,
  type ObjectDetectionRequest,
  type OAuthTokenRequest,
} from "./client.js";

const datasetId = z.string().min(1).describe("Dataset ID.");
const modelId = z.string().min(1).describe("Model ID.");
const deletionId = z.string().min(1).describe("Deletion ID returned by a delete call.");
const paging = {
  offset: z.string().optional().describe("Index of the first record to return."),
  count: z.string().optional().describe("Number of records to return."),
};

const filePart = z
  .union([z.string(), z.instanceof(Blob)])
  .describe("File content: a path/URL string or binary Blob part.");

const imageFile = z
  .union([z.string(), z.instanceof(Blob)])
  .describe("Local image file path, base64 content, or Blob part.");

const trainParams = z
  .object({
    trainSplitRatio: z.number().optional().describe("Ratio of data used to train vs test."),
    withFeedback: z.boolean().optional().describe("Include feedback examples in training."),
    withGlobalDatasetId: z.number().int().optional().describe("Global dataset to use additionally."),
  })
  .strict()
  .optional();

const datasetBase = {
  data: filePart.optional().describe("Path to the .csv, .tsv, .json or .zip file."),
  name: z.string().max(180).optional().describe("Name of the dataset."),
  path: z.string().optional().describe("URL of the file."),
};

const languageDatasetForm = z
  .object({
    ...datasetBase,
    type: z.enum(["text-intent", "text-sentiment"]).optional().describe("Type of dataset data."),
  })
  .strict();

const visionDatasetForm = z
  .object({
    ...datasetBase,
    type: z.enum(["image", "image-detection", "image-multi-label"]).optional().describe("Type of dataset data."),
  })
  .strict();

const languageTrainForm = z
  .object({
    algorithm: z.string().optional().describe("Algorithm used to train."),
    datasetId: z.number().int().optional().describe("ID of the dataset to train."),
    epochs: z.number().int().min(1).max(1000).optional().describe("Number of training iterations."),
    learningRate: z.number().optional().describe("Learning rate."),
    name: z.string().max(180).optional().describe("Name of the model."),
    trainParams,
  })
  .strict();

const languageRetrainForm = z
  .object({
    algorithm: z.string().optional().describe("Algorithm used to train."),
    epochs: z.number().int().min(1).max(1000).optional().describe("Number of training iterations."),
    learningRate: z.number().optional().describe("Learning rate."),
    modelId: z.string().min(1).describe("ID of the model to update."),
    trainParams,
  })
  .strict();

const intentRequest = z
  .object({
    document: z.string().min(1).describe("Text for which to return an intent prediction."),
    modelId: z.string().min(1).describe("ID of the intent model."),
    numResults: z.number().int().min(1).optional().describe("Number of probabilities to return."),
    sampleId: z.string().optional().describe("Tag returned in the response."),
  })
  .strict();

const sentimentRequest = z
  .object({
    document: z.string().min(1).describe("Text for which to return a sentiment prediction."),
    modelId: z.string().min(1).describe("ID of the sentiment model."),
    numResults: z.number().int().min(1).optional().describe("Number of probabilities to return."),
    sampleId: z.string().optional().describe("Tag returned in the response."),
  })
  .strict();

const imageClassificationRequest = z
  .object({
    modelId: z.string().min(1).describe("ID of the model that makes the prediction."),
    numResults: z.number().int().min(1).optional().describe("Number of probabilities to return."),
    sampleBase64Content: z.string().optional().describe("The image as a base64 string."),
    sampleId: z.string().optional().describe("Tag returned in the response."),
    sampleLocation: z.string().optional().describe("URL of the image file."),
  })
  .strict();

const objectDetectionRequest = z
  .object({
    modelId: z.string().min(1).describe("ID of the detection model."),
    sampleBase64Content: z.string().optional().describe("The image as a base64 string."),
    sampleId: z.string().optional().describe("Tag returned in the response."),
    sampleLocation: z.string().optional().describe("URL of the image file."),
  })
  .strict();

const oauthRequest = z
  .object({
    assertion: z.string().optional().describe("Encrypted payload identifying the caller."),
    grant_type: z
      .enum(["urn:ietf:params:oauth:grant-type:jwt-bearer", "refresh_token"])
      .optional()
      .describe("Authentication method."),
    refresh_token: z.string().optional().describe("Previously created refresh token."),
    scope: z.string().optional().describe("Set to 'offline' to generate a refresh token."),
    valid_for: z.number().int().optional().describe("Seconds until the access token expires."),
  })
  .strict();

const emptySchema = z.object({}).strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: EinsteinClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "einstein_getApiUsagePlansV2",
    description: "Returns prediction usage on a monthly basis for the current calendar month and future months.",
    method: "GET",
    path: "/v2/apiusage",
    operationId: "getApiUsagePlansV2",
    inputSchema: emptySchema,
    handler: (_input: Record<string, never>, { client }) => client.getApiUsage(),
  }),
  defineTool({
    name: "einstein_listDatasets",
    description: "Returns a list of language datasets and their labels created by the current user.",
    method: "GET",
    path: "/v2/language/datasets",
    operationId: "listDatasets",
    inputSchema: z
      .object({
        ...paging,
        global: z.boolean().optional().describe("Include global public datasets."),
      })
      .strict(),
    handler: (input: { offset?: string; count?: string; global?: boolean }, { client }) =>
      client.listLanguageDatasets(input),
  }),
  defineTool({
    name: "einstein_uploadDatasetAsync",
    description: "Creates a language dataset, labels and examples from a file, returning immediately.",
    method: "POST",
    path: "/v2/language/datasets/upload",
    operationId: "uploadDatasetAsync",
    inputSchema: languageDatasetForm,
    handler: (input: z.infer<typeof languageDatasetForm>, { client }) => client.uploadDatasetAsync(input),
  }),
  defineTool({
    name: "einstein_uploadDatasetSync",
    description: "Creates a language dataset, labels and examples from a file and waits for completion.",
    method: "POST",
    path: "/v2/language/datasets/upload/sync",
    operationId: "uploadDatasetSync",
    inputSchema: languageDatasetForm,
    handler: (input: z.infer<typeof languageDatasetForm>, { client }) => client.uploadDatasetSync(input),
  }),
  defineTool({
    name: "einstein_deleteDataset",
    description: "Deletes the specified language dataset and its associated labels and examples.",
    method: "DELETE",
    path: "/v2/language/datasets/{datasetId}",
    operationId: "deleteDataset",
    inputSchema: z.object({ datasetId }).strict(),
    handler: (input: { datasetId: string }, { client }) => client.deleteDataset(input.datasetId),
  }),
  defineTool({
    name: "einstein_getDataset",
    description: "Returns a single language dataset.",
    method: "GET",
    path: "/v2/language/datasets/{datasetId}",
    operationId: "getDataset",
    inputSchema: z.object({ datasetId }).strict(),
    handler: (input: { datasetId: string }, { client }) => client.getDataset(input.datasetId),
  }),
  defineTool({
    name: "einstein_getExamples",
    description: "Returns all the examples for the specified language dataset.",
    method: "GET",
    path: "/v2/language/datasets/{datasetId}/examples",
    operationId: "getExamples",
    inputSchema: z
      .object({
        datasetId,
        ...paging,
        source: z.enum(["all", "feedback", "upload"]).optional().describe("Filter examples by origin."),
      })
      .strict(),
    handler: (
      input: { datasetId: string; offset?: string; count?: string; source?: "all" | "feedback" | "upload" },
      { client }
    ) =>
      client.getExamples(input.datasetId, { offset: input.offset, count: input.count, source: input.source }),
  }),
  defineTool({
    name: "einstein_getTrainedModels",
    description: "Returns all language models for the specified dataset.",
    method: "GET",
    path: "/v2/language/datasets/{datasetId}/models",
    operationId: "getTrainedModels",
    inputSchema: z.object({ datasetId, ...paging }).strict(),
    handler: (input: { datasetId: string; offset?: string; count?: string }, { client }) =>
      client.getTrainedModels(input.datasetId, { offset: input.offset, count: input.count }),
  }),
  defineTool({
    name: "einstein_updateDatasetAsync",
    description: "Adds examples from a file to a language dataset.",
    method: "PUT",
    path: "/v2/language/datasets/{datasetId}/upload",
    operationId: "updateDatasetAsync",
    inputSchema: z
      .object({
        datasetId,
        data: filePart.optional().describe("Path to the file on a local drive."),
        type: z.string().optional().describe("URL of the file."),
      })
      .strict(),
    handler: (input: { datasetId: string; data?: string | Blob; type?: string }, { client }) =>
      client.updateDatasetAsync(input.datasetId, { data: input.data, type: input.type }),
  }),
  defineTool({
    name: "einstein_getLanguageDeletionStatus",
    description: "Returns the status of a language dataset or model deletion.",
    method: "GET",
    path: "/v2/language/deletion/{id}",
    operationId: "get",
    inputSchema: z.object({ id: deletionId }).strict(),
    handler: (input: { id: string }, { client }) => client.getDeletionStatus(input.id),
  }),
  defineTool({
    name: "einstein_getExamplesByLabel",
    description: "Returns all examples for the specified label, including feedback examples.",
    method: "GET",
    path: "/v2/language/examples",
    operationId: "getExamplesByLabel",
    inputSchema: z
      .object({
        labelId: z.string().optional().describe("Label ID."),
        ...paging,
      })
      .strict(),
    handler: (input: { labelId?: string; offset?: string; count?: string }, { client }) =>
      client.getExamplesByLabel(input),
  }),
  defineTool({
    name: "einstein_provideFeedback",
    description: "Adds a feedback example to the language dataset associated with the specified model.",
    method: "POST",
    path: "/v2/language/feedback",
    operationId: "provideFeedback",
    inputSchema: z
      .object({
        document: z.string().optional().describe("Intent or sentiment string to add to the dataset."),
        expectedLabel: z.string().optional().describe("Correct label for the example."),
        modelId: z.string().optional().describe("ID of the model that misclassified the example."),
        name: z.string().max(180).optional().describe("Name of the example."),
      })
      .strict(),
    handler: (input: { document?: string; expectedLabel?: string; modelId?: string; name?: string }, { client }) =>
      client.provideFeedback(input),
  }),
  defineTool({
    name: "einstein_intentMultipart",
    description: "Returns an intent prediction for the given string.",
    method: "POST",
    path: "/v2/language/intent",
    operationId: "intentMultipart",
    inputSchema: intentRequest,
    handler: (input: IntentPredictRequest, { client }) => client.intent(input),
  }),
  defineTool({
    name: "einstein_deleteModel",
    description: "Deletes the specified language model.",
    method: "DELETE",
    path: "/v2/language/models/{modelId}",
    operationId: "deleteModel",
    inputSchema: z.object({ modelId }).strict(),
    handler: (input: { modelId: string }, { client }) => client.deleteModel(input.modelId),
  }),
  defineTool({
    name: "einstein_getTrainedModelMetrics",
    description: "Returns the metrics for a language model.",
    method: "GET",
    path: "/v2/language/models/{modelId}",
    operationId: "getTrainedModelMetrics",
    inputSchema: z.object({ modelId }).strict(),
    handler: (input: { modelId: string }, { client }) => client.getTrainedModelMetrics(input.modelId),
  }),
  defineTool({
    name: "einstein_getTrainedModelLearningCurve",
    description: "Returns the metrics for each epoch in a language model.",
    method: "GET",
    path: "/v2/language/models/{modelId}/lc",
    operationId: "getTrainedModelLearningCurve",
    inputSchema: z.object({ modelId, ...paging }).strict(),
    handler: (input: { modelId: string; offset?: string; count?: string }, { client }) =>
      client.getTrainedModelLearningCurve(input.modelId, { offset: input.offset, count: input.count }),
  }),
  defineTool({
    name: "einstein_retrain",
    description: "Retrains a language dataset and updates a model, keeping the model ID.",
    method: "POST",
    path: "/v2/language/retrain",
    operationId: "retrain",
    inputSchema: languageRetrainForm,
    handler: (input: z.infer<typeof languageRetrainForm>, { client }) => client.retrain(input),
  }),
  defineTool({
    name: "einstein_sentimentMultipart",
    description: "Returns a sentiment prediction for the given string.",
    method: "POST",
    path: "/v2/language/sentiment",
    operationId: "sentimentMultipart",
    inputSchema: sentimentRequest,
    handler: (input: SentimentPredictRequest, { client }) => client.sentiment(input),
  }),
  defineTool({
    name: "einstein_train",
    description: "Trains a language dataset and creates a model.",
    method: "POST",
    path: "/v2/language/train",
    operationId: "train",
    inputSchema: languageTrainForm,
    handler: (input: z.infer<typeof languageTrainForm>, { client }) => client.train(input),
  }),
  defineTool({
    name: "einstein_getTrainStatusAndProgress",
    description: "Returns the status of a language model's training process.",
    method: "GET",
    path: "/v2/language/train/{modelId}",
    operationId: "getTrainStatusAndProgress",
    inputSchema: z.object({ modelId }).strict(),
    handler: (input: { modelId: string }, { client }) => client.getTrainStatusAndProgress(input.modelId),
  }),
  defineTool({
    name: "einstein_generateTokenV2",
    description: "Returns an OAuth access token or a refresh token.",
    method: "POST",
    path: "/v2/oauth2/token",
    operationId: "generateTokenV2",
    inputSchema: oauthRequest,
    handler: (input: OAuthTokenRequest, { client }) => client.generateToken(input),
  }),
  defineTool({
    name: "einstein_revokeRefreshTokenV2",
    description: "Deletes a refresh token.",
    method: "DELETE",
    path: "/v2/oauth2/tokens/{token}",
    operationId: "revokeRefreshTokenV2",
    inputSchema: z.object({ token: z.string().min(1).describe("The token to revoke.") }).strict(),
    handler: (input: { token: string }, { client }) => client.revokeRefreshToken(input.token),
  }),
  defineTool({
    name: "einstein_updateVisionDatasetBulkFeedback",
    description: "Adds feedback examples to the dataset associated with an object detection model.",
    method: "PUT",
    path: "/v2/vision/bulkfeedback",
    operationId: "updateDatasetAsync_1",
    inputSchema: z
      .object({
        data: filePart.optional().describe("Local .zip file to upload."),
        modelId: z.string().optional().describe("ID of the model that misclassified the images."),
      })
      .strict(),
    handler: (input: { data?: string | Blob; modelId?: string }, { client }) =>
      client.updateVisionDatasetBulkFeedback(input),
  }),
  defineTool({
    name: "einstein_listVisionDatasets",
    description: "Returns a list of vision datasets and their labels created by the current user.",
    method: "GET",
    path: "/v2/vision/datasets",
    operationId: "listDatasets_1",
    inputSchema: z
      .object({
        ...paging,
        global: z.boolean().optional().describe("Include global public datasets."),
      })
      .strict(),
    handler: (input: { offset?: string; count?: string; global?: boolean }, { client }) =>
      client.listVisionDatasets(input),
  }),
  defineTool({
    name: "einstein_createDataset",
    description: "Creates a vision dataset and, optionally, its labels.",
    method: "POST",
    path: "/v2/vision/datasets",
    operationId: "createDataset",
    inputSchema: z
      .object({
        labels: z.string().optional().describe("Comma-separated list of labels."),
        name: z.string().max(180).optional().describe("Name of the dataset."),
        type: z.enum(["image", "image-multi-label"]).optional().describe("Type of dataset data."),
      })
      .strict(),
    handler: (input: { labels?: string; name?: string; type?: "image" | "image-multi-label" }, { client }) =>
      client.createVisionDataset(input),
  }),
  defineTool({
    name: "einstein_uploadVisionDatasetAsync",
    description: "Creates a vision dataset, labels and examples from a .zip file, returning immediately.",
    method: "POST",
    path: "/v2/vision/datasets/upload",
    operationId: "uploadDatasetAsync_1",
    inputSchema: visionDatasetForm,
    handler: (input: z.infer<typeof visionDatasetForm>, { client }) => client.uploadVisionDatasetAsync(input),
  }),
  defineTool({
    name: "einstein_uploadVisionDatasetSync",
    description: "Creates a vision dataset, labels and examples from a .zip file and waits for completion.",
    method: "POST",
    path: "/v2/vision/datasets/upload/sync",
    operationId: "uploadDatasetSync_1",
    inputSchema: visionDatasetForm,
    handler: (input: z.infer<typeof visionDatasetForm>, { client }) => client.uploadVisionDatasetSync(input),
  }),
  defineTool({
    name: "einstein_deleteVisionDataset",
    description: "Deletes the specified vision dataset and its labels and examples.",
    method: "DELETE",
    path: "/v2/vision/datasets/{datasetId}",
    operationId: "deleteDataset_1",
    inputSchema: z.object({ datasetId }).strict(),
    handler: (input: { datasetId: string }, { client }) => client.deleteVisionDataset(input.datasetId),
  }),
  defineTool({
    name: "einstein_getVisionDataset",
    description: "Returns a single vision dataset.",
    method: "GET",
    path: "/v2/vision/datasets/{datasetId}",
    operationId: "getDataset_1",
    inputSchema: z.object({ datasetId }).strict(),
    handler: (input: { datasetId: string }, { client }) => client.getVisionDataset(input.datasetId),
  }),
  defineTool({
    name: "einstein_getVisionExamples",
    description: "Returns all the examples for the specified vision dataset.",
    method: "GET",
    path: "/v2/vision/datasets/{datasetId}/examples",
    operationId: "getExamples_1",
    inputSchema: z
      .object({
        datasetId,
        ...paging,
        source: z.enum(["all", "feedback", "upload"]).optional().describe("Filter examples by origin."),
      })
      .strict(),
    handler: (
      input: { datasetId: string; offset?: string; count?: string; source?: "all" | "feedback" | "upload" },
      { client }
    ) =>
      client.getVisionExamples(input.datasetId, {
        offset: input.offset,
        count: input.count,
        source: input.source,
      }),
  }),
  defineTool({
    name: "einstein_addExample",
    description: "Adds an example with the specified label to a vision dataset.",
    method: "POST",
    path: "/v2/vision/datasets/{datasetId}/examples",
    operationId: "addExample",
    inputSchema: z
      .object({
        datasetId,
        data: imageFile.optional().describe("Location of the local image file to upload."),
        labelId: z.number().int().optional().describe("ID of the label to add to the example."),
        name: z.string().max(180).optional().describe("Name of the example."),
      })
      .strict(),
    handler: (
      input: { datasetId: string; data?: string | Blob; labelId?: number; name?: string },
      { client }
    ) => client.addExample(input.datasetId, { data: input.data, labelId: input.labelId, name: input.name }),
  }),
  defineTool({
    name: "einstein_getVisionTrainedModels",
    description: "Returns all vision models for the specified dataset.",
    method: "GET",
    path: "/v2/vision/datasets/{datasetId}/models",
    operationId: "getTrainedModels_1",
    inputSchema: z.object({ datasetId, ...paging }).strict(),
    handler: (input: { datasetId: string; offset?: string; count?: string }, { client }) =>
      client.getVisionTrainedModels(input.datasetId, { offset: input.offset, count: input.count }),
  }),
  defineTool({
    name: "einstein_updateVisionDatasetAsync",
    description: "Adds examples from a .zip file to a vision dataset.",
    method: "PUT",
    path: "/v2/vision/datasets/{datasetId}/upload",
    operationId: "updateDatasetAsync_2",
    inputSchema: z
      .object({
        datasetId,
        data: imageFile.optional().describe("Location of the local image file to upload."),
        path: z.string().optional().describe("URL of the .zip file."),
      })
      .strict(),
    handler: (input: { datasetId: string; data?: string | Blob; path?: string }, { client }) =>
      client.updateVisionDatasetAsync(input.datasetId, { data: input.data, path: input.path }),
  }),
  defineTool({
    name: "einstein_getVisionDeletionStatus",
    description: "Returns the status of an image dataset or model deletion.",
    method: "GET",
    path: "/v2/vision/deletion/{id}",
    operationId: "get_1",
    inputSchema: z.object({ id: deletionId }).strict(),
    handler: (input: { id: string }, { client }) => client.getVisionDeletionStatus(input.id),
  }),
  defineTool({
    name: "einstein_detectMultipart",
    description: "Returns labels, probabilities and bounding boxes for items detected in an image.",
    method: "POST",
    path: "/v2/vision/detect",
    operationId: "detectMultipart",
    inputSchema: objectDetectionRequest,
    handler: (input: ObjectDetectionRequest, { client }) => client.detect(input),
  }),
  defineTool({
    name: "einstein_getVisionExamplesByLabel",
    description: "Returns all examples for the specified label, including feedback examples.",
    method: "GET",
    path: "/v2/vision/examples",
    operationId: "getExamplesByLabel_1",
    inputSchema: z
      .object({
        labelId: z.string().optional().describe("Label ID."),
        ...paging,
      })
      .strict(),
    handler: (input: { labelId?: string; offset?: string; count?: string }, { client }) =>
      client.getVisionExamplesByLabel(input),
  }),
  defineTool({
    name: "einstein_provideVisionFeedback",
    description: "Adds a feedback example to the dataset associated with the specified vision model.",
    method: "POST",
    path: "/v2/vision/feedback",
    operationId: "provideFeedback_1",
    inputSchema: z
      .object({
        data: imageFile.optional().describe("Local image file to upload."),
        expectedLabel: z.string().optional().describe("Correct label for the example."),
        modelId: z.string().optional().describe("ID of the model that misclassified the image."),
        name: z.string().max(180).optional().describe("Name of the example."),
      })
      .strict(),
    handler: (
      input: { data?: string | Blob; expectedLabel?: string; modelId?: string; name?: string },
      { client }
    ) => client.provideVisionFeedback(input),
  }),
  defineTool({
    name: "einstein_deleteVisionModel",
    description: "Deletes the specified vision model.",
    method: "DELETE",
    path: "/v2/vision/models/{modelId}",
    operationId: "deleteModel_1",
    inputSchema: z.object({ modelId }).strict(),
    handler: (input: { modelId: string }, { client }) => client.deleteVisionModel(input.modelId),
  }),
  defineTool({
    name: "einstein_getVisionModelMetrics",
    description: "Returns the metrics for a vision model.",
    method: "GET",
    path: "/v2/vision/models/{modelId}",
    operationId: "getTrainedModelMetrics_1",
    inputSchema: z.object({ modelId }).strict(),
    handler: (input: { modelId: string }, { client }) => client.getVisionModelMetrics(input.modelId),
  }),
  defineTool({
    name: "einstein_getVisionModelLearningCurve",
    description: "Returns the metrics for each epoch in a vision model.",
    method: "GET",
    path: "/v2/vision/models/{modelId}/lc",
    operationId: "getTrainedModelLearningCurve_1",
    inputSchema: z.object({ modelId, ...paging }).strict(),
    handler: (input: { modelId: string; offset?: string; count?: string }, { client }) =>
      client.getVisionModelLearningCurve(input.modelId, { offset: input.offset, count: input.count }),
  }),
  defineTool({
    name: "einstein_ocrMultipart",
    description: "Returns a prediction from an OCR model for an image URL or local image file.",
    method: "POST",
    path: "/v2/vision/ocr",
    operationId: "ocrMultipart",
    inputSchema: z
      .object({
        modelId: z.string().optional().describe("ID of the OCR model."),
        sampleContent: imageFile.optional().describe("Binary image content."),
        sampleId: z.string().optional().describe("Tag returned in the response."),
        sampleLocation: z.string().optional().describe("URL of the image file."),
        task: z.string().optional().describe("Type of data in the image: contact, table or text."),
      })
      .strict(),
    handler: (
      input: {
        modelId?: string;
        sampleContent?: string | Blob;
        sampleId?: string;
        sampleLocation?: string;
        task?: string;
      },
      { client }
    ) => client.ocr(input),
  }),
  defineTool({
    name: "einstein_predictMultipart",
    description: "Returns a prediction from an image or multi-label model for the specified image.",
    method: "POST",
    path: "/v2/vision/predict",
    operationId: "predictMultipart",
    inputSchema: imageClassificationRequest,
    handler: (input: ImageClassificationRequest, { client }) => client.predict(input),
  }),
  defineTool({
    name: "einstein_retrainVision",
    description: "Retrains a vision dataset and updates a model, keeping the model ID.",
    method: "POST",
    path: "/v2/vision/retrain",
    operationId: "retrain_1",
    inputSchema: languageRetrainForm,
    handler: (input: z.infer<typeof languageRetrainForm>, { client }) => client.retrainVision(input),
  }),
  defineTool({
    name: "einstein_trainVision",
    description: "Trains a vision dataset and creates a model.",
    method: "POST",
    path: "/v2/vision/train",
    operationId: "train_1",
    inputSchema: languageTrainForm,
    handler: (input: z.infer<typeof languageTrainForm>, { client }) => client.trainVision(input),
  }),
  defineTool({
    name: "einstein_getVisionTrainStatus",
    description: "Returns the status of a vision model's training process.",
    method: "GET",
    path: "/v2/vision/train/{modelId}",
    operationId: "getTrainStatusAndProgress_1",
    inputSchema: z.object({ modelId }).strict(),
    handler: (input: { modelId: string }, { client }) => client.getVisionTrainStatus(input.modelId),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new EinsteinClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
