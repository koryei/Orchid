/**
 * Type definitions mirroring the schemas of the Google Play Game Services
 * Publishing API `v1configuration` OpenAPI document.
 */

/** A localized string resource. */
export interface LocalizedString {
  /** Identifies the resource type: `gamesConfiguration#localizedString`. */
  kind?: string;
  /** The locale string, e.g. `en_US`. */
  locale?: string;
  /** The string value. */
  value?: string;
}

/** A localized string bundle resource. */
export interface LocalizedStringBundle {
  /** Identifies the resource type: `gamesConfiguration#localizedStringBundle`. */
  kind?: string;
  /** The locale strings. */
  translations?: LocalizedString[];
}

/** An achievement configuration detail. */
export interface AchievementConfigurationDetail {
  /** Localized strings for the achievement description. */
  description?: LocalizedStringBundle;
  /** The icon url of this achievement; writes to this field are ignored. */
  iconUrl?: string;
  /** Identifies the resource type: `gamesConfiguration#achievementConfigurationDetail`. */
  kind?: string;
  /** Localized strings for the achievement name. */
  name?: LocalizedStringBundle;
  /** Point value for the achievement. */
  pointValue?: number;
  /** The sort rank of this achievement; writes to this field are ignored. */
  sortRank?: number;
}

/** An achievement configuration resource. */
export interface AchievementConfiguration {
  /** The type of the achievement. */
  achievementType?: "ACHIEVEMENT_TYPE_UNSPECIFIED" | "STANDARD" | "INCREMENTAL" | string;
  /** The draft data of the achievement. */
  draft?: AchievementConfigurationDetail;
  /** The ID of the achievement. */
  id?: string;
  /** The initial state of the achievement. */
  initialState?: "INITIAL_STATE_UNSPECIFIED" | "HIDDEN" | "REVEALED" | string;
  /** Identifies the resource type: `gamesConfiguration#achievementConfiguration`. */
  kind?: string;
  /** The read-only published data of the achievement. */
  published?: AchievementConfigurationDetail;
  /** Steps to unlock; only applicable to incremental achievements. */
  stepsToUnlock?: number;
  /** The token for this resource. */
  token?: string;
}

/** A list configurations response for achievements. */
export interface AchievementConfigurationListResponse {
  /** The achievement configurations. */
  items?: AchievementConfiguration[];
  /** Identifies the resource type: `gamesConfiguration#achievementConfigurationListResponse`. */
  kind?: string;
  /** The pagination token for the next page of results. */
  nextPageToken?: string;
}

/** A number affix resource used for plural-aware numeric formatting. */
export interface GamesNumberAffixConfiguration {
  /** Plural category for "small" numbers (e.g. 2, 3, 4 in Czech). */
  few?: LocalizedStringBundle;
  /** Plural category for "large" numbers (e.g. 11-99 in Maltese). */
  many?: LocalizedStringBundle;
  /** Plural category for one (e.g. 1 in English). */
  one?: LocalizedStringBundle;
  /** Plural category for quantities without special treatment (e.g. 42 in English). */
  other?: LocalizedStringBundle;
  /** Plural category for two (e.g. 2 in Welsh). */
  two?: LocalizedStringBundle;
  /** Plural category for zero (e.g. 0 in Arabic). */
  zero?: LocalizedStringBundle;
}

/** A number format resource. */
export interface GamesNumberFormatConfiguration {
  /** The currency code string; only used for the CURRENCY format type. */
  currencyCode?: string;
  /** The number of decimal places; only used for the NUMERIC format type. */
  numDecimalPlaces?: number;
  /** The formatting for the number. */
  numberFormatType?: "NUMBER_FORMAT_TYPE_UNSPECIFIED" | "NUMERIC" | "TIME_DURATION" | "CURRENCY" | string;
  /** An optional suffix for the NUMERIC format type. */
  suffix?: GamesNumberAffixConfiguration;
}

/** A leaderboard configuration detail. */
export interface LeaderboardConfigurationDetail {
  /** The icon url of this leaderboard; writes to this field are ignored. */
  iconUrl?: string;
  /** Identifies the resource type: `gamesConfiguration#leaderboardConfigurationDetail`. */
  kind?: string;
  /** Localized strings for the leaderboard name. */
  name?: LocalizedStringBundle;
  /** The score formatting for the leaderboard. */
  scoreFormat?: GamesNumberFormatConfiguration;
  /** The sort rank of this leaderboard; writes to this field are ignored. */
  sortRank?: number;
}

/** A leaderboard configuration resource. */
export interface LeaderboardConfiguration {
  /** The draft data of the leaderboard. */
  draft?: LeaderboardConfigurationDetail;
  /** The ID of the leaderboard. */
  id?: string;
  /** Identifies the resource type: `gamesConfiguration#leaderboardConfiguration`. */
  kind?: string;
  /** The read-only published data of the leaderboard. */
  published?: LeaderboardConfigurationDetail;
  /** Maximum score that can be posted to this leaderboard (int64 as string). */
  scoreMax?: string;
  /** Minimum score that can be posted to this leaderboard (int64 as string). */
  scoreMin?: string;
  /** The ordering applied to scores. */
  scoreOrder?: "SCORE_ORDER_UNSPECIFIED" | "LARGER_IS_BETTER" | "SMALLER_IS_BETTER" | string;
  /** The token for this resource. */
  token?: string;
}

/** A list configurations response for leaderboards. */
export interface LeaderboardConfigurationListResponse {
  /** The leaderboard configurations. */
  items?: LeaderboardConfiguration[];
  /** Identifies the resource type: `gamesConfiguration#leaderboardConfigurationListResponse`. */
  kind?: string;
  /** The pagination token for the next page of results. */
  nextPageToken?: string;
}

/**
 * Google discovery-style query parameters accepted by every operation.
 * `$`-prefixed keys are addressed through {@link GoogleQueryParams.xgafv}.
 */
export interface GoogleQueryParams {
  /** V1 error format (`1` or `2`), sent as `$.xgafv`. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string assigned to a user, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media (e.g. `raw`, `multipart`). */
  upload_protocol?: string;
  /** Legacy upload protocol for media (e.g. `media`, `multipart`). */
  uploadType?: string;
}

/** Query parameters accepted by the paged list operations. */
export interface ListQueryParams extends GoogleQueryParams {
  /** The maximum number of resource configurations to return, used for paging. */
  maxResults?: number;
  /** The token returned by the previous request. */
  pageToken?: string;
}
