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
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore("players", { keyPath: "player_id" });
      db.createObjectStore("games", { keyPath: ["player_id", "id"] }).createIndex("player_id", "player_id");
      db.createObjectStore("leaves", { keyPath: ["player_id", "line_id"] }).createIndex("player_id", "player_id");
      db.createObjectStore("weeds_pulled", { autoIncrement: true }).createIndex("player_id", "player_id");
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
  const tx = db.transaction("players", "readwrite");
  const done = finished(tx);
  tx.objectStore("players").put(player);
  await done;
  notifyChange();
}
// Read-modify-write keeps imports and other tabs from overwriting earned data.
export async function saveGameAnalysis(playerId: string, gameId: string, analysis: unknown): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction("games", "readwrite");
  const done = finished(tx);
  const store = tx.objectStore("games");
  const request = store.get([playerId, gameId]);
  request.onsuccess = () => {
    const record = request.result as GameRecord | undefined;
    if (!record) { tx.abort(); return; }
    store.put({ ...record, analysis });
  };
  await done;
  notifyChange();
}
export async function saveStartSnapshotIfMissing(playerId: string, snapshot: unknown): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction("players", "readwrite");
  const done = finished(tx);
  let saved = false;
  const store = tx.objectStore("players");
  const request = store.get(playerId);
  request.onsuccess = () => {
    const player = request.result as PlayerRecord | undefined;
    if (player && player.start_snapshot == null) {
      store.put({ ...player, start_snapshot: snapshot });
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
    const tx = db.transaction(["players", "games"], "readwrite");
    const store = tx.objectStore("games");
    let added = 0;
    const unique = new Map(games.map((game) => [game.id, game]));
    for (const game of unique.values()) {
      if (game.player_id !== player.player_id) { tx.abort(); break; }
      const lookup = store.getKey([player.player_id, game.id]);
      lookup.onsuccess = () => {
        if (lookup.result === undefined) { store.add(game); added++; }
      };
    }
    const playerStore = tx.objectStore("players");
    const current = playerStore.get(player.player_id);
    current.onsuccess = () => playerStore.put({ ...player, ...current.result, last_import_at: importedAt });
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
  const tx = db.transaction("leaves", "readwrite");
  const done = finished(tx);
  tx.objectStore("leaves").put(leaf);
  await done;
  notifyChange();
}
export async function loadWeedsPulled(playerId: string): Promise<WeedPulledRecord[]> {
  const db = await openDatabase();
  return value(db.transaction("weeds_pulled").objectStore("weeds_pulled").index("player_id").getAll(playerId));
}
export async function saveWeedPulled(weed: WeedPulledRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction("weeds_pulled", "readwrite");
  const done = finished(tx);
  tx.objectStore("weeds_pulled").add(weed);
  await done;
  notifyChange();
}