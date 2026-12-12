/**
 * Generated operation surface of the Anchore Engine SDK.
 *
 * {@link OrchidApi} is the typed method surface: it is a pure interface, so it
 * costs nothing in the bundle. `install` (from `@factory/core`) materialises
 * exactly those methods on the client prototype by walking {@link ROUTES}.
 */
import type { JsonObject, RequestParams } from "./types";

/** Short aliases used by the method surface below. */
type P = RequestParams;
type J = JsonObject;
type A = JsonObject[];
type S = string;
type T = string[];
type Z = void;

/** Every operation of the Anchore Engine API, fully typed. */
export interface OrchidApi {
  ping(params?: P): Promise<S>;
  getUsersAccount(params?: P): Promise<J>;
  listAccounts(params?: P): Promise<A>;
  createAccount(body: JsonObject, params?: P): Promise<J>;
  getAccount(accountname: string, params?: P): Promise<J>;
  deleteAccount(accountname: string, params?: P): Promise<Z>;
  updateAccountState(accountname: string, body: JsonObject, params?: P): Promise<J>;
  listUsers(accountname: string, params?: P): Promise<A>;
  createUser(accountname: string, body: JsonObject, params?: P): Promise<J>;
  getAccountUser(accountname: string, username: string, params?: P): Promise<J>;
  deleteUser(accountname: string, username: string, params?: P): Promise<Z>;
  listUserCredentials(accountname: string, username: string, params?: P): Promise<A>;
  createUserCredential(accountname: string, username: string, body: JsonObject, params?: P): Promise<J>;
  deleteUserCredential(accountname: string, username: string, credentialType: string, params?: P): Promise<Z>;
  listArchives(params?: P): Promise<J>;
  listAnalysisArchive(params?: P): Promise<A>;
  archiveImageAnalysis(body: string[], params?: P): Promise<A>;
  getArchivedAnalysis(imageDigest: string, params?: P): Promise<J>;
  deleteArchivedAnalysis(imageDigest: string, params?: P): Promise<Z>;
  listAnalysisArchiveRules(params?: P): Promise<A>;
  createAnalysisArchiveRule(body: JsonObject, params?: P): Promise<J>;
  getAnalysisArchiveRule(ruleId: string, params?: P): Promise<J>;
  deleteAnalysisArchiveRule(ruleId: string, params?: P): Promise<Z>;
  listEventTypes(params?: P): Promise<A>;
  listEvents(params?: P): Promise<J>;
  deleteEvents(params?: P): Promise<T>;
  getEvent(eventId: string, params?: P): Promise<J>;
  deleteEvent(eventId: string, params?: P): Promise<Z>;
  healthCheck(params?: P): Promise<Z>;
  listImages(params?: P): Promise<A>;
  addImage(body: JsonObject, params?: P): Promise<A>;
  deleteImagesAsync(imageDigests: string[], params?: P): Promise<A>;
  getImageByImageId(imageId: string, params?: P): Promise<A>;
  deleteImageByImageId(imageId: string, params?: P): Promise<J>;
  getImagePolicyCheckByImageId(imageId: string, tag: string, params?: P): Promise<A>;
  listImageContentByImageid(imageId: string, params?: P): Promise<T>;
  getImageContentByTypeImageIdFiles(imageId: string, params?: P): Promise<J>;
  getImageContentByTypeImageIdJavapackage(imageId: string, params?: P): Promise<J>;
  getImageContentByTypeImageId(imageId: string, ctype: string, params?: P): Promise<J>;
  getImageVulnerabilityTypesByImageId(imageId: string, params?: P): Promise<T>;
  getImageVulnerabilitiesByTypeImageId(imageId: string, vtype: string, params?: P): Promise<J>;
  getImage(imageDigest: string, params?: P): Promise<A>;
  deleteImage(imageDigest: string, params?: P): Promise<J>;
  listFileContentSearchResults(imageDigest: string, params?: P): Promise<A>;
  listRetrievedFiles(imageDigest: string, params?: P): Promise<A>;
  listSecretSearchResults(imageDigest: string, params?: P): Promise<A>;
  getImagePolicyCheck(imageDigest: string, tag: string, params?: P): Promise<A>;
  listImageContent(imageDigest: string, params?: P): Promise<T>;
  getImageContentByTypeFiles(imageDigest: string, params?: P): Promise<J>;
  getImageContentByTypeJavapackage(imageDigest: string, params?: P): Promise<J>;
  getImageContentByTypeMalware(imageDigest: string, params?: P): Promise<J>;
  getImageContentByType(imageDigest: string, ctype: string, params?: P): Promise<J>;
  listImageMetadata(imageDigest: string, params?: P): Promise<T>;
  getImageMetadataByType(imageDigest: string, mtype: string, params?: P): Promise<J>;
  getImageSbomNative(imageDigest: string, params?: P): Promise<S>;
  getImageVulnerabilityTypes(imageDigest: string, params?: P): Promise<T>;
  getImageVulnerabilitiesByType(imageDigest: string, vtype: string, params?: P): Promise<J>;
  importImageArchive(archiveFile: Blob, params?: P): Promise<A>;
  listOperations(params?: P): Promise<A>;
  createOperation(params?: P): Promise<J>;
  getOperation(operationId: string, params?: P): Promise<J>;
  invalidateOperation(operationId: string, params?: P): Promise<J>;
  listImportDockerfiles(operationId: string, params?: P): Promise<T>;
  importImageDockerfile(operationId: string, dockerfile: string, params?: P): Promise<J>;
  listImportImageConfigs(operationId: string, params?: P): Promise<T>;
  importImageConfig(operationId: string, body: JsonObject, params?: P): Promise<J>;
  listImportImageManifests(operationId: string, params?: P): Promise<T>;
  importImageManifest(operationId: string, body: JsonObject, params?: P): Promise<J>;
  listImportPackages(operationId: string, params?: P): Promise<T>;
  importImagePackages(operationId: string, body: JsonObject, params?: P): Promise<J>;
  listImportParentManifests(operationId: string, params?: P): Promise<T>;
  importImageParentManifest(operationId: string, body: JsonObject, params?: P): Promise<J>;
  getOauthToken(
    form: { username?: string; password?: string; grant_type?: string; client_id?: string },
    params?: P
  ): Promise<J>;
  listPolicies(params?: P): Promise<A>;
  addPolicy(body: JsonObject, params?: P): Promise<J>;
  getPolicy(policyId: string, params?: P): Promise<A>;
  updatePolicy(policyId: string, body: JsonObject, params?: P): Promise<A>;
  deletePolicy(policyId: string, params?: P): Promise<Z>;
  queryImagesByPackage(name: string, params?: P): Promise<J>;
  queryImagesByVulnerability(vulnerabilityId: string, params?: P): Promise<J>;
  queryVulnerabilities(ids: string[], params?: P): Promise<J>;
  listRegistries(params?: P): Promise<A>;
  createRegistry(body: JsonObject, params?: P): Promise<A>;
  getRegistry(registry: string, params?: P): Promise<A>;
  updateRegistry(registry: string, body: JsonObject, params?: P): Promise<A>;
  deleteRegistry(registry: string, params?: P): Promise<Z>;
  addRepository(repository: string, params?: P): Promise<A>;
  getStatus(params?: P): Promise<J>;
  listSubscriptions(params?: P): Promise<A>;
  addSubscription(body: JsonObject, params?: P): Promise<A>;
  getSubscription(subscriptionId: string, params?: P): Promise<A>;
  updateSubscription(subscriptionId: string, body: JsonObject, params?: P): Promise<A>;
  deleteSubscription(subscriptionId: string, params?: P): Promise<Z>;
  listImagetags(params?: P): Promise<A>;
  getServiceDetail(params?: P): Promise<J>;
  describeErrorCodes(params?: P): Promise<A>;
  getSystemFeeds(params?: P): Promise<A>;
  postSystemFeeds(params?: P): Promise<A>;
  toggleFeedEnabled(feed: string, enabled: boolean, params?: P): Promise<J>;
  deleteFeed(feed: string, params?: P): Promise<Z>;
  toggleGroupEnabled(feed: string, group: string, enabled: boolean, params?: P): Promise<A>;
  deleteFeedGroup(feed: string, group: string, params?: P): Promise<Z>;
  describePolicy(params?: P): Promise<A>;
  listServices(params?: P): Promise<A>;
  getServicesByName(servicename: string, params?: P): Promise<A>;
  getServicesByNameAndHost(servicename: string, hostid: string, params?: P): Promise<A>;
  deleteService(servicename: string, hostid: string, params?: P): Promise<Z>;
  testWebhook(webhookType: string, params?: P): Promise<Z>;
  getUser(params?: P): Promise<J>;
  getCredentials(params?: P): Promise<A>;
  addCredential(body: JsonObject, params?: P): Promise<J>;
  versionCheck(params?: P): Promise<J>;
}

/** Argument names of every generated method, in declaration order. */
export { methodSignatures } from "@factory/core/kits/apisguru-apis-anchore.io-0.1.20-openapi/sdk";
