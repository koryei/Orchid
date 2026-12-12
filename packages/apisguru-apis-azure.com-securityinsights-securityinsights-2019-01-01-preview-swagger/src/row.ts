/** Workspace-scoped path prefix shared by every operation but `Operations_List`. */
export const P =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{operationalInsightsResourceProvider}" +
  "/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights";

/** One parsed endpoint row. */
export interface Row {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Split one `"METHOD suffix Operation_Id"` line (a leading `~` marks an absolute path). */
export function parseRow(line: string): Row {
  const [method, suffix, operationId] = line.split(" ") as [string, string, string];
  return { method, path: suffix.startsWith("~") ? suffix.slice(1) : P + suffix, operationId };
}
