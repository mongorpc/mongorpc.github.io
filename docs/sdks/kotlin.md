---
layout: docs
title: Kotlin
description: Use mongorpc-kt with coroutines and Flow on the JVM and Android.
---

`mongorpc-kt` uses coroutines and `Flow`, and runs on the JVM (17+) and Android (gRPC over OkHttp).

## Install

Releases will be published to Maven Central as `io.github.mongorpc:mongorpc-kt`:

```kotlin
dependencies {
    implementation("io.github.mongorpc:mongorpc-kt:2.0.0")
}
```

Until the first Maven Central release is out, build it from source and publish it to your local Maven repository:

```bash
git clone --recurse-submodules https://github.com/mongorpc/mongorpc-kt.git
cd mongorpc-kt && ./gradlew publishToMavenLocal
```

## Use

```kotlin
val client = MongoRPC("localhost:50051", token = jwt)   // plaintext; plaintext = false for TLS
val todos = client.database("app").collection("todos")

val id = todos.insertOne(mapOf("title" to "Ship it", "owner" to uid, "done" to false, "createdAt" to Instant.now()))
todos.updateById(id, mapOf("\$set" to mapOf("done" to true)), idempotencyKey = UUID.randomUUID().toString())
val open = todos.find(mapOf("owner" to uid, "done" to false))
todos.deleteById(id)
client.close()
```

## Live data

```kotlin
todos.watch(options = WatchOptions(onResumeToken = { save(it) })).collect { change ->
    when (change.operationType) {
        "resync" -> reload()
        "delete" -> remove(change.documentId)
        else -> upsert(change.fullDocument)
    }
}
```

`onSnapshot(id)` and `onQuerySnapshot(filter)` emit the current document or results and re-emit on every change. See [Realtime](../../realtime/) and the [README](https://github.com/mongorpc/mongorpc-kt#readme).
