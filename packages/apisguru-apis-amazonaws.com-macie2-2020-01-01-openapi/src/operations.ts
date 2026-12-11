/**
 * Type-only declarations of the generated operation methods.
 *
 * The methods are installed at runtime by the {@link MacieClient} proxy, so
 * this module only teaches the type checker their names and exact calling
 * convention. Interfaces are erased from the emitted JavaScript and therefore
 * cost nothing in the bundle.
 */
import type { Json, PathParams, Query, RequestOptions } from "./client";

/** Method of an operation without path, body or query parameters. */
export type PlainMethod = (options?: RequestOptions) => Promise<Json>;

/** Method of an operation with a single path parameter set. */
export type PathMethod = (pathParams: PathParams, options?: RequestOptions) => Promise<Json>;

/** Method of an operation with a JSON body. */
export type BodyMethod = (body: Json, options?: RequestOptions) => Promise<Json>;

/** Method of an operation with a path parameter set and a JSON body. */
export type PathBodyMethod = (
  pathParams: PathParams,
  body: Json,
  options?: RequestOptions
) => Promise<Json>;

/** Method of an operation with query parameters. */
export type QueryMethod = (query?: Query, options?: RequestOptions) => Promise<Json>;

/** Method of an operation with path and query parameters. */
export type PathQueryMethod = (
  pathParams: PathParams,
  query?: Query,
  options?: RequestOptions
) => Promise<Json>;

/** Method of an operation with a JSON body and query parameters. */
export type BodyQueryMethod = (
  body: Json,
  query?: Query,
  options?: RequestOptions
) => Promise<Json>;

/** Method of an operation with path parameters, a JSON body and query parameters. */
export type PathBodyQueryMethod = (
  pathParams: PathParams,
  body: Json,
  query?: Query,
  options?: RequestOptions
) => Promise<Json>;

export interface OperationMethods {
  acceptInvitation: BodyMethod;
  batchGetCustomDataIdentifiers: BodyMethod;
  createAllowList: BodyMethod;
  listAllowLists: QueryMethod;
  createClassificationJob: BodyMethod;
  createCustomDataIdentifier: BodyMethod;
  createFindingsFilter: BodyMethod;
  listFindingsFilters: QueryMethod;
  createInvitations: BodyMethod;
  listInvitations: QueryMethod;
  createMember: BodyMethod;
  listMembers: QueryMethod;
  createSampleFindings: BodyMethod;
  declineInvitations: BodyMethod;
  deleteAllowList: PathQueryMethod;
  getAllowList: PathMethod;
  updateAllowList: PathBodyMethod;
  deleteCustomDataIdentifier: PathMethod;
  getCustomDataIdentifier: PathMethod;
  deleteFindingsFilter: PathMethod;
  getFindingsFilter: PathMethod;
  updateFindingsFilter: PathBodyMethod;
  deleteInvitations: BodyMethod;
  deleteMember: PathMethod;
  getMember: PathMethod;
  describeBuckets: BodyQueryMethod;
  describeClassificationJob: PathMethod;
  updateClassificationJob: PathBodyMethod;
  describeOrganizationConfiguration: PlainMethod;
  updateOrganizationConfiguration: BodyMethod;
  disableMacie: PlainMethod;
  enableMacie: BodyMethod;
  getMacieSession: PlainMethod;
  updateMacieSession: BodyMethod;
  disableOrganizationAdminAccount: QueryMethod;
  disassociateFromAdministratorAccount: PlainMethod;
  disassociateFromMasterAccount: PlainMethod;
  disassociateMember: PathMethod;
  enableOrganizationAdminAccount: BodyMethod;
  listOrganizationAdminAccounts: QueryMethod;
  getAdministratorAccount: PlainMethod;
  getAutomatedDiscoveryConfiguration: PlainMethod;
  updateAutomatedDiscoveryConfiguration: BodyMethod;
  getBucketStatistics: BodyMethod;
  getClassificationExportConfiguration: PlainMethod;
  putClassificationExportConfiguration: BodyMethod;
  getClassificationScope: PathMethod;
  updateClassificationScope: PathBodyMethod;
  getFindingStatistics: BodyMethod;
  getFindings: BodyMethod;
  getFindingsPublicationConfiguration: PlainMethod;
  putFindingsPublicationConfiguration: BodyMethod;
  getInvitationsCount: PlainMethod;
  getMasterAccount: PlainMethod;
  getResourceProfile: QueryMethod;
  updateResourceProfile: QueryMethod;
  getRevealConfiguration: PlainMethod;
  updateRevealConfiguration: BodyMethod;
  getSensitiveDataOccurrences: PathMethod;
  getSensitiveDataOccurrencesAvailability: PathMethod;
  getSensitivityInspectionTemplate: PathMethod;
  updateSensitivityInspectionTemplate: PathBodyMethod;
  getUsageStatistics: BodyQueryMethod;
  getUsageTotals: QueryMethod;
  listClassificationJobs: BodyQueryMethod;
  listClassificationScopes: QueryMethod;
  listCustomDataIdentifiers: BodyQueryMethod;
  listFindings: BodyQueryMethod;
  listManagedDataIdentifiers: BodyQueryMethod;
  listResourceProfileArtifacts: QueryMethod;
  listResourceProfileDetections: QueryMethod;
  updateResourceProfileDetections: QueryMethod;
  listSensitivityInspectionTemplates: QueryMethod;
  listTagsForResource: PathMethod;
  tagResource: PathBodyMethod;
  searchResources: BodyQueryMethod;
  testCustomDataIdentifier: BodyMethod;
  untagResource: PathQueryMethod;
  updateMemberSession: PathBodyMethod;
}
