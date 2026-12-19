import { AdminHeader, LogList, Pager, Panel, withParams } from "@/components/admin/admin-ui";
import { requireAdmin } from "@/lib/admin";
import { getAdminLog } from "@/lib/admin-data";

export const metadata = { title: "Log" };

type Props = { searchParams: Promise<{ page?: string }> };

export default async function AdminLogPage({ searchParams }: Props) {
  await requireAdmin();
  const r = await getAdminLog({ page: (await searchParams).page });

  return (
    <>
      <AdminHeader eyebrow="Admin" title="Log">
        Every change made from the admin area, newest first.
      </AdminHeader>
      <Pager
        page={r.page}
        pages={r.pages}
        total={r.total}
        noun="change"
        href={(p) => withParams("/admin/log", { page: p })}
      />
      <Panel>
        <LogList entries={r.entries} empty="No admin changes yet." />
      </Panel>
    </>
  );
}
