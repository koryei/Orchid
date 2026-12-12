/**
 * Dispatch benchmark: drives real SDK calls and MCP tool handlers against an
 * in-process fetch stub and prints the measured throughput as JSON.
 */
import { PowerToolsClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

/** Default number of benchmark iterations (each iteration runs 8 dispatches). */
export const ITERATIONS = 10_000;

function makeFetch(): FetchLike {
  let counter = 0;
  return async (input, init) => {
    counter += 1;
    const url = new URL(input instanceof Request ? input.url : String(input));
    const path = url.pathname;
    if (init?.body instanceof FormData) {
      return new Response(new Uint8Array([1, 2, 3, counter & 255]), { status: 200 });
    }
    if (path.endsWith("/SplitString")) {
      return new Response(JSON.stringify({ data: ["a", "b"] }), { status: 200 });
    }
    if (path.endsWith("/GenerateQRCode")) {
      return new Response(new Uint8Array([137, 80, 78, 71]), { status: 200 });
    }
    return new Response(JSON.stringify({ result: counter }), { status: 200 });
  };
}

/** Benchmark metrics printed as JSON on the last line of stdout. */
export interface BenchMetrics {
  readonly opsPerSec: number;
  readonly iterations: number;
}

/** Run `iterations` rounds of eight SDK/MCP dispatches and measure throughput. */
export async function runBench(iterations: number = ITERATIONS): Promise<BenchMetrics> {
  const client = new PowerToolsClient({ fetch: makeFetch(), clientId: "bench", maxRetries: 0 });
  const tools = createMcpTools(client);
  const server = createMcpServer(client);
  const sumTool = tools.find((entry) => entry.name === "calculate_sum");
  const caseTool = tools.find((entry) => entry.name === "convert_case");
  const splitTool = tools.find((entry) => entry.name === "split_string");
  if (sumTool === undefined || caseTool === undefined || splitTool === undefined) {
    throw new Error("benchmark tools missing");
  }

  const start = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    await client.calculateSum({ decimals: 2, input: [index, index + 1, index + 2] });
    await client.convertCase({ alphacase: "Upper", input: `row-${index}` });
    await client.flipImage({ file: "bytes", orientation: index % 2 === 0 ? "Vertical" : "Horizontal" });
    await sumTool.handler({ decimals: 2, input: [index, 1] });
    await caseTool.handler({ alphacase: "Lower", input: `ROW-${index}` });
    await splitTool.handler({ input: "a,b", characters: "," });
    await server.callTool("calculate_sum", { decimals: 0, input: [index, 1] });
    await client.generateQrCode({ input: String(index), payload: "Plain Text (string)" });
  }
  const elapsedMs = performance.now() - start;
  const dispatches = iterations * 8;
  return { opsPerSec: Math.round((dispatches / elapsedMs) * 1000), iterations: dispatches };
}

if (import.meta.main) {
  console.log(JSON.stringify(await runBench()));
}
