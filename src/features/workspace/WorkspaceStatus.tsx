import type { ReactNode } from "react";

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <img src="/writerflow-logo.gif" alt="" className="brand-mark-gif" />
    </span>
  );
}

export function ProgressMark() {
  return <span className="progress-mark" aria-hidden="true" />;
}

export default function WorkspaceStatus({
  message,
  heading,
  children
}: {
  message: string;
  heading?: string;
  children?: ReactNode;
}) {
  return (
    <main className="loading-screen">
      <div className="loading-card">
        <BrandMark />
        {heading && <h1>{heading}</h1>}
        <p role={heading ? "alert" : "status"}>
          {!heading && <ProgressMark />}
          {message}
        </p>
        {children}
      </div>
    </main>
  );
}


export function LoadingLines({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <div className="loading-lines" role="status">
      <span><ProgressMark /> {label}</span>
      {Array.from({ length: count }, (_, i) => <i key={i} aria-hidden="true" />)}
    </div>
  );
}
