import type { EndpointRow } from "../types";

/**
 * First half of the iQualify Management API endpoint table.
 * Every row is [METHOD, path, operationId] and drives both the SDK
 * manifest and the MCP tool registry.
 */
export const PART_1 = [
  ["GET", "/", "getApiRoot"],
  ["GET", "/course-mappings", "listCourseMappings"],
  ["GET", "/course-mappings/externalcourse/{externalCourseId}", "getCourseMappingByExternalCourseId"],
  ["GET", "/course-mappings/{offeringId}", "getCourseMappingByOfferingId"],
  ["DELETE", "/course-mappings/{offeringId}/{externalCourseId}", "removeCourseMapping"],
  ["PUT", "/course-mappings/{offeringId}/{externalCourseId}", "addCourseMapping"],
  ["GET", "/courses", "listCourses"],
  ["GET", "/courses/{contentId}", "getCourse"],
  ["GET", "/courses/{contentId}/activations", "getCourseActivations"],
  ["PUT", "/courses/{contentId}/metadata/category", "updateCourseCategory"],
  ["PUT", "/courses/{contentId}/metadata/level", "updateCourseLevel"],
  ["PUT", "/courses/{contentId}/metadata/tags", "updateCourseTags"],
  ["PUT", "/courses/{contentId}/metadata/topic", "updateCourseTopic"],
  ["GET", "/courses/{contentId}/permissions", "getCoursePermissions"],
  ["POST", "/courses/{rootContentId}/permissions/{userEmail}", "grantCourseAccess"],
  ["GET", "/offerings", "listOfferings"],
  ["POST", "/offerings", "createOffering"],
  ["GET", "/offerings/current", "listCurrentOfferings"],
  ["GET", "/offerings/future", "listFutureOfferings"],
  ["GET", "/offerings/info/{textPattern}", "findOfferingsByInfo"],
  ["GET", "/offerings/past", "listPastOfferings"],
  ["GET", "/offerings/summary", "getOfferingsSummary"],
  ["GET", "/offerings/{offeringId}", "getOffering"],
  ["PATCH", "/offerings/{offeringId}", "updateOffering"],
  ["GET", "/offerings/{offeringId}/activities/openresponse", "listOfferingActivities"],
  ["GET", "/offerings/{offeringId}/analytics/activities/responses", "listOpenResponseAttempts"],
  ["GET", "/offerings/{offeringId}/analytics/channels/{channelId}/comments", "listChannelComments"],
  ["GET", "/offerings/{offeringId}/analytics/channels/{channelId}/posts", "listChannelPosts"],
  ["GET", "/offerings/{offeringId}/analytics/channels/{channelId}/replies", "listChannelReplies"],
  ["GET", "/offerings/{offeringId}/analytics/learners-progress", "listLearnersProgress"],
  ["GET", "/offerings/{offeringId}/analytics/marks/assignments", "listAssignmentMarks"],
  ["GET", "/offerings/{offeringId}/analytics/marks/quizzes", "listQuizMarks"],
  ["GET", "/offerings/{offeringId}/analytics/pulses", "listPulseIds"],
  ["GET", "/offerings/{offeringId}/analytics/pulses/responses", "listPulseResponses"],
  ["GET", "/offerings/{offeringId}/analytics/pulses/{pulseId}/responses", "listPulseResponsesByPulseId"],
  ["GET", "/offerings/{offeringId}/analytics/social-notes", "listSocialNotes"],
  ["GET", "/offerings/{offeringId}/analytics/submissions/assignments", "listAssignmentSubmissions"],
  ["GET", "/offerings/{offeringId}/analytics/submissions/open-response/{assessmentId}", "listOpenResponseSubmissions"],
  ["GET", "/offerings/{offeringId}/analytics/submissions/{userEmail}/assignments/{assessmentId}", "listLearnerSubmission"],
  ["GET", "/offerings/{offeringId}/analytics/unit-reactions", "listUnitReactions"],
  ["GET", "/offerings/{offeringId}/assessments", "listAssessments"],
  ["PATCH", "/offerings/{offeringId}/assessments/{assessmentId}", "updateAssessment"]
] as const satisfies readonly EndpointRow[];
