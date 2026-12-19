"use client";

import * as React from "react";
import { Shield } from "lucide-react";
import { apiRequest, ApiError, type ApiUser } from "@/lib/api";
import { ErrorState, LoadingState, PageHeader } from "@/components/shared/states";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function UserManagementPage() {
  const [users, setUsers] = React.useState<ApiUser[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmUser, setConfirmUser] = React.useState<{ user: ApiUser; nextActive: boolean } | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<ApiUser[]>("/admin/users");
      setUsers(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const applyStatusChange = async () => {
    if (!confirmUser) return;
    try {
      await apiRequest(`/admin/users/${confirmUser.user.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          role: confirmUser.user.role,
          is_active: confirmUser.nextActive,
        }),
      });
      setConfirmUser(null);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update user.");
      setConfirmUser(null);
    }
  };

  if (loading) return <LoadingState label="Loading registered users..." />;
  if (error) return <ErrorState description={error} action={<Button variant="secondary" size="sm" onClick={load}>Retry</Button>} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Manage registered account statuses and role assignments."
      />

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-navy-900/50 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-5 font-medium">User</th>
                <th className="py-3.5 px-4 font-medium">Role</th>
                <th className="py-3.5 px-4 font-medium">Zone</th>
                <th className="py-3.5 px-4 font-medium">Account Status</th>
                <th className="py-3.5 px-5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-navy-900/45">
                  <td className="py-3.5 px-5">
                    <p className="font-semibold text-slate-100">{u.full_name}</p>
                    <p className="text-xs text-slate-400">{u.email}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <Badge variant={u.role === "administrator" ? "accent" : "default"} className="capitalize">
                      <Shield className="h-3 w-3" />
                      {u.role}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-300">{u.assigned_zone || u.city_code}</td>
                  <td className="py-3.5 px-4">
                    <Badge variant={u.is_active ? "accent" : "danger"}>
                      {u.is_active ? "Active" : "Suspended"}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <Button
                      variant={u.is_active ? "danger" : "secondary"}
                      size="sm"
                      onClick={() => setConfirmUser({ user: u, nextActive: !u.is_active })}
                    >
                      {u.is_active ? "Suspend" : "Reactivate"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {confirmUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="surface-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-50">Confirm Account Change</h3>
            <p className="text-xs text-slate-400">
              Are you sure you want to {confirmUser.nextActive ? "reactivate" : "suspend"}{" "}
              <strong className="text-slate-100">{confirmUser.user.email}</strong>? This action is recorded in the audit log.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setConfirmUser(null)}>Cancel</Button>
              <Button
                variant={confirmUser.nextActive ? "primary" : "danger"}
                size="sm"
                onClick={applyStatusChange}
              >
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
