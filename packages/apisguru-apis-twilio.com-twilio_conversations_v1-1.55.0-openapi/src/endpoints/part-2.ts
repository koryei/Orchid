import type { EndpointRow } from "./row";

/** Default-service conversations, their messages, receipts, participants and webhooks. */
export const CONVERSATION_ROWS: readonly EndpointRow[] = [
  ["GET", "/v1/Conversations", "ListConversation"],
  ["POST", "/v1/Conversations", "CreateConversation"],
  ["DELETE", "/v1/Conversations/{Sid}", "DeleteConversation"],
  ["GET", "/v1/Conversations/{Sid}", "FetchConversation"],
  ["POST", "/v1/Conversations/{Sid}", "UpdateConversation"],
  ["GET", "/v1/Conversations/{ConversationSid}/Messages", "ListConversationMessage"],
  ["POST", "/v1/Conversations/{ConversationSid}/Messages", "CreateConversationMessage"],
  ["DELETE", "/v1/Conversations/{ConversationSid}/Messages/{Sid}", "DeleteConversationMessage"],
  ["GET", "/v1/Conversations/{ConversationSid}/Messages/{Sid}", "FetchConversationMessage"],
  ["POST", "/v1/Conversations/{ConversationSid}/Messages/{Sid}", "UpdateConversationMessage"],
  ["GET", "/v1/Conversations/{ConversationSid}/Messages/{MessageSid}/Receipts", "ListConversationMessageReceipt"],
  ["GET", "/v1/Conversations/{ConversationSid}/Messages/{MessageSid}/Receipts/{Sid}", "FetchConversationMessageReceipt"],
  ["GET", "/v1/Conversations/{ConversationSid}/Participants", "ListConversationParticipant"],
  ["POST", "/v1/Conversations/{ConversationSid}/Participants", "CreateConversationParticipant"],
  ["DELETE", "/v1/Conversations/{ConversationSid}/Participants/{Sid}", "DeleteConversationParticipant"],
  ["GET", "/v1/Conversations/{ConversationSid}/Participants/{Sid}", "FetchConversationParticipant"],
  ["POST", "/v1/Conversations/{ConversationSid}/Participants/{Sid}", "UpdateConversationParticipant"],
  ["GET", "/v1/Conversations/{ConversationSid}/Webhooks", "ListConversationScopedWebhook"],
  ["POST", "/v1/Conversations/{ConversationSid}/Webhooks", "CreateConversationScopedWebhook"],
  ["DELETE", "/v1/Conversations/{ConversationSid}/Webhooks/{Sid}", "DeleteConversationScopedWebhook"],
  ["GET", "/v1/Conversations/{ConversationSid}/Webhooks/{Sid}", "FetchConversationScopedWebhook"],
  ["POST", "/v1/Conversations/{ConversationSid}/Webhooks/{Sid}", "UpdateConversationScopedWebhook"],
];
