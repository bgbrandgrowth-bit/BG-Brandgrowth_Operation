"use client"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Mail, Plus, Edit2, Trash2, Users } from "lucide-react"

interface Department {
  id: number
  name: string
  description?: string
}

interface Member {
  id: number
  name: string
  email: string
  avatar: string
  is_active: boolean
  position?: string
}

interface DepartmentMembersModalProps {
  open: boolean
  onClose: () => void
  department: Department | null
  members: Member[]
  onAddMember: () => void
  onEditMember: (member: Member) => void
  onDeleteMember: (member: Member) => void
  onDeleteDepartment: () => void
}

export function DepartmentMembersModal({
  open,
  onClose,
  department,
  members,
  onAddMember,
  onEditMember,
  onDeleteMember,
  onDeleteDepartment,
}: DepartmentMembersModalProps) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between pr-10">
            <div>
              <DialogTitle>{department ? department.name : "Department"}</DialogTitle>
              <DialogDescription>
                {department?.description || "Manage members in this department"}
              </DialogDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <Button onClick={onAddMember} size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Add Member
              </Button>
              <Button variant="destructive" onClick={onDeleteDepartment} size="sm">
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Department
              </Button>
            </div>
          </div>
        </DialogHeader>

        <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="h-4 w-4" />
          <span>{members.length} member{members.length === 1 ? "" : "s"}</span>
        </div>

        <div className="mt-4 space-y-2">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between rounded-lg border p-3"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                  {member.avatar}
                </div>
                <div>
                  <p className="text-sm font-medium">{member.name}</p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Mail className="h-3 w-3" />
                    {member.email}
                  </p>
                  {member.position && (
                    <p className="text-xs text-muted-foreground">{member.position}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Badge variant={member.is_active ? "success" : "secondary"}>
                  {member.is_active ? "active" : "inactive"}
                </Badge>
                <Button variant="ghost" size="icon" onClick={() => onEditMember(member)}>
                  <Edit2 className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => onDeleteMember(member)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}

          {members.length === 0 && (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No members in this department yet.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
