---
title: MCP launcher
description: Serve any Orchid package to Claude, Cursor or OpenCode over MCP with one command.
pageType: how-to
---

`scripts/orchid-mcp.ts` is one small program that serves **any** package over the Model Context Protocol. An assistant starts it as a child process and talks to it through standard input and output, so nothing listens on a network port.

```bash
bun run scripts/orchid-mcp.ts <package folder name> [options]
```

| Option | What it does |
|---|---|
| `--env option=VARIABLE` | Fills the client option `option` from the environment variable `VARIABLE`. Repeat it for several options. |
| `--headers-env VARIABLE` | Reads a JSON object of extra request headers from `VARIABLE`. Useful for APIs with unusual authentication. |
| `--self-test` | Loads the package, checks every tool's input description, prints a one-line JSON report and exits. |

The launcher writes only to its error stream, so it never corrupts the protocol messages on standard output.

## Add it to your assistant

Replace `/path/to/Orchid` with the folder where you cloned the repository. Every package README contains the exact block for that package, including the right environment variable names.

**Claude Desktop and Claude Code** (`.mcp.json`)

```json
{
  "mcpServers": {
    "orchid-example": {
      "command": "bun",
      "args": ["run", "/path/to/Orchid/scripts/orchid-mcp.ts", "<package folder name>", "--env", "apiKey=EXAMPLE_API_KEY"],
      "env": { "EXAMPLE_API_KEY": "paste-your-key-here" }
    }
  }
}
```

**Cursor** (`.cursor/mcp.json`) uses the same block.

**OpenCode** (`opencode.json`)

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "orchid-example": {
      "type": "local",
      "command": ["bun", "run", "/path/to/Orchid/scripts/orchid-mcp.ts", "<package folder name>", "--env", "apiKey=EXAMPLE_API_KEY"],
      "enabled": true,
      "environment": { "EXAMPLE_API_KEY": "paste-your-key-here" }
    }
  }
}
```

## Keep your keys safe

Put real keys only in your own configuration file, never in a repository. The READMEs use obvious placeholders such as `paste-your-api-key-here` for that reason.
