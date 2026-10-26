/** Shown inside the shell while a view's chunk or data loads. */
export default function Loading() {
  return (
    <div className="view-skel" aria-busy="true" aria-label="Loading">
      <div className="skel skel-head" />
      <div className="skel skel-row" />
      <div className="skel skel-block" />
    </div>
  );
}
