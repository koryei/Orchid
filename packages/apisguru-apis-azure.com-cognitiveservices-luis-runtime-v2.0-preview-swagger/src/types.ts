/** Supported Azure regions for Cognitive Services endpoints. */
export type AzureRegions =
  | "westus"
  | "westeurope"
  | "southeastasia"
  | "eastus2"
  | "westcentralus"
  | "westus2"
  | "eastus"
  | "southcentralus"
  | "northeurope"
  | "eastasia"
  | "australiaeast"
  | "brazilsouth";

/** Error information returned by the API. */
export interface APIError {
  /** Cause of the error. */
  message?: string;
  /** HTTP Status code. */
  statusCode?: string;
}

/** Child entity in a LUIS Composite Entity. */
export interface CompositeChildModel {
  /** Type of child entity. */
  type: string;
  /** Value extracted by LUIS. */
  value: string;
}

/** LUIS Composite Entity. */
export interface CompositeEntityModel {
  /** Child entities. */
  children: CompositeChildModel[];
  /** Type/name of parent entity. */
  parentType: string;
  /** Value for composite entity extracted by LUIS. */
  value: string;
}

/** An entity extracted from the utterance. */
export interface EntityModel {
  /** The position of the last character of the matched entity within the utterance. */
  endIndex: number;
  /** Name of the entity, as defined in LUIS. */
  entity: string;
  /** The position of the first character of the matched entity within the utterance. */
  startIndex: number;
  /** Type of the entity, as defined in LUIS. */
  type: string;
  /** List of additional properties, e.g. score and resolution values for pre-built LUIS entities. */
  [additionalProperty: string]: unknown;
}

/** An entity that carries a resolution value for a pre-built LUIS entity. */
export interface EntityWithResolution extends EntityModel {
  /** Resolution values for pre-built LUIS entities. */
  resolution: Record<string, unknown>;
}

/** An entity that carries a prediction score. */
export interface EntityWithScore extends EntityModel {
  /** Associated prediction score for the entity (float). */
  score: number;
}

/** An intent detected from the utterance. */
export interface IntentModel {
  /** Name of the intent, as defined in LUIS. */
  intent?: string;
  /** Associated prediction score for the intent (float). */
  score?: number;
}

/** Sentiment of the input utterance. */
export interface Sentiment {
  /** The polarity of the sentiment, can be positive, neutral or negative. */
  label?: string;
  /** Score of the sentiment, ranges from 0 (most negative) to 1 (most positive). */
  score?: number;
}

/** Prediction, based on the input query, containing intent(s) and entities. */
export interface LuisResult {
  /** The corrected utterance (when spell checking was enabled). */
  alteredQuery?: string;
  /** The composite entities extracted from the utterance. */
  compositeEntities?: CompositeEntityModel[];
  /** The entities extracted from the utterance. */
  entities?: EntityModel[];
  /** All the intents (and their score) that were detected from utterance. */
  intents?: IntentModel[];
  /** The input utterance that was analized. */
  query?: string;
  /** Sentiment of the input utterance. */
  sentimentAnalysis?: Sentiment;
  /** The intent with the highest score. */
  topScoringIntent?: IntentModel;
}

/** The utterance to predict, posted as the request body. */
export type Q = string;

/** Optional query string parameters shared by both prediction operations. */
export interface PredictionQueryOptions {
  /** The timezone offset for the location of the request. */
  timezoneOffset?: number;
  /** If true, return all intents instead of just the top scoring intent. */
  verbose?: boolean;
  /** Use the staging endpoint slot. */
  staging?: boolean;
  /** Enable spell checking. */
  spellCheck?: boolean;
  /** The subscription key to use when enabling bing spell check. */
  "bing-spell-check-subscription-key"?: string;
  /** Log query (default is true). */
  log?: boolean;
}

/** Query parameters of `GET /{appId}`. */
export interface Resolve2Params extends PredictionQueryOptions {
  /** The LUIS application ID (guid). */
  appId: string;
  /** The utterance to predict (max 500 characters). */
  q: string;
}

/** Query parameters of `POST /{appId}`. */
export interface ResolveParams extends PredictionQueryOptions {
  /** The LUIS application ID (guid). */
  appId: string;
}
