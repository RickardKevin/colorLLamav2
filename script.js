const HIGH_SCORE_COOKIE = "colorllamaHighScore";
const HISTORY_STORAGE_KEY = "colorllamaScoreHistory";
const HISTORY_LIMIT = 10;
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const DEFAULT_COLOR_VALUE = 127;

function readHighScore() {
  const cookie = document.cookie.split("; ").find((item) =>
    item.startsWith(`${HIGH_SCORE_COOKIE}=`)
  );
  const score = cookie
    ? Number(cookie.slice(HIGH_SCORE_COOKIE.length + 1))
    : 0;

  return Number.isFinite(score) && score >= 0 && score <= 100 ? score : 0;
}

const gameState = {
  highScore: readHighScore(),
  target: { red: 0, green: 0, blue: 0 },
  guess: {
    red: DEFAULT_COLOR_VALUE,
    green: DEFAULT_COLOR_VALUE,
    blue: DEFAULT_COLOR_VALUE,
  },
  timer: null,
  roundActive: false,
};

document.addEventListener("DOMContentLoaded", () => {
  renderHighScore();
  renderHistory();
  ["red", "green", "blue"].forEach((channel) => updateSliderVisual(channel));
});

function readHistory() {
  try {
    const history = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || "[]");
    return Array.isArray(history) ? history : [];
  } catch {
    return [];
  }
}

function saveHistoryScore(score) {
  const history = readHistory();
  history.unshift({
    score,
    delta: {
      red: gameState.guess.red - gameState.target.red,
      green: gameState.guess.green - gameState.target.green,
      blue: gameState.guess.blue - gameState.target.blue,
    },
    playedAt: new Date().toISOString(),
  });
  try {
    localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify(history.slice(0, HISTORY_LIMIT))
    );
  } catch {
    // Storage may be unavailable; the round should still complete normally.
  }
  renderHistory();
}

function renderHistory() {
  const historyList = document.getElementById("historyList");
  if (!historyList) {
    return;
  }

  const history = readHistory();
  historyList.replaceChildren();

  if (history.length === 0) {
    const row = document.createElement("tr");
    row.className = "emptyHistory";
    row.innerHTML = '<td colspan="6">No rounds scored yet</td>';
    historyList.appendChild(row);
    return;
  }

  history.forEach((entry, index) => {
    const row = document.createElement("tr");
    const playedAt = new Date(entry.playedAt);
    const playedLabel = Number.isNaN(playedAt.getTime())
      ? "Unknown"
      : playedAt.toLocaleString([], { dateStyle: "short", timeStyle: "short" });
    const delta = entry.delta || {};
    const formatDelta = (value) => {
      const number = Number(value);
      if (!Number.isFinite(number)) return "—";
      return number > 0 ? `+${number}` : String(number);
    };
    row.innerHTML =
      `<td>Round ${history.length - index}</td>` +
      `<td>${Number(entry.score).toFixed(2)}%</td>` +
      `<td>${formatDelta(delta.red)}</td>` +
      `<td>${formatDelta(delta.green)}</td>` +
      `<td>${formatDelta(delta.blue)}</td>` +
      `<td>${playedLabel}</td>`;
    historyList.appendChild(row);
  });
}

function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    // Storage may be unavailable; the in-page view can still be cleared.
  }
  renderHistory();
}

function setGuessColor(channel, value) {
  gameState.guess[channel] = Number(value);
  updateSliderVisual(channel);
  setBoxColor();
}

function updateSliderVisual(channel) {
  const slider = document.getElementById(`${channel}Slider`);
  const output = document.getElementById(`${channel}Value`);
  if (!slider) {
    return;
  }

  const value = Number(slider.value);
  const fill = ((value - Number(slider.min)) / (Number(slider.max) - Number(slider.min))) * 100;
  slider.style.setProperty("--fill", `${fill}%`);
  if (output) {
    output.textContent = String(value);
  }
}

function redSliderChange(value) {
  setGuessColor("red", value);
}

function greenSliderChange(value) {
  setGuessColor("green", value);
}

function blueSliderChange(value) {
  setGuessColor("blue", value);
}

function setBoxColor() {
  document.getElementById("colorBox").style.backgroundColor =
    `rgb(${gameState.guess.red}, ${gameState.guess.green}, ${gameState.guess.blue})`;
}

function resetBoxColor() {
  const colorBox = document.getElementById("colorBox");
  colorBox.style.backgroundColor = "rgb(255, 255, 255)";
  colorBox.replaceChildren();
  gameState.guess = {
    red: DEFAULT_COLOR_VALUE,
    green: DEFAULT_COLOR_VALUE,
    blue: DEFAULT_COLOR_VALUE,
  };
  ["red", "green", "blue"].forEach((channel) => {
    const slider = document.getElementById(`${channel}Slider`);
    slider.value = String(DEFAULT_COLOR_VALUE);
    updateSliderVisual(channel);
  });
}

function startGame(previewSeconds, roundSeconds) {
  if (gameState.roundActive) {
    return;
  }

  if (previewSeconds === undefined) {
    previewSeconds = Number(document.getElementById("previewTime").value) || 11;
  }
  if (roundSeconds === undefined) {
    roundSeconds = Number(document.getElementById("roundTime").value) || 30;
  }
  previewSeconds = Number.isFinite(previewSeconds)
    ? Math.min(120, Math.max(1, Math.round(previewSeconds)))
    : 11;
  roundSeconds = Number.isFinite(roundSeconds)
    ? Math.min(300, Math.max(1, Math.round(roundSeconds)))
    : 30;
  resetBoxColor();
  gameState.target = {
    red: Math.floor(Math.random() * 256),
    green: Math.floor(Math.random() * 256),
    blue: Math.floor(Math.random() * 256),
  };
  gameState.roundActive = true;

  const colorBox = document.getElementById("colorBox");
  colorBox.style.backgroundColor =
    `rgb(${gameState.target.red}, ${gameState.target.green}, ${gameState.target.blue})`;
  colorBox.textContent = "Start!";
  disableButtons();
  runCountdown(previewSeconds, () => {
    resetBoxColor();
    enableButtons();
    disableStart();
    runCountdown(roundSeconds, stopTimer);
  });
}

function runCountdown(seconds, onComplete) {
  const colorBox = document.getElementById("colorBox");
  const duration = Math.max(1, Math.round(seconds));
  const endTime = Date.now() + duration * 1000;
  colorBox.textContent = String(duration);

  gameState.timer = setInterval(() => {
    const timeLeft = Math.ceil((endTime - Date.now()) / 1000);
    if (timeLeft > 0) {
      colorBox.textContent = String(timeLeft);
    } else {
      clearInterval(gameState.timer);
      gameState.timer = null;
      colorBox.textContent = "";
      onComplete();
    }
  }, 250);
}

function speedRound() {
  startGame(2, 5);
}

function showOriginalColor() {
  const { red, green, blue } = gameState.target;
  document.getElementById("colorBox").style.backgroundColor =
    `rgb(${red}, ${green}, ${blue})`;
}

function enableButtons() {
  ["startButton", "compare", "resetButton", "redSlider", "greenSlider", "blueSlider"]
    .forEach((id) => {
      const control = document.getElementById(id);
      control.disabled = false;
      if (id.endsWith("Slider")) {
        control.style.visibility = "visible";
        control.value = String(DEFAULT_COLOR_VALUE);
        control.closest(".channel-control").classList.remove("is-disabled");
        updateSliderVisual(id.replace("Slider", ""));
      }
    });

  gameState.guess = {
    red: DEFAULT_COLOR_VALUE,
    green: DEFAULT_COLOR_VALUE,
    blue: DEFAULT_COLOR_VALUE,
  };
}

function disableButtons() {
  ["startButton", "compare", "resetButton", "redSlider", "greenSlider", "blueSlider"]
    .forEach((id) => {
      const control = document.getElementById(id);
      control.disabled = true;
      if (id.endsWith("Slider")) {
        control.style.visibility = "hidden";
        control.closest(".channel-control").classList.add("is-disabled");
      }
    });
}

function disableStart() {
  document.getElementById("startButton").disabled = true;
}

function enableStart() {
  document.getElementById("startButton").disabled = false;
}

function calculateScore() {
  const totalDifference =
    Math.abs(gameState.target.red - gameState.guess.red) +
    Math.abs(gameState.target.green - gameState.guess.green) +
    Math.abs(gameState.target.blue - gameState.guess.blue);

  return Number((100 * (1 - totalDifference / (3 * 255))).toFixed(2));
}

function saveHighScore(score) {
  if (score <= gameState.highScore) {
    return;
  }

  gameState.highScore = score;
  document.cookie =
    `${HIGH_SCORE_COOKIE}=${score}; Max-Age=${COOKIE_MAX_AGE}; Path=/; SameSite=Lax`;
  renderHighScore();
}

function renderHighScore() {
  const highScore = document.getElementById("highScore");
  if (highScore) {
    highScore.textContent = `High score: ${gameState.highScore.toFixed(2)}%`;
  }
}

function displayComparison() {
  const colorBox = document.getElementById("colorBox");
  const guessBox = document.createElement("div");
  const targetInfo = document.createElement("div");
  const { red, green, blue } = gameState.target;

  guessBox.id = "compareBox";
  guessBox.style.backgroundColor =
    `rgb(${gameState.guess.red}, ${gameState.guess.green}, ${gameState.guess.blue})`;
  guessBox.innerHTML =
    `Your Guess<br>Red: ${gameState.guess.red}<br>Green: ${gameState.guess.green}<br>Blue: ${gameState.guess.blue}`;

  targetInfo.id = "origInfo";
  targetInfo.innerHTML =
    `Actual Color<br>Red: ${red}<br>Green: ${green}<br>Blue: ${blue}`;

  colorBox.replaceChildren(guessBox, targetInfo);
  colorBox.style.backgroundColor = `rgb(${red}, ${green}, ${blue})`;
}

function stopTimer() {
  if (!gameState.roundActive) {
    return;
  }

  clearInterval(gameState.timer);
  gameState.timer = null;
  gameState.roundActive = false;
  enableStart();

  const score = calculateScore();
  saveHighScore(score);
  saveHistoryScore(score);
  displayComparison();
  ["resetButton", "compare", "redSlider", "greenSlider", "blueSlider"].forEach((id) => {
    const control = document.getElementById(id);
    control.disabled = true;
  });
  ["redSlider", "greenSlider", "blueSlider"].forEach((id) => {
    document.getElementById(id).closest(".channel-control").classList.add("is-disabled");
  });
  window.alert(
    `Your score: ${score.toFixed(2)}%\nHigh score: ${gameState.highScore.toFixed(2)}%`
  );
}

function scoreGame() {
  stopTimer();
}
