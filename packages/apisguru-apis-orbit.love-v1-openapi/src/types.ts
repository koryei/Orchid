/**
 * TypeScript types for the Orbit API v1.
 *
 * Derived from the OpenAPI 3.0.1 document
 * `specs/valid/apisguru-apis-orbit.love-v1-openapi.json`
 * (served at https://app.orbit.love/api/v1).
 */

/** Generic JSON object used where the specification keeps a free-form object. */
export type JsonObject = Record<string, unknown>;

/** JSON:API style resource identifier. */
export interface ResourceIdentifier {
  id?: string;
  type?: string;
}

/** JSON:API style relationship bag. */
export interface Relationships {
  [key: string]: { data?: ResourceIdentifier | ResourceIdentifier[] | null } | undefined;
}

/** JSON:API style single resource envelope. */
export interface Resource<TAttributes = JsonObject> {
  id?: string;
  type?: string;
  attributes?: TAttributes;
  relationships?: Relationships;
}

/** JSON:API style collection envelope with pagination links. */
export interface CollectionResponse<TAttributes = JsonObject> {
  data?: Array<Resource<TAttributes>>;
  included?: Array<Resource>;
  links?: { first?: string | null; last?: string | null; next?: string | null; prev?: string | null };
}

/** JSON:API style document envelope. */
export interface DocumentResponse<TAttributes = JsonObject> {
  data?: Resource<TAttributes>;
  included?: Array<Resource>;
}

/** Error envelope returned by failing requests. */
export interface OrbitApiErrorBody {
  errors?: JsonObject | string;
  message?: string;
  [key: string]: unknown;
}

/** Attributes of the current user. */
export interface UserAttributes {
  name?: string;
  email?: string;
  created_at?: string;
  updated_at?: string;
}

/** Attributes of a workspace. */
export interface WorkspaceAttributes {
  name?: string;
  slug?: string;
  activities_count?: number;
  members_count?: number;
  orbit_level_counts?: Record<string, number>;
  tags?: JsonObject;
  created_at?: string;
  updated_at?: string;
}

/** A member record. */
export interface MemberAttributes {
  name?: string;
  slug?: string;
  email?: string | null;
  github?: string | null;
  twitter?: string | null;
  linkedin?: string | null;
  devto?: string | null;
  discord?: string | null;
  discourse?: string | null;
  company?: string | null;
  title?: string | null;
  location?: string | null;
  bio?: string | null;
  birthday?: string | null;
  pronouns?: string | null;
  tshirt?: string | null;
  shipping_address?: string | null;
  url?: string | null;
  avatar_url?: string | null;
  tags?: string[] | JsonObject;
  tag_list?: string[];
  topics?: string | null;
  languages?: string | null;
  reach?: number;
  love?: number | null;
  orbit_level?: number | null;
  orbit_url?: string | null;
  activities_count?: number;
  activities_score?: number;
  first_activity_occurred_at?: string | null;
  last_activity_occurred_at?: string | null;
  teammate?: boolean;
  created?: boolean;
  source?: string;
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
  merged_at?: string | null;
}

/** Request body accepted when creating or updating a member. */
export interface MemberInput {
  name?: string;
  slug?: string;
  email?: string;
  github?: string;
  twitter?: string;
  linkedin?: string;
  devto?: string;
  discord?: string;
  discourse?: string;
  company?: string;
  title?: string;
  location?: string;
  bio?: string;
  birthday?: string;
  pronouns?: string;
  tshirt?: string;
  shipping_address?: string;
  url?: string;
  tags?: string;
  tags_to_add?: string;
  tag_list?: string;
  teammate?: boolean;
}

/** Identity of a person in a source system. */
export interface IdentityInput {
  source: string;
  source_host?: string;
  uid?: string;
  username?: string;
  email?: string;
  name?: string;
  url?: string;
}

/** Attributes shared by every activity. */
export interface ActivityAttributes {
  action?: string;
  key?: string;
  type?: string;
  weight?: string;
  tags?: string[];
  properties?: JsonObject;
  orbit_url?: string;
  activity_link?: string;
  occurred_at?: string;
  created_at?: string;
  updated_at?: string;
  custom_title?: string;
  custom_description?: string;
  custom_link?: string;
  custom_link_text?: string;
  custom_type?: string;
  custom_context?: JsonObject | null;
}

/** Custom activity body. */
export interface ActivityInput {
  activity_type?: string;
  activity_type_key?: string;
  title: string;
  description?: string;
  key?: string;
  link?: string;
  link_text?: string;
  occurred_at?: string;
  properties?: JsonObject;
  weight?: string;
}

/** Content ("post") activity body. */
export interface PostActivityInput {
  activity_type: "content";
  url: string;
  occurred_at?: string;
}

/** Body accepted by `POST /{workspace_slug}/activities`. */
export interface ActivityAndIdentityInput {
  activity?: (ActivityInput | PostActivityInput) & { member?: MemberInput };
  identity?: IdentityInput;
}

/** Body accepted by `POST /{workspace_slug}/members`. */
export interface MemberAndIdentityInput {
  member?: MemberInput;
  identity?: IdentityInput;
}

/** Attributes of an activity type. */
export interface ActivityTypeAttributes {
  channel?: string;
  key?: string;
  name?: string;
  short_name?: string;
  source?: string;
  weight?: string;
}

/** Note body. */
export interface NoteInput {
  body: string;
}

/** Note attributes. */
export interface NoteAttributes {
  body?: string;
  id?: string;
  created_at?: string;
  updated_at?: string;
}

/** Organization request body. */
export interface OrganizationInput {
  lifecycle_stage: string;
  crm_url: string;
  source: string;
  crm_uid?: string;
  deal_closed_date?: string;
  owner_email?: string;
  owner_name?: string;
  price_plan?: string;
}

/** Alert delivered to a webhook destination. */
export interface AlertInput {
  name: string;
  event_type?: string;
  member_tags?: string[];
  activity_types?: string[];
}

/** Destination of a webhook. */
export interface DestinationInput {
  name: string;
  url: string;
  alerts?: AlertInput[];
}

/** Webhook subscription body. */
export interface WebhookSubscriptionInput {
  name: string;
  event_type: string;
  url: string;
  secret?: string;
  activity_tags?: string[];
  activity_types?: string[];
  member_tags?: string[];
}

/** Webhook attributes. */
export interface WebhookAttributes {
  name?: string;
  url?: string;
  event_type?: string;
  enabled?: boolean;
  include_teammates?: boolean;
  activity_tags?: string[];
  activity_types?: string[];
  activity_keywords?: string[];
  member_tags?: string[];
  created_at?: string;
  updated_at?: string;
}

/** Statistics returned by the workspace reports endpoint. */
export interface StatisticsAttributes {
  activities?: JsonObject;
  members?: JsonObject;
  overview?: JsonObject;
  timeframe?: JsonObject;
  workspace_id?: string;
}

/** Query parameters shared by the activity list endpoints. */
export interface ActivityListQuery {
  affiliation?: "member" | "teammate";
  member_tags?: string;
  orbit?: string;
  activity_type?: string;
  identity?: string;
  "company[]"?: string;
  "title[]"?: string;
  "regions[]"?: string;
  "countries[]"?: string;
  "cities[]"?: string;
  start_date?: string;
  end_date?: string;
  relative?: string;
  page?: string;
  direction?: "ASC" | "DESC";
  items?: "10" | "50" | "100";
  sort?: "occurred_at" | "member";
  type?: string;
}

/** Query parameters shared by the member list endpoints. */
export type MemberListQuery = Omit<ActivityListQuery, "sort"> & {
  query?: string;
  activities_count_min?: string;
  activities_count_max?: string;
  sort?:
    | "activities_count"
    | "company"
    | "created_at"
    | "first_activity"
    | "github_followers"
    | "id"
    | "last_activity"
    | "location"
    | "love"
    | "name"
    | "orbit"
    | "reach"
    | "title"
    | "twitter_followers"
    | "updated_at"
    | "occurred_at"
    | "member";
};
