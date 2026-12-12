import { Bone, SkeletonList, SkeletonPage } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <SkeletonPage>
      <div className="space-y-3">
        <Bone className="h-10 w-40" />
        <Bone className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex gap-2">
        {[0, 1, 2].map((i) => (
          <Bone key={i} className="h-10 w-28 rounded-full" />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Bone key={i} className="h-36 rounded-3xl" />
        ))}
      </div>
      <SkeletonList rows={5} />
    </SkeletonPage>
  );
}
