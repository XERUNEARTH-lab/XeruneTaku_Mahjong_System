/* 麻雀の牌・手牌判定。ブラウザだけで動く簡易版。 */
(() => {
  const SUITS = ["m", "p", "s"];
  const HONORS = ["東", "南", "西", "北", "白", "發", "中"];
  const suitNames = { m: "萬", p: "筒", s: "索" };

  function createWall() {
    const wall = [];
    for (const suit of SUITS) for (let n = 1; n <= 9; n++)
      for (let copy = 0; copy < 4; copy++) wall.push({ id: `${suit}${n}`, suit, n, kind: "number" });
    for (const honor of HONORS)
      for (let copy = 0; copy < 4; copy++) wall.push({ id: honor, suit: null, n: null, honor, kind: "honor" });
    return shuffle(wall);
  }
  function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }
  function label(tile) {
    if (tile.kind === "honor") return tile.honor;
    return `${tile.n}${suitNames[tile.suit]}`;
  }
  function color(tile) {
    if (tile.kind === "honor") return ["白", "發", "中"].includes(tile.honor) ? "red" : "";
    return tile.suit === "m" ? "red" : tile.suit === "s" ? "green" : "blue";
  }

function sortHand(hand, keepLast = null) {
  const suitOrder = { m: 0, p: 1, s: 2 };
  const honorOrder = {
    "東": 0, "南": 1, "西": 2, "北": 3,
    "白": 4, "發": 5, "中": 6
  };

  // ツモ牌を一時的に取り除く
  if (keepLast) {
    const index = hand.indexOf(keepLast);
    if (index !== -1) {
      hand.splice(index, 1);
    }
  }

  // 残りの手牌をソート
  hand.sort((a, b) => {
    if (a.kind === "honor" && b.kind === "honor") {
      return honorOrder[a.honor] - honorOrder[b.honor];
    }
    if (a.kind === "honor") return 1;
    if (b.kind === "honor") return -1;

    if (suitOrder[a.suit] !== suitOrder[b.suit]) {
      return suitOrder[a.suit] - suitOrder[b.suit];
    }

    return a.n - b.n;
  });

  // ツモ牌を一番右に戻す
  if (keepLast) {
    hand.push(keepLast);
  }

  return hand;
}
  function key(tile) { return tile.id; }
  function counts(hand) {
    const c = new Map();
    for (const t of hand) c.set(key(t), (c.get(key(t)) || 0) + 1);
    return c;
  }

  function isComplete(hand, meldCount = 0) {
    // 副露の数に応じて必要な手牌枚数を調整
    const expectedLength = 14 - meldCount * 3;
    if (hand.length !== expectedLength) return false;

    const c = counts(hand);

    for (const [pair, amount] of c) {
      if (amount < 2) continue;

      c.set(pair, amount - 2);

      if (meldsComplete(c, 4 - meldCount)) {
        c.set(pair, amount);
        return true;
      }

      c.set(pair, amount);
    }

    return false;
  }

  function meldsComplete(c, left) {
    let first = null;
    for (const [k, v] of c) if (v > 0) { first = k; break; }
    if (first === null) return left === 0;
    if (left <= 0) return false;
    const count = c.get(first);
    if (count >= 3) {
      c.set(first, count - 3);
      if (meldsComplete(c, left - 1)) { c.set(first, count); return true; }
      c.set(first, count);
    }
    const t = parseKey(first);
    if (t && t.kind === "number" && t.n <= 7) {
      const k2 = `${t.suit}${t.n + 1}`, k3 = `${t.suit}${t.n + 2}`;
      if ((c.get(k2) || 0) > 0 && (c.get(k3) || 0) > 0) {
        c.set(first, count - 1); c.set(k2, c.get(k2) - 1); c.set(k3, c.get(k3) - 1);
        if (meldsComplete(c, left - 1)) {
          c.set(first, count); c.set(k2, c.get(k2) + 1); c.set(k3, c.get(k3) + 1); return true;
        }
        c.set(first, count); c.set(k2, c.get(k2) + 1); c.set(k3, c.get(k3) + 1);
      }
    }
    return false;
  }
  function parseKey(k) {
    if (/^[mps][1-9]$/.test(k)) return { kind: "number", suit: k[0], n: Number(k[1]) };
    if (HONORS.includes(k)) return { kind: "honor", honor: k };
    return null;
  }

  function isTenpai(hand, meldCount = 0) {
    const expectedLength = 13 - meldCount * 3;
    if (hand.length !== expectedLength) return false;

    for (const t of allUniqueTiles()) {
      if (isComplete([...hand, t], meldCount)) return true;
    }

    return false;
  }

 
  function winningTiles(hand, meldCount = 0) {
    return allUniqueTiles().filter(t =>
      isComplete([...hand, t], meldCount)
    );
  }

  function allUniqueTiles() {
    const a = [];
    for (const s of SUITS) for (let n = 1; n <= 9; n++) a.push({ id:`${s}${n}`, suit:s, n, kind:"number" });
    for (const h of HONORS) a.push({ id:h, honor:h, kind:"honor" });
    return a;
  }
function hasYaku(hand14, context, melds = []) {
  const yaku = [];

  if (context.riichi) yaku.push("リーチ");

  // 手牌と副露を合わせて役を判定
  const allTiles = [
    ...hand14,
    ...melds.flatMap(meld => meld.tiles || [])
  ];

  // タンヤオ
  const tanyao = allTiles.every(
    t => t.kind === "number" && t.n >= 2 && t.n <= 8
  );

  if (tanyao) yaku.push("タンヤオ");

  // 役牌
  const c = counts(allTiles);
  const valueHonors = [
    "白", "發", "中",
    context.seatWind,
    context.roundWind
  ];

  for (const h of new Set(valueHonors)) {
    if ((c.get(h) || 0) >= 3) {
      yaku.push(`役牌（${h}）`);
    }
  }

  return yaku;
}
  
  // ドラ表示牌から次の牌を求める
  function nextDora(tile) {
    if (!tile) return null;

    if (tile.kind === "number") {
      const n = tile.n === 9 ? 1 : tile.n + 1;
      return {
        id: `${tile.suit}${n}`,
        suit: tile.suit,
        n,
        kind: "number"
      };
    }

    if (["東", "南", "西", "北"].includes(tile.honor)) {
      const winds = ["東", "南", "西", "北"];
      const index = winds.indexOf(tile.honor);

      return {
        id: winds[(index + 1) % 4],
        honor: winds[(index + 1) % 4],
        kind: "honor"
      };
    }

    const dragons = ["白", "發", "中"];
    const index = dragons.indexOf(tile.honor);

    return {
      id: dragons[(index + 1) % 3],
      honor: dragons[(index + 1) % 3],
      kind: "honor"
    };
  }

  // 複数のドラ表示牌からドラ牌一覧を作る
  function getDoraTiles(indicators) {
    return indicators
      .map(nextDora)
      .filter(Boolean);
  }

  // 手牌に含まれるドラの枚数を数える
  function countDora(tiles, indicators) {
    const doraTiles = getDoraTiles(indicators);
    let total = 0;

    for (const dora of doraTiles) {
      total += tiles.filter(tile => tile.id === dora.id).length;
    }

    return total;
  }

  function shantenHintDiscard(hand14) {
    // 簡易AI用：打牌後テンパイなら最優先、次に受け入れ枚数の多い牌を残す。
    let best = 0, bestScore = -1;
    for (let i = 0; i < hand14.length; i++) {
      const next = hand14.filter((_, j) => j !== i);
      const waits = winningTiles(next);
      let score = waits.length * 100;
      if (isTenpai(next)) score += 10000;
      const c = counts(next);
      for (const [k, v] of c) if (v >= 2) score += 2;
      if (score > bestScore) { bestScore = score; best = i; }
    }
    return best;
  }
window.Mahjong = {
  createWall,
  shuffle,
  label,
  color,
  sortHand,
  isComplete,
  isTenpai,
  winningTiles,
  hasYaku,
  nextDora,
  getDoraTiles,
  countDora,
  shantenHintDiscard,
  counts
};
})();
