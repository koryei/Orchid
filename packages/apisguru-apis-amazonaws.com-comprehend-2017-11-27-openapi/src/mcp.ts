/**
 * Semantic MCP server for the Amazon Comprehend API (2017-11-27).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 *
 * Hostile input is neutralised at the MCP boundary: payloads are stripped of
 * `__proto__`/`constructor`/`prototype` keys, rejected when nested beyond
 * {@link MAX_PAYLOAD_DEPTH}, and validated without echoing attacker-controlled
 * values back into the error message.
 */
import { z } from "zod";
import {
  ComprehendClient,
  jsonDepth,
  sanitizeJson,
  type BatchResponse,
  type DescribeJobResponse,
  type JsonObject,
  type ListResponse,
  type StartJobResponse,
  type StopJobResponse,
} from "./client";

/** Maximum nesting depth accepted for any MCP tool input. */
export const MAX_PAYLOAD_DEPTH = 32;

/** Maximum number of validation issues reported for one rejected call. */
const MAX_REPORTED_ISSUES = 5;

const languageCodes = [
  "en",
  "es",
  "fr",
  "de",
  "it",
  "pt",
  "ar",
  "hi",
  "ja",
  "ko",
  "zh",
  "zh-TW",
] as const;
const syntaxLanguageCodes = ["en", "es", "fr", "de", "it", "pt"] as const;

const languageCodeSchema = z
  .enum(languageCodes)
  .describe("Language of the input documents; all documents must share it.");

const syntaxLanguageCodeSchema = z
  .enum(syntaxLanguageCodes)
  .describe("Language of the input documents, limited to the syntax-supported languages.");

const textSchema = z
  .string()
  .min(1)
  .max(100_000)
  .describe("UTF-8 text to analyze.");

const textListSchema = z
  .array(textSchema)
  .min(1)
  .max(25)
  .describe("Up to 25 UTF-8 documents, each at most 5 KB.");

const jobIdSchema = z
  .string()
  .min(1)
  .max(32)
  .describe("Identifier of the asynchronous job returned by a Start*Job operation.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(500)
  .describe("Maximum number of results to return in each page (1-500).");

const arnSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Amazon Resource Name of the Comprehend resource.");

const kmsKeyIdSchema = z.string().max(2048).describe("KMS key identifier.");

const jobStatusSchema = z
  .enum(["SUBMITTED", "IN_PROGRESS", "COMPLETED", "FAILED", "STOP_REQUESTED", "STOPPED"])
  .describe("Status used to filter the listed jobs.");

const timestampSchema = z
  .string()
  .max(64)
  .describe("ISO-8601 timestamp bound for a job filter.");

const jobFilterSchema = z
  .object({
    JobName: z.string().min(1).max(256).optional().describe("Only jobs with this name."),
    JobStatus: jobStatusSchema.optional(),
    SubmitTimeBefore: timestampSchema.optional(),
    SubmitTimeAfter: timestampSchema.optional(),
  })
  .describe("Filter applied to the listed jobs; only one criterion is honoured per call.");

const listSchema = z.object({
  Filter: jobFilterSchema.optional(),
  NextToken: nextTokenSchema.optional(),
  MaxResults: maxResultsSchema.optional(),
});

const pagedSchema = z.object({
  NextToken: nextTokenSchema.optional(),
  MaxResults: maxResultsSchema.optional(),
});

const jobIdBodySchema = z.object({ JobId: jobIdSchema });

const resourceArnSchema = z.object({ ResourceArn: arnSchema });

const s3UriSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Amazon S3 URI, for example s3://bucket/prefix.");

const tagSchema = z.object({
  Key: z.string().min(1).max(128),
  Value: z.string().max(256).optional(),
});

const tagsSchema = z.array(tagSchema).max(50).describe("Tags to associate with the resource.");

/**
 * A free-form JSON object whose nesting depth and size are bounded, so a
 * hostile payload cannot exhaust the stack or the heap during validation.
 */
function boundedJson(label: string): z.ZodType<JsonObject> {
  return z
    .record(z.unknown())
    .superRefine((value, ctx) => {
      if (jsonDepth(value, MAX_PAYLOAD_DEPTH) > MAX_PAYLOAD_DEPTH) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label} is nested too deeply`,
        });
      }
    })
    .describe(label);
}

const startFields = {
  InputDataConfig: z
    .object({
      S3Uri: s3UriSchema,
      InputFormat: z.enum(["ONE_DOC_PER_FILE", "ONE_DOC_PER_LINE"]).optional(),
    })
    .describe("Location and format of the input documents."),
  OutputDataConfig: z
    .object({ S3Uri: s3UriSchema, KmsKeyId: kmsKeyIdSchema.optional() })
    .describe("Location where the results are written."),
  DataAccessRoleArn: z
    .string()
    .min(20)
    .max(2048)
    .describe("ARN of the IAM role granting Comprehend read access to the input data."),
  JobName: z.string().min(1).max(256).optional().describe("User generated name for the job."),
  ClientRequestToken: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9-]+$/)
    .optional()
    .describe("Idempotency token for the request."),
  VolumeKmsKeyId: kmsKeyIdSchema.optional().describe("KMS key encrypting the job volume."),
  Tags: tagsSchema.optional(),
};

const startLanguageSchema = z.object({ ...startFields, LanguageCode: languageCodeSchema });

const startPiiSchema = z.object({
  ...startFields,
  LanguageCode: languageCodeSchema,
  Mode: z.enum(["ONLY_REDACTION", "ONLY_OFFSETS"]).describe("Offset output or redacted output."),
  RedactionConfig: z
    .object({
      PiiEntityTypes: z.array(z.string().max(64)).max(50).optional(),
      MaskMode: z.enum(["MASK", "REPLACE_WITH_PII_ENTITY_TYPE"]).optional(),
      MaskCharacter: z.string().length(1).optional(),
    })
    .optional(),
});

const startEventsSchema = z.object({
  ...startFields,
  LanguageCode: languageCodeSchema,
  TargetEventTypes: z
    .array(z.string().min(1).max(40))
    .min(1)
    .max(100)
    .describe("Event types to detect."),
});

const documentsReaderConfigSchema = z
  .object({
    DocumentReadAction: z.enum(["TEXTRACT_DETECT_DOCUMENT_TEXT", "TEXTRACT_ANALYZE_DOCUMENT"]),
    DocumentReadMode: z.enum(["SERVICE_DEFAULT", "FORCE_DOCUMENT_READ_ACTION"]).optional(),
    FeatureTypes: z.array(z.enum(["TABLES", "FORMS"])).min(1).max(2).optional(),
  })
  .optional();

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ComprehendClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny, R> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ComprehendClient) => Promise<R>;
}

const TARGET = "/#X-Amz-Target=Comprehend_20171127";

let sharedClient: ComprehendClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ComprehendClient {
  if (sharedClient === null) {
    sharedClient = new ComprehendClient();
  }
  return sharedClient;
}

/**
 * Summarises a validation failure using issue paths and codes only, so
 * attacker-supplied values (which may contain credentials) never reach logs.
 */
export function describeIssues(toolName: string, error: z.ZodError): string {
  const parts = error.issues.slice(0, MAX_REPORTED_ISSUES).map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "<root>";
    return `${path} (${issue.code})`;
  });
  return `Invalid input for ${toolName}: ${parts.join(", ")}`;
}

/**
 * Strips prototype-polluting keys, bounds the nesting depth and validates the
 * payload without echoing it back.
 *
 * @throws Error when the payload is too deep or fails schema validation.
 */
export function parseToolInput<S extends z.ZodTypeAny>(toolName: string, schema: S, input: unknown): z.infer<S> {
  const cleaned = sanitizeJson(input, MAX_PAYLOAD_DEPTH);
  if (jsonDepth(cleaned, MAX_PAYLOAD_DEPTH) > MAX_PAYLOAD_DEPTH) {
    throw new Error(`Invalid input for ${toolName}: payload is nested too deeply`);
  }
  const parsed = schema.safeParse(cleaned);
  if (!parsed.success) {
    throw new Error(describeIssues(toolName, parsed.error));
  }
  return parsed.data as z.infer<S>;
}

function tool<S extends z.ZodTypeAny, R>(spec: ToolSpec<S, R>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: `${TARGET}.${spec.name}`,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ComprehendClient): Promise<unknown> => {
      let parsed: z.infer<S>;
      try {
        parsed = parseToolInput(spec.name, spec.inputSchema, input);
      } catch (error) {
        const reason = error instanceof Error ? error : new Error("Invalid input");
        return Promise.reject(reason);
      }
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  tool({
    name: "BatchDetectDominantLanguage",
    description: "Determines the dominant language of each document in a batch.",
    inputSchema: z.object({ TextList: textListSchema }),
    handler: (input, client): Promise<BatchResponse> => client.batchDetectDominantLanguage(input),
  }),
  tool({
    name: "BatchDetectEntities",
    description: "Detects named entities in each document of a batch.",
    inputSchema: z.object({ TextList: textListSchema, LanguageCode: languageCodeSchema }),
    handler: (input, client): Promise<BatchResponse> => client.batchDetectEntities(input),
  }),
  tool({
    name: "BatchDetectKeyPhrases",
    description: "Detects key noun phrases in each document of a batch.",
    inputSchema: z.object({ TextList: textListSchema, LanguageCode: languageCodeSchema }),
    handler: (input, client): Promise<BatchResponse> => client.batchDetectKeyPhrases(input),
  }),
  tool({
    name: "BatchDetectSentiment",
    description: "Inspects a batch of documents and returns the prevailing sentiment of each.",
    inputSchema: z.object({ TextList: textListSchema, LanguageCode: languageCodeSchema }),
    handler: (input, client): Promise<BatchResponse> => client.batchDetectSentiment(input),
  }),
  tool({
    name: "BatchDetectSyntax",
    description: "Returns syntax tokens and part of speech for each document of a batch.",
    inputSchema: z.object({ TextList: textListSchema, LanguageCode: syntaxLanguageCodeSchema }),
    handler: (input, client): Promise<BatchResponse> => client.batchDetectSyntax(input),
  }),
  tool({
    name: "BatchDetectTargetedSentiment",
    description: "Returns targeted sentiment for the entities found in each batched document.",
    inputSchema: z.object({ TextList: textListSchema, LanguageCode: languageCodeSchema }),
    handler: (input, client): Promise<BatchResponse> => client.batchDetectTargetedSentiment(input),
  }),
  tool({
    name: "ClassifyDocument",
    description: "Classifies a single document with a custom classifier endpoint.",
    inputSchema: z.object({
      EndpointArn: arnSchema,
      Text: textSchema.optional(),
      Bytes: z.string().min(1).max(2_000_000).optional().describe("Base64 encoded document bytes."),
      DocumentReaderConfig: documentsReaderConfigSchema,
    }),
    handler: (input, client): Promise<JsonObject> => client.classifyDocument(input),
  }),
  tool({
    name: "ContainsPiiEntities",
    description: "Returns the PII entity labels present in the input text.",
    inputSchema: z.object({ Text: textSchema, LanguageCode: languageCodeSchema }),
    handler: (input, client): Promise<JsonObject> => client.containsPiiEntities(input),
  }),
  tool({
    name: "CreateDataset",
    description: "Creates a training or test dataset for a flywheel.",
    inputSchema: z.object({
      FlywheelArn: arnSchema,
      DatasetName: z.string().min(1).max(63),
      DatasetType: z.enum(["TRAIN", "TEST"]).optional(),
      Description: z.string().max(2048).optional(),
      InputDataConfig: boundedJson("Dataset input data configuration."),
      ClientRequestToken: z.string().min(1).max(64).optional(),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client): Promise<JsonObject> => client.createDataset(input),
  }),
  tool({
    name: "CreateDocumentClassifier",
    description: "Creates a custom document classifier that categorizes documents.",
    inputSchema: z.object({
      DocumentClassifierName: z.string().min(1).max(63),
      VersionName: z.string().max(63).optional(),
      DataAccessRoleArn: z.string().min(20).max(2048),
      Tags: tagsSchema.optional(),
      InputDataConfig: boundedJson("Training data configuration."),
      OutputDataConfig: boundedJson("Training output configuration.").optional(),
      ClientRequestToken: z.string().min(1).max(64).optional(),
      LanguageCode: languageCodeSchema,
      VolumeKmsKeyId: kmsKeyIdSchema.optional(),
      Mode: z.enum(["MULTI_CLASS", "MULTI_LABEL"]).optional(),
      ModelKmsKeyId: kmsKeyIdSchema.optional(),
      ModelPolicy: z.string().min(1).max(20000).optional(),
    }),
    handler: (input, client): Promise<JsonObject> => client.createDocumentClassifier(input),
  }),
  tool({
    name: "CreateEndpoint",
    description: "Creates a model-specific endpoint for synchronous inference.",
    inputSchema: z.object({
      EndpointName: z.string().min(1).max(40),
      ModelArn: arnSchema.optional(),
      DesiredInferenceUnits: z.number().int().min(1).max(10_000),
      ClientRequestToken: z.string().min(1).max(64).optional(),
      Tags: tagsSchema.optional(),
      DataAccessRoleArn: z.string().min(20).max(2048).optional(),
      FlywheelArn: arnSchema.optional(),
    }),
    handler: (input, client): Promise<JsonObject> => client.createEndpoint(input),
  }),
  tool({
    name: "CreateEntityRecognizer",
    description: "Creates a custom entity recognizer trained on labeled documents.",
    inputSchema: z.object({
      RecognizerName: z.string().min(1).max(63),
      VersionName: z.string().max(63).optional(),
      DataAccessRoleArn: z.string().min(20).max(2048),
      Tags: tagsSchema.optional(),
      InputDataConfig: boundedJson("Training data configuration."),
      ClientRequestToken: z.string().min(1).max(64).optional(),
      LanguageCode: languageCodeSchema,
      VolumeKmsKeyId: kmsKeyIdSchema.optional(),
      ModelKmsKeyId: kmsKeyIdSchema.optional(),
      ModelPolicy: z.string().min(1).max(20000).optional(),
    }),
    handler: (input, client): Promise<JsonObject> => client.createEntityRecognizer(input),
  }),
  tool({
    name: "CreateFlywheel",
    description: "Creates a flywheel that orchestrates ongoing custom model training.",
    inputSchema: z.object({
      FlywheelName: z.string().min(1).max(63),
      ActiveModelArn: arnSchema.optional(),
      DataAccessRoleArn: z.string().min(20).max(2048),
      TaskConfig: boundedJson("Flywheel task configuration.").optional(),
      ModelType: z.enum(["DOCUMENT_CLASSIFIER", "ENTITY_RECOGNIZER"]).optional(),
      DataLakeS3Uri: s3UriSchema,
      DataSecurityConfig: boundedJson("Flywheel data security configuration.").optional(),
      ClientRequestToken: z.string().min(1).max(64).optional(),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client): Promise<JsonObject> => client.createFlywheel(input),
  }),
  tool({
    name: "DeleteDocumentClassifier",
    description: "Deletes a document classifier that is no longer in use.",
    inputSchema: z.object({ DocumentClassifierArn: arnSchema }),
    handler: (input, client): Promise<JsonObject> => client.deleteDocumentClassifier(input),
  }),
  tool({
    name: "DeleteEndpoint",
    description: "Deletes a model-specific endpoint.",
    inputSchema: z.object({ EndpointArn: arnSchema }),
    handler: (input, client): Promise<JsonObject> => client.deleteEndpoint(input),
  }),
  tool({
    name: "DeleteEntityRecognizer",
    description: "Deletes an entity recognizer that is no longer in use.",
    inputSchema: z.object({ EntityRecognizerArn: arnSchema }),
    handler: (input, client): Promise<JsonObject> => client.deleteEntityRecognizer(input),
  }),
  tool({
    name: "DeleteFlywheel",
    description: "Deletes a flywheel without deleting its data lake or model.",
    inputSchema: z.object({ FlywheelArn: arnSchema }),
    handler: (input, client): Promise<JsonObject> => client.deleteFlywheel(input),
  }),
  tool({
    name: "DeleteResourcePolicy",
    description: "Deletes the resource-based policy attached to a custom model.",
    inputSchema: z.object({
      ResourceArn: arnSchema,
      PolicyRevisionId: z.string().max(64).optional(),
    }),
    handler: (input, client): Promise<JsonObject> => client.deleteResourcePolicy(input),
  }),
  tool({
    name: "DescribeDataset",
    description: "Returns the properties of a dataset.",
    inputSchema: z.object({ DatasetArn: arnSchema }),
    handler: (input, client): Promise<JsonObject> => client.describeDataset(input),
  }),
  tool({
    name: "DescribeDocumentClassificationJob",
    description: "Gets the status and properties of a document classification job.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<DescribeJobResponse> =>
      client.describeDocumentClassificationJob(input),
  }),
  tool({
    name: "DescribeDocumentClassifier",
    description: "Gets the properties of a document classifier.",
    inputSchema: z.object({ DocumentClassifierArn: arnSchema }),
    handler: (input, client): Promise<JsonObject> => client.describeDocumentClassifier(input),
  }),
  tool({
    name: "DescribeDominantLanguageDetectionJob",
    description: "Gets the status and properties of a dominant language detection job.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<DescribeJobResponse> =>
      client.describeDominantLanguageDetectionJob(input),
  }),
  tool({
    name: "DescribeEndpoint",
    description: "Gets the status and properties of an endpoint.",
    inputSchema: z.object({ EndpointArn: arnSchema }),
    handler: (input, client): Promise<JsonObject> => client.describeEndpoint(input),
  }),
  tool({
    name: "DescribeEntitiesDetectionJob",
    description: "Gets the status and properties of an entities detection job.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<DescribeJobResponse> =>
      client.describeEntitiesDetectionJob(input),
  }),
  tool({
    name: "DescribeEntityRecognizer",
    description: "Gets the properties of an entity recognizer.",
    inputSchema: z.object({ EntityRecognizerArn: arnSchema }),
    handler: (input, client): Promise<JsonObject> => client.describeEntityRecognizer(input),
  }),
  tool({
    name: "DescribeEventsDetectionJob",
    description: "Gets the status and properties of an events detection job.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<DescribeJobResponse> => client.describeEventsDetectionJob(input),
  }),
  tool({
    name: "DescribeFlywheel",
    description: "Returns the configuration of a flywheel.",
    inputSchema: z.object({ FlywheelArn: arnSchema }),
    handler: (input, client): Promise<JsonObject> => client.describeFlywheel(input),
  }),
  tool({
    name: "DescribeFlywheelIteration",
    description: "Returns the configuration properties of one flywheel iteration.",
    inputSchema: z.object({
      FlywheelArn: arnSchema,
      FlywheelIterationId: z.string().min(1).max(63),
    }),
    handler: (input, client): Promise<JsonObject> => client.describeFlywheelIteration(input),
  }),
  tool({
    name: "DescribeKeyPhrasesDetectionJob",
    description: "Gets the status and properties of a key phrases detection job.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<DescribeJobResponse> =>
      client.describeKeyPhrasesDetectionJob(input),
  }),
  tool({
    name: "DescribePiiEntitiesDetectionJob",
    description: "Gets the status and properties of a PII entities detection job.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<DescribeJobResponse> =>
      client.describePiiEntitiesDetectionJob(input),
  }),
  tool({
    name: "DescribeResourcePolicy",
    description: "Returns the resource-based policy attached to a custom model.",
    inputSchema: resourceArnSchema,
    handler: (input, client): Promise<JsonObject> => client.describeResourcePolicy(input),
  }),
  tool({
    name: "DescribeSentimentDetectionJob",
    description: "Gets the status and properties of a sentiment detection job.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<DescribeJobResponse> =>
      client.describeSentimentDetectionJob(input),
  }),
  tool({
    name: "DescribeTargetedSentimentDetectionJob",
    description: "Gets the status and properties of a targeted sentiment detection job.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<DescribeJobResponse> =>
      client.describeTargetedSentimentDetectionJob(input),
  }),
  tool({
    name: "DescribeTopicsDetectionJob",
    description: "Gets the status and properties of a topics detection job.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<DescribeJobResponse> => client.describeTopicsDetectionJob(input),
  }),
  tool({
    name: "DetectDominantLanguage",
    description: "Determines the dominant language of the input text.",
    inputSchema: z.object({ Text: textSchema }),
    handler: (input, client) => client.detectDominantLanguage(input),
  }),
  tool({
    name: "DetectEntities",
    description: "Detects named entities, including custom entity types, in the input text.",
    inputSchema: z.object({
      Text: textSchema.optional(),
      LanguageCode: languageCodeSchema.optional(),
      EndpointArn: arnSchema.optional(),
      Bytes: z.string().min(1).max(2_000_000).optional(),
      DocumentReaderConfig: documentsReaderConfigSchema,
    }),
    handler: (input, client) => client.detectEntities(input),
  }),
  tool({
    name: "DetectKeyPhrases",
    description: "Detects the key noun phrases found in the input text.",
    inputSchema: z.object({ Text: textSchema, LanguageCode: languageCodeSchema }),
    handler: (input, client) => client.detectKeyPhrases(input),
  }),
  tool({
    name: "DetectPiiEntities",
    description: "Inspects the input text for personally identifiable information.",
    inputSchema: z.object({ Text: textSchema, LanguageCode: languageCodeSchema }),
    handler: (input, client) => client.detectPiiEntities(input),
  }),
  tool({
    name: "DetectSentiment",
    description: "Returns the prevailing sentiment of the input text.",
    inputSchema: z.object({ Text: textSchema, LanguageCode: languageCodeSchema }),
    handler: (input, client) => client.detectSentiment(input),
  }),
  tool({
    name: "DetectSyntax",
    description: "Returns syntax tokens and parts of speech for the input text.",
    inputSchema: z.object({ Text: textSchema, LanguageCode: syntaxLanguageCodeSchema }),
    handler: (input, client) => client.detectSyntax(input),
  }),
  tool({
    name: "DetectTargetedSentiment",
    description: "Returns a sentiment analysis for each entity identified in the input text.",
    inputSchema: z.object({ Text: textSchema, LanguageCode: languageCodeSchema }),
    handler: (input, client) => client.detectTargetedSentiment(input),
  }),
  tool({
    name: "ImportModel",
    description: "Imports a custom model from another account or Region.",
    inputSchema: z.object({
      SourceModelArn: arnSchema,
      ModelName: z.string().min(1).max(63).optional(),
      VersionName: z.string().max(63).optional(),
      ModelKmsKeyId: kmsKeyIdSchema.optional(),
      DataAccessRoleArn: z.string().min(20).max(2048).optional(),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client): Promise<JsonObject> => client.importModel(input),
  }),
  tool({
    name: "ListDatasets",
    description: "Lists the datasets configured in this Region.",
    inputSchema: z.object({
      FlywheelArn: arnSchema.optional(),
      Filter: boundedJson("Dataset filter.").optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client): Promise<ListResponse> => client.listDatasets(input),
  }),
  tool({
    name: "ListDocumentClassificationJobs",
    description: "Lists the document classification jobs you have submitted.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> => client.listDocumentClassificationJobs(input),
  }),
  tool({
    name: "ListDocumentClassifierSummaries",
    description: "Lists summaries of the document classifiers you have created.",
    inputSchema: pagedSchema,
    handler: (input, client): Promise<ListResponse> => client.listDocumentClassifierSummaries(input),
  }),
  tool({
    name: "ListDocumentClassifiers",
    description: "Lists the document classifiers you have created.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> => client.listDocumentClassifiers(input),
  }),
  tool({
    name: "ListDominantLanguageDetectionJobs",
    description: "Lists the dominant language detection jobs you have submitted.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> =>
      client.listDominantLanguageDetectionJobs(input),
  }),
  tool({
    name: "ListEndpoints",
    description: "Lists the endpoints you have created.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> => client.listEndpoints(input),
  }),
  tool({
    name: "ListEntitiesDetectionJobs",
    description: "Lists the entity detection jobs you have submitted.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> => client.listEntitiesDetectionJobs(input),
  }),
  tool({
    name: "ListEntityRecognizerSummaries",
    description: "Lists summaries of the entity recognizers you have created.",
    inputSchema: pagedSchema,
    handler: (input, client): Promise<ListResponse> => client.listEntityRecognizerSummaries(input),
  }),
  tool({
    name: "ListEntityRecognizers",
    description: "Lists the entity recognizers you have created.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> => client.listEntityRecognizers(input),
  }),
  tool({
    name: "ListEventsDetectionJobs",
    description: "Lists the events detection jobs you have submitted.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> => client.listEventsDetectionJobs(input),
  }),
  tool({
    name: "ListFlywheelIterationHistory",
    description: "Lists the iteration history of a flywheel.",
    inputSchema: z.object({
      FlywheelArn: arnSchema,
      Filter: boundedJson("Iteration filter.").optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client): Promise<ListResponse> => client.listFlywheelIterationHistory(input),
  }),
  tool({
    name: "ListFlywheels",
    description: "Lists the flywheels you have created.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> => client.listFlywheels(input),
  }),
  tool({
    name: "ListKeyPhrasesDetectionJobs",
    description: "Lists the key phrases detection jobs you have submitted.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> => client.listKeyPhrasesDetectionJobs(input),
  }),
  tool({
    name: "ListPiiEntitiesDetectionJobs",
    description: "Lists the PII entities detection jobs you have submitted.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> => client.listPiiEntitiesDetectionJobs(input),
  }),
  tool({
    name: "ListSentimentDetectionJobs",
    description: "Lists the sentiment detection jobs you have submitted.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> => client.listSentimentDetectionJobs(input),
  }),
  tool({
    name: "ListTagsForResource",
    description: "Lists the tags associated with a Comprehend resource.",
    inputSchema: resourceArnSchema,
    handler: (input, client): Promise<JsonObject> => client.listTagsForResource(input),
  }),
  tool({
    name: "ListTargetedSentimentDetectionJobs",
    description: "Lists the targeted sentiment detection jobs you have submitted.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> =>
      client.listTargetedSentimentDetectionJobs(input),
  }),
  tool({
    name: "ListTopicsDetectionJobs",
    description: "Lists the topics detection jobs you have submitted.",
    inputSchema: listSchema,
    handler: (input, client): Promise<ListResponse> => client.listTopicsDetectionJobs(input),
  }),
  tool({
    name: "PutResourcePolicy",
    description: "Attaches a resource-based policy to a custom model.",
    inputSchema: z.object({
      ResourceArn: arnSchema,
      ResourcePolicy: z.string().min(1).max(20000).describe("JSON policy document as a string."),
      PolicyRevisionId: z.string().max(64).optional(),
    }),
    handler: (input, client): Promise<JsonObject> => client.putResourcePolicy(input),
  }),
  tool({
    name: "StartDocumentClassificationJob",
    description: "Starts an asynchronous document classification job.",
    inputSchema: z.object({
      ...startFields,
      DocumentClassifierArn: arnSchema.optional(),
      FlywheelArn: arnSchema.optional(),
    }),
    handler: (input, client): Promise<StartJobResponse> =>
      client.startDocumentClassificationJob(input),
  }),
  tool({
    name: "StartDominantLanguageDetectionJob",
    description: "Starts an asynchronous dominant language detection job.",
    inputSchema: z.object(startFields),
    handler: (input, client): Promise<StartJobResponse> =>
      client.startDominantLanguageDetectionJob(input),
  }),
  tool({
    name: "StartEntitiesDetectionJob",
    description: "Starts an asynchronous entity detection job.",
    inputSchema: z.object({
      ...startFields,
      LanguageCode: languageCodeSchema,
      EntityRecognizerArn: arnSchema.optional(),
      FlywheelArn: arnSchema.optional(),
    }),
    handler: (input, client): Promise<StartJobResponse> => client.startEntitiesDetectionJob(input),
  }),
  tool({
    name: "StartEventsDetectionJob",
    description: "Starts an asynchronous events detection job.",
    inputSchema: startEventsSchema,
    handler: (input, client): Promise<StartJobResponse> => client.startEventsDetectionJob(input),
  }),
  tool({
    name: "StartFlywheelIteration",
    description: "Starts a flywheel iteration that trains a new model version.",
    inputSchema: z.object({
      FlywheelArn: arnSchema,
      ClientRequestToken: z.string().min(1).max(64).optional(),
    }),
    handler: (input, client): Promise<JsonObject> => client.startFlywheelIteration(input),
  }),
  tool({
    name: "StartKeyPhrasesDetectionJob",
    description: "Starts an asynchronous key phrases detection job.",
    inputSchema: startLanguageSchema,
    handler: (input, client): Promise<StartJobResponse> =>
      client.startKeyPhrasesDetectionJob(input),
  }),
  tool({
    name: "StartPiiEntitiesDetectionJob",
    description: "Starts an asynchronous PII entities detection job.",
    inputSchema: startPiiSchema,
    handler: (input, client): Promise<StartJobResponse> =>
      client.startPiiEntitiesDetectionJob(input),
  }),
  tool({
    name: "StartSentimentDetectionJob",
    description: "Starts an asynchronous sentiment detection job.",
    inputSchema: startLanguageSchema,
    handler: (input, client): Promise<StartJobResponse> => client.startSentimentDetectionJob(input),
  }),
  tool({
    name: "StartTargetedSentimentDetectionJob",
    description: "Starts an asynchronous targeted sentiment detection job.",
    inputSchema: startLanguageSchema,
    handler: (input, client): Promise<StartJobResponse> =>
      client.startTargetedSentimentDetectionJob(input),
  }),
  tool({
    name: "StartTopicsDetectionJob",
    description: "Starts an asynchronous topics detection job.",
    inputSchema: z.object({
      ...startFields,
      NumberOfTopics: z.number().int().min(1).max(100).optional(),
    }),
    handler: (input, client): Promise<StartJobResponse> => client.startTopicsDetectionJob(input),
  }),
  tool({
    name: "StopDominantLanguageDetectionJob",
    description: "Stops a dominant language detection job in progress.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<StopJobResponse> =>
      client.stopDominantLanguageDetectionJob(input),
  }),
  tool({
    name: "StopEntitiesDetectionJob",
    description: "Stops an entities detection job in progress.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<StopJobResponse> => client.stopEntitiesDetectionJob(input),
  }),
  tool({
    name: "StopEventsDetectionJob",
    description: "Stops an events detection job in progress.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<StopJobResponse> => client.stopEventsDetectionJob(input),
  }),
  tool({
    name: "StopKeyPhrasesDetectionJob",
    description: "Stops a key phrases detection job in progress.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<StopJobResponse> => client.stopKeyPhrasesDetectionJob(input),
  }),
  tool({
    name: "StopPiiEntitiesDetectionJob",
    description: "Stops a PII entities detection job in progress.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<StopJobResponse> => client.stopPiiEntitiesDetectionJob(input),
  }),
  tool({
    name: "StopSentimentDetectionJob",
    description: "Stops a sentiment detection job in progress.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<StopJobResponse> => client.stopSentimentDetectionJob(input),
  }),
  tool({
    name: "StopTargetedSentimentDetectionJob",
    description: "Stops a targeted sentiment detection job in progress.",
    inputSchema: jobIdBodySchema,
    handler: (input, client): Promise<StopJobResponse> =>
      client.stopTargetedSentimentDetectionJob(input),
  }),
  tool({
    name: "StopTrainingDocumentClassifier",
    description: "Stops a document classifier training job in progress.",
    inputSchema: z.object({ DocumentClassifierArn: arnSchema }),
    handler: (input, client): Promise<JsonObject> => client.stopTrainingDocumentClassifier(input),
  }),
  tool({
    name: "StopTrainingEntityRecognizer",
    description: "Stops an entity recognizer training job in progress.",
    inputSchema: z.object({ EntityRecognizerArn: arnSchema }),
    handler: (input, client): Promise<JsonObject> => client.stopTrainingEntityRecognizer(input),
  }),
  tool({
    name: "TagResource",
    description: "Associates tags with a Comprehend resource.",
    inputSchema: z.object({
      ResourceArn: arnSchema,
      Tags: z.array(tagSchema).min(1).max(50),
    }),
    handler: (input, client): Promise<JsonObject> => client.tagResource(input),
  }),
  tool({
    name: "UntagResource",
    description: "Removes tags from a Comprehend resource.",
    inputSchema: z.object({
      ResourceArn: arnSchema,
      TagKeys: z.array(z.string().min(1).max(128)).min(1).max(50),
    }),
    handler: (input, client): Promise<JsonObject> => client.untagResource(input),
  }),
  tool({
    name: "UpdateEndpoint",
    description: "Updates the model or inference units of an endpoint.",
    inputSchema: z.object({
      EndpointArn: arnSchema,
      DesiredModelArn: arnSchema.optional(),
      DesiredInferenceUnits: z.number().int().min(1).max(10_000).optional(),
      DesiredDataAccessRoleArn: z.string().min(20).max(2048).optional(),
      FlywheelArn: arnSchema.optional(),
    }),
    handler: (input, client): Promise<JsonObject> => client.updateEndpoint(input),
  }),
  tool({
    name: "UpdateFlywheel",
    description: "Updates the configuration of an existing flywheel.",
    inputSchema: z.object({
      FlywheelArn: arnSchema,
      ActiveModelArn: arnSchema.optional(),
      DataAccessRoleArn: z.string().min(20).max(2048).optional(),
      DataSecurityConfig: boundedJson("Flywheel data security configuration.").optional(),
    }),
    handler: (input, client): Promise<JsonObject> => client.updateFlywheel(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ComprehendClient
): Promise<unknown> {
  const entry = findTool(name);
  if (entry === undefined) {
    throw new Error("Unknown MCP tool");
  }
  return entry.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((entry) => ({
    name: entry.name,
    description: entry.description,
    inputSchema: entry.inputSchema,
  }));
}
