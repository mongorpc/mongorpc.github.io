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

### Deletes under owner rules

A delete event carries only the deleted document's `_id`. To check it against a rule such as `existing.owner == auth.userId`, the server (2.0.1 and later) asks MongoDB for the document as it was before the delete, its *pre-image*. The owner gets the delete and nobody else does, so live queries drop deleted documents right away. Plain deletes are all you need: no soft-delete flag.

- Pre-images need MongoDB 6.0 or later. The first watch of a collection under rules turns them on for that collection (`collMod` with `changeStreamPreAndPostImages`), so the server's database user needs the `collMod` privilege. Turn this off with `--watch-pre-images=false`.
- Without a pre-image (MongoDB 5.x, pre-images off, or the `collMod` failed), a delete still arrives when the stream already sent you that document, or when the read rule checks no document field. Other deletes stay until the next re-read.
- Clients that set `full_document_before_change` in the `Watch` request also receive the deleted document in the event. Under rules it is sent only when the caller may read it.

On server 2.0.0, deletes under a rule that checks a field are never sent; upgrade, or use a soft delete (`$set: { deleted: true }`), which arrives as an update.

Protocol details: [docs/watch.md](https://github.com/mongorpc/mongorpc/blob/main/docs/watch.md).
