---
layout: docs
title: Go
description: Use the MongoRPC Go SDK, github.com/mongorpc/mongorpc-go/v2.
---

```bash
go get github.com/mongorpc/mongorpc-go/v2/mongorpc
```

Version 2 moved the module path to `/v2`. Replace `github.com/mongorpc/mongorpc-go/mongorpc` imports with `github.com/mongorpc/mongorpc-go/v2/mongorpc`.

## Connect

```go
import "github.com/mongorpc/mongorpc-go/v2/mongorpc"

client, err := mongorpc.NewClient("localhost:50051",
    mongorpc.WithToken(jwt),            // or mongorpc.WithAPIKey(key)
    mongorpc.WithTimeout(10*time.Second),
)
if err != nil {
    return err
}
defer client.Close()
todos := client.Database("app").Collection("todos")
```

> **No TLS yet.** The Go SDK connects without TLS today, so tokens travel in the clear. Use it against `localhost`, inside a private network, or through a local TLS-terminating sidecar until TLS support lands. The JavaScript, Dart and Kotlin SDKs support TLS.

## Read and write

```go
res, err := todos.InsertOne(ctx, mongorpc.Document{"title": "Ship it", "owner": uid, "createdAt": time.Now()})
doc, err := todos.FindByID(ctx, res.InsertedID)
open, err := todos.Find(ctx, mongorpc.Filter{"owner": uid, "done": false},
    mongorpc.FindOptions{Sort: map[string]int{"createdAt": -1}, Limit: 20})
_, err = todos.UpdateByID(ctx, res.InsertedID, mongorpc.Update{"$set": mongorpc.Document{"done": true}},
    mongorpc.WithIdempotencyKey(uuid.NewString())) // safe to retry with the same key
_, err = todos.DeleteByID(ctx, res.InsertedID)

docs, err := todos.Query().Where("owner", uid).Gte("priority", 2).SortDesc("createdAt").Limit(10).All(ctx)
```

## Change streams

```go
events, err := todos.Watch(ctx, nil, mongorpc.ChangeStreamOptions{
    ResumeAfter:   savedToken,                          // optional
    OnResumeToken: func(t []byte) { save(t) },          // persist to resume after a restart
})
for ev := range events {
    if ev.OperationType == "resync" {
        reload() // offline longer than the oplog window
        continue
    }
    apply(ev) // insert, update, replace or delete
}
```

`OnQuerySnapshot(ctx, filter, callback)` keeps a query result up to date. See [Realtime](../../realtime/).

## Admin client

```go
admin, err := mongorpc.NewAdminClient("localhost:50051", adminKey, adminSecret)
_, err = admin.Database("app").Collection("todos").CreateIndex(ctx, mongorpc.Document{"owner": 1}, nil)
```

Admin credentials bypass rules: use them in back-office tools only.

Examples: [todo-cli](https://github.com/mongorpc/examples/tree/master/go/todo-cli), [chat-stream](https://github.com/mongorpc/examples/tree/master/go/chat-stream), [admin-tools](https://github.com/mongorpc/examples/tree/master/go/admin-tools).
