import type {
  OperationList,
  RegistrationAssignment,
  RegistrationAssignmentList,
  RegistrationDefinition,
  RegistrationDefinitionList,
} from "../src/client";

export const SCOPE = "subscriptions/d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const ASSIGNMENT_ID = "484a7d5f-9729-4b87-bc9b-26610985a013";
export const DEFINITION_ID = "26c128c2-fefa-4340-9bb1-8e081c90ada2";
export const API_VERSION = "2019-04-01-preview";

export const PROVIDER = "/providers/Microsoft.ManagedServices";

export const OPERATIONS_TEMPLATE = `${PROVIDER}/operations`;
export const ASSIGNMENTS_TEMPLATE = `/{scope}${PROVIDER}/registrationAssignments`;
export const ASSIGNMENT_TEMPLATE = `${ASSIGNMENTS_TEMPLATE}/{registrationAssignmentId}`;
export const DEFINITIONS_TEMPLATE = `/{scope}${PROVIDER}/registrationDefinitions`;
export const DEFINITION_TEMPLATE = `${DEFINITIONS_TEMPLATE}/{registrationDefinitionId}`;

export const ASSIGNMENTS_PATH = `/${SCOPE}${PROVIDER}/registrationAssignments`;
export const ASSIGNMENT_PATH = `${ASSIGNMENTS_PATH}/${ASSIGNMENT_ID}`;
export const DEFINITIONS_PATH = `/${SCOPE}${PROVIDER}/registrationDefinitions`;
export const DEFINITION_PATH = `${DEFINITIONS_PATH}/${DEFINITION_ID}`;

export const OPERATIONS: OperationList = {
  value: [
    {
      name: "Microsoft.ManagedServices/registrationDefinitions/read",
      display: {
        provider: "Microsoft Managed Services",
        resource: "Managed Services Registration Definition",
        operation: "List Managed Services Registration Definitions",
        description: "Retrieves a list of Managed Services registration definitions.",
      },
    },
  ],
};

export const DEFINITION: RegistrationDefinition = {
  id: `/subscriptions/sub/providers/Microsoft.ManagedServices/registrationDefinitions/${DEFINITION_ID}`,
  name: DEFINITION_ID,
  type: "Microsoft.ManagedServices/registrationDefinitions",
  plan: { name: "addesai-plan", product: "test", publisher: "marketplace-test", version: "1.0.0" },
  properties: {
    authorizations: [
      {
        principalId: "f98d86a2-4cc4-4e9d-ad47-b3e80a1bcdfc",
        roleDefinitionId: "acdd72a7-3385-48ef-bd42-f606fba81ae7",
      },
    ],
    description: "Test",
    managedByTenantId: "83abe5cd-bcc3-441a-bd86-e6a75360cecc",
    managedByTenantName: "Contoso Corp.",
    provisioningState: "Succeeded",
    registrationDefinitionName: "DefinitionName",
  },
};

export const DEFINITION_LIST: RegistrationDefinitionList = {
  value: [DEFINITION],
};

export const ASSIGNMENT: RegistrationAssignment = {
  id: `/subscriptions/sub/providers/Microsoft.ManagedServices/registrationAssignments/${ASSIGNMENT_ID}`,
  name: ASSIGNMENT_ID,
  type: "Microsoft.ManagedServices/registrationAssignments",
  properties: {
    provisioningState: "Succeeded",
    registrationDefinitionId: `/subscriptions/sub/providers/Microsoft.ManagedServices/registrationDefinitions/${DEFINITION_ID}`,
  },
};

export const ASSIGNMENT_LIST: RegistrationAssignmentList = {
  value: [ASSIGNMENT],
  nextLink: "https://management.azure.com/next",
};
