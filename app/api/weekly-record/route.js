import {NextResponse} from "next/server";

export const dynamic = "force-dynamic";

export async function GET(){
  try {
    // Rotate the raw file URL each minute so a cached branch response
    // cannot keep returning yesterday's picks after a ledger update.
    const minute = Math.floor(Date.now() / 60000);
    const response = await fetch(
      `https://raw.githubusercontent.com/devinburton/alt25nfl/refs/heads/weekly-record-data/weekly-record.json?minute=${minute}`,
      {cache:"no-store",signal:AbortSignal.timeout(8000)}
    );
    if (!response.ok) throw new Error("Record unavailable");
    const record = await response.json();
    if (!Array.isArray(record.picks)) throw new Error("Record unavailable");
    return NextResponse.json(record, {
      headers: {
        "Cache-Control": "no-store",
        "Vercel-CDN-Cache-Control": "public, s-maxage=60"
      }
    });
  } catch {
    return NextResponse.json({message:"Weekly record is temporarily unavailable."},{status:503});
  }
}
