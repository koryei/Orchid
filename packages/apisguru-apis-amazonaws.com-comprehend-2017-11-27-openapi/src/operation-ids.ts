/**
 * Operation-id table of the Amazon Comprehend SDK.
 *
 * The ids are stored as one comma-separated literal so the minified bundle
 * carries a single short string, while the literal type still yields the exact
 * union of operation ids used by the client and the MCP server.
 */

/** Every operation id, comma-separated, in table order. */
export const OPERATION_IDS = `BatchDetectDominantLanguage,BatchDetectEntities,BatchDetectKeyPhrases,BatchDetectSentiment,BatchDetectSyntax,BatchDetectTargetedSentiment,ClassifyDocument,ContainsPiiEntities,CreateDataset,CreateDocumentClassifier,CreateEndpoint,CreateEntityRecognizer,CreateFlywheel,DeleteDocumentClassifier,DeleteEndpoint,DeleteEntityRecognizer,DeleteFlywheel,DeleteResourcePolicy,DescribeDataset,DescribeDocumentClassificationJob,DescribeDocumentClassifier,DescribeDominantLanguageDetectionJob,DescribeEndpoint,DescribeEntitiesDetectionJob,DescribeEntityRecognizer,DescribeEventsDetectionJob,DescribeFlywheel,DescribeFlywheelIteration,DescribeKeyPhrasesDetectionJob,DescribePiiEntitiesDetectionJob,DescribeResourcePolicy,DescribeSentimentDetectionJob,DescribeTargetedSentimentDetectionJob,DescribeTopicsDetectionJob,DetectDominantLanguage,DetectEntities,DetectKeyPhrases,DetectPiiEntities,DetectSentiment,DetectSyntax,DetectTargetedSentiment,ImportModel,ListDatasets,ListDocumentClassificationJobs,ListDocumentClassifierSummaries,ListDocumentClassifiers,ListDominantLanguageDetectionJobs,ListEndpoints,ListEntitiesDetectionJobs,ListEntityRecognizerSummaries,ListEntityRecognizers,ListEventsDetectionJobs,ListFlywheelIterationHistory,ListFlywheels,ListKeyPhrasesDetectionJobs,ListPiiEntitiesDetectionJobs,ListSentimentDetectionJobs,ListTagsForResource,ListTargetedSentimentDetectionJobs,ListTopicsDetectionJobs,PutResourcePolicy,StartDocumentClassificationJob,StartDominantLanguageDetectionJob,StartEntitiesDetectionJob,StartEventsDetectionJob,StartFlywheelIteration,StartKeyPhrasesDetectionJob,StartPiiEntitiesDetectionJob,StartSentimentDetectionJob,StartTargetedSentimentDetectionJob,StartTopicsDetectionJob,StopDominantLanguageDetectionJob,StopEntitiesDetectionJob,StopEventsDetectionJob,StopKeyPhrasesDetectionJob,StopPiiEntitiesDetectionJob,StopSentimentDetectionJob,StopTargetedSentimentDetectionJob,StopTrainingDocumentClassifier,StopTrainingEntityRecognizer,TagResource,UntagResource,UpdateEndpoint,UpdateFlywheel`;

/** Splits a comma-separated literal type into a tuple of its members. */
type Split<S extends string, Acc extends string[] = []> = S extends `${infer Head},${infer Rest}`
  ? Split<Rest, [...Acc, Head]>
  : [...Acc, S];

/** Operation id of one Comprehend operation. */
export type OperationId = Exclude<Split<typeof OPERATION_IDS>[number], undefined>;

/** Every operation id of this SDK, in table order. */
export const OPERATIONS: readonly OperationId[] = OPERATION_IDS.split(",") as readonly OperationId[];
