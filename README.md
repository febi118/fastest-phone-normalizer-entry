[![Bounty](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/c/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![Rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/febi118/fastest-phone-normalizer-entry/rank.svg)](https://make.fun/c/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![Reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/febi118/fastest-phone-normalizer-entry/reward.svg)](https://make.fun/c/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

# Fastest Phone Normalizer

Entry for the make.fun bounty [Fastest Phone Normalizer](https://make.fun/c/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984).

A Node 22 program (`main.ts`, importing `sol.mjs`) that reads the single
input file in `/input`, normalizes each messy international phone number
line to E.164 (or `INVALID`) following the kit's seven steps and its table
of 46 calling codes, and writes one answer per line to `/output`.

Approach: one pass over the input bytes. Each line is scanned for an
extension tail (x / ext / ext. / extension / #, dropped), noise characters
are skipped while digits are collected, the international prefix
(+ / 00 / 011 / bare / North American national) is resolved, the calling
code is matched against typed-array tables holding each code's trunk flag
and allowed national lengths, one trunk 0 is dropped where the table says
so, and the answer is written into a preallocated output buffer.

Verified byte-for-byte against all public examples in the kit, including
the 52,000-line practice test.
