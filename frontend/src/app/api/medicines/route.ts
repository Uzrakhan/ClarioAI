import { NextResponse } from "next/server";
import { getMedicineCount, searchMedicines } from "@/lib/medicine-db";

export const runtime = "nodejs";

/**
 * GET /api/medicines?q=azithral&limit=15
 * Fast search across 11,498 verified Indian medicines (brand name, salt composition, uses).
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").slice(0, 120);
  const rawLimit = Number.parseInt(searchParams.get("limit") ?? "15", 10);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(rawLimit, 40)) : 15;

  const results = searchMedicines(q, limit);
  return NextResponse.json(
    {
      totalIndexed: getMedicineCount(),
      query: q,
      results,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=3600",
      },
    },
  );
}
