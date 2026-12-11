import { describe, expect, test } from "bun:test";
import {
  TerminalApiClient,
  TerminalApiError,
  type JsonObject,
  type PaymentRequest,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import { SecurityError } from "../src/security";
import { empty, json, mockServer, ok, raw, retryAfter, sequence } from "./chaos-server";

const saleTransactionID = { TransactionID: "T1", TimeStamp: "2024-01-01T00:00:00.000Z" };

function paymentInput(): PaymentRequest {
  return {
    SaleData: { SaleTransactionID: saleTransactionID },
    PaymentTransaction: { AmountsReq: { Currency: "EUR", RequestedAmount: 1 } },
  };
}

describe("chaos: MCP tool dispatch under failure", () => {
  test("a tool handler retries a 429 and returns the eventual success", async () => {
    const transport = mockServer(
      sequence(
        () => json({ error: "rate_limited" }, 429, retryAfter(0)),
        () => ok()
      )
    );
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 1 });

    const res = await callTool("payment", paymentInput(), client);

    expect((res as JsonObject).Response).toEqual({ Result: "Success" });
    expect(transport.calls).toHaveLength(2);
  });

  test("a tool handler surfaces a TerminalApiError after exhausting retries", async () => {
    const transport = mockServer(() => raw("service unavailable", 503));
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 1 });

    await expect(callTool("payment", paymentInput(), client)).rejects.toBeInstanceOf(
      TerminalApiError
    );
    expect(transport.calls).toHaveLength(2);
  });

  test("a tool handler returns undefined for an empty 204", async () => {
    const transport = mockServer(() => empty(204));
    const client = new TerminalApiClient({ fetch: transport.fetch });

    const res = await callTool("logout", { MaintenanceAllowed: true }, client);

    expect(res).toBeUndefined();
  });

  test("invalid input is rejected before any request is sent", async () => {
    const transport = mockServer(() => ok());
    const client = new TerminalApiClient({ fetch: transport.fetch });

    await expect(callTool("payment", { SaleData: {} }, client)).rejects.toBeInstanceOf(
      SecurityError
    );
    expect(transport.calls).toHaveLength(0);
  });

  test("pollution keys in tool input are rejected before dispatch", async () => {
    const hostile = JSON.parse(
      '{"SaleData":{"SaleTransactionID":{"TransactionID":"T1","TimeStamp":"t"}},"__proto__":{"admin":true}}'
    ) as JsonObject;
    const transport = mockServer(() => ok());
    const client = new TerminalApiClient({ fetch: transport.fetch });

    await expect(callTool("payment", hostile, client)).rejects.toBeInstanceOf(SecurityError);
    expect(transport.calls).toHaveLength(0);
  });

  test("every tool exposes a working safeParse that rejects non-object input", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse("not an object").success).toBe(false);
      expect(tool.inputSchema.safeParse(null).success).toBe(false);
    }
  });

  test("tools with required fields reject an empty object", () => {
    for (const name of ["payment", "display", "cardReaderAPDU", "login", "print"]) {
      const tool = findTool(name);
      expect(tool).toBeDefined();
      expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("unknown tools are rejected without a request", async () => {
    const transport = mockServer(() => ok());
    const client = new TerminalApiClient({ fetch: transport.fetch });

    await expect(callTool("doesNotExist", {}, client)).rejects.toThrow(/Unknown MCP tool/);
    expect(transport.calls).toHaveLength(0);
  });

  test("a malformed JSON body flows through a tool handler as text", async () => {
    const transport = mockServer(() => raw("{not json", 200));
    const client = new TerminalApiClient({ fetch: transport.fetch });

    const res = await callTool("payment", paymentInput(), client);

    expect(res as unknown as string).toBe("{not json");
  });

  test("findTool returns the registered tool with a stable name and path", () => {
    const tool = findTool("payment");
    expect(tool?.name).toBe("payment");
    expect(tool?.method).toBe("POST");
    expect(tool?.path).toBe("/payment");
  });
});
