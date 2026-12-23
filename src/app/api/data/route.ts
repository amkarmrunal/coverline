import { connection, NextResponse } from "next/server";
import { getAllData, getStorageMode } from "@/lib/server/store";

export async function GET() {
  await connection();
  try {
    const data = await getAllData();
    return NextResponse.json({
      data,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
