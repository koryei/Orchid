import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { ENDPOINT_ROWS } from "../src/endpoints";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  body: string | undefined;
}

function recordingFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const toolNameOf = (methodName: string): string =>
  methodName.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

describe("table-driven endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS are derived from the same rows", () => {
    expect(ENDPOINT_ROWS).toHaveLength(30);
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINT_ROWS.length);
    expect(MCP_TOOLS).toHaveLength(ENDPOINT_ROWS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const key of sdkKeys) {
      expect(toolKeys.has(key)).toBe(true);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("every row with a body exposes a body field in its tool schema", () => {
    for (const row of ENDPOINT_ROWS) {
      const tool = MCP_TOOLS.find((entry) => entry.name === toolNameOf(row[0]));
      if (!tool) throw new Error(`tool missing for ${row[0]}`);
      const shape = tool.inputSchema as unknown as {
        _def?: { schema?: { shape?: Record<string, unknown> } };
      };
      const keys = shape._def?.schema?.shape ? Object.keys(shape._def.schema.shape) : [];
      expect(keys.includes("body")).toBe(row[5]);
      expect(keys.includes(row[3])).toBe(true);
    }
  });
});

describe("createRollout forwards body and query", () => {
  test("sends both the JSON body and the rolloutId query parameter", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await client.createRollout(
      "projects/p/locations/l/deliveryPipelines/d",
      { targetId: "prod" },
      { rolloutId: "r-1", validateOnly: true }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations/l/deliveryPipelines/d/rollouts");
    expect(url.searchParams.get("rolloutId")).toBe("r-1");
    expect(url.searchParams.get("validateOnly")).toBe("true");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ targetId: "prod" });
  });

  test("set_iam_policy forwards the policy body to the SDK", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("set_iam_policy", {
      resource: "projects/p/locations/l/targets/t",
      body: { policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.test"] }] } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/locations/l/targets/t:setIamPolicy");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.test"] }] },
    });
  });

  test("get_iam_policy forwards options.requestedPolicyVersion as a query value", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("get_iam_policy", {
      resource: "projects/p/locations/l/targets/t",
      "options.requestedPolicyVersion": 3,
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });
});
