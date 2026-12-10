/**
 * Shared request-body contracts for the Telstra Messaging API SDK.
 *
 * Kept in its own module so both the SDK client and the MCP server can depend
 * on the same structural types without a circular import.
 */

/** Any JSON-serialisable object accepted as an HTTP request body. */
export type JsonBody = object;

/** Multimedia attachment used by SMS/MMS payloads. */
export interface Multimedia {
  readonly type: string;
  readonly fileName: string;
  readonly payload: string;
}

/** Multimedia metadata returned when reading a message. */
export interface MultimediaGet {
  readonly type: string;
  readonly fileName: string;
}

/** Body accepted by `POST /messages` and `PUT /messages/{messageId}`. */
export interface MessageInput {
  readonly to: string | readonly string[];
  readonly from: string;
  readonly messageContent?: string;
  readonly multimedia?: readonly Multimedia[];
  readonly deliveryNotification?: boolean;
  readonly retryTimeout?: number;
  readonly scheduleSend?: string;
  readonly statusCallbackUrl?: string;
  readonly tags?: readonly string[];
}

/** Body accepted by `POST /free-trial-numbers`. */
export interface TrialNumbersInput {
  readonly freeTrialNumbers: string | readonly string[];
}

/** Body accepted by `PATCH /messages/{messageId}`. */
export interface MessageTagsInput {
  readonly tags: readonly string[];
}

/** Body accepted by `POST /virtual-numbers` and `PUT /virtual-numbers/{virtual-number}`. */
export interface VirtualNumberInput {
  readonly replyCallbackUrl?: string;
  readonly tags?: readonly string[];
}

/** Body accepted by `POST /reports/messages`. */
export interface MessagesReportInput {
  readonly startDate: string;
  readonly endDate: string;
  readonly filter?: string;
  readonly reportCallbackUrl?: string;
}
