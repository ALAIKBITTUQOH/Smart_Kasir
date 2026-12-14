import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getAdminReportsData } from "@/services/report.service";

export async function GET(request: Request) {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get("startDate") ?? undefined;
  const endDate = searchParams.get("endDate") ?? undefined;

  const data = await getAdminReportsData(startDate, endDate);
  return NextResponse.json(data);
}
