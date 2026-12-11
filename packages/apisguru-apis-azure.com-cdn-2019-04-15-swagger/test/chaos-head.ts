import type { Endpoint, Profile } from "../src/client";
import { ENDPOINT_NAME, ENDPOINT_PATH, PROFILE_NAME, PROFILE_PATH } from "./fixtures";

/** Typed profile payload returned by the chaos mock. */
export const PROFILE_PAYLOAD: Profile = {
  id: PROFILE_PATH,
  name: PROFILE_NAME,
  type: "Microsoft.Cdn/profiles",
  location: "WestCentralUs",
  sku: { name: "Standard_Verizon" },
  properties: { provisioningState: "Succeeded", resourceState: "Active" },
};

/** Typed endpoint payload returned by the chaos mock. */
export const ENDPOINT_PAYLOAD: Endpoint = {
  id: ENDPOINT_PATH,
  name: ENDPOINT_NAME,
  type: "Microsoft.Cdn/profiles/endpoints",
  location: "CentralUs",
  properties: {
    hostName: `${ENDPOINT_NAME}.azureedge.net`,
    origins: [{ name: "orchid-origin", properties: { hostName: "www.example.test" } }],
    provisioningState: "Succeeded",
    resourceState: "Running",
  },
};
