import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  sanitizeHeaderValue,
  sanitizePathParam,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const SUBSCRIPTION = "24fb23e3-6ba3-41f0-9b6e-e41131d5d61e";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listRunCommands hits the location route with api-version and decodes documents", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        value: [
          {
            $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
            id: "EnableRemotePS",
            label: "Enable remote PowerShell",
            description: "Configure the machine to enable remote PowerShell.",
            osType: "Windows",
          },
        ],
        nextLink: "https://management.azure.com/next-page",
      })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.listRunCommands({ subscriptionId: SUBSCRIPTION, location: "SoutheastAsia" });

    expect(result.value).toHaveLength(1);
    expect(result.value[0]?.id).toBe("EnableRemotePS");
    expect(result.value[0]?.osType).toBe("Windows");
    expect(result.nextLink).toBe("https://management.azure.com/next-page");

    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Compute/locations/SoutheastAsia/runCommands`
    );
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getRunCommand decodes script and parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
        id: "RunPowerShellScript",
        label: "Executes a PowerShell script",
        description: "Custom multiline PowerShell script.",
        osType: "Windows",
        script: ["param(", "    [string]$arg1", ")", "Write-Host hi"],
        parameters: [{ name: "arg1", type: "string", defaultValue: "value1", required: false }],
        unknownField: "dropped",
      })
    );
    const client = createClient({ fetch, getAuthHeader: () => "Bearer test-token" });
    const doc = await client.getRunCommand({
      subscriptionId: SUBSCRIPTION,
      location: "SoutheastAsia",
      commandId: "RunPowerShellScript",
    });

    expect(doc.id).toBe("RunPowerShellScript");
    expect(doc.script).toHaveLength(4);
    expect(doc.parameters?.[0]?.name).toBe("arg1");
    expect(doc.parameters?.[0]?.required).toBe(false);
    expect("unknownField" in doc).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/runCommands/RunPowerShellScript")).toBe(true);
  });

  test("runCommandOnVm posts the RunCommandInput body and returns statuses", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        value: [
          {
            code: "ComponentStatus/StdOut/succeeded",
            displayStatus: "Provisioning succeeded",
            level: "Info",
            message: "hello",
          },
        ],
      })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.runCommandOnVm({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "crptestar98131",
      vmName: "vm3036",
      body: { commandId: "RunPowerShellScript", script: ["Write-Host hello"] },
    });

    expect(result).toEqual({
      value: [
        {
          code: "ComponentStatus/StdOut/succeeded",
          displayStatus: "Provisioning succeeded",
          level: "Info",
          message: "hello",
          time: undefined,
        },
      ],
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      commandId: "RunPowerShellScript",
      script: ["Write-Host hello"],
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/crptestar98131/providers/Microsoft.Compute/virtualMachines/vm3036/runCommand`
    );
  });

  test("runCommandOnScaleSetVm reports a 202 accepted long-running operation with its location", async () => {
    const location = `https://management.azure.com/subscriptions/${SUBSCRIPTION}/operationresults/1`;
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 202, headers: { Location: location } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.runCommandOnScaleSetVm({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg",
      vmScaleSetName: "ss1",
      instanceId: "0",
      body: { commandId: "RunShellScript", parameters: [{ name: "arg1", value: "value1" }] },
    });

    expect(result).toEqual({ accepted: true, location, value: [] });
    expect(calls[0]?.url).toContain(
      `/virtualMachineScaleSets/ss1/virtualmachines/0/runCommand?api-version=${API_VERSION}`
    );
  });

  test("pollRunCommand follows the operation location and listRunCommandsNext follows nextLink", async () => {
    const operationUrl = `https://management.azure.com/subscriptions/${SUBSCRIPTION}/operationresults/1`;
    const nextUrl = `https://management.azure.com/subscriptions/${SUBSCRIPTION}/next?api-version=${API_VERSION}`;
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("operationresults")
        ? json({ value: [{ code: "ok", level: "Info" }] })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch });

    const polled = await client.pollRunCommand(operationUrl);
    expect(polled.value?.[0]?.code).toBe("ok");

    const page = await client.listRunCommandsNext(nextUrl);
    expect(page.value).toEqual([]);
    expect(calls.map((call) => call.url)).toEqual([operationUrl, nextUrl]);
  });

  test("retries 429 honouring Retry-After, then retries 503 and surfaces ApiError", async () => {
    const retry = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const retryClient = new OrchidClient({ fetch: retry.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      retryClient.listRunCommands({ subscriptionId: SUBSCRIPTION, location: "eastus" })
    ).resolves.toEqual({ value: [] });
    expect(retry.calls).toHaveLength(2);

    const failing = mockFetch(() => json({ message: "down" }, 503));
    const failingClient = new OrchidClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failingClient
      .listRunCommands({ subscriptionId: SUBSCRIPTION, location: "eastus" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON on success", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(
      client.listRunCommands({ subscriptionId: SUBSCRIPTION, location: "eastus" })
    ).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const malformedClient = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(
      malformedClient.listRunCommands({ subscriptionId: SUBSCRIPTION, location: "eastus" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listRunCommands({ subscriptionId: SUBSCRIPTION, location: "eastus" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("URL and parameter hardening", () => {
  test("buildUrl substitutes path parameters and encodes query values", () => {
    const url = buildUrl("https://management.azure.com/", "/subscriptions/{id}/locations/{location}", {
      id: SUBSCRIPTION,
      location: "Southeast Asia",
    }, { "api-version": API_VERSION });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/locations/Southeast%20Asia`);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
  });

  test("rejects traversal, missing parameters, unsupported protocols and CRLF headers", () => {
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a/b")).toThrow("Unsafe path parameter");
    expect(sanitizePathParam("vm 1")).toBe("vm%201");
    expect(() => buildUrl("https://management.azure.com", "/x/{id}", {})).toThrow("Missing required path parameter");
    expect(() => buildUrl("ftp://management.azure.com", "/x")).toThrow("Unsupported protocol");
    expect(() => sanitizeHeaderValue("a\r\nInjected: 1")).toThrow("Invalid CRLF sequence");
    expect(sanitizeHeaderValue("Bearer ok")).toBe("Bearer ok");
  });

  test("resolveServerUrl refuses cross-origin locations", () => {
    const client = new OrchidClient({});
    expect(client.resolveServerUrl("https://management.azure.com/op/1").origin).toBe("https://management.azure.com");
    expect(() => client.resolveServerUrl("https://evil.test/op/1")).toThrow("SSRF blocked");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [{ $schema: "s", id: "ifconfig", label: "List network configuration", description: "Get network config.", osType: "Linux" }] })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_machine_run_commands_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: "eastus" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { value: { id: string }[] };
    expect(payload.value[0]?.id).toBe("ifconfig");
  });

  test("run command tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));

    const invalid = await server.callTool("virtual_machines_run_command", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg",
      vmName: "vm1",
      body: {},
    });
    expect(invalid.isError).toBe(true);

    const traversal = await server.callTool("virtual_machines_run_command", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg",
      vmName: "../escape",
      body: { commandId: "RunPowerShellScript" },
    });
    expect(traversal.isError).toBe(true);

    const failure = await server.callTool("virtual_machines_run_command", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg",
      vmName: "vm1",
      body: { commandId: "RunPowerShellScript" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("scale set tool handler returns the decoded result and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ code: "ok", level: "Warning" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("virtual_machine_scale_set_vms_run_command", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg",
      vmScaleSetName: "ss1",
      instanceId: "0",
      body: { commandId: "RunShellScript" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"code":"ok","level":"Warning"}]}');

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
