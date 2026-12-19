---
layout: docs
title: Migrate from the Atlas Data API and Device Sync
description: Move apps off the retired MongoDB Atlas Data API, HTTPS Endpoints and Device Sync to MongoRPC, keeping your data where it is.
---

MongoDB retired the Atlas **Data API**, **HTTPS Endpoints** and **Device Sync** (with the Atlas Device SDKs) on September 30, 2025 ([MongoDB's notice](https://www.mongodb.com/docs/atlas/app-services/deprecation/)). MongoRPC covers the same ground as an open-source server you run yourself, and it works with your existing Atlas cluster: your data does not move.

| Atlas App Services | MongoRPC |
|---|---|
| Data API (`/action/find`, `/action/insertOne`, ...) | The SDKs, or plain JSON over HTTP ([Connect](../browser-and-edge/#plain-http-and-json)) |
| HTTPS Endpoints and Functions | Your own backend or edge functions calling an SDK |
| App Services authentication | Your identity provider's JWTs, verified by the server ([Auth](../auth-and-rules/)) |
| Rules and roles | CEL security rules per collection |
| Device Sync and Realm SDKs | Live queries in every SDK, plus offline cache and sync in the JavaScript SDK |
| Database Triggers | `watch()` in a worker process, resumable from a saved token |

## 1. Run MongoRPC next to your cluster

Point it at the same Atlas cluster. Atlas clusters are replica sets, so change streams and idempotent writes work out of the box.

```bash
docker run -d -p 50051:50051 \
  -e MONGODB_URI='mongodb+srv://mongorpc:<password>@cluster0.xxxxx.mongodb.net/' \
  -e MONGORPC_JWT_SECRET="$JWT_SECRET" \
  -e MONGORPC_RULES=/etc/mongorpc/rules.yaml \
  -v "$PWD/rules.yaml:/etc/mongorpc/rules.yaml:ro" \
  ghcr.io/mongorpc/mongorpc:2
```

Create a dedicated Atlas database user for it, and allow the server's IP in the Atlas network access list. Put it behind TLS ([Run the server](../server/)). Run it in the same cloud region as the cluster for the lowest latency.

## 2. Replace authentication

The Data API took an `apiKey` header, or a user access token from App Services auth.

- **Server-to-server callers** that used a Data API key: start MongoRPC with `--api-keys` and send the key as `x-api-key`. API keys identify a service, not a user, so their access is decided by rules that do not depend on `auth.userId`.
- **Apps acting for users**: sign users in with your identity provider and pass its JWT as the `token` option. If you used App Services email/password or anonymous auth, move to a provider (Auth0, Clerk, Firebase Auth, Supabase Auth, Cognito) or your own backend first.

## 3. Translate rules

App Services roles become CEL rules. A typical "users own their documents" role:

```json
{ "name": "owner", "apply_when": {}, "read": { "owner_id": "%%user.id" }, "write": { "owner_id": "%%user.id" } }
```

becomes:

```yaml
rules:
  - path: "app/items"
    operation: read
    allow: "existing.owner_id == auth.userId"
  - path: "app/items"
    operation: create
    allow: "incoming.owner_id == auth.userId"
  - path: "app/items"
    operation: update
    allow: "existing.owner_id == auth.userId && incoming.all(op, op in ['$set', '$unset', '$inc', '$push', '$pull', '$addToSet'] && !('owner_id' in incoming[op]))"
  - path: "app/items"
    operation: delete
    allow: "existing.owner_id == auth.userId"
```

`%%user.id` becomes `auth.userId` (the JWT's `sub`), `%%user.data.email` becomes `auth.email`, and custom user data comes from JWT claims as `auth.claims.<name>`. Rules that check the stored document on update and delete need server 2.0.1 or later. The update rule also stops a caller from changing `owner_id` with any operator. Field-level permissions have no direct equivalent yet. A projection in your app's queries only hides fields from your own UI, because a caller who may read a document can ask for all of its fields. Move sensitive fields into a separate collection with its own rules, or serve them from your backend.

## 4. Replace Data API calls

### Action by action

| Data API action | JavaScript SDK | HTTP (Connect JSON) |
|---|---|---|
| `findOne` | `coll.findOne(filter)` | `GetDocument` (by id), `ListDocuments` with `pageSize: 1` |
| `find` | `coll.find({ filter, projection, sort, limit, skip })` | `ListDocuments` |
| `insertOne` | `coll.insertOne(doc)` | `CreateDocument` |
| `insertMany` | `coll.insertMany(docs)` | `InsertMany` |
| `updateOne` / `updateMany` | `coll.updateOne(filter, update)` / `updateMany` | `UpdateDocument` (by id) / `UpdateMany` |
| `deleteOne` / `deleteMany` | `coll.deleteOne(filter)` / `deleteMany` | `DeleteDocument` (by id) / `DeleteMany` |
| `aggregate` | `coll.aggregate(pipeline)` | `Aggregate` (streaming; use an SDK) |

`dataSource` goes away: one MongoRPC server talks to one cluster. `database` and `collection` stay.

### Before and after

Before, with `fetch` and the Data API:

```typescript
const res = await fetch(`${DATA_API_URL}/action/find`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', apiKey: DATA_API_KEY },
  body: JSON.stringify({
    dataSource: 'Cluster0', database: 'shop', collection: 'orders',
    filter: { status: 'open' }, sort: { createdAt: -1 }, limit: 20,
  }),
});
const { documents } = await res.json();
```

After, with `@mongorpc/client` (same runtimes: browsers, Node, Workers, Vercel Edge):

```typescript
import { MongoRPCClient } from '@mongorpc/client';

const client = new MongoRPCClient({ baseUrl: MONGORPC_URL, apiKey: MONGORPC_API_KEY });
const documents = await client.db('shop').collection('orders')
  .find({ filter: { status: 'open' }, sort: { createdAt: -1 }, limit: 20 });
```

### A drop-in adapter

To migrate many call sites at once, route them through one function that takes the Data API's action and body and returns the Data API's response shape:

```typescript
import { MongoRPCClient } from '@mongorpc/client';

export function createDataApi(options: { baseUrl: string; apiKey?: string; token?: string }) {
  const client = new MongoRPCClient(options);
  return async function dataApi(action: string, body: any): Promise<any> {
    const coll = client.db(body.database).collection(body.collection);
    switch (action) {
      case 'findOne': {
        const [document = null] = await coll.find({ filter: body.filter, projection: body.projection, limit: 1 });
        return { document };
      }
      case 'find':
        return { documents: await coll.find({ filter: body.filter, projection: body.projection, sort: body.sort, limit: body.limit, skip: body.skip }) };
      case 'insertOne':
        return { insertedId: (await coll.insertOne(body.document)).insertedId };
      case 'insertMany':
        return { insertedIds: (await coll.insertMany(body.documents)).insertedIds };
      case 'updateOne':
      case 'updateMany': {
        const r = action === 'updateOne' ? await coll.updateOne(body.filter, body.update) : await coll.updateMany(body.filter, body.update);
        return { matchedCount: r.matchedCount, modifiedCount: r.modifiedCount };
      }
      case 'deleteOne':
      case 'deleteMany': {
        const r = action === 'deleteOne' ? await coll.deleteOne(body.filter) : await coll.deleteMany(body.filter);
        return { deletedCount: r.deletedCount };
      }
      case 'aggregate':
        return { documents: await coll.aggregate(body.pipeline) };
      default:
        throw new Error(`Unsupported Data API action: ${action}`);
    }
  };
}

// const dataApi = createDataApi({ baseUrl: MONGORPC_URL, apiKey: MONGORPC_API_KEY });
// const { documents } = await dataApi('find', { database: 'shop', collection: 'orders', filter: { status: 'open' } });
```

Differences to check while migrating:

- **ObjectIds** are plain 24-character hex strings in the SDKs (`_id: '65f...'`), where the Data API used Extended JSON (`{"$oid": "65f..."}`). Convert `{"$oid": x}` to `x` in filters.
- **Dates** are JavaScript `Date` objects instead of `{"$date": ...}`.
- `upsert` on `updateOne` is not in the JavaScript SDK yet; use `UpdateDocument` with `"upsert": true` over HTTP, which is atomic. Don't emulate it with find-then-insert: two callers can both find nothing and both insert. If you must, add a unique index on the matched fields and retry the update when the insert fails with `already_exists`.
- **Errors** are exceptions with a status code (`permission_denied`, `unauthenticated`, `invalid_argument`) instead of HTTP 4xx JSON bodies.

## 5. Replace Device Sync

Device Sync kept a local Realm database on each device in sync with Atlas. MongoRPC splits that into pieces you can adopt one at a time:

| Device Sync | MongoRPC |
|---|---|
| Flexible sync subscriptions (`subscriptions.add(query)`) | `onQuerySnapshot(filter)` in any SDK: current results, then updates |
| Live objects and change listeners | `onSnapshot(id)`, `onQuerySnapshot(filter)`, `watch()` |
| Offline reads and writes | JavaScript SDK `offline: { store }`: IndexedDB cache, queued writes, replay on reconnect |
| Conflict resolution | Server wins; your pending writes are re-applied on top, and rejected writes are reported |
| Sync permissions | Security rules, checked on every read, write and change event |
| Client reset | A `resync` event when a device was offline longer than the oplog window |

What to plan for:

- **Web and React Native** (JavaScript): the offline cache gives you local-first reads and writes, with idempotent replay so a retried write is applied once.
- **Flutter, Swift, Kotlin**: live queries and resumable streams are built in, but there is no on-device database yet. Cache what the app needs (for example in SQLite, Hive, SwiftData or Room) from `onQuerySnapshot`, and send writes with idempotency keys so retries after a lost connection are safe. Offline caching in these SDKs is planned.
- **Schema**: Realm object models become plain documents. Keep your MongoDB collections as they are; the Realm schema in App Services is not needed.
- **Embedded and linked objects**: embedded objects are nested documents; links become ids you query.

## 6. Replace Triggers and Functions

- **Database triggers**: run a small worker that calls `watch()` on the collection and saves the resume token after each change, so it continues exactly where it stopped after a restart or deploy. See [Realtime](../realtime/).
- **Scheduled triggers**: use your platform's scheduler (cron, Cloud Scheduler, GitHub Actions) to run a script with an SDK.
- **Functions and HTTPS Endpoints**: move the logic to your backend or an edge function that uses an SDK with an API key, and keep business rules there.

## Cutover checklist

1. Run MongoRPC against the cluster and load your rules.
2. Point a staging build of each app at MongoRPC and run your tests.
3. Switch production clients over (feature flag or new app release).
4. Watch Prometheus metrics (`:9090/metrics`) and logs for `PermissionDenied` spikes, which usually mean a missing rule.
5. Remove the App Services app.

Questions or a case this guide does not cover? [Open an issue](https://github.com/mongorpc/mongorpc/issues).
