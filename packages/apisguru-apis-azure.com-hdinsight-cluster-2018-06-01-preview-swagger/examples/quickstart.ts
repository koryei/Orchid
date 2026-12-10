/**
 * Example usage of the HDInsight SDK and MCP server (documentation only).
 *
 * import { createClient, createMcpServer } from "./src/index";
 *
 * const client = createClient({ token });
 * const clusters = await client.Clusters_List({ path: { subscriptionId } });
 *
 * const server = createMcpServer({ token });
 * await server.callTool("hdinsight_clusters_resize", {
 *   path: { subscriptionId, resourceGroupName, clusterName, roleName: "workernode" },
 *   body: { targetInstanceCount: 8 },
 * });
 */
export {};
