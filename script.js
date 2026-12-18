(() => {
  const $ = id => document.getElementById(id);
  const state = {};
  let selected = null;
  let busy = false;
  
  // NPCのセリフ関連
let npcCharacter = null;
let lastNpcLine = "";

function showNpcSpeech(lines, rate = 1) {
  if (!lines || lines.length === 0) return;
  if (Math.random() > rate) return;

  // 直前と同じセリフを避ける
  let candidates = lines.filter(line => line !== lastNpcLine);

  // セリフが1種類しかない場合は再利用する
  if (candidates.length === 0) {
    candidates = lines;
  }

  const line = candidates[Math.floor(Math.random() * candidates.length)];

 const bubble = $("npc-speech");
bubble.style.display = "block";
bubble.textContent = line;

const colors = npcCharacter.speechColor || {};

bubble.style.setProperty(
  "--speech-bg",
  colors.background || "#fff"
);

bubble.style.setProperty(
  "--speech-text",
  colors.text || "#333"
);

bubble.style.setProperty(
  "--speech-border",
  colors.border || "#111"
);

lastNpcLine = line;
}

function npcSpeak(type, rate = 1) {
  if (!npcCharacter) return;

  const lines = npcCharacter[type];
  showNpcSpeech(lines, rate);
}

function startGame() {
  state.wall = Mahjong.createWall();

  state.hands = [
    state.wall.splice(0, 13),
    state.wall.splice(0, 13)
  ];

  Mahjong.sortHand(state.hands[0]);
  Mahjong.sortHand(state.hands[1]);

    // 王牌14枚を確保
  state.deadWall = state.wall.splice(-14);

  // ドラ表示牌と裏ドラ表示牌
  // 位置：4, 6, 8, 10, 12
  state.doraIndicators = [state.deadWall[4]];
  state.uraDoraIndicators = [
    state.deadWall[5],
    state.deadWall[7],
    state.deadWall[9],
    state.deadWall[11],
    state.deadWall[13]
  ];

  // カンの回数
  state.kanCount = 0;

  state.discards = [[], []];
  state.melds = [[], []];

  state.scores = [25000, 25000];
  state.riichi = [false, false];
  state.riichiSticks = 0;

  state.turn = 0;
  state.drawn = null;
  state.over = false;
  state.rinshanWin = false;

  state.roundWind = "東";
  state.seatWinds = ["東", "南"];

  selected = null;
  busy = false;

  render();
  npcSpeak("greetings");

  setMessage("対局開始。あなたの番です。山から1枚ツモってください。");

  drawTile();
}

  function setMessage(message) { $("message").textContent = message; }
  function drawTile() {
    if (state.over || busy) return;
    if (state.wall.length === 0) return endGame();
    const tile = state.wall.pop();
    state.hands[state.turn].push(tile);
    // ツモ牌を記録
    state.drawn = tile;

    // ツモ後に手牌を自動整列
   Mahjong.sortHand(state.hands[state.turn], tile);
    console.log("ツモ牌:", Mahjong.label(tile), "手牌の最後:", Mahjong.label(state.hands[state.turn].at(-1)));
    render();
    
    if (state.turn === 1) {
  npcSpeak("drawLines", npcCharacter?.drawSpeechRate ?? 0.25);
}
    
    if (state.turn === 0) {
      const yaku = Mahjong.hasYaku(
  state.hands[0],
  context(0),
  state.melds[0]
);

if (
  Mahjong.isComplete(state.hands[0], state.melds[0].length) &&
  yaku.length
) {
        setMessage(`ツモ！ ${yaku.join("・")} でアガれます。`);
        showActions([{ label:"ツモアガリ", action:()=>win(0, true) }]);

      } else if (state.riichi[0]) {
        setMessage("リーチ中。ツモ牌を選んで捨ててください。");
        updateRiichiButton();

      } else {
        setMessage("ツモ。捨てる牌を選んでください。");
        updateRiichiButton();
      }

    } else {
      npcTurn();
    }
  }
  function context(player) { return { riichi: state.riichi[player], seatWind: state.seatWinds[player], roundWind: state.roundWind }; }
  
  
function updateRiichiButton() {
  const hand = state.hands[0];

  const can = !state.riichi[0] &&
    state.melds[0].length === 0 &&
    state.scores[0] >= 1000 &&
    hand.length === 14 &&
    selected !== null &&
    Mahjong.isTenpai(hand.filter((__, j) => j !== selected));

  $("riichi-button").disabled = !can || state.over;

  const area = $("action-area");
  
  if (
    state.turn === 0 &&
    hand.length === 14 - state.melds[0].length * 3 &&
    Mahjong.isComplete(hand, state.melds[0].length) &&
    Mahjong.hasYaku(
      hand,
      context(0),
      state.melds[0]
    ).length > 0
  ) {
    return;
  }

  area.innerHTML = "";

  // カンは自分のツモ後に宣言できる
  if (
    state.turn === 0 &&
    !state.over &&
    !state.riichi[0] &&
    state.drawn !== null &&
    state.kanCount < 4 &&
    state.wall.length > 0
  ) {
    if (canAnkan()) {
      const b = document.createElement("button");
      b.textContent = "暗槓";
      b.addEventListener("click", declareAnkan);
      area.appendChild(b);
    }

    if (canKakan()) {
      const b = document.createElement("button");
      b.textContent = "加槓";
      b.addEventListener("click", declareKakan);
      area.appendChild(b);
    }
  }

  // 選択した牌を捨てるボタン
  if (
    selected !== null &&
    state.turn === 0 &&
    !state.over &&
    (!state.riichi[0] || hand[selected] === state.drawn)
  ) {
    const b = document.createElement("button");
    b.textContent = "選んだ牌を捨てる";
    b.addEventListener("click", () => discardSelected(false));
    area.appendChild(b);
  }
}

  function declareRiichi() {
    if ($("riichi-button").disabled || selected === null) return;
    state.riichi[0] = true; state.scores[0] -= 1000; state.riichiSticks++;
    setMessage("リーチ！以後はツモ切りになります。");
    discardSelected(true);
  }
  
  function discardSelected(isRiichi) {
    if (selected === null) return;

    const hand = state.hands[0];

    // 選択した牌を捨てる
    const index = selected;
    const discarded = hand.splice(index, 1)[0];

    if (!discarded) return;

    // 打牌後に手牌を整列
    Mahjong.sortHand(hand);

    state.discards[0].push(discarded);
    selected = null;
    state.drawn = null;

    render();

    const npcWaits = Mahjong.winningTiles(state.hands[1]);

    if (
      npcWaits.some(t => t.id === discarded.id) &&
      Mahjong.hasYaku(
        [...state.hands[1], discarded],
        context(1)
      ).length
    ) {
      state.ronHand = [...state.hands[1], discarded];
      setMessage("NPCがロン！");
      win(1, false);
      return;
    }

    state.turn = 1;

    setMessage(
      isRiichi
        ? "リーチを宣言しました。NPCの番です。"
        : "NPCの番です。"
    );

    busy = true;
    setTimeout(() => {
      busy = false;
      drawTile();
    }, 450);
    
    $("npc-speech").textContent = "";
    $("npc-speech").style.display = "none";
  }

function selectTile(index) {
  if (state.over || busy || state.turn !== 0) return;

  // リーチ中はツモ牌以外を選択できない
  if (state.riichi[0] && state.hands[0][index] !== state.drawn) return;

  selected = selected === index ? null : index;
  render();
}

  function discard(tile, forced = false) {
    // 旧処理との互換用。通常の打牌は discardSelected() から行う。
    if (forced && tile) {
      selected = state.hands[0].indexOf(tile);
      discardSelected(state.riichi[0]);
    }
  }


  // 指定された牌をポンできるか判定
  function canPon(tile) {
    if (state.over || state.riichi[0]) return false;

    const count = state.hands[0].filter(
      t => t.id === tile.id
    ).length;

    return count >= 2;
  }

  // 指定された牌を大明槓できるか判定
  function canDaiminkan(tile) {
    if (state.over || state.riichi[0]) return false;

    const count = state.hands[0].filter(
      t => t.id === tile.id
    ).length;

    return count >= 3 &&
      state.kanCount < 4 &&
      state.wall.length > 0;
  }

  // ポン・大明槓を選択させる
  function offerPonOrNext(tile) {
    const actions = [];

    if (canPon(tile)) {
      actions.push({
        label: "ポン",
        action: () => callPon(tile)
      });
    }

    if (canDaiminkan(tile)) {
      actions.push({
        label: "大明槓",
        action: () => callDaiminkan(tile)
      });
    }

    if (actions.length === 0) {
      nextPlayer();
      return;
    }

    actions.push({
      label: "見送る",
      action: nextPlayer
    });

    setMessage(
      `${Mahjong.label(tile)}を鳴くことができます！`
    );

    showActions(actions);
  }

  // ポンを成立させる
  function callPon(tile) {
    if (!canPon(tile)) return;

    const hand = state.hands[0];
    const npcDiscards = state.discards[1];

    const discardIndex = npcDiscards.lastIndexOf(tile);
    if (discardIndex === -1) return;

    const calledTiles = [];

    for (let i = hand.length - 1; i >= 0; i--) {
      if (hand[i].id === tile.id) {
        calledTiles.push(hand.splice(i, 1)[0]);

        if (calledTiles.length === 2) break;
      }
    }

    if (calledTiles.length !== 2) return;

    const calledTile = npcDiscards.splice(discardIndex, 1)[0];

    state.melds[0].push({
      type: "pon",
      tiles: [...calledTiles, calledTile],
      from: 1,
      calledTile: calledTile
    });

    state.turn = 0;
    state.drawn = null;
    selected = null;

    setMessage(
      `ポン！ ${Mahjong.label(tile)}を鳴きました。続けて1枚捨ててください。`
    );

    render();
  }

  // 大明槓を成立させる
  function callDaiminkan(tile) {
    if (!canDaiminkan(tile)) return;

    const hand = state.hands[0];
    const npcDiscards = state.discards[1];

    const discardIndex = npcDiscards.lastIndexOf(tile);
    if (discardIndex === -1) return;

    const calledTiles = [];

    for (let i = hand.length - 1; i >= 0; i--) {
      if (hand[i].id === tile.id) {
        calledTiles.push(hand.splice(i, 1)[0]);

        state.rinshanWin = false;
        if (calledTiles.length === 3) break;
      }
    }

    if (calledTiles.length !== 3) return;

    const calledTile = npcDiscards.splice(discardIndex, 1)[0];

    state.melds[0].push({
      type: "daiminkan",
      tiles: [...calledTiles, calledTile],
      from: 1,
      calledTile: calledTile
    });

    state.turn = 0;
    state.drawn = null;
    selected = null;

    setMessage(
      `大明槓！ ${Mahjong.label(tile)}を4枚揃えました。嶺上牌を引きます。`
    );

    render();
    drawRinshanTile();
  }


  // カン成立後に嶺上牌を引く
  function drawRinshanTile() {
    if (
      state.over ||
      state.kanCount >= 4 ||
      state.wall.length === 0
    ) {
      setMessage("嶺上牌を引けません。");
      endGame();
      return;
    }

    // 使用する嶺上牌の位置
    const rinshanIndex = 3 - state.kanCount;
    const tile = state.deadWall[rinshanIndex];

    // 通常の山から1枚補充して王牌14枚を維持
    state.deadWall[rinshanIndex] = state.wall.pop();

    // カン回数を更新
    state.kanCount++;

    // 新しいドラ表示牌を公開
    const newIndicatorIndex = 4 + state.kanCount * 2;
    state.doraIndicators.push(
      state.deadWall[newIndicatorIndex]
    );

    state.hands[0].push(tile);
    state.drawn = tile;

    Mahjong.sortHand(state.hands[0], tile);

    selected = null;
    state.turn = 0;
    state.rinshanWin = false;

    render();

    const complete = Mahjong.isComplete(
      state.hands[0],
      state.melds[0].length
    );

    const yaku = Mahjong.hasYaku(
      state.hands[0],
      context(0),
      state.melds[0]
    );

    if (complete && yaku.length > 0) {
      state.rinshanWin = true;

      setMessage(
        `嶺上開花！ ${yaku.join("・")} でアガれます。`
      );

      showActions([
        {
          label: "ツモアガリ",
          action: () => win(0, true)
        }
      ]);

      return;
    }

    setMessage(
      `嶺上牌を引きました。${Mahjong.label(tile)}です。捨てる牌を選んでください。`
    );

    updateRiichiButton();
  }
  
  // 暗槓できるか判定
  function canAnkan() {
    if (
      state.over ||
      state.riichi[0] ||
      state.drawn === null ||
      state.kanCount >= 4 ||
      state.wall.length === 0
    ) return false;

    const counts = Mahjong.counts(state.hands[0]);

    return [...counts.values()].some(count => count >= 4);
  }


  // 暗槓を成立させる
  function declareAnkan() {
    if (!canAnkan()) return;

    const hand = state.hands[0];
    const counts = Mahjong.counts(hand);

    const target = [...counts.entries()].find(
      ([id, count]) => count >= 4
    );

    if (!target) return;

    const tileId = target[0];
    const tiles = [];

    for (let i = hand.length - 1; i >= 0; i--) {
      if (hand[i].id === tileId) {
        tiles.push(hand.splice(i, 1)[0]);

        if (tiles.length === 4) break;
      }
    }

    if (tiles.length !== 4) return;

    state.melds[0].push({
      type: "ankan",
      tiles,
      from: null,
      calledTile: null
    });

    state.drawn = null;
    selected = null;

    setMessage(
      `暗槓！ ${Mahjong.label(tiles[0])}を4枚揃えました。嶺上牌を引きます。`
    );

    render();
    drawRinshanTile();
  }


  // 加槓できるか判定
  function canKakan() {
    if (
      state.over ||
      state.riichi[0] ||
      state.drawn === null ||
      state.kanCount >= 4 ||
      state.wall.length === 0
    ) return false;

    return state.melds[0].some(meld =>
      meld.type === "pon" &&
      state.hands[0].some(
        tile => meld.tiles[0].id === tile.id
      )
    );
  }


  // 加槓を成立させる
  function declareKakan() {
    if (!canKakan()) return;

    const hand = state.hands[0];

    const meld = state.melds[0].find(m =>
      m.type === "pon" &&
      hand.some(tile => tile.id === m.tiles[0].id)
    );

    if (!meld) return;

    const index = hand.findIndex(
      tile => tile.id === meld.tiles[0].id
    );

    if (index === -1) return;

    const addedTile = hand.splice(index, 1)[0];

    meld.tiles.push(addedTile);
    meld.type = "kakan";

    state.drawn = null;
    selected = null;

    setMessage(
      `加槓！ ${Mahjong.label(addedTile)}を追加しました。嶺上牌を引きます。`
    );

    render();
    drawRinshanTile();
  }

// 副露を画面に表示
function renderMelds() {
  const handArea = $("player-hand");
  let area = $("player-melds");

  if (!area) {
    area = document.createElement("div");
    area.id = "player-melds";
    area.style.display = "flex";
    area.style.gap = "8px";
    area.style.marginBottom = "8px";
    area.style.flexWrap = "wrap";

    handArea.parentNode.insertBefore(area, handArea);
  }

  area.innerHTML = "";

  for (const meld of state.melds[0]) {
    const group = document.createElement("div");

    group.style.display = "flex";
    group.style.gap = "2px";
    group.style.alignItems = "center";

meld.tiles.forEach((tile, index) => {
  const el = document.createElement("span");

  // 暗槓は中央2枚を裏向きにする
  if (meld.type === "ankan" && (index === 1 || index === 2)) {
    el.className = "back-tile";
  } else {
    el.className = `tile small ${Mahjong.color(tile)}`;
    el.textContent = Mahjong.label(tile);
  }

  // 鳴いた牌を枠で区別
  if (tile === meld.calledTile) {
    el.style.border = "2px solid #d49b32";
  }

  group.appendChild(el);
});

    area.appendChild(group);
  }
}
  function npcTurn() {
  const hand = state.hands[1];

  // まずNPCのツモアガリを判定
  const yaku = Mahjong.hasYaku(hand, context(1));

  if (Mahjong.isComplete(hand) && yaku.length) {
    win(1, true);
    return;
  }

  let index;
  let willRiichi = false;

  // すでにリーチしている場合はツモ切り
  if (state.riichi[1]) {
    index = hand.indexOf(state.drawn);

    if (index < 0) {
      index = Mahjong.shantenHintDiscard(hand);
    }
  } else {
    // リーチ可能な捨て牌を探す
    const riichiCandidates = [];

    for (let i = 0; i < hand.length; i++) {
      const remainingHand = hand.filter((_, j) => j !== i);

      if (Mahjong.isTenpai(remainingHand)) {
        riichiCandidates.push(i);
      }
    }

    // テンパイかつ1000点以上あればリーチ
    if (riichiCandidates.length > 0 && state.scores[1] >= 1000) {
      index = riichiCandidates[
        Math.floor(Math.random() * riichiCandidates.length)
      ];

      willRiichi = true;
    } else {
      // リーチできない場合は通常のAI打牌
      index = Mahjong.shantenHintDiscard(hand);
    }
  }

  // リーチ宣言
  if (willRiichi) {
    state.riichi[1] = true;
    state.scores[1] -= 1000;
    state.riichiSticks++;

    npcSpeak("riichiLines");

    setMessage("NPCがリーチ！気をつけて！");
  }

  // 牌を捨てる
  const tile = hand.splice(index, 1)[0];

  Mahjong.sortHand(hand);

  state.discards[1].push(tile);

  if (!willRiichi) {
    npcSpeak("discardLines", npcCharacter?.speechRate ?? 0.25);
  }

  state.drawn = null;
  render();

  // プレイヤーのロン判定
  const waits = Mahjong.winningTiles(
  state.hands[0],
  state.melds[0].length
);

if (
  waits.some(t => t.id === tile.id) &&
  Mahjong.hasYaku(
    [...state.hands[0], tile],
    context(0),
    state.melds[0]
  ).length
) {
    setMessage("あなたはロンできます！");

    state.ronHand = [...state.hands[0], tile];

    showActions([
  { label:"ロン", action:()=>win(0, false) },
  { label:"見送る", action:()=>offerPonOrNext(tile) }
]);
    return;
  }

offerPonOrNext(tile);
}
  function nextPlayer() {
    if (state.wall.length === 0) return endGame();
    state.turn = 0;
    setMessage("あなたの番です。");
    drawTile();
  }
  function win(winner, tsumo) {
    if (state.over) return;
    state.over = true;
    const loser = 1 - winner;
    const winningHand = !tsumo && state.ronHand ? state.ronHand : state.hands[winner];
const yaku = Mahjong.hasYaku(
  winningHand,
  context(winner),
  state.melds[winner]
);

if (winner === 0 && tsumo && state.rinshanWin) {
  yaku.push("嶺上開花");
}

state.rinshanWin = false;
        // 手牌と副露を合わせてドラを数える
    const allWinningTiles = [
      ...winningHand,
      ...state.melds[winner].flatMap(meld => meld.tiles)
    ];

    // ドラ
    const doraCount = Mahjong.countDora(
      allWinningTiles,
      state.doraIndicators
    );

    // リーチ成立者のみ裏ドラを確認
    const uraDoraCount = state.riichi[winner]
      ? Mahjong.countDora(
          allWinningTiles,
          state.uraDoraIndicators.slice(
            0,
            state.kanCount + 1
          )
        )
      : 0;

    const totalDora = doraCount + uraDoraCount;

    // 現在の簡易点数計算にドラを加算
    const hanCount = yaku.length + totalDora;
    const basic = 2000 + hanCount * 1000;
    const gain = tsumo ? basic : basic * 2;
    state.scores[winner] += gain + state.riichiSticks * 1000;
    if (!tsumo) state.scores[loser] -= gain;
    state.riichiSticks = 0;
    render();
    
    if (winner === 1) {
  npcSpeak("winLines");
} else {
  npcSpeak("loseLines");
}
    
  const doraMessage = totalDora > 0
  ? `ドラ${doraCount}枚・裏ドラ${uraDoraCount}枚`
  : "ドラなし";

    setMessage(
      `${winner === 0 ? "あなた" : "NPC"}の${tsumo ? "ツモ" : "ロン"}！ ${yaku.join("・") || "役なし"}。${doraMessage}。この局は終了です。`
    );    showActions([{ label:"もう一局", action:startGame }]);
  }
  function endGame() {
    state.over = true;
    render();
    npcSpeak("drawEndLines");
    setMessage("流局！山の牌がなくなりました。今回は点数を動かさず終了します。");
    showActions([{ label:"もう一局", action:startGame }]);
  }
  function showActions(actions) {
    const area = $("action-area"); area.innerHTML = "";
    actions.forEach((a, i) => {
      const b = document.createElement("button");
      b.textContent = a.label;
      if (i) b.className = "secondary";
      b.addEventListener("click", a.action);
      area.appendChild(b);
    });
  }
  function renderTiles(container, tiles, small = false, clickable = false) {
    container.innerHTML = "";
    tiles.forEach((tile, index) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = `tile ${Mahjong.color(tile)}${small ? " small" : ""}${clickable && selected === index ? " selected" : ""}${tile === state.drawn && clickable ? " drawn" : ""}`;
      el.textContent = Mahjong.label(tile);
      el.setAttribute("aria-label", Mahjong.label(tile));
      if (clickable) el.addEventListener("click", () => selectTile(index));
      else el.disabled = true;
      container.appendChild(el);
    });
  }
  function render() {
    $("wall-count").textContent = state.wall.length;
        // ドラ表示牌を描画
    const doraArea = $("dora-indicators");
    doraArea.innerHTML = "";

    state.doraIndicators.forEach(tile => {
      const el = document.createElement("span");

      el.className = `tile small ${Mahjong.color(tile)}`;
      el.textContent = Mahjong.label(tile);

      doraArea.appendChild(el);
    });
    $("player-score").textContent = state.scores[0].toLocaleString("ja-JP");
    $("npc-score").textContent = state.scores[1].toLocaleString("ja-JP");
    $("hand-count").textContent = `${state.hands[0].length}枚`;
    $("npc-status").textContent = state.riichi[1] ? "リーチ中" : "対局中";
   $("player-status").textContent = state.riichi[0] ? "リーチ中・手動打牌" : "あなたの番";
    $("npc-hand").innerHTML = "";
    for (let i = 0; i < state.hands[1].length; i++) {
      const back = document.createElement("span"); back.className = "back-tile"; $("npc-hand").appendChild(back);
    }
renderTiles($("player-hand"), state.hands[0], false, !state.over && state.turn === 0);
    renderMelds();
    renderTiles($("player-discards"), state.discards[0], true);
    renderTiles($("npc-discards"), state.discards[1], true);
    updateRiichiButton();
  }
  // ========================================
// カスタムCPU作成機能
// ========================================

const customCpuStorageKey = "xerune-custom-cpus";

const cpuSpeechFields = [
  ["greetings", "cpu-greetings"],
  ["drawLines", "cpu-draw-lines"],
  ["discardLines", "cpu-discard-lines"],
  ["riichiLines", "cpu-riichi-lines"],
  ["winLines", "cpu-win-lines"],
  ["loseLines", "cpu-lose-lines"],
  ["drawEndLines", "cpu-draw-end-lines"]
];

const cpuEditor = $("cpu-editor");
const cpuForm = $("cpu-form");
const cpuNameInput = $("cpu-name");
const cpuColorPicker = $("cpu-color-picker");
const cpuColorCode = $("cpu-color-code");
const cpuIconPreview = $("cpu-icon-preview");
const cpuNamePreview = $("cpu-name-preview");
const reminderEnabled = $("cpu-reminder-enabled");
const reminderArea = $("cpu-reminder-area");

// セリフ欄の改行を配列に変換
function parseCpuLines(text) {
  return text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.length > 0);
}

// 名前・アイコンのプレビュー
function updateCpuPreview() {
  const name = cpuNameInput.value.trim();

  cpuNamePreview.textContent = name || "新しいCPU";
  cpuIconPreview.textContent = name
    ? Array.from(name)[0]
    : "？";
}

// カラーのプレビュー
function updateCpuColor(color) {
  cpuIconPreview.style.backgroundColor = color;
  cpuColorPicker.value = color;
  cpuColorCode.value = color;
}

// 作成ウィンドウを開く
function openCpuEditor() {
  cpuForm.reset();

  cpuNameInput.value = "";
  cpuColorPicker.value = "#7397B5";
  cpuColorCode.value = "#7397B5";

  updateCpuPreview();
  updateCpuColor("#7397B5");

  reminderArea.hidden = true;

  cpuEditor.showModal();
}

// 作成ウィンドウを閉じる
function closeCpuEditor() {
  cpuEditor.close();
}

// 名前入力
cpuNameInput.addEventListener("input", updateCpuPreview);

// カラーパレット
document.querySelectorAll(".color-palette button").forEach(button => {
  button.addEventListener("click", () => {
    updateCpuColor(button.dataset.color);
  });
});

// カラーピッカー
cpuColorPicker.addEventListener("input", () => {
  updateCpuColor(cpuColorPicker.value);
});

// カラーコード入力
cpuColorCode.addEventListener("input", () => {
  const color = cpuColorCode.value.trim();

  if (/^#[0-9a-fA-F]{6}$/.test(color)) {
    cpuColorPicker.value = color;
    cpuIconPreview.style.backgroundColor = color;
  }
});

// 催促機能のON/OFF
reminderEnabled.addEventListener("change", () => {
  reminderArea.hidden = !reminderEnabled.checked;
});

// 保存済みCPUを読み込む
function getCustomCpus() {
  try {
    return JSON.parse(
      localStorage.getItem(customCpuStorageKey) || "[]"
    );
  } catch (error) {
    console.error("カスタムCPUデータの読み込みエラー:", error);
    return [];
  }
}

// CPUを保存
function saveCustomCpu(event) {
  event.preventDefault();

  const name = cpuNameInput.value.trim();
  const color = cpuColorCode.value.trim();

  if (!name) {
    alert("CPUの名前を入力してください。");
    return;
  }

  if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
    alert("正しいカラーコードを入力してください。");
    return;
  }

  const cpu = {
    id: "custom_" + Date.now(),

    name: name,
    icon: Array.from(name)[0],

    description: "ユーザーが作成したカスタムCPU",
    personality: "custom",
    ai: "simple",

    speechRate: 0.25,
    drawSpeechRate: 0.25,

    speechColor: {
      background: color,
      text: "#20251f",
      border: color
    },

    reminderEnabled: reminderEnabled.checked,
    reminderLines: parseCpuLines(
      $("cpu-reminder-lines").value
    ),

    reminderDelay: 20
  };

  // 状況別セリフを登録
  for (const [key, inputId] of cpuSpeechFields) {
    cpu[key] = parseCpuLines($(inputId).value);
  }

  const cpus = getCustomCpus();
  cpus.push(cpu);

  try {
    localStorage.setItem(
      customCpuStorageKey,
      JSON.stringify(cpus)
    );
  } catch (error) {
    console.error("カスタムCPUの保存エラー:", error);
    alert("CPUを保存できませんでした。");
    return;
  }

  alert(`「${name}」を保存しました！`);

  closeCpuEditor();
}

// ボタン操作
$("open-cpu-editor").addEventListener(
  "click",
  openCpuEditor
);

$("close-cpu-editor").addEventListener(
  "click",
  closeCpuEditor
);

$("cancel-cpu-editor").addEventListener(
  "click",
  closeCpuEditor
);

cpuForm.addEventListener(
  "submit",
  saveCustomCpu
);
$("riichi-button").addEventListener("click", declareRiichi);
$("new-game").addEventListener("click", startGame);

// NPCデータを読み込んでから対局開始
async function initializeGame() {
  try {
    const response = await fetch("characters.json", {
  cache: "no-store"
});

    if (!response.ok) {
      throw new Error("characters.jsonを読み込めませんでした");
    }

    const data = await response.json();

    npcCharacter = data.npcs[0];

    if (npcCharacter) {
      $("npc-name").textContent = npcCharacter.name;
      if (npcCharacter.icon) {
        $("npc-speech").textContent = "よろしくお願いします！";
      }
    }
  } catch (error) {
    console.error("NPCデータ読み込みエラー:", error);

    // データを読み込めなかった場合の仮設定
    npcCharacter = {
      greetings: ["よろしくお願いします。"],
      drawLines: ["ふむ……。"],
      discardLines: ["これでどうでしょう。"],
      winLines: ["ありがとうございました。"],
      loseLines: ["お見事です。"],
      drawEndLines: ["流局ですね。"]
    };
  }

  startGame();
}

initializeGame();
})();
