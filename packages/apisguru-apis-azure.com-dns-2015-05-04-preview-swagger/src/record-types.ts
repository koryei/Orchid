/** The DNS record types supported by the API, in OpenAPI enum order. */
export const RECORD_TYPES = [
  "A",
  "AAAA",
  "CNAME",
  "MX",
  "NS",
  "PTR",
  "SOA",
  "SRV",
  "TXT",
] as const;

/** The DNS record types supported by the API. */
export type RecordType = (typeof RECORD_TYPES)[number];
