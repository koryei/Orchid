import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "Sample-WestUSResourceGroup";
const SITE_NAME = "SampleApp";
const CATEGORY = "availability";
const DETECTOR = "runtimeavailability";
const SECRET = "super-secret-bearer-token-value";

function okFetch(): FetchLike {
  return async () => new Response(JSON.stringify({ value: [] }), { status: 200 });
}

function client(extra: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient {
  return new OrchidClient({
    fetch: okFetch(),
    subscriptionId: SUB_ID,
    resourceGroupName: RESOURCE_GROUP,
    ...extra,
  });
}

function tool(name: string) {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`missing tool ${name}`);
  }
  return found;
}

describe("red team: SSRF and origin override", () => {
  test("refuses a base URL that smuggles credentials or a foreign origin", () => {
    const spoofed = client({ baseUrl: "https://management.azure.com@evil.example" });
    expect(() => spoofed.buildUrl("/servers")).toThrow("Base URL must not embed credentials");

    const plain = client();
    expect(() => plain.buildUrl("//evil.example/steal")).toThrow("Unsafe path template");
    expect(() => plain.buildUrl("https://evil.example/steal")).toThrow("Unsafe path template");
    expect(plain.buildUrl("/servers").origin).toBe("https://management.azure.com");
  });
});

describe("red team: path traversal", () => {
  test("refuses dot segments, encoded slashes and separators in path parameters", () => {
    const c = client();
    const attacks = ["../other", "..%2Fother", "%2e%2e%2fother", "a/b", "a\\b", "a%5Cb", "x?y=1", "x#frag"];
    for (const attack of attacks) {
      expect(() => c.buildUrl("/x/{siteName}", { siteName: attack })).toThrow("Unsafe path parameter");
    }
    expect(c.buildUrl("/x/{siteName}", { siteName: "SampleApp" }).pathname).toBe("/x/SampleApp");
  });
});

describe("red team: prototype pollution", () => {
  test("refuses polluted query keys and never touches Object.prototype", () => {
    const c = client();
    const pollutedQuery = JSON.parse('{"__proto__":"evil","constructor":"evil","prototype":"evil"}') as Record<
      string,
      string
    >;
    expect(() => c.buildUrl("/x", {}, pollutedQuery)).toThrow("Unsafe query parameter name");
    expect(({} as Record<string, unknown>).evil).toBeUndefined();
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
  });

  test("refuses polluted path parameters and MCP payloads", async () => {
    const c = client();
    const pollutedParams = JSON.parse('{"__proto__":"evil"}') as Record<string, string>;
    expect(() => c.buildUrl("/x/{__proto__}", pollutedParams)).toThrow("Unsafe path parameter");

    const server = createMcpServer(c);
    const payload = JSON.parse(
      `{"subscriptionId":"${SUB_ID}","resourceGroupName":"${RESOURCE_GROUP}","siteName":"${SITE_NAME}","__proto__":{"polluted":true}}`
    ) as Record<string, unknown>;
    const result = await server.callTool("list_site_diagnostic_categories", payload);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("refuses CRLF in configured headers, query values and the bearer token", async () => {
    expect(() => client({ headers: { "X-Test": "a\r\nX-Injected: 1" } })).toThrow("Invalid CRLF sequence");
    expect(() => client({ headers: { "X-Bad\r\nName": "v" } })).toThrow("Invalid header name");

    const c = client();
    expect(() => c.buildUrl("/x", {}, { startTime: "2024-01-01\r\nX-Injected: 1" })).toThrow(
      "Invalid control character"
    );

    const injected = client({ accessToken: `${SECRET}\r\nX-Injected: 1`, maxRetries: 0 });
    const error = await injected.listSiteDiagnosticCategories({ siteName: SITE_NAME }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Invalid CRLF sequence in header value");
      expect(error.message.includes(SECRET)).toBe(false);
    }
  });
});

describe("red team: resource exhaustion in MCP schemas", () => {
  test("refuses oversized strings, deep nesting and giant arrays before parsing", async () => {
    const handler = tool("execute_site_detector").handler;
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      siteName: SITE_NAME,
      diagnosticCategory: CATEGORY,
      detectorName: DETECTOR,
    };
    const oversized = await handler({ ...base, timeGrain: `PT${"1".repeat(20_000)}H` });
    expect(oversized.isError).toBe(true);

    const hostileGrain = await handler({ ...base, timeGrain: `PT${"1".repeat(3_000)}X` });
    expect(hostileGrain.isError).toBe(true);

    let nested: Record<string, unknown> = { value: true };
    for (let i = 0; i < 20; i += 1) {
      nested = { child: nested };
    }
    const deep = await handler({ ...base, extra: nested });
    expect(deep.isError).toBe(true);

    const wide = await handler({ ...base, extra: new Array(5_000).fill("x") });
    expect(wide.isError).toBe(true);
  });

  test("refuses traversal payloads inside MCP name fields", async () => {
    const handler = tool("get_site_detector").handler;
    const result = await handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      siteName: "../../../etc",
      diagnosticCategory: CATEGORY,
      detectorName: DETECTOR,
    });
    expect(result.isError).toBe(true);
    if (result.content[0]) {
      expect(result.content[0].text.includes("etc")).toBe(false);
    }
  });
});

describe("red team: token leakage and refresh races", () => {
  test("never echoes the bearer token through error messages", async () => {
    const leakyFetch: FetchLike = async () => {
      throw new Error(`network failed while sending Bearer ${SECRET}`);
    };
    const c = client({ fetch: leakyFetch, accessToken: SECRET, maxRetries: 0 });
    const error = await c.listSiteDiagnosticCategories({ siteName: SITE_NAME }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(SECRET)).toBe(false);
    }

    const server = createMcpServer(c);
    const result = await server.callTool("list_site_diagnostic_categories", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      siteName: SITE_NAME,
    });
    expect(result.isError).toBe(true);
    if (result.content[0]) {
      expect(result.content[0].text.includes(SECRET)).toBe(false);
    }
  });

  test("collapses concurrent refreshes into a single token request", async () => {
    let refreshes = 0;
    const c = client({
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `${SECRET}-${refreshes}`;
      },
    });
    await Promise.all([
      c.listSiteDiagnosticCategories({ siteName: SITE_NAME }),
      c.listSiteDiagnosticCategories({ siteName: SITE_NAME }),
      c.listSiteDetectors({ siteName: SITE_NAME, diagnosticCategory: CATEGORY }),
      c.getSiteDetector({ siteName: SITE_NAME, diagnosticCategory: CATEGORY, detectorName: DETECTOR }),
      c.listSiteDetectorResponses({ siteName: SITE_NAME }),
    ]);
    expect(refreshes).toBe(1);
  });
});
