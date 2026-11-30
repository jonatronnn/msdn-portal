import { ActionForm } from "@/components/action-form";
import { Card, Field, Input, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { importPayrollBankDetails } from "./actions";

export default async function PayrollImportPage() {
  await requireSession("admin");
  return (
    <>
      <PageHeader title="Import bank details" />
      <Card>
        <ActionForm action={importPayrollBankDetails} submitLabel="Import bank details">
          <Field label="QuickBooks employee details export (.xlsx)">
            <Input name="file" type="file" accept=".xlsx" required />
          </Field>
        </ActionForm>
      </Card>
    </>
  );
}
