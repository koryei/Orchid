import { describe, expect, test } from "bun:test";
import { CloudFrontClient, SDK_ENDPOINTS, type EndpointSpec } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const BASE = "https://cloudfront.amazonaws.com";
const ARN = "arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response("<Ok/>", { status: 200 });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const PATH_VALUES: Record<string, string> = {
  Id: "E1",
  DistributionId: "E2",
  WebACLId: "E3",
};

function pathParams(endpoint: EndpointSpec): Record<string, string> {
  const out: Record<string, string> = {};
  for (const match of endpoint.path.matchAll(/\{(\w+)\}/g)) {
    out[match[1]!] = PATH_VALUES[match[1]!] ?? "v1";
  }
  return out;
}

/** Minimal valid MCP input for one endpoint, built from its path template. */
function validInput(endpoint: EndpointSpec): Record<string, unknown> {
  const input: Record<string, unknown> = { ...pathParams(endpoint) };
  if (endpoint.path.includes("tagging")) {
    input.Resource = ARN;
    if (endpoint.method === "POST") {
      input.Operation = endpoint.path.includes("Untag") ? "Untag" : "Tag";
      input.body = "<Tags/>";
    }
  }
  if (endpoint.method === "POST" || endpoint.method === "PUT") {
    input.body = "<Config/>";
  }
  if (endpoint.method === "DELETE" || endpoint.method === "PUT") {
    input["If-Match"] = "ETAG";
  }
  return input;
}

function expectedPath(endpoint: EndpointSpec): string {
  const filled = endpoint.path.replace(/\{(\w+)\}/g, (_m, key: string) => PATH_VALUES[key] ?? "v1");
  const hashAt = filled.indexOf("#");
  return hashAt < 0 ? filled : filled.slice(0, hashAt);
}

function toolFor(endpoint: EndpointSpec): (typeof MCP_TOOLS)[number] {
  const tool = MCP_TOOLS.find((t) => t.method === endpoint.method && t.path === endpoint.path);
  if (tool === undefined) {
    throw new Error(`no MCP tool for ${endpoint.method} ${endpoint.path}`);
  }
  return tool;
}

function header(call: Recorded | undefined, name: string): string | null {
  return call === undefined ? null : call.headers.get(name);
}

function allOptional(tool: (typeof MCP_TOOLS)[number]): boolean {
  return tool.method === "GET" && !tool.path.includes("{") && !tool.path.includes("tagging");
}

describe("table-driven parity", () => {
  for (const endpoint of SDK_ENDPOINTS) {
    test(`dispatches ${endpoint.method} ${endpoint.path}`, async () => {
      const { fetch, calls } = mockFetch();
      const client = new CloudFrontClient({ fetch });
      const tool = toolFor(endpoint);

      expect(tool.name).toBe(endpoint.operationId);
      expect(tool.inputSchema.safeParse(validInput(endpoint)).success).toBe(true);

      await callTool(tool.name, validInput(endpoint) as Record<string, unknown>, client);

      const call = calls[0];
      expect(call).toBeDefined();
      expect(call?.method).toBe(endpoint.method);
      const url = new URL(String(call?.url));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(expectedPath(endpoint));
      if (endpoint.method === "POST" || endpoint.method === "PUT") {
        expect(call?.body).toBe("<Config/>");
        expect(header(call, "Content-Type")).toBe("text/xml");
      }
      if (endpoint.method === "DELETE" || endpoint.method === "PUT") {
        expect(header(call, "If-Match")).toBe("ETAG");
      }
    });
  }

  test("every tool schema rejects empty input unless every field is optional", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(allOptional(tool));
    }
  });

  test("optional paging and If-Match inputs are accepted where offered", () => {
    for (const tool of MCP_TOOLS) {
      const base = validInput({ method: tool.method, path: tool.path, operationId: tool.name });
      const paged = tool.inputSchema.safeParse({ ...base, Marker: "m", MaxItems: "2" });
      if (tool.method === "GET" && !tool.path.includes("tagging") && !tool.path.includes("{")) {
        expect(paged.success).toBe(true);
      }
      const withIfMatch = tool.inputSchema.safeParse({ ...base, "If-Match": "E2" });
      if (tool.method === "DELETE" || tool.method === "PUT") {
        expect(withIfMatch.success).toBe(true);
      }
    }
  });

  test("tagging tools reject a non-ARN resource", () => {
    for (const tool of MCP_TOOLS.filter((t) => t.path.includes("tagging"))) {
      expect(tool.inputSchema.safeParse({ Resource: "nope" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ Resource: ARN }).success).toBe(tool.method === "GET");
    }
  });

  test("paging values are forwarded as query parameters", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CloudFrontClient({ fetch });
    await callTool(
      "ListDistributions2018_06_18",
      { Marker: "m1", MaxItems: "3" },
      client
    );
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("Marker")).toBe("m1");
    expect(url.searchParams.get("MaxItems")).toBe("3");
  });
});
