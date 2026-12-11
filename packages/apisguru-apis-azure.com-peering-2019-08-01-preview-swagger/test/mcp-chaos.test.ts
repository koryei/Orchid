import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { createMockTransport, jsonReply } from "./mock";

const SUB = "subId";
const RG = "MyResourceGroup";
const SERVICE = "MyPeeringService";
const PEERING = "MyPeering";

function serverWith(transport: ReturnType<typeof createMockTransport>) {
  return createMcpServer(
    new OrchidClient({ fetch: transport.fetch, baseDelayMs: 1, maxRetries: 2 })
  );
}

describe("chaos: MCP server under a flapping backend", () => {
  test("a tool succeeds after the SDK retries a 429 and a 503", async () => {
    const transport = createMockTransport((call) => {
      if (call.index === 1) return jsonReply({ code: "TooManyRequests" }, 429, { "Retry-After": "0" });
      if (call.index === 2) return jsonReply({ code: "ServiceUnavailable" }, 503);
      return jsonReply({ value: [{ name: PEERING, kind: "Exchange" }] });
    });
    const result = await serverWith(transport).callTool("peerings_list_by_subscription", {
      subscriptionId: SUB,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(transport.calls).toHaveLength(3);
  });

  test("an exhausted outage is reported as an error result with the status", async () => {
    const transport = createMockTransport(() => jsonReply({ code: "ServiceUnavailable" }, 503));
    const result = await serverWith(transport).callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("a hanging backend becomes a timeout error result, not a crash", async () => {
    const transport = createMockTransport(() => ({ hang: true }));
    const server = createMcpServer(
      new OrchidClient({ fetch: transport.fetch, timeoutMs: 20, maxRetries: 0 })
    );
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("malformed JSON from the backend is reported as an error result", async () => {
    const transport = createMockTransport(() => ({ status: 200, text: "{broken" }));
    const result = await serverWith(transport).callTool("peerings_list_by_subscription", {
      subscriptionId: SUB,
    });
    expect(result.isError).toBe(true);
  });

  test("an empty 204 delete still reports the deleted marker", async () => {
    const transport = createMockTransport(() => ({ status: 204 }));
    const result = await serverWith(transport).callTool("peering_services_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      peeringServiceName: SERVICE,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").deleted).toBe(true);
  });

  test("concurrent tool calls stay isolated under mixed failures", async () => {
    const transport = createMockTransport((call) =>
      call.index % 3 === 0 ? jsonReply({ code: "InternalServerError" }, 500) : jsonReply({ ok: true })
    );
    const server = serverWith(transport);
    const results = await Promise.all(
      Array.from({ length: 9 }, (_unused, index) =>
        server.callTool("peerings_get", {
          subscriptionId: `sub-${index}`,
          resourceGroupName: RG,
          peeringName: `peering-${index}`,
        })
      )
    );
    const failures = results.filter((result) => result.isError === true);
    expect(failures.length).toBe(3);
    expect(results.length - failures.length).toBe(6);
  });

  test("every tool with path parameters rejects input missing them", () => {
    const tools = createMcpTools(
      new OrchidClient({ fetch: createMockTransport(() => jsonReply({})).fetch })
    );
    const withParams = tools.filter((tool) => tool.path.includes("{"));
    expect(withParams.length).toBe(25);
    expect(withParams.length).toBe(tools.length - 1);
    for (const tool of withParams) {
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("tool names stay unique across the catalogue", () => {
    const tools = createMcpTools(
      new OrchidClient({ fetch: createMockTransport(() => jsonReply({})).fetch })
    );
    expect(new Set(tools.map((tool) => tool.name)).size).toBe(tools.length);
  });

  test("a hostile path parameter is rejected before any request is sent", async () => {
    const transport = createMockTransport(() => jsonReply({}));
    const result = await serverWith(transport).callTool("peering_services_get", {
      subscriptionId: SUB,
      resourceGroupName: "../../etc/passwd",
      peeringServiceName: SERVICE,
    });
    expect(result.isError).toBe(true);
    expect(transport.calls).toHaveLength(0);
  });

  test("list tools exposes schemas for every operation", () => {
    const server = serverWith(createMockTransport(() => jsonReply({})));
    const listed = server.listTools();
    expect(listed).toHaveLength(26);
    for (const tool of listed) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});
