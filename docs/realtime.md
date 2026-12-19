---
layout: docs
title: Realtime
description: Resumable change streams and live queries that survive disconnects and never miss a change.
---

Every SDK can follow a collection, a query or a single document as it changes. Streams survive network drops: the client reconnects and resumes exactly where it left off. MongoDB must run as a replica set (Atlas always does).

## Live queries

The simplest way in. You get the current result, then a new one after every change that affects it:

```typescript
// JavaScript
for await (const snap of todos.onQuerySnapshot({ owner: uid, done: false })) render(snap.documents);
```

Each loop keeps running until you `break`, so give every subscription its own task:

```typescript
// A single document, in its own task
(async () => {
  for await (const doc of todos.onSnapshot(id)) renderOne(doc.data);
})();
```

```dart
// Dart / Flutter
StreamBuilder(stream: todos.onQuerySnapshot({'owner': uid}), builder: ...);
```

```swift
// Swift
for try await snapshot in todos.onQuerySnapshot(["owner": uid]) { render(snapshot.documents) }
```

```kotlin
// Kotlin
todos.onQuerySnapshot(mapOf("owner" to uid)).collect { render(it) }
```

Go has `OnQuerySnapshot(ctx, filter, callback)`.

## Change events

For full control, `watch()` yields `insert`, `update`, `replace` and `delete` events with `documentKey`, `fullDocument` and `clusterTime`:

```typescript
for await (const change of todos.watch({
  resumeAfter: savedToken,                 // continue a previous session (optional)
  onResumeToken: (t) => persist(t),        // called once the change before it is handled
})) {
  if (change.operationType === 'resync') { await reloadEverything(); continue; }
  apply(change);
}
```

### How resuming works

- The server sends a resume token when the stream opens, with every change, and as a heartbeat every `--watch-heartbeat` (10 seconds) when there is nothing else to send.
- On a network error the SDK reconnects with jittered exponential backoff and resumes after the last token, so no change is lost. Save the token yourself (`onResumeToken`) to resume after an app restart too.
- If the client was away longer than MongoDB's oplog keeps history, the server cannot resume. The SDK then opens a fresh stream and gives you a `resync` event: re-read your data. Size the oplog for the longest time a device may be offline.
- A resumed stream can repeat the last change you handled, so apply changes idempotently, keyed by `documentKey._id`.

### Rules

Each change is checked against the collection's `read` rule with `existing` set to the changed document, so users only see changes to documents they may read. Callers under rules may pass only `$match` stages in a watch pipeline.

> **Deletes and owner rules.** A delete event carries only the deleted document's `_id`, not its fields. A read rule that checks a field, such as `existing.owner == auth.userId`, cannot be decided for it, so the event is not sent. Live queries under such rules keep a deleted document until the next re-read (for example after a `resync`). If your app needs deletes to show up live, use a soft delete (`$set: { deleted: true }`), which arrives as an update.

Protocol details: [docs/watch.md](https://github.com/mongorpc/mongorpc/blob/main/docs/watch.md).
