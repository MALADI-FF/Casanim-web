export default function Loading() {
  return (
    <div className="cz-container" style={{ paddingBlock: "64px" }} role="status" aria-busy="true">
      <div className="cz-skeleton" style={{ height: 36, width: "min(320px, 70%)", marginBlockEnd: 20 }} />
      <div className="cz-skeleton" style={{ height: 140, marginBlockEnd: 16 }} />
      <div className="cz-skeleton" style={{ height: 140 }} />
      <span className="cz-sr-only">Loading…</span>
    </div>
  );
}
