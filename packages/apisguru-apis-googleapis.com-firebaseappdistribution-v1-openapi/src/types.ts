/**
 * Hand-written types mirroring the Firebase App Distribution API (v1) schemas.
 */

/** Fields shared by every Google API resource. */
export interface GoogleResource {
  /** Resource name. */
  name?: string;
}

/** A generic empty message, used when a method returns no data. */
export interface GoogleProtobufEmpty {
  [key: string]: never;
}

/** The `Status` type defines a logical error model used by gRPC and REST APIs. */
export interface GoogleRpcStatus {
  /** The status code, an enum value of google.rpc.Code. */
  code?: number;
  /** Messages carrying the error details. */
  details?: Array<Record<string, unknown>>;
  /** Developer-facing error message. */
  message?: string;
}

/** A single `error` object of the Google JSON error envelope. */
export interface GoogleErrorDetail {
  code?: number;
  message?: string;
  status?: string;
  details?: Array<Record<string, unknown>>;
}

/** The Google JSON error envelope returned for non-2xx responses. */
export interface GoogleErrorBody {
  error?: GoogleErrorDetail;
}

/** This resource represents a long-running operation. */
export interface Operation {
  /** Whether the operation is completed. */
  done?: boolean;
  /** The error result in case of failure or cancellation. */
  error?: GoogleRpcStatus;
  /** Service-specific metadata associated with the operation. */
  metadata?: Record<string, unknown>;
  /** The server-assigned name of the operation. */
  name?: string;
  /** The normal, successful response of the operation. */
  response?: Record<string, unknown>;
}

/** The request message for Operations.CancelOperation. */
export interface CancelOperationRequest {
  [key: string]: never;
}

/** The request message for Operations.WaitOperation. */
export interface WaitOperationRequest {
  /** The maximum duration to wait before timing out (google-duration string). */
  timeout?: string;
}

/** The response message for Operations.ListOperations. */
export interface ListOperationsResponse {
  /** The standard List next-page token. */
  nextPageToken?: string;
  /** A list of operations matching the specified filter. */
  operations?: Operation[];
}

/** Notes that belong to a release. */
export interface ReleaseNotes {
  /** The text of the release notes. */
  text?: string;
}

/** A release of a Firebase app. */
export interface Release {
  /** A signed link (expires in one hour) to download the app binary. */
  binaryDownloadUri?: string;
  /** Build version of the release. */
  buildVersion?: string;
  /** The time the release was created. */
  createTime?: string;
  /** Display version of the release. */
  displayVersion?: string;
  /** A link to the Firebase console displaying a single release. */
  firebaseConsoleUri?: string;
  /** The name of the release resource. */
  name?: string;
  /** Notes of the release. */
  releaseNotes?: ReleaseNotes;
  /** A link to the release in the tester web clip or Android app. */
  testingUri?: string;
}

/** A group which can contain testers. */
export interface Group {
  /** Required. The display name of the group. */
  displayName?: string;
  /** The number of invite links for this group. */
  inviteLinkCount?: number;
  /** The name of the group resource. */
  name?: string;
  /** The number of releases this group is permitted to access. */
  releaseCount?: number;
  /** The number of testers who are members of this group. */
  testerCount?: number;
}

/** A person that can be invited to test apps in a Firebase project. */
export interface Tester {
  /** The name of the tester associated with the Google account. */
  displayName?: string;
  /** The resource names of the groups this tester belongs to. */
  groups?: string[];
  /** The time the tester was last active. */
  lastActivityTime?: string;
  /** The name of the tester resource. */
  name?: string;
}

/** A feedback report submitted by a tester for a release. */
export interface FeedbackReport {
  /** The time when the feedback report was created. */
  createTime?: string;
  /** A link to the Firebase console displaying the feedback report. */
  firebaseConsoleUri?: string;
  /** The name of the feedback report resource. */
  name?: string;
  /** A signed link (expires in one hour) to download the screenshot. */
  screenshotUri?: string;
  /** The resource name of the tester who submitted the feedback report. */
  tester?: string;
  /** The text of the feedback report. */
  text?: string;
}

/** The response message for `ListFeedbackReports`. */
export interface ListFeedbackReportsResponse {
  /** The feedback reports. */
  feedbackReports?: FeedbackReport[];
  /** A short-lived token to retrieve the next page. */
  nextPageToken?: string;
}

/** The response message for `ListGroups`. */
export interface ListGroupsResponse {
  /** The groups listed. */
  groups?: Group[];
  /** A short-lived token to retrieve the next page. */
  nextPageToken?: string;
}

/** The response message for `ListReleases`. */
export interface ListReleasesResponse {
  /** A short-lived token to retrieve the next page. */
  nextPageToken?: string;
  /** The releases. */
  releases?: Release[];
}

/** The response message for `ListTesters`. */
export interface ListTestersResponse {
  /** A short-lived token to retrieve the next page. */
  nextPageToken?: string;
  /** The testers listed. */
  testers?: Tester[];
}

/** The request message for `BatchJoinGroup`. */
export interface BatchJoinGroupRequest {
  /** Whether to create tester resources for unknown emails. */
  createMissingTesters?: boolean;
  /** Required. The emails of the testers to be added to the group. */
  emails?: string[];
}

/** The request message for `BatchLeaveGroup`. */
export interface BatchLeaveGroupRequest {
  /** Required. The email addresses of the testers to be removed from the group. */
  emails?: string[];
}

/** The request message for `BatchAddTesters`. */
export interface BatchAddTestersRequest {
  /** Required. The email addresses of the tester resources to create. */
  emails?: string[];
}

/** The response message for `BatchAddTesters`. */
export interface BatchAddTestersResponse {
  /** The testers which are created and/or already exist. */
  testers?: Tester[];
}

/** The request message for `BatchRemoveTesters`. */
export interface BatchRemoveTestersRequest {
  /** Required. The email addresses of the tester resources to remove. */
  emails?: string[];
}

/** The response message for `BatchRemoveTesters`. */
export interface BatchRemoveTestersResponse {
  /** List of deleted tester emails. */
  emails?: string[];
}

/** The request message for `BatchDeleteReleases`. */
export interface BatchDeleteReleasesRequest {
  /** Required. The names of the release resources to delete (max 100). */
  names?: string[];
}

/** The request message for `DistributeRelease`. */
export interface DistributeReleaseRequest {
  /** A list of group aliases to be given access to this release. */
  groupAliases?: string[];
  /** A list of tester email addresses to be given access to this release. */
  testerEmails?: string[];
}

/** The response message for `DistributeRelease`. */
export interface DistributeReleaseResponse {
  [key: string]: never;
}

/** App bundle test certificate. */
export interface TestCertificate {
  /** Hex string of the MD5 hash of the test certificate. */
  hashMd5?: string;
  /** Hex string of the SHA1 hash of the test certificate. */
  hashSha1?: string;
  /** Hex string of the SHA256 hash of the test certificate. */
  hashSha256?: string;
}

/** Android App Bundle (AAB) information for a Firebase app. */
export interface AabInfo {
  /** App bundle integration state. */
  integrationState?: string;
  /** The name of the `AabInfo` resource. */
  name?: string;
  /** App bundle test certificate generated for the app. */
  testCertificate?: TestCertificate;
}

/** A reference to data stored on the filesystem, on GFS or in blobstore. */
export interface GdataMedia {
  /** MIME type of the data. */
  contentType?: string;
  /** Original file name. */
  filename?: string;
  /** Size of the data, in bytes. */
  length?: string;
  /** Media id forwarded to the operation GetMedia. */
  mediaId?: string;
  /** Path to the data. */
  path?: string;
  /** Describes what the field reference contains. */
  referenceType?: string;
  /** A unique fingerprint/version id for the media data. */
  token?: string;
  [key: string]: unknown;
}

/** Request message for `UploadRelease`. */
export interface UploadReleaseRequest {
  /** Binary to upload. */
  blob?: GdataMedia;
}

/** Result of an upload release call. */
export type UploadReleaseResult =
  | "UPLOAD_RELEASE_RESULT_UNSPECIFIED"
  | "RELEASE_CREATED"
  | "RELEASE_UPDATED"
  | "RELEASE_UNMODIFIED";

/** Response message for `UploadRelease`. */
export interface UploadReleaseResponse {
  /** Release associated with the uploaded binary. */
  release?: Release;
  /** Result of upload release. */
  result?: UploadReleaseResult;
}

/** Operation metadata for `UploadRelease`. */
export interface UploadReleaseMetadata {
  [key: string]: never;
}

/** App bundle integration state values. */
export type AabIntegrationState =
  | "AAB_INTEGRATION_STATE_UNSPECIFIED"
  | "INTEGRATED"
  | "PLAY_ACCOUNT_NOT_LINKED"
  | "NO_APP_WITH_GIVEN_BUNDLE_ID_IN_PLAY_ACCOUNT"
  | "APP_NOT_PUBLISHED"
  | "AAB_STATE_UNAVAILABLE"
  | "PLAY_IAS_TERMS_NOT_ACCEPTED";
