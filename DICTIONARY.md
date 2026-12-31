# Word list review · 30 December 2026

The original database at commit 1ec2af9 has 12,656 distinct five-letter entries. All use letters A–Z. The server now loads 875 additional entries plus two player-reported answers, **VIRGO** and **POOPY**, for 13,533 distinct words. The additions survive a database rebuild. The solver calculates 72 points for VIRGO and 75 for POOPY. The three Row 1 positions are 1, 3, 4 for VIRGO and 1, 4, 5 for POOPY. The original boards were unavailable.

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

## Dictionary additions

The first comparison found 579 missing entries shared by Tab Atkins and English Words. One was VIRGO, leaving 578 after promotion. POOPY was absent from English Words but appeared in Collins 2019, Tab Atkins and [Wordnik](https://github.com/wordnik/wordlist).

Every solve includes 875 additional words. Each appears in at least two of the six lists that contributed new words. These are WWFRED masterlist, Collins 2019, Words With Friends exercise, Tab Atkins, English Words and Wordnik. Wordnik contributed a comparison list of 11,846 unique five-letter entries after stripping surrounding quotes, including 284 outside the original database. See [Wordnik license](WORDNIK-LICENSE.txt).

The server merges expanded.json with the original list at startup. All entries use the same score, bonus and clue checks. Personal additions that overlap are counted once. The game may reject some dictionary entries.

## If a result is missing

1. Try **Include -S words**. The default filter hides 3,398 entries. ALIAS and JEANS remain visible. A green S in position five overrides this filter. The results button counts only S endings that fit every other clue.
2. Check the target score and bonus positions. Try the score alone, then add the clues back one row at a time.
3. Once the game reveals its answer, open **Add Missing Word**. Enter the five letters and tap **Save word**. The solver reports its expected score. Already-known words normally need no action. A saved S-ending answer overrides the S filter for that word alone.
4. To move your own list, open **Back up or restore words** and copy it to a note. Paste the list on the other device and tap **Merge**. It keeps existing words and removes duplicates. Clearing the browser's site data removes local additions. A word can be removed by tapping its × and confirming.

## Row 1 bonus positions

Mark the three TL spots shown on the board, in any order. As in the [first solver](https://github.com/KalahannRahl/wwf-guess-word-solver/commit/a9a268e2f7970a82f9f3c3947a01284c989c0b7f), fewer than three marks leave the bonus filter off. The solver ranks by letter value, then reverse alphabetical order, then the first copy of a repeated letter. The three highest-ranked letters must occupy the marked positions. The first scores triple, the second double and the third stays at face value. The full sum is then tripled.

## Checks before release

- Solve for 72 with positions 1, 3, 4. VIRGO must appear. With positions 1, 4, 5 it must disappear.
- JANKY should be recognized without saving it. Importing it again must not create a duplicate.
- Check that ALIAS appears by default. Save BOOKS with the S toggle off and check that it appears at its score. Remove it and check it disappears again without a green S.
- Mark both P tiles in PAPER yellow at score 60. SPILL must stay excluded.
- Check POOPY at 75 with positions 1, 4, 5. It should appear in regular results. AKING matches 2, 4, 5 but must disappear for 2, 3, 4.
- With EMOJI all green at 123 points, check that it appears exactly once.

## Smart starters

The three buttons are possible answers, in order of predicted usefulness. Each answer in the filtered list gets equal weight. For each guess, simulate every possible answer, taking green letters first, then assigning yellows from unused copies. A guessed word that matches perfectly counts as one remaining match. Mixed plain and coloured copies use the solver’s existing minimum-count rule. Green in the last position can bring back filtered S endings.

Rank by the average number of survivors, then by the largest group left, then by the original result order. These numbers are estimates. They do not use the game’s answer history. The optional purple letter test comes from a shortlist of familiar five-distinct-letter dictionary words outside the answer set. It appears only when it separates all remaining answers or improves the average by at least one word, and at least two rows are free. It costs a guess.

Run `node --test test/suggestions.test.js` to check the filter, feedback and ranking. With empty guesses at 111 points, positions 1, 4, 5 and the S switch off, JEANS appears among eight regular matches and ABOUT is the optional letter test. Showing the ten filtered S endings gives 18 matches.
