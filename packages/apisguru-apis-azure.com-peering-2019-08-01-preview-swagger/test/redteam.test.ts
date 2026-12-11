import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  type FetchLike,
  type Peering,
  type ResourceTags,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { MAX_PAYLOAD_LENGTH, guardInput, scrubSecrets } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function recorder(
  handler: (url: URL) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SUB = "subId";
const RG = "MyResourceGroup";
const PEERING = "MyPeering";

describe("red team: SSRF and origin override", () => {
  test("refuses base URLs carrying credentials that override the origin", () => {
    const hostile = new OrchidClient({ baseUrl: "https://management.azure.com@evil.test" });
    expect(() => hostile.buildUrl("/providers/Microsoft.Peering/operations")).toThrow(
      "URL credentials are not allowed"
    );
    const plain = new OrchidClient();
    expect(plain.buildUrl("/providers/Microsoft.Peering/operations").origin).toBe(
      "https://management.azure.com"
    );
  });

  test("path parameters cannot rewrite the request origin", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getPeering(SUB, RG, "//evil.test/steal")
    ).rejects.toThrow("Invalid peeringName");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: path traversal", () => {
  test("refuses dot segments and encoded slashes in every path parameter", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new OrchidClient({ fetch });
    for (const hostile of ["..", "../other", "..%2fother", "%2e%2e", "a%2Fb", "a/b", "a\\b"]) {
      await expect(client.getPeering(SUB, hostile, PEERING)).rejects.toThrow(
        "Invalid resourceGroupName"
      );
      await expect(client.getPrefix(SUB, RG, hostile, PEERING)).rejects.toThrow(
        "Invalid peeringServiceName"
      );
    }
    expect(calls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("strips __proto__ and constructor.prototype from JSON bodies", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"tags":{"ok":"1"}}'
    );
    await client.updatePeering(SUB, RG, PEERING, hostile as unknown as ResourceTags);
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent).toEqual({ tags: { ok: "1" } });
    expect(Object.prototype).not.toHaveProperty("polluted");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("guardInput strips polluted keys and refuses values nested too deeply", () => {
    const cleaned = guardInput(
      JSON.parse('{"__proto__":{"polluted":"yes"},"safe":{"value":1}}')
    ) as Record<string, unknown>;
    expect(Object.keys(cleaned)).toEqual(["safe"]);
    let deep: Record<string, unknown> = { leaf: "value" };
    for (let level = 0; level < 20; level += 1) {
      deep = { child: deep };
    }
    expect(() => guardInput(deep)).toThrow("Payload nesting exceeds the maximum depth");
  });
});

describe("red team: CRLF and header injection", () => {
  test("refuses CRLF in header values and header names", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const injectedValue = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nX-Evil: 1" } });
    await expect(injectedValue.listPeerings(SUB)).rejects.toThrow("Invalid CRLF sequence");
    const injectedName = new OrchidClient({ fetch, headers: { "X-Test\r\nX-Evil": "1" } });
    await expect(injectedName.listPeerings(SUB)).rejects.toThrow("Invalid header name");
    const injectedToken = new OrchidClient({ fetch, accessToken: "abc\r\nX-Evil: 1" });
    await expect(injectedToken.listPeerings(SUB)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: ReDoS, oversized payloads and deep nesting", () => {
  test("refuses oversized and deeply nested request bodies", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new OrchidClient({ fetch });
    const oversized = { tags: { big: "x".repeat(MAX_PAYLOAD_LENGTH + 1) } };
    await expect(
      client.updatePeering(SUB, RG, PEERING, oversized as unknown as ResourceTags)
    ).rejects.toThrow("exceeds");
    let deep: Record<string, unknown> = { leaf: "value" };
    for (let level = 0; level < 20; level += 1) {
      deep = { child: deep };
    }
    await expect(
      client.createOrUpdatePeering(SUB, RG, PEERING, deep as unknown as Peering)
    ).rejects.toThrow("Payload nesting exceeds the maximum depth");
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject hostile input in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Peerings_Get");
    if (!tool) {
      throw new Error("Peerings_Get tool missing");
    }
    const hostileKind = "a".repeat(100_000);
    const started = Date.now();
    for (let round = 0; round < 50; round += 1) {
      expect(
        tool.inputSchema.safeParse({
          subscriptionId: hostileKind,
          resourceGroupName: hostileKind,
          peeringName: hostileKind,
          extra: hostileKind,
        }).success
      ).toBe(false);
    }
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("red team: credential leakage and refresh races", () => {
  test("never echoes the bearer token in error messages", async () => {
    const token = "redteam-secret-token-0123456789abcdef";
    const { fetch } = recorder(() =>
      json({ code: "Forbidden", message: `invalid credential ${token}` }, 403)
    );
    const client = new OrchidClient({ fetch, accessToken: token });
    const error = await client.listPeerings(SUB).catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(error.message).toContain("403");
    }
    expect(scrubSecrets(`Bearer ${token}`)).not.toContain(token);
  });

  test("concurrent clients never cross-contaminate their tokens", async () => {
    const { fetch, calls } = recorder(() => json({ value: [] }));
    const tokens = ["token-0", "token-1", "token-2", "token-3", "token-4", "token-5"];
    await Promise.all(
      tokens.map((token, index) =>
        new OrchidClient({ fetch, accessToken: token }).listPeerings(`sub-${index}`)
      )
    );
    expect(calls).toHaveLength(tokens.length);
    for (const call of calls) {
      const index = Number(/sub-(\d+)/.exec(call.url)?.[1] ?? "-1");
      expect(index).toBeGreaterThanOrEqual(0);
      expect(call.headers.get("Authorization")).toBe(`Bearer ${tokens[index] ?? ""}`);
    }
  });

  test("MCP tool handlers neutralise hostile path parameters", async () => {
    const token = "mcp-secret-token-0123456789abcdef";
    const { fetch, calls } = recorder(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: token }));
    const result = await server.callTool("peerings_get", {
      subscriptionId: SUB,
      resourceGroupName: "../../etc/passwd",
      peeringName: PEERING,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(token);
    expect(calls).toHaveLength(0);
  });
});
