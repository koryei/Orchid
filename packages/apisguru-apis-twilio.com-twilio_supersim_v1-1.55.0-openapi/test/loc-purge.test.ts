import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, SupersimClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly body: string;
}

function recordingFetch(
  handler: (url: URL, method: string) => Response = () => json({ ok: true })
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = init?.method ?? "GET";
    calls.push({ url, method, body: typeof init?.body === "string" ? init.body : "" });
    return handler(url, method);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("loc-purge: shared pipeline wiring", () => {
  test("every manifest row is reachable through the client prototype", () => {
    const client = new SupersimClient() as unknown as Record<string, unknown>;
    expect(SDK_ENDPOINTS).toHaveLength(31);
    for (const entry of SDK_ENDPOINTS) {
      const name = entry.operationId.charAt(0).toLowerCase() + entry.operationId.slice(1);
      expect(typeof client[name]).toBe("function");
    }
  });

  test("the MCP catalogue mirrors the SDK manifest one-for-one", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
  });

  test("imports the shared @factory/core kit rather than duplicating it", async () => {
    const source = await Bun.file(`${import.meta.dir}/../src/client.ts`).text();
    expect(source.includes("@factory/core/kits/")).toBe(true);
  });
});

describe("loc-purge: path and query handling", () => {
  test("resolves two path parameters in declaration order", async () => {
    const { fetch, calls } = recordingFetch(() => json({ sid: "HW1" }));
    const client = new SupersimClient({ fetch });
    await client.fetchNetworkAccessProfileNetwork("HA1", "HW1");
    expect(calls[0]?.url.pathname).toBe("/v1/NetworkAccessProfiles/HA1/Networks/HW1");
    expect(calls[0]?.method).toBe("GET");
  });

  test("percent-encodes a path segment without escaping its directory", async () => {
    const { fetch, calls } = recordingFetch(() => json({ sim_sid: "HS1" }));
    const client = new SupersimClient({ fetch });
    await client.listBillingPeriod("HS 1");
    expect(calls[0]?.url.pathname).toBe("/v1/Sims/HS%201/BillingPeriods");
  });

  test("drops empty query values but keeps the remaining filters", async () => {
    const { fetch, calls } = recordingFetch(() => json({ ip_addresses: [] }));
    const client = new SupersimClient({ fetch });
    await client.listSimIpAddress("HS1", { PageSize: 5, PageToken: "" });
    const url = calls[0]?.url;
    expect(url?.searchParams.get("PageSize")).toBe("5");
    expect(url?.searchParams.has("PageToken")).toBe(false);
  });

  test("repeats array form fields instead of joining them", async () => {
    const { fetch, calls } = recordingFetch(() => json({ sid: "HA1" }));
    const client = createClient({ fetch });
    await client.createNetworkAccessProfile({ Networks: ["HA1", "HA2"], UniqueName: "main" });
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.getAll("Networks")).toEqual(["HA1", "HA2"]);
    expect(body.get("UniqueName")).toBe("main");
    expect(calls[0]?.url.pathname).toBe("/v1/NetworkAccessProfiles");
  });

  test("omits undefined form fields entirely", async () => {
    const { fetch, calls } = recordingFetch(() => json({ sid: "HF1" }));
    const client = new SupersimClient({ fetch });
    await client.updateFleet("HF1", { UniqueName: "fleet-1" });
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect([...body.keys()]).toEqual(["UniqueName"]);
  });

  test("sends no body on DELETE and resolves the empty response", async () => {
    const { fetch, calls } = recordingFetch(() => new Response(null, { status: 204 }));
    const client = new SupersimClient({ fetch });
    await expect(client.deleteNetworkAccessProfileNetwork("HA1", "HW1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBe("");
  });
});

describe("loc-purge: MCP dispatch through the shared kit", () => {
  test("delete tool reports success without forwarding a body", async () => {
    const { fetch, calls } = recordingFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new SupersimClient({ fetch }));
    const result = await server.callTool("delete_network_access_profile_network", {
      NetworkAccessProfileSid: "HA1",
      Sid: "HW1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
    expect(calls[0]?.url.pathname).toBe("/v1/NetworkAccessProfiles/HA1/Networks/HW1");
  });

  test("path parameters are forwarded ahead of the optional field object", async () => {
    const { fetch, calls } = recordingFetch(() => json({ sid: "HF1" }));
    const server = createMcpServer(new SupersimClient({ fetch }));
    const result = await server.callTool("update_fleet", { Sid: "HF1", UniqueName: "renamed" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe("/v1/Fleets/HF1");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("UniqueName")).toBe("renamed");
  });

  test("a missing required field is rejected before any request is sent", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new SupersimClient({ fetch }));
    const result = await server.callTool("create_sms_command", { Payload: "hi" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools are reported while known tools execute", async () => {
    const { fetch } = recordingFetch(() => json({ networks: [] }));
    const server = createMcpServer(new SupersimClient({ fetch }));
    expect((await server.callTool("nope", {})).isError).toBe(true);
    const listed = await server.callTool("list_network", { IsoCountry: "US" });
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "")).toEqual({ networks: [] });
  });
});
