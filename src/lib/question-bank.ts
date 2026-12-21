import type { PracticeQuestion } from './types';

/*
 * Practice question bank.
 * DSA: the "Blind 75" list (a widely shared set of LeetCode problems), linked to each problem's LeetCode page.
 * CS fundamentals, behavioural, HR and system design: standard questions asked in Indian campus interviews.
 */

const lc = (slug: string) => `https://leetcode.com/problems/${slug}/`;

type DsaRow = [string, string, string, PracticeQuestion['difficulty']];

const BLIND_75: DsaRow[] = [
  // Arrays & hashing
  ['two-sum', 'Two Sum', 'Arrays & Hashing', 'easy'],
  ['contains-duplicate', 'Contains Duplicate', 'Arrays & Hashing', 'easy'],
  ['valid-anagram', 'Valid Anagram', 'Arrays & Hashing', 'easy'],
  ['group-anagrams', 'Group Anagrams', 'Arrays & Hashing', 'medium'],
  ['top-k-frequent-elements', 'Top K Frequent Elements', 'Arrays & Hashing', 'medium'],
  ['product-of-array-except-self', 'Product of Array Except Self', 'Arrays & Hashing', 'medium'],
  ['longest-consecutive-sequence', 'Longest Consecutive Sequence', 'Arrays & Hashing', 'medium'],
  ['encode-and-decode-strings', 'Encode and Decode Strings', 'Arrays & Hashing', 'medium'],
  // Two pointers
  ['valid-palindrome', 'Valid Palindrome', 'Two Pointers', 'easy'],
  ['3sum', '3Sum', 'Two Pointers', 'medium'],
  ['container-with-most-water', 'Container With Most Water', 'Two Pointers', 'medium'],
  // Sliding window
  ['best-time-to-buy-and-sell-stock', 'Best Time to Buy and Sell Stock', 'Sliding Window', 'easy'],
  ['longest-substring-without-repeating-characters', 'Longest Substring Without Repeating Characters', 'Sliding Window', 'medium'],
  ['longest-repeating-character-replacement', 'Longest Repeating Character Replacement', 'Sliding Window', 'medium'],
  ['minimum-window-substring', 'Minimum Window Substring', 'Sliding Window', 'hard'],
  // Stack
  ['valid-parentheses', 'Valid Parentheses', 'Stack', 'easy'],
  // Binary search
  ['find-minimum-in-rotated-sorted-array', 'Find Minimum in Rotated Sorted Array', 'Binary Search', 'medium'],
  ['search-in-rotated-sorted-array', 'Search in Rotated Sorted Array', 'Binary Search', 'medium'],
  // Linked list
  ['reverse-linked-list', 'Reverse Linked List', 'Linked List', 'easy'],
  ['merge-two-sorted-lists', 'Merge Two Sorted Lists', 'Linked List', 'easy'],
  ['linked-list-cycle', 'Linked List Cycle', 'Linked List', 'easy'],
  ['reorder-list', 'Reorder List', 'Linked List', 'medium'],
  ['remove-nth-node-from-end-of-list', 'Remove Nth Node From End of List', 'Linked List', 'medium'],
  ['merge-k-sorted-lists', 'Merge k Sorted Lists', 'Linked List', 'hard'],
  // Trees
  ['invert-binary-tree', 'Invert Binary Tree', 'Trees', 'easy'],
  ['maximum-depth-of-binary-tree', 'Maximum Depth of Binary Tree', 'Trees', 'easy'],
  ['same-tree', 'Same Tree', 'Trees', 'easy'],
  ['subtree-of-another-tree', 'Subtree of Another Tree', 'Trees', 'easy'],
  ['lowest-common-ancestor-of-a-binary-search-tree', 'Lowest Common Ancestor of a BST', 'Trees', 'medium'],
  ['binary-tree-level-order-traversal', 'Binary Tree Level Order Traversal', 'Trees', 'medium'],
  ['validate-binary-search-tree', 'Validate Binary Search Tree', 'Trees', 'medium'],
  ['kth-smallest-element-in-a-bst', 'Kth Smallest Element in a BST', 'Trees', 'medium'],
  ['construct-binary-tree-from-preorder-and-inorder-traversal', 'Construct Binary Tree from Preorder and Inorder', 'Trees', 'medium'],
  ['binary-tree-maximum-path-sum', 'Binary Tree Maximum Path Sum', 'Trees', 'hard'],
  ['serialize-and-deserialize-binary-tree', 'Serialize and Deserialize Binary Tree', 'Trees', 'hard'],
  // Tries
  ['implement-trie-prefix-tree', 'Implement Trie (Prefix Tree)', 'Tries', 'medium'],
  ['design-add-and-search-words-data-structure', 'Design Add and Search Words Data Structure', 'Tries', 'medium'],
  ['word-search-ii', 'Word Search II', 'Tries', 'hard'],
  // Heap
  ['find-median-from-data-stream', 'Find Median from Data Stream', 'Heap', 'hard'],
  // Backtracking
  ['combination-sum', 'Combination Sum', 'Backtracking', 'medium'],
  ['word-search', 'Word Search', 'Backtracking', 'medium'],
  // Graphs
  ['number-of-islands', 'Number of Islands', 'Graphs', 'medium'],
  ['clone-graph', 'Clone Graph', 'Graphs', 'medium'],
  ['pacific-atlantic-water-flow', 'Pacific Atlantic Water Flow', 'Graphs', 'medium'],
  ['course-schedule', 'Course Schedule', 'Graphs', 'medium'],
  ['graph-valid-tree', 'Graph Valid Tree', 'Graphs', 'medium'],
  ['number-of-connected-components-in-an-undirected-graph', 'Number of Connected Components in an Undirected Graph', 'Graphs', 'medium'],
  ['alien-dictionary', 'Alien Dictionary', 'Graphs', 'hard'],
  // 1-D DP
  ['climbing-stairs', 'Climbing Stairs', 'Dynamic Programming', 'easy'],
  ['house-robber', 'House Robber', 'Dynamic Programming', 'medium'],
  ['house-robber-ii', 'House Robber II', 'Dynamic Programming', 'medium'],
  ['longest-palindromic-substring', 'Longest Palindromic Substring', 'Dynamic Programming', 'medium'],
  ['palindromic-substrings', 'Palindromic Substrings', 'Dynamic Programming', 'medium'],
  ['decode-ways', 'Decode Ways', 'Dynamic Programming', 'medium'],
  ['coin-change', 'Coin Change', 'Dynamic Programming', 'medium'],
  ['maximum-product-subarray', 'Maximum Product Subarray', 'Dynamic Programming', 'medium'],
  ['word-break', 'Word Break', 'Dynamic Programming', 'medium'],
  ['longest-increasing-subsequence', 'Longest Increasing Subsequence', 'Dynamic Programming', 'medium'],
  // 2-D DP
  ['unique-paths', 'Unique Paths', 'Dynamic Programming', 'medium'],
  ['longest-common-subsequence', 'Longest Common Subsequence', 'Dynamic Programming', 'medium'],
  // Greedy
  ['maximum-subarray', 'Maximum Subarray', 'Greedy', 'medium'],
  ['jump-game', 'Jump Game', 'Greedy', 'medium'],
  // Intervals
  ['insert-interval', 'Insert Interval', 'Intervals', 'medium'],
  ['merge-intervals', 'Merge Intervals', 'Intervals', 'medium'],
  ['non-overlapping-intervals', 'Non-overlapping Intervals', 'Intervals', 'medium'],
  ['meeting-rooms', 'Meeting Rooms', 'Intervals', 'easy'],
  ['meeting-rooms-ii', 'Meeting Rooms II', 'Intervals', 'medium'],
  // Math & geometry
  ['rotate-image', 'Rotate Image', 'Matrix', 'medium'],
  ['spiral-matrix', 'Spiral Matrix', 'Matrix', 'medium'],
  ['set-matrix-zeroes', 'Set Matrix Zeroes', 'Matrix', 'medium'],
  // Bit manipulation
  ['number-of-1-bits', 'Number of 1 Bits', 'Bit Manipulation', 'easy'],
  ['counting-bits', 'Counting Bits', 'Bit Manipulation', 'easy'],
  ['reverse-bits', 'Reverse Bits', 'Bit Manipulation', 'easy'],
  ['missing-number', 'Missing Number', 'Bit Manipulation', 'easy'],
  ['sum-of-two-integers', 'Sum of Two Integers', 'Bit Manipulation', 'medium'],
];

const dsa: PracticeQuestion[] = BLIND_75.map(([slug, title, topic, difficulty]) => ({
  id: `dsa-${slug}`,
  title,
  track: 'dsa',
  topic,
  difficulty,
  url: lc(slug),
}));

type TextRow = [string, string, PracticeQuestion['difficulty'], string];

const CS_CORE: TextRow[] = [
  ['Operating Systems', 'What is the difference between a process and a thread?', 'easy', 'Cover address space, context-switch cost and what threads share.'],
  ['Operating Systems', 'Explain deadlock and the four Coffman conditions. How can it be prevented?', 'medium', 'Mutual exclusion, hold and wait, no preemption, circular wait.'],
  ['Operating Systems', 'Compare FCFS, SJF, Round Robin and Priority scheduling.', 'medium', 'Mention starvation and average waiting time.'],
  ['Operating Systems', 'What are paging and segmentation? What causes thrashing?', 'medium', 'Page tables, TLB, working set.'],
  ['Operating Systems', 'Explain semaphores vs mutexes with an example.', 'medium', 'Producer–consumer is a good example.'],
  ['Operating Systems', 'What is virtual memory and why is it useful?', 'easy', 'Demand paging, page faults.'],
  ['DBMS', 'Explain ACID properties with an example.', 'easy', 'Use a bank transfer.'],
  ['DBMS', 'What is normalisation? Explain 1NF, 2NF, 3NF and BCNF.', 'medium', 'Show a table that violates each form.'],
  ['DBMS', 'Difference between clustered and non-clustered indexes.', 'medium', 'How data is physically ordered; one clustered index per table.'],
  ['DBMS', 'Write a query to find the second-highest salary in a table.', 'easy', 'Try both LIMIT/OFFSET and a subquery.'],
  ['DBMS', 'Explain the types of SQL joins with examples.', 'easy', 'Inner, left, right, full, self, cross.'],
  ['DBMS', 'SQL vs NoSQL: when would you choose each?', 'medium', 'Schema, consistency, scaling, query patterns.'],
  ['Computer Networks', 'Explain the OSI model and map it to TCP/IP.', 'easy', 'Name one protocol per layer.'],
  ['Computer Networks', 'TCP vs UDP: differences and use cases.', 'easy', 'Reliability, ordering, handshake, latency.'],
  ['Computer Networks', 'What happens when you type a URL into a browser and press Enter?', 'medium', 'DNS, TCP, TLS, HTTP, rendering.'],
  ['Computer Networks', 'Explain the TCP three-way handshake.', 'easy', 'SYN, SYN-ACK, ACK and why three steps.'],
  ['Computer Networks', 'HTTP vs HTTPS. How does TLS work at a high level?', 'medium', 'Certificates, key exchange, symmetric encryption.'],
  ['OOP', 'Explain the four pillars of OOP with examples.', 'easy', 'Encapsulation, abstraction, inheritance, polymorphism.'],
  ['OOP', 'Method overloading vs overriding.', 'easy', 'Compile-time vs run-time polymorphism.'],
  ['OOP', 'Abstract class vs interface: when would you use each?', 'medium', 'State, multiple inheritance, default methods.'],
  ['OOP', 'What are the SOLID principles?', 'medium', 'Give one real example for each.'],
];

const BEHAVIORAL: TextRow[] = [
  ['Behavioral', 'Tell me about a time you faced a difficult technical problem. How did you solve it?', 'medium', 'Use STAR: Situation, Task, Action, Result.'],
  ['Behavioral', 'Describe a conflict with a teammate and how you resolved it.', 'medium', 'Focus on listening and the outcome, not blame.'],
  ['Behavioral', 'Tell me about a project you are most proud of.', 'easy', 'Your role, the hardest decision and a measurable result.'],
  ['Behavioral', 'Describe a time you missed a deadline or failed. What did you learn?', 'medium', 'Own it, then show what changed afterwards.'],
  ['Behavioral', 'Tell me about a time you had to learn a new technology quickly.', 'easy', 'How you learned, and what you shipped with it.'],
  ['Behavioral', 'Describe a time you took initiative without being asked.', 'medium', 'Show impact on the team or users.'],
  ['Behavioral', 'Tell me about a time you received critical feedback.', 'medium', 'What you changed as a result.'],
  ['Behavioral', 'Describe a situation where you had to work with incomplete information.', 'hard', 'How you reduced uncertainty before acting.'],
];

const HR: TextRow[] = [
  ['HR', 'Tell me about yourself.', 'easy', '60–90 seconds: education, one strong project, why this role.'],
  ['HR', 'Why do you want to join our company?', 'easy', 'Mention the product, the team or the tech, specifically.'],
  ['HR', 'What are your strengths and weaknesses?', 'easy', 'Back the strength with evidence; show work on the weakness.'],
  ['HR', 'Where do you see yourself in five years?', 'easy', 'Growth in skills and responsibility, aligned with the role.'],
  ['HR', 'Are you willing to relocate or work in shifts?', 'easy', 'Be honest; state any constraints clearly.'],
  ['HR', 'Why should we hire you?', 'medium', 'Match two or three of your strengths to the job description.'],
  ['HR', 'Do you have any questions for us?', 'easy', 'Ask about the team, onboarding or what success looks like.'],
  ['HR', 'What are your salary expectations?', 'medium', 'Know the published range for the role before you answer.'],
];

const SYSTEM_DESIGN: TextRow[] = [
  ['System Design', 'Design a URL shortener like bit.ly.', 'medium', 'ID generation, redirects, caching, analytics.'],
  ['System Design', 'Design a rate limiter.', 'medium', 'Token bucket vs sliding window; where it runs.'],
  ['System Design', 'Design a chat application like WhatsApp.', 'hard', 'WebSockets, message storage, delivery receipts.'],
  ['System Design', 'Design a parking lot system (low-level design).', 'medium', 'Classes, relationships and responsibilities.'],
  ['System Design', 'Design a news feed.', 'hard', 'Fan-out on write vs read, ranking, caching.'],
  ['System Design', 'Explain caching strategies and cache invalidation.', 'medium', 'Write-through, write-back, TTL, LRU.'],
  ['System Design', 'Explain horizontal vs vertical scaling and load balancing.', 'easy', 'Stateless services, sticky sessions.'],
];

function textQuestions(rows: TextRow[], track: PracticeQuestion['track'], prefix: string): PracticeQuestion[] {
  return rows.map(([topic, title, difficulty, hint], i) => ({
    id: `${prefix}-${i + 1}`,
    title,
    track,
    topic,
    difficulty,
    hint,
  }));
}

export const QUESTION_BANK: PracticeQuestion[] = [
  ...dsa,
  ...textQuestions(CS_CORE, 'cs-core', 'cs'),
  ...textQuestions(BEHAVIORAL, 'behavioral', 'beh'),
  ...textQuestions(HR, 'hr', 'hr'),
  ...textQuestions(SYSTEM_DESIGN, 'system-design', 'sd'),
];

export const TRACK_LABELS: Record<PracticeQuestion['track'], string> = {
  dsa: 'DSA (Blind 75)',
  'cs-core': 'CS fundamentals',
  behavioral: 'Behavioral',
  hr: 'HR',
  'system-design': 'System design',
};
