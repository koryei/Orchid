import type { EndpointRow } from "./types";

/** Stream, StreamMessage and Service-instance operations of the Sync API. */
export const PART_2: readonly EndpointRow[] = [
  ["GET", "/v1/Services/{ServiceSid}/Streams", "ListSyncStream"],
  ["POST", "/v1/Services/{ServiceSid}/Streams", "CreateSyncStream"],
  ["DELETE", "/v1/Services/{ServiceSid}/Streams/{Sid}", "DeleteSyncStream"],
  ["GET", "/v1/Services/{ServiceSid}/Streams/{Sid}", "FetchSyncStream"],
  ["POST", "/v1/Services/{ServiceSid}/Streams/{Sid}", "UpdateSyncStream"],
  ["POST", "/v1/Services/{ServiceSid}/Streams/{StreamSid}/Messages", "CreateStreamMessage"],
  ["DELETE", "/v1/Services/{Sid}", "DeleteService"],
  ["GET", "/v1/Services/{Sid}", "FetchService"],
  ["POST", "/v1/Services/{Sid}", "UpdateService"],
];
