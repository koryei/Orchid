/**
 * Endpoint table, part 2: policy fragment, group, subscription and API version
 * set operations. Every row is `METHOD|path relative to the workspace prefix|
 * operationId`.
 */
export const PART_2: readonly string[] = [
  "GET|/{workspaceId}/policyFragments|WorkspacePolicyFragment_ListByService",
  "HEAD|/{workspaceId}/policyFragments/{id}|WorkspacePolicyFragment_GetEntityTag",
  "GET|/{workspaceId}/policyFragments/{id}|WorkspacePolicyFragment_Get",
  "PUT|/{workspaceId}/policyFragments/{id}|WorkspacePolicyFragment_CreateOrUpdate",
  "DELETE|/{workspaceId}/policyFragments/{id}|WorkspacePolicyFragment_Delete",
  "POST|/{workspaceId}/policyFragments/{id}/listReferences|WorkspacePolicyFragment_ListReferences",
  "GET|/{workspaceId}/groups|WorkspaceGroup_ListByService",
  "HEAD|/{workspaceId}/groups/{groupId}|WorkspaceGroup_GetEntityTag",
  "GET|/{workspaceId}/groups/{groupId}|WorkspaceGroup_Get",
  "PUT|/{workspaceId}/groups/{groupId}|WorkspaceGroup_CreateOrUpdate",
  "PATCH|/{workspaceId}/groups/{groupId}|WorkspaceGroup_Update",
  "DELETE|/{workspaceId}/groups/{groupId}|WorkspaceGroup_Delete",
  "GET|/{workspaceId}/groups/{groupId}/users|WorkspaceGroupUser_List",
  "HEAD|/{workspaceId}/groups/{groupId}/users/{userId}|WorkspaceGroupUser_CheckEntityExists",
  "PUT|/{workspaceId}/groups/{groupId}/users/{userId}|WorkspaceGroupUser_Create",
  "DELETE|/{workspaceId}/groups/{groupId}/users/{userId}|WorkspaceGroupUser_Delete",
  "GET|/{workspaceId}/subscriptions|WorkspaceSubscription_List",
  "HEAD|/{workspaceId}/subscriptions/{sid}|WorkspaceSubscription_GetEntityTag",
  "GET|/{workspaceId}/subscriptions/{sid}|WorkspaceSubscription_Get",
  "PUT|/{workspaceId}/subscriptions/{sid}|WorkspaceSubscription_CreateOrUpdate",
  "PATCH|/{workspaceId}/subscriptions/{sid}|WorkspaceSubscription_Update",
  "DELETE|/{workspaceId}/subscriptions/{sid}|WorkspaceSubscription_Delete",
  "POST|/{workspaceId}/subscriptions/{sid}/regeneratePrimaryKey|WorkspaceSubscription_RegeneratePrimaryKey",
  "POST|/{workspaceId}/subscriptions/{sid}/regenerateSecondaryKey|WorkspaceSubscription_RegenerateSecondaryKey",
  "POST|/{workspaceId}/subscriptions/{sid}/listSecrets|WorkspaceSubscription_ListSecrets",
  "GET|/{workspaceId}/apiVersionSets|WorkspaceApiVersionSet_ListByService",
  "HEAD|/{workspaceId}/apiVersionSets/{versionSetId}|WorkspaceApiVersionSet_GetEntityTag",
  "GET|/{workspaceId}/apiVersionSets/{versionSetId}|WorkspaceApiVersionSet_Get",
  "PUT|/{workspaceId}/apiVersionSets/{versionSetId}|WorkspaceApiVersionSet_CreateOrUpdate",
  "PATCH|/{workspaceId}/apiVersionSets/{versionSetId}|WorkspaceApiVersionSet_Update",
  "DELETE|/{workspaceId}/apiVersionSets/{versionSetId}|WorkspaceApiVersionSet_Delete",
];
