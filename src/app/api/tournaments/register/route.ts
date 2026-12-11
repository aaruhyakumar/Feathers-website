import { and, eq, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { queueNotification } from "@/lib/notifications";

const RegisterSchema = z.object({
  tournamentId: z.string().uuid(),
  playerName: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8).max(20),
  division: z.string().trim().min(2),
  clubName: z.string().trim().optional().default(""),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please complete all required registration fields." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();
  const normalizedEmail = parsed.data.email.toLowerCase();

  let txResult: {
    tournament: typeof schema.tournaments.$inferSelect;
    registration: typeof schema.tournamentRegistrations.$inferSelect;
  };
  try {
    txResult = await db.transaction(async (tx) => {
      const [existingReg] = await tx
        .select({ id: schema.tournamentRegistrations.id })
        .from(schema.tournamentRegistrations)
        .where(
          and(
            eq(schema.tournamentRegistrations.tournamentId, parsed.data.tournamentId),
            eq(schema.tournamentRegistrations.email, normalizedEmail)
          )
        )
        .limit(1);

      if (existingReg) {
        throw new Error("CONFLICT:You are already registered for this tournament.");
      }

      const [updatedTournament] = await tx
        .update(schema.tournaments)
        .set({
          registeredCount: sql`${schema.tournaments.registeredCount} + 1`,
        })
        .where(
          and(
            eq(schema.tournaments.id, parsed.data.tournamentId),
            eq(schema.tournaments.isOpen, true),
            sql`${schema.tournaments.registeredCount} < ${schema.tournaments.maxSlots}`
          )
        )
        .returning();

      if (!updatedTournament) {
        throw new Error(
          "FULL:Tournament registration is closed or all draw slots are full."
        );
      }

      const [insertedReg] = await tx
        .insert(schema.tournamentRegistrations)
        .values({
          tournamentId: updatedTournament.id,
          playerName: parsed.data.playerName,
          email: normalizedEmail,
          phone: parsed.data.phone,
          division: parsed.data.division,
          clubName: parsed.data.clubName,
        })
        .returning();

      return { tournament: updatedTournament, registration: insertedReg };
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Registration failed.";
    if (msg.startsWith("CONFLICT:") || msg.startsWith("FULL:")) {
      return NextResponse.json(
        { error: msg.replace(/^(CONFLICT|FULL):/, "") },
        { status: 409 }
      );
    }
    throw err;
  }

  const { tournament, registration } = txResult;

  await queueNotification({
    channel: "email",
    recipient: normalizedEmail,
    eventType: "tournament_registered",
    subject: `Entry Confirmed: ${tournament.title}`,
    body: `Hi ${parsed.data.playerName}, your entry for ${tournament.title} (${parsed.data.division}) at ${tournament.venue} is confirmed.`,
  });

  return NextResponse.json({ registration }, { status: 201 });
}
