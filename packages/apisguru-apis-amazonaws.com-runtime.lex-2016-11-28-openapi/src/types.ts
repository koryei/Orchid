/**
 * Shared types for the Amazon Lex Runtime Service SDK
 * (`apisguru-apis-amazonaws.com-runtime.lex-2016-11-28-openapi`).
 *
 * Every interface mirrors a schema of the OpenAPI document, so the SDK stays
 * fully typed without depending on any runtime package.
 */

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Map of string keys to string values (AWS `StringMap`). */
export type StringMap = Record<string, string>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The next action the bot takes. */
export type DialogActionType = "ElicitIntent" | "ConfirmIntent" | "ElicitSlot" | "Close" | "Delegate";

/** Fulfillment state of an intent. */
export type FulfillmentState = "Fulfilled" | "Failed" | "ReadyForFulfillment";

/** Message format returned by the bot. */
export type MessageFormatType = "PlainText" | "CustomPayload" | "SSML" | "Composite";

/** Current dialog state. */
export type DialogState =
  | "ElicitIntent"
  | "ConfirmIntent"
  | "ElicitSlot"
  | "Fulfilled"
  | "ReadyForFulfillment"
  | "Failed";

/** Confirmation status of an intent summary. */
export type ConfirmationStatus = "None" | "Confirmed" | "Denied";

/** Describes the next action of the bot. */
export interface DialogAction {
  readonly type: DialogActionType;
  readonly intentName?: string;
  readonly slots?: StringMap;
  readonly slotToElicit?: string;
  readonly fulfillmentState?: FulfillmentState;
  readonly message?: string;
  readonly messageFormat?: MessageFormatType;
}

/** A context active for the session. */
export interface ActiveContext {
  readonly name: string;
  readonly timeToLive: { readonly timeToLiveInSeconds?: number; readonly turnsToLive?: number };
  readonly parameters: StringMap;
}

/** Summary of a previously used intent. */
export interface IntentSummary {
  readonly intentName?: string;
  readonly checkpointLabel?: string;
  readonly slots?: StringMap;
  readonly confirmationStatus?: ConfirmationStatus;
  readonly dialogActionType: DialogActionType;
  readonly fulfillmentState?: FulfillmentState;
  readonly slotToElicit?: string;
}

/** A button rendered on a response card. */
export interface Button {
  readonly text: string;
  readonly value: string;
}

/** An attachment rendered on a response card. */
export interface GenericAttachment {
  readonly title?: string;
  readonly subTitle?: string;
  readonly attachmentLinkUrl?: string;
  readonly imageUrl?: string;
  readonly buttons?: readonly Button[];
}

/** Response card returned alongside a message. */
export interface ResponseCard {
  readonly version?: string;
  readonly contentType?: "application/vnd.amazonaws.card.generic";
  readonly genericAttachments?: readonly GenericAttachment[];
}

/** Confidence that an intent satisfies the user's intent. */
export interface IntentConfidence {
  readonly score?: number;
}

/** An intent predicted as an alternative. */
export interface PredictedIntent {
  readonly intentName?: string;
  readonly nluIntentConfidence?: IntentConfidence;
  readonly slots?: StringMap;
}

/** Sentiment analysis of an utterance. */
export interface SentimentResponse {
  readonly sentimentLabel?: string;
  readonly sentimentScore?: string;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Lazy auth header provider (for example an AWS SigV4 signer). */
  getAuthHeader?: () => string | undefined | Promise<string | undefined>;
}

/** Path parameters shared by the session operations. */
export interface SessionPathParams {
  readonly botName: string;
  readonly botAlias: string;
  readonly userId: string;
}

/** Path and query parameters of `GET /bot/{botName}/alias/{botAlias}/user/{userId}/session/`. */
export interface GetSessionParams extends SessionPathParams {
  readonly checkpointLabelFilter?: string;
}

/** Path and query parameters of `DELETE /bot/{botName}/alias/{botAlias}/user/{userId}/session`. */
export interface DeleteSessionParams extends SessionPathParams {
  readonly signal?: AbortSignal;
}

/** Body and headers of `POST /bot/{botName}/alias/{botAlias}/user/{userId}/session`. */
export interface PutSessionParams extends SessionPathParams {
  readonly sessionAttributes?: StringMap;
  readonly dialogAction?: DialogAction;
  readonly recentIntentSummaryView?: readonly IntentSummary[];
  readonly activeContexts?: readonly ActiveContext[];
  readonly accept?: string;
  readonly signal?: AbortSignal;
}

/** Body of `POST /bot/{botName}/alias/{botAlias}/user/{userId}/text`. */
export interface PostTextParams extends SessionPathParams {
  readonly inputText: string;
  readonly sessionAttributes?: StringMap;
  readonly requestAttributes?: StringMap;
  readonly activeContexts?: readonly ActiveContext[];
  readonly signal?: AbortSignal;
}

/** Body and headers of `POST /bot/{botName}/alias/{botAlias}/user/{userId}/content#Content-Type`. */
export interface PostContentParams extends SessionPathParams {
  readonly inputStream: string;
  readonly contentType: string;
  readonly accept?: string;
  readonly sessionAttributes?: string;
  readonly requestAttributes?: string;
  readonly activeContexts?: string;
  readonly signal?: AbortSignal;
}

/** Response of `DELETE .../session`. */
export interface DeleteSessionResponse {
  readonly botName?: string;
  readonly botAlias?: string;
  readonly userId?: string;
  readonly sessionId?: string;
}

/** Response of `GET .../session/`. */
export interface GetSessionResponse {
  readonly recentIntentSummaryView?: readonly IntentSummary[];
  readonly sessionAttributes?: StringMap;
  readonly sessionId?: string;
  readonly dialogAction?: DialogAction;
  readonly activeContexts?: readonly ActiveContext[];
}

/** Response of `POST .../session`. */
export interface PutSessionResponse {
  readonly audioStream?: string;
}

/** Response of `POST .../content#Content-Type`. */
export interface PostContentResponse {
  readonly audioStream?: string;
}

/** Response of `POST .../text`. */
export interface PostTextResponse {
  readonly intentName?: string;
  readonly nluIntentConfidence?: IntentConfidence;
  readonly alternativeIntents?: readonly PredictedIntent[];
  readonly slots?: StringMap;
  readonly sessionAttributes?: StringMap;
  readonly message?: string;
  readonly sentimentResponse?: SentimentResponse;
  readonly messageFormat?: MessageFormatType;
  readonly dialogState?: DialogState;
  readonly slotToElicit?: string;
  readonly responseCard?: ResponseCard;
  readonly sessionId?: string;
  readonly botVersion?: string;
  readonly activeContexts?: readonly ActiveContext[];
}
