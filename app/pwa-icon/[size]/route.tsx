import { ImageResponse } from "next/og";

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const s = Math.min(1024, Math.max(48, parseInt((await params).size) || 192));
  const u = s / 100;
  const ink = "#2a1a3a";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#ffce2e" }}>
        <div style={{ width: 12 * u, height: 7 * u, background: ink, borderRadius: 4 * u }} />
        <div style={{ width: 52 * u, height: 8 * u, background: ink, borderRadius: 4 * u, marginTop: -1 * u }} />
        <div style={{ display: "flex", alignItems: "flex-start", marginTop: 3 * u }}>
          <div style={{ width: 9 * u, height: 6 * u, background: ink, borderRadius: 3 * u, marginTop: 4 * u }} />
          <div style={{ width: 44 * u, height: 30 * u, background: ink, borderRadius: `${3 * u}px ${3 * u}px ${14 * u}px ${14 * u}px` }} />
          <div style={{ width: 9 * u, height: 6 * u, background: ink, borderRadius: 3 * u, marginTop: 4 * u }} />
        </div>
      </div>
    ),
    { width: s, height: s, headers: { "cache-control": "public, max-age=604800, immutable" } }
  );
}
