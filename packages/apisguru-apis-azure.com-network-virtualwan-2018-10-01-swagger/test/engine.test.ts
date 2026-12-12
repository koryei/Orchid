import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("shared engine behaviour", () => {
  test("apiVersion in params overrides the client default", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      seen.push(new URL(String(input)).searchParams.get("api-version") ?? "");
      return json({});
    };
    const client = new OrchidClient({ fetch: fetchImpl, apiVersion: "2018-10-01" });
    await client.virtualWansList({ subscriptionId: "subid", apiVersion: "2020-01-01" });
    expect(seen).toEqual(["2020-01-01"]);
  });

  test("buildUrl drops empty query values and keeps the origin", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/vpnSites", {
      "api-version": "2018-10-01",
      skipped: undefined,
      blank: "",
      count: 0,
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(url.searchParams.has("skipped")).toBe(false);
    expect(url.searchParams.has("blank")).toBe(false);
    expect(url.searchParams.get("count")).toBe("0");
  });

  test("post operations send a body and take options as the third argument", async () => {
    const bodies: (string | undefined)[] = [];
    const urls: string[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      urls.push(new URL(String(input)).pathname);
      bodies.push(typeof init?.body === "string" ? init.body : undefined);
      return json({ profileUrl: "https://example.test/p" });
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    await client.p2sVpnGatewaysGenerateVpnProfile(
      { subscriptionId: "s", resourceGroupName: "rg", gatewayName: "g" },
      { authenticationMethod: "EAPMSCHAPv2" }
    );
    expect(urls[0]).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Network/p2svpnGateways/g/generatevpnprofile"
    );
    expect(JSON.parse(bodies[0] ?? "{}")).toEqual({ authenticationMethod: "EAPMSCHAPv2" });
  });

  test("non-JSON error bodies surface as ApiError text bodies", async () => {
    const fetchImpl: FetchLike = async () => new Response("gateway exploded", { status: 400 });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client
      .vpnGatewaysGet({ subscriptionId: "s", resourceGroupName: "rg", gatewayName: "g" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("gateway exploded");
    }
  });

  test("a timeout aborts the attempt and surfaces the abort error", async () => {
    const stuck: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")));
      });
    const client = new OrchidClient({ fetch: stuck, timeoutMs: 5, baseDelayMs: 1, maxRetries: 0 });
    await expect(client.vpnSitesList({ subscriptionId: "subid" })).rejects.toThrow("aborted by timeout");
  });

  test("a 503 is retried and then succeeds", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return calls === 1 ? json({ message: "down" }, 503) : json({ value: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.vpnSitesList({ subscriptionId: "subid" })).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
  });

  test("a non-retryable 500 is not retried", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return json({ code: "InternalError" }, 500);
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.vpnSitesList({ subscriptionId: "subid" })).rejects.toThrow("HTTP 500");
    expect(calls).toBe(1);
  });

  test("client headers reach the request", async () => {
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("X-Trace"));
      return json({});
    };
    const client = new OrchidClient({ fetch: fetchImpl, headers: { "X-Trace": "client" } });
    await client.vpnSitesList({ subscriptionId: "subid" });
    expect(seen).toEqual(["client"]);
  });
});

describe("every operation is wired", () => {
  test("SDK methods match the endpoint manifest one to one", () => {
    const client = new OrchidClient() as unknown as Record<string, unknown>;
    const names = new Set(
      SDK_ENDPOINTS.map(
        (endpoint) =>
          `${endpoint.operationId.slice(0, 1).toLowerCase()}${endpoint.operationId.slice(1).replace(/_/g, "")}`
      )
    );
    for (const name of names) {
      expect(typeof client[name]).toBe("function");
    }
    expect(names.size).toBe(43);
  });

  test("every MCP tool rejects foreign and empty path parameters", () => {
    for (const tool of MCP_TOOLS) {
      const names = [...tool.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
      const input: Record<string, unknown> = {};
      for (const name of names) {
        input[name] = "value";
      }
      const isWrite = tool.method !== "GET" && tool.method !== "DELETE";
      const valid = isWrite ? { ...input, body: {} } : input;
      expect(tool.inputSchema.safeParse({ ...valid, extra: 1 }).success).toBe(false);
      expect(tool.inputSchema.safeParse(valid).success).toBe(true);
      expect(tool.inputSchema.safeParse({ ...valid, [names[0] ?? "subscriptionId"]: "" }).success).toBe(false);
    }
  });

  test("write tools require a body and reject a malformed one", () => {
    for (const tool of MCP_TOOLS) {
      if (tool.method === "GET" || tool.method === "DELETE") {
        continue;
      }
      const names = [...tool.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
      const input: Record<string, unknown> = {};
      for (const name of names) {
        input[name] = "value";
      }
      expect(tool.inputSchema.safeParse(input).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...input, body: {} }).success).toBe(true);
    }
  });

  test("a patch tool rejects a body with unknown fields", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "VirtualHubs_UpdateTags");
    if (!tool) {
      throw new Error("VirtualHubs_UpdateTags tool missing");
    }
    const base = { subscriptionId: "s", resourceGroupName: "rg", virtualHubName: "h" };
    expect(tool.inputSchema.safeParse({ ...base, body: { tags: { a: "b" } } }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...base, body: { tags: { a: 1 } } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, body: { other: true } }).success).toBe(false);
  });

  test("a delete tool reports a 500 as an error result without retrying", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return json({ code: "InternalError" }, 500);
    };
    const tools = createMcpTools(new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.name === "vpn_sites_delete");
    if (!tool) {
      throw new Error("vpn_sites_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      vpnSiteName: "site1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
    expect(calls).toBe(1);
  });
});
