import { ImageResponse } from "next/og";

const SIZES = new Set([180, 192, 512]);

// Full-bleed green with the gift drawn inside the central safe zone, so it also works as a maskable icon.
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = Number((await params).size);
  if (!SIZES.has(size)) return new Response("not found", { status: 404 });
  const u = size / 100;

  return new ImageResponse(
    (
      <div style={{ width: size, height: size, display: "flex", background: "#1f4d3a", position: "relative" }}>
        <div style={{ position: "absolute", left: 27 * u, top: 47 * u, width: 46 * u, height: 28 * u, background: "#fbf7f0", borderRadius: 3 * u, display: "flex" }} />
        <div style={{ position: "absolute", left: 24 * u, top: 38 * u, width: 52 * u, height: 12 * u, background: "#b4343f", borderRadius: 3 * u, display: "flex" }} />
        <div style={{ position: "absolute", left: 46.5 * u, top: 38 * u, width: 7 * u, height: 37 * u, background: "#c99a3b", display: "flex" }} />
        <div style={{ position: "absolute", left: 36 * u, top: 28 * u, width: 14 * u, height: 12 * u, border: `${2.4 * u}px solid #c99a3b`, borderRadius: "70% 70% 10% 70%", display: "flex" }} />
        <div style={{ position: "absolute", left: 50 * u, top: 28 * u, width: 14 * u, height: 12 * u, border: `${2.4 * u}px solid #c99a3b`, borderRadius: "70% 70% 70% 10%", display: "flex" }} />
      </div>
    ),
    { width: size, height: size, headers: { "cache-control": "public, max-age=31536000, immutable" } },
  );
}
