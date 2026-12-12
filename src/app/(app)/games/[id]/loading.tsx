import { Bone, SkeletonList, SkeletonPage } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <SkeletonPage narrow>
      <Bone className="h-4 w-20" />
      <div className="flex items-start gap-4">
        <Bone className="h-28 w-28 sm:h-36 sm:w-36 shrink-0 rounded-2xl" />
        <div className="flex-1 space-y-3 pt-1">
          <Bone className="h-9 w-48 max-w-full" />
          <Bone className="h-4 w-64 max-w-full" />
          <Bone className="h-4 w-40" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Bone className="h-24 rounded-2xl" />
        <Bone className="col-span-2 h-24 rounded-2xl" />
      </div>
      <Bone className="h-32 rounded-3xl" />
      <SkeletonList rows={4} />
    </SkeletonPage>
  );
}
