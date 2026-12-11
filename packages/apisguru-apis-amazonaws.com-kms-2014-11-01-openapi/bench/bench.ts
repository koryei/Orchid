/**
 * Deterministic micro-benchmark for the KMS SDK and MCP dispatch layers.
 *
 * Every iteration performs one real SDK dispatch (URL build, header
 * validation, payload hardening, JSON encoding and response decoding) against
 * an in-process mock that answers with a fixed KMS JSON payload, and every
 * fifth iteration additionally runs one MCP tool call through its Zod schema
 * and handler. The last printed line is the metrics JSON.
 */
import { KmsClient } from "../src/client";
import { callTool } from "../src/mcp";

const ITERATIONS = 20_000;
const WARMUP = 2_000;
const KEY_ARN = "arn:aws:kms:us-east-2:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab";

const BODY = JSON.stringify({
  KeyMetadata: { KeyId: "1234abcd-12ab-34cd-56ef-1234567890ab", KeyState: "Enabled" },
  Plaintext: "cGxhaW4=",
  CiphertextBlob: "Y2lwaGVy",
});

const mockFetch = (async (): Promise<Response> =>
  new Response(BODY, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

const client = new KmsClient({ fetch: mockFetch, maxRetries: 0 });

async function dispatch(): Promise<void> {
  await client.describeKey({ KeyId: KEY_ARN });
}

async function mcpDispatch(): Promise<void> {
  await callTool("DescribeKey", { keyId: KEY_ARN }, client);
}

async function run(count: number): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await dispatch();
    if (i % 5 === 0) {
      await mcpDispatch();
    }
  }
}

async function main(): Promise<void> {
  await run(WARMUP);
  const started = performance.now();
  await run(ITERATIONS);
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
