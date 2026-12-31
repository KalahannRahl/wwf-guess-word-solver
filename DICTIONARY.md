# Word list review · 30 December 2026

The original database at commit 1ec2af9 has 12,656 distinct five-letter entries. All use letters A–Z. The server now adds **VIRGO** when it loads the database, bringing the shared total to 12,657. This survives a database rebuild. The reported answer is from a player. Its calculated 72 points and bonus positions 1 and 4 come from the solver. The actual board was unavailable.

## Where gaps come from

The first three lists below are the sources named in seed-db.js. Every five-letter word in those three was already present. The largest of those lists accounts for all but GARDE, MULTI and OBEAM. Running the same import again would not have added VIRGO.

Each comparison counts unique entries after splitting on whitespace, keeping five ASCII letters, and converting to uppercase. Missing counts compare each source separately with the **original** database. They overlap, so don't add them together.

| Source checked | Five-letter entries | Missing | Has VIRGO |
|---|---:|---:|---|
| [ENABLE](https://github.com/dolph/dictionary/blob/master/enable1.txt) | 8,636 | 0 | No |
| [redbo](https://github.com/redbo/scrabble/blob/master/dictionary.txt) | 8,938 | 0 | No |
| [lorenbrichter](https://github.com/lorenbrichter/Words/blob/master/Words/en.txt) | 12,653 | 0 | No |
| [Wordchecker](https://github.com/strackoverflow/wordchecker) | 8,636 | 0 | No |
| [WWFRED masterlist](https://github.com/gonsie/wwfred) | 8,766 | 10 | No |
| [WWFRED Collins 2019](https://github.com/gonsie/wwfred) | 12,972 | 322 | No |
| [Words With Friends exercise](https://github.com/ajkendal/words-with-friends-exercise) | 4,567 | 3 | No |
| [Tab Atkins word list](https://github.com/tabatkins/wordle-list) | 14,855 | 2,203 | Yes |
| [English words, alphabetic list](https://github.com/dwyl/english-words) | 15,921 | 5,870 | Yes |

The last two lists share 579 entries missing from the original solver, including VIRGO. The WWFRED masterlist has ten other candidates worth checking against actual puzzles. These are AFOAM, ASSED, BIRDY, EBOLA, JANKY, MIRID, NESTY, UGLIS, YOYOS and ZORCH. None of these lists establishes what the daily puzzle accepts. Only VIRGO was added to the shared list.

## If a result is missing

1. Try **Include -S words**. The default filter hides 3,336 entries, including ALIAS and JEANS.
2. Check the target score and bonus positions. Try the score alone, then add the clues back one row at a time.
3. Once the game reveals its answer, open **Add Missing Word**. Enter the five letters and tap **Save word**. The solver reports its expected score. Already-known words normally need no action. A saved S-ending answer overrides the S filter for that word alone.
4. To move your own list, open **Back up or restore words** and copy it to a note. Paste the list on the other device and tap **Merge**. It keeps existing words and removes duplicates. Clearing the browser's site data removes local additions. A word can be removed by tapping its × and confirming.

## Checks before release

- Solve for 72 with positions 1 and 4. VIRGO must appear. With positions 2 and 3 it must disappear.
- Save JANKY, reload and check that it is still saved. Try solving at the score shown. A fresh browser should not include that addition.
- Save ALIAS and check it appears with the S toggle off. Remove it and check it disappears again.
- Mark both P tiles in PAPER yellow at score 60. SPILL must stay excluded.
