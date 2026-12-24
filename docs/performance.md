# Performance targets and measurement

Targets, not claimed results: dashboard initial JS <200KB gzip; editor <400KB excluding lazy diagrams/voice; typing p95 input-to-render <50ms representative device; normal canvas ~60 FPS. No voice/React Flow in dashboard initial bundle, duplicate sockets, per-keystroke complete serialization or unbounded room caches.

Fixtures: short document, 10,000 words, multiple diagram previews, 100 nodes/150 edges, 3-5 collaborative clients, 3-5 voice participants, temporary network failures. Record browser/device, build mode, payload sizes, long tasks, frame times, memory after open/close cycles, room write rate, reconnect duration and pending-save latency.

Use build chunk sizes plus gzip for transfer estimates; runtime tests and browser traces for latency. Dynamic imports alone do not prove a feature is absent from entry bundles; inspect generated imports. Memoize shape/edge registries and patch per-ID bindings. Asset files use references and bounded uploads. DO compaction runs by threshold, not every keystroke. See [testing](testing.md) and actual [report](phase-0-report.md).
