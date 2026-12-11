import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { mockAdminApi } from "@/lib/api/mock/provider";
import { isSafeUrl } from "@/lib/security/sanitize";
import { requireAdminApi, runWithServerActor } from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageTournaments");
  if ("errorResponse" in auth) return auth.errorResponse;

  const regFor = request.nextUrl.searchParams.get("registrationsFor");
  if (regFor) {
    const regs = await runWithServerActor(auth.user, () =>
      mockAdminApi.tournaments.listRegistrations(regFor)
    );
    return NextResponse.json(regs);
  }

  const res = await runWithServerActor(auth.user, () =>
    mockAdminApi.tournaments.list()
  );
  return NextResponse.json(res);
}

const UpsertTournamentSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(2),
  city: z.string().trim().min(2),
  venue: z.string().trim().min(2),
  startDate: z.string(),
  categories: z.array(z.string()).min(1),
  entryFeePaise: z.number().int().nonnegative(),
  capacity: z.number().int().positive(),
  status: z.enum(["open", "closed", "completed"]),
  rules: z.string(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageTournaments");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = UpsertTournamentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid tournament data." }, { status: 400 });
  }
  try {
    const res = await runWithServerActor(auth.user, () =>
      mockAdminApi.tournaments.upsert(parsed.data)
    );
    return NextResponse.json(res);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("permission") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

const PatchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("togglePayment"), registrationId: z.string() }),
  z.object({
    action: z.literal("drawsGallery"),
    tournamentId: z.string(),
    draws: z.array(
      z.object({
        id: z.string(),
        round: z.string(),
        court: z.string(),
        playerA: z.string(),
        playerB: z.string(),
        score: z.string(),
        winner: z.string().nullable(),
      })
    ),
    galleryUrls: z.array(z.string().refine(isSafeUrl, "Unsafe gallery URL.")),
  }),
]);

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageTournaments");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid tournament action." },
      { status: 400 }
    );
  }
  try {
    const res = await runWithServerActor<unknown>(auth.user, () =>
      parsed.data.action === "togglePayment"
        ? mockAdminApi.tournaments.toggleRegistrationPayment(parsed.data.registrationId)
        : mockAdminApi.tournaments.saveDrawsAndGallery(
            parsed.data.tournamentId,
            parsed.data.draws,
            parsed.data.galleryUrls
          )
    );
    return NextResponse.json(res);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("not found") ? 404 : msg.toLowerCase().includes("permission") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
