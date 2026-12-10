import type {
  BillingMeterCollection,
  DeploymentLocations,
  GeoRegionCollection,
  IdentifierCollection,
  PremierAddOnOfferCollection,
  PublishingUser,
  ResourceNameAvailability,
  SkuInfos,
  SourceControl,
  SourceControlCollection,
  ValidateResponse,
  VnetValidationFailureDetails,
} from "../src/client";

export const SUB_ID = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
export const RG = "TestRG";
export const SOURCE_CONTROL_TYPE = "GitHub";
export const API_VERSION = "2019-08-01";

export const SUB_BASE = `/subscriptions/${SUB_ID}/providers/Microsoft.Web`;
export const RG_BASE = `/subscriptions/${SUB_ID}/resourceGroups/${RG}`;
export const PUBLISHING_USER_PATH = "/providers/Microsoft.Web/publishingUsers/web";
export const SOURCE_CONTROLS_PATH = "/providers/Microsoft.Web/sourcecontrols";
export const SOURCE_CONTROL_PATH = `${SOURCE_CONTROLS_PATH}/${SOURCE_CONTROL_TYPE}`;

export const PUBLISHING_USER: PublishingUser = {
  id: PUBLISHING_USER_PATH,
  kind: "user",
  name: "web",
  type: "Microsoft.Web/publishingUsers",
  properties: {
    publishingUserName: "user@example.com",
    scmUri: "https://example.scm.azurewebsites.net",
  },
};

export const SOURCE_CONTROL: SourceControl = {
  id: SOURCE_CONTROL_PATH,
  name: SOURCE_CONTROL_TYPE,
  type: "Microsoft.Web/sourcecontrols",
  properties: { token: "oauth-token", expirationTime: "2024-01-01T00:00:00Z" },
};

export const SOURCE_CONTROLS: SourceControlCollection = {
  value: [SOURCE_CONTROL],
};

export const BILLING_METERS: BillingMeterCollection = {
  value: [
    {
      name: "Standard",
      properties: { billingLocation: "West US", friendlyName: "Standard", meterId: "meter-1", osType: "Windows" },
    },
  ],
};

export const NAME_AVAILABILITY: ResourceNameAvailability = {
  nameAvailable: false,
  message: "Name is already taken.",
  reason: "AlreadyExists",
};

export const DEPLOYMENT_LOCATIONS: DeploymentLocations = {
  hostingEnvironmentDeploymentInfos: [{ location: "West US", name: "ase-1" }],
  locations: [{ name: "West US", properties: { displayName: "West US" } }],
};

export const GEO_REGIONS: GeoRegionCollection = {
  value: [{ name: "West US", properties: { description: "West US", displayName: "West US" } }],
};

export const HOST_NAME_IDENTIFIERS: IdentifierCollection = {
  value: [{ name: "app1", properties: { id: "/subscriptions/x/sites/app1" } }],
};

export const PREMIER_ADD_ON_OFFERS: PremierAddOnOfferCollection = {
  value: [{ name: "offer-1", properties: { product: "prod", vendor: "vendor" } }],
};

export const SKUS: SkuInfos = {
  resourceType: "sites",
  skus: [{ name: "S1", tier: "Standard", size: "S1", locations: ["West US"] }],
};

export const VNET_VALIDATION: VnetValidationFailureDetails = {
  name: "vnet-result",
  properties: { failed: false, failedTests: [] },
};

export const VALIDATE_RESPONSE: ValidateResponse = {
  status: "Success",
  error: { code: "", message: "" },
};

export const MOVE_BODY = {
  resources: ["/subscriptions/x/resourceGroups/a/providers/Microsoft.Web/sites/app1"],
  targetResourceGroup: "TargetRG",
} as const;

export const VALIDATE_BODY = {
  name: "app1",
  type: "Site" as const,
  location: "West US",
  properties: { capacity: 1, skuName: "S1" },
};
