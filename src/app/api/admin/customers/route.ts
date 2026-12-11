import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { mockAdminApi } from "@/lib/api/mock/provider";
import {
  parsePaginationQuery,
  requireAdminApi,
  runWithServerActor,
} from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageCustomers");
  if ("errorResponse" in auth) return auth.errorResponse;

  const id = request.nextUrl.searchParams.get("id");
  if (id) {
    const detail = await runWithServerActor(auth.user, () =>
      mockAdminApi.customers.getById(id)
    );
    if (!detail) return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    return NextResponse.json(detail);
  }

  const query = parsePaginationQuery(request);
  const res = await runWithServerActor(auth.user, () =>
    mockAdminApi.customers.list(query)
  );
  return NextResponse.json(res);
}

const CreateCustomerSchema = z.object({
  name: z.string().trim().min(2),
  phone: z.string().trim().min(5),
  email: z.string().optional(),
  city: z.string().trim().min(1),
  state: z.string().trim().min(1),
  pincode: z.string().trim().min(4),
  gstin: z.string().nullable().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageCustomers");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = CreateCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid customer payload." }, { status: 400 });
  }
  const cust = await runWithServerActor(auth.user, () =>
    mockAdminApi.customers.create(parsed.data)
  );
  return NextResponse.json(cust);
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageCustomers");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = z.object({ id: z.string(), notes: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid note update." }, { status: 400 });
  }
  const cust = await runWithServerActor(auth.user, () =>
    mockAdminApi.customers.updateNotes(parsed.data.id, parsed.data.notes)
  );
  return NextResponse.json(cust);
}
