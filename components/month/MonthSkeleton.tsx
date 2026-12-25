/** Loading state shared by the dashboard and month pages; mirrors their layout. */
export default function MonthSkeleton() {
  return (
    <main aria-busy="true" className="min-h-screen bg-app-canvas">
      <div className="h-[340px] rounded-b-[28px] bg-app-hero" />
      <div className="mx-auto max-w-lg animate-pulse space-y-4 px-6 pt-6 motion-reduce:animate-none">
        <div className="h-2 rounded-full bg-app-field" />
        <div className="h-14 rounded-xl bg-app-field" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-12 rounded-xl bg-app-field" />
        ))}
      </div>
    </main>
  );
}
