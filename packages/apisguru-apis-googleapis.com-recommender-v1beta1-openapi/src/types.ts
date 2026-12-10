/**
 * TypeScript types for the Google Cloud Recommender API (v1beta1) schemas.
 *
 * All schemas are declared permissively (`[key: string]: unknown` index
 * signatures) so that server-side additions never break a consumer, while the
 * documented fields keep precise, useful types.
 */

/** Shared shape of an arbitrary JSON object returned by the API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Fields shared by every Google API error body. */
export interface ErrorBody {
  readonly error?: {
    readonly code?: number;
    readonly message?: string;
    readonly status?: string;
  };
}

/** Represents an amount of money with its currency type. */
export interface GoogleTypeMoney extends JsonObject {
  readonly currencyCode?: string;
  readonly nanos?: number;
  readonly units?: string;
}

/** A resource that represents a Google Cloud location. */
export interface GoogleCloudLocationLocation extends JsonObject {
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly locationId?: string;
  readonly metadata?: JsonObject;
  readonly name?: string;
}

/** The response message for Locations.ListLocations. */
export interface GoogleCloudLocationListLocationsResponse extends JsonObject {
  readonly locations?: GoogleCloudLocationLocation[];
  readonly nextPageToken?: string;
}

/** Contains metadata about how much money a recommendation can save or incur. */
export interface GoogleCloudRecommenderV1beta1CostProjection extends JsonObject {
  readonly cost?: GoogleTypeMoney;
  readonly costInLocalCurrency?: GoogleTypeMoney;
  readonly duration?: string;
  readonly pricingType?: "PRICING_TYPE_UNSPECIFIED" | "LIST_PRICE" | "CUSTOM_PRICE" | string;
}

/** Impact categories a recommendation or insight can target. */
export type CategoryType =
  | "CATEGORY_UNSPECIFIED"
  | "COST"
  | "SECURITY"
  | "PERFORMANCE"
  | "MANAGEABILITY"
  | "SUSTAINABILITY"
  | "RELIABILITY";

/** Contains information on the impact of a reliability recommendation. */
export interface GoogleCloudRecommenderV1beta1ReliabilityProjection extends JsonObject {
  readonly details?: JsonObject;
  readonly risks?: ("RISK_TYPE_UNSPECIFIED" | "SERVICE_DISRUPTION" | "DATA_LOSS" | "ACCESS_DENY" | string)[];
}

/** Contains various ways of describing the impact on security. */
export interface GoogleCloudRecommenderV1beta1SecurityProjection extends JsonObject {
  readonly details?: JsonObject;
}

/** Contains metadata about how much sustainability a recommendation can save or incur. */
export interface GoogleCloudRecommenderV1beta1SustainabilityProjection extends JsonObject {
  readonly duration?: string;
  readonly kgCO2e?: number;
}

/** Contains the impact a recommendation can have for a given category. */
export interface GoogleCloudRecommenderV1beta1Impact extends JsonObject {
  readonly category?: CategoryType | string;
  readonly costProjection?: GoogleCloudRecommenderV1beta1CostProjection;
  readonly reliabilityProjection?: GoogleCloudRecommenderV1beta1ReliabilityProjection;
  readonly securityProjection?: GoogleCloudRecommenderV1beta1SecurityProjection;
  readonly sustainabilityProjection?: GoogleCloudRecommenderV1beta1SustainabilityProjection;
}

/** Reference to an associated recommendation. */
export interface GoogleCloudRecommenderV1beta1InsightRecommendationReference extends JsonObject {
  readonly recommendation?: string;
}

/** Information related to insight state. */
export interface GoogleCloudRecommenderV1beta1InsightStateInfo extends JsonObject {
  readonly state?: "STATE_UNSPECIFIED" | "ACTIVE" | "ACCEPTED" | "DISMISSED" | string;
  readonly stateMetadata?: Record<string, string>;
}

/** An insight along with the information used to derive the insight. */
export interface GoogleCloudRecommenderV1beta1Insight extends JsonObject {
  readonly associatedRecommendations?: GoogleCloudRecommenderV1beta1InsightRecommendationReference[];
  readonly category?: CategoryType | string;
  readonly content?: JsonObject;
  readonly description?: string;
  readonly etag?: string;
  readonly insightSubtype?: string;
  readonly lastRefreshTime?: string;
  readonly name?: string;
  readonly observationPeriod?: string;
  readonly severity?: "SEVERITY_UNSPECIFIED" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | string;
  readonly stateInfo?: GoogleCloudRecommenderV1beta1InsightStateInfo;
  readonly targetResources?: string[];
}

/** The type of insight. */
export interface GoogleCloudRecommenderV1beta1InsightType extends JsonObject {
  readonly name?: string;
}

/** A configuration to customize the generation of insights. */
export interface GoogleCloudRecommenderV1beta1InsightTypeGenerationConfig extends JsonObject {
  readonly params?: JsonObject;
}

/** Configuration for an InsightType. */
export interface GoogleCloudRecommenderV1beta1InsightTypeConfig extends JsonObject {
  readonly annotations?: Record<string, string>;
  readonly displayName?: string;
  readonly etag?: string;
  readonly insightTypeGenerationConfig?: GoogleCloudRecommenderV1beta1InsightTypeGenerationConfig;
  readonly name?: string;
  readonly revisionId?: string;
  readonly updateTime?: string;
}

/** Response for the ListInsightTypes method. */
export interface GoogleCloudRecommenderV1beta1ListInsightTypesResponse extends JsonObject {
  readonly insightTypes?: GoogleCloudRecommenderV1beta1InsightType[];
  readonly nextPageToken?: string;
}

/** Response to the ListInsights method. */
export interface GoogleCloudRecommenderV1beta1ListInsightsResponse extends JsonObject {
  readonly insights?: GoogleCloudRecommenderV1beta1Insight[];
  readonly nextPageToken?: string;
}

/** Response to the ListRecommendations method. */
export interface GoogleCloudRecommenderV1beta1ListRecommendationsResponse extends JsonObject {
  readonly nextPageToken?: string;
  readonly recommendations?: GoogleCloudRecommenderV1beta1Recommendation[];
}

/** The type of a recommender. */
export interface GoogleCloudRecommenderV1beta1RecommenderType extends JsonObject {
  readonly name?: string;
}

/** Response for the ListRecommender method. */
export interface GoogleCloudRecommenderV1beta1ListRecommendersResponse extends JsonObject {
  readonly nextPageToken?: string;
  readonly recommenders?: GoogleCloudRecommenderV1beta1RecommenderType[];
}

/** Request for the MarkInsightAccepted method. */
export interface GoogleCloudRecommenderV1beta1MarkInsightAcceptedRequest extends JsonObject {
  readonly etag?: string;
  readonly stateMetadata?: Record<string, string>;
}

/** Request for the MarkRecommendationClaimed method. */
export interface GoogleCloudRecommenderV1beta1MarkRecommendationClaimedRequest extends JsonObject {
  readonly etag?: string;
  readonly stateMetadata?: Record<string, string>;
}

/** Request for the MarkRecommendationDismissed method. */
export interface GoogleCloudRecommenderV1beta1MarkRecommendationDismissedRequest extends JsonObject {
  readonly etag?: string;
}

/** Request for the MarkRecommendationFailed method. */
export interface GoogleCloudRecommenderV1beta1MarkRecommendationFailedRequest extends JsonObject {
  readonly etag?: string;
  readonly stateMetadata?: Record<string, string>;
}

/** Request for the MarkRecommendationSucceeded method. */
export interface GoogleCloudRecommenderV1beta1MarkRecommendationSucceededRequest extends JsonObject {
  readonly etag?: string;
  readonly stateMetadata?: Record<string, string>;
}

/** Contains various matching options for values for a GCP resource field. */
export interface GoogleCloudRecommenderV1beta1ValueMatcher extends JsonObject {
  readonly matchesPattern?: string;
}

/** Contains an operation for a resource loosely based on the JSON-PATCH format. */
export interface GoogleCloudRecommenderV1beta1Operation extends JsonObject {
  readonly action?: string;
  readonly path?: string;
  readonly pathFilters?: JsonObject;
  readonly pathValueMatchers?: Record<string, GoogleCloudRecommenderV1beta1ValueMatcher>;
  readonly resource?: string;
  readonly resourceType?: string;
  readonly sourcePath?: string;
  readonly sourceResource?: string;
  readonly value?: unknown;
  readonly valueMatcher?: GoogleCloudRecommenderV1beta1ValueMatcher;
}

/** Group of operations that need to be performed atomically. */
export interface GoogleCloudRecommenderV1beta1OperationGroup extends JsonObject {
  readonly operations?: GoogleCloudRecommenderV1beta1Operation[];
}

/** Contains what resources are changing and how they are changing. */
export interface GoogleCloudRecommenderV1beta1RecommendationContent extends JsonObject {
  readonly operationGroups?: GoogleCloudRecommenderV1beta1OperationGroup[];
  readonly overview?: JsonObject;
}

/** Reference to an associated insight. */
export interface GoogleCloudRecommenderV1beta1RecommendationInsightReference extends JsonObject {
  readonly insight?: string;
}

/** Information for state. Contains state and metadata. */
export interface GoogleCloudRecommenderV1beta1RecommendationStateInfo extends JsonObject {
  readonly state?:
    | "STATE_UNSPECIFIED"
    | "ACTIVE"
    | "CLAIMED"
    | "SUCCEEDED"
    | "FAILED"
    | "DISMISSED"
    | string;
  readonly stateMetadata?: Record<string, string>;
}

/** A recommendation along with a suggested action. */
export interface GoogleCloudRecommenderV1beta1Recommendation extends JsonObject {
  readonly additionalImpact?: GoogleCloudRecommenderV1beta1Impact[];
  readonly associatedInsights?: GoogleCloudRecommenderV1beta1RecommendationInsightReference[];
  readonly content?: GoogleCloudRecommenderV1beta1RecommendationContent;
  readonly description?: string;
  readonly etag?: string;
  readonly lastRefreshTime?: string;
  readonly name?: string;
  readonly primaryImpact?: GoogleCloudRecommenderV1beta1Impact;
  readonly priority?: "PRIORITY_UNSPECIFIED" | "P4" | "P3" | "P2" | "P1" | string;
  readonly recommenderSubtype?: string;
  readonly stateInfo?: GoogleCloudRecommenderV1beta1RecommendationStateInfo;
  readonly targetResources?: string[];
  readonly xorGroupId?: string;
}

/** A configuration to customize the generation of recommendations. */
export interface GoogleCloudRecommenderV1beta1RecommenderGenerationConfig extends JsonObject {
  readonly params?: JsonObject;
}

/** Configuration for a Recommender. */
export interface GoogleCloudRecommenderV1beta1RecommenderConfig extends JsonObject {
  readonly annotations?: Record<string, string>;
  readonly displayName?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly recommenderGenerationConfig?: GoogleCloudRecommenderV1beta1RecommenderGenerationConfig;
  readonly revisionId?: string;
  readonly updateTime?: string;
}
