// System design course. The spine is Gaurav Sen's "System Design Playlist", in his order, the same
// way Pratyush's sheet is the spine for DSA. Each session = his video(s) + reading on what the video
// skips + interview questions, with full designs slotted in once you've seen the pieces they need.
//
// Task ids are stable: they're what your saved progress points at. Never rename or remove one.
// The only changes to his order: capacity estimation (#19) comes before the first full design, and
// "5 tips" (#25) sits with the final mocks. #26 is a tour of his paid course, so it isn't scheduled.

import type { Link } from "../lib/types";

export const GS_PLAYLIST = "https://www.youtube.com/playlist?list=PLMCXHnjXnTnvo6alSjVkgxV-VH6EPyvoX";
export const PRIMER = "https://github.com/donnemartin/system-design-primer";

const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`;
const HI = "https://www.hellointerview.com/learn/system-design";
const SRE = "https://sre.google/sre-book";
const PAPER = "https://research.google/pubs";
const LLD = "https://github.com/ashishps1/awesome-low-level-design/blob/main/problems";

const gaurav = (id: string): Link => ({ label: "Gaurav Sen", url: watch(id) });
const read = (label: string, url: string): Link => ({ label, url });
const primer = (anchor: string): Link => ({ label: "Primer", url: PRIMER + anchor });

/** A video from the playlist. `n` is its position there. */
export interface SdVideo {
  kind: "video";
  n: number;
  yt: string;
  title: string;
  sec: number;
  note: string;
  /** For his full designs: do your own attempt (this task id) first. */
  after?: string;
}
/** A topic the video doesn't cover deeply enough for an interview. First link is the main one. */
export interface SdConcept {
  kind: "concept";
  id: string;
  title: string;
  estMin: number;
  note: string;
  links: Link[];
}
/** Interview questions on the session, answered out loud. The tutor can quiz you on them. */
export interface SdQuestions {
  kind: "questions";
  id: string;
  title: string;
  estMin: number;
  questions: string[];
}
/** A full design: attempt on paper (-a), then compare with references (-b). */
export interface SdDesign {
  kind: "design";
  id: string;
  name: string;
  focus: string;
  links: Link[];
  compareMin?: number;
  /** No -b step: the playlist video right after it is the comparison. */
  attemptOnly?: boolean;
}
export interface SdLld {
  kind: "lld";
  id: string;
  title: string;
  estMin: number;
  note: string;
  links?: Link[];
}
export interface SdPaper {
  kind: "paper";
  id: string;
  title: string;
  estMin: number;
  note: string;
  links: Link[];
}
export interface SdMock {
  kind: "mock";
  n: number;
}
export type SdItem = SdVideo | SdConcept | SdQuestions | SdDesign | SdLld | SdPaper | SdMock;

export interface SdSession {
  title: string;
  items: SdItem[];
}

export const SD_SESSIONS: SdSession[] = [
  // ── Part 1: building blocks ─────────────────────────────────
  {
    title: "Start here",
    items: [
      { kind: "concept", id: "framework", title: "The 6-step interview framework", estMin: 40,
        note: "Requirements (functional + non-functional) → estimates → API → data model → high-level diagram → deep dives and trade-offs. Interviewers score the trade-offs most.",
        links: [read("Delivery framework", `${HI}/in-a-hurry/delivery`), primer("#how-to-approach-a-system-design-interview-question")] },
      { kind: "video", n: 1, yt: "SqcXvc3ZmRU", sec: 562, title: "System Design Primer: how to start with distributed systems", note: "The pizza-parlour analogy. Write down each of the 10 terms and one line on what problem it solves." },
      { kind: "video", n: 2, yt: "xpDnVSmNFX0", sec: 476, title: "Horizontal vs. vertical scaling", note: "Make a two-column table: load balancing, failure, consistency, speed of calls, limits." },
      { kind: "questions", id: "scaling", title: "Scaling basics", estMin: 15, questions: [
        "Your single server hits 90% CPU. When would you scale up first, and when would you scale out?",
        "What has to change in an app before you can run 10 copies of it? Think sessions, uploaded files and cron jobs.",
        "What's the difference between a functional and a non-functional requirement? Give two of each for Instagram.",
        "Why does horizontal scaling make data consistency harder?",
      ] },
    ],
  },
  {
    title: "Load balancing and consistent hashing",
    items: [
      { kind: "video", n: 3, yt: "K0Ta65OqQkY", sec: 830, title: "What is load balancing?", note: "Focus on why hash(request) % N breaks when N changes." },
      { kind: "video", n: 4, yt: "zaRkONvyGr8", sec: 650, title: "What is consistent hashing and where is it used?", note: "Draw the ring. Then add a server and mark exactly which keys move." },
      { kind: "concept", id: "lb", title: "Load balancers in practice: L4 vs L7, reverse proxies, API gateways", estMin: 30,
        note: "Round robin vs least connections vs consistent hashing. Health checks. Sticky sessions and why to avoid them.",
        links: [read("API gateway deep dive", `${HI}/deep-dives/api-gateway`), gaurav("RbMxB_Cyx6A"), primer("#load-balancer")] },
      { kind: "questions", id: "lb", title: "Load balancing", estMin: 20, questions: [
        "With 4 cache servers and hash % N, you add a fifth. Roughly what share of keys move? What about with consistent hashing?",
        "What do virtual nodes fix on the hash ring?",
        "The load balancer is itself one machine. What happens when it dies?",
        "When do you need L7 routing instead of L4?",
        "WebSocket connections last for hours. Why is round robin a poor fit, and what would you use?",
      ] },
    ],
  },
  {
    title: "Queues, microservices and the network",
    items: [
      { kind: "video", n: 5, yt: "oUJbuFMyBDk", sec: 599, title: "What is a message queue and where is it used?", note: "Note the four jobs of a queue in the pizza shop: persist, assign, detect failure, reassign." },
      { kind: "video", n: 6, yt: "qYhRvH9tJKw", sec: 499, title: "Microservice architecture vs monolith", note: "Know when NOT to split. Interviewers like hearing the case for a monolith." },
      { kind: "concept", id: "networking", title: "Networking: DNS, TCP vs UDP, HTTP/1.1 → 2 → 3, TLS", estMin: 45,
        note: "Know what happens between typing a URL and the first byte.",
        links: [read("Networking essentials", `${HI}/core-concepts/networking-essentials`), read("HPBN book", "https://hpbn.co/"), primer("#domain-name-system")] },
      { kind: "questions", id: "services", title: "Queues and services", estMin: 20, questions: [
        "A user uploads a photo and you need 5 thumbnails. Why use a queue instead of doing it inside the request?",
        "A worker crashes halfway through a job. How does the job still get done, and could it run twice?",
        "You're a 4-person startup. Monolith or microservices? Defend it.",
        "Walk me through what happens from typing google.com to seeing the page.",
        "Service A calls B, which calls C. C becomes slow. What does the user see, and how do you contain it?",
      ] },
    ],
  },
  {
    title: "Sharding and caching",
    items: [
      { kind: "video", n: 7, yt: "5faMjKuB9bc", sec: 536, title: "What is database sharding?", note: "Write down the two problems he raises: joins across shards, and a fixed number of shards." },
      { kind: "video", n: 8, yt: "zw7VwIlkPPc", sec: 685, title: "Caching in distributed systems", note: "Compare write-through, write-back and write-around: which one can lose data?" },
      { kind: "concept", id: "partitioning", title: "Partitioning: range vs hash, choosing a shard key, hot keys", estMin: 35,
        note: "Pick the shard key from your most common query. Have an answer ready for the celebrity key.",
        links: [read("Sharding", `${HI}/core-concepts/sharding`), read("Consistent hashing", `${HI}/core-concepts/consistent-hashing`), primer("#sharding")] },
      { kind: "concept", id: "caching", title: "Caching deeper: cache-aside, invalidation, eviction, stampedes", estMin: 40,
        note: "For every cache you add, say what is cached, the TTL, how it's invalidated and what happens on a miss storm.",
        links: [gaurav("U3RkDLtS7uY"), read("Caching", `${HI}/core-concepts/caching`), primer("#cache")] },
      { kind: "questions", id: "data-scale", title: "Sharding and caching", estMin: 20, questions: [
        "You shard a chat app's messages. Would you shard by user id or chat id? What does each make slow?",
        "One celebrity's key gets 100x the traffic of any other. Give two fixes.",
        "A popular cache key expires and 10,000 requests hit the database at once. How do you prevent it?",
        "Your cache shows an old price for 5 minutes. When is that fine, and when isn't it?",
        "How do you add a shard without downtime?",
      ] },
    ],
  },
  {
    title: "Failure, CDNs and staying up",
    items: [
      { kind: "video", n: 9, yt: "-BOysyYErLY", sec: 394, title: "How to avoid a single point of failure", note: "Take any diagram you've drawn so far and circle every box that exists only once." },
      { kind: "video", n: 10, yt: "b4_6thkYZXs", sec: 343, title: "What is a CDN?", note: "Know what belongs on a CDN, and how you invalidate it." },
      { kind: "concept", id: "reliability", title: "Reliability: timeouts, retries + jitter, circuit breakers, SLIs/SLOs", estMin: 45,
        note: "Google invented the SRE vocabulary. Use SLO and error budget correctly.",
        links: [gaurav("xrizarXJgC8"), read("SRE: cascading failures", `${SRE}/addressing-cascading-failures/`), read("SRE: SLOs", `${SRE}/service-level-objectives/`)] },
      { kind: "questions", id: "failure", title: "Failure handling", estMin: 20, questions: [
        "Name every single point of failure in: client → load balancer → app server → Postgres. Fix each one.",
        "Why can retries take down a service that was about to recover? What do backoff and jitter change?",
        "What does 99.9% availability allow in downtime per month?",
        "What does a circuit breaker do that a timeout doesn't?",
        "You shipped a broken logo to the CDN with a one-year TTL. What now?",
      ] },
    ],
  },
  {
    title: "Pub/sub and event-driven systems",
    items: [
      { kind: "video", n: 11, yt: "FMhbR_kQeHw", sec: 685, title: "What is the publisher-subscriber model?", note: "Watch for the money-transfer example: where pub/sub is the wrong tool." },
      { kind: "video", n: 12, yt: "rJHTK2TfZ1I", sec: 899, title: "What's an event-driven system?", note: "Git and games are his examples. Note the replay and debugging benefits, and the costs." },
      { kind: "concept", id: "queues", title: "Kafka in depth: partitions, consumer groups, delivery guarantees, DLQs", estMin: 45,
        note: "Partitions give ordering per key. At-least-once + idempotent consumers is the usual answer.",
        links: [gaurav("hNDjd9I_VGA"), read("Kafka deep dive", `${HI}/deep-dives/kafka`), primer("#asynchronism")] },
      { kind: "questions", id: "events", title: "Events and streams", estMin: 20, questions: [
        "How is a message queue different from pub/sub? When does Kafka act like each?",
        "Two consumers in the same group read one topic with 3 partitions. Who gets what? What if you add 5 more consumers?",
        "Your consumer charges a card, then crashes before committing its offset. What happens, and how do you make it safe?",
        "You need messages in order per user but not globally. How?",
        "Give one flow where you would refuse to use events, and say why.",
      ] },
    ],
  },
  {
    title: "Databases",
    items: [
      { kind: "video", n: 13, yt: "xQnIN9bW0og", sec: 1578, title: "Introduction to NoSQL databases (Cassandra)", note: "Pay attention to quorum and the compaction part: both come back later." },
      { kind: "concept", id: "databases", title: "Databases: SQL vs NoSQL, B-tree indexes, transactions and isolation levels", estMin: 50,
        note: "You run Postgres daily. Explain why its B-tree index helps reads, and when an LSM store (Cassandra/Bigtable) wins.",
        links: [read("Data modeling", `${HI}/core-concepts/data-modeling`), read("Use The Index, Luke", "https://use-the-index-luke.com/"), read("Postgres isolation", "https://www.postgresql.org/docs/current/transaction-iso.html"), primer("#database")] },
      { kind: "questions", id: "databases", title: "Choosing a database", estMin: 20, questions: [
        "Pick a database for: a banking ledger, chat messages, a product catalogue, session data. One reason each.",
        "\"NoSQL scales better than SQL.\" What's wrong with that sentence?",
        "Why does adding an index speed up reads but slow down writes?",
        "Two users buy the last item at the same moment. Which isolation level or lock prevents overselling?",
        "With N=3 replicas, what do W=2 and R=2 give you?",
      ] },
    ],
  },
  {
    title: "APIs and real-time",
    items: [
      { kind: "video", n: 14, yt: "_YlYuNMTCc8", sec: 926, title: "What is an API and how do you design it?", note: "In the interview, 3–5 endpoints are enough. Practise naming them quickly." },
      { kind: "concept", id: "api", title: "API design: REST vs gRPC vs GraphQL, pagination, idempotency keys", estMin: 40,
        note: "Cursor pagination over offset for feeds. Idempotency keys for anything that moves money.",
        links: [gaurav("FqljO9B5grM"), read("API design", `${HI}/core-concepts/api-design`), read("Stripe: idempotency", "https://stripe.com/blog/idempotency")] },
      { kind: "concept", id: "realtime", title: "Real-time delivery: polling, long polling, WebSockets, SSE (and WebRTC)", estMin: 30,
        note: "You shipped WebRTC streaming at Pinewheel. Be ready to compare it with WebSockets and SSE in an interview.",
        links: [read("Networking essentials", `${HI}/core-concepts/networking-essentials`), read("WebRTC infrastructure", "https://web.dev/articles/webrtc-infrastructure")] },
      { kind: "questions", id: "api", title: "APIs and real-time", estMin: 20, questions: [
        "Write the endpoints for a Twitter clone: post, follow, get feed. Include the pagination parameters.",
        "Why does offset pagination show duplicates in a live feed?",
        "The client's payment request times out. It doesn't know if it worked. How does your API make a retry safe?",
        "Live cricket score: polling, SSE or WebSocket? What about a multiplayer game?",
        "When would you choose gRPC over REST?",
      ] },
    ],
  },

  // ── Part 2: full designs ────────────────────────────────────
  {
    title: "Estimation",
    items: [
      { kind: "video", n: 19, yt: "0myM0k1mjZw", sec: 792, title: "Capacity planning: how much data does YouTube store daily?", note: "Pause before each calculation and do it yourself first." },
      { kind: "concept", id: "estimation", title: "Back-of-the-envelope estimation + latency numbers", estMin: 35,
        note: "Memorise: 1 day ≈ 10^5 s, memory read ~100 ns, SSD ~100 µs, cross-region ~100 ms. Practise turning DAU into QPS and storage.",
        links: [read("ByteByteGo chapter", "https://bytebytego.com/courses/system-design-interview/back-of-the-envelope-estimation"), primer("#appendix")] },
      { kind: "concept", id: "estimation-drill", title: "Estimation drills: QPS, storage, bandwidth for WhatsApp, YouTube, Google Docs", estMin: 30,
        note: "Do these on paper with a timer: 10 minutes each. Show units at every step.",
        links: [primer("#appendix")] },
    ],
  },
  {
    title: "First full design: URL shortener",
    items: [
      { kind: "concept", id: "ids", title: "Unique IDs at scale: UUID, Snowflake, ticket servers", estMin: 25,
        note: "Know Snowflake's bit layout and the clock-skew problem.",
        links: [read("Snowflake ID", "https://en.wikipedia.org/wiki/Snowflake_ID"), gaurav("2O1wur4m8DE")] },
      { kind: "design", id: "url-shortener", name: "URL shortener (bit.ly)", focus: "Base62 vs hashing, read-heavy caching, custom aliases, expiry, analytics",
        links: [read("Hello Interview", `${HI}/problem-breakdowns/bitly`), read("Primer solution", `${PRIMER}/blob/master/solutions/system_design/pastebin/README.md`)] },
    ],
  },
  {
    title: "Rate limiter",
    items: [
      { kind: "concept", id: "rate-limit-algos", title: "Rate limiting algorithms: token bucket, leaky bucket, sliding window", estMin: 35,
        note: "Also a common Google coding question. Be able to code a token bucket in 10 minutes.",
        links: [read("Stripe: rate limiters", "https://stripe.com/blog/rate-limiters"), read("ByteByteGo chapter", "https://bytebytego.com/courses/system-design-interview/design-a-rate-limiter")] },
      { kind: "design", id: "rate-limiter", name: "Distributed rate limiter", focus: "Where it sits, Redis + Lua atomicity, sliding-window counters, multi-region",
        links: [read("Hello Interview", `${HI}/problem-breakdowns/distributed-rate-limiter`), read("Redis deep dive", `${HI}/deep-dives/redis`)] },
    ],
  },
  {
    title: "Tinder",
    items: [
      { kind: "concept", id: "blob", title: "Object storage, chunked uploads, presigned URLs", estMin: 25,
        note: "Never stream big files through your app servers.",
        links: [read("Dropbox breakdown (upload section)", `${HI}/problem-breakdowns/dropbox`)] },
      { kind: "design", id: "tinder", name: "Tinder", focus: "Profiles and images, matching, recommendations by location, chat between matches", attemptOnly: true, links: [] },
      { kind: "video", n: 15, yt: "tndzLznxq40", sec: 2201, title: "Tinder as a microservice architecture", after: "sd-tinder-a", note: "Compare with your attempt. Write 5 lessons: what did he ask, split out or simplify that you didn't?" },
      { kind: "questions", id: "tinder", title: "Tinder follow-ups", estMin: 15, questions: [
        "Where do you store profile images, and why not in the database?",
        "Two people swipe right on each other in the same second. How do you make sure exactly one match is created?",
        "How do you avoid showing someone a profile they've already swiped on?",
        "Recommendations are by distance. What index makes \"within 10 km\" fast?",
      ] },
    ],
  },
  {
    title: "Instagram and news feed",
    items: [
      { kind: "design", id: "news-feed", name: "News feed / timeline (Instagram, Twitter)", focus: "Fan-out on write vs read, the celebrity problem, ranking, caching timelines", compareMin: 30,
        links: [read("Hello Interview", `${HI}/problem-breakdowns/fb-news-feed`), read("Primer solution", `${PRIMER}/blob/master/solutions/system_design/twitter/README.md`)] },
      { kind: "video", n: 16, yt: "QmX2NPkJTKg", sec: 1469, title: "Designing Instagram: news feed", after: "sd-news-feed-a", note: "Watch how he pre-computes the feed. Then ask: what breaks for a user with 100M followers?" },
      { kind: "questions", id: "feed", title: "Feed follow-ups", estMin: 15, questions: [
        "Fan-out on write or on read? Give the numbers that would make you switch.",
        "A user unfollows someone. How soon must those posts leave the feed, and how?",
        "How would you design likes on a post that gets 1M likes in a minute?",
        "The feed cache is lost. How do you rebuild it without melting the database?",
      ] },
    ],
  },
  {
    title: "WhatsApp",
    items: [
      { kind: "design", id: "chat", name: "Chat system (WhatsApp)", focus: "WebSocket gateways, ordering per chat, delivery/read receipts, offline sync, group fan-out", compareMin: 35,
        links: [read("Hello Interview", `${HI}/problem-breakdowns/whatsapp`), read("ByteByteGo chapter", "https://bytebytego.com/courses/system-design-interview/design-a-chat-system")] },
      { kind: "video", n: 17, yt: "vvhC64hQZMk", sec: 1515, title: "WhatsApp system design", after: "sd-chat-a", note: "Follow one message end to end: sent, delivered, read. Note who stores the user → gateway mapping." },
      { kind: "questions", id: "chat", title: "Chat follow-ups", estMin: 15, questions: [
        "User B is offline. Trace a message from A until B's blue ticks appear.",
        "Messages arrive out of order. How does the client show them correctly?",
        "Why do group chats have a member limit? What changes at 100,000 members?",
        "A gateway holding 1M connections restarts. What happens next?",
      ] },
      { kind: "mock", n: 1 },
    ],
  },
  {
    title: "Low-level design 1",
    items: [
      { kind: "lld", id: "lld-approach", title: "LLD approach: entities → classes → interfaces → SOLID", estMin: 40,
        note: "Google design-coding hybrids want clean classes and clear APIs. Practise naming the interfaces first.",
        links: [read("LLD delivery", "https://www.hellointerview.com/learn/low-level-design/in-a-hurry/delivery"), gaurav("gktZsX9Z8Kw")] },
      { kind: "lld", id: "lld-logger", title: "Code it: log stream with duplicate suppression in a time window (reported in a 2026 Google L4 loop)", estMin: 45,
        note: "Start simple (last-printed map), then handle the twist: suppressed repeats also extend the window." },
      { kind: "lld", id: "lld-parking", title: "LLD: Parking lot", estMin: 50, note: "Classes, enums, pricing strategy, concurrency on spot allocation.",
        links: [read("Reference solution", `${LLD}/parking-lot.md`)] },
    ],
  },
  {
    title: "Netflix and YouTube",
    items: [
      { kind: "design", id: "video", name: "Video streaming (YouTube)", focus: "Upload → transcoding DAG → CDN, adaptive bitrate, view counts", compareMin: 35,
        links: [read("Hello Interview", `${HI}/problem-breakdowns/youtube`), read("ByteByteGo chapter", "https://bytebytego.com/courses/system-design-interview/design-youtube")] },
      { kind: "video", n: 18, yt: "x9Hrn0oNmJM", sec: 644, title: "How Netflix onboards new content: video processing at scale", after: "sd-video-a", note: "Chunks, scenes, formats × resolutions, and Open Connect boxes inside ISPs." },
      { kind: "questions", id: "video", title: "Video follow-ups", estMin: 15, questions: [
        "Why split a video into chunks before transcoding?",
        "What does adaptive bitrate streaming actually switch, and who decides?",
        "A new season drops at midnight. How do you prepare the CDN?",
        "Count views for a video getting 50,000 plays a second. Exact or approximate?",
      ] },
    ],
  },

  // ── Part 3: distributed data ────────────────────────────────
  {
    title: "How databases scale writes",
    items: [
      { kind: "video", n: 20, yt: "_5vrfuwhvlQ", sec: 1042, title: "How databases scale writes: the power of the log", note: "Log → sorted string tables → compaction → Bloom filters. Draw this pipeline from memory after." },
      { kind: "concept", id: "bloom", title: "Bloom filters: what they can and can't tell you", estMin: 40,
        note: "\"Definitely not\" or \"probably yes\". Used in LSM stores, crawlers and \"already seen\" checks.",
        links: [gaurav("bgzUdBVr5tE")] },
      { kind: "design", id: "kv-store", name: "Distributed key-value store", focus: "Consistent hashing, replication factor, quorum R/W, hinted handoff, anti-entropy", compareMin: 45,
        links: [gaurav("cU01EnyBwQI"), read("ByteByteGo chapter", "https://bytebytego.com/courses/system-design-interview/design-a-key-value-store"), read("Dynamo paper", "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf")] },
      { kind: "questions", id: "storage", title: "Storage engines", estMin: 20, questions: [
        "B+ tree or LSM tree: which for a write-heavy metrics store, and why?",
        "Why does an LSM read sometimes check several files? What makes it faster?",
        "What does compaction cost you, and what happens if it falls behind?",
        "A Bloom filter says \"yes\". What do you know? What if it says \"no\"?",
      ] },
    ],
  },
  {
    title: "Replication and consensus",
    items: [
      { kind: "video", n: 21, yt: "GeGxgmPTe4c", sec: 948, title: "Distributed consensus and data replication strategies", note: "Focus on split brain: two nodes both think they're the leader." },
      { kind: "concept", id: "replication", title: "Replication: leader-follower, multi-leader, leaderless quorums", estMin: 35,
        note: "Know replication lag symptoms (read-your-writes) and the fixes for each.",
        links: [read("Cassandra deep dive", `${HI}/deep-dives/cassandra`), primer("#replication")] },
      { kind: "concept", id: "coordination", title: "Coordination: leader election, Raft intuition, distributed locks, leases", estMin: 50,
        note: "Know why a Redis lock alone is unsafe and what fencing tokens fix.",
        links: [read("Raft visualised", "https://raft.github.io/"), read("Kleppmann on locks", "https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html")] },
      { kind: "questions", id: "consensus", title: "Replication and consensus", estMin: 20, questions: [
        "A user updates their bio, refreshes and sees the old one. Why? Give two fixes.",
        "Sync or async replication for a payments database? What do you give up?",
        "The network splits a 5-node cluster into 3 and 2. Which side accepts writes, and why?",
        "A process holds a lock, pauses for 30 seconds, then wakes up and writes. What goes wrong and what fixes it?",
      ] },
    ],
  },
  {
    title: "Location databases",
    items: [
      { kind: "video", n: 22, yt: "OcUKFIjhKu0", sec: 1342, title: "Designing a location database: quadtrees and Hilbert curves", note: "The goal: turn a 2D \"near me\" query into a 1D range query." },
      { kind: "concept", id: "geo", title: "Geospatial indexing: geohash, quadtree, S2", estMin: 25,
        note: "S2 is Google's. Mention it in a proximity design.",
        links: [read("S2 Geometry", "https://s2geometry.io/")] },
      { kind: "design", id: "proximity", name: "Proximity service (Uber / nearby drivers)", focus: "Geo index choice, read-heavy queries, frequent location updates",
        links: [read("Hello Interview: Uber", `${HI}/problem-breakdowns/uber`)] },
      { kind: "questions", id: "geo", title: "Location follow-ups", estMin: 15, questions: [
        "Why isn't an index on (latitude, longitude) enough for \"within 5 km\"?",
        "Two places 50 m apart sit in different geohash cells. How do you not miss one?",
        "2M drivers send their location every 4 seconds. Where do those writes go?",
        "Quadtree or geohash for restaurants that rarely move? What about for drivers?",
      ] },
    ],
  },
  {
    title: "Consistency and booking",
    items: [
      { kind: "video", n: 23, yt: "m4q7VkgDWrM", sec: 1542, title: "Data consistency and trade-offs in distributed systems", note: "Two generals → leader → two-phase commit → eventual consistency. Say what each one costs." },
      { kind: "concept", id: "cap", title: "CAP, PACELC and consistency models", estMin: 35,
        note: "Strong, eventual, causal, read-your-writes. Pick per feature, not per system.",
        links: [read("CAP theorem", `${HI}/core-concepts/cap-theorem`), read("Consistency models", "https://jepsen.io/consistency/models"), primer("#cap-theorem")] },
      { kind: "design", id: "booking", name: "Ticket booking (BookMyShow)", focus: "Preventing double booking: row locks vs optimistic concurrency vs holds with TTL", compareMin: 60,
        links: [read("Hello Interview", `${HI}/problem-breakdowns/ticketmaster`), gaurav("ohdu6TUoE5s")] },
      { kind: "questions", id: "consistency", title: "Consistency", estMin: 20, questions: [
        "During a partition, should these stay available or stay correct: likes, bank balance, seat booking, shopping cart?",
        "Why does two-phase commit block if the coordinator dies?",
        "A trip needs flight + hotel + cab from three services. The cab fails. What now?",
        "How do you hold a seat for 10 minutes while the user pays, and release it safely?",
      ] },
      { kind: "mock", n: 2 },
    ],
  },
  {
    title: "TikTok: watch a real mock",
    items: [
      { kind: "video", n: 24, yt: "07BVxmVFDGY", sec: 2735, title: "System design interview: TikTok, with sudoCODE", note: "Pause at 0:34 after the problem statement, take 10 minutes for your own requirements and diagram, then watch how the round runs." },
      { kind: "questions", id: "mock-review", title: "Grade the TikTok mock", estMin: 20, questions: [
        "Score the candidate 1–4 on requirements, estimation, API, data model, high-level design and deep dives. Justify the lowest score.",
        "Which database did they pick for metadata? Would you defend the same choice?",
        "What follow-up would you have asked that the interviewer didn't?",
        "Redo the first 5 minutes out loud as if it were your interview.",
      ] },
    ],
  },

  // ── Part 4: beyond the playlist ─────────────────────────────
  {
    title: "Notifications",
    items: [
      { kind: "design", id: "notification", name: "Notification system (push, SMS, email)", focus: "Fan-out workers, retries with backoff, user preferences, templates, rate limits",
        links: [read("AlgoMaster", "https://blog.algomaster.io/p/design-a-scalable-notification-service")] },
      { kind: "lld", id: "lld-adserver", title: "Code it: ad server insertAd/getAd: highest score first, score decays after serving, no same ad twice in a row (reported in a 2026 Google L4 loop)", estMin: 45,
        note: "Heap + 'hold back the last served ad' trick, like Reorganize String." },
    ],
  },
  {
    title: "Search and autocomplete",
    items: [
      { kind: "concept", id: "search", title: "Search: inverted indexes, ranking basics, Elasticsearch", estMin: 40,
        note: "Tokenise → inverted index → score → top-K. Index updates are usually async.",
        links: [read("Elasticsearch deep dive", `${HI}/deep-dives/elasticsearch`), gaurav("hI4_jVFiqes")] },
      { kind: "design", id: "autocomplete", name: "Search autocomplete / typeahead (Google Search)", focus: "Trie vs precomputed top-K per prefix, offline aggregation, caching at the edge",
        links: [read("AlgoMaster", "https://algomaster.io/learn/system-design-interviews/design-search-autocomplete-system"), read("Meta: life of a typeahead query", "https://engineering.fb.com/2010/05/17/web/the-life-of-a-typeahead-query/")] },
    ],
  },
  {
    title: "Web crawler",
    items: [
      { kind: "design", id: "web-crawler", name: "Web crawler", focus: "URL frontier, politeness per host, dedup with Bloom filters, robots.txt, re-crawl scheduling",
        links: [read("Hello Interview", `${HI}/problem-breakdowns/web-crawler`), read("Primer solution", `${PRIMER}/blob/master/solutions/system_design/web_crawler/README.md`)] },
      { kind: "lld", id: "lld-elevator", title: "LLD: Elevator system", estMin: 50, note: "State machine per elevator, a dispatcher strategy, and how you'd test it.",
        links: [read("Hello Interview", "https://www.hellointerview.com/learn/low-level-design/problem-breakdowns/elevator")] },
    ],
  },
  {
    title: "Auth, observability and metrics",
    items: [
      { kind: "concept", id: "auth", title: "Auth: sessions vs JWT, OAuth 2.0, encryption in transit/at rest", estMin: 35,
        note: "You built role-gated admin controls with Supabase. Explain how row-level security fits.",
        links: [gaurav("65-6asTjuB8"), read("Row-level security", "https://supabase.com/docs/guides/database/postgres/row-level-security"), primer("#security")] },
      { kind: "concept", id: "observability", title: "Observability: metrics, logs, traces", estMin: 30,
        note: "What would you put on the dashboard and what would you page on?",
        links: [gaurav("AZhIjNHzURQ"), read("SRE: monitoring", `${SRE}/monitoring-distributed-systems/`)] },
      { kind: "design", id: "metrics", name: "Metrics & monitoring system", focus: "Time-series storage, downsampling, alert evaluation",
        links: [gaurav("NxPTVhc1tFA"), read("SRE: monitoring", `${SRE}/monitoring-distributed-systems/`)] },
      { kind: "mock", n: 3 },
    ],
  },
  {
    title: "Google Drive",
    items: [
      { kind: "design", id: "drive", name: "File storage & sync (Google Drive / Dropbox)", focus: "Chunking + dedup, metadata DB, sync conflicts, notifications to clients",
        links: [read("Hello Interview", `${HI}/problem-breakdowns/dropbox`)] },
      { kind: "lld", id: "lld-fs", title: "LLD: in-memory file system (mkdir, ls, addContent, readContent)", estMin: 50, note: "Trie of directories. Write the class first, then the methods.",
        links: [read("LeetCode version", "https://leetcode.com/problems/design-in-memory-file-system/")] },
    ],
  },
  {
    title: "Job scheduler",
    items: [
      { kind: "design", id: "job-scheduler", name: "Distributed job scheduler / cron", focus: "Leases, at-least-once execution, retries, priorities, exactly-once side effects",
        links: [read("Google SRE: distributed cron", `${SRE}/distributed-periodic-scheduling/`)] },
    ],
  },
  {
    title: "Counting at scale",
    items: [
      { kind: "design", id: "top-k", name: "Top-K / trending (heavy hitters)", focus: "Count-min sketch, windowed aggregation, stream processing vs batch",
        links: [read("Hello Interview", `${HI}/problem-breakdowns/top-k`)] },
      { kind: "design", id: "ad-clicks", name: "Ad click aggregation", focus: "Near-real-time counts, dedup, Lambda vs Kappa, reconciliation",
        links: [read("Hello Interview", `${HI}/problem-breakdowns/ad-click-aggregator`)] },
      { kind: "mock", n: 4 },
    ],
  },
  {
    title: "Money: payments and billing",
    items: [
      { kind: "design", id: "payments", name: "Payment system", focus: "Idempotency, double-entry ledger, PSP webhooks, reconciliation (you built Razorpay subscriptions)", compareMin: 50,
        links: [gaurav("QpLy0_c_RXk"), read("Stripe: idempotency", "https://stripe.com/blog/idempotency")] },
      { kind: "lld", id: "lld-wallet", title: "LLD: wallet with concurrent transfers (locks, deadlock avoidance)", estMin: 45, note: "Lock ordering by account id. Idempotent transfer ids.",
        links: [read("Reference solution", `${LLD}/digital-wallet-service.md`)] },
      { kind: "design", id: "toll-billing", name: "Toll highway billing (reported in a 2026 Google L4 loop)", focus: "Gantry events → match entry/exit, late/duplicate events, idempotent charging, monthly invoices",
        links: [read("Kafka deep dive", `${HI}/deep-dives/kafka`), read("Ad clicks (same event pattern)", `${HI}/problem-breakdowns/ad-click-aggregator`)] },
    ],
  },
  {
    title: "Google Docs",
    items: [
      { kind: "design", id: "docs", name: "Collaborative editor (Google Docs)", focus: "OT vs CRDT intuition, presence, version history",
        links: [read("Google: how Docs collaborates", "https://drive.googleblog.com/2010/09/whats-different-about-new-google-docs.html"), read("Figma multiplayer", "https://www.figma.com/blog/how-figmas-multiplayer-technology-works/")] },
      { kind: "mock", n: 5 },
    ],
  },
  {
    title: "Google infra papers",
    items: [
      { kind: "paper", id: "gfs", title: "Google paper, summary level: GFS → Colossus", estMin: 35, note: "Single master + chunkservers. Why append-heavy workloads shaped it.", links: [read("Paper", `${PAPER}/the-google-file-system/`)] },
      { kind: "paper", id: "mapreduce", title: "Google paper, summary level: MapReduce", estMin: 30, note: "Map, shuffle, reduce. Stragglers and backup tasks.", links: [read("Paper", `${PAPER}/mapreduce-simplified-data-processing-on-large-clusters/`)] },
      { kind: "paper", id: "bigtable", title: "Google paper, summary level: Bigtable", estMin: 35, note: "Sorted rows, tablets, SSTables. This is the LSM tree you learned, at scale.", links: [read("Paper", `${PAPER}/bigtable-a-distributed-storage-system-for-structured-data/`)] },
      { kind: "paper", id: "spanner", title: "Google paper, summary level: Spanner & TrueTime", estMin: 40, note: "External consistency from bounded clock uncertainty.", links: [read("Paper", `${PAPER}/spanner-googles-globally-distributed-database-2/`)] },
      { kind: "paper", id: "borg", title: "Google paper, summary level: Borg → Kubernetes", estMin: 30, note: "You've deployed on k8s. Connect the dots.", links: [gaurav("l35hqwTY5W0"), read("Paper", `${PAPER}/large-scale-cluster-management-at-google-with-borg/`)] },
    ],
  },
  {
    title: "Final polish",
    items: [
      { kind: "video", n: 25, yt: "CtmBGH8MkX4", sec: 499, title: "5 tips for system design interviews", note: "Check your last mock against each tip." },
      { kind: "mock", n: 6 },
    ],
  },
];

/** Video length → study time: watching once, pausing for notes, rounded up to 5 minutes. */
export const sdVideoMin = (sec: number): number => Math.max(10, Math.ceil((sec / 60) * 1.35 / 5) * 5);
