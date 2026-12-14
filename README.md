# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/funtoons/word-frequency-20261214-v1/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/funtoons/word-frequency-20261214-v1/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Entry for the make.fun bounty above. `main.ts` (plain JavaScript, Node 22,
standard library only) reads the single file in `/input`, counts lowercase
words, and writes the ten most frequent words with their counts to
`/output/<id>.out`, ordered by count descending, then word ascending in
byte order.

How it is fast:

- One pass over the input `Buffer`: an incremental polynomial hash per word
  feeds a custom open-addressing hash table (typed arrays of hash, start,
  length, count), so no string is allocated per token.
- A probe hit is accepted only after a full byte comparison of the word
  (in C++ via `Buffer.compare` for words longer than 24 bytes, which covers
  long words sharing a long prefix), so hash collisions never merge
  distinct words.
- The table starts at 2^16 slots and doubles past 70% load.
- The top ten are selected in one scan of the table, keeping a sorted
  list of ten; most entries are rejected against the current 10th count
  without a word comparison.

Verified against the public examples (including the 1.37 MB practice
test), fuzzed against a naive counter (ties, fewer than ten distinct
words, mixed whitespace, empty input, 3,000-letter words sharing a
2,999-letter prefix, the word `constructor`), and byte-identical across
repeated runs.
