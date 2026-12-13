interface HorizonArcProps {
  /** Progressive planetary curvature from 0 (nearly flat surface) to 1 (Kármán dome). */
  curvature: number;
  stroke: string;
  opacity?: number;
  /** Draw subtle radial meridian degree ticks along the horizon curve. */
  ticks?: boolean;
  /** Optional ceremonial curved caption placed along the arc (decorative, aria-hidden). */
  inscription?: string;
  /** Deterministic SVG path id required when `inscription` is provided. */
  arcId?: string;
  /** Scrub stroke draw-in on scroll (disable for above-the-fold hero horizon). */
  animateDraw?: boolean;
  className?: string;
}

/**
 * Geometric L4 SVG divider rendering Earth's horizon curvature.
 * Unlike a wave divider, the arc sagitta deepens progressively with altitude
 * from 0 m to the Kármán line (100 km).
 */
export function HorizonArc({
  curvature,
  stroke,
  opacity = 0.45,
  ticks = false,
  inscription,
  arcId = "horizon-arc",
  animateDraw = true,
  className = "",
}: HorizonArcProps) {
  const c = Math.max(0, Math.min(1, curvature));
  const width = 1200;
  const height = Math.round(52 + c * 72);
  const yEdge = height - 10;
  const sagitta = 6 + c * (height - 30);
  const yPeak = yEdge - sagitta;
  const cy = 2 * yPeak - yEdge;

  const mainPath = `M 0 ${yEdge} Q ${width / 2} ${cy} ${width} ${yEdge}`;
  const textPath = `M 120 ${yEdge + 22} Q ${width / 2} ${cy + 22} ${width - 120} ${yEdge + 22}`;

  const tickSegments = ticks
    ? [-3, -2, -1, 0, 1, 2, 3].map((step) => {
        const t = 0.5 + step * 0.11;
        const mt = 1 - t;
        const x = 2 * mt * t * (width / 2) + t * t * width;
        const y = mt * mt * yEdge + 2 * mt * t * cy + t * t * yEdge;
        const dx = width;
        const dy = 2 * mt * (cy - yEdge) + 2 * t * (yEdge - cy);
        const len = Math.hypot(dx, dy) || 1;
        const nx = dy / len;
        const ny = -dx / len;
        const tickLen = step === 0 ? 11 : 6;
        return {
          key: step,
          x1: x,
          y1: y,
          x2: x + nx * tickLen,
          y2: y + ny * tickLen,
          major: step === 0,
        };
      })
    : [];

  return (
    <div
      className={`w-full select-none ${className}`}
      aria-hidden="true"
      data-arc-draw={animateDraw ? "" : undefined}
    >
      {inscription ? (
        <>
          <svg
            className="hidden w-full overflow-visible sm:block"
            viewBox={`0 0 ${width} ${height + 30}`}
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <path id={arcId} d={textPath} />
            </defs>
            <path
              data-arc-stroke=""
              d={mainPath}
              fill="none"
              stroke={stroke}
              strokeWidth="1.2"
              opacity={opacity}
            />
            {tickSegments.map((seg) => (
              <line
                key={seg.key}
                x1={seg.x1.toFixed(1)}
                y1={seg.y1.toFixed(1)}
                x2={seg.x2.toFixed(1)}
                y2={seg.y2.toFixed(1)}
                stroke={stroke}
                strokeWidth={seg.major ? "1.4" : "1"}
                opacity={seg.major ? Math.min(1, opacity + 0.25) : opacity * 0.75}
              />
            ))}
            <text
              fill={stroke}
              opacity={Math.min(0.92, opacity + 0.34)}
              fontSize="11"
              letterSpacing="2.8"
              fontFamily="var(--font-mono)"
            >
              <textPath href={`#${arcId}`} startOffset="50%" textAnchor="middle">
                {inscription}
              </textPath>
            </text>
          </svg>
          {/* Narrow mobile keeps undistorted arc + readable mono caption */}
          <div className="sm:hidden">
            <svg
              className="block w-full overflow-visible"
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
              style={{ height: `${Math.round(30 + c * 36)}px` }}
            >
              <path
                data-arc-stroke=""
                d={mainPath}
                fill="none"
                stroke={stroke}
                strokeWidth="1.15"
                opacity={opacity}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <p
              className="atlas-mono mt-2 text-center"
              style={{ color: stroke, opacity: Math.min(0.92, opacity + 0.34) }}
            >
              {inscription}
            </p>
          </div>
        </>
      ) : (
        <svg
          className="block w-full overflow-visible"
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          style={{ height: `${Math.round(30 + c * 42)}px` }}
        >
          <path
            data-arc-stroke=""
            d={mainPath}
            fill="none"
            stroke={stroke}
            strokeWidth="1.15"
            opacity={opacity}
            vectorEffect="non-scaling-stroke"
          />
          {tickSegments.map((seg) => (
            <line
              key={seg.key}
              x1={seg.x1.toFixed(1)}
              y1={seg.y1.toFixed(1)}
              x2={seg.x2.toFixed(1)}
              y2={seg.y2.toFixed(1)}
              stroke={stroke}
              strokeWidth={seg.major ? "1.4" : "0.95"}
              opacity={seg.major ? Math.min(1, opacity + 0.25) : opacity * 0.75}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      )}
    </div>
  );
}
