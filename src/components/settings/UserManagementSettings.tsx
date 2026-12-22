import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { offlineQuery, offlineMutate } from "@/lib/offlineHelpers";

import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Shield, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import AddEditUserDialog from "@/components/users/AddEditUserDialog";

type AppRole = "admin" | "owner" | "manager" | "cashier" | "user";

interface UserProfile {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  role: AppRole;
}

const AVAILABLE_ROLES: { value: AppRole; label: string }[] = [
  { value: "admin", label: "Admin" },
  { value: "owner", label: "Owner" },
  { value: "manager", label: "Manager" },
  { value: "cashier", label: "Cashier" },
  { value: "user", label: "User" },
];

export default function UserManagementSettings() {
  const { user } = useAuth();
  const { isAdmin, isOwner, loading: permissionsLoading } = usePermissions();
  const { toast } = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [addDialogOpen, setAddDialogOpen] = useState(false);

  const canManageUsers = isAdmin || isOwner;

  useEffect(() => {
    if (!permissionsLoading && canManageUsers) {
      fetchUsers();
    } else if (!permissionsLoading) {
      setLoading(false);
    }
  }, [permissionsLoading, canManageUsers]);

  const fetchUsers = async (forceNetwork = false) => {
    try {
      const [profilesRes, rolesRes] = await Promise.all([
        offlineQuery<any>("profiles", () => supabase.from("profiles").select("*"), { forceNetwork }),
        offlineQuery<any>("user_roles", () => supabase.from("user_roles").select("*"), { forceNetwork }),
      ]);

      const rolesMap: Record<string, AppRole> = {};
      (rolesRes.data || []).forEach((ur: any) => {
        rolesMap[ur.user_id] = ur.role as AppRole;
      });

      const usersWithRoles: UserProfile[] = (profilesRes.data || []).map((profile: any) => ({
        ...profile,
        role: rolesMap[profile.user_id] || "user"
      }));

      setUsers(usersWithRoles);
    } catch (error: any) {
      console.error("Error fetching users:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async (userId: string, newRole: AppRole) => {
    try {
      const res = await offlineMutate("user_roles", "update", { role: newRole }, { user_id: userId });
      if (!res.success) throw res.error ?? new Error("Failed to update role");

      toast({
        title: res.offline ? "Role update queued (offline)" : "User role updated successfully",
      });
      fetchUsers(!res.offline);
    } catch (error: any) {
      toast({ title: "Error updating user role", description: error.message, variant: "destructive" });
    }
  };


  if (permissionsLoading || loading) {
    return <div className="py-4">Loading...</div>;
  }

  if (!canManageUsers) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Access Denied</CardTitle>
          <CardDescription>You need administrator or owner privileges to access this section</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <CardTitle>User Management</CardTitle>
          <CardDescription>Create staff accounts without sign-up emails and manage their roles</CardDescription>
        </div>
        <Button onClick={() => setAddDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Staff
        </Button>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Current Role</TableHead>
              <TableHead>Change Role</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((userProfile) => (
              <TableRow key={userProfile.id}>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    {userProfile.full_name || "No name"}
                  </div>
                </TableCell>
                <TableCell>{userProfile.phone || "N/A"}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="capitalize">
                    <Shield className="h-3 w-3 mr-1" />
                    {userProfile.role}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Select
                    value={userProfile.role}
                    onValueChange={(value: AppRole) => handleRoleChange(userProfile.user_id, value)}
                    disabled={userProfile.user_id === user?.id}
                  >
                    <SelectTrigger className="w-32">
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      {AVAILABLE_ROLES.map((role) => (
                        <SelectItem key={role.value} value={role.value}>
                          {role.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
      <AddEditUserDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        user={null}
        onSuccess={() => fetchUsers(true)}
      />
    </Card>
  );
}
