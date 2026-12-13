"use client";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="adm-card adm-card--narrow">
      <h1>Something went wrong</h1>
      <p>The page could not load. This is usually the database being slow for a moment. Nothing was changed.</p>
      <button type="button" className="adm-btn" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
