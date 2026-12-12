/**
 * Endpoint table of the FinSpace SDK: one row per OpenAPI operation.
 *
 * The format is documented in `./catalog`:
 * `"<METHOD> <path> <operationId> | description | query fields | body fields"`.
 */
export const ENDPOINT_ROWS: readonly string[] = [
  "POST /environment CreateEnvironment | Creates a new FinSpace environment for managed kdb or notebook workloads. | | name,description?,kmsKeyId?,tags?,federationMode?,federationParameters?,superuserParameters?,dataBundles?",
  "GET /environment ListEnvironments | Lists all FinSpace environments in the account. | nextToken?,maxResults? |",
  "POST /kx/environments/{environmentId}/databases/{databaseName}/changesets CreateKxChangeset | Creates a changeset for a kdb database from an ordered list of change requests. | | changeRequests,clientToken",
  "GET /kx/environments/{environmentId}/databases/{databaseName}/changesets ListKxChangesets | Returns all the changesets for a kdb database. | nextToken?,maxResults? |",
  "POST /kx/environments/{environmentId}/clusters CreateKxCluster | Creates a new kdb cluster inside a kdb environment. | | clientToken?,clusterName,clusterType,databases?,releaseLabel,azMode,tags?",
  "GET /kx/environments/{environmentId}/clusters ListKxClusters | Returns the kdb clusters of an environment, optionally filtered by type. | clusterType?,maxResults?,nextToken? |",
  "POST /kx/environments/{environmentId}/databases CreateKxDatabase | Creates a new kdb database in the environment. | | databaseName,description?,tags?,clientToken",
  "GET /kx/environments/{environmentId}/databases ListKxDatabases | Returns all the databases in a kdb environment. | nextToken?,maxResults? |",
  "POST /kx/environments CreateKxEnvironment | Creates a managed kdb environment for the account. | | name,description?,kmsKeyId,tags?,clientToken?",
  "GET /kx/environments ListKxEnvironments | Returns the kdb environments created in an account. | nextToken?,maxResults? |",
  "POST /kx/environments/{environmentId}/users CreateKxUser | Creates a kdb user in an environment with an associated IAM role. | | userName,iamRole,tags?,clientToken?",
  "GET /kx/environments/{environmentId}/users ListKxUsers | Lists all the users in a kdb environment. | nextToken?,maxResults? |",
  "DELETE /environment/{environmentId} DeleteEnvironment | Deletes a FinSpace environment. This action is irreversible. | |",
  "GET /environment/{environmentId} GetEnvironment | Returns the FinSpace environment object. | |",
  "PUT /environment/{environmentId} UpdateEnvironment | Updates name, description or federation settings of a FinSpace environment. | | name?,description?,federationMode?,federationParameters?",
  "DELETE /kx/environments/{environmentId}/clusters/{clusterName} DeleteKxCluster | Deletes a kdb cluster from an environment. | clientToken? |",
  "GET /kx/environments/{environmentId}/clusters/{clusterName} GetKxCluster | Retrieves information about a kdb cluster. | |",
  "DELETE /kx/environments/{environmentId}/databases/{databaseName}#clientToken DeleteKxDatabase | Deletes a database and all of its data. This action is irreversible. | |",
  "DELETE /kx/environments/{environmentId} DeleteKxEnvironment | Deletes a kdb environment and everything running inside it. | |",
  "GET /kx/environments/{environmentId} GetKxEnvironment | Retrieves all information for a kdb environment. | |",
  "PUT /kx/environments/{environmentId} UpdateKxEnvironment | Updates the name or description of a kdb environment. | | name?,description?,clientToken?",
  "DELETE /kx/environments/{environmentId}/users/{userName} DeleteKxUser | Deletes a user from the specified kdb environment. | |",
  "GET /kx/environments/{environmentId}/users/{userName} GetKxUser | Retrieves information about a kdb user. | |",
  "PUT /kx/environments/{environmentId}/users/{userName} UpdateKxUser | Updates the IAM role associated with a kdb user. | | iamRole,clientToken?",
  "GET /kx/environments/{environmentId}/databases/{databaseName}/changesets/{changesetId} GetKxChangeset | Returns information about a kdb changeset. | |",
  "GET /kx/environments/{environmentId}/connectionString#userArn&clusterName GetKxConnectionString | Retrieves a connection string for a user to connect to a kdb cluster. | |",
  "GET /kx/environments/{environmentId}/databases/{databaseName} GetKxDatabase | Returns database information for the specified environment ID. | |",
  "PUT /kx/environments/{environmentId}/databases/{databaseName} UpdateKxDatabase | Updates the description of a kdb database. | | description?,clientToken",
  "GET /kx/environments/{environmentId}/clusters/{clusterName}/nodes ListKxClusterNodes | Lists all the nodes in a kdb cluster. | nextToken?,maxResults? |",
  "GET /tags/{resourceArn} ListTagsForResource | Lists all tags attached to a FinSpace resource. | |",
  "POST /tags/{resourceArn} TagResource | Adds metadata tags to a FinSpace resource. | | tags",
  "DELETE /tags/{resourceArn}#tagKeys UntagResource | Removes metadata tags from a FinSpace resource. | |",
  "PUT /kx/environments/{environmentId}/clusters/{clusterName}/configuration/databases UpdateKxClusterDatabases | Updates the databases mounted on a kdb cluster, including cached partitions. | | clientToken?,databases",
  "PUT /kx/environments/{environmentId}/network UpdateKxEnvironmentNetwork | Updates the network of a kdb environment with a transit gateway attachment. | | transitGatewayConfiguration?,customDNSConfiguration?,clientToken?",
];
