import type { EndpointRow } from "./types";

/** Endpoint table rows 26-50 of the Twilio Flex v1 OpenAPI document. */
export const ENDPOINTS_PART_2: readonly EndpointRow[] = [
  ["GET", "/v1/Insights/QualityManagement/Questions", "ListInsightsQuestionnairesQuestion"],
  ["POST", "/v1/Insights/QualityManagement/Questions", "CreateInsightsQuestionnairesQuestion"],
  ["DELETE", "/v1/Insights/QualityManagement/Questions/{QuestionSid}", "DeleteInsightsQuestionnairesQuestion"],
  ["POST", "/v1/Insights/QualityManagement/Questions/{QuestionSid}", "UpdateInsightsQuestionnairesQuestion"],
  ["GET", "/v1/Insights/QualityManagement/Settings/AnswerSets", "FetchInsightsSettingsAnswersets"],
  ["GET", "/v1/Insights/QualityManagement/Settings/CommentTags", "FetchInsightsSettingsComment"],
  ["GET", "/v1/Insights/Segments", "ListInsightsSegments"],
  ["POST", "/v1/Insights/Session", "CreateInsightsSession"],
  ["GET", "/v1/Insights/UserRoles", "FetchInsightsUserRoles"],
  ["POST", "/v1/Interactions", "CreateInteraction"],
  ["GET", "/v1/Interactions/{InteractionSid}/Channels", "ListInteractionChannel"],
  ["GET", "/v1/Interactions/{InteractionSid}/Channels/{ChannelSid}/Invites", "ListInteractionChannelInvite"],
  ["POST", "/v1/Interactions/{InteractionSid}/Channels/{ChannelSid}/Invites", "CreateInteractionChannelInvite"],
  ["GET", "/v1/Interactions/{InteractionSid}/Channels/{ChannelSid}/Participants", "ListInteractionChannelParticipant"],
  ["POST", "/v1/Interactions/{InteractionSid}/Channels/{ChannelSid}/Participants", "CreateInteractionChannelParticipant"],
  [
    "POST",
    "/v1/Interactions/{InteractionSid}/Channels/{ChannelSid}/Participants/{Sid}",
    "UpdateInteractionChannelParticipant",
  ],
  ["GET", "/v1/Interactions/{InteractionSid}/Channels/{Sid}", "FetchInteractionChannel"],
  ["POST", "/v1/Interactions/{InteractionSid}/Channels/{Sid}", "UpdateInteractionChannel"],
  ["GET", "/v1/Interactions/{Sid}", "FetchInteraction"],
  ["GET", "/v1/WebChannels", "ListWebChannel"],
  ["POST", "/v1/WebChannels", "CreateWebChannel"],
  ["DELETE", "/v1/WebChannels/{Sid}", "DeleteWebChannel"],
  ["GET", "/v1/WebChannels/{Sid}", "FetchWebChannel"],
  ["POST", "/v1/WebChannels/{Sid}", "UpdateWebChannel"],
  ["GET", "/v1/account/provision/status", "FetchProvisioningStatus"],
];
