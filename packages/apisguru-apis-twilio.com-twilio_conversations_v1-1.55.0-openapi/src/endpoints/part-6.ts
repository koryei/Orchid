import type { EndpointRow } from "./row";

/** Service participant conversations, roles, users and user conversations. */
export const SERVICE_USER_ROWS: readonly EndpointRow[] = [
  ["GET", "/v1/Services/{ChatServiceSid}/ParticipantConversations", "ListServiceParticipantConversation"],
  ["GET", "/v1/Services/{ChatServiceSid}/Roles", "ListServiceRole"],
  ["POST", "/v1/Services/{ChatServiceSid}/Roles", "CreateServiceRole"],
  ["DELETE", "/v1/Services/{ChatServiceSid}/Roles/{Sid}", "DeleteServiceRole"],
  ["GET", "/v1/Services/{ChatServiceSid}/Roles/{Sid}", "FetchServiceRole"],
  ["POST", "/v1/Services/{ChatServiceSid}/Roles/{Sid}", "UpdateServiceRole"],
  ["GET", "/v1/Services/{ChatServiceSid}/Users", "ListServiceUser"],
  ["POST", "/v1/Services/{ChatServiceSid}/Users", "CreateServiceUser"],
  ["DELETE", "/v1/Services/{ChatServiceSid}/Users/{Sid}", "DeleteServiceUser"],
  ["GET", "/v1/Services/{ChatServiceSid}/Users/{Sid}", "FetchServiceUser"],
  ["POST", "/v1/Services/{ChatServiceSid}/Users/{Sid}", "UpdateServiceUser"],
  ["GET", "/v1/Services/{ChatServiceSid}/Users/{UserSid}/Conversations", "ListServiceUserConversation"],
  [
    "DELETE",
    "/v1/Services/{ChatServiceSid}/Users/{UserSid}/Conversations/{ConversationSid}",
    "DeleteServiceUserConversation",
  ],
  ["GET", "/v1/Services/{ChatServiceSid}/Users/{UserSid}/Conversations/{ConversationSid}", "FetchServiceUserConversation"],
  ["POST", "/v1/Services/{ChatServiceSid}/Users/{UserSid}/Conversations/{ConversationSid}", "UpdateServiceUserConversation"],
];
