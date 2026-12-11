import type { RawEndpointRow } from "./types";

/** Operations 36-70: members, projects, environments, approval requests, scheduled changes, roles, segments. */
export const PART_2: readonly RawEndpointRow[] = [
  ["GET", "/members/me", "getMe"],
  ["DELETE", "/members/{memberId}", "deleteMember"],
  ["GET", "/members/{memberId}", "getMember"],
  ["PATCH", "/members/{memberId}", "patchMember"],
  ["GET", "/projects", "getProjects"],
  ["POST", "/projects", "postProject"],
  ["DELETE", "/projects/{projectKey}", "deleteProject"],
  ["GET", "/projects/{projectKey}", "getProject"],
  ["PATCH", "/projects/{projectKey}", "patchProject"],
  ["POST", "/projects/{projectKey}/environments", "postEnvironment"],
  ["DELETE", "/projects/{projectKey}/environments/{environmentKey}", "deleteEnvironment"],
  ["GET", "/projects/{projectKey}/environments/{environmentKey}", "getEnvironment"],
  ["PATCH", "/projects/{projectKey}/environments/{environmentKey}", "patchEnvironment"],
  ["POST", "/projects/{projectKey}/environments/{environmentKey}/apiKey", "resetEnvironmentSDKKey"],
  ["POST", "/projects/{projectKey}/environments/{environmentKey}/mobileKey", "resetEnvironmentMobileKey"],
  [
    "GET",
    "/projects/{projectKey}/flags/{featureFlagKey}/environments/{environmentKey}/approval-requests",
    "getApprovalRequests",
  ],
  [
    "DELETE",
    "/projects/{projectKey}/flags/{featureFlagKey}/environments/{environmentKey}/approval-requests/{approvalRequestId}",
    "deleteApprovalRequest",
  ],
  [
    "GET",
    "/projects/{projectKey}/flags/{featureFlagKey}/environments/{environmentKey}/approval-requests/{approvalRequestId}",
    "getApprovalRequest",
  ],
  [
    "POST",
    "/projects/{projectKey}/flags/{featureFlagKey}/environments/{environmentKey}/approval-requests/{approvalRequestId}",
    "postApprovalRequest",
  ],
  [
    "POST",
    "/projects/{projectKey}/flags/{featureFlagKey}/environments/{environmentKey}/approval-requests/{approvalRequestId}/apply",
    "postApplyApprovalRequest",
  ],
  [
    "POST",
    "/projects/{projectKey}/flags/{featureFlagKey}/environments/{environmentKey}/approval-requests/{approvalRequestId}/review",
    "postReviewApprovalRequest",
  ],
  [
    "GET",
    "/projects/{projectKey}/flags/{featureFlagKey}/environments/{environmentKey}/scheduled-changes",
    "getFlagConfigScheduledChanges",
  ],
  [
    "POST",
    "/projects/{projectKey}/flags/{featureFlagKey}/environments/{environmentKey}/scheduled-changes",
    "postFlagConfigScheduledChanges",
  ],
  [
    "POST",
    "/projects/{projectKey}/flags/{featureFlagKey}/environments/{environmentKey}/scheduled-changes-conflicts",
    "getFlagConfigScheduledChangesConflicts",
  ],
  [
    "DELETE",
    "/projects/{projectKey}/flags/{featureFlagKey}/environments/{environmentKey}/scheduled-changes/{scheduledChangeId}",
    "deleteFlagConfigScheduledChanges",
  ],
  [
    "GET",
    "/projects/{projectKey}/flags/{featureFlagKey}/environments/{environmentKey}/scheduled-changes/{scheduledChangeId}",
    "getFlagConfigScheduledChange",
  ],
  [
    "PATCH",
    "/projects/{projectKey}/flags/{featureFlagKey}/environments/{environmentKey}/scheduled-changes/{scheduledChangeId}",
    "patchFlagConfigScheduledChange",
  ],
  ["GET", "/roles", "getCustomRoles"],
  ["POST", "/roles", "postCustomRole"],
  ["DELETE", "/roles/{customRoleKey}", "deleteCustomRole"],
  ["GET", "/roles/{customRoleKey}", "getCustomRole"],
  ["PATCH", "/roles/{customRoleKey}", "patchCustomRole"],
  ["GET", "/segments/{projectKey}/{environmentKey}", "getUserSegments"],
  ["POST", "/segments/{projectKey}/{environmentKey}", "postUserSegment"],
  ["DELETE", "/segments/{projectKey}/{environmentKey}/{userSegmentKey}", "deleteUserSegment"],
];
