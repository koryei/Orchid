/** Shared ARM path prefixes so every table row stays short and readable. */

export const SUBSCRIPTION = "/subscriptions/{subscriptionId}";

export const SERVICE_COLLECTION = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services`;

export const SERVICE = `${SERVICE_COLLECTION}/{serviceName}`;

export const WORKSPACE = `${SERVICE}/workspaces/{workspaceName}`;

export const API = `${WORKSPACE}/apis/{apiName}`;

export const VERSION = `${API}/versions/{versionName}`;

export const DEFINITION = `${VERSION}/definitions/{definitionName}`;
