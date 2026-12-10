import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PERMISSION_MATRIX } from "@/lib/rbac/permissions";
import type { UserRole } from "@/types/auth";

const ROLES: UserRole[] = [
  "super_admin",
  "admin",
  "teacher",
  "normal_student",
  "course_student",
  "parent",
  "management",
];

const AREAS = Object.keys(PERMISSION_MATRIX.super_admin) as Array<
  keyof typeof PERMISSION_MATRIX.super_admin
>;

export default function SuperAdminRolesPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Roles & Permission Matrix</h1>
      <Card>
        <CardHeader>
          <CardTitle>SRS Section 3 Enforced Matrix</CardTitle>
          <CardDescription>
            C = Create, R = View, U = Edit, D = Archive, A = Approve, P = Publish, E = Export
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Area</th>
                {ROLES.map((r) => (
                  <th key={r} className="py-2 pr-3 capitalize">{r.replace("_", " ")}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {AREAS.map((area) => (
                <tr key={area}>
                  <td className="py-2 pr-3 font-medium capitalize">{area.replace(/_/g, " ")}</td>
                  {ROLES.map((r) => {
                    const perm = PERMISSION_MATRIX[r]?.[area];
                    return (
                      <td key={r} className="py-2 pr-3 font-mono">
                        {perm ? perm.actions.join("") : "-"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
