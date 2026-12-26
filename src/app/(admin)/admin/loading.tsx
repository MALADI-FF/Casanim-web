export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="ca-skel ca-skel-title" />
      <div className="ca-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="ca-card ca-skel ca-skel-card" />)}</div>
      <div className="ca-card ca-skel ca-skel-block" />
    </div>
  );
}
