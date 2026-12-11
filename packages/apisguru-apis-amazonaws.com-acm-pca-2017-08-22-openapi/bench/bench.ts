/**
 * Deterministic micro-benchmark over real SDK and MCP dispatch paths.
 *
 * Every iteration performs a full client request (URL resolution, payload
 * sanitising, header construction, fetch, body parsing) against an in-process
 * fetch stub, alternating between the SDK method and the MCP tool handler.
 * The last stdout line is the machine-readable result.
 */
import { AcmPcaClient } from "../src/client";
import { callTool } from "../src/mcp";

const CA_ARN =
  "arn:aws:acm-pca:us-east-1:123456789012:certificate-authority/12345678-1234-1234-1234-123456789012";
const ITERATIONS = 10_000;
const WARMUP = 200;

function stubFetch(): typeof globalThis.fetch {
  const body = JSON.stringify({ Tags: [{ Key: "env", Value: "bench" }], NextToken: "next" });
  const impl = async (): Promise<Response> =>
    new Response(body, {
      status: 200,
      headers: { "Content-Type": "application/x-amz-json-1.1" },
    });
  return impl as typeof globalThis.fetch;
}

async function dispatch(client: AcmPcaClient, index: number): Promise<unknown> {
  if (index % 2 === 0) {
    return client.listTags({ CertificateAuthorityArn: CA_ARN, MaxResults: 10 });
  }
  return callTool("GetPolicy", { ResourceArn: CA_ARN }, client);
}

async function main(): Promise<void> {
  const client = new AcmPcaClient({ fetch: stubFetch(), maxRetries: 0 });

  for (let i = 0; i < WARMUP; i += 1) {
    await dispatch(client, i);
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const result = await dispatch(client, i);
    if (result === undefined) {
      throw new Error("dispatch returned nothing");
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

  console.log(`iterations: ${ITERATIONS} in ${elapsedMs.toFixed(1)}ms`);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
