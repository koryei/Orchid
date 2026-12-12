import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

const SECRET = "depth-secret-token-value";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function toolFor(operationId: string) {
  const tool = MCP_TOOLS.find((entry) => entry.operationId === operationId);
  if (!tool) {
    throw new Error(`Missing MCP tool for ${operationId}`);
  }
  return tool;
}

const VM_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}";

describe("redteam depth: origin handling", () => {
  test("a base URL with a path prefix still pins the origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/prefix/" });
    const url = client.buildUrl("/providers/Microsoft.Compute/operations");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/prefix/providers/Microsoft.Compute/operations");
  });

  test("a nextLink pointing at a look-alike host is refused", async () => {
    const fetchImpl: FetchLike = async () =>
      json({ value: [], nextLink: "https://management.azure.com.evil.test/next" });
    const client = new OrchidClient({ fetch: fetchImpl });
    await expect(client.listAll("Images_List", { path: { subscriptionId: "s" } })).rejects.toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
  });

  test("a nextLink carrying credentials is refused without echoing them", async () => {
    const fetchImpl: FetchLike = async () => json({ value: [], nextLink: `https://user:${SECRET}@evil.test/next` });
    const client = new OrchidClient({ fetch: fetchImpl });
    const error = await client.listAll("Images_List", { path: { subscriptionId: "s" } }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).not.toContain(SECRET);
  });
});

describe("redteam depth: retry behaviour", () => {
  test("Retry-After is clamped so a hostile header cannot stall the client", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      return attempts === 1 ? json({}, 429, { "Retry-After": "100000" }) : json({ ok: true });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1 });
    const started = Date.now();
    await expect(client.call("Operations_List")).resolves.toEqual({ ok: true });
    expect(Date.now() - started).toBeLessThan(5000);
  });

  test("repeated network failures surface once and are bounded by maxRetries", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      throw new Error("socket hang up");
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.call("Operations_List")).rejects.toThrow("socket hang up");
    expect(attempts).toBe(3);
  });

  test("circular bodies are rejected instead of crashing the serialiser", async () => {
    const circular: Record<string, unknown> = { name: "loop" };
    circular["self"] = circular;
    const client = new OrchidClient({ fetch: async () => json({}), maxRetries: 0, subscriptionId: "sub" });
    await expect(
      client.call("AvailabilitySets_CreateOrUpdate", {
        path: { resourceGroupName: "rg", availabilitySetName: "s" },
        body: circular,
      })
    ).rejects.toThrow(/maximum nesting depth/);
  });
});

describe("redteam depth: MCP path parameters", () => {
  test("numeric identifiers are accepted and encoded as segments", async () => {
    const urls: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      urls.push(String(input));
      return json({ ok: true });
    };
    const tools = createMcpTools(new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub" }));
    const tool = tools.find((entry) => entry.operationId === "VirtualMachineScaleSetVMs_Get");
    if (!tool) {
      throw new Error("VirtualMachineScaleSetVMs_Get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg", vmScaleSetName: "ss", instanceId: "3" });
    expect(result.isError).toBeUndefined();
    expect(urls[0]).toContain("/subscriptions/sub/resourceGroups/rg/");
    expect(urls[0]).toContain("/virtualmachines/3");
  });

  test("empty path parameters are refused", () => {
    const tool = toolFor("VirtualMachines_Get");
    expect(tool.inputSchema.safeParse({ resourceGroupName: "", vmName: "vm" }).success).toBe(false);
  });

  test("unknown extra keys are refused by the strict schema", () => {
    const tool = toolFor("VirtualMachines_Get");
    expect(
      tool.inputSchema.safeParse({ resourceGroupName: "rg", vmName: "vm", "x-ms-secret": SECRET }).success
    ).toBe(false);
  });

  test("a path parameter carrying a full URL is refused", () => {
    const tool = toolFor("VirtualMachines_Get");
    expect(tool.inputSchema.safeParse({ resourceGroupName: "rg", vmName: "https://evil.test/x" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ resourceGroupName: "rg", vmName: "vm-name_01" }).success).toBe(true);
  });

  test("the SDK refuses a dotted relative segment before it reaches fetch", () => {
    const client = new OrchidClient({ subscriptionId: "sub" });
    expect(() => client.buildUrl(VM_TEMPLATE, { path: { resourceGroupName: ".", vmName: "vm" } })).toThrow(
      /Invalid path parameter/
    );
  });
});
