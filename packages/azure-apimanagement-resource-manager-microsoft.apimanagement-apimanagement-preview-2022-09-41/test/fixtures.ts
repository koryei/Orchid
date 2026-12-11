import type {
  PortalDelegationSettings,
  PortalSettingValidationKeyContract,
  PortalSettingsCollection,
  PortalSigninSettings,
  PortalSignupSettings,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const SETTINGS_TEMPLATE = `${SERVICE_TEMPLATE}/portalsettings`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const SETTINGS_PATH = `${SERVICE_PATH}/portalsettings`;

export const PORTAL_SETTINGS: PortalSettingsCollection = {
  count: 3,
  value: [
    { id: `${SETTINGS_PATH}/signin`, name: "signin", type: "Microsoft.ApiManagement/service/portalsettings" },
    { id: `${SETTINGS_PATH}/signup`, name: "signup", type: "Microsoft.ApiManagement/service/portalsettings" },
    { id: `${SETTINGS_PATH}/delegation`, name: "delegation", type: "Microsoft.ApiManagement/service/portalsettings" },
  ],
};

export const SIGN_IN_SETTINGS: PortalSigninSettings = {
  enabled: true,
  termsOfUse: { text: "Be nice", href: "https://orchid.example/terms" },
};

export const SIGN_UP_SETTINGS: PortalSignupSettings = {
  enabled: false,
  termsOfUse: { text: "Sign up terms", href: "https://orchid.example/signup-terms" },
  termsOfService: { text: "Service terms", href: "https://orchid.example/tos" },
};

export const DELEGATION_SETTINGS: PortalDelegationSettings = {
  url: "https://delegation.orchid.example/handler",
  validationKey: "validation-key-1",
  subscriptions: {
    enabled: true,
    delegationUrl: "https://delegation.orchid.example/subscriptions",
    registrationUrl: "https://delegation.orchid.example/register",
  },
  userRegistration: {
    enabled: false,
    delegationUrl: "https://delegation.orchid.example/users",
    registrationUrl: "https://delegation.orchid.example/signup",
  },
};

export const VALIDATION_KEY: PortalSettingValidationKeyContract = {
  validationKey: "secret-validation-key",
};
