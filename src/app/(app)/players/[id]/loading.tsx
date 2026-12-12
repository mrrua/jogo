import { Bone, SkeletonList, SkeletonPage } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <SkeletonPage narrow>
      <Bone className="h-4 w-20" />
      <div className="flex items-center gap-4">
        <Bone className="h-16 w-16 rounded-full" />
        <div className="flex-1 space-y-3">
          <Bone className="h-9 w-44" />
          <Bone className="h-4 w-56 max-w-full" />
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <Bone key={i} className="h-20 rounded-2xl" />
        ))}
      </div>
      <Bone className="h-28 rounded-3xl" />
      <SkeletonList rows={4} />
    </SkeletonPage>
  );
}
