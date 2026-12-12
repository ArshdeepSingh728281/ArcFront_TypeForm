export function LoadingSkeleton() {
  return (
    <div
      className="loadingShell"
      aria-busy="true"
      role="region"
      aria-label="Loading"
    >
      <div className="Workspace loadingWorkspace" aria-hidden="true">
        <div className="workspaceHeader">
          <span className="logo" />
          Arcform
          <span className="bone loadingAvatar" />
        </div>
        <main>
          <div className="hero">
            <div className="bone loadingHeading" />
            <div className="promptBox">
              <div className="bone loadingLine" />
              <div className="bone loadingAction" />
            </div>
            <div className="examples">
              <span className="bone" />
              <span className="bone" />
              <span className="bone" />
            </div>
          </div>
          <div className="libraryBar">
            <span className="bone loadingTitle" />
            <span className="bone searchForms" />
            <span className="bone loadingAction" />
          </div>
          {[38, 28, 44].map((width) => (
            <div key={width} className="entry">
              <span className="bone loadingIcon" />
              <span className="bone" style={{ width: width + "%" }} />
              <span className="bone loadingPill" />
              <span className="bone loadingCount" />
            </div>
          ))}
        </main>
      </div>
      <div className="loadingQuestion" aria-hidden="true">
        <div className="bone loadingTitle" />
        <div className="bone loadingLine" />
        <div className="bone loadingAction" />
      </div>
    </div>
  );
}
