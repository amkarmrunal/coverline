import { NextResponse } from "next/server";
import { createEntityRecord } from "@/lib/data/store";
import { ENTITY_SCHEMAS, isValidEntityName } from "@/lib/data/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ entity: string }> }
) {
  const { entity } = await context.params;
  if (!isValidEntityName(entity)) {
    return NextResponse.json(
      { error: `Unknown entity: ${entity}` },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    const parsed = ENTITY_SCHEMAS[entity].safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input", issues: parsed.error.issues },
        { status: 400 }
      );
    }
    const created = await createEntityRecord(
      entity,
      parsed.data as Record<string, unknown>
    );
    return NextResponse.json({ record: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create record";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
