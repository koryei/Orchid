---
title: Get started
description: Install Orchid, call a package from TypeScript, and run its tests.
pageType: tutorial
---

You need [Bun](https://bun.sh) (version 1.4 or newer) and Git.

## 1. Get the repository

```bash
git clone https://github.com/koryei/Orchid.git
cd Orchid
bun install
```

`bun install` links all packages together as a workspace, so one install covers every API.

## 2. Pick a package

Every package is named `@orchid/<folder name>`. Search this site for the API you want, or look it up in [`packages.json`](https://github.com/koryei/Orchid/blob/main/packages.json). For example:

```bash
# Which packages mention "stripe"?
bun -e 'const p = await Bun.file("packages.json").json(); console.log(p.packages.filter(x => /stripe/i.test(x.slug + x.title)).map(x => x.slug))'
```

## 3. Call it from TypeScript

Each package README has a ready-made example. The pattern is always the same:

```ts
import { OrchidClient } from "@orchid/apisguru-apis-1forge.com-0.0.1-swagger";

const client = new OrchidClient({ apiKey: process.env.API_1FORGE_COM_API_KEY });
const quotes = await client.getQuotes();
console.log(quotes);
```

The class name and the options differ between packages, because they follow each API's own description. The README of a package always shows the real names, and its **Authentication** section lists every option with the environment variable that fills it.

## 4. Run the tests

```bash
cd packages/apisguru-apis-1forge.com-0.0.1-swagger
bun test
```

The tests use a fake network, so they need no credentials and make no real requests.

## Next steps

- Connect a package to an AI assistant with the [MCP launcher](./mcp-launcher.md).
- Let an assistant discover packages by itself: see [For AI agents](./for-ai-agents.md).
