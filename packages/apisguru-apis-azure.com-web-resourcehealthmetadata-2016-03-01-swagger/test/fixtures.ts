import type {
  ResourceHealthMetadata,
  ResourceHealthMetadataCollection,
} from "../src/client";

export const SUB_ID = "4adb32ad-8327-4cbb-b775-b84b4465bb38";
export const RESOURCE_GROUP = "Default-Web-NorthCentralUS";
export const SITE_NAME = "newsiteinnewASE-NCUS";
export const SLOT = "Production";

export const SITE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/sites/${SITE_NAME}`;
export const SLOT_PATH = `${SITE_PATH}/slots/${SLOT}`;

export const METADATA: ResourceHealthMetadata = {
  id: `${SITE_PATH}/resourceHealthMetadata/default`,
  name: "default",
  type: "Microsoft.Web/sites/resourceHealthMetadata",
  properties: {
    category: "Shared",
    signalAvailability: true,
  },
};

export const METADATA_LIST: ResourceHealthMetadataCollection = {
  nextLink: "",
  value: [METADATA],
};
