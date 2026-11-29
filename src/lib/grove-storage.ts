// The only device-storage boundary. Future Cloud backup can use these same records.
export interface PlayerRecord {
  player_id: string;
  chesscom_username: string | null;
  unlock_class: string | null;
  start_snapshot: unknown;
  planted_at: string;
  last_import_at: string | null;
}
export interface GameRecord {
  id: string;
  player_id: string;
  pgn: string;
  color: string | null;
  result: string;
  date: string;
  time: string;
  tclass: string;
  opening: string;
  white_elo: number | null;
  black_elo: number | null;
  analysis: unknown;
}
export interface LeafRecord {
  player_id: string;
  line_id: string;
  progress: unknown;
  custom_line: unknown;
}
export interface WeedPulledRecord {
  player_id: string;
  game_id: string;
  ply: number;
  solved: boolean;
  at: string;
}

const DATABASE = "grove-device";
// The outbox lists records changed on this device that still need a cloud copy.
export type OutboxTable = "players" | "games" | "leaves" | "weeds_pulled";
export interface OutboxEntry { id: string; table: OutboxTable; key: IDBValidKey; stamp: number }
let stampCounter = 0;
function enqueue(tx: IDBTransaction, table: OutboxTable, key: IDBValidKey) {
  const entry: OutboxEntry = { id: `${table}|${JSON.stringify(key)}`, table, key, stamp: Date.now() * 1000 + (stampCounter++ % 1000) };
  tx.objectStore("outbox").put(entry);
}
let connection: Promise<IDBDatabase> | undefined;
let changes: BroadcastChannel | undefined;
const CHANGE_EVENT = "grove-device-change";

// Notify the mounted app and other tabs only after a write has committed.
function changeChannel() {
  if (!changes && typeof BroadcastChannel !== "undefined") {
    changes = new BroadcastChannel(CHANGE_EVENT);
    changes.onmessage = () => window.dispatchEvent(new Event(CHANGE_EVENT));
  }
  return changes;
}
function notifyChange() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CHANGE_EVENT));
  changeChannel()?.postMessage("changed");
}
export function subscribeDeviceChanges(listener: () => void): () => void {
  changeChannel();
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}

function openDatabase(): Promise<IDBDatabase> {
  if (connection) return connection;
  connection = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Device storage is unavailable. Try a regular browser window."));
      return;
    }
    const request = indexedDB.open(DATABASE, 2);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      if (event.oldVersion < 1) {
        db.createObjectStore("players", { keyPath: "player_id" });
        db.createObjectStore("games", { keyPath: ["player_id", "id"] }).createIndex("player_id", "player_id");
        db.createObjectStore("leaves", { keyPath: ["player_id", "line_id"] }).createIndex("player_id", "player_id");
        db.createObjectStore("weeds_pulled", { autoIncrement: true }).createIndex("player_id", "player_id");
      }
      if (event.oldVersion < 2) db.createObjectStore("outbox", { keyPath: "id" });
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => { request.result.close(); connection = undefined; };
      resolve(request.result);
    };
    request.onerror = () => reject(new Error("Couldn't open device storage. Check that your browser allows site data."));
    request.onblocked = () => reject(new Error("Close other Grove tabs, then try again."));
  });
  connection.catch(() => { connection = undefined; });
  return connection;
}

function value<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Couldn't read device storage."));
  });
}
function finished(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = transaction.onerror = () => reject(new Error("Couldn't save on this device. Check available storage, then try again."));
  });
}

export async function loadPlayer(): Promise<PlayerRecord | null> {
  const db = await openDatabase();
  const records = await value<PlayerRecord[]>(db.transaction("players").objectStore("players").getAll());
  return records[0] ?? null;
}
export async function savePlayer(player: PlayerRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(["players", "outbox"], "readwrite");
  const done = finished(tx);
  tx.objectStore("players").put(player);
  enqueue(tx, "players", player.player_id);
  await done;
  notifyChange();
}
// Read-modify-write keeps imports and other tabs from overwriting earned data.
export async function saveGameAnalysis(playerId: string, gameId: string, analysis: unknown): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(["games", "outbox"], "readwrite");
  const done = finished(tx);
  const store = tx.objectStore("games");
  const request = store.get([playerId, gameId]);
  request.onsuccess = () => {
    const record = request.result as GameRecord | undefined;
    if (!record) { tx.abort(); return; }
    store.put({ ...record, analysis });
    enqueue(tx, "games", [playerId, gameId]);
  };
  await done;
  notifyChange();
}
export async function saveStartSnapshotIfMissing(playerId: string, snapshot: unknown): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(["players", "outbox"], "readwrite");
  const done = finished(tx);
  let saved = false;
  const store = tx.objectStore("players");
  const request = store.get(playerId);
  request.onsuccess = () => {
    const player = request.result as PlayerRecord | undefined;
    if (player && player.start_snapshot == null) {
      store.put({ ...player, start_snapshot: snapshot });
      enqueue(tx, "players", playerId);
      saved = true;
    }
  };
  await done;
  if (saved) notifyChange();
}
export async function loadGames(playerId: string): Promise<GameRecord[]> {
  const db = await openDatabase();
  return value(db.transaction("games").objectStore("games").index("player_id").getAll(playerId));
}
export async function countGames(playerId: string): Promise<number> {
  const db = await openDatabase();
  return value(db.transaction("games").objectStore("games").index("player_id").count(playerId));
}

// Games and the completion timestamp commit together; interrupted imports remain retryable.
export async function saveImportedGames(player: PlayerRecord, games: GameRecord[], importedAt: string): Promise<number> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["players", "games", "outbox"], "readwrite");
    const store = tx.objectStore("games");
    let added = 0;
    const unique = new Map(games.map((game) => [game.id, game]));
    for (const game of unique.values()) {
      if (game.player_id !== player.player_id) { tx.abort(); break; }
      const lookup = store.getKey([player.player_id, game.id]);
      lookup.onsuccess = () => {
        if (lookup.result === undefined) { store.add(game); enqueue(tx, "games", [player.player_id, game.id]); added++; }
      };
    }
    const playerStore = tx.objectStore("players");
    const current = playerStore.get(player.player_id);
    current.onsuccess = () => {
      playerStore.put({ ...player, ...current.result, last_import_at: importedAt });
      enqueue(tx, "players", player.player_id);
    };
    tx.oncomplete = () => { notifyChange(); resolve(added); };
    tx.onabort = tx.onerror = () => reject(new Error("Couldn't save your games on this device. Free some storage and try again."));
  });
}
export async function loadLeaves(playerId: string): Promise<LeafRecord[]> {
  const db = await openDatabase();
  return value(db.transaction("leaves").objectStore("leaves").index("player_id").getAll(playerId));
}
export async function saveLeaf(leaf: LeafRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(["leaves", "outbox"], "readwrite");
  const done = finished(tx);
  tx.objectStore("leaves").put(leaf);
  enqueue(tx, "leaves", [leaf.player_id, leaf.line_id]);
  await done;
  notifyChange();
}
export async function loadWeedsPulled(playerId: string): Promise<WeedPulledRecord[]> {
  const db = await openDatabase();
  return value(db.transaction("weeds_pulled").objectStore("weeds_pulled").index("player_id").getAll(playerId));
}
export async function saveWeedPulled(weed: WeedPulledRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(["weeds_pulled", "outbox"], "readwrite");
  const done = finished(tx);
  const added = tx.objectStore("weeds_pulled").add(weed);
  added.onsuccess = () => enqueue(tx, "weeds_pulled", added.result);
  await done;
  notifyChange();
}
// ---- Cloud backup support. Records keep their device player_id; the sync layer maps it. ----

export async function readOutbox(limit = 200): Promise<OutboxEntry[]> {
  const db = await openDatabase();
  return value(db.transaction("outbox").objectStore("outbox").getAll(undefined, limit));
}
export async function loadOutboxRecord(entry: OutboxEntry): Promise<unknown> {
  const db = await openDatabase();
  return value(db.transaction(entry.table).objectStore(entry.table).get(entry.key));
}
/** Clear pushed entries, unless the record changed again while the push was running. */
export async function acknowledgeOutbox(entries: OutboxEntry[]): Promise<void> {
  if (!entries.length) return;
  const db = await openDatabase();
  const tx = db.transaction("outbox", "readwrite");
  const done = finished(tx);
  const store = tx.objectStore("outbox");
  for (const entry of entries) {
    const current = store.get(entry.id);
    current.onsuccess = () => {
      if ((current.result as OutboxEntry | undefined)?.stamp === entry.stamp) store.delete(entry.id);
    };
  }
  await done;
}

export interface CloudSnapshot {
  /** True when this holds every cloud row, so local rows missing from it need uploading. */
  complete: boolean;
  player: PlayerRecord | null;
  games: GameRecord[];
  leaves: LeafRecord[];
  weeds: WeedPulledRecord[];
}
export interface MergeRules {
  player: (local: PlayerRecord | null, cloud: PlayerRecord | null) => PlayerRecord | null;
  game: (local: GameRecord | undefined, cloud: GameRecord | undefined) => GameRecord | undefined;
  leaf: (local: LeafRecord | undefined, cloud: LeafRecord | undefined) => LeafRecord | undefined;
  weedKey: (weed: WeedPulledRecord) => string;
}

/**
 * Merge a full cloud copy into this device in one transaction. Cloud records arrive already
 * mapped to `playerId`. Records where this device is ahead (or missing in the cloud) are queued
 * for upload. Nothing is ever deleted.
 */
export async function mergeCloudSnapshot(playerId: string, cloud: CloudSnapshot, rules: MergeRules): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(["players", "games", "leaves", "weeds_pulled", "outbox"], "readwrite");
  const done = finished(tx);
  const players = tx.objectStore("players");
  const localPlayer = players.get(playerId);
  localPlayer.onsuccess = () => {
    const local = (localPlayer.result as PlayerRecord | undefined) ?? null;
    const merged = rules.player(local, cloud.player);
    if (merged) {
      if (JSON.stringify(merged) !== JSON.stringify(local)) players.put(merged);
      if (JSON.stringify(merged) !== JSON.stringify(cloud.player)) enqueue(tx, "players", playerId);
    }
  };
  const games = tx.objectStore("games");
  const localGames = games.index("player_id").getAll(playerId);
  localGames.onsuccess = () => {
    const byId = new Map((localGames.result as GameRecord[]).map((game) => [game.id, game]));
    const cloudIds = new Set<string>();
    for (const remote of cloud.games) {
      cloudIds.add(remote.id);
      const local = byId.get(remote.id);
      const winner = rules.game(local, remote);
      if (winner === remote) games.put(remote);
      else if (winner) enqueue(tx, "games", [playerId, winner.id]);
    }
    if (cloud.complete) for (const local of byId.values()) if (!cloudIds.has(local.id)) enqueue(tx, "games", [playerId, local.id]);
  };
  const leaves = tx.objectStore("leaves");
  const localLeaves = leaves.index("player_id").getAll(playerId);
  localLeaves.onsuccess = () => {
    const byLine = new Map((localLeaves.result as LeafRecord[]).map((leaf) => [leaf.line_id, leaf]));
    const cloudLines = new Set<string>();
    for (const remote of cloud.leaves) {
      cloudLines.add(remote.line_id);
      const winner = rules.leaf(byLine.get(remote.line_id), remote);
      if (winner === remote) leaves.put(remote);
      else if (winner) enqueue(tx, "leaves", [playerId, winner.line_id]);
    }
    if (cloud.complete) for (const local of byLine.values()) if (!cloudLines.has(local.line_id)) enqueue(tx, "leaves", [playerId, local.line_id]);
  };
  const weeds = tx.objectStore("weeds_pulled");
  const weedCursor = weeds.index("player_id").openCursor(playerId);
  const localWeedKeys = new Set<string>();
  const cloudWeedKeys = new Set(cloud.weeds.map(rules.weedKey));
  weedCursor.onsuccess = () => {
    const cursor = weedCursor.result;
    if (cursor) {
      const weed = cursor.value as WeedPulledRecord;
      localWeedKeys.add(rules.weedKey(weed));
      if (!cloudWeedKeys.has(rules.weedKey(weed))) enqueue(tx, "weeds_pulled", cursor.primaryKey);
      cursor.continue();
      return;
    }
    for (const remote of cloud.weeds) if (!localWeedKeys.has(rules.weedKey(remote))) weeds.add(remote);
  };
  await done;
  notifyChange();
}

/** Wipes everything Grove keeps in this browser: the device database and its small settings. */
export async function deleteAllDeviceData(): Promise<void> {
  if (typeof window === "undefined") return;
  if (connection) { try { (await connection).close(); } catch { /* already closed */ } connection = undefined; }
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DATABASE);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(new Error("Couldn't clear this device. Close other Grove tabs, then try again."));
    request.onblocked = () => reject(new Error("Close other Grove tabs, then try again."));
  });
  try {
    for (const store of [localStorage, sessionStorage]) {
      for (const key of Object.keys(store)) if (key.startsWith("grove")) store.removeItem(key);
    }
  } catch { /* storage may be blocked; the database is already gone */ }
  notifyChange();
}
