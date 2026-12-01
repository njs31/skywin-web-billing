import { NextResponse } from "next/server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  // Cache-Control: the app asks for fresh stock with it (the web version needs it allowed here).
  "Access-Control-Allow-Headers": "Content-Type, x-api-key, Authorization, Cache-Control",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Cache-Control": "no-store",
};

export function fieldCorsHeaders() {
  return corsHeaders;
}

export function fieldJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: corsHeaders });
}

export function fieldOptions() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}
