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

export function MiniOrb({ size = 64, className = "" }: { size?: number; className?: string }) {
  return <span className={`orb-mini blur-edge inline-block ${className}`} style={{ width: size, height: size }} />;
}
