/**
 * TypeScript types for the Twilio Content API v1 (1.55.0).
 * Derived from `specs/valid/apisguru-apis-twilio.com-twilio_content_v1-1.55.0-openapi.json`.
 */

/** Shared pagination envelope returned by Twilio list resources. */
export interface Meta {
  first_page_url?: string;
  key?: string;
  next_page_url?: string | null;
  page?: number;
  page_size?: number;
  previous_page_url?: string | null;
  url?: string;
}

/** Query parameters accepted by every Twilio list operation. */
export interface ListParams {
  /** How many resources to return in each list page (1-1000, default 50). */
  PageSize?: number;
  /** The page index, for client state only. */
  Page?: number;
  /** The page token provided by the API. */
  PageToken?: string;
}

/** A Content resource: rich messaging content. */
export interface Content {
  account_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  language?: string | null;
  links?: Record<string, string> | null;
  sid?: string | null;
  types?: unknown;
  url?: string | null;
  variables?: unknown;
}

/** A page of Content resources. */
export interface ContentPage {
  contents?: Content[];
  meta?: Meta;
}

/** The approval status of a Content resource. */
export interface ApprovalFetch {
  account_sid?: string | null;
  sid?: string | null;
  url?: string | null;
  whatsapp?: unknown;
}

/** A Content resource together with its approval request status. */
export interface ContentAndApprovals {
  account_sid?: string | null;
  approval_requests?: unknown;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  language?: string | null;
  sid?: string | null;
  types?: unknown;
  variables?: unknown;
}

/** A page of Content-and-Approvals resources. */
export interface ContentAndApprovalsPage {
  contents?: ContentAndApprovals[];
  meta?: Meta;
}

/** A Legacy Content resource: legacy rich messaging content. */
export interface LegacyContent {
  account_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  language?: string | null;
  legacy_body?: string | null;
  legacy_template_name?: string | null;
  sid?: string | null;
  types?: unknown;
  url?: string | null;
  variables?: unknown;
}

/** A page of Legacy Content resources. */
export interface LegacyContentPage {
  contents?: LegacyContent[];
  meta?: Meta;
}
