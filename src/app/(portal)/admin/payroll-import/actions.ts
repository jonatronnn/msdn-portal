"use server";

import { revalidatePath } from "next/cache";
import { failed, type ActionState } from "@/lib/action-state";
import { actorName, requireSession } from "@/lib/auth";
import { encryptJson } from "@/lib/crypto";
import { env } from "@/lib/env";
import { parsePayrollBankDetails } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";
import { readFirstSheet } from "@/lib/xlsx";

// Stores the bank details from a QuickBooks payroll "Employee details" export,
// matching people by employee ID. Anyone who already has bank details is left alone.
export async function importPayrollBankDetails(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession("admin");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose the payroll export (.xlsx)." };

  let rows: string[][];
  try {
    rows = readFirstSheet(Buffer.from(await file.arrayBuffer()));
  } catch {
    return { error: "That file couldn't be read. Upload the .xlsx export from QuickBooks." };
  }
  const header = rows[0] ?? [];
  const idCol = header.indexOf("Payroll Id");
  const bankCol = header.indexOf("Bank details");
  if (idCol < 0 || bankCol < 0) return { error: "The file needs Payroll Id and Bank details columns." };

  const supabase = await createClient();
  const [{ data: employees }, { data: existing }] = await Promise.all([
    supabase.from("employees").select("id, payroll_id, first_name, last_name").not("payroll_id", "is", null),
    supabase.from("employee_bank_details").select("employee_id"),
  ]);
  const byId = new Map((employees ?? []).map((e) => [e.payroll_id!.replace(/^PR/i, "").padStart(3, "0"), e]));
  const hasBank = new Set((existing ?? []).map((b) => b.employee_id));

  let saved = 0;
  const skipped: string[] = [];
  const now = new Date().toISOString();
  for (const row of rows.slice(1)) {
    const payrollId = (row[idCol] ?? "").trim();
    if (!payrollId) continue;
    const employee = byId.get(payrollId.replace(/^PR/i, "").padStart(3, "0"));
    const name = employee ? `${employee.first_name} ${employee.last_name}` : `ID ${payrollId}`;
    if (!employee) {
      skipped.push(`${name} (not in the portal)`);
      continue;
    }
    if (hasBank.has(employee.id)) {
      skipped.push(`${name} (already has bank details)`);
      continue;
    }
    const details = parsePayrollBankDetails(row[bankCol] ?? "");
    if (!details) {
      skipped.push(`${name} (no bank account in the export)`);
      continue;
    }
    const { error } = await supabase.from("employee_bank_details").upsert({
      employee_id: employee.id,
      encrypted: encryptJson(details, env.bankDetailsKey()),
      updated_at: now,
      updated_by_name: actorName(session),
    });
    if (error) return failed(error);
    await supabase.from("employees").update({ bank_details_received_at: now }).eq("id", employee.id);
    saved++;
  }

  revalidatePath("/staff", "layout");
  return {
    message: `Bank details saved for ${saved} ${saved === 1 ? "person" : "people"}.${skipped.length ? ` Skipped: ${skipped.join(", ")}.` : ""}`,
  };
}
