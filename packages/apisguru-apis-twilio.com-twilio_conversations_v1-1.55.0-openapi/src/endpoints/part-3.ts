import type { EndpointRow } from "./row";

/** Credentials, participant conversations and default-service roles. */
export const ACCOUNT_ROWS: readonly EndpointRow[] = [
  ["GET", "/v1/Credentials", "ListCredential"],
  ["POST", "/v1/Credentials", "CreateCredential"],
  ["DELETE", "/v1/Credentials/{Sid}", "DeleteCredential"],
  ["GET", "/v1/Credentials/{Sid}", "FetchCredential"],
  ["POST", "/v1/Credentials/{Sid}", "UpdateCredential"],
  ["GET", "/v1/ParticipantConversations", "ListParticipantConversation"],
  ["GET", "/v1/Roles", "ListRole"],
  ["POST", "/v1/Roles", "CreateRole"],
  ["DELETE", "/v1/Roles/{Sid}", "DeleteRole"],
  ["GET", "/v1/Roles/{Sid}", "FetchRole"],
  ["POST", "/v1/Roles/{Sid}", "UpdateRole"],
  ["GET", "/v1/Users", "ListUser"],
  ["POST", "/v1/Users", "CreateUser"],
  ["DELETE", "/v1/Users/{Sid}", "DeleteUser"],
  ["GET", "/v1/Users/{Sid}", "FetchUser"],
  ["POST", "/v1/Users/{Sid}", "UpdateUser"],
  ["GET", "/v1/Users/{UserSid}/Conversations", "ListUserConversation"],
  ["DELETE", "/v1/Users/{UserSid}/Conversations/{ConversationSid}", "DeleteUserConversation"],
  ["GET", "/v1/Users/{UserSid}/Conversations/{ConversationSid}", "FetchUserConversation"],
  ["POST", "/v1/Users/{UserSid}/Conversations/{ConversationSid}", "UpdateUserConversation"],
];
