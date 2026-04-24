import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

const storageRoot = path.resolve(process.cwd(), process.env.FILE_STORAGE_DIR ?? "./storage");

export async function ensureStorageDir() {
  await fs.mkdir(storageRoot, { recursive: true });
  await fs.mkdir(path.join(storageRoot, "papers"), { recursive: true });
}

export async function persistPdfFile(file: File) {
  await ensureStorageDir();
  const ext = file.name.toLowerCase().endsWith(".pdf") ? ".pdf" : "";
  const fileName = `${randomUUID()}${ext}`;
  const absolutePath = path.join(storageRoot, "papers", fileName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(absolutePath, buffer);
  return absolutePath;
}
