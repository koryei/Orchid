/**
 * Typed operation surface of the FinSpace client, shared through @factory/core.
 *
 * This module is type-only: the method signatures here are erased at build
 * time, while the runtime implementations are generated from the endpoint
 * table. Every method accepts the flat operation input (path parameters, query
 * parameters and JSON body fields) and the per-call request options.
 */
import type {
  CreateEnvironmentRequest,
  CreateEnvironmentResponse,
  CreateKxClusterRequest,
  CreateKxDatabaseRequest,
  CreateKxEnvironmentRequest,
  CreateKxUserRequest,
  EnvironmentResponse,
  GetKxConnectionStringResponse,
  JsonObject,
  KxChangesetResponse,
  KxClusterResponse,
  KxDatabaseResponse,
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
  RequestOptions,
  UpdateEnvironmentRequest,
  UpdateKxClusterDatabasesRequest,
  UpdateKxEnvironmentNetworkRequest,
  UpdateKxEnvironmentRequest,
  UpdateKxUserRequest,
} from "./types";

/** One typed method per OpenAPI operation. */
export interface FinSpaceOperations {
  createEnvironment(input: CreateEnvironmentRequest, options?: RequestOptions): Promise<CreateEnvironmentResponse>;
  listEnvironments(input?: { nextToken?: string; maxResults?: number }, options?: RequestOptions): Promise<ListEnvironmentsResponse>;
  createKxChangeset(input: { environmentId: string; databaseName: string; changeRequests: unknown[]; clientToken: string }, options?: RequestOptions): Promise<KxChangesetResponse>;
  listKxChangesets(input: { environmentId: string; databaseName: string; nextToken?: string; maxResults?: number }, options?: RequestOptions): Promise<ListKxChangesetsResponse>;
  createKxCluster(input: CreateKxClusterRequest & { environmentId: string }, options?: RequestOptions): Promise<KxClusterResponse>;
  listKxClusters(input: { environmentId: string; clusterType?: string; maxResults?: number; nextToken?: string }, options?: RequestOptions): Promise<ListKxClustersResponse>;
  createKxDatabase(input: CreateKxDatabaseRequest & { environmentId: string }, options?: RequestOptions): Promise<KxDatabaseResponse>;
  listKxDatabases(input: { environmentId: string; nextToken?: string; maxResults?: number }, options?: RequestOptions): Promise<ListKxDatabasesResponse>;
  createKxEnvironment(input: CreateKxEnvironmentRequest, options?: RequestOptions): Promise<KxEnvironmentResponse>;
  listKxEnvironments(input?: { nextToken?: string; maxResults?: number }, options?: RequestOptions): Promise<ListKxEnvironmentsResponse>;
  createKxUser(input: CreateKxUserRequest & { environmentId: string }, options?: RequestOptions): Promise<KxUserResponse>;
  listKxUsers(input: { environmentId: string; nextToken?: string; maxResults?: number }, options?: RequestOptions): Promise<ListKxUsersResponse>;
  deleteEnvironment(input: { environmentId: string }, options?: RequestOptions): Promise<JsonObject>;
  getEnvironment(input: { environmentId: string }, options?: RequestOptions): Promise<EnvironmentResponse>;
  updateEnvironment(input: UpdateEnvironmentRequest & { environmentId: string }, options?: RequestOptions): Promise<EnvironmentResponse>;
  deleteKxCluster(input: { environmentId: string; clusterName: string; clientToken?: string }, options?: RequestOptions): Promise<JsonObject>;
  getKxCluster(input: { environmentId: string; clusterName: string }, options?: RequestOptions): Promise<KxClusterResponse>;
  deleteKxDatabase(input: { environmentId: string; databaseName: string; clientToken: string }, options?: RequestOptions): Promise<JsonObject>;
  deleteKxEnvironment(input: { environmentId: string }, options?: RequestOptions): Promise<JsonObject>;
  getKxEnvironment(input: { environmentId: string }, options?: RequestOptions): Promise<KxEnvironmentResponse>;
  updateKxEnvironment(input: UpdateKxEnvironmentRequest & { environmentId: string }, options?: RequestOptions): Promise<KxEnvironmentResponse>;
  deleteKxUser(input: { environmentId: string; userName: string }, options?: RequestOptions): Promise<JsonObject>;
  getKxUser(input: { environmentId: string; userName: string }, options?: RequestOptions): Promise<KxUserResponse>;
  updateKxUser(input: UpdateKxUserRequest & { environmentId: string; userName: string }, options?: RequestOptions): Promise<KxUserResponse>;
  getKxChangeset(input: { environmentId: string; databaseName: string; changesetId: string }, options?: RequestOptions): Promise<KxChangesetResponse>;
  getKxConnectionString(input: { environmentId: string; userArn: string; clusterName: string }, options?: RequestOptions): Promise<GetKxConnectionStringResponse>;
  getKxDatabase(input: { environmentId: string; databaseName: string }, options?: RequestOptions): Promise<KxDatabaseResponse>;
  updateKxDatabase(input: { environmentId: string; databaseName: string; description?: string; clientToken: string }, options?: RequestOptions): Promise<KxDatabaseResponse>;
  listKxClusterNodes(input: { environmentId: string; clusterName: string; nextToken?: string; maxResults?: number }, options?: RequestOptions): Promise<ListKxClusterNodesResponse>;
  listTagsForResource(input: { resourceArn: string }, options?: RequestOptions): Promise<ListTagsForResourceResponse>;
  tagResource(input: { resourceArn: string; tags: Record<string, string> }, options?: RequestOptions): Promise<JsonObject>;
  untagResource(input: { resourceArn: string; tagKeys: string[] }, options?: RequestOptions): Promise<JsonObject>;
  updateKxClusterDatabases(input: UpdateKxClusterDatabasesRequest & { environmentId: string; clusterName: string }, options?: RequestOptions): Promise<JsonObject>;
  updateKxEnvironmentNetwork(input: UpdateKxEnvironmentNetworkRequest & { environmentId: string }, options?: RequestOptions): Promise<KxEnvironmentResponse>;
}
