/**
 * Micro-probe for the URL hot path: compares the memoized builder against a
 * raw `new URL` parse and a bare string join, so a regression in the memo or
 * in the template compiler is visible as a number instead of a hunch.
 *
 * Run with `bun bench/probe.ts`; it prints one JSON line of timings.
 */
import { buildUrl, resolveBase } from "../src/url";

const base = resolveBase("https://management.azure.com");
const template =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}/tags";
const params = {
  subscriptionId: "d18d258f-bdba-4de1-8b51-e79d6c181d5e",
  resourceGroupName: "orchid-rg",
  serviceName: "orchid-apim",
  apiId: "echo-api",
  operationId: "get-echo",
};
const query = { "api-version": "2018-01-01", $top: 10, $skip: 0, $filter: "name eq 'tag1'" };
const ITERATIONS = 200_000;

const href = buildUrl(base, template, params, query).href;
let sink = 0;

let started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  sink += buildUrl(base, template, params, query).pathname.length;
}
const memoMs = performance.now() - started;

started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  sink += new URL(href).pathname.length;
}
const parseMs = performance.now() - started;

started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  sink += href.length;
}
const joinMs = performance.now() - started;

console.log(JSON.stringify({ sink, iterations: ITERATIONS, memoMs, parseMs, joinMs }));
