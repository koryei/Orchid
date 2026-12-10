import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUB = "24fb23e3-6ba3-41f0-9b6e-e41131d5d61e";
const LOCATION = "SoutheastAsia";
const SCHEMA_URL = "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json";

describe("SDK endpoint manifest", () => {
  test("covers all 3 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(3);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "POST"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand"
    );
  });
});

describe("OrchidClient", () => {
  test("listRunCommands sends api-version and decodes the payload", async () => {
    const payload = {
      value: [
        {
          $schema: SCHEMA_URL,
          id: "RunPowerShellScript",
          osType: "Windows" as const,
          label: "Executes a PowerShell script",
          description: "Custom multiline PowerShell script.",
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.listRunCommands({ location: LOCATION })).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Compute/locations/${LOCATION}/runCommands`);
    expect(url.searchParams.get("api-version")).toBe("2017-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getRunCommand addresses the command id path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "RunPowerShellScript", script: ["Write-Host hi"] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    const doc = await client.getRunCommand({ location: LOCATION, commandId: "RunPowerShellScript" });
    expect(doc.script).toEqual(["Write-Host hi"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Compute/locations/${LOCATION}/runCommands/RunPowerShellScript`
    );
  });

  test("runCommandOnVirtualMachine POSTs the JSON body", async () => {
    const body = { commandId: "RunPowerShellScript", parameters: [{ name: "arg1", value: "value1" }] };
    const { fetch, calls } = mockFetch(() => json({ name: "op-1", status: "Succeeded" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.runCommandOnVirtualMachine({
      resourceGroupName: "crptestar98131",
      vmName: "vm3036",
      body,
    });
    expect(result?.status).toBe("Succeeded");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/crptestar98131/providers/Microsoft.Compute/virtualMachines/vm3036/runCommand`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("runCommandOnVirtualMachine accepts 202 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.runCommandOnVirtualMachine({
        resourceGroupName: "rg",
        vmName: "vm",
        body: { commandId: "RunShellScript" },
      })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRunCommands({ location: LOCATION })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRunCommands({ location: LOCATION }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.listRunCommands({ location: LOCATION })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(broken.getRunCommand({ location: LOCATION, commandId: "c" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsafe base urls and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        `/subscriptions/${SUB}/providers/Microsoft.Compute/locations/${LOCATION}/runCommands`
      )
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listRunCommands({ location: LOCATION })).toThrow("subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_machine_run_commands_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "RunPowerShellScript", osType: "Windows" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "virtual_machine_run_commands_get");
    if (!tool) {
      throw new Error("virtual_machine_run_commands_get tool missing");
    }
    const result = await tool.handler({ location: LOCATION, commandId: "RunPowerShellScript" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: "RunPowerShellScript", osType: "Windows" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Compute/locations/${LOCATION}/runCommands/RunPowerShellScript`
    );
  });

  test("virtual_machines_run_command handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("virtual_machines_run_command", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("virtual_machines_run_command", {
      resourceGroupName: "rg",
      vmName: "vm",
      body: { commandId: "RunPowerShellScript" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.version).toBe("2017-12-01");
  });
});
