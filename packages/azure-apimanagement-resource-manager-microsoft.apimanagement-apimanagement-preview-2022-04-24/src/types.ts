/**
 * Resource shapes for the Azure API Management notifications API
 * (`2022-04-01-preview`). Only the fields returned by the `notifications`,
 * `recipientUsers` and `recipientEmails` operations are modelled.
 */

/** Error envelope returned by Azure Resource Manager on failure. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
    readonly details?: readonly ErrorResponse[];
  };
}

/** Properties of a publisher notification. */
export interface NotificationContractProperties {
  readonly title: string;
  readonly description?: string;
}

/** A publisher notification such as `RequestPublisherNotificationMessage`. */
export interface NotificationContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: NotificationContractProperties;
}

/** Paged collection of notifications. */
export interface NotificationCollection {
  readonly value?: readonly NotificationContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Properties of a notification recipient user. */
export interface RecipientUserContractProperties {
  readonly userId: string;
}

/** A user subscribed to a notification. */
export interface RecipientUserContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: RecipientUserContractProperties;
}

/** Paged collection of notification recipient users. */
export interface RecipientUserCollection {
  readonly value?: readonly RecipientUserContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Properties of a notification recipient email. */
export interface RecipientEmailContractProperties {
  readonly email: string;
}

/** An email address subscribed to a notification. */
export interface RecipientEmailContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: RecipientEmailContractProperties;
}

/** Paged collection of notification recipient emails. */
export interface RecipientEmailCollection {
  readonly value?: readonly RecipientEmailContract[];
  readonly count?: number;
  readonly nextLink?: string;
}
