---
layout: docs
title: Swift
description: Use mongorpc-swift with async/await on iOS, macOS and Linux.
---

Add the package with Swift Package Manager:

```swift
.package(url: "https://github.com/mongorpc/mongorpc-swift.git", from: "2.0.0")
// target dependency:
.product(name: "MongoRPC", package: "mongorpc-swift")
```

Requires Swift 6.2, iOS 15 or macOS 12.

## Connect

```swift
import MongoRPC

let client = MongoRPC(host: "localhost", port: 50051, token: jwt)
let todos = client.database("app").collection("todos")
```

> **No TLS yet.** The Swift SDK connects without TLS today, so tokens travel in the clear. Use it against `localhost`, inside a private network, or through a local TLS-terminating sidecar until TLS support lands. The JavaScript, Dart and Kotlin SDKs support TLS.

## Read and write

```swift
let id = try await todos.insertOne(["title": "Ship it", "owner": uid, "done": false])
let todo = try await todos.findById(id!)
let open = try await todos.find(["owner": uid, "done": false], limit: 20)
try await todos.updateById(id!, update: ["$set": ["done": true]])
try await todos.deleteById(id!)
```

Documents are `[String: Any]`. From mongorpc-swift 2.0.1, `Date`, `Data` and `UUID` are stored as BSON dates, binary and UUIDs (this needs server 2.0.1).

## Live data

```swift
var options = WatchOptions(resumeAfter: savedToken)
options.onResumeToken = { save($0) }
for try await change in todos.watch(options: options) {
    if change.value["operationType"] as? String == "resync" { await reload(); continue }
    apply(change.value)
}

for try await snapshot in todos.onQuerySnapshot(["owner": uid]) {
    render(snapshot.documents)
}
```

Leaving the loop or cancelling its task closes the stream. See [Realtime](../../realtime/).

Example: [swift/CLI](https://github.com/mongorpc/examples/tree/master/swift/CLI).
