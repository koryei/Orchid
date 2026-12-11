import type { EndpointRow } from "../types";

/**
 * Ad client, ad unit, custom channel, URL channel, alert, metadata, payment,
 * report and saved ad style operations addressed without an account prefix.
 */
export const ENDPOINT_ROWS_PART_2: readonly EndpointRow[] = [
  ["GET", "/adclients", "adsense.adclients.list"],
  ["GET", "/adclients/{adClientId}/adunits", "adsense.adunits.list"],
  ["GET", "/adclients/{adClientId}/adunits/{adUnitId}", "adsense.adunits.get"],
  ["GET", "/adclients/{adClientId}/adunits/{adUnitId}/adcode", "adsense.adunits.getAdCode"],
  ["GET", "/adclients/{adClientId}/adunits/{adUnitId}/customchannels", "adsense.adunits.customchannels.list"],
  ["GET", "/adclients/{adClientId}/customchannels", "adsense.customchannels.list"],
  ["GET", "/adclients/{adClientId}/customchannels/{customChannelId}", "adsense.customchannels.get"],
  ["GET", "/adclients/{adClientId}/customchannels/{customChannelId}/adunits", "adsense.customchannels.adunits.list"],
  ["GET", "/adclients/{adClientId}/urlchannels", "adsense.urlchannels.list"],
  ["GET", "/alerts", "adsense.alerts.list"],
  ["DELETE", "/alerts/{alertId}", "adsense.alerts.delete"],
  ["GET", "/metadata/dimensions", "adsense.metadata.dimensions.list"],
  ["GET", "/metadata/metrics", "adsense.metadata.metrics.list"],
  ["GET", "/payments", "adsense.payments.list"],
  ["GET", "/reports", "adsense.reports.generate"],
  ["GET", "/reports/saved", "adsense.reports.saved.list"],
  ["GET", "/reports/{savedReportId}", "adsense.reports.saved.generate"],
  ["GET", "/savedadstyles", "adsense.savedadstyles.list"],
  ["GET", "/savedadstyles/{savedAdStyleId}", "adsense.savedadstyles.get"],
];
