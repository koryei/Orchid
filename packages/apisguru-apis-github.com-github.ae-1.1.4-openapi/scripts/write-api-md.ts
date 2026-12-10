import { SDK_ENDPOINTS } from "../src/client";

const lines = ["# API operations", ""];
for (const endpoint of SDK_ENDPOINTS) {
  lines.push(`- \`${endpoint.method}\` \`${endpoint.path}\` — ${endpoint.operationId}`);
}
process.stdout.write(lines.join("\n") + "\n");
