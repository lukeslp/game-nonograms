# Nonograms / Picross

A browser-based nonogram (picross) logic puzzle game. Fill grid cells based on number clues to reveal hidden pictures.

## Play locally

There are no dependencies to install or build steps. From the repository directory, start a local HTTP server with Python 3:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) in a modern browser. Stop the server with Ctrl+C. Use HTTP rather than opening `index.html` directly because the game loads JavaScript as an ES module.

The hosted game is at [dr.eamer.dev/games/nonograms/](https://dr.eamer.dev/games/nonograms/).

## How to play

1. Select a puzzle from the dropdown or choose Today's Puzzle.
2. Choose Fill, Mark Empty, or Clear, then click or drag across cells to paint.
3. Match the clues for every row and column. Each number describes a group of consecutive filled cells; separate groups need at least one empty cell between them. A zero clue means the line has no filled cells.
4. Green clues indicate solved lines. Pink highlights flag contradictions. Auto-mark solved lines marks remaining unknown cells as empty.
5. Use Get Hint to reveal a filled cell when stuck. The timer, move count, and hint count track the current attempt.

For keyboard play, Tab into the grid, use arrow keys to move, and press Space or Enter to paint with the selected tool. Tab leaves the grid so another tool can be selected. The celebration dialog supports Tab, Shift+Tab, and Escape; closing it returns focus to the previous control or cell.

## Puzzles and progress

The game includes 12 puzzles:

- Easy, 5×5: Heart, Arrow, House
- Medium, 10×10: Lantern, Umbrella, Rocket
- Hard, 12×12: Sprout, Butterfly, Sailboat
- Expert, 15×15: Compass Burst, Owl, Castle

Completed puzzle IDs, solve statistics, best times, achievements, and the daily streak are saved in the browser's localStorage. Solve totals count repeat attempts; Completionist requires completing every puzzle in the catalog. A perfect solve uses no hints. The daily streak records days when Today's Puzzle is opened.

## Current limits

- Progress stays in the current browser and does not sync between devices. Clearing browser storage removes it. An unfinished board is not saved.
- Contradiction highlighting checks filled runs against clues; it does not prove that every remaining move can lead to a solution.
- Hints reveal a cell from the stored solution, rather than explaining a logical deduction.
- The local game can run without internet access. The page also requests a GoatCounter page-view counter from `stats.dr.eamer.dev`; gameplay does not depend on it.
- Keyboard controls and cell labels are provided, but screen-reader behavior has not been verified.

## Development

The game uses plain JavaScript, CSS Grid, Pointer Events, and localStorage. `index.html` loads `style.css` and `app.js` with relative URLs, so it can be served from the site root or a subdirectory.

To add a puzzle, edit the `rawPuzzles` array in `app.js`. Use a unique ID and equal-length rows, with `#` for filled cells and `.` for empty cells:

```javascript
{
    id: "unique-id",
    name: "Puzzle Name",
    difficulty: "easy", // easy, medium, hard, expert
    size: "5×5",
    description: "Brief description",
    lines: [
        "..#..",
        ".###.",
        "#####",
        ".###.",
        "..#..",
    ],
}
```

Edit the CSS variables in `style.css` to customize colors, spacing, and cell size.

## Tests

`node test-solvable.cjs` checks the game logic in Node with nothing to install. It runs `app.js`
unchanged against a small stand-in for the page, with its own line solver for the clues. It checks
that every picture has exactly one answer, that the page calls a grid solved exactly when it
matches the clues, that hints and best times behave, and that Today's Puzzle and the daily streak
follow the local calendar date in four time zones, across clock changes. `--seeds N` sets how many
random pictures go through the clue maker (300 by default). It exits 1 on any failure and takes
under a minute.

## License

MIT License. See [LICENSE](LICENSE).
