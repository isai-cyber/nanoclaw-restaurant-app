export function Orb({ size = 200, active = false, className = "" }: { size?: number; active?: boolean; className?: string }) {
  return (
    <div className={`relative ${className}`} style={{ width: size, height: size }}>
      {active && (
        <>
          <span className="ring-pulse" />
          <span className="ring-pulse delay" />
        </>
      )}
      <div className={`orb h-full w-full ${active ? "is-active" : ""}`} />
    </div>
  );
}

/** Orbe pequeño de la barra de entrada: brillo cálido con halo difuso, como en el diseño. */
export function MiniOrb({ size = 64, active = false, className = "" }: { size?: number; active?: boolean; className?: string }) {
  return (
    <span className={`orb-mini ${active ? "is-active" : ""} ${className}`} style={{ width: size, height: size }}>
      <span className="orb-mini-core" />
      <span className="orb-mini-shine" />
    </span>
  );
}
