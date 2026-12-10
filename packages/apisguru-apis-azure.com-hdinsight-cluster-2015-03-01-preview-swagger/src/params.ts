/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Parameters identifying one HDInsight cluster. */
export interface ClusterParams {
  readonly resourceGroupName: string;
  readonly clusterName: string;
  readonly [key: string]: PathValue;
}

/** Parameters identifying one role of a cluster. */
export interface ClusterRoleParams extends ClusterParams {
  readonly roleName: string;
}
