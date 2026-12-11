import type { EndpointRow } from "./row";

/** Service conversations with their messages, receipts, participants and scoped webhooks. */
export const SERVICE_CONVERSATION_ROWS: readonly EndpointRow[] = [
  ["GET", "/v1/Services/{ChatServiceSid}/Conversations", "ListServiceConversation"],
  ["POST", "/v1/Services/{ChatServiceSid}/Conversations", "CreateServiceConversation"],
  ["DELETE", "/v1/Services/{ChatServiceSid}/Conversations/{Sid}", "DeleteServiceConversation"],
  ["GET", "/v1/Services/{ChatServiceSid}/Conversations/{Sid}", "FetchServiceConversation"],
  ["POST", "/v1/Services/{ChatServiceSid}/Conversations/{Sid}", "UpdateServiceConversation"],
  ["GET", "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Messages", "ListServiceConversationMessage"],
  ["POST", "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Messages", "CreateServiceConversationMessage"],
  [
    "DELETE",
    "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Messages/{Sid}",
    "DeleteServiceConversationMessage",
  ],
  ["GET", "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Messages/{Sid}", "FetchServiceConversationMessage"],
  ["POST", "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Messages/{Sid}", "UpdateServiceConversationMessage"],
  [
    "GET",
    "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Messages/{MessageSid}/Receipts",
    "ListServiceConversationMessageReceipt",
  ],
  [
    "GET",
    "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Messages/{MessageSid}/Receipts/{Sid}",
    "FetchServiceConversationMessageReceipt",
  ],
  [
    "GET",
    "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Participants",
    "ListServiceConversationParticipant",
  ],
  [
    "POST",
    "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Participants",
    "CreateServiceConversationParticipant",
  ],
  [
    "DELETE",
    "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Participants/{Sid}",
    "DeleteServiceConversationParticipant",
  ],
  [
    "GET",
    "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Participants/{Sid}",
    "FetchServiceConversationParticipant",
  ],
  [
    "POST",
    "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Participants/{Sid}",
    "UpdateServiceConversationParticipant",
  ],
  ["GET", "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Webhooks", "ListServiceConversationScopedWebhook"],
  ["POST", "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Webhooks", "CreateServiceConversationScopedWebhook"],
  [
    "DELETE",
    "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Webhooks/{Sid}",
    "DeleteServiceConversationScopedWebhook",
  ],
  [
    "GET",
    "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Webhooks/{Sid}",
    "FetchServiceConversationScopedWebhook",
  ],
  [
    "POST",
    "/v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Webhooks/{Sid}",
    "UpdateServiceConversationScopedWebhook",
  ],
];
