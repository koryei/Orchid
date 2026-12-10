/**
 * Hand-written response shapes for the DaniWeb Connect API (v4).
 *
 * Only the fields the SDK actually surfaces are modelled; every envelope keeps
 * optional members so partial payloads never break the type checker.
 */

/** Generic pagination envelope returned by list endpoints. */
export interface Pagination {
  readonly limit?: number;
  readonly offset?: number;
  readonly total_records?: number;
}

/** A Daniapp in production mode. */
export interface App {
  readonly id?: number;
  readonly about?: {
    readonly description?: string;
    readonly name?: string;
    readonly website?: { readonly thumbshot?: string; readonly url?: string };
  };
  readonly legal?: { readonly privacy_url?: string; readonly tos_url?: string };
}

/** An audience segment / bubble. */
export interface Bubble {
  readonly id?: number;
  readonly about?: { readonly name?: string };
}

/** A community member persona. */
export interface Member {
  readonly id?: number;
  readonly identity?: {
    readonly avatar_uri?: string;
    readonly badge?: string;
    readonly profile_url?: string;
    readonly username?: string;
  };
  readonly location?: { readonly free_form?: string };
  readonly personal?: {
    readonly about_me?: string;
    readonly birthday?: string;
    readonly interests?: string;
    readonly pc_specs?: string;
  };
  readonly signature?: { readonly parsed?: string; readonly raw?: string };
  readonly stats?: {
    readonly answered_count?: number;
    readonly endorsements_count?: number;
    readonly posts_count?: number;
    readonly reputation_count?: number;
  };
}

/** A user in the current bubble. */
export interface User {
  readonly id?: number;
  readonly business_card?: {
    readonly company_name?: string;
    readonly company_size?: string;
    readonly headline?: string;
    readonly industry?: string;
    readonly interest_tags?: readonly string[];
    readonly job_position?: string;
    readonly summary?: string;
    readonly website?: { readonly thumbshot_uri?: string; readonly url?: string };
  };
  readonly community_persona?: Member;
  readonly profile?: { readonly first_name?: string; readonly last_name?: string };
  readonly usage?: {
    readonly available_status?: boolean;
    readonly joined_timestamp?: string;
    readonly last_activity_timestamp?: string;
    readonly online_status?: boolean;
  };
}

/** The authenticated end user. */
export interface Me extends User {
  readonly location?: {
    readonly city?: string;
    readonly country?: number;
    readonly ip_address?: string;
    readonly latitude?: string;
    readonly longitude?: string;
    readonly region?: string;
  };
  readonly matching?: {
    readonly goals?: readonly string[];
    readonly interest_tags?: readonly string[];
    readonly location_importance?: string;
    readonly targeted_industry?: string;
  };
  readonly profile?: { readonly first_name?: string; readonly introduction?: string; readonly last_name?: string };
  readonly settings?: {
    readonly email?: string;
    readonly email_verified?: boolean;
    readonly notifications?: string;
    readonly timezone?: number;
  };
}

/** A conversation between two users. */
export interface Conversation {
  readonly id?: number;
  readonly first_message?: { readonly author?: User; readonly timestamp?: string };
  readonly latest_message?: Message;
  readonly user_a?: User;
  readonly user_b?: User;
}

/** A direct message. */
export interface Message {
  readonly id?: number;
  readonly author?: User;
  readonly conversation?: Conversation;
  readonly last_seen?: { readonly timestamp?: string; readonly user?: User };
  readonly text?: { readonly parsed?: string };
  readonly timestamp?: string;
}

/** A group discussion. */
export interface Group {
  readonly id?: number;
  readonly first_message?: { readonly timestamp?: string };
  readonly latest_message?: GroupMessage;
  readonly member_count?: number;
  readonly owner?: User;
  readonly properties?: {
    readonly description?: string;
    readonly name?: string;
    readonly privacy?: string;
    readonly slug?: string;
  };
}

/** A message inside a group. */
export interface GroupMessage {
  readonly id?: number;
  readonly author?: User;
  readonly group?: Group;
  readonly last_seen?: { readonly timestamp?: string; readonly user?: User };
  readonly moderated?: { readonly deleted_status?: boolean };
  readonly text?: { readonly parsed?: string };
  readonly timestamp?: string;
}

/** A metadata record attached to a message or user. */
export interface MetadataRecord {
  readonly id?: number;
  readonly app?: App;
  readonly content?: { readonly key?: string; readonly value?: string };
  readonly owner?: User;
  readonly settings?: { readonly privacy?: string };
  readonly status?: { readonly last_updated_timestamp?: string };
}

/** A CV position. */
export interface Position {
  readonly id?: number;
  readonly app?: App;
  readonly category?: string;
  readonly organization?: {
    readonly industry?: string;
    readonly name?: string;
    readonly size?: string;
    readonly ticker?: string;
    readonly type?: string;
    readonly url?: string;
  };
  readonly role?: {
    readonly end_date?: string;
    readonly start_date?: string;
    readonly summary?: string;
    readonly title?: string;
  };
  readonly user?: User;
}

/** A registered webhook. */
export interface Webhook {
  readonly id?: number;
  readonly app?: App;
  readonly event?: { readonly action?: string };
  readonly name?: string;
  readonly object?: { readonly id?: number; readonly type?: string };
  readonly uri?: string;
  readonly user?: User;
}

/** Schedule aggregate row for conversations. */
export interface ConversationSchedule {
  readonly author_count?: number;
  readonly conversation_count?: number;
  readonly conversation_id?: number;
  readonly date?: string;
  readonly first_message?: Message;
  readonly last_message?: Message;
  readonly message_count?: number;
  readonly my_message_count?: number;
  readonly navigation?: {
    readonly earliest_date?: string;
    readonly next_date?: string;
    readonly previous_date?: string;
  };
}

/** Schedule aggregate row for groups. */
export interface GroupSchedule {
  readonly author_count?: number;
  readonly date?: string;
  readonly first_message?: GroupMessage;
  readonly group_count?: number;
  readonly group_id?: number;
  readonly last_message?: GroupMessage;
  readonly message_count?: number;
  readonly my_message_count?: number;
  readonly navigation?: {
    readonly earliest_date?: string;
    readonly next_date?: string;
    readonly previous_date?: string;
  };
}

/** Response envelope shared by most endpoints. */
export interface Envelope<T> {
  readonly data?: T;
  readonly pagination?: Pagination;
  readonly success?: boolean;
}

/** Metadata filter match row. */
export interface MetadataMatch<T> {
  readonly matched_metadata?: Record<string, readonly string[]>;
  readonly message?: T;
  readonly user?: User;
}

/** Search hit with a relevance score. */
export interface Scored<T> {
  readonly relevance?: { readonly score?: number };
  readonly message?: T;
  readonly user?: User;
}
