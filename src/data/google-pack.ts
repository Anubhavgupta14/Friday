// Google gap pack: topics Google loops ask that a 60-day placement sheet doesn't cover in depth.
// Each module is slotted into the DSA queue right after the sheet day it builds on.
// Only free (non-Premium) LeetCode problems are used.
import type { Difficulty } from "../lib/types";

export interface GapProblem {
  t: string;
  s: string; // leetcode slug
  d: Difficulty;
  why?: string;
}

export interface GapModule {
  id: string;
  afterDay: number;
  title: string;
  pattern: string;
  learn: { title: string; query: string; estMin: number; note: string };
  problems: GapProblem[];
}

export const GOOGLE_PACK: GapModule[] = [
  {
    id: "design-ds",
    afterDay: 32,
    title: "Design-a-data-structure coding (Google favourite)",
    pattern: "Design + hashmap/heap",
    learn: {
      title: "How Google's 'implement this API' rounds work",
      query: "design data structure interview hashmap heap leetcode design problems",
      estMin: 20,
      note:
        "Recent Google L4 loops (2026) asked things like a log-suppression stream, an ad server with insertAd/getAd and an LRU/LFU-style cache. Clarify the API, pick structures for each operation's complexity, then code.",
    },
    problems: [
      { t: "Insert Delete GetRandom O(1)", s: "insert-delete-getrandom-o1", d: "M", why: "Array + index map trick" },
      { t: "Time Based Key-Value Store", s: "time-based-key-value-store", d: "M", why: "Map + binary search" },
      { t: "Snapshot Array", s: "snapshot-array", d: "M", why: "Google-tagged; versioned values" },
      { t: "Stock Price Fluctuation", s: "stock-price-fluctuation", d: "M", why: "Heaps with lazy deletion" },
      { t: "Find Median from Data Stream", s: "find-median-from-data-stream", d: "H", why: "Two heaps" },
      { t: "Design Twitter", s: "design-twitter", d: "M", why: "Merge k lists + design" },
      { t: "LFU Cache", s: "lfu-cache", d: "H", why: "Asked as an LRU/LFU-style round" },
    ],
  },
  {
    id: "trie",
    afterDay: 41,
    title: "Tries",
    pattern: "Trie",
    learn: {
      title: "Trie: insert, search, prefix walk",
      query: "trie data structure explained leetcode",
      estMin: 25,
      note: "A trie is a tree keyed by characters. Autocomplete, word dictionaries and XOR maximisation all reduce to walking one.",
    },
    problems: [
      { t: "Implement Trie (Prefix Tree)", s: "implement-trie-prefix-tree", d: "M" },
      { t: "Design Add and Search Words Data Structure", s: "design-add-and-search-words-data-structure", d: "M" },
      { t: "Search Suggestions System", s: "search-suggestions-system", d: "M", why: "Typeahead in miniature" },
      { t: "Replace Words", s: "replace-words", d: "M" },
      { t: "Maximum XOR of Two Numbers in an Array", s: "maximum-xor-of-two-numbers-in-an-array", d: "M", why: "Bitwise trie" },
    ],
  },
  {
    id: "dsu",
    afterDay: 47,
    title: "Union-Find (Disjoint Set Union)",
    pattern: "Union-Find",
    learn: {
      title: "Union-Find with path compression + union by rank",
      query: "union find disjoint set path compression union by rank",
      estMin: 25,
      note: "Whenever a problem says 'groups', 'connected', or merges things over time, try DSU before DFS.",
    },
    problems: [
      { t: "Redundant Connection", s: "redundant-connection", d: "M" },
      { t: "Accounts Merge", s: "accounts-merge", d: "M" },
      { t: "Most Stones Removed with Same Row or Column", s: "most-stones-removed-with-same-row-or-column", d: "M", why: "Google-tagged" },
      { t: "Satisfiability of Equality Equations", s: "satisfiability-of-equality-equations", d: "M" },
      { t: "Smallest String With Swaps", s: "smallest-string-with-swaps", d: "M" },
    ],
  },
  {
    id: "graphs-plus",
    afterDay: 47,
    title: "Graphs, Google-level",
    pattern: "Graph (BFS-with-state, topo, Euler, bridges)",
    learn: {
      title: "BFS with extra state, multi-source BFS, Euler paths, bridges",
      query: "graph bfs with state tarjan bridges eulerian path interview",
      estMin: 30,
      note: "Graph questions dominate reported Google rounds (dependency resolution, flight routes, similarity graphs). The twist is usually what you store in the BFS state.",
    },
    problems: [
      { t: "Evaluate Division", s: "evaluate-division", d: "M", why: "Weighted graph classic" },
      { t: "Minimum Height Trees", s: "minimum-height-trees", d: "M" },
      { t: "Find Eventual Safe States", s: "find-eventual-safe-states", d: "M" },
      { t: "Shortest Bridge", s: "shortest-bridge", d: "M" },
      { t: "Count Unreachable Pairs of Nodes in an Undirected Graph", s: "count-unreachable-pairs-of-nodes-in-an-undirected-graph", d: "M" },
      { t: "Bus Routes", s: "bus-routes", d: "H", why: "BFS over routes, not stops" },
      { t: "Shortest Path in a Grid with Obstacles Elimination", s: "shortest-path-in-a-grid-with-obstacles-elimination", d: "H", why: "BFS with state" },
      { t: "Reconstruct Itinerary", s: "reconstruct-itinerary", d: "H", why: "Eulerian path" },
      { t: "Critical Connections in a Network", s: "critical-connections-in-a-network", d: "H", why: "Tarjan bridges" },
    ],
  },
  {
    id: "range",
    afterDay: 53,
    title: "Range queries: Segment Tree & Fenwick Tree",
    pattern: "Segment tree / BIT / ordered map",
    learn: {
      title: "Segment tree and Fenwick tree from scratch",
      query: "segment tree fenwick tree explained point update range query",
      estMin: 35,
      note: "Rare at L3 but shows up at L4. Know one implementation cold, and know when an ordered map (TreeMap / SortedList) is enough.",
    },
    problems: [
      { t: "Range Sum Query - Mutable", s: "range-sum-query-mutable", d: "M" },
      { t: "My Calendar I", s: "my-calendar-i", d: "M", why: "Ordered map" },
      { t: "My Calendar II", s: "my-calendar-ii", d: "M" },
      { t: "Count of Smaller Numbers After Self", s: "count-of-smaller-numbers-after-self", d: "H", why: "BIT or merge sort" },
      { t: "Range Module", s: "range-module", d: "H", why: "Google-tagged" },
    ],
  },
  {
    id: "dp-plus",
    afterDay: 53,
    title: "DP, Google-level",
    pattern: "DP (interval, tree, bitmask, memo on grid)",
    learn: {
      title: "Interval DP, tree DP and bitmask DP: how to spot each",
      query: "interval dp tree dp bitmask dp patterns interview",
      estMin: 30,
      note: "State first: write what dp[...] means in one sentence before any code.",
    },
    problems: [
      { t: "Longest String Chain", s: "longest-string-chain", d: "M", why: "Google-tagged" },
      { t: "Longest Arithmetic Subsequence of Given Difference", s: "longest-arithmetic-subsequence-of-given-difference", d: "M", why: "Like a 2026 Google L4 question" },
      { t: "Number of Longest Increasing Subsequence", s: "number-of-longest-increasing-subsequence", d: "M" },
      { t: "Maximum Number of Points with Cost", s: "maximum-number-of-points-with-cost", d: "M", why: "Google-tagged" },
      { t: "Interleaving String", s: "interleaving-string", d: "M" },
      { t: "Partition to K Equal Sum Subsets", s: "partition-to-k-equal-sum-subsets", d: "M", why: "Bitmask" },
      { t: "Longest Increasing Path in a Matrix", s: "longest-increasing-path-in-a-matrix", d: "H", why: "DFS + memo" },
      { t: "Binary Tree Cameras", s: "binary-tree-cameras", d: "H", why: "Tree DP / greedy" },
      { t: "Burst Balloons", s: "burst-balloons", d: "H", why: "Interval DP" },
      { t: "Regular Expression Matching", s: "regular-expression-matching", d: "H" },
    ],
  },
  {
    id: "strings-greedy",
    afterDay: 54,
    title: "Strings, hashing and greedy extras",
    pattern: "Rolling hash / KMP / greedy + heap",
    learn: {
      title: "Rolling hash and KMP (enough to explain, not memorise)",
      query: "rolling hash rabin karp kmp explained",
      estMin: 25,
      note: "Implementation-heavy string problems (Text Justification style) test clean code under pressure more than cleverness.",
    },
    problems: [
      { t: "Find the Index of the First Occurrence in a String", s: "find-the-index-of-the-first-occurrence-in-a-string", d: "E", why: "Implement KMP or rolling hash" },
      { t: "Repeated DNA Sequences", s: "repeated-dna-sequences", d: "M" },
      { t: "Candy", s: "candy", d: "H" },
      { t: "Minimum Number of Refueling Stops", s: "minimum-number-of-refueling-stops", d: "H", why: "Greedy + heap" },
      { t: "Text Justification", s: "text-justification", d: "H", why: "Google implementation classic" },
    ],
  },
  {
    id: "google-mixed",
    afterDay: 60,
    title: "Google-tagged mixed set (loop simulation)",
    pattern: "Mixed — identify the pattern yourself",
    learn: {
      title: "How to run these: 45 min each, talk out loud, no hints for the first 20 min",
      query: "google coding interview how to think out loud",
      estMin: 15,
      note: "No pattern label on purpose. Spotting the pattern is the skill being tested.",
    },
    problems: [
      { t: "Exam Room", s: "exam-room", d: "M" },
      { t: "Maximum Frequency Stack", s: "maximum-frequency-stack", d: "H" },
      { t: "Find K-th Smallest Pair Distance", s: "find-k-th-smallest-pair-distance", d: "H" },
      { t: "Flatten Nested List Iterator", s: "flatten-nested-list-iterator", d: "M" },
      { t: "Sliding Window Median", s: "sliding-window-median", d: "H" },
      { t: "Minimum Cost to Hire K Workers", s: "minimum-cost-to-hire-k-workers", d: "H" },
      { t: "Number of Matching Subsequences", s: "number-of-matching-subsequences", d: "M" },
      { t: "Detonate the Maximum Bombs", s: "detonate-the-maximum-bombs", d: "M" },
    ],
  },
];
