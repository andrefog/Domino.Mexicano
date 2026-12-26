(() => {
  const STORAGE_KEY = "domino-mexicano-partida-v1";
  const ROUNDS = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
  const MIN_PLAYERS = 2;
  const MAX_PLAYERS = 8;
  const PIP_COLORS = {
    12: "#6b7280",
    11: "#06b6d4",
    10: "#f97316",
    9: "#7c3aed",
    8: "#0f766e",
    7: "#111827",
    6: "#eab308",
    5: "#2563eb",
    4: "#92400e",
    3: "#dc2626",
    2: "#16a34a",
    1: "#1e3a8a",
    0: "#1e3a8a",
  };

  const els = {
    setupScreen: document.getElementById("setup-screen"),
    gameScreen: document.getElementById("game-screen"),
    playerCount: document.getElementById("player-count"),
    nameFields: document.getElementById("name-fields"),
    setupForm: document.getElementById("setup-form"),
    setupError: document.getElementById("setup-error"),
    matchStatus: document.getElementById("match-status"),
    gameTitle: document.getElementById("game-title"),
    newMatchBtn: document.getElementById("new-match-btn"),
    rankingList: document.getElementById("ranking-list"),
    leaderLabel: document.getElementById("leader-label"),
    scoreTable: document.getElementById("score-table"),
    scoreHeadRow: document.getElementById("score-head-row"),
    scoreBody: document.getElementById("score-body"),
    scoreTotalRow: document.getElementById("score-total-row"),
    rankingStrip: document.querySelector(".ranking-strip"),
    resultsPanel: document.getElementById("results-panel"),
    resultsLead: document.getElementById("results-lead"),
    resultsWarning: document.getElementById("results-warning"),
    podium: document.getElementById("podium"),
    rematchBtn: document.getElementById("rematch-btn"),
    newPlayersBtn: document.getElementById("new-players-btn"),
    modalRoot: document.getElementById("modal-root"),
    modalSame: document.getElementById("modal-same"),
    modalNew: document.getElementById("modal-new"),
    modalCancel: document.getElementById("modal-cancel"),
  };

  const state = {
    playerCount: 4,
    draftNames: defaultNames(4),
    players: [],
    scores: emptyScores(0),
  };

  function defaultNames(count) {
    return Array.from({ length: count }, (_, i) => `Jogador ${i + 1}`);
  }

  function emptyScores(playerCount) {
    const scores = {};
    for (const round of ROUNDS) {
      scores[round] = Array.from({ length: playerCount }, () => null);
    }
    return scores;
  }

  function cloneScores(scores, playerCount) {
    const next = emptyScores(playerCount);
    for (const round of ROUNDS) {
      const row = Array.isArray(scores?.[round]) ? scores[round] : [];
      next[round] = Array.from({ length: playerCount }, (_, i) => normalizeScore(row[i]));
    }
    return next;
  }

  function normalizeScore(value) {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    if (!Number.isInteger(number) || number < 0) return null;
    return number;
  }

  function save() {
    const payload = {
      version: 1,
      playerCount: state.playerCount,
      draftNames: state.draftNames,
      players: state.players,
      scores: state.scores,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      const count = Number(data.playerCount);
      if (!Number.isInteger(count) || count < MIN_PLAYERS || count > MAX_PLAYERS) return false;
      state.playerCount = count;
      state.draftNames = Array.from({ length: count }, (_, i) => {
        const name = typeof data.draftNames?.[i] === "string" ? data.draftNames[i] : `Jogador ${i + 1}`;
        return name;
      });
      if (Array.isArray(data.players) && data.players.length === count && data.players.every((n) => typeof n === "string" && n.trim())) {
        state.players = data.players.map((n) => n.trim());
        state.scores = cloneScores(data.scores, count);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  function totals() {
    return state.players.map((_, playerIndex) =>
      ROUNDS.reduce((sum, round) => {
        const value = state.scores[round][playerIndex];
        return sum + (typeof value === "number" ? value : 0);
      }, 0)
    );
  }

  function filledRoundCount() {
    return ROUNDS.filter((round) => state.scores[round].every((value) => typeof value === "number")).length;
  }

  function currentRound() {
    return ROUNDS.find((round) => state.scores[round].some((value) => value === null)) ?? null;
  }

  function roundZeroComplete() {
    return state.players.length > 0 && state.scores[0].every((value) => typeof value === "number");
  }

  function hasAnyScore() {
    return ROUNDS.some((round) => state.scores[round].some((value) => typeof value === "number"));
  }

  function ranking() {
    const liveTotals = totals();
    const rows = state.players.map((name, index) => ({
      name,
      index,
      total: liveTotals[index],
    }));
    rows.sort((a, b) => a.total - b.total || a.index - b.index);
    let place = 1;
    return rows.map((row, i) => {
      if (i > 0 && row.total !== rows[i - 1].total) place = i + 1;
      return { ...row, place };
    });
  }

  function leaders() {
    if (!hasAnyScore()) return [];
    const ranked = ranking();
    const best = ranked[0].total;
    return ranked.filter((row) => row.total === best);
  }

  function showSetupError(message) {
    els.setupError.hidden = !message;
    els.setupError.textContent = message || "";
  }

  function renderCountButtons() {
    els.playerCount.innerHTML = "";
    for (let count = MIN_PLAYERS; count <= MAX_PLAYERS; count += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "count-btn";
      button.dataset.count = String(count);
      button.setAttribute("role", "radio");
      button.setAttribute("aria-checked", String(count === state.playerCount));
      button.textContent = String(count);
      button.addEventListener("click", () => setPlayerCount(count));
      els.playerCount.appendChild(button);
    }
  }

  function renderNameFields() {
    els.nameFields.innerHTML = "";
    for (let i = 0; i < state.playerCount; i += 1) {
      const wrap = document.createElement("div");
      wrap.className = "field";
      const id = `player-name-${i}`;
      wrap.innerHTML = `
        <label for="${id}">Jogador ${i + 1}</label>
        <input id="${id}" name="${id}" type="text" maxlength="24" autocomplete="nickname" placeholder="Nome do jogador ${i + 1}" value="">
      `;
      const input = wrap.querySelector("input");
      input.value = state.draftNames[i] || "";
      input.addEventListener("input", () => {
        state.draftNames[i] = input.value;
        save();
      });
      els.nameFields.appendChild(wrap);
    }
  }

  function setPlayerCount(count) {
    const nextNames = Array.from({ length: count }, (_, i) => state.draftNames[i] || `Jogador ${i + 1}`);
    state.playerCount = count;
    state.draftNames = nextNames;
    renderCountButtons();
    renderNameFields();
    showSetupError("");
    save();
  }

  function validateNames(names) {
    const trimmed = names.map((name) => name.trim());
    if (trimmed.some((name) => !name)) {
      return "Preencha o nome de todos os jogadores.";
    }
    const seen = new Set();
    for (const name of trimmed) {
      const key = name.toLocaleLowerCase("pt-BR");
      if (seen.has(key)) return "Cada jogador precisa de um nome diferente.";
      seen.add(key);
    }
    return "";
  }

  function startMatch(players) {
    state.players = players;
    state.draftNames = [...players];
    state.playerCount = players.length;
    state.scores = emptyScores(players.length);
    save();
    showGame();
  }

  function rematchSamePlayers() {
    state.scores = emptyScores(state.players.length);
    save();
    closeModal();
    showGame();
    const firstInput = els.scoreBody.querySelector("input");
    firstInput?.focus();
  }

  function resetToSetup() {
    state.players = [];
    state.scores = emptyScores(0);
    save();
    closeModal();
    showSetup();
  }

  function showSetup() {
    document.body.classList.remove("is-playing");
    els.setupScreen.hidden = false;
    els.gameScreen.hidden = true;
    els.rankingStrip?.classList.remove("is-stuck");
    renderCountButtons();
    renderNameFields();
    showSetupError("");
  }

  function showGame() {
    document.body.classList.add("is-playing");
    els.setupScreen.hidden = true;
    els.gameScreen.hidden = false;
    renderGame();
  }

  function renderGame() {
    const current = currentRound();
    const complete = roundZeroComplete();
    const filled = filledRoundCount();
    els.gameTitle.textContent = `Placar · ${state.players.length} jogadores`;
    els.matchStatus.textContent = complete
      ? "Rodada 0 concluída"
      : current === null
        ? "Partida em andamento"
        : `Rodada atual: ${current}-${current} · ${filled}/13 rodadas fechadas`;

    renderRanking();
    renderTable(current);
    renderResults();
    updateRankingStuck();
  }

  function renderRanking() {
    const ranked = ranking();
    const lead = leaders();
    els.rankingList.innerHTML = "";

    if (!hasAnyScore()) {
      els.leaderLabel.textContent = "Menor pontuação vence";
    } else if (lead.length === 1) {
      els.leaderLabel.textContent = `Na frente: ${lead[0].name} · ${lead[0].total} pts`;
    } else {
      els.leaderLabel.textContent = `Empate na liderança: ${lead.map((row) => row.name).join(", ")} · ${lead[0].total} pts`;
    }

    for (const row of ranked) {
      const item = document.createElement("li");
      item.className = `rank-chip${lead.some((leader) => leader.index === row.index) ? " is-leader" : ""}`;
      item.innerHTML = `<span class="rank-pos">${row.place}º</span><span>${escapeHtml(row.name)}</span><strong>${row.total}</strong>`;
      els.rankingList.appendChild(item);
    }
  }

  function renderTable(current) {
    const leadIndexes = new Set(leaders().map((row) => row.index));
    els.scoreTable.dataset.players = String(state.players.length);
    els.scoreHeadRow.innerHTML = `<th class="round-col" scope="col">Rodada</th>`;
    for (const [index, name] of state.players.entries()) {
      const th = document.createElement("th");
      th.scope = "col";
      th.className = `player-head${leadIndexes.has(index) ? " is-leader" : ""}`;
      th.textContent = name;
      els.scoreHeadRow.appendChild(th);
    }

    els.scoreBody.innerHTML = "";
    for (const round of ROUNDS) {
      const tr = document.createElement("tr");
      const done = state.scores[round].every((value) => typeof value === "number");
      if (round === current) tr.classList.add("is-current");
      else if (done) tr.classList.add("is-done");

      const roundHeader = document.createElement("th");
      roundHeader.scope = "row";
      roundHeader.className = "round-col";
      roundHeader.setAttribute("aria-label", `Rodada ${round}, doble ${round}-${round}`);
      roundHeader.innerHTML = roundMarkHtml(round);
      tr.appendChild(roundHeader);

      state.players.forEach((name, playerIndex) => {
        const td = document.createElement("td");
        const value = state.scores[round][playerIndex];
        const cell = document.createElement("div");
        cell.className = `score-cell${value === 0 ? " is-zero" : ""}`;

        const input = document.createElement("input");
        input.className = "score-input";
        input.type = "number";
        input.min = "0";
        input.step = "1";
        input.size = 4;
        input.inputMode = "numeric";
        input.autocomplete = "off";
        input.enterKeyHint = "next";
        input.dataset.round = String(round);
        input.dataset.player = String(playerIndex);
        input.setAttribute("aria-label", `${name}, rodada ${round}-${round}`);
        if (typeof value === "number") input.value = String(value);

        input.addEventListener("input", () => onScoreInput(round, playerIndex, input.value));
        input.addEventListener("keydown", (event) => onScoreKeydown(event, round, playerIndex));

        cell.append(input);
        td.appendChild(cell);
        tr.appendChild(td);
      });

      els.scoreBody.appendChild(tr);
    }

    const playerTotals = totals();
    els.scoreTotalRow.innerHTML = `<th class="round-col" scope="row">Total</th>`;
    playerTotals.forEach((total, index) => {
      const td = document.createElement("td");
      td.className = `total-cell${leadIndexes.has(index) ? " is-leader" : ""}`;
      td.textContent = String(total);
      els.scoreTotalRow.appendChild(td);
    });
  }

  function renderResults() {
    const complete = roundZeroComplete();
    els.resultsPanel.hidden = !complete;
    if (!complete) return;

    const ranked = ranking();
    const winners = ranked.filter((row) => row.place === 1);
    const missing = ROUNDS.filter((round) => state.scores[round].some((value) => value === null));

    if (winners.length === 1) {
      els.resultsLead.textContent = `${winners[0].name} venceu com ${winners[0].total} pontos. No Dominó Mexicano, a menor soma ganha.`;
    } else {
      els.resultsLead.textContent = `Empate entre ${winners.map((row) => row.name).join(" e ")} com ${winners[0].total} pontos. No Dominó Mexicano, a menor soma ganha.`;
    }

    if (missing.length) {
      els.resultsWarning.hidden = false;
      els.resultsWarning.textContent = `A rodada 0 já foi fechada, mas ainda faltam pontos nas rodadas ${missing.join(", ")}. O total considera só o que foi lançado.`;
    } else {
      els.resultsWarning.hidden = true;
      els.resultsWarning.textContent = "";
    }

    els.podium.innerHTML = "";
    for (const row of ranked) {
      const item = document.createElement("li");
      item.className = `podium-item${row.place === 1 ? " is-winner" : ""}`;
      item.innerHTML = `
        <span class="podium-place">${row.place}º</span>
        <span>${escapeHtml(row.name)}</span>
        <span class="podium-score">${row.total} pts</span>
      `;
      els.podium.appendChild(item);
    }
  }

  function onScoreInput(round, playerIndex, raw) {
    if (raw === "") {
      setScore(round, playerIndex, null);
      refreshLiveBits();
      return;
    }
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 0) return;
    setScore(round, playerIndex, value);
    refreshLiveBits();
  }

  function onScoreKeydown(event, round, playerIndex) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const nextPlayer = playerIndex + 1;
    if (nextPlayer < state.players.length) {
      focusScore(round, nextPlayer);
      return;
    }
    const roundIndex = ROUNDS.indexOf(round);
    const nextRound = ROUNDS[roundIndex + 1];
    if (nextRound !== undefined) focusScore(nextRound, 0);
  }

  function setScore(round, playerIndex, value) {
    state.scores[round][playerIndex] = value;
    save();
  }

  function refreshLiveBits() {
    const current = currentRound();
    const filled = filledRoundCount();
    const complete = roundZeroComplete();
    els.matchStatus.textContent = complete
      ? "Rodada 0 concluída"
      : `Rodada atual: ${current}-${current} · ${filled}/13 rodadas fechadas`;
    renderRanking();
    updateTableChrome(current);
    renderResults();
    updateRankingStuck();
  }

  function updateTableChrome(current) {
    const leadIndexes = new Set(leaders().map((row) => row.index));
    [...els.scoreHeadRow.querySelectorAll(".player-head")].forEach((th, index) => {
      th.classList.toggle("is-leader", leadIndexes.has(index));
    });
    [...els.scoreBody.querySelectorAll("tr")].forEach((tr, index) => {
      const round = ROUNDS[index];
      const done = state.scores[round].every((value) => typeof value === "number");
      tr.classList.toggle("is-current", round === current);
      tr.classList.toggle("is-done", round !== current && done);
      [...tr.querySelectorAll(".score-cell")].forEach((cell, playerIndex) => {
        const value = state.scores[round][playerIndex];
        cell.classList.toggle("is-zero", value === 0);
      });
    });
    const playerTotals = totals();
    [...els.scoreTotalRow.querySelectorAll(".total-cell")].forEach((td, index) => {
      td.textContent = String(playerTotals[index]);
      td.classList.toggle("is-leader", leadIndexes.has(index));
    });
  }

  function focusScore(round, playerIndex) {
    const input = els.scoreBody.querySelector(`input[data-round="${round}"][data-player="${playerIndex}"]`);
    input?.focus();
    input?.select();
  }

  function openModal() {
    els.modalRoot.hidden = false;
    els.modalSame.focus();
  }

  function closeModal() {
    els.modalRoot.hidden = true;
  }

  function pipLayout(value) {
    const x2 = [28, 72];
    const x3 = [22, 50, 78];
    const x4 = [16, 38.5, 61.5, 84];
    const y2 = [32, 68];
    const y3 = [24, 50, 76];
    const row = (xs, y) => xs.map((x) => [x, y]);
    const layouts = {
      0: [],
      1: [[50, 50]],
      2: [[26, 28], [74, 72]],
      3: [[26, 28], [50, 50], [74, 72]],
      4: [...row(x2, y2[0]), ...row(x2, y2[1])],
      5: [...row(x2, y2[0]), [50, 50], ...row(x2, y2[1])],
      6: [...row(x3, y2[0]), ...row(x3, y2[1])],
      7: [...row(x3, y3[0]), [50, 50], ...row(x3, y3[2])],
      8: [...row(x3, y3[0]), [x3[0], 50], [x3[2], 50], ...row(x3, y3[2])],
      9: [...row(x3, y3[0]), ...row(x3, y3[1]), ...row(x3, y3[2])],
      10: [...row(x4, y3[0]), [x4[1], 50], [x4[2], 50], ...row(x4, y3[2])],
      11: [...row(x4, y3[0]), ...row(x3, 50), ...row(x4, y3[2])],
      12: [...row(x4, y3[0]), ...row(x4, y3[1]), ...row(x4, y3[2])],
    };
    return layouts[value] || [];
  }

  function pipRadius(value) {
    if (value >= 10) return 4.6;
    if (value >= 6) return 5.6;
    return 6.6;
  }

  function halfPips(value, originX, originY, width, height) {
    const color = PIP_COLORS[value];
    const radius = (pipRadius(value) / 100) * Math.min(width, height);
    const stroke = value === 6 ? "#854d0e" : "none";
    const strokeWidth = value === 6 ? 0.35 : 0;
    return pipLayout(value)
      .map(([x, y]) => {
        const cx = originX + (x / 100) * width;
        const cy = originY + (y / 100) * height;
        return `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${radius.toFixed(2)}" fill="${color}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`;
      })
      .join("");
  }

  function doubleTileSvg(value) {
    const halfW = 32;
    const halfH = 28;
    return `
      <svg class="double-tile" viewBox="0 0 72 34" width="72" height="34" aria-hidden="true" focusable="false">
        <rect x="1.2" y="1.2" width="69.6" height="31.6" rx="4.2" fill="#fffaf1" stroke="#2b2118" stroke-width="2"/>
        <line x1="36" y1="3.2" x2="36" y2="30.8" stroke="#2b2118" stroke-width="2"/>
        ${halfPips(value, 3, 3, halfW, halfH)}
        ${halfPips(value, 37, 3, halfW, halfH)}
      </svg>
    `;
  }

  function updateRankingStuck() {
    const strip = els.rankingStrip;
    if (!strip || els.gameScreen.hidden) {
      strip?.classList.remove("is-stuck");
      return;
    }
    const stickTop = Number.parseFloat(getComputedStyle(strip).top) || 0;
    strip.classList.toggle("is-stuck", strip.getBoundingClientRect().top <= stickTop + 0.5);
  }

  function roundMarkHtml(round) {
    return `
      <span class="round-mark" title="Começa com o doble ${round}-${round}">
        <span class="round-number">${round}</span>
        ${doubleTileSvg(round)}
      </span>
    `;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  els.setupForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const names = state.draftNames.slice(0, state.playerCount);
    const error = validateNames(names);
    if (error) {
      showSetupError(error);
      return;
    }
    startMatch(names.map((name) => name.trim()));
  });

  els.newMatchBtn.addEventListener("click", openModal);
  els.modalSame.addEventListener("click", rematchSamePlayers);
  els.modalNew.addEventListener("click", resetToSetup);
  els.modalCancel.addEventListener("click", closeModal);
  els.modalRoot.addEventListener("click", (event) => {
    if (event.target.matches("[data-close-modal]")) closeModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.modalRoot.hidden) closeModal();
  });
  els.rematchBtn.addEventListener("click", rematchSamePlayers);
  els.newPlayersBtn.addEventListener("click", resetToSetup);
  window.addEventListener("scroll", updateRankingStuck, { passive: true });
  window.addEventListener("resize", updateRankingStuck);

  const restoredMatch = load();
  if (restoredMatch) showGame();
  else showSetup();
})();
