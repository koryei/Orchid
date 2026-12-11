/**
 * Deterministic micro-benchmark of the SDK hot path: URL resolution and form
 * encoding for a typical Bundles request. Prints one JSON line.
 */
import { buildUrl, encodeForm } from "../src/client";

const BASE = "https://numbers.twilio.com";
const PATH = "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}";
const PATH_PARAMS = { BundleSid: "BU00000000000000000000000000000001", Sid: "BV00000000000000000000000000000001" };
const QUERY = { PageSize: 50, Page: 0, Status: "draft" };
const FORM = { FriendlyName: "EU", Email: "ops@example.com", EndUserType: "business" };

/** One unit of work: resolve the URL and encode the form body. */
function iteration(): string {
  return `${buildUrl(BASE, PATH, PATH_PARAMS, QUERY)}|${encodeForm(FORM)}`;
}

const WARMUP = 2_000;
for (let i = 0; i < WARMUP; i++) {
  iteration();
}

const iterations = 20_000;
const started = performance.now();
for (let i = 0; i < iterations; i++) {
  iteration();
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
