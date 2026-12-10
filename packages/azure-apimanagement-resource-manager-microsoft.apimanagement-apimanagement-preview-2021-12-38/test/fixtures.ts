import type {
  PortalDelegationSettings,
  PortalSettingsCollection,
  PortalSigninSettings,
  PortalSignupSettings,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const API_VERSION = "2021-12-01-preview";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";

export const SIGNIN_TEMPLATE = `${SERVICE_TEMPLATE}/signin`;
export const SIGNUP_TEMPLATE = `${SERVICE_TEMPLATE}/signup`;
export const DELEGATION_TEMPLATE = `${SERVICE_TEMPLATE}/delegation`;
export const SECRETS_TEMPLATE = `${DELEGATION_TEMPLATE}/listSecrets`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/portalsettings`;

export const PORTAL_SETTINGS: PortalSettingsCollection = {
  value: [
    { id: `${SERVICE_PATH}/signin`, name: "signin", type: "Microsoft.ApiManagement/service/portalsettings" },
    { id: `${SERVICE_PATH}/signup`, name: "signup", type: "Microsoft.ApiManagement/service/portalsettings" },
    {
      id: `${SERVICE_PATH}/delegation`,
      name: "delegation",
      type: "Microsoft.ApiManagement/service/portalsettings",
    },
  ],
};

export const SIGNIN_SETTINGS: PortalSigninSettings = { properties: { enabled: true } };

export const SIGNUP_SETTINGS: PortalSignupSettings = {
  properties: {
    enabled: true,
    termsOfService: { text: "Terms", enabled: true },
  },
};

export const DELEGATION_SETTINGS: PortalDelegationSettings = {
  properties: {
    url: "https://portal.example.test/delegation",
    validationKey: "validation-key",
    subscriptions: { enabled: true },
    userRegistration: { enabled: true, termsOfService: { text: "Terms", enabled: false } },
  },
};

export const VALIDATION_KEY = { validationKey: "delegation-validation-key" };

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;
