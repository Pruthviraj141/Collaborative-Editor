import type { ReactNode } from "react";
import { PencilLine } from "lucide-react";

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <PencilLine size={17} />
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
