"use client";

import { createGroupAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/ui/form-message";
import { useFormAction } from "@/components/ui/use-form-action";

export function CreateGroupForm({
  defaultDisplayName,
  firstGroup = false,
}: {
  defaultDisplayName: string;
  /** The welcome page: bigger button, and Home comes next instead of Members. */
  firstGroup?: boolean;
}) {
  const { onSubmit, pending, errorFor } = useFormAction(createGroupAction);
  return (
    <form
      onSubmit={onSubmit}
      className={firstGroup ? "neon-panel rounded-3xl p-6 space-y-4" : "space-y-3"}
    >
      {!firstGroup && <input type="hidden" name="next" value="/members" />}
      <div>
        <Label htmlFor="group-name">Group name</Label>
        <Input
          id="group-name"
          name="name"
          placeholder={firstGroup ? "Friday Night Crew" : "Work crew, Friends, Family…"}
          maxLength={80}
          aria-invalid={errorFor("name") ? true : undefined}
          required
        />
        <FormError className="mt-2">{errorFor("name")}</FormError>
      </div>
      <div>
        <Label htmlFor="ownerDisplayName">
          {firstGroup ? "Your display name" : "Your display name in this group"}
        </Label>
        <Input
          id="ownerDisplayName"
          name="ownerDisplayName"
          defaultValue={defaultDisplayName}
          maxLength={80}
          aria-invalid={errorFor("ownerDisplayName") ? true : undefined}
          required
        />
        <FormError className="mt-2">{errorFor("ownerDisplayName")}</FormError>
      </div>
      <FormError>{errorFor()}</FormError>
      <Button
        type="submit"
        disabled={pending}
        size={firstGroup ? "lg" : "md"}
        className={firstGroup ? "w-full" : undefined}
      >
        {pending ? "Creating…" : firstGroup ? "Continue" : "Create group"}
      </Button>
    </form>
  );
}
