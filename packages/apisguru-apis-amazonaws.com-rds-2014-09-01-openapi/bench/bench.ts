/**
 * Deterministic micro-benchmark for the RDS SDK and MCP dispatch paths.
 *
 * Every iteration performs one real SDK call (parameter validation, URL
 * building, header construction, response parsing) and one real MCP tool
 * dispatch (Zod validation plus handler invocation) against an in-memory fetch
 * that returns a fixed XML payload. Prints `{"opsPerSec": N, "iterations": M}`.
 */
import { RdsClient } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const ITERATIONS = 10_000;

const XML =
  "<DescribeDBInstancesResponse><DescribeDBInstancesResult><DBInstances>" +
  "<DBInstance><DBInstanceIdentifier>db-1</DBInstanceIdentifier></DBInstance>" +
  "</DBInstances></DescribeDBInstancesResult></DescribeDBInstancesResponse>";

const fetchImpl = async (): Promise<Response> =>
  new Response(XML, { status: 200, headers: { "Content-Type": "text/xml" } });

const client = new RdsClient({
  region: "us-east-1",
  fetch: fetchImpl as typeof globalThis.fetch,
  maxRetries: 0,
  timeoutMs: 1000,
});

const tool = MCP_TOOLS.find((entry) => entry.name === "GET_DescribeDBInstances");
if (tool === undefined) {
  throw new Error("GET_DescribeDBInstances tool is missing");
}

const started = performance.now();
let checksum = 0;
for (let index = 0; index < ITERATIONS; index += 1) {
  const sdkResult = await client.describeDBInstances({ MaxRecords: 20, Marker: `m-${index}` });
  const mcpResult = (await tool.handler({ MaxRecords: 20, Marker: `m-${index}` }, client)) as {
    status: number;
    text: string;
  };
  checksum += sdkResult.status + mcpResult.status + mcpResult.text.length;
}
const elapsedMs = performance.now() - started;

if (checksum === 0) {
  throw new Error("benchmark produced no observable work");
}

const opsPerSec = Math.round((ITERATIONS * 2 * 1000) / elapsedMs);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
