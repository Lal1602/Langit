import { ImageResponse } from "next/og";

export const alt = "Nº 02 · Langit — A living almanac of the sky (0 m to +100 km)";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const TICKS = [
  { label: "100 KM", sub: "KÁRMÁN", y: 78, accent: true },
  { label: "85 KM", sub: "MESOPAUSE", y: 170, accent: false },
  { label: "50 KM", sub: "STRATOPAUSE", y: 274, accent: false },
  { label: "11 KM", sub: "TROPOPAUSE", y: 386, accent: false },
  { label: "0 M", sub: "LAUNCH FIELD", y: 492, accent: true },
] as const;

/**
 * Statically prerendered 1200x630 Open Graph / Twitter collector plate for
 * Nº 02 · Langit. Zero external network calls; renders Earth's 0 -> 100 km
 * atmospheric gradient, 90 km airglow arc, curved planetary limb, and right-edge
 * brass altimeter vernier scale with exact pixel-aligned Satori geometry.
 */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          position: "relative",
          background:
            "linear-gradient(180deg, #080C15 0%, #0E172A 28%, #182946 54%, #2B5484 76%, #4E7FB3 89%, #B87B5C 97%, #E6DDD0 100%)",
          color: "#F7F5F0",
          fontFamily: "sans-serif",
          overflow: "hidden",
        }}
      >
        {/* Full-bleed exact 1200x630 geometric SVG layer (unpadded coordinate origin 0,0) */}
        <svg
          width="1200"
          height="630"
          viewBox="0 0 1200 630"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
          }}
        >
          {/* Pinpoint non-twinkling vacuum stars in upper third */}
          <circle cx="96" cy="112" r="1.5" fill="#F7F5F0" fillOpacity="0.82" />
          <circle cx="218" cy="76" r="1.2" fill="#F7F5F0" fillOpacity="0.58" />
          <circle cx="348" cy="134" r="1.7" fill="#F7F5F0" fillOpacity="0.76" />
          <circle cx="496" cy="84" r="1.2" fill="#F7F5F0" fillOpacity="0.54" />
          <circle cx="640" cy="118" r="1.6" fill="#F7F5F0" fillOpacity="0.78" />
          <circle cx="766" cy="72" r="1.9" fill="#F7F5F0" fillOpacity="0.9" />
          <circle cx="888" cy="128" r="1.3" fill="#F7F5F0" fillOpacity="0.68" />
          <circle cx="712" cy="176" r="1.1" fill="#F7F5F0" fillOpacity="0.5" />
          <circle cx="834" cy="196" r="1.4" fill="#F7F5F0" fillOpacity="0.62" />
          <circle cx="578" cy="164" r="1.1" fill="#F7F5F0" fillOpacity="0.48" />

          {/* Subtle astronomical meridian dome arcs framing upper-right sky */}
          <path
            d="M 520 430 A 260 260 0 0 1 960 320"
            fill="none"
            stroke="#E2CB92"
            strokeWidth="1"
            strokeOpacity="0.18"
            strokeDasharray="3 5"
          />
          <circle cx="812" cy="236" r="18" fill="none" stroke="#E2CB92" strokeWidth="1.2" strokeOpacity="0.55" />
          <circle cx="812" cy="236" r="4.5" fill="#D98A64" fillOpacity="0.9" />

          {/* Paper-thin 90 km 557.7 nm airglow arc detached cleanly above Earth's curved limb */}
          <path
            d="M 24 532 Q 520 452 1012 532"
            fill="none"
            stroke="#7EC8A0"
            strokeWidth="1.4"
            strokeOpacity="0.52"
          />

          {/* Curved planetary horizon arc in brass below telemetry line */}
          <path
            d="M 24 560 Q 520 482 1012 560"
            fill="none"
            stroke="#B89A58"
            strokeWidth="1.8"
            strokeOpacity="0.82"
          />

          {/* Outer hairline archival plate frame */}
          <rect
            x="24"
            y="24"
            width="1152"
            height="582"
            fill="none"
            stroke="#F7F5F0"
            strokeOpacity="0.16"
            strokeWidth="1"
          />

          {/* Right-edge vertical Altimeter meridian rail at x=1016 (labels cleanly to its right at x>=1034) */}
          <line x1="1016" y1="64" x2="1016" y2="520" stroke="#B89A58" strokeOpacity="0.5" strokeWidth="1.2" />
          <line x1="1002" y1="86" x2="1016" y2="86" stroke="#E2CB92" strokeWidth="1.6" />
          <line x1="1006" y1="178" x2="1016" y2="178" stroke="#B6C2D1" strokeWidth="1" />
          <line x1="1006" y1="282" x2="1016" y2="282" stroke="#B6C2D1" strokeWidth="1" />
          <line x1="1006" y1="394" x2="1016" y2="394" stroke="#B6C2D1" strokeWidth="1" />
          <line x1="1002" y1="500" x2="1016" y2="500" stroke="#E2CB92" strokeWidth="1.6" />
          <circle cx="1016" cy="86" r="4.5" fill="#E2CB92" />
        </svg>

        {/* Right-edge Altimeter labels positioned cleanly right of x=1016 rail */}
        {TICKS.map((t) => (
          <div
            key={t.label}
            style={{
              position: "absolute",
              left: "1034px",
              top: `${t.y}px`,
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
            }}
          >
            <span
              style={{
                fontSize: "13px",
                letterSpacing: "0.12em",
                color: t.accent ? "#E2CB92" : "#DCE5EC",
              }}
            >
              {t.label}
            </span>
            <span
              style={{
                fontSize: "9.5px",
                letterSpacing: "0.12em",
                color: "#B6C2D1",
                marginTop: "2px",
              }}
            >
              {t.sub}
            </span>
          </div>
        ))}

        {/* Inner padded editorial lockup */}
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 210px 44px 68px",
          }}
        >
          {/* Top Series Imprint */}
          <div style={{ display: "flex", alignItems: "center" }}>
            <span
              style={{
                fontSize: "14px",
                letterSpacing: "0.24em",
                color: "#E2CB92",
                textTransform: "uppercase",
              }}
            >
              Nº 02 · LIVING ALMANACS · PLANET CROSS-SECTION
            </span>
          </div>

          {/* Center Editorial Title Lockup */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              maxWidth: "740px",
              marginTop: "-24px",
            }}
          >
            <span
              style={{
                fontSize: "116px",
                lineHeight: 0.92,
                letterSpacing: "-0.03em",
                color: "#F7F5F0",
              }}
            >
              Langit
            </span>
            <span
              style={{
                marginTop: "20px",
                fontSize: "28px",
                lineHeight: 1.32,
                color: "#DCE5EC",
                letterSpacing: "-0.01em",
              }}
            >
              A living almanac of the sky — from the launch field to the Kármán line.
            </span>
          </div>

          {/* Bottom Telemetry Datum Strip sitting cleanly below the curved horizon arc */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "20px",
              fontSize: "13px",
              letterSpacing: "0.16em",
              color: "#16212C",
              textTransform: "uppercase",
              marginBottom: "-4px",
            }}
          >
            <span style={{ color: "#16212C", fontWeight: 600 }}>0 M → +100 KM</span>
            <span style={{ opacity: 0.45 }}>·</span>
            <span>RAYLEIGH LIGHT</span>
            <span style={{ opacity: 0.45 }}>·</span>
            <span>ISA ATMOSPHERE</span>
            <span style={{ opacity: 0.45 }}>·</span>
            <span>TEN CLOUD GENERA</span>
            <span style={{ opacity: 0.45 }}>·</span>
            <span>AURORA</span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
