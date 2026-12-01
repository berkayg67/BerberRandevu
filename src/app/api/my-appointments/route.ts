import type { NextRequest } from "next/server";
import { getDb } from "@/server/db/client";
import { myAppointments } from "@/server/api/handlers";
import { readJson, respond } from "@/server/api/respond";

/** Ana sayfadaki "Randevularım": numaraya ait tüm dükkânlardaki randevular. POST: numara adreste görünmesin. */
export async function POST(request: NextRequest) {
  return respond(await myAppointments(getDb(), await readJson(request)));
}
