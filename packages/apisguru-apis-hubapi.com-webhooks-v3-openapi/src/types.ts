/**
 * Type definitions for the HubSpot Webhooks API (v3).
 *
 * Hand-written from the OpenAPI 3.0.1 document so the SDK stays
 * zero-dependency at runtime.
 */

/** Time scale for webhook throttling. */
export type ThrottlingPeriod = "SECONDLY" | "ROLLING_MINUTE";

/** Event types an app can subscribe to. */
export type SubscriptionEventType =
  | "contact.propertyChange"
  | "company.propertyChange"
  | "deal.propertyChange"
  | "ticket.propertyChange"
  | "product.propertyChange"
  | "line_item.propertyChange"
  | "contact.creation"
  | "contact.deletion"
  | "contact.privacyDeletion"
  | "company.creation"
  | "company.deletion"
  | "deal.creation"
  | "deal.deletion"
  | "ticket.creation"
  | "ticket.deletion"
  | "product.creation"
  | "product.deletion"
  | "line_item.creation"
  | "line_item.deletion"
  | "conversation.creation"
  | "conversation.deletion"
  | "conversation.newMessage"
  | "conversation.privacyDeletion"
  | "conversation.propertyChange"
  | "contact.merge"
  | "company.merge"
  | "deal.merge"
  | "ticket.merge"
  | "product.merge"
  | "line_item.merge"
  | "contact.restore"
  | "company.restore"
  | "deal.restore"
  | "ticket.restore"
  | "product.restore"
  | "line_item.restore"
  | "contact.associationChange"
  | "company.associationChange"
  | "deal.associationChange"
  | "ticket.associationChange"
  | "line_item.associationChange";

/** Batch status values. */
export type BatchStatus = "PENDING" | "PROCESSING" | "CANCELED" | "COMPLETE";

/** Configuration details for webhook throttling. */
export interface ThrottlingSettings {
  /** The maximum number of concurrent HTTP requests HubSpot will attempt to make to your app. */
  maxConcurrentRequests: number;
  /** Time scale for this setting. */
  period: ThrottlingPeriod;
}

/** New or updated webhook settings for an app. */
export interface SettingsChangeRequest {
  /** A publicly available URL for HubSpot to call where event payloads will be delivered. */
  targetUrl: string;
  throttling: ThrottlingSettings;
}

/** Webhook settings for an app. */
export interface SettingsResponse {
  /** When this subscription was created (ISO 8601). */
  createdAt: string;
  /** A publicly available URL for HubSpot to call where event payloads will be delivered. */
  targetUrl: string;
  throttling: ThrottlingSettings;
  /** When this subscription was last updated (ISO 8601). */
  updatedAt?: string;
}

/** New webhook subscription for an app. */
export interface SubscriptionCreateRequest {
  /** Determines if the subscription is active or paused. Defaults to false. */
  active?: boolean;
  /** Type of event to listen for. */
  eventType: SubscriptionEventType;
  /** The internal name of the property to monitor for changes. */
  propertyName?: string;
}

/** Updated details for a subscription. */
export interface SubscriptionPatchRequest {
  /** Determines if the subscription is active or paused. */
  active?: boolean;
}

/** Single entry of a batch subscription update. */
export interface SubscriptionBatchUpdateRequest {
  active: boolean;
  id: number;
}

/** Batch input wrapper for subscription batch updates. */
export interface BatchInputSubscriptionBatchUpdateRequest {
  inputs: SubscriptionBatchUpdateRequest[];
}

/** Complete details for an event subscription. */
export interface SubscriptionResponse {
  active: boolean;
  createdAt: string;
  eventType: SubscriptionEventType;
  /** The unique ID of the subscription. */
  id: string;
  propertyName?: string;
  updatedAt?: string;
}

/** List of event subscriptions for an app. */
export interface SubscriptionListResponse {
  results: SubscriptionResponse[];
}

/** Batch response wrapping subscription results. */
export interface BatchResponseSubscriptionResponse {
  completedAt: string;
  links?: Record<string, string>;
  requestedAt?: string;
  results: SubscriptionResponse[];
  startedAt: string;
  status: BatchStatus;
}

/** Error detail entry used by {@link StandardError}. */
export interface ErrorDetail {
  code?: string;
  context?: Record<string, string[]>;
  in?: string;
  message: string;
  subCategory?: string;
}

/** Standard error body returned by batch endpoints. */
export interface StandardError {
  category: string;
  context: Record<string, string[]>;
  errors: ErrorDetail[];
  id?: string;
  links: Record<string, string>;
  message: string;
  status: string;
  subCategory?: Record<string, unknown>;
}

/** Batch response that may also carry per-item errors. */
export interface BatchResponseSubscriptionResponseWithErrors {
  completedAt: string;
  errors?: StandardError[];
  links?: Record<string, string>;
  numErrors?: number;
  requestedAt?: string;
  results: SubscriptionResponse[];
  startedAt: string;
  status: BatchStatus;
}

/** HubSpot error envelope. */
export interface ErrorResponse {
  category: string;
  context?: Record<string, string[]>;
  correlationId: string;
  errors?: ErrorDetail[];
  links?: Record<string, string>;
  message: string;
  subCategory?: string;
}
