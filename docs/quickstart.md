---
layout: docs
title: Quickstart
description: Run MongoDB and MongoRPC with Docker, mint a token and make your first query from TypeScript, Go or curl.
---

You need Docker and Node 18 or later. This takes about five minutes.

## 1. Start MongoDB and MongoRPC

```bash
git clone https://github.com/mongorpc/examples.git && cd examples
docker compose -f infra/docker-compose.yml up -d
```

This runs MongoDB as a single-node replica set and the MongoRPC server on `localhost:50051`, with JWT sign-in, the sample [security rules](https://github.com/mongorpc/examples/blob/master/infra/rules.yaml) and the MCP endpoint turned on. A replica set is what MongoDB needs for change streams and transactions; a single node is fine for development.

## 2. Get a token

In production your identity provider (Auth0, Clerk, Firebase Auth, Supabase Auth, Cognito or your own backend) signs users in and issues a JWT, and MongoRPC verifies it. For development, mint one with the same secret the server uses:

```bash
export MONGORPC_TOKEN=$(node infra/token.mjs alice)
```

The token's `sub` claim, `alice`, is what rules see as `auth.userId`.

## 3. Make a query

With the JavaScript SDK:

```bash
npm install @mongorpc/client
```

```typescript
import { MongoRPCClient } from '@mongorpc/client';

const client = new MongoRPCClient({ address: 'localhost:50051', token: process.env.MONGORPC_TOKEN });
const todos = client.db('examples').collection('todos');

await todos.insertOne({ title: 'Try MongoRPC', done: false, owner: 'alice', createdAt: new Date() });
console.log(await todos.find({ filter: { owner: 'alice' } }));
```

The sample rules say a todo's `owner` must be the signed-in user, so try `owner: 'bob'` and the insert is refused with `PermissionDenied`.

With Go:

```go
client, _ := mongorpc.NewClient("localhost:50051", mongorpc.WithToken(os.Getenv("MONGORPC_TOKEN")))
todos := client.Database("examples").Collection("todos")
docs, err := todos.Find(ctx, mongorpc.Filter{"owner": "alice"})
```

Or with nothing but curl, through the Connect protocol's JSON encoding:

```bash
curl -s http://localhost:50051/mongorpc.v1.MongoRPC/ListDocuments \
  -H 'Content-Type: application/json' -H "Authorization: Bearer $MONGORPC_TOKEN" \
  -d '{"database":"examples","collection":"todos","filter":{"raw":{"fields":{"owner":{"stringValue":"alice"}}}}}'
```

## Next

- Run the [examples](https://github.com/mongorpc/examples): an offline-first browser app, a resumable chat, CLIs in every SDK.
- Write rules for your own collections: [Auth and rules](../auth-and-rules/).
- Deploy it: [Run the server](../server/).
