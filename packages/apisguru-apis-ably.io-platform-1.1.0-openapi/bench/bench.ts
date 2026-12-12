/**
 * Throughput benchmark for the URL hot path.
 *
 * Measures how many request-URL building operations per second the SDK
 * sustains: parameterised path resolution, query assembly and the cached
 * route lookup that every SDK call goes through. Prints one JSON line:
 * {"opsPerSec": N, "iterations": M}.
 */

import { __probe } from "../src/url.js";

const ITERATIONS = 20_000;
const ROOT = "https://rest.ably.io";
const TEMPLATE = "/channels/{channel_id}/messages";
const PARAMS: Record<string, string> = { channel_id: "channel-42" };
const QUERY = { limit: 100, direction: "backwards", start: "2026-12-09T00:00:00Z" };

const compileRoute = __probe.compileRoute;
const encodePathSegment = __probe.encodePathSegment;
const appendQuery = __probe.appendQuery;

// Warm the caches the way a live client would be warmed by its first calls.
compileRoute(ROOT, TEMPLATE);
const BASE = `${ROOT}/channels/warm-up/messages?limit=1`;

function resolveUrl(): string {
  const route = compileRoute(ROOT, TEMPLATE);
  let href = route.head;
  const keys = route.keys;
  const tails = route.tails;
  for (let i = 0; i < keys.length; i++) {
    href = href + encodePathSegment(PARAMS[keys[i] ?? ""] ?? "") + (tails[i] ?? "");
  }
  return appendQuery(href, QUERY);
}

function measure(run: () => unknown): number {
  let sink: unknown;
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i++) sink = run();
  const elapsed = performance.now() - started;
  if (sink === undefined) throw new Error("benchmark produced no result");
  return Math.round((ITERATIONS / elapsed) * 1000);
}

const routeLookup = measure(() => compileRoute(ROOT, TEMPLATE));
const pathEncode = measure(() => encodePathSegment("channel-42"));
const queryAssembly = measure(() => appendQuery(BASE, QUERY));
const urlResolve = measure(resolveUrl);

// The composite op is the number that matters: one full URL build per call.
const opsPerSec = urlResolve;

if (routeLookup <= 0 || pathEncode <= 0 || queryAssembly <= 0 || urlResolve <= 0) {
  throw new Error("benchmark measured a non-positive rate");
}

console.log(
  JSON.stringify({
    opsPerSec,
    iterations: ITERATIONS,
    breakdown: { routeLookup, pathEncode, queryAssembly, urlResolve },
  })
);
