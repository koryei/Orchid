/**
 * Typed models for the Cloud Natural Language API (v1beta1).
 * Hand-written from the OpenAPI document; erased at runtime.
 */

/** Encoding used by the API to calculate offsets. */
export type EncodingType = "NONE" | "UTF8" | "UTF16" | "UTF32";

/** Type of an input document. */
export type DocumentType = "TYPE_UNSPECIFIED" | "PLAIN_TEXT" | "HTML";

/** Represents the input to API methods. */
export interface Document {
  /** The content of the input in string format. */
  content?: string;
  /** Google Cloud Storage URI (`gs://bucket/object`) holding the content. */
  gcsContentUri?: string;
  /** BCP-47 or ISO language code; auto-detected when omitted. */
  language?: string;
  /** Required. Document type; `TYPE_UNSPECIFIED` is rejected by the API. */
  type?: DocumentType;
}

/** A span of text in the input document. */
export interface TextSpan {
  /** Beginning offset of the span for the requested encoding type. */
  beginOffset?: number;
  /** The content of the output text. */
  content?: string;
}

/** Feeling associated with the entire text or entities in the text. */
export interface Sentiment {
  /** Non-negative magnitude of sentiment regardless of score. */
  magnitude?: number;
  /** Deprecated field kept for backwards compatibility with `score`. */
  polarity?: number;
  /** Sentiment score between -1.0 (negative) and 1.0 (positive). */
  score?: number;
}

/** A mention of an entity in the text. */
export interface EntityMention {
  /** The mention text. */
  text?: TextSpan;
  /** The type of the entity mention. */
  type?: "TYPE_UNKNOWN" | "PROPER" | "COMMON";
}

/** A known entity such as a person, organization or location. */
export interface Entity {
  /** The mentions of this entity in the input document. */
  mentions?: EntityMention[];
  /** Metadata such as `wikipedia_url` and `mid`. */
  metadata?: Record<string, string>;
  /** The representative name for the entity. */
  name?: string;
  /** Salience score in the [0, 1.0] range. */
  salience?: number;
  /** The entity type. */
  type?: "UNKNOWN" | "PERSON" | "LOCATION" | "ORGANIZATION" | "EVENT" | "WORK_OF_ART" | "CONSUMER_GOOD" | "OTHER";
}

/** A sentence in the input document. */
export interface Sentence {
  /** Sentiment for the sentence when requested. */
  sentiment?: Sentiment;
  /** The sentence text. */
  text?: TextSpan;
}

/** Part of speech information for a token. */
export interface PartOfSpeech {
  aspect?: string;
  case?: string;
  form?: string;
  gender?: string;
  mood?: string;
  number?: string;
  person?: string;
  proper?: string;
  reciprocity?: string;
  tag?: string;
  tense?: string;
  voice?: string;
}

/** Dependency parse tree information for a token. */
export interface DependencyEdge {
  /** Index of the head token in the token array. */
  headTokenIndex?: number;
  /** The parse label for the token. */
  label?: string;
}

/** Smallest syntactic building block of the text. */
export interface Token {
  /** Dependency tree parse for this token. */
  dependencyEdge?: DependencyEdge;
  /** Lemma of the token. */
  lemma?: string;
  /** Parts of speech tag for this token. */
  partOfSpeech?: PartOfSpeech;
  /** The token text. */
  text?: TextSpan;
}

/** Enabled features of the text annotation call. */
export interface Features {
  /** Extract document-level sentiment. */
  extractDocumentSentiment?: boolean;
  /** Extract entities. */
  extractEntities?: boolean;
  /** Extract syntax information. */
  extractSyntax?: boolean;
}

/** The entity analysis request message. */
export interface AnalyzeEntitiesRequest {
  /** Input document. */
  document?: Document;
  /** The encoding type used by the API to calculate offsets. */
  encodingType?: EncodingType;
}

/** The entity analysis response message. */
export interface AnalyzeEntitiesResponse {
  /** The recognized entities in the input document. */
  entities?: Entity[];
  /** The language of the text (specified or auto-detected). */
  language?: string;
}

/** The sentiment analysis request message. */
export interface AnalyzeSentimentRequest {
  /** Input document. */
  document?: Document;
  /** The encoding type used to calculate sentence offsets. */
  encodingType?: EncodingType;
}

/** The sentiment analysis response message. */
export interface AnalyzeSentimentResponse {
  /** The overall sentiment of the input document. */
  documentSentiment?: Sentiment;
  /** The language of the text (specified or auto-detected). */
  language?: string;
  /** The sentiment for all the sentences in the document. */
  sentences?: Sentence[];
}

/** The syntax analysis request message. */
export interface AnalyzeSyntaxRequest {
  /** Input document. */
  document?: Document;
  /** The encoding type used by the API to calculate offsets. */
  encodingType?: EncodingType;
}

/** The syntax analysis response message. */
export interface AnalyzeSyntaxResponse {
  /** The language of the text (specified or auto-detected). */
  language?: string;
  /** Sentences in the input document. */
  sentences?: Sentence[];
  /** Tokens along with their syntactic information. */
  tokens?: Token[];
}

/** The request message for the text annotation API. */
export interface AnnotateTextRequest {
  /** Input document. */
  document?: Document;
  /** The encoding type used by the API to calculate offsets. */
  encodingType?: EncodingType;
  /** The enabled features. */
  features?: Features;
}

/** The text annotations response message. */
export interface AnnotateTextResponse {
  /** The overall sentiment for the document. */
  documentSentiment?: Sentiment;
  /** Entities along with their semantic information. */
  entities?: Entity[];
  /** The language of the text (specified or auto-detected). */
  language?: string;
  /** Sentences in the input document. */
  sentences?: Sentence[];
  /** Tokens along with their syntactic information. */
  tokens?: Token[];
}

/** A logical error model that is suitable for different programming environments. */
export interface Status {
  /** The status code, an enum value of google.rpc.Code. */
  code?: number;
  /** A list of messages that carry the error details. */
  details?: Record<string, unknown>[];
  /** A developer-facing error message in English. */
  message?: string;
}

/** Operation id to HTTP method and path template. */
export interface Operations {
  "language.documents.analyzeEntities": { method: "POST"; path: "/v1beta1/documents:analyzeEntities" };
  "language.documents.analyzeSentiment": { method: "POST"; path: "/v1beta1/documents:analyzeSentiment" };
  "language.documents.analyzeSyntax": { method: "POST"; path: "/v1beta1/documents:analyzeSyntax" };
  "language.documents.annotateText": { method: "POST"; path: "/v1beta1/documents:annotateText" };
}
