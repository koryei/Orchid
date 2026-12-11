/**
 * Deterministic micro-benchmark for the Certificates SDK and MCP dispatch.
 *
 * Every iteration performs one real SDK request pipeline (URL building, path
 * and query validation, header hardening, JSON serialization and response
 * parsing) and every other iteration also dispatches an MCP tool handler.
 * The last printed line is JSON: {"opsPerSec": N, "iterations": M}.
 */
import { CertificatesClient, type CertificateCreate, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;

const contact = { nameFirst: "Ada", nameLast: "Lovelace", email: "ada@example.test", phone: "+1 555 0100" };
const order: CertificateCreate = {
  csr: "-----BEGIN CERTIFICATE REQUEST-----",
  productType: "DV_SSL",
  period: 1,
  contact,
};

const payload = JSON.stringify({
  certificateId: "cert-1",
  status: "ISSUED",
  certificates: [],
  pagination: { total: 0 },
});

const fetchImpl: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new CertificatesClient({ baseUrl: "http://127.0.0.1:1", fetch: fetchImpl, maxRetries: 0 });
const tools = createMcpTools(client);
const getTool = tools.find((tool) => tool.name === "certificate_get");
const listTool = tools.find((tool) => tool.name === "getCustomerCertificatesByCustomerId");
if (!getTool || !listTool) {
  throw new Error("required MCP tools missing");
}

const sdkDispatches: Array<() => Promise<unknown>> = [
  () => client.certificateGet("cert-1"),
  () => client.getCustomerCertificatesByCustomerId("cust-1", { limit: 25, offset: 0 }),
  () => client.certificateCreate(order),
  () => client.certificateSitesealGet("cert-1", { theme: "LIGHT", locale: "en" }),
  () => client.getDomainDetailsByDomain("cust-1", "cert-1", "example.test"),
];

const mcpDispatches: Array<() => Promise<unknown>> = [
  () => getTool.handler({ certificateId: "cert-1" }),
  () => listTool.handler({ customerId: "cust-1", limit: 25 }),
];

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  const sdk = sdkDispatches[i % sdkDispatches.length];
  if (sdk) {
    await sdk();
  }
  if (i % 2 === 0) {
    const mcp = mcpDispatches[(i / 2) % mcpDispatches.length];
    if (mcp) {
      await mcp();
    }
  }
}
const elapsedMs = performance.now() - started;
const dispatches = ITERATIONS + Math.ceil(ITERATIONS / 2);
const opsPerSec = Math.round((dispatches / Math.max(elapsedMs, 1)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
