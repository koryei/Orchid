import type { LocationCapabilities } from "../src/client";

export const SUB_ID = "00000000-1111-2222-3333-444444444444";
export const LOCATION = "northeurope";
export const API_VERSION = "2017-10-01-preview";

export const CAPABILITIES_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Sql/locations/${LOCATION}/capabilities`;

export const LOCATION_CAPABILITIES: LocationCapabilities = {
  name: "North Europe",
  status: "Available",
  supportedServerVersions: [
    {
      name: "12.0",
      status: "Default",
      supportedEditions: [
        {
          name: "Standard",
          status: "Default",
          zoneRedundant: false,
          supportedServiceLevelObjectives: [
            {
              id: "f1173c43-91bd-4aaa-973c-54e79e15235b",
              name: "S0",
              status: "Default",
              sku: { capacity: 10, name: "Standard", tier: "Standard" },
              supportedLicenseTypes: [],
              supportedMaxSizes: [
                {
                  maxValue: { limit: 250, unit: "Gigabytes" },
                  minValue: { limit: 250, unit: "Gigabytes" },
                  scaleSize: { limit: 0, unit: "Gigabytes" },
                  status: "Default",
                },
              ],
            },
          ],
        },
      ],
      supportedElasticPoolEditions: [
        {
          name: "Standard",
          status: "Default",
          zoneRedundant: false,
          supportedElasticPoolPerformanceLevels: [
            {
              includedMaxSize: { limit: 50, unit: "Gigabytes" },
              maxDatabaseCount: 100,
              sku: { capacity: 50, name: "StandardPool", tier: "Standard" },
              status: "Available",
              supportedLicenseTypes: [],
            },
          ],
        },
      ],
    },
  ],
  supportedManagedInstanceVersions: [
    {
      name: "12.0",
      status: "Default",
      supportedEditions: [
        {
          name: "GeneralPurpose",
          status: "Default",
          supportedFamilies: [
            {
              name: "Gen4",
              sku: "GP_Gen4",
              status: "Default",
              supportedStorageSizes: [
                {
                  maxValue: { limit: 8, unit: "Terabytes" },
                  minValue: { limit: 32, unit: "Gigabytes" },
                  scaleSize: { limit: 32, unit: "Gigabytes" },
                  status: "Default",
                },
              ],
              supportedVcoresValues: [
                { name: "8", status: "Available", value: 8 },
                { name: "16", status: "Default", value: 16 },
              ],
            },
          ],
        },
      ],
    },
  ],
};
