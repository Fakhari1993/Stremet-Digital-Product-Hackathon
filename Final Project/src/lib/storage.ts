import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { MaterialRecord } from "./types";

interface MoonDB extends DBSchema {
  materials: {
    key: string;
    value: MaterialRecord;
    indexes: { "by-created": string };
  };
}

let dbPromise: Promise<IDBPDatabase<MoonDB>> | null = null;

function getDb(): Promise<IDBPDatabase<MoonDB>> {
  if (!dbPromise) {
    dbPromise = openDB<MoonDB>("moon-raw-materials", 1, {
      upgrade(database) {
        const store = database.createObjectStore("materials", { keyPath: "id" });
        store.createIndex("by-created", "createdAt");
      },
    });
  }
  return dbPromise;
}

export async function saveMaterial(record: MaterialRecord): Promise<void> {
  const db = await getDb();
  await db.put("materials", record);
}

export async function getMaterial(id: string): Promise<MaterialRecord | undefined> {
  const db = await getDb();
  return db.get("materials", id);
}

export async function listMaterials(): Promise<MaterialRecord[]> {
  const db = await getDb();
  const all = await db.getAll("materials");
  return all.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function deleteMaterial(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("materials", id);
}
