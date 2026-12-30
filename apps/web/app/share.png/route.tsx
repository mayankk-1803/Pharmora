import { ImageResponse } from "next/og";
export const dynamic = "force-static";
export function GET() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 96,
        width: "100%",
        height: "100%",
        background: "#713B85",
        color: "white",
        fontSize: 108,
      }}
    >
      <div style={{ display: "flex" }}>+ Pharmora</div>
      <div style={{ fontSize: 56, color: "#D8B4FE" }}>
        The Digital Era of Pharmacy.
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
