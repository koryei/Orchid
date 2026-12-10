/**
 * Hand-written TypeScript models for the Idea Hub API v1alpha.
 *
 * Derived from the `components.schemas` of
 * `specs/valid/apisguru-apis-googleapis.com-ideahub-v1alpha-openapi.json`.
 */

/** Represents locales that are available for a web property. */
export interface AvailableLocale {
  /** A string in BCP 47 format, without a resource prefix. */
  locale?: string;
  /** BCP 47 locale prefixed with platform, property and `locales/`. */
  name?: string;
}

/** A single Idea that we want to show the end user. */
export interface Idea {
  /** Unique identifier for the idea. Format: ideas/{ideaId} */
  name?: string;
  /** The idea's text. */
  text?: string;
  /** The Topics that match the idea. */
  topics?: Topic[];
}

/** The activity types an idea activity entry may record. */
export type IdeaActivityType =
  | "TYPE_UNSPECIFIED"
  | "POST_DRAFTED"
  | "POST_PUBLISHED"
  | "POST_DELETED"
  | "POST_UNPUBLISHED";

/** An idea activity entry. */
export interface IdeaActivity {
  /** The Idea IDs for this entry. If empty, topics should be set. */
  ideas?: string[];
  /** Unique identifier for the idea activity. Ignored when creating. */
  name?: string;
  /** The Topic IDs for this entry. If empty, ideas should be set. */
  topics?: string[];
  /** The type of activity performed. */
  type?: IdeaActivityType;
  /** The uri the activity relates to. */
  uri?: string;
}

/** Represents idea state specific to a web property. */
export interface IdeaState {
  /** Whether the idea is dismissed. */
  dismissed?: boolean;
  /** Unique identifier for the idea state. */
  name?: string;
  /** Whether the idea is saved. */
  saved?: boolean;
}

/** Response listing the locales where ideas are available. */
export interface ListAvailableLocalesResponse {
  /** Locales for which ideas are available for the given Creator. */
  availableLocales?: AvailableLocale[];
  /** Token to retrieve the next page, when one exists. */
  nextPageToken?: string;
}

/** Response for the ideas list endpoints. */
export interface ListIdeasResponse {
  /** Results for the ListIdeasRequest. */
  ideas?: Idea[];
  /** Used to fetch the next page in a subsequent request. */
  nextPageToken?: string;
}

/** Represents a Topic umbrella for a list of questions a Creator may answer. */
export interface Topic {
  /** String displayed to the creator indicating the name of the Topic. */
  displayName?: string;
  /** The mID of the topic. */
  mid?: string;
  /** Unique identifier for the topic. Format: topics/{topic} */
  name?: string;
}

/** Represents topic state specific to a web property. */
export interface TopicState {
  /** Whether the topic is dismissed. */
  dismissed?: boolean;
  /** Unique identifier for the topic state. */
  name?: string;
  /** Whether the topic is saved. */
  saved?: boolean;
}

/** Query parameters shared by every operation of the API. */
export interface GlobalQueryParams {
  /** V1 error format. */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  upload_protocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}
