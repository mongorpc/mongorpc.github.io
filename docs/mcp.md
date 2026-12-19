---
layout: docs
title: AI agents (MCP)
description: Let Claude, ChatGPT, Cursor and other AI agents query MongoDB through MongoRPC's built-in MCP endpoint, under the same auth and rules as your apps.
---

Start the server with `--mcp` and it serves a [Model Context Protocol](https://modelcontextprotocol.io) endpoint at `/mcp`, on the same port as the API. AI agents can then explore and query your data, and every tool call runs through the same authentication, security rules, rate limiting and logging as an SDK call.

```bash
mongorpc --mcp --jwt-secret "$JWT_SECRET" --rules rules.yaml
```

## Connect an agent

Claude Code:

```bash
claude mcp add --transport http mongorpc https://api.example.com/mcp \
  --header "Authorization: Bearer $TOKEN"
```

Clients configured with JSON (Claude Desktop, Cursor, VS Code and others):

```json
{
  "mcpServers": {
    "mongorpc": {
      "type": "http",
      "url": "https://api.example.com/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

The endpoint uses the stateless Streamable HTTP transport: no sessions, so it scales behind any load balancer.

## Tools

| Tool | Rule checked | |
|---|---|---|
| `find` | `read` | Documents matching a filter, with `sort`, `skip` and `limit` |
| `count` | `read` | Number of matching documents |
| `aggregate` | `read`; `admin` for stages other than `$match $sort $limit $skip $count $sample` | Aggregation pipeline |
| `list_collections` | `admin` | Collection names |
| `insert_documents` | `create` | With `--mcp-allow-writes` |
| `update_documents` | `update` | `$set`, `$unset`, `$inc`; with `--mcp-allow-writes` |
| `delete_documents` | `delete` | With `--mcp-allow-writes` |

Filters and pipelines are MongoDB query syntax in JSON; ObjectIds are written `{"$oid": "..."}`. Results use MongoDB Extended JSON. `find` and `aggregate` return at most `--mcp-max-results` documents (100 by default) and say when they were truncated.

## Keep agents safe

- **Give the agent a user's token, not an admin key.** An agent with Alice's short-lived JWT can see and change exactly what Alice's rules allow. Admin credentials bypass rules.
- **Writes are off by default.** Turn them on with `--mcp-allow-writes` only when needed; rules still apply to every write.
- **No server-side JavaScript.** `$where`, `$function` and `$accumulator` are refused everywhere, so a prompt-injected agent cannot run code in your database.
- When the server requires credentials (`--jwt-secret`, `--api-keys` or `--oauth-issuer` is set), unauthenticated requests get `401` with a `WWW-Authenticate: Bearer` challenge before any MCP message is read. With none of these set the server runs in anonymous mode and the MCP endpoint accepts anonymous callers too, limited only by your rules, so never expose `--mcp` that way.

Reference: [docs/mcp.md](https://github.com/mongorpc/mongorpc/blob/main/docs/mcp.md). Example: [examples/mcp](https://github.com/mongorpc/examples/tree/master/mcp).
