import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { offlineMutate } from "@/lib/offlineHelpers";
import { Loader2 } from "lucide-react";

interface UserProfile {
  id: string;
  user_id?: string;
  full_name: string;
  phone: string;
  email?: string;
  roles: string[];
}

interface AddEditUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: UserProfile | null;
  onSuccess: () => void;
}

export default function AddEditUserDialog({ open, onOpenChange, user, onSuccess }: AddEditUserDialogProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [roles, setRoles] = useState<{ id: string; name: string }[]>([]);
  const [formData, setFormData] = useState({
    full_name: "",
    phone: "",
    email: "",
    password: "",
    confirm_password: "",
    role: ""
  });

  useEffect(() => {
    fetchRoles();
  }, []);

  useEffect(() => {
    if (user) {
      setFormData({
        full_name: user.full_name || "",
        phone: user.phone || "",
        email: user.email || "",
        password: "",
        confirm_password: "",
        role: user.roles[0] || ""
      });
    } else {
      setFormData({
        full_name: "",
        phone: "",
        email: "",
        password: "",
        confirm_password: "",
        role: ""
      });
    }
  }, [user, open]);

  const fetchRoles = async () => {
    setRoles([
      { id: 'admin', name: 'admin' },
      { id: 'owner', name: 'owner' },
      { id: 'manager', name: 'manager' },
      { id: 'cashier', name: 'cashier' },
      { id: 'user', name: 'user' },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!formData.role) throw new Error("Select a role for this staff member.");

      if (user) {
        const accountId = user.user_id || user.id;
        const upd = await offlineMutate("profiles", "update", {
          full_name: formData.full_name,
          phone: formData.phone
        }, { user_id: accountId });
        if (!upd.success) throw upd.error;

        const role = roles.find(r => r.name === formData.role);
        if (role) {
          const del = await offlineMutate("user_roles", "delete", null, { user_id: accountId });
          if (!del.success) throw del.error;
          const ins = await offlineMutate("user_roles", "insert", { user_id: accountId, role: role.name });
          if (!ins.success) throw ins.error;
        }

        toast({ title: "Staff member updated successfully" });
      } else {
        if (!navigator.onLine) {
          throw new Error("Connect to the internet to create this account. The password is never stored for offline sync.");
        }
        if (formData.password.length < 8) {
          throw new Error("Use a password with at least 8 characters.");
        }
        if (formData.password !== formData.confirm_password) {
          throw new Error("The passwords do not match.");
        }

        const { data, error } = await supabase.functions.invoke("create-staff-account", {
          body: {
            full_name: formData.full_name,
            email: formData.email,
            password: formData.password,
            phone: formData.phone,
            role: formData.role,
          },
        });

        if (error) {
          let message = error.message;
          const response = (error as any).context;
          if (response instanceof Response) {
            try {
              const body = await response.clone().json();
              if (body?.error) message = body.error;
            } catch { /* keep the original error message */ }
          }
          throw new Error(message);
        }
        if (data?.error) throw new Error(data.error);

        toast({
          title: "Staff account created",
          description: `${formData.email} can sign in now. No sign-up email was sent.`,
        });
      }

      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      toast({
        title: user ? "Could not update staff member" : "Could not create staff account",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{user ? "Edit Staff Member" : "Add Staff Member"}</DialogTitle>
          {!user && (
            <DialogDescription>
              Set their login details here. They can sign in immediately, and no sign-up email will be sent.
            </DialogDescription>
          )}
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="full_name">Full Name</Label>
            <Input
              id="full_name"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              required
            />
          </div>

          {!user && (
            <>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  autoComplete="new-password"
                  required
                  minLength={8}
                />
                <p className="text-xs text-muted-foreground">At least 8 characters. Share it privately with the staff member.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm_password">Confirm Password</Label>
                <Input
                  id="confirm_password"
                  type="password"
                  value={formData.confirm_password}
                  onChange={(e) => setFormData({ ...formData, confirm_password: e.target.value })}
                  autoComplete="new-password"
                  required
                  minLength={8}
                />
              </div>
            </>
          )}

          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Role</Label>
            <Select value={formData.role} onValueChange={(value) => setFormData({ ...formData, role: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent>
                {roles.map((role) => (
                  <SelectItem key={role.id} value={role.name}>
                    {role.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {user ? "Update Staff Member" : "Create Staff Account"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
