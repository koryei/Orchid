import { expect, test } from "bun:test";

test("package entrypoint re-exports the public surface", async () => {
  const mod = await import("../src/index");
  expect(mod.SDK_ENDPOINTS.length).toBe(168);
  expect(mod.MCP_TOOLS.length).toBe(168);
  expect(mod.MCP_SERVER.tools.length).toBe(168);
  expect(typeof mod.createClient).toBe("function");
  expect(typeof mod.createMcpServer).toBe("function");
});
