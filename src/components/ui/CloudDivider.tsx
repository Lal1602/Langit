/**
 * Ultra-soft feathered atmospheric cloud-mist divider between sky and rag zones.
 * Uses multi-layered Gaussian-feathered drifting mist veils (on GPU compositor
 * transform) fading seamlessly into the next section fill — zero cartoon humps,
 * zero hard horizontal seams.
 */
export function CloudDivider({
  fill = "var(--color-rag)",
  mist = "rgba(242, 239, 233, 0.55)",
  flip = false,
  className = "",
}: {
  fill?: string;
  mist?: string;
  flip?: boolean;
  className?: string;
}) {
  const mistPathA =
    "M0 78 Q80 28 170 52 Q260 16 355 46 Q455 20 545 50 Q575 38 600 50 Q680 28 770 52 Q860 16 955 46 Q1055 20 1145 50 Q1175 38 1200 50 V120 H0 Z";
  const mistPathB =
    "M0 88 Q95 46 195 66 Q290 34 395 62 Q495 40 600 66 Q695 46 795 66 Q890 34 995 62 Q1095 40 1200 66 V120 H0 Z";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 h-[clamp(76px,11vw,150px)] overflow-hidden ${className}`}
      style={flip ? { transform: "scaleY(-1)" } : undefined}
    >
      {/* Layer 1: Wide feathered atmospheric mist bank drifting slowly */}
      <svg
        className="cloud-seam-slow absolute bottom-0 left-0 h-full w-[200%]"
        viewBox="0 0 1200 120"
        preserveAspectRatio="none"
        style={{ filter: "blur(9px)" }}
      >
        <path d={mistPathA} fill={mist} />
      </svg>

      {/* Layer 2: Closer softly feathered cloud mist dissolving into next zone */}
      <svg
        className="cloud-seam-fast absolute bottom-0 left-0 h-full w-[200%]"
        viewBox="0 0 1200 120"
        preserveAspectRatio="none"
        style={{ filter: "blur(5px)" }}
      >
        <path d={mistPathB} fill={fill} fillOpacity="0.88" />
      </svg>

      {/* Layer 3: Feather-smooth vertical atmospheric melt into exact target fill at bottom */}
      <div
        className="absolute inset-x-0 bottom-0 h-[56%]"
        style={{
          background: `linear-gradient(180deg, transparent 0%, ${fill} 88%, ${fill} 100%)`,
        }}
      />
    </div>
  );
}
