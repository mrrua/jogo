import { Bone, SkeletonList, SkeletonPage } from "@/components/ui/skeleton";

/** Skeleton shown while an app page's data loads. */
export default function Loading() {
  return (
    <SkeletonPage>
      <div className="space-y-3">
        <Bone className="h-10 w-56" />
        <Bone className="h-4 w-72 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-28 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)]"
          />
        ))}
      </div>
      <SkeletonList rows={5} />
    </SkeletonPage>
  );
}
