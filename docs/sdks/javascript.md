---
layout: docs
title: JavaScript and TypeScript
description: Use @mongorpc/client in browsers, Node, Deno, Bun, Cloudflare Workers and Vercel Edge, with live queries and offline sync.
---

`@mongorpc/client` runs anywhere `fetch` does: browsers, Node 18+, Deno, Bun, Cloudflare Workers and Vercel Edge. It speaks the [Connect protocol](https://connectrpc.com/docs/protocol), so no proxy is needed.

```bash
npm install @mongorpc/client
```

## Connect

```typescript
import { MongoRPCClient } from '@mongorpc/client';

const client = new MongoRPCClient({
  baseUrl: 'https://api.example.com', // or address: 'localhost:50051'
  token: jwt,                         // a user's JWT; or apiKey for services
});
const todos = client.db('app').collection<Todo>('todos');

type Todo = { _id?: string; title: string; done: boolean; owner: string; createdAt: Date };
```

Use a `type` alias (not an `interface`) for document types.

## Read and write

```typescript
const { insertedId } = await todos.insertOne({ title: 'Ship it', done: false, owner: uid, createdAt: new Date() });
const one = await todos.findById(insertedId);
const open = await todos.find({ filter: { owner: uid, done: false }, sort: { createdAt: -1 }, limit: 20 });
await todos.updateById(insertedId, { $set: { done: true } });
await todos.deleteById(insertedId);

// Fluent queries
const recent = await todos.query().where('owner', uid).sortDesc('createdAt').limit(10).toArray();

// Aggregation (admin or a rule without `existing`)
const stats = await todos.aggregate([{ $group: { _id: '$done', n: { $sum: 1 } } }]);
```

There is also a Firebase-style functional API (`collection`, `addDoc`, `getDocs`, `query`, `where`, `orderBy`) and `FieldValue` helpers; see the [README](https://github.com/mongorpc/mongorpc-js#readme).

## Live data

```typescript
for await (const snap of todos.onQuerySnapshot({ owner: uid, done: false })) {
  render(snap.documents);
}
```

`onSnapshot(id)` follows one document and `watch()` gives you the raw change events. All three reconnect on their own and resume without missing a change. See [Realtime](../../realtime/).

## Offline

Pass `offline: { store: indexedDBStore('my-app') }` and reads fall back to a local cache, writes by id are applied locally and queued, and the queue replays with idempotency keys when the connection returns. See [Offline and retries](../../offline/).

## Retry-safe writes

```typescript
const key = crypto.randomUUID(); // create it once, before the first attempt
await counters.updateById(id, { $inc: { views: 1 } }, { idempotencyKey: key });
```

On a timeout, retry with the same `key`: the server applies the write once (keys are kept for 24 hours by default).

## Options

| Option | |
|---|---|
| `address` / `baseUrl` | `host:port`, or a full URL |
| `token` / `apiKey` | Sent as `Authorization: Bearer` / `x-api-key` |
| `protocol` | `'connect'` (default) or `'grpc-web'` |
| `useBinaryFormat` | `false` for JSON on the wire (handy in devtools) |
| `transport` | Your own Connect transport, for example gRPC over HTTP/2 with `@connectrpc/connect-node` |
| `offline` | Turn on the offline cache and write queue |

Keep `MongoRPCAdminClient` (admin key and secret) on servers only.

Example: [browser-todo](https://github.com/mongorpc/examples/tree/master/ts/browser-todo), [node-cli](https://github.com/mongorpc/examples/tree/master/ts/node-cli).
