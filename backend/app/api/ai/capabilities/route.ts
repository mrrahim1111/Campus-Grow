import { NextResponse } from "next/server";
import { getConfiguredModels } from "@/lib/ai/providers";

export async function GET() {
  const models = getConfiguredModels();
  const hasExternalProvider = models.some((m) => m.provider !== "builtin");

  return NextResponse.json({
    models,
    hasExternalProvider,
  });
}
