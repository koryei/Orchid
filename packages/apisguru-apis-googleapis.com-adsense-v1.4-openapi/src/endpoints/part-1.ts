import type { EndpointRow } from "../types";

/**
 * Accounts, ad clients, ad units, alerts, payments, reports and saved ad styles
 * scoped to an account, taken from the AdSense Management API v1.4 discovery document.
 */
export const ENDPOINT_ROWS_PART_1: readonly EndpointRow[] = [
  ["GET", "/accounts", "adsense.accounts.list"],
  ["GET", "/accounts/{accountId}", "adsense.accounts.get"],
  ["GET", "/accounts/{accountId}/adclients", "adsense.accounts.adclients.list"],
  ["GET", "/accounts/{accountId}/adclients/{adClientId}/adcode", "adsense.accounts.adclients.getAdCode"],
  ["GET", "/accounts/{accountId}/adclients/{adClientId}/adunits", "adsense.accounts.adunits.list"],
  ["GET", "/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}", "adsense.accounts.adunits.get"],
  ["GET", "/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}/adcode", "adsense.accounts.adunits.getAdCode"],
  [
    "GET",
    "/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}/customchannels",
    "adsense.accounts.adunits.customchannels.list",
  ],
  ["GET", "/accounts/{accountId}/adclients/{adClientId}/customchannels", "adsense.accounts.customchannels.list"],
  [
    "GET",
    "/accounts/{accountId}/adclients/{adClientId}/customchannels/{customChannelId}",
    "adsense.accounts.customchannels.get",
  ],
  [
    "GET",
    "/accounts/{accountId}/adclients/{adClientId}/customchannels/{customChannelId}/adunits",
    "adsense.accounts.customchannels.adunits.list",
  ],
  ["GET", "/accounts/{accountId}/adclients/{adClientId}/urlchannels", "adsense.accounts.urlchannels.list"],
  ["GET", "/accounts/{accountId}/alerts", "adsense.accounts.alerts.list"],
  ["DELETE", "/accounts/{accountId}/alerts/{alertId}", "adsense.accounts.alerts.delete"],
  ["GET", "/accounts/{accountId}/payments", "adsense.accounts.payments.list"],
  ["GET", "/accounts/{accountId}/reports", "adsense.accounts.reports.generate"],
  ["GET", "/accounts/{accountId}/reports/saved", "adsense.accounts.reports.saved.list"],
  ["GET", "/accounts/{accountId}/reports/{savedReportId}", "adsense.accounts.reports.saved.generate"],
  ["GET", "/accounts/{accountId}/savedadstyles", "adsense.accounts.savedadstyles.list"],
  ["GET", "/accounts/{accountId}/savedadstyles/{savedAdStyleId}", "adsense.accounts.savedadstyles.get"],
];
