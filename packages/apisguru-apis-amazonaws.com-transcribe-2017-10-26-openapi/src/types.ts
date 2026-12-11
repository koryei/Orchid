/**
 * Request and response payload types for every Transcribe operation.
 */
import type { JsonObject, Media, Tag } from "./transport";

/** Typed request payloads, keyed by operation id. */
export interface TranscribeInputs {
  CreateCallAnalyticsCategory: {
    CategoryName: string;
    Rules: JsonObject[];
    InputType?: "REAL_TIME" | "POST_CALL";
  };
  CreateLanguageModel: {
    LanguageCode: string;
    BaseModelName: "NarrowBand" | "WideBand";
    ModelName: string;
    InputDataConfig: JsonObject;
    Tags?: Tag[];
  };
  CreateMedicalVocabulary: {
    VocabularyName: string;
    LanguageCode: string;
    VocabularyFileUri: string;
    Tags?: Tag[];
  };
  CreateVocabulary: {
    VocabularyName: string;
    LanguageCode: string;
    Phrases?: string[];
    VocabularyFileUri?: string;
    Tags?: Tag[];
    DataAccessRoleArn?: string;
  };
  CreateVocabularyFilter: {
    VocabularyFilterName: string;
    LanguageCode: string;
    Words?: string[];
    VocabularyFilterFileUri?: string;
    Tags?: Tag[];
    DataAccessRoleArn?: string;
  };
  DeleteCallAnalyticsCategory: { CategoryName: string };
  DeleteCallAnalyticsJob: { CallAnalyticsJobName: string };
  DeleteLanguageModel: { ModelName: string };
  DeleteMedicalTranscriptionJob: { MedicalTranscriptionJobName: string };
  DeleteMedicalVocabulary: { VocabularyName: string };
  DeleteTranscriptionJob: { TranscriptionJobName: string };
  DeleteVocabulary: { VocabularyName: string };
  DeleteVocabularyFilter: { VocabularyFilterName: string };
  DescribeLanguageModel: { ModelName: string };
  GetCallAnalyticsCategory: { CategoryName: string };
  GetCallAnalyticsJob: { CallAnalyticsJobName: string };
  GetMedicalTranscriptionJob: { MedicalTranscriptionJobName: string };
  GetMedicalVocabulary: { VocabularyName: string };
  GetTranscriptionJob: { TranscriptionJobName: string };
  GetVocabulary: { VocabularyName: string };
  GetVocabularyFilter: { VocabularyFilterName: string };
  ListCallAnalyticsCategories: { MaxResults?: number; NextToken?: string };
  ListCallAnalyticsJobs: {
    Status?: "QUEUED" | "IN_PROGRESS" | "FAILED" | "COMPLETED";
    JobNameContains?: string;
    MaxResults?: number;
    NextToken?: string;
  };
  ListLanguageModels: {
    StatusEquals?: "IN_PROGRESS" | "FAILED" | "COMPLETED";
    NameContains?: string;
    MaxResults?: number;
    NextToken?: string;
  };
  ListMedicalTranscriptionJobs: {
    Status?: "QUEUED" | "IN_PROGRESS" | "FAILED" | "COMPLETED";
    JobNameContains?: string;
    MaxResults?: number;
    NextToken?: string;
  };
  ListMedicalVocabularies: {
    MaxResults?: number;
    NextToken?: string;
    StateEquals?: "PENDING" | "READY" | "FAILED";
    NameContains?: string;
  };
  ListTagsForResource: { ResourceArn: string };
  ListTranscriptionJobs: {
    Status?: "QUEUED" | "IN_PROGRESS" | "FAILED" | "COMPLETED";
    JobNameContains?: string;
    MaxResults?: number;
    NextToken?: string;
  };
  ListVocabularies: {
    MaxResults?: number;
    NextToken?: string;
    StateEquals?: "PENDING" | "READY" | "FAILED";
    NameContains?: string;
  };
  ListVocabularyFilters: { MaxResults?: number; NextToken?: string; NameContains?: string };
  StartCallAnalyticsJob: {
    CallAnalyticsJobName: string;
    Media: Media;
    OutputLocation?: string;
    OutputEncryptionKMSKeyId?: string;
    DataAccessRoleArn?: string;
    Settings?: JsonObject;
    ChannelDefinitions?: JsonObject[];
  };
  StartMedicalTranscriptionJob: {
    MedicalTranscriptionJobName: string;
    LanguageCode: string;
    Media: Media;
    OutputBucketName: string;
    Specialty: "PRIMARYCARE";
    Type: "CONVERSATION" | "DICTATION";
    MediaSampleRateHertz?: number;
    MediaFormat?: string;
    OutputKey?: string;
    OutputEncryptionKMSKeyId?: string;
    KMSEncryptionContext?: Record<string, string>;
    Settings?: JsonObject;
    ContentIdentificationType?: "PHI";
    Tags?: Tag[];
  };
  StartTranscriptionJob: {
    TranscriptionJobName: string;
    Media: Media;
    LanguageCode?: string;
    MediaSampleRateHertz?: number;
    MediaFormat?: string;
    OutputBucketName?: string;
    OutputKey?: string;
    OutputEncryptionKMSKeyId?: string;
    KMSEncryptionContext?: Record<string, string>;
    Settings?: JsonObject;
    ModelSettings?: JsonObject;
    JobExecutionSettings?: JsonObject;
    ContentRedaction?: JsonObject;
    IdentifyLanguage?: boolean;
    IdentifyMultipleLanguages?: boolean;
    LanguageOptions?: string[];
    Subtitles?: JsonObject;
    Tags?: Tag[];
    LanguageIdSettings?: JsonObject;
    ToxicityDetection?: JsonObject[];
  };
  TagResource: { ResourceArn: string; Tags: Tag[] };
  UntagResource: { ResourceArn: string; TagKeys: string[] };
  UpdateCallAnalyticsCategory: {
    CategoryName: string;
    Rules: JsonObject[];
    InputType?: "REAL_TIME" | "POST_CALL";
  };
  UpdateMedicalVocabulary: {
    VocabularyName: string;
    LanguageCode: string;
    VocabularyFileUri: string;
  };
  UpdateVocabulary: {
    VocabularyName: string;
    LanguageCode: string;
    Phrases?: string[];
    VocabularyFileUri?: string;
    DataAccessRoleArn?: string;
  };
  UpdateVocabularyFilter: {
    VocabularyFilterName: string;
    Words?: string[];
    VocabularyFilterFileUri?: string;
    DataAccessRoleArn?: string;
  };
}

/** Per-operation aliases over {@link TranscribeInputs}. */
export type CreateCallAnalyticsCategoryInput = TranscribeInputs["CreateCallAnalyticsCategory"];
export type CreateLanguageModelInput = TranscribeInputs["CreateLanguageModel"];
export type CreateMedicalVocabularyInput = TranscribeInputs["CreateMedicalVocabulary"];
export type CreateVocabularyInput = TranscribeInputs["CreateVocabulary"];
export type CreateVocabularyFilterInput = TranscribeInputs["CreateVocabularyFilter"];
export type DeleteCallAnalyticsCategoryInput = TranscribeInputs["DeleteCallAnalyticsCategory"];
export type DeleteCallAnalyticsJobInput = TranscribeInputs["DeleteCallAnalyticsJob"];
export type DeleteLanguageModelInput = TranscribeInputs["DeleteLanguageModel"];
export type DeleteMedicalTranscriptionJobInput =
  TranscribeInputs["DeleteMedicalTranscriptionJob"];
export type DeleteMedicalVocabularyInput = TranscribeInputs["DeleteMedicalVocabulary"];
export type DeleteTranscriptionJobInput = TranscribeInputs["DeleteTranscriptionJob"];
export type DeleteVocabularyInput = TranscribeInputs["DeleteVocabulary"];
export type DeleteVocabularyFilterInput = TranscribeInputs["DeleteVocabularyFilter"];
export type DescribeLanguageModelInput = TranscribeInputs["DescribeLanguageModel"];
export type GetCallAnalyticsCategoryInput = TranscribeInputs["GetCallAnalyticsCategory"];
export type GetCallAnalyticsJobInput = TranscribeInputs["GetCallAnalyticsJob"];
export type GetMedicalTranscriptionJobInput = TranscribeInputs["GetMedicalTranscriptionJob"];
export type GetMedicalVocabularyInput = TranscribeInputs["GetMedicalVocabulary"];
export type GetTranscriptionJobInput = TranscribeInputs["GetTranscriptionJob"];
export type GetVocabularyInput = TranscribeInputs["GetVocabulary"];
export type GetVocabularyFilterInput = TranscribeInputs["GetVocabularyFilter"];
export type ListCallAnalyticsCategoriesInput =
  TranscribeInputs["ListCallAnalyticsCategories"];
export type ListCallAnalyticsJobsInput = TranscribeInputs["ListCallAnalyticsJobs"];
export type ListLanguageModelsInput = TranscribeInputs["ListLanguageModels"];
export type ListMedicalTranscriptionJobsInput =
  TranscribeInputs["ListMedicalTranscriptionJobs"];
export type ListMedicalVocabulariesInput = TranscribeInputs["ListMedicalVocabularies"];
export type ListTagsForResourceInput = TranscribeInputs["ListTagsForResource"];
export type ListTranscriptionJobsInput = TranscribeInputs["ListTranscriptionJobs"];
export type ListVocabulariesInput = TranscribeInputs["ListVocabularies"];
export type ListVocabularyFiltersInput = TranscribeInputs["ListVocabularyFilters"];
export type StartCallAnalyticsJobInput = TranscribeInputs["StartCallAnalyticsJob"];
export type StartMedicalTranscriptionJobInput =
  TranscribeInputs["StartMedicalTranscriptionJob"];
export type StartTranscriptionJobInput = TranscribeInputs["StartTranscriptionJob"];
export type TagResourceInput = TranscribeInputs["TagResource"];
export type UntagResourceInput = TranscribeInputs["UntagResource"];
export type UpdateCallAnalyticsCategoryInput =
  TranscribeInputs["UpdateCallAnalyticsCategory"];
export type UpdateMedicalVocabularyInput = TranscribeInputs["UpdateMedicalVocabulary"];
export type UpdateVocabularyInput = TranscribeInputs["UpdateVocabulary"];
export type UpdateVocabularyFilterInput = TranscribeInputs["UpdateVocabularyFilter"];
