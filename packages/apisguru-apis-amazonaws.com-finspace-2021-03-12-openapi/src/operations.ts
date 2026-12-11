/**
 * Typed operation surface of the FinSpace client.
 *
 * This module is type-only: the method signatures here are erased at build
 * time, while the runtime implementations are generated from the endpoint
 * table, so the gzipped bundle stays small.
 */
import type {
  ChangeRequest,
  ChangesetId,
  ClientToken,
  ClusterName,
  CreateEnvironmentRequest,
  CreateEnvironmentResponse,
  CreateKxClusterRequest,
  CreateKxDatabaseRequest,
  CreateKxEnvironmentRequest,
  CreateKxUserRequest,
  DatabaseName,
  EnvironmentId,
  EnvironmentResponse,
  GetKxConnectionStringResponse,
  JsonObject,
  KxChangesetResponse,
  KxClusterResponse,
  KxDatabaseResponse,
  KxEnvironmentId,
  KxEnvironmentResponse,
  KxUserResponse,
  ListEnvironmentsResponse,
  ListKxChangesetsResponse,
  ListKxClusterNodesResponse,
  ListKxClustersResponse,
  ListKxDatabasesResponse,
  ListKxEnvironmentsResponse,
  ListKxUsersResponse,
  ListTagsForResourceResponse,
  PaginationToken,
  RequestOptions,
  ResultLimit,
  TagMap,
  UpdateEnvironmentRequest,
  UpdateKxClusterDatabasesRequest,
  UpdateKxEnvironmentNetworkRequest,
  UpdateKxEnvironmentRequest,
  UpdateKxUserRequest,
  UserName,
} from "./types";

/** One typed method per OpenAPI operation. */
export interface FinSpaceOperations {
  createEnvironment(input: CreateEnvironmentRequest, options?: RequestOptions): Promise<CreateEnvironmentResponse>;
  listEnvironments(input?: { nextToken?: PaginationToken; maxResults?: ResultLimit }, options?: RequestOptions): Promise<ListEnvironmentsResponse>;
  createKxChangeset(input: { environmentId: KxEnvironmentId; databaseName: DatabaseName; changeRequests: ChangeRequest[]; clientToken: ClientToken }, options?: RequestOptions): Promise<KxChangesetResponse>;
  listKxChangesets(input: { environmentId: KxEnvironmentId; databaseName: DatabaseName; nextToken?: PaginationToken; maxResults?: ResultLimit }, options?: RequestOptions): Promise<ListKxChangesetsResponse>;
  createKxCluster(input: CreateKxClusterRequest & { environmentId: KxEnvironmentId }, options?: RequestOptions): Promise<KxClusterResponse>;
  listKxClusters(input: { environmentId: KxEnvironmentId; clusterType?: string; maxResults?: ResultLimit; nextToken?: PaginationToken }, options?: RequestOptions): Promise<ListKxClustersResponse>;
  createKxDatabase(input: CreateKxDatabaseRequest & { environmentId: KxEnvironmentId }, options?: RequestOptions): Promise<KxDatabaseResponse>;
  listKxDatabases(input: { environmentId: KxEnvironmentId; nextToken?: PaginationToken; maxResults?: ResultLimit }, options?: RequestOptions): Promise<ListKxDatabasesResponse>;
  createKxEnvironment(input: CreateKxEnvironmentRequest, options?: RequestOptions): Promise<KxEnvironmentResponse>;
  listKxEnvironments(input?: { nextToken?: PaginationToken; maxResults?: number }, options?: RequestOptions): Promise<ListKxEnvironmentsResponse>;
  createKxUser(input: CreateKxUserRequest & { environmentId: KxEnvironmentId }, options?: RequestOptions): Promise<KxUserResponse>;
  listKxUsers(input: { environmentId: KxEnvironmentId; nextToken?: PaginationToken; maxResults?: ResultLimit }, options?: RequestOptions): Promise<ListKxUsersResponse>;
  deleteEnvironment(input: { environmentId: EnvironmentId }, options?: RequestOptions): Promise<JsonObject>;
  getEnvironment(input: { environmentId: EnvironmentId }, options?: RequestOptions): Promise<EnvironmentResponse>;
  updateEnvironment(input: UpdateEnvironmentRequest & { environmentId: EnvironmentId }, options?: RequestOptions): Promise<EnvironmentResponse>;
  deleteKxCluster(input: { environmentId: KxEnvironmentId; clusterName: ClusterName; clientToken?: ClientToken }, options?: RequestOptions): Promise<JsonObject>;
  getKxCluster(input: { environmentId: KxEnvironmentId; clusterName: ClusterName }, options?: RequestOptions): Promise<KxClusterResponse>;
  deleteKxDatabase(input: { environmentId: KxEnvironmentId; databaseName: DatabaseName; clientToken: ClientToken }, options?: RequestOptions): Promise<JsonObject>;
  deleteKxEnvironment(input: { environmentId: KxEnvironmentId }, options?: RequestOptions): Promise<JsonObject>;
  getKxEnvironment(input: { environmentId: KxEnvironmentId }, options?: RequestOptions): Promise<KxEnvironmentResponse>;
  updateKxEnvironment(input: UpdateKxEnvironmentRequest & { environmentId: KxEnvironmentId }, options?: RequestOptions): Promise<KxEnvironmentResponse>;
  deleteKxUser(input: { environmentId: KxEnvironmentId; userName: UserName }, options?: RequestOptions): Promise<JsonObject>;
  getKxUser(input: { environmentId: KxEnvironmentId; userName: UserName }, options?: RequestOptions): Promise<KxUserResponse>;
  updateKxUser(input: UpdateKxUserRequest & { environmentId: KxEnvironmentId; userName: UserName }, options?: RequestOptions): Promise<KxUserResponse>;
  getKxChangeset(input: { environmentId: KxEnvironmentId; databaseName: DatabaseName; changesetId: ChangesetId }, options?: RequestOptions): Promise<KxChangesetResponse>;
  getKxConnectionString(input: { environmentId: KxEnvironmentId; userArn: string; clusterName: ClusterName }, options?: RequestOptions): Promise<GetKxConnectionStringResponse>;
  getKxDatabase(input: { environmentId: KxEnvironmentId; databaseName: DatabaseName }, options?: RequestOptions): Promise<KxDatabaseResponse>;
  updateKxDatabase(input: { environmentId: KxEnvironmentId; databaseName: DatabaseName; description?: string; clientToken: ClientToken }, options?: RequestOptions): Promise<KxDatabaseResponse>;
  listKxClusterNodes(input: { environmentId: KxEnvironmentId; clusterName: ClusterName; nextToken?: PaginationToken; maxResults?: ResultLimit }, options?: RequestOptions): Promise<ListKxClusterNodesResponse>;
  listTagsForResource(input: { resourceArn: string }, options?: RequestOptions): Promise<ListTagsForResourceResponse>;
  tagResource(input: { resourceArn: string; tags: TagMap }, options?: RequestOptions): Promise<JsonObject>;
  untagResource(input: { resourceArn: string; tagKeys: string[] }, options?: RequestOptions): Promise<JsonObject>;
  updateKxClusterDatabases(input: UpdateKxClusterDatabasesRequest & { environmentId: KxEnvironmentId; clusterName: ClusterName }, options?: RequestOptions): Promise<JsonObject>;
  updateKxEnvironmentNetwork(input: UpdateKxEnvironmentNetworkRequest & { environmentId: KxEnvironmentId }, options?: RequestOptions): Promise<KxEnvironmentResponse>;
}
