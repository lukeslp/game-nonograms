const rawPuzzles = [
    // EASY - 5x5 puzzles for beginners
    {
        id: "heart",
        name: "Heart",
        difficulty: "easy",
        size: "5×5",
        description: "Simple heart shape - perfect first puzzle!",
        lines: [
            ".#.#.",
            "#####",
            "#####",
            ".###.",
            "..#..",
        ],
    },
    {
        id: "arrow",
        name: "Arrow",
        difficulty: "easy",
        size: "5×5",
        description: "Point the way forward.",
        lines: [
            "..#..",
            ".###.",
            "#####",
            "..#..",
            "..#..",
        ],
    },
    {
        id: "house",
        name: "House",
        difficulty: "easy",
        size: "5×5",
        description: "Home sweet home.",
        lines: [
            "..#..",
            ".###.",
            "#####",
            "#.#.#",
            "#####",
        ],
    },

    // MEDIUM - 10x10 puzzles with more complexity
    {
        id: "lantern",
        name: "Lantern",
        difficulty: "medium",
        size: "10×10",
        description: "A cozy lantern to warm up with.",
        lines: [
            "..###.....",
            ".#####....",
            "##.###....",
            "##..##....",
            "######....",
            "##..##....",
            "##..##....",
            "##..##....",
            ".#######..",
            "..#####...",
        ],
    },
    {
        id: "umbrella",
        name: "Umbrella",
        difficulty: "medium",
        size: "10×10",
        description: "Ready for rainy days.",
        lines: [
            "..######..",
            ".########.",
            "##########",
            "....##....",
            "....##....",
            "....##....",
            "....##....",
            "...####...",
            "..######..",
            ".########.",
        ],
    },
    {
        id: "rocket",
        name: "Rocket",
        difficulty: "medium",
        size: "10×10",
        description: "Blast off to puzzle mastery!",
        lines: [
            "....##....",
            "...####...",
            "..######..",
            "..######..",
            "..######..",
            "..######..",
            "..######..",
            ".########.",
            "##......##",
            ".#......#.",
        ],
    },

    // HARD - 12x12 puzzles requiring careful logic
    {
        id: "sprout",
        name: "Sprout",
        difficulty: "hard",
        size: "12×12",
        description: "A little sprout stretching toward the sun.",
        lines: [
            "..##......#.",
            "...##....##.",
            "..####..####",
            ".######.####",
            "######.#####",
            "#####..#####",
            "#####..#####",
            "######.#####",
            ".######.####",
            "..####..###.",
            "...###...##.",
            "....##......",
        ],
    },
    {
        id: "butterfly",
        name: "Butterfly",
        difficulty: "hard",
        size: "12×12",
        description: "Delicate wings in flight.",
        lines: [
            ".##....##...",
            "###...####..",
            "####.######.",
            ".##########.",
            "..########..",
            "...######...",
            "...######...",
            "..########..",
            ".##########.",
            "####.######.",
            "###...####..",
            ".##....##...",
        ],
    },
    {
        id: "sailboat",
        name: "Sailboat",
        difficulty: "hard",
        size: "12×12",
        description: "Smooth sailing ahead.",
        lines: [
            ".......#....",
            "......##....",
            ".....###....",
            "....####....",
            "...#####....",
            "..######....",
            ".#######....",
            "############",
            ".##########.",
            "..########..",
            "...######...",
            "....####....",
        ],
    },

    // EXPERT - 15x15 puzzles for masters
    {
        id: "compass",
        name: "Compass Burst",
        difficulty: "expert",
        size: "15×15",
        description: "A radial starburst to really flex your logic.",
        lines: [
            "...###...###...",
            "..#####.#####..",
            ".#############.",
            ".#############.",
            "#####.###.#####",
            "#####.###.#####",
            "######.#.######",
            "###############",
            "######.#.######",
            "#####.###.#####",
            "#####.###.#####",
            ".#############.",
            ".#############.",
            "..#####.#####..",
            "...###...###...",
        ],
    },
    {
        id: "owl",
        name: "Owl",
        difficulty: "expert",
        size: "15×15",
        description: "The wise owl watches over you.",
        lines: [
            "....#######....",
            "...#########...",
            "..###########..",
            "..###.###.###..",
            ".####.###.####.",
            ".####.###.####.",
            ".#############.",
            ".#############.",
            "..###########..",
            "...#########...",
            "....#######....",
            ".....#####.....",
            "......###......",
            ".......#.......",
            "...............",
        ],
    },
    {
        id: "castle",
        name: "Castle",
        difficulty: "expert",
        size: "15×15",
        description: "A fortress of logic puzzles.",
        lines: [
            "#.#.#.#.#.#.#.#",
            "###.#####.#####",
            "###.#####.#####",
            "###.#####.#####",
            "###############",
            "###############",
            "###...###...###",
            "###...###...###",
            "###...###...###",
            "###############",
            "###############",
            "###############",
            "....#######....",
            "....#######....",
            "....#######....",
        ],
    },
];

const CellState = Object.freeze({
    UNKNOWN: 0,
    FILLED: 1,
    MARKED: 2,
});

// Game progress and persistence
const GameProgress = {
    load() {
        const saved = localStorage.getItem('nonograms_progress');
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                console.error('Failed to load progress:', e);
            }
        }
        return {
            completed: [],
            stats: {
                totalSolved: 0,
                totalTime: 0,
                totalHintsUsed: 0,
                perfectSolves: 0,
                fastestTimes: {},
            },
            achievements: [],
            dailyStreak: 0,
            lastDaily: null,
            currentDifficulty: 'easy',
        };
    },
    save(data) {
        localStorage.setItem('nonograms_progress', JSON.stringify(data));
    },
    markCompleted(puzzleId, time, hintsUsed) {
        const progress = this.load();
        if (!progress.completed.includes(puzzleId)) {
            progress.completed.push(puzzleId);
        }
        progress.stats.totalSolved += 1;
        progress.stats.totalTime += time;
        progress.stats.totalHintsUsed += hintsUsed;
        if (hintsUsed === 0) {
            progress.stats.perfectSolves += 1;
        }

        // Track personal best times
        if (!progress.stats.fastestTimes[puzzleId] || time < progress.stats.fastestTimes[puzzleId]) {
            progress.stats.fastestTimes[puzzleId] = time;
        }

        this.save(progress);
        return progress;
    },
    checkAchievements(progress) {
        const newAchievements = [];

        if (progress.stats.totalSolved >= 1 && !progress.achievements.includes('first_solve')) {
            newAchievements.push({ id: 'first_solve', name: 'First Steps', desc: 'Solved your first puzzle!' });
        }
        if (progress.stats.totalSolved >= 5 && !progress.achievements.includes('novice')) {
            newAchievements.push({ id: 'novice', name: 'Novice Solver', desc: 'Solved 5 puzzles' });
        }
        if (progress.stats.totalSolved >= 10 && !progress.achievements.includes('apprentice')) {
            newAchievements.push({ id: 'apprentice', name: 'Apprentice', desc: 'Solved 10 puzzles' });
        }
        if (progress.stats.perfectSolves >= 3 && !progress.achievements.includes('perfectionist')) {
            newAchievements.push({ id: 'perfectionist', name: 'Perfectionist', desc: 'Solved 3 puzzles without hints' });
        }
        const completedIds = new Set(progress.completed);
        if (rawPuzzles.every(puzzle => completedIds.has(puzzle.id)) && !progress.achievements.includes('completionist')) {
            newAchievements.push({ id: 'completionist', name: 'Completionist', desc: 'Solved all available puzzles!' });
        }

        newAchievements.forEach(ach => {
            if (!progress.achievements.includes(ach.id)) {
                progress.achievements.push(ach.id);
            }
        });

        if (newAchievements.length > 0) {
            this.save(progress);
        }

        return newAchievements;
    },
    getDailyPuzzle() {
        const today = new Date().toDateString();
        const seed = today.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        return seed;
    },
    checkDailyStreak() {
        const progress = this.load();
        const now = new Date();
        const today = now.toDateString();
        // The calendar date before today. Subtracting 24 hours goes back two
        // dates in the first hour after a 23-hour day, and stays on today in
        // the last hour of a 25-hour day.
        const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toDateString();

        if (progress.lastDaily === today) {
            return progress.dailyStreak;
        } else if (progress.lastDaily === yesterday) {
            progress.dailyStreak += 1;
        } else if (progress.lastDaily !== null) {
            progress.dailyStreak = 1;
        } else {
            progress.dailyStreak = 1;
        }

        progress.lastDaily = today;
        this.save(progress);
        return progress.dailyStreak;
    }
};

const state = {
    puzzles: [],
    puzzle: null,
    board: [],
    cells: [],
    rowHintEls: [],
    columnHintEls: [],
    tool: "fill",
    pointerId: null,
    strokeAction: null,
    completionRecorded: false,
    celebrationReturnFocus: null,
    // Performance tracking
    startTime: null,
    moveCount: 0,
    hintsUsed: 0,
    timerInterval: null,
    // Game progress
    progress: null,
    currentFilter: 'all',
};

const elements = {
    appShell: document.querySelector(".app-shell"),
    puzzlePicker: document.getElementById("puzzlePicker"),
    resetButton: document.getElementById("resetPuzzle"),
    shuffleButton: document.getElementById("newShuffled"),
    hintButton: document.getElementById("hintButton"),
    autoMarkToggle: document.getElementById("autoMark"),
    toolButtons: Array.from(document.querySelectorAll(".tool")),
    filterButtons: Array.from(document.querySelectorAll(".filter-btn")),
    grid: document.getElementById("grid"),
    rowHints: document.getElementById("rowHints"),
    columnHints: document.getElementById("columnHints"),
    statusLine: document.getElementById("statusLine"),
    puzzleShell: document.querySelector(".puzzle-shell"),
    // New engagement elements
    timer: document.getElementById("timer"),
    moveCounter: document.getElementById("moveCounter"),
    hintCounter: document.getElementById("hintCounter"),
    bestTime: document.getElementById("bestTime"),
    bestTimeDisplay: document.getElementById("bestTimeDisplay"),
    totalSolved: document.getElementById("totalSolved"),
    perfectSolves: document.getElementById("perfectSolves"),
    totalTime: document.getElementById("totalTime"),
    dailyStreak: document.getElementById("dailyStreak"),
    dailyPuzzleBtn: document.getElementById("dailyPuzzleBtn"),
    achievementsPanel: document.getElementById("achievementsPanel"),
    achievementsList: document.getElementById("achievementsList"),
    celebrationOverlay: document.getElementById("celebrationOverlay"),
    celebrationTitle: document.getElementById("celebrationTitle"),
    celebrationStats: document.getElementById("celebrationStats"),
    celebrationAchievements: document.getElementById("celebrationAchievements"),
    celebrationNext: document.getElementById("celebrationNext"),
    celebrationClose: document.getElementById("celebrationClose"),
};

function preparePuzzles(list) {
    return list.map((puzzle) => {
        const height = puzzle.lines.length;
        const width = puzzle.lines[0].length;
        const grid = puzzle.lines.map((line) => line.split("").map((ch) => ch === "#"));
        const rowHints = grid.map((row) => computeHintLine(row));
        const columnHints = Array.from({ length: width }, (_, colIdx) =>
            computeHintLine(grid.map((row) => row[colIdx]))
        );
        return {
            ...puzzle,
            width,
            height,
            grid,
            rowHints,
            columnHints,
        };
    });
}

function computeHintLine(line) {
    const hints = [];
    let run = 0;
    line.forEach((cell) => {
        if (cell) {
            run += 1;
        } else if (run) {
            hints.push(run);
            run = 0;
        }
    });
    if (run) {
        hints.push(run);
    }
    return hints.length ? hints : [0];
}

function normalizeHints(hints) {
    return hints.length === 1 && hints[0] === 0 ? [] : hints;
}

function init() {
    state.puzzles = preparePuzzles(rawPuzzles);
    state.progress = GameProgress.load();
    populatePuzzlePicker();
    bindControls();
    updateProgressDisplay();
    loadPuzzle(state.puzzles[0].id);
}

function populatePuzzlePicker({ keepCurrent = false } = {}) {
    const filteredPuzzles = state.currentFilter === 'all'
        ? state.puzzles
        : state.puzzles.filter(p => p.difficulty === state.currentFilter);

    const frag = document.createDocumentFragment();
    filteredPuzzles.forEach((puzzle) => {
        const option = document.createElement("option");
        option.value = puzzle.id;
        const completed = state.progress.completed.includes(puzzle.id) ? ' ✓' : '';
        option.textContent = `${puzzle.name} (${puzzle.size})${completed}`;
        if (completed) {
            option.className = 'puzzle-completed';
        }
        frag.appendChild(option);
    });
    elements.puzzlePicker.innerHTML = "";
    elements.puzzlePicker.appendChild(frag);

    // Select first available puzzle if current is filtered out
    if (!keepCurrent && filteredPuzzles.length > 0 && !filteredPuzzles.find(p => p.id === state.puzzle?.id)) {
        loadPuzzle(filteredPuzzles[0].id);
    }
}

function bindControls() {
    elements.puzzlePicker.addEventListener("change", (event) => {
        loadPuzzle(event.target.value);
    });

    elements.resetButton.addEventListener("click", () => {
        resetBoard();
    });

    elements.shuffleButton.addEventListener("click", () => {
        shufflePuzzle();
    });

    elements.hintButton.addEventListener("click", () => {
        provideHint();
    });

    elements.autoMarkToggle.addEventListener("change", () => {
        evaluateBoard();
    });

    elements.toolButtons.forEach((button) => {
        button.addEventListener("click", () => {
            setTool(button.dataset.tool);
        });
    });

    elements.filterButtons.forEach((button) => {
        button.addEventListener("click", () => {
            setDifficultyFilter(button.dataset.filter);
        });
    });

    elements.dailyPuzzleBtn.addEventListener("click", () => {
        loadDailyPuzzle();
    });

    elements.celebrationNext.addEventListener("click", () => {
        closeCelebration(false);
        shufflePuzzle();
        focusCell(0, 0);
    });

    elements.celebrationClose.addEventListener("click", () => {
        closeCelebration();
    });

    elements.celebrationOverlay.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            closeCelebration();
        } else if (event.key === "Tab") {
            const first = elements.celebrationNext;
            const last = elements.celebrationClose;
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    });

    elements.grid.addEventListener("keydown", handleGridKeyDown);
    elements.grid.addEventListener("pointerdown", handlePointerDown);
    elements.grid.addEventListener("pointermove", handlePointerMove);
    elements.grid.addEventListener("pointerup", handlePointerUp);
    elements.grid.addEventListener("pointercancel", handlePointerUp);
    elements.grid.addEventListener("contextmenu", (event) => event.preventDefault());

    setTool(state.tool);
}

function loadPuzzle(id) {
    const puzzle = state.puzzles.find((item) => item.id === id) ?? state.puzzles[0];
    state.puzzle = puzzle;
    elements.puzzlePicker.value = puzzle.id;
    elements.puzzleShell.style.setProperty("--cols", puzzle.width);
    elements.puzzleShell.style.setProperty("--rows", puzzle.height);
    buildHints();
    buildGrid();
    resetBoard();
    elements.statusLine.textContent = puzzle.description;

    // Show personal best time if exists
    const bestTime = state.progress.stats.fastestTimes[puzzle.id];
    if (bestTime) {
        elements.bestTimeDisplay.style.display = 'block';
        elements.bestTime.textContent = formatTime(bestTime);
    } else {
        elements.bestTimeDisplay.style.display = 'none';
    }
}

function shufflePuzzle() {
    if (!state.puzzles.length) {
        return;
    }
    let next = state.puzzles[Math.floor(Math.random() * state.puzzles.length)];
    if (state.puzzle && state.puzzles.length > 1) {
        while (next.id === state.puzzle.id) {
            next = state.puzzles[Math.floor(Math.random() * state.puzzles.length)];
        }
    }
    loadPuzzle(next.id);
}

function setTool(tool) {
    state.tool = tool;
    elements.toolButtons.forEach((button) => {
        const isActive = button.dataset.tool === tool;
        button.classList.toggle("active", isActive);
        button.setAttribute("aria-pressed", String(isActive));
    });
}

function buildHints() {
    elements.rowHints.innerHTML = "";
    elements.columnHints.innerHTML = "";
    state.rowHintEls = state.puzzle.rowHints.map((hints, rowIdx) => {
        const el = document.createElement("div");
        el.className = "hint-line";
        el.dataset.index = rowIdx;
        appendHintNumbers(el, hints);
        elements.rowHints.appendChild(el);
        return el;
    });
    state.columnHintEls = state.puzzle.columnHints.map((hints, colIdx) => {
        const el = document.createElement("div");
        el.className = "hint-line";
        el.dataset.index = colIdx;
        appendHintNumbers(el, hints);
        elements.columnHints.appendChild(el);
        return el;
    });
}

function appendHintNumbers(container, hints) {
    container.innerHTML = "";
    hints.forEach((hint) => {
        const span = document.createElement("span");
        span.textContent = hint;
        container.appendChild(span);
    });
}

function buildGrid() {
    const { height, width } = state.puzzle;
    state.cells = Array.from({ length: height }, () => Array.from({ length: width }, () => null));
    elements.grid.innerHTML = "";
    elements.grid.setAttribute("aria-rowcount", height);
    elements.grid.setAttribute("aria-colcount", width);
    const frag = document.createDocumentFragment();
    for (let row = 0; row < height; row += 1) {
        const rowElement = document.createElement("div");
        rowElement.className = "grid-row";
        rowElement.setAttribute("role", "row");
        rowElement.setAttribute("aria-rowindex", row + 1);
        for (let col = 0; col < width; col += 1) {
            const cell = document.createElement("div");
            cell.className = "cell";
            cell.dataset.row = String(row);
            cell.dataset.col = String(col);
            cell.setAttribute("role", "gridcell");
            cell.setAttribute("aria-colindex", col + 1);
            cell.tabIndex = row === 0 && col === 0 ? 0 : -1;
            if (row % 5 === 0) {
                cell.style.borderTopWidth = "2px";
            }
            if (col % 5 === 0) {
                cell.style.borderLeftWidth = "2px";
            }
            rowElement.appendChild(cell);
            state.cells[row][col] = cell;
        }
        frag.appendChild(rowElement);
    }
    elements.grid.appendChild(frag);
}

function resetBoard() {
    const { height, width } = state.puzzle;
    state.completionRecorded = false;
    state.board = Array.from({ length: height }, () => Array(width).fill(CellState.UNKNOWN));
    state.cells.flat().forEach((cell) => {
        if (cell) {
            cell.classList.remove("filled", "marked", "contradiction", "hint-reveal");
        }
    });
    state.cells.forEach((row, rowIdx) => row.forEach((_, colIdx) => syncCell(rowIdx, colIdx)));

    // Reset performance tracking
    state.startTime = Date.now();
    state.moveCount = 0;
    state.hintsUsed = 0;
    updatePerformanceDisplay();

    // Start timer
    if (state.timerInterval) {
        clearInterval(state.timerInterval);
    }
    state.timerInterval = setInterval(updateTimer, 1000);

    evaluateBoard();
}

function handlePointerDown(event) {
    if (event.button !== undefined && event.button !== 0 && event.pointerType !== "touch") {
        return;
    }
    const cell = event.target.closest(".cell");
    if (!cell) {
        return;
    }
    event.preventDefault();
    focusCell(Number(cell.dataset.row), Number(cell.dataset.col));
    state.pointerId = event.pointerId;
    state.strokeAction = state.tool;
    if (elements.grid.setPointerCapture) {
        elements.grid.setPointerCapture(event.pointerId);
    }
    paintCell(cell, state.strokeAction);
}

function handlePointerMove(event) {
    if (state.pointerId !== event.pointerId || !state.strokeAction) {
        return;
    }
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const cell = target?.closest?.(".cell") ?? null;
    if (cell) {
        paintCell(cell, state.strokeAction);
    }
}

function handlePointerUp(event) {
    if (state.pointerId === event.pointerId) {
        if (elements.grid.hasPointerCapture?.(event.pointerId)) {
            elements.grid.releasePointerCapture(event.pointerId);
        }
    }
    state.pointerId = null;
    state.strokeAction = null;
}

function focusCell(row, col) {
    const previous = elements.grid.querySelector('.cell[tabindex="0"]');
    if (previous) previous.tabIndex = -1;
    const cell = state.cells[row][col];
    cell.tabIndex = 0;
    cell.focus();
}

function handleGridKeyDown(event) {
    const cell = event.target.closest(".cell");
    if (!cell || event.altKey || event.ctrlKey || event.metaKey) return;
    let row = Number(cell.dataset.row);
    let col = Number(cell.dataset.col);
    switch (event.key) {
        case "ArrowUp": row = Math.max(0, row - 1); break;
        case "ArrowDown": row = Math.min(state.puzzle.height - 1, row + 1); break;
        case "ArrowLeft": col = Math.max(0, col - 1); break;
        case "ArrowRight": col = Math.min(state.puzzle.width - 1, col + 1); break;
        case " ":
        case "Enter":
            event.preventDefault();
            paintCell(cell, state.tool);
            return;
        default: return;
    }
    event.preventDefault();
    focusCell(row, col);
}

function paintCell(cell, action) {
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    let targetState = CellState.UNKNOWN;
    if (action === "fill") {
        targetState = CellState.FILLED;
    } else if (action === "mark") {
        targetState = CellState.MARKED;
    }
    if (updateCell(row, col, targetState)) {
        state.moveCount++;
        updatePerformanceDisplay();
        evaluateBoard();
    }
}

function updateCell(row, col, nextState) {
    if (state.board[row][col] === nextState) {
        return false;
    }
    state.board[row][col] = nextState;
    syncCell(row, col);
    return true;
}

function syncCell(row, col) {
    const cell = state.cells[row][col];
    const label = state.board[row][col] === CellState.FILLED ? "filled" :
        state.board[row][col] === CellState.MARKED ? "marked empty" : "unknown";
    cell.setAttribute("aria-label", `Row ${row + 1}, Column ${col + 1}: ${label}. Row clues: ${state.puzzle.rowHints[row].join(", ")}. Column clues: ${state.puzzle.columnHints[col].join(", ")}.`);
    cell.classList.toggle("filled", state.board[row][col] === CellState.FILLED);
    cell.classList.toggle("marked", state.board[row][col] === CellState.MARKED);
}

function evaluateBoard(options = {}) {
    if (!state.puzzle) {
        return;
    }
    const { skipAutoMark = false } = options;
    const rowStatuses = state.puzzle.rowHints.map((hints, rowIdx) =>
        evaluateLine(state.board[rowIdx], hints)
    );
    const columnStatuses = state.puzzle.columnHints.map((hints, colIdx) =>
        evaluateLine(state.board.map((row) => row[colIdx]), hints)
    );

    updateHintStyles(state.rowHintEls, rowStatuses);
    updateHintStyles(state.columnHintEls, columnStatuses);
    highlightGridConflicts(rowStatuses, columnStatuses);

    const solved =
        rowStatuses.every((status) => status.solved) && columnStatuses.every((status) => status.solved);
    const contradictionsPresent =
        rowStatuses.some((status) => status.contradiction) ||
        columnStatuses.some((status) => status.contradiction);
    const hasMoves = state.board.some((row) => row.some((cell) => cell !== CellState.UNKNOWN));
    updateStatusLine(solved, contradictionsPresent, hasMoves);

    if (!skipAutoMark && elements.autoMarkToggle.checked) {
        const changed = autoMarkSolvedLines(rowStatuses, columnStatuses);
        if (changed) {
            evaluateBoard({ skipAutoMark: true });
        }
    }
}

function evaluateLine(line, displayHints) {
    const hints = normalizeHints(displayHints);
    const runs = [];
    let streak = 0;
    line.forEach((value) => {
        if (value === CellState.FILLED) {
            streak += 1;
        } else if (streak) {
            runs.push(streak);
            streak = 0;
        }
    });
    if (streak) {
        runs.push(streak);
    }
    const filledCount = runs.reduce((sum, run) => sum + run, 0);
    const target = hints.reduce((sum, hint) => sum + hint, 0);
    const maxHint = hints.length ? Math.max(...hints) : 0;
    let contradiction = false;
    if (!hints.length && filledCount > 0) {
        contradiction = true;
    }
    if (filledCount > target) {
        contradiction = true;
    }
    if (runs.some((run) => run > maxHint)) {
        contradiction = true;
    }
    const solved =
        !contradiction &&
        filledCount === target &&
        runs.length === hints.length &&
        runs.every((run, idx) => run === hints[idx]);
    return { runs, contradiction, solved };
}

function updateHintStyles(elementsList, statuses) {
    elementsList.forEach((el, idx) => {
        const status = statuses[idx];
        el.classList.toggle("contradiction", status.contradiction);
        el.classList.toggle("complete", status.solved);
    });
}

function highlightGridConflicts(rowStatuses, columnStatuses) {
    const rowFlags = rowStatuses.map((status) => status.contradiction);
    const colFlags = columnStatuses.map((status) => status.contradiction);
    for (let row = 0; row < state.puzzle.height; row += 1) {
        for (let col = 0; col < state.puzzle.width; col += 1) {
            const hasIssue = rowFlags[row] || colFlags[col];
            state.cells[row][col].classList.toggle("contradiction", hasIssue);
        }
    }
}

function autoMarkSolvedLines(rowStatuses, columnStatuses) {
    let changed = false;
    rowStatuses.forEach((status, rowIdx) => {
        if (status.solved) {
            for (let col = 0; col < state.puzzle.width; col += 1) {
                if (state.board[rowIdx][col] === CellState.UNKNOWN) {
                    changed = updateCell(rowIdx, col, CellState.MARKED) || changed;
                }
            }
        }
    });
    columnStatuses.forEach((status, colIdx) => {
        if (status.solved) {
            for (let row = 0; row < state.puzzle.height; row += 1) {
                if (state.board[row][colIdx] === CellState.UNKNOWN) {
                    changed = updateCell(row, colIdx, CellState.MARKED) || changed;
                }
            }
        }
    });
    return changed;
}

function updateStatusLine(solved, contradictionsPresent, hasMoves) {
    if (!state.puzzle) {
        elements.statusLine.textContent = "Pick a puzzle to begin.";
        return;
    }
    if (solved) {
        elements.statusLine.textContent = `Solved ${state.puzzle.name}! ${state.puzzle.description}`;
        // Stop timer
        if (state.timerInterval) {
            clearInterval(state.timerInterval);
            state.timerInterval = null;
        }
        // Celebrate!
        handlePuzzleSolved();
    } else if (contradictionsPresent) {
        elements.statusLine.textContent = "Contradictions glow in pink – adjust until the numbers fit.";
    } else if (!hasMoves) {
        elements.statusLine.textContent = state.puzzle.description;
    } else {
        elements.statusLine.textContent = "Drag to fill or mark. Numbers count contiguous filled groups.";
    }
}

// NEW ENGAGEMENT FEATURES

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function updateTimer() {
    if (!state.startTime) return;
    const elapsed = Math.floor((Date.now() - state.startTime) / 1000);
    elements.timer.textContent = formatTime(elapsed);
}

function updatePerformanceDisplay() {
    elements.moveCounter.textContent = state.moveCount.toString();
    elements.hintCounter.textContent = state.hintsUsed.toString();
}

function updateProgressDisplay() {
    const progress = state.progress;
    elements.totalSolved.textContent = progress.stats.totalSolved.toString();
    elements.perfectSolves.textContent = progress.stats.perfectSolves.toString();
    elements.totalTime.textContent = formatTime(progress.stats.totalTime);
    elements.dailyStreak.textContent = `${progress.dailyStreak} 🔥`;
}

function setDifficultyFilter(filter) {
    state.currentFilter = filter;
    elements.filterButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === filter);
    });
    populatePuzzlePicker();
}

function loadDailyPuzzle() {
    const seed = GameProgress.getDailyPuzzle();
    const index = seed % state.puzzles.length;
    const dailyPuzzle = state.puzzles[index];
    loadPuzzle(dailyPuzzle.id);
    state.progress.dailyStreak = GameProgress.checkDailyStreak();
    updateProgressDisplay();
}

function provideHint() {
    if (!state.puzzle) return;

    // Find cells for hints
    const hints = [];

    // Strategy 1: Find rows/columns that are nearly complete
    for (let row = 0; row < state.puzzle.height; row++) {
        const rowStatus = evaluateLine(state.board[row], state.puzzle.rowHints[row]);
        if (!rowStatus.solved && !rowStatus.contradiction) {
            // Look for cells that must be filled
            for (let col = 0; col < state.puzzle.width; col++) {
                if (state.board[row][col] === CellState.UNKNOWN && state.puzzle.grid[row][col]) {
                    hints.push({ row, col, expected: true });
                }
            }
        }
    }

    // Strategy 2: Check columns
    for (let col = 0; col < state.puzzle.width; col++) {
        const colLine = state.board.map(row => row[col]);
        const colStatus = evaluateLine(colLine, state.puzzle.columnHints[col]);
        if (!colStatus.solved && !colStatus.contradiction) {
            for (let row = 0; row < state.puzzle.height; row++) {
                if (state.board[row][col] === CellState.UNKNOWN && state.puzzle.grid[row][col]) {
                    hints.push({ row, col, expected: true });
                }
            }
        }
    }

    // Pick a random hint
    if (hints.length > 0) {
        const hint = hints[Math.floor(Math.random() * hints.length)];
        const cell = state.cells[hint.row][hint.col];

        // Visual feedback
        cell.classList.add('hint-reveal');
        setTimeout(() => cell.classList.remove('hint-reveal'), 800);

        // Update hint count
        state.hintsUsed++;
        updatePerformanceDisplay();

        // Optionally apply the hint (for easier difficulty). Skip it if the
        // grid was reset or another puzzle was loaded in the meantime.
        const board = state.board;
        setTimeout(() => {
            if (state.board !== board) return;
            if (state.board[hint.row][hint.col] === CellState.UNKNOWN) {
                updateCell(hint.row, hint.col, CellState.FILLED);
                evaluateBoard();
            }
        }, 1000);

        elements.statusLine.textContent = `Hint: Check row ${hint.row + 1}, column ${hint.col + 1}`;
    } else {
        elements.statusLine.textContent = "No more hints available - you're doing great!";
    }
}

function handlePuzzleSolved() {
    if (state.completionRecorded) return;
    state.completionRecorded = true;
    const elapsedTime = Math.floor((Date.now() - state.startTime) / 1000);

    // Compare with the best time before this solve is saved over it
    const previousBest = GameProgress.load().stats.fastestTimes[state.puzzle.id];
    const isNewBest = !previousBest || elapsedTime < previousBest;

    // Save progress
    const updatedProgress = GameProgress.markCompleted(state.puzzle.id, elapsedTime, state.hintsUsed);
    state.progress = updatedProgress;

    // Check for achievements
    const newAchievements = GameProgress.checkAchievements(updatedProgress);

    // Update displays
    updateProgressDisplay();
    // Refresh to show checkmark. Keep the solved puzzle on the board even when
    // the difficulty filter hides it (Shuffle and Today's Puzzle ignore the filter).
    populatePuzzlePicker({ keepCurrent: true });

    // Show celebration
    showCelebration(elapsedTime, newAchievements, isNewBest);
}

function showCelebration(time, newAchievements, isNewBest) {
    const isPerfect = state.hintsUsed === 0;

    // Set celebration title
    if (isPerfect && isNewBest) {
        elements.celebrationTitle.textContent = '🏆 Perfect Solve!';
    } else if (isPerfect) {
        elements.celebrationTitle.textContent = '⭐ Flawless Victory!';
    } else if (isNewBest) {
        elements.celebrationTitle.textContent = '🎉 New Record!';
    } else {
        elements.celebrationTitle.textContent = '✅ Puzzle Solved!';
    }

    // Set stats
    elements.celebrationStats.innerHTML = `
        <strong>${state.puzzle.name}</strong><br>
        Time: ${formatTime(time)}<br>
        Moves: ${state.moveCount}<br>
        Hints: ${state.hintsUsed}${isPerfect ? ' (Perfect!)' : ''}
    `;

    // Show achievements
    if (newAchievements.length > 0) {
        elements.celebrationAchievements.innerHTML = `
            <div style="background: rgba(6, 214, 160, 0.2); padding: 1rem; border-radius: 12px; margin-top: 1rem;">
                <strong style="display: block; margin-bottom: 0.5rem;">🏅 New Achievements!</strong>
                ${newAchievements.map(ach => `<div>${ach.name}: ${ach.desc}</div>`).join('')}
            </div>
        `;
        displayAchievements(newAchievements);
    } else {
        elements.celebrationAchievements.innerHTML = '';
    }

    // Show overlay
    state.celebrationReturnFocus = document.activeElement;
    elements.celebrationOverlay.style.display = 'flex';
    elements.appShell.inert = true;
    elements.celebrationNext.focus();

    // Create confetti effect
    createConfetti();
}

function closeCelebration(restoreFocus = true) {
    elements.celebrationOverlay.style.display = 'none';
    elements.appShell.inert = false;
    if (restoreFocus) {
        if (state.celebrationReturnFocus?.isConnected && state.celebrationReturnFocus !== document.body) {
            state.celebrationReturnFocus.focus();
        } else {
            focusCell(0, 0);
        }
    }
    state.celebrationReturnFocus = null;
}

function displayAchievements(achievements) {
    if (achievements.length === 0) return;

    elements.achievementsPanel.style.display = 'block';
    elements.achievementsList.innerHTML = achievements.map(ach => `
        <div class="achievement-item">
            <strong>${ach.name}</strong>
            <div>${ach.desc}</div>
        </div>
    `).join('');

    // Hide after 5 seconds
    setTimeout(() => {
        elements.achievementsPanel.style.display = 'none';
    }, 5000);
}

function createConfetti() {
    const colors = ['#06d6a0', '#118ab2', '#ffd166', '#ef476f', '#8b5cf6'];
    const overlay = elements.celebrationOverlay;

    for (let i = 0; i < 50; i++) {
        const confetti = document.createElement('div');
        confetti.className = 'confetti';
        confetti.style.left = Math.random() * 100 + '%';
        confetti.style.background = colors[Math.floor(Math.random() * colors.length)];
        confetti.style.animationDelay = Math.random() * 0.5 + 's';
        confetti.style.animationDuration = (Math.random() * 2 + 2) + 's';
        overlay.appendChild(confetti);

        // Remove after animation
        setTimeout(() => confetti.remove(), 3000);
    }
}

window.addEventListener("pointerup", () => {
    state.pointerId = null;
    state.strokeAction = null;
});

init();
