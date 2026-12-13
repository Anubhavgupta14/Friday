// System design track: foundations → classic designs → low-level/design-coding → Google infra papers.
// Ordered so each classic design comes right after the concepts it needs.

export interface SdConcept {
  kind: "concept";
  id: string;
  title: string;
  estMin: number;
  note: string;
  query: string;
  primer?: string; // anchor in the System Design Primer README
}
export interface SdDesign {
  kind: "design";
  id: string;
  name: string;
  focus: string;
  query: string;
}
export interface SdLld {
  kind: "lld";
  id: string;
  title: string;
  estMin: number;
  note: string;
}
export interface SdPaper {
  kind: "paper";
  id: string;
  title: string;
  estMin: number;
  note: string;
  query: string;
}
export type SdItem = SdConcept | SdDesign | SdLld | SdPaper;

export const PRIMER = "https://github.com/donnemartin/system-design-primer";

export const SYSTEM_DESIGN: SdItem[] = [
  // ── Foundations 1 ───────────────────────────────────────────
  { kind: "concept", id: "framework", title: "The 6-step interview framework", estMin: 40, query: "system design interview framework step by step",
    note: "Requirements (functional + non-functional) → estimates → API → data model → high-level diagram → deep dives and trade-offs. Interviewers score the trade-offs most." , primer: "#how-to-approach-a-system-design-interview-question" },
  { kind: "concept", id: "estimation", title: "Back-of-the-envelope estimation + latency numbers", estMin: 45, query: "back of the envelope estimation system design latency numbers",
    note: "Memorise: 1 day ≈ 10^5 s, memory read ~100 ns, SSD ~100 µs, cross-region ~100 ms. Practise turning DAU into QPS and storage.", primer: "#appendix" },
  { kind: "concept", id: "estimation-drill", title: "Estimation drills: QPS, storage, bandwidth for WhatsApp, YouTube, Google Docs", estMin: 30, query: "system design capacity estimation examples",
    note: "Do these on paper with a timer: 10 minutes each. Show units at every step." },
  { kind: "concept", id: "networking", title: "Networking: DNS, TCP vs UDP, HTTP/1.1 → 2 → 3, TLS", estMin: 45, query: "dns tcp udp http2 http3 explained system design",
    note: "Know what happens between typing a URL and the first byte.", primer: "#domain-name-system" },
  { kind: "concept", id: "realtime", title: "Real-time delivery: polling, long polling, WebSockets, SSE (and WebRTC)", estMin: 30, query: "long polling vs websockets vs server sent events",
    note: "You shipped WebRTC streaming at Pinewheel. Be ready to compare it with WebSockets and SSE in an interview." },
  { kind: "concept", id: "api", title: "API design: REST vs gRPC vs GraphQL, pagination, idempotency keys", estMin: 45, query: "api design rest grpc graphql pagination idempotency",
    note: "Cursor pagination over offset for feeds. Idempotency keys for anything that moves money.", primer: "#communication" },
  { kind: "concept", id: "lb", title: "Load balancers, reverse proxies, API gateways (L4 vs L7)", estMin: 40, query: "load balancer l4 vs l7 reverse proxy api gateway",
    note: "Round robin vs least connections vs consistent hashing. Health checks. Sticky sessions and why to avoid them.", primer: "#load-balancer" },
  { kind: "concept", id: "caching", title: "Caching: cache-aside, write-through/back, eviction, CDN, stampedes", estMin: 50, query: "caching strategies cache aside write through cache stampede",
    note: "For every cache you add, say what is cached, the TTL, how it's invalidated and what happens on a miss storm.", primer: "#cache" },
  { kind: "design", id: "url-shortener", name: "URL shortener (bit.ly)", focus: "Base62 vs hashing, read-heavy caching, custom aliases, expiry, analytics", query: "system design url shortener" },

  // ── Foundations 2: data ─────────────────────────────────────
  { kind: "concept", id: "databases", title: "Databases: SQL vs NoSQL, B-tree vs LSM indexes, isolation levels", estMin: 55, query: "sql vs nosql b tree vs lsm tree isolation levels",
    note: "You run Postgres daily. Explain why its B-tree index helps reads, and when an LSM store (Cassandra/Bigtable) wins.", primer: "#database" },
  { kind: "concept", id: "replication", title: "Replication: leader-follower, multi-leader, leaderless quorums", estMin: 45, query: "database replication leader follower quorum explained",
    note: "Know replication lag symptoms (read-your-writes) and the fixes for each." },
  { kind: "concept", id: "partitioning", title: "Partitioning: range vs hash, consistent hashing, hot keys", estMin: 45, query: "database sharding consistent hashing hot keys",
    note: "Consistent hashing with virtual nodes, and what you do about a celebrity key.", primer: "#sharding" },
  { kind: "concept", id: "cap", title: "CAP, PACELC and consistency models", estMin: 35, query: "cap theorem pacelc consistency models explained",
    note: "Strong, eventual, causal, read-your-writes. Pick per feature, not per system.", primer: "#cap-theorem" },
  { kind: "concept", id: "rate-limit-algos", title: "Rate limiting algorithms: token bucket, leaky bucket, sliding window", estMin: 35, query: "rate limiting algorithms token bucket sliding window",
    note: "Also a common Google coding question. Be able to code a token bucket in 10 minutes." },
  { kind: "design", id: "rate-limiter", name: "Distributed rate limiter", focus: "Where it sits, Redis + Lua atomicity, sliding-window counters, multi-region", query: "system design distributed rate limiter" },
  { kind: "design", id: "kv-store", name: "Distributed key-value store", focus: "Consistent hashing, replication factor, quorum R/W, hinted handoff, anti-entropy", query: "system design distributed key value store" },
  { kind: "lld", id: "lld-approach", title: "LLD approach: entities → classes → interfaces → SOLID", estMin: 40,
    note: "Google design-coding hybrids want clean classes and clear APIs. Practise naming the interfaces first." },
  { kind: "lld", id: "lld-logger", title: "Code it: log stream with duplicate suppression in a time window (reported in a 2026 Google L4 loop)", estMin: 45,
    note: "Start simple (last-printed map), then handle the twist: suppressed repeats also extend the window." },

  // ── Foundations 3: async + infra ────────────────────────────
  { kind: "concept", id: "queues", title: "Queues & streams: Kafka, pub/sub, delivery guarantees, DLQs", estMin: 50, query: "kafka vs rabbitmq pub sub at least once exactly once",
    note: "Partitions give ordering per key. At-least-once + idempotent consumers is the usual answer.", primer: "#asynchronism" },
  { kind: "concept", id: "ids", title: "Unique IDs at scale: UUID, Snowflake, ticket servers", estMin: 25, query: "snowflake id generator system design",
    note: "Know Snowflake's bit layout and the clock-skew problem." },
  { kind: "concept", id: "blob", title: "Object storage, chunked uploads, presigned URLs", estMin: 25, query: "object storage presigned url chunked upload system design",
    note: "Never stream big files through your app servers." },
  { kind: "design", id: "notification", name: "Notification system (push, SMS, email)", focus: "Fan-out workers, retries with backoff, user preferences, templates, rate limits", query: "system design notification system" },
  { kind: "design", id: "news-feed", name: "News feed / timeline (Twitter)", focus: "Fan-out on write vs read, the celebrity problem, ranking, caching timelines", query: "system design news feed twitter timeline" },
  { kind: "lld", id: "lld-parking", title: "LLD: Parking lot", estMin: 50, note: "Classes, enums, pricing strategy, concurrency on spot allocation." },
  { kind: "design", id: "chat", name: "Chat system (WhatsApp)", focus: "WebSocket gateways, ordering per chat, delivery/read receipts, offline sync, group fan-out", query: "system design whatsapp chat" },
  { kind: "concept", id: "search", title: "Search: inverted indexes, ranking basics, Elasticsearch", estMin: 35, query: "inverted index elasticsearch explained system design",
    note: "Tokenise → inverted index → score → top-K. Index updates are usually async." },
  { kind: "design", id: "autocomplete", name: "Search autocomplete / typeahead (Google Search)", focus: "Trie vs precomputed top-K per prefix, offline aggregation, caching at the edge", query: "system design typeahead autocomplete" },
  { kind: "lld", id: "lld-adserver", title: "Code it: ad server insertAd/getAd: highest score first, score decays after serving, no same ad twice in a row (reported in a 2026 Google L4 loop)", estMin: 45,
    note: "Heap + 'hold back the last served ad' trick, like Reorganize String." },

  // ── Foundations 4: reliability ──────────────────────────────
  { kind: "concept", id: "reliability", title: "Reliability: timeouts, retries + jitter, circuit breakers, SLIs/SLOs", estMin: 40, query: "circuit breaker retries exponential backoff jitter slo",
    note: "Google invented the SRE vocabulary. Use SLO and error budget correctly." },
  { kind: "concept", id: "observability", title: "Observability: metrics, logs, traces", estMin: 25, query: "observability metrics logs traces explained",
    note: "What would you put on the dashboard and what would you page on?" },
  { kind: "concept", id: "auth", title: "Auth: sessions vs JWT, OAuth 2.0, encryption in transit/at rest", estMin: 30, query: "jwt vs session oauth2 explained",
    note: "You built role-gated admin controls with Supabase. Explain how row-level security fits." },
  { kind: "design", id: "web-crawler", name: "Web crawler", focus: "URL frontier, politeness per host, dedup with Bloom filters, robots.txt, re-crawl scheduling", query: "system design web crawler" },
  { kind: "design", id: "toll-billing", name: "Toll highway billing (reported in a 2026 Google L4 loop)", focus: "Gantry events → match entry/exit, late/duplicate events, idempotent charging, monthly invoices", query: "system design toll billing event processing" },
  { kind: "lld", id: "lld-elevator", title: "LLD: Elevator system", estMin: 50, note: "State machine per elevator, a dispatcher strategy, and how you'd test it." },
  { kind: "concept", id: "coordination", title: "Coordination: leader election, Raft intuition, distributed locks, leases", estMin: 50, query: "raft consensus explained leader election distributed lock",
    note: "Know why a Redis lock alone is unsafe and what fencing tokens fix." },
  { kind: "design", id: "job-scheduler", name: "Distributed job scheduler / cron", focus: "Leases, at-least-once execution, retries, priorities, exactly-once side effects", query: "system design distributed job scheduler" },
  { kind: "concept", id: "geo", title: "Geospatial indexing: geohash, quadtree, S2", estMin: 30, query: "geohash quadtree s2 geometry system design",
    note: "S2 is Google's. Mention it in a proximity design." },
  { kind: "design", id: "proximity", name: "Proximity service (Yelp / nearby drivers)", focus: "Geo index choice, read-heavy queries, frequent location updates", query: "system design proximity service yelp uber" },
  { kind: "design", id: "video", name: "Video streaming (YouTube)", focus: "Upload → transcoding DAG → CDN, adaptive bitrate, view counts", query: "system design youtube video streaming" },
  { kind: "lld", id: "lld-fs", title: "LLD: in-memory file system (mkdir, ls, addContent, readContent)", estMin: 50, note: "Trie of directories. Write the class first, then the methods." },
  { kind: "design", id: "drive", name: "File storage & sync (Google Drive / Dropbox)", focus: "Chunking + dedup, metadata DB, sync conflicts, notifications to clients", query: "system design google drive dropbox" },
  { kind: "design", id: "top-k", name: "Top-K / trending (heavy hitters)", focus: "Count-min sketch, windowed aggregation, stream processing vs batch", query: "system design top k heavy hitters" },
  { kind: "design", id: "booking", name: "Ticket / hotel booking", focus: "Preventing double booking: row locks vs optimistic concurrency vs holds with TTL", query: "system design ticket booking concurrency" },
  { kind: "lld", id: "lld-wallet", title: "LLD: wallet with concurrent transfers (locks, deadlock avoidance)", estMin: 45, note: "Lock ordering by account id. Idempotent transfer ids." },
  { kind: "design", id: "payments", name: "Payment system", focus: "Idempotency, double-entry ledger, PSP webhooks, reconciliation (you built Razorpay subscriptions)", query: "system design payment system" },
  { kind: "design", id: "ad-clicks", name: "Ad click aggregation", focus: "Near-real-time counts, dedup, Lambda vs Kappa, reconciliation", query: "system design ad click aggregation" },
  { kind: "design", id: "docs", name: "Collaborative editor (Google Docs)", focus: "OT vs CRDT intuition, presence, version history", query: "system design google docs collaborative editing" },
  { kind: "design", id: "metrics", name: "Metrics & monitoring system", focus: "Time-series storage, downsampling, alert evaluation", query: "system design metrics monitoring time series" },

  // ── Google infra literacy (L4 bonus) ────────────────────────
  { kind: "paper", id: "gfs", title: "Google paper, summary level: GFS → Colossus", estMin: 35, query: "google file system paper explained", note: "Single master + chunkservers. Why append-heavy workloads shaped it." },
  { kind: "paper", id: "mapreduce", title: "Google paper, summary level: MapReduce", estMin: 30, query: "mapreduce paper explained", note: "Map, shuffle, reduce. Stragglers and backup tasks." },
  { kind: "paper", id: "bigtable", title: "Google paper, summary level: Bigtable", estMin: 35, query: "bigtable paper explained", note: "Sorted rows, tablets, SSTables. This is the LSM tree you learned, at scale." },
  { kind: "paper", id: "spanner", title: "Google paper, summary level: Spanner & TrueTime", estMin: 40, query: "spanner truetime explained", note: "External consistency from bounded clock uncertainty." },
  { kind: "paper", id: "borg", title: "Google paper, summary level: Borg → Kubernetes", estMin: 30, query: "google borg paper explained kubernetes", note: "You've deployed on k8s. Connect the dots." },
];
