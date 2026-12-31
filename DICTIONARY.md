# Word list review · 30 December 2026

The original database at commit 1ec2af9 has 12,656 distinct five-letter entries. All use letters A–Z. The server now adds **VIRGO** and **POOPY** when it loads the database, bringing the shared total to 12,658. This survives a database rebuild. Both were reported by a player. The solver calculates 72 points for VIRGO and 75 for POOPY. Both use bonus positions 1 and 4. The original boards were unavailable.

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

## Expand Search

The first comparison found 579 missing entries shared by Tab Atkins and English Words. One was VIRGO, leaving 578 after promotion. POOPY was absent from English Words but appeared in Collins 2019, Tab Atkins and [Wordnik](https://github.com/wordnik/wordlist).

The optional panel now checks 875 extra words. Each appears in at least two of the six lists that contributed new words. These are WWFRED masterlist, Collins 2019, Words With Friends exercise, Tab Atkins, English Words and Wordnik. Wordnik contributed a comparison list of 11,846 unique five-letter entries after stripping surrounding quotes, including 284 outside the original database. See [Wordnik license](WORDNIK-LICENSE.txt).

The snapshot in expanded.json excludes the shared answers. The server also excludes any matches already saved by this player. Frequency lists were excluded because they contain many names. The game may reject an extra word. To promote an answer the game confirms, use Add Missing Word.

## If a result is missing

1. Tap **Expand Search** in Results. If needed, try **Include -S words**. The default filter hides 3,336 entries, including ALIAS and JEANS.
2. Check the target score and bonus positions. Try the score alone, then add the clues back one row at a time.
3. Once the game reveals its answer, open **Add Missing Word**. Enter the five letters and tap **Save word**. The solver reports its expected score. Already-known words normally need no action. A saved S-ending answer overrides the S filter for that word alone.
4. To move your own list, open **Back up or restore words** and copy it to a note. Paste the list on the other device and tap **Merge**. It keeps existing words and removes duplicates. Clearing the browser's site data removes local additions. A word can be removed by tapping its × and confirming.

## Checks before release

- Solve for 72 with positions 1 and 4. VIRGO must appear. With positions 2 and 3 it must disappear.
- Save JANKY, reload and check that it is still saved. Try solving at the score shown. A fresh browser should not include that addition.
- Save ALIAS and check it appears with the S toggle off. Remove it and check it disappears again.
- Mark both P tiles in PAPER yellow at score 60. SPILL must stay excluded.
- Check POOPY at 75 with positions 1 and 4. It should appear in regular results.
- With EMOJI all green at 123 points, check the extra panel. Save it, then check that the regular list includes it and the extra panel no longer repeats it.
