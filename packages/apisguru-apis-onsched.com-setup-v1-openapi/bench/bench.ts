import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 1_000;

function okFetch(): FetchLike {
  return () => Promise.resolve(new Response('{"ok":true}', { status: 200 }));
}

function resolvedPath(template: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      out[name] = "v-1";
    }
  }
  return out;
}

interface Plan {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly pathParams: Record<string, string>;
  readonly mcpInput: Record<string, unknown>;
}

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: okFetch(), maxRetries: 0 });
  const tools = createMcpTools(client);
  const server = createMcpServer(client);

  const plans: Plan[] = SDK_ENDPOINTS.map((endpoint, index) => {
    const tool = tools[index];
    if (!tool) {
      throw new Error(`missing MCP tool for ${endpoint.method} ${endpoint.path}`);
    }
    const pathParams = resolvedPath(endpoint.path);
    return {
      name: tool.name,
      method: endpoint.method,
      path: endpoint.path,
      pathParams,
      mcpInput: Object.keys(pathParams).length > 0 ? { path: pathParams } : {},
    };
  });

  let dispatched = 0;

  const runSdk = async (): Promise<void> => {
    for (const plan of plans) {
      await client.call(plan.method, plan.path, { path: plan.pathParams });
      dispatched += 1;
    }
  };

  const runTools = async (): Promise<void> => {
    for (let index = 0; index < plans.length; index += 1) {
      const tool = tools[index];
      const plan = plans[index];
      if (!tool || !plan) {
        throw new Error("tool/plan mismatch");
      }
      await tool.handler(plan.mcpInput);
      dispatched += 1;
    }
  };

  const runServer = async (): Promise<void> => {
    for (const plan of plans) {
      await server.callTool(plan.name, plan.mcpInput);
      dispatched += 1;
    }
  };

  while (dispatched < WARMUP) {
    await runSdk();
    await runTools();
    await runServer();
  }

  dispatched = 0;
  const started = performance.now();
  while (dispatched < ITERATIONS) {
    await runSdk();
    await runTools();
    await runServer();
  }
  const elapsedMs = performance.now() - started;
  const iterations = dispatched;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
