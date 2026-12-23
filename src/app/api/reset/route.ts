import { NextResponse } from "next/server";
import { getStorageMode, resetDemoData } from "@/lib/server/store";

export async function POST() {
  try {
    const data = await resetDemoData();
    return NextResponse.json({
      data,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to reset demo data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
