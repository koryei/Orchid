/**
 * Coverage for every generated MCP tool schema and its SDK dispatch.
 *
 * The catalogue is built from the route table, so these tests assert the
 * properties that must hold for all 25 tools at once (strictness, required path
 * parameters, error envelopes) and then pin a few operations that the other
 * suites never touch.
 */
import { describe, expect, test } from "bun:test";
import { CertificatesClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { minimalInput, shapeOf } from "./helpers";

interface Recorded {
  url: string;
  method: string;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function toolNamed(name: string) {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`${name} tool missing`);
  }
  return tool;
}

describe("generated tool catalogue", () => {
  test("every tool with a templated path requires its path parameters", () => {
    const templated = MCP_TOOLS.filter((tool) => tool.path.includes("{"));
    expect(templated.length).toBeGreaterThan(0);
    for (const tool of templated) {
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("every tool rejects unknown keys and non-object input", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse("nope").success).toBe(false);
      expect(tool.inputSchema.safeParse(null).success).toBe(false);
    }
  });

  test("every minimal input is accepted by its own schema", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse(minimalInput(tool.name, tool.inputSchema));
      expect(parsed.success).toBe(true);
    }
  });

  test("every tool name matches its operation id and is unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.name).toBe(tool.operationId);
      expect(tool.description).toContain(`${tool.method} ${tool.path}`);
    }
  });

  test(
    "every tool reports an upstream failure as a redacted error result",
    async () => {
      const server = createMcpServer(
        new CertificatesClient({
          fetch: async () => json({ code: "UNAUTHORIZED", message: "denied for sso-key a:b" }, 401),
          maxRetries: 0,
          baseDelayMs: 0,
        })
      );
      for (const tool of MCP_TOOLS) {
        const result = await tool.handler(minimalInput(tool.name, tool.inputSchema));
        expect(result.isError).toBe(true);
        expect(result.content[0]?.text).toContain("401");
        expect(result.content[0]?.text).not.toContain("a:b");
      }
      expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    },
    30_000
  );
});

describe("specific tool dispatch", () => {
  test("certificate_callback_replace requires the callback url", async () => {
    const schema = toolNamed("certificate_callback_replace").inputSchema;
    expect(schema.safeParse({ certificateId: "cert-1" }).success).toBe(false);
    expect(schema.safeParse({ certificateId: "cert-1", callbackUrl: "https://hook.test/cb" }).success).toBe(true);
  });

  test("certificate_siteseal_get validates the theme enum and forwards locale", async () => {
    const { fetch, calls } = mockFetch(() => json({ html: "<seal/>" }));
    const tools = createMcpTools(new CertificatesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_siteseal_get");
    if (!tool) {
      throw new Error("certificate_siteseal_get tool missing");
    }
    expect(tool.inputSchema.safeParse({ certificateId: "c", theme: "BLUE" }).success).toBe(false);
    const result = await tool.handler({ certificateId: "cert-1", theme: "DARK", locale: "de" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/certificates/cert-1/siteSeal");
    expect(url.searchParams.get("theme")).toBe("DARK");
    expect(url.searchParams.get("locale")).toBe("de");
  });

  test("certificate_get_entitlement forwards latest as a boolean query", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const tools = createMcpTools(new CertificatesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_get_entitlement");
    if (!tool) {
      throw new Error("certificate_get_entitlement tool missing");
    }
    expect(tool.inputSchema.safeParse({ entitlementId: "e", latest: "yes" }).success).toBe(false);
    await tool.handler({ entitlementId: "ent-1", latest: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("entitlementId")).toBe("ent-1");
    expect(url.searchParams.get("latest")).toBe("true");
  });

  test("certificate_download_entitlement hits the download route", async () => {
    const { fetch, calls } = mockFetch(() => json({ serialNumber: "1", pems: { certificate: "pem" } }));
    const tools = createMcpTools(new CertificatesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_download_entitlement");
    if (!tool) {
      throw new Error("certificate_download_entitlement tool missing");
    }
    const result = await tool.handler({ entitlementId: "ent-1" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.ote-godaddy.com/v2/certificates/download?entitlementId=ent-1");
  });

  test("getDomainDetailsByDomain encodes all three path identifiers", async () => {
    const { fetch, calls } = mockFetch(() => json({ domain: "example.test", domainEntityId: 1 }));
    const tools = createMcpTools(new CertificatesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "getDomainDetailsByDomain");
    if (!tool) {
      throw new Error("getDomainDetailsByDomain tool missing");
    }
    await tool.handler({ customerId: "cust-1", certificateId: "cert-1", domain: "example.test" });
    expect(calls[0]?.url).toBe(
      "https://api.ote-godaddy.com/v2/customers/cust-1/certificates/cert-1/domainVerifications/example.test"
    );
  });

  test("certificate_revoke rejects an unknown reason and posts the body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new CertificatesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_revoke");
    if (!tool) {
      throw new Error("certificate_revoke tool missing");
    }
    expect(tool.inputSchema.safeParse({ certificateId: "c", body: { reason: "BECAUSE" } }).success).toBe(false);
    const result = await tool.handler({ certificateId: "cert-1", body: { reason: "SUPERSEDED" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ reason: "SUPERSEDED" });
  });

  test("certificate_validate posts the order with the market header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new CertificatesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_validate");
    if (!tool) {
      throw new Error("certificate_validate tool missing");
    }
    const contact = { nameFirst: "Ada", nameLast: "Lovelace", email: "ada@example.test", phone: "+1 555 0100" };
    const result = await tool.handler({
      body: { csr: "csr", productType: "OV_SSL", period: 2, contact },
      marketId: "en-US",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.ote-godaddy.com/v1/certificates/validate");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ productType: "OV_SSL", period: 2 });
  });

  test("the shape helper exposes exactly the declared input fields", () => {
    const tool = toolNamed("getDomainDetailsByDomain");
    expect(Object.keys(shapeOf(tool.inputSchema)).sort()).toEqual(["certificateId", "customerId", "domain"]);
  });
});
