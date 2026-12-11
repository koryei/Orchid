import { r, type EndpointRow } from "./row";

/** Marketplace, Wireless and remaining Sync resources. */
export const PART_2: readonly EndpointRow[] = [
  r("GET", "/marketplace/AvailableAddOns", "ListMarketplaceAvailableAddOn"),
  r("GET", "/marketplace/AvailableAddOns/{AvailableAddOnSid}/Extensions", "ListMarketplaceAvailableAddOnExtension"),
  r("GET", "/marketplace/AvailableAddOns/{AvailableAddOnSid}/Extensions/{Sid}", "FetchMarketplaceAvailableAddOnExtension"),
  r("GET", "/marketplace/AvailableAddOns/{Sid}", "FetchMarketplaceAvailableAddOn"),
  r("GET", "/marketplace/InstalledAddOns", "ListMarketplaceInstalledAddOn"),
  r("POST", "/marketplace/InstalledAddOns", "CreateMarketplaceInstalledAddOn"),
  r("GET", "/marketplace/InstalledAddOns/{InstalledAddOnSid}/Extensions", "ListMarketplaceInstalledAddOnExtension"),
  r("GET", "/marketplace/InstalledAddOns/{InstalledAddOnSid}/Extensions/{Sid}", "FetchMarketplaceInstalledAddOnExtension"),
  r("POST", "/marketplace/InstalledAddOns/{InstalledAddOnSid}/Extensions/{Sid}", "UpdateMarketplaceInstalledAddOnExtension"),
  r("DELETE", "/marketplace/InstalledAddOns/{Sid}", "DeleteMarketplaceInstalledAddOn"),
  r("GET", "/marketplace/InstalledAddOns/{Sid}", "FetchMarketplaceInstalledAddOn"),
  r("POST", "/marketplace/InstalledAddOns/{Sid}", "UpdateMarketplaceInstalledAddOn"),
  r("GET", "/wireless/Commands", "ListWirelessCommand"),
  r("POST", "/wireless/Commands", "CreateWirelessCommand"),
  r("GET", "/wireless/Commands/{Sid}", "FetchWirelessCommand"),
  r("GET", "/wireless/RatePlans", "ListWirelessRatePlan"),
  r("POST", "/wireless/RatePlans", "CreateWirelessRatePlan"),
  r("DELETE", "/wireless/RatePlans/{Sid}", "DeleteWirelessRatePlan"),
  r("GET", "/wireless/RatePlans/{Sid}", "FetchWirelessRatePlan"),
  r("POST", "/wireless/RatePlans/{Sid}", "UpdateWirelessRatePlan"),
  r("GET", "/wireless/Sims", "ListWirelessSim"),
  r("GET", "/wireless/Sims/{Sid}", "FetchWirelessSim"),
  r("POST", "/wireless/Sims/{Sid}", "UpdateWirelessSim"),
  r("GET", "/wireless/Sims/{SimSid}/Usage", "FetchWirelessUsage"),
];
