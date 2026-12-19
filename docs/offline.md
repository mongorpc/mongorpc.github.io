---
layout: docs
title: Offline and retries
description: Offline cache and write queue in the JavaScript SDK, and idempotency keys for retry-safe writes in every SDK.
---

## Offline cache (JavaScript)

Turn it on and the app keeps working without a connection:

```typescript
import { MongoRPCClient, indexedDBStore } from '@mongorpc/client';

const client = new MongoRPCClient({
  baseUrl: 'https://api.example.com',
  token,
  offline: {
    store: indexedDBStore('my-app'),       // memoryStore() in Node and tests
    onSyncError: ({ write, error }) => toast(`Could not save: ${error.message}`),
  },
});
const todos = client.db('app').collection<Todo>('todos');

// Keep the UI in sync (runs until you break out of the loop).
(async () => {
  for await (const snap of todos.onQuerySnapshot({ owner: uid })) {
    render(snap.documents, snap.metadata); // { fromCache, hasPendingWrites }
  }
})();

// Elsewhere, for example in a click handler:
await todos.insertOne({ title: 'Works offline', done: false, owner: uid, createdAt: new Date() });
```

What happens:

- **Reads** go to the server and fall back to the cache when it cannot be reached. Pass `{ source: 'cache' }` or `{ source: 'server' }` to choose. Filters using `$eq $ne $gt $gte $lt $lte $in $nin $exists $and $or $nor` are answered from cached documents; others return their last server result.
- **Writes by id** (`insertOne`, `updateById`, `deleteById`, and `updateOne`/`deleteOne` by `_id`) apply locally at once and queue. The queue replays in order when the connection returns. Inserts get a client-generated ObjectId, so a replay never creates a duplicate.
- **Conflicts**: the server wins, and your pending writes are re-applied on top. A write the server rejects (for example by a rule) is dropped, its local effect undone, and reported to `onSyncError`.
- `await client.waitForPendingWrites()` resolves once the queue is empty. A write the server rejected also leaves the queue, so check `onSyncError` before telling the user everything was saved; `client.pendingWriteCount()` shows what is left. Call `client.clearPersistence()` on sign-out. The cache is kept per user (the token's `sub`).
- Use one client per store. Two tabs sharing one IndexedDB store can both send the same queued write.

Try it in the [browser-todo example](https://github.com/mongorpc/examples/tree/master/ts/browser-todo): set DevTools to Offline, make changes, go back online.

Offline caching for the Dart, Swift and Kotlin SDKs is planned.

## Retry-safe writes (all SDKs)

A write that times out may or may not have been applied. Give it an **idempotency key** and retry with the same key: the server applies it once and returns the first result to every retry, so `$inc` and `$push` never double-apply. This holds while the key is kept: 24 hours by default (`--idempotency-ttl`, see below).

Create the key once, before the first attempt, and reuse it for every retry of that write:

```typescript
const key = crypto.randomUUID();           // keep it until the write is confirmed
await orders.insertOne(order, { idempotencyKey: key });
// on a timeout: retry with the same `key`, not a new one
```

```go
todos.UpdateByID(ctx, id, mongorpc.Update{"$inc": map[string]any{"n": 1}}, mongorpc.WithIdempotencyKey(key))
```

```dart
await todos.updateById(id, {'\$inc': {'n': 1}}, idempotencyKey: key);
```

```swift
try await todos.updateById(id, update: ["$inc": ["n": 1]], idempotencyKey: key)
```

```kotlin
todos.updateById(id, mapOf("\$inc" to mapOf("n" to 1)), idempotencyKey = key)
```

- Supported on create, update and delete (single and many). Keys are scoped to the caller.
- The write and the key are committed in one transaction, so MongoDB must be a replica set.
- Keys are kept for `--idempotency-ttl` (24 hours by default) in `mongorpc_internal.idempotency_keys`, which stores only ids, counts and hashes.
- The JavaScript offline queue adds a key to every queued write for you.

Details: [docs/idempotency.md](https://github.com/mongorpc/mongorpc/blob/main/docs/idempotency.md).
