import {NextResponse} from "next/server";

export async function GET(){
  try {
    const response = await fetch(
      "https://raw.githubusercontent.com/devinburton/alt25nfl/refs/heads/weekly-record-data/weekly-record.json",
      {next:{revalidate:60},signal:AbortSignal.timeout(8000)}
    );
    if (!response.ok) throw new Error("Record unavailable");
    const record = await response.json();
    if (!Array.isArray(record.picks)) throw new Error("Record unavailable");
    return NextResponse.json(record);
  } catch {
    return NextResponse.json({message:"Weekly record is temporarily unavailable."},{status:503});
  }
}
