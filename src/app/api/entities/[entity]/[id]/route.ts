import { NextResponse } from "next/server";
import { deleteEntityRecord, updateEntityRecord } from "@/lib/data/store";
import { ENTITY_SCHEMAS, isValidEntityName } from "@/lib/data/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ entity: string; id: string }> }
) {
  const { entity, id } = await context.params;
  if (!isValidEntityName(entity)) {
    return NextResponse.json(
      { error: `Unknown entity: ${entity}` },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    const parsed = ENTITY_SCHEMAS[entity].safeParse({ ...body, id });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input", issues: parsed.error.issues },
        { status: 400 }
      );
    }
    const updated = await updateEntityRecord(
      entity,
      id,
      parsed.data as Record<string, unknown>
    );
    return NextResponse.json({ record: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update record";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ entity: string; id: string }> }
) {
  const { entity, id } = await context.params;
  if (!isValidEntityName(entity)) {
    return NextResponse.json(
      { error: `Unknown entity: ${entity}` },
      { status: 400 }
    );
  }

  try {
    await deleteEntityRecord(entity, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete record";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
