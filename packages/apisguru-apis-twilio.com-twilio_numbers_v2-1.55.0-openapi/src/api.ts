/**
 * Typed surface of {@link NumbersClient}, one signature per OpenAPI operation.
 *
 * The signatures are declaration-only: the implementation is generated at
 * runtime from the compact route table, and this interface is merged into the
 * class so callers keep full static typing at zero bundle cost.
 */
import type {
  AuthorizationDocument,
  BulkHostedNumberOrder,
  Bundle,
  BundleCopy,
  BundleEvaluation,
  CreateAuthorizationDocumentParams,
  CreateBundleCopyParams,
  CreateBundleParams,
  CreateEndUserParams,
  CreateHostedNumberOrderParams,
  CreateItemAssignmentParams,
  CreateReplaceItemsParams,
  CreateSupportingDocumentParams,
  DependentHostedNumberOrder,
  EndUser,
  EndUserTypeResource,
  FetchBulkHostedNumberOrderParams,
  HostedNumberOrder,
  ItemAssignment,
  ListAuthorizationDocumentParams,
  ListBundleParams,
  ListDependentHostedNumberOrderParams,
  ListEnvelope,
  ListHostedNumberOrderParams,
  ListRegulationParams,
  PageParams,
  Regulation,
  ReplaceItems,
  SupportingDocument,
  SupportingDocumentType,
  UpdateBundleParams,
  UpdateEndUserParams,
  UpdateSupportingDocumentParams,
} from "./types";

/** Every OpenAPI operation of the Twilio Numbers API v2 as a typed method. */
export interface NumbersApi {
  listAuthorizationDocuments(
    params?: ListAuthorizationDocumentParams
  ): Promise<ListEnvelope<AuthorizationDocument, "items">>;
  createAuthorizationDocument(params: CreateAuthorizationDocumentParams): Promise<AuthorizationDocument>;
  deleteAuthorizationDocument(sid: string): Promise<void>;
  fetchAuthorizationDocument(sid: string): Promise<AuthorizationDocument>;
  listDependentHostedNumberOrders(
    signingDocumentSid: string,
    params?: ListDependentHostedNumberOrderParams
  ): Promise<ListEnvelope<DependentHostedNumberOrder, "items">>;
  listHostedNumberOrders(params?: ListHostedNumberOrderParams): Promise<ListEnvelope<HostedNumberOrder, "items">>;
  createHostedNumberOrder(params: CreateHostedNumberOrderParams): Promise<HostedNumberOrder>;
  fetchBulkHostedNumberOrder(
    bulkHostingSid: string,
    params?: FetchBulkHostedNumberOrderParams
  ): Promise<BulkHostedNumberOrder>;
  deleteHostedNumberOrder(sid: string): Promise<void>;
  fetchHostedNumberOrder(sid: string): Promise<HostedNumberOrder>;
  listBundles(params?: ListBundleParams): Promise<ListEnvelope<Bundle, "results">>;
  createBundle(params: CreateBundleParams): Promise<Bundle>;
  listBundleCopies(bundleSid: string, params?: PageParams): Promise<ListEnvelope<BundleCopy, "results">>;
  createBundleCopy(bundleSid: string, params?: CreateBundleCopyParams): Promise<BundleCopy>;
  listEvaluations(bundleSid: string, params?: PageParams): Promise<ListEnvelope<BundleEvaluation, "results">>;
  createEvaluation(bundleSid: string): Promise<BundleEvaluation>;
  fetchEvaluation(bundleSid: string, sid: string): Promise<BundleEvaluation>;
  listItemAssignments(bundleSid: string, params?: PageParams): Promise<ListEnvelope<ItemAssignment, "results">>;
  createItemAssignment(bundleSid: string, params: CreateItemAssignmentParams): Promise<ItemAssignment>;
  deleteItemAssignment(bundleSid: string, sid: string): Promise<void>;
  fetchItemAssignment(bundleSid: string, sid: string): Promise<ItemAssignment>;
  createReplaceItems(bundleSid: string, params: CreateReplaceItemsParams): Promise<ReplaceItems>;
  deleteBundle(sid: string): Promise<void>;
  fetchBundle(sid: string): Promise<Bundle>;
  updateBundle(sid: string, params?: UpdateBundleParams): Promise<Bundle>;
  listEndUserTypes(params?: PageParams): Promise<ListEnvelope<EndUserTypeResource, "end_user_types">>;
  fetchEndUserType(sid: string): Promise<EndUserTypeResource>;
  listEndUsers(params?: PageParams): Promise<ListEnvelope<EndUser, "results">>;
  createEndUser(params: CreateEndUserParams): Promise<EndUser>;
  deleteEndUser(sid: string): Promise<void>;
  fetchEndUser(sid: string): Promise<EndUser>;
  updateEndUser(sid: string, params?: UpdateEndUserParams): Promise<EndUser>;
  listRegulations(params?: ListRegulationParams): Promise<ListEnvelope<Regulation, "results">>;
  fetchRegulation(sid: string): Promise<Regulation>;
  listSupportingDocumentTypes(params?: PageParams): Promise<ListEnvelope<SupportingDocumentType, "supporting_document_types">>;
  fetchSupportingDocumentType(sid: string): Promise<SupportingDocumentType>;
  listSupportingDocuments(params?: PageParams): Promise<ListEnvelope<SupportingDocument, "results">>;
  createSupportingDocument(params: CreateSupportingDocumentParams): Promise<SupportingDocument>;
  deleteSupportingDocument(sid: string): Promise<void>;
  fetchSupportingDocument(sid: string): Promise<SupportingDocument>;
  updateSupportingDocument(sid: string, params?: UpdateSupportingDocumentParams): Promise<SupportingDocument>;
}
