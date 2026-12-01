import type { NextRequest } from "next/server";
import { getDb } from "@/server/db/client";
import { postReview } from "@/server/api/handlers";
import { readJson, respond } from "@/server/api/respond";

/** Gidilen randevuya puan ve yorum. Müşteri telefon numarasıyla doğrulanır. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/shops/[slug]/reviews">) {
  const { slug } = await ctx.params;
  return respond(await postReview(getDb(), slug, await readJson(request)));
}
