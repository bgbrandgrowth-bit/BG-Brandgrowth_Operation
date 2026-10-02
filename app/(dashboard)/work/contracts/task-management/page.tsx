import { redirect } from "next/navigation"

export default function TaskManagementPage() {
  redirect("/work/contracts/task-board?view=table")
}
