/** Shared deterministic fixtures for the Authorization role-based calls test suite. */

export const SUB_ID = "00000000-0000-0000-0000-000000000001";
export const RESOURCE_GROUP = "rg-auth";
export const SCOPE = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}`;
export const ROLE_ID = `/subscriptions/${SUB_ID}/providers/Microsoft.Authorization/roleAssignments/assignment-guid`;

export const ASSIGNMENT = {
  id: ROLE_ID,
  name: "assignment-guid",
  type: "Microsoft.Authorization/roleAssignments",
  properties: {
    scope: SCOPE,
    roleDefinitionId: `/subscriptions/${SUB_ID}/providers/Microsoft.Authorization/roleDefinitions/def-guid`,
    principalId: "p-1",
    canDelegate: false,
  },
} as const;

export const ASSIGNMENT_LIST = {
  value: [ASSIGNMENT],
  nextLink: "https://management.azure.com/next",
} as const;

export const DEFINITION = {
  id: `/subscriptions/${SUB_ID}/providers/Microsoft.Authorization/roleDefinitions/def-guid`,
  name: "def-guid",
  type: "Microsoft.Authorization/roleDefinitions",
  properties: {
    roleName: "Reader",
    description: "Can read everything",
    type: "BuiltInRole",
    assignableScopes: [SCOPE],
    permissions: [{ actions: ["*/read"], notActions: [], dataActions: [], notDataActions: [] }],
  },
} as const;

export const DEFINITION_LIST = {
  value: [DEFINITION],
} as const;

export const PERMISSIONS = {
  value: [{ actions: ["*/read"], notActions: [], dataActions: [], notDataActions: [] }],
} as const;

export const PROVIDER = {
  id: "/providers/Microsoft.Authorization",
  name: "Microsoft.Authorization",
  displayName: "Microsoft Authorization",
  type: "Provider",
  resourceTypes: [
    {
      name: "roleAssignments",
      displayName: "Role Assignments",
      operations: [{ name: "Microsoft.Authorization/roleAssignments/read", displayName: "Read" }],
    },
  ],
} as const;

export const PROVIDER_LIST = {
  value: [PROVIDER],
} as const;
