import { createFamilyAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CreateGroupForm({
  defaultDisplayName,
}: {
  defaultDisplayName: string;
}) {
  return (
    <form action={createFamilyAction} className="space-y-3">
      <input type="hidden" name="next" value="/members" />
      <div>
        <Label htmlFor="group-name">Group name</Label>
        <Input
          id="group-name"
          name="name"
          placeholder="Work crew, Friends, Family…"
          required
        />
      </div>
      <div>
        <Label htmlFor="ownerDisplayName">Your display name in this group</Label>
        <Input
          id="ownerDisplayName"
          name="ownerDisplayName"
          defaultValue={defaultDisplayName}
          required
        />
      </div>
      <Button type="submit">Create group</Button>
    </form>
  );
}
