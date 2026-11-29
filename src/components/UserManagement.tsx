import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, RefreshCw, Shield, User, Users, Clock, ArrowUpDown, ArrowUp, ArrowDown, Pencil, Activity, CheckCircle2, XCircle, Search, Trash2, ListChecks } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ALL_MENUS, getDefaultPaths } from "@/lib/menuAccess";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { getActionLabel, useActivityLog } from "@/hooks/useActivityLog";
import { useQueryClient } from "@tanstack/react-query";
import { NOC_USER_DIRECTORY_KEY } from "@/hooks/useNocUserDirectory";

interface UserActivity {
  user_id: string;
  action: string;
  detail: string | null;
  created_at: string;
}

interface UserWithRole {
  id: string;
  user_id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
  last_online: string | null;
  is_approved: boolean;
  role: "admin" | "noc" | "superior" | "reviewer" | "cs" | "intern";
  lastAction?: UserActivity;
}

type AppRoleValue = "admin" | "noc" | "superior" | "reviewer" | "cs" | "intern";

const ROLE_META: Record<AppRoleValue, { emoji: string; label: string }> = {
  admin: { emoji: "🕵️", label: "Admin" },
  noc: { emoji: "🧑‍💼", label: "NOC" },
  superior: { emoji: "👨‍💼", label: "Superior" },
  reviewer: { emoji: "👨‍💻", label: "Reviewer" },
  cs: { emoji: "🧑‍💻", label: "CS" },
  intern: { emoji: "🧑‍🏫", label: "Intern" },
};


const FULL = "Full Akses";
const ROLE_LEGEND: { role: AppRoleValue; desc: string; items: [string, string][] }[] = [
  { role: "admin", desc: "Akses penuh ke seluruh menu & pengaturan.", items: [
    ["🖥️ Dashboard", FULL], ["🎫 Incident Management", FULL], ["👥 List Team", FULL], ["🗂️ List AKV User", FULL],
    ["📍 List FAT", FULL], ["📦 List FDT", FULL], ["📟 List OLT", FULL], ["🔗 List UPE", FULL], ["🛰 List BNG", FULL],
    ["💻 List Config", FULL], ["📖 List Note NOC", FULL], ["📝 Report", FULL], ["🛠 Settings", FULL] ] },
  { role: "superior", desc: "Akses penuh operasional, Report terbatas.", items: [
    ["🖥️ Dashboard", FULL], ["🎫 Incident Management", FULL], ["👥 List Team", FULL], ["🗂️ List AKV User", FULL],
    ["📍 List FAT", FULL], ["📦 List FDT", FULL], ["📟 List OLT", FULL], ["🔗 List UPE", FULL], ["🛰 List BNG", FULL],
    ["💻 List Config", FULL], ["📝 Report", "🗣️ Report Shift · 📋 Pending · 📊 Reporting Gangguan"], ["🛠 Settings", "📥 Import · 📊 History · 📌 Info"] ] },
  { role: "noc", desc: "Akses penuh operasional NOC.", items: [
    ["🖥️ Dashboard", FULL], ["🎫 Incident Management", FULL], ["👥 List Team", FULL], ["🗂️ List AKV User", FULL],
    ["📍 List FAT", FULL], ["📦 List FDT", FULL], ["📟 List OLT", FULL], ["🔗 List UPE", FULL], ["🛰 List BNG", FULL],
    ["💻 List Config", FULL], ["📖 List Note NOC", FULL], ["📝 Report", FULL], ["🛠 Settings", "📥 Import · 📊 History · 📌 Info"] ] },
  { role: "reviewer", desc: "Pemantauan data & inventori, Settings view only.", items: [
    ["🖥️ Dashboard", FULL], ["🎫 Incident Management", "📋 List Incident · 📢 List Over SLA"], ["👥 List Team", "👥 Team Ritel/Serpo · 🗺 Regional Office"],
    ["🗂️ List AKV User", FULL], ["📍 List FAT", FULL], ["📦 List FDT", FULL], ["📟 List OLT", FULL], ["🔗 List UPE", FULL], ["🛰 List BNG", FULL],
    ["📝 Report", "🗣️ Report Shift · 📊 Reporting Gangguan"], ["🛠 Settings", "📥 Import · 📊 History · 📌 Info — View Only"] ] },
  { role: "cs", desc: "Monitoring incident & tim untuk Customer Service.", items: [
    ["🖥️ Dashboard", FULL], ["🎫 Incident Management", "📋 List Incident · 📢 List Over SLA"], ["👥 List Team", "👥 Team Ritel/Serpo · 🗺 Regional Office"],
    ["📝 Report", "🗣️ Report Shift · 📊 Reporting Gangguan"], ["🛠 Settings", "📥 Import · 📊 History · 📌 Info"] ] },
  { role: "intern", desc: "Akses dasar untuk pembelajaran.", items: [
    ["🖥️ Dashboard", FULL], ["🎫 Incident Management", "📋 List Incident"], ["👥 List Team", "👥 Team Ritel/Serpo · 🗺 Regional Office"],
    ["📝 Report", "🗣️ Report Shift · ⏰ SLA 7 JAM · 📊 Reporting Gangguan"], ["🛠 Settings", "📥 Import · 📌 Info"] ] },
];

export function UserManagement() {
  const queryClient = useQueryClient();
  const { isAdmin } = useUserRole();
  const { user: currentAuthUser } = useAuth();
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<UserWithRole | null>(null);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [isSavingName, setIsSavingName] = useState(false);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc" | null>(null);
  const [sortField, setSortField] = useState<"online" | "role" | "approval">("online");
  const [searchQuery, setSearchQuery] = useState("");
  const [deletingUser, setDeletingUser] = useState<UserWithRole | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [accessUser, setAccessUser] = useState<UserWithRole | null>(null);
  const [accessPaths, setAccessPaths] = useState<string[]>([]);
  const [accessIsCustom, setAccessIsCustom] = useState(false);
  const [accessRole, setAccessRole] = useState<AppRoleValue>("noc");
  const [isLoadingAccess, setIsLoadingAccess] = useState(false);
  const [isSavingAccess, setIsSavingAccess] = useState(false);
  const { logActivity } = useActivityLog();

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      // Fetch profiles, roles, and latest activity in parallel
      const [profilesResult, rolesResult, activityResult] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("*"),
        supabase.from("user_activity_logs").select("*").order("created_at", { ascending: false }).limit(1000),
      ]);

      if (profilesResult.error) throw profilesResult.error;
      if (rolesResult.error) throw rolesResult.error;

      // Build a map of latest activity per user
      const latestActivityMap = new Map<string, UserActivity>();
      if (!activityResult.error && activityResult.data) {
        for (const log of activityResult.data) {
          const activity = log as unknown as UserActivity;
          if (!latestActivityMap.has(activity.user_id)) {
            latestActivityMap.set(activity.user_id, activity);
          }
        }
      }

      // Merge profiles with roles and activity
      const usersWithRoles: UserWithRole[] = (profilesResult.data || []).map((profile) => {
        const userRole = rolesResult.data?.find((r) => r.user_id === profile.user_id);
        return {
          id: profile.id,
          user_id: profile.user_id,
          email: profile.email,
          display_name: profile.display_name,
          avatar_url: profile.avatar_url,
          created_at: profile.created_at,
          last_online: profile.last_online as string | null,
          is_approved: (profile as any).is_approved ?? false,
          role: (userRole?.role as "admin" | "noc" | "superior" | "reviewer" | "cs" | "intern") || "noc",
          lastAction: latestActivityMap.get(profile.user_id),
        };
      });

      setUsers(usersWithRoles);
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("Error fetching users:", error);
      }
      toast.error("Gagal memuat daftar user");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      fetchUsers();
    }
  }, [isAdmin]);

  const handleRoleChange = async (userId: string, newRole: "admin" | "noc" | "superior" | "reviewer" | "cs" | "intern") => {
    setUpdatingUserId(userId);
    try {
      // Get current role for logging
      const currentUser = users.find((u) => u.user_id === userId);
      const oldRole = currentUser?.role || "noc";

      // Check if user already has a role entry
      const { data: existingRole } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

      if (existingRole) {
        // Update existing role
        const { error } = await supabase
          .from("user_roles")
          .update({ role: newRole })
          .eq("user_id", userId);

        if (error) throw error;
      } else {
        // Insert new role
        const { error } = await supabase
          .from("user_roles")
          .insert({ user_id: userId, role: newRole });

        if (error) throw error;
      }

      // Log the role change for audit trail
      const { data: sessionData } = await supabase.auth.getSession();
      const changedBy = sessionData?.session?.user?.id;
      
      if (changedBy) {
        await supabase.from("role_change_logs").insert({
          user_id: userId,
          changed_by: changedBy,
          old_role: oldRole,
          new_role: newRole,
        });
      }

      // Update local state
      setUsers((prev) =>
        prev.map((u) => (u.user_id === userId ? { ...u, role: newRole } : u))
      );

      toast.success(`Role berhasil diubah ke ${newRole}`);
      logActivity("change_role", `${currentUser?.email} → ${newRole}`);
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("Error updating role:", error);
      }
      toast.error("Gagal mengubah role user");
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleToggleApproval = async (userId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ is_approved: !currentStatus } as any)
        .eq("user_id", userId);

      if (error) throw error;

      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === userId ? { ...u, is_approved: !currentStatus } : u
        )
      );

      const targetUser = users.find((u) => u.user_id === userId);
      toast.success(
        !currentStatus
          ? `${targetUser?.display_name || targetUser?.email} telah disetujui`
          : `Akses ${targetUser?.display_name || targetUser?.email} dicabut`
      );
      logActivity(
        !currentStatus ? "approve_user" : "revoke_user",
        targetUser?.email || userId
      );
    } catch (error) {
      toast.error("Gagal mengubah status persetujuan");
    }
  };

  const handleEditUser = (user: UserWithRole) => {
    setEditingUser(user);
    setEditDisplayName(user.display_name || "");
  };

  // ===== Role & Akses Menu (per user) =====
  const openAccessDialog = async (user: UserWithRole) => {
    setAccessUser(user);
    setIsLoadingAccess(true);
    setAccessRole(user.role);
    setAccessPaths(getDefaultPaths(user.role));
    setAccessIsCustom(false);
    const { data, error } = await supabase
      .from("user_menu_access")
      .select("path")
      .eq("user_id", user.user_id);
    if (!error && data && data.length > 0) {
      setAccessPaths(data.map((r) => r.path));
      setAccessIsCustom(true);
    }
    setIsLoadingAccess(false);
  };

  const toggleAccessPath = (path: string) => {
    setAccessPaths((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  };

  const handleSaveAccess = async () => {
    if (!accessUser) return;
    setIsSavingAccess(true);
    try {
      if (accessRole !== accessUser.role) {
        await handleRoleChange(accessUser.user_id, accessRole);
      }
      const { error: delError } = await supabase
        .from("user_menu_access")
        .delete()
        .eq("user_id", accessUser.user_id);
      if (delError) throw delError;

      if (accessPaths.length > 0) {
        const { error: insError } = await supabase
          .from("user_menu_access")
          .insert(accessPaths.map((path) => ({ user_id: accessUser.user_id, path })));
        if (insError) throw insError;
      }

      await logActivity("update_menu_access", `${accessUser.email}: ${accessPaths.length} menu`);
      toast.success(`Role & akses menu ${accessUser.display_name || accessUser.email} diperbarui`);
      setAccessUser(null);
    } catch (error) {
      toast.error("Gagal menyimpan akses menu");
    } finally {
      setIsSavingAccess(false);
    }
  };

  const handleResetAccess = async () => {
    if (!accessUser) return;
    setIsSavingAccess(true);
    try {
      const { error } = await supabase
        .from("user_menu_access")
        .delete()
        .eq("user_id", accessUser.user_id);
      if (error) throw error;
      toast.success("Akses dikembalikan ke default role");
      setAccessUser(null);
    } catch {
      toast.error("Gagal mereset akses menu");
    } finally {
      setIsSavingAccess(false);
    }
  };


  const handleSaveDisplayName = async () => {
    if (!editingUser) return;

    const trimmedName = editDisplayName.trim();
    if (!trimmedName) {
      toast.error("Nama tidak boleh kosong");
      return;
    }

    setIsSavingName(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: trimmedName })
        .eq("user_id", editingUser.user_id);

      if (error) throw error;

      // Update local state
      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === editingUser.user_id
            ? { ...u, display_name: trimmedName }
            : u
        )
      );

      toast.success("Username berhasil diperbarui");
      void queryClient.invalidateQueries({ queryKey: NOC_USER_DIRECTORY_KEY });
      logActivity("edit_username", `${editingUser.email} → ${trimmedName}`);
      setEditingUser(null);
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("Error updating display name:", error);
      }
      toast.error("Gagal memperbarui username");
    } finally {
      setIsSavingName(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    if (deletingUser.user_id === currentAuthUser?.id) {
      toast.error("Tidak dapat menghapus akun sendiri");
      return;
    }
    setIsDeleting(true);
    try {
      const { data, error } = await supabase.functions.invoke("delete-user", {
        body: { user_id: deletingUser.user_id },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);

      setUsers((prev) => prev.filter((u) => u.user_id !== deletingUser.user_id));
      toast.success(`User ${deletingUser.display_name || deletingUser.email} berhasil dihapus`);
      logActivity("revoke_user", `Deleted: ${deletingUser.email}`);
      setDeletingUser(null);
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error("Error deleting user:", err);
      }
      toast.error((err as Error).message || "Gagal menghapus user");
    } finally {
      setIsDeleting(false);
    }
  };

  const getInitials = (name: string | null, email: string) => {
    if (name) {
      return name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    return email.slice(0, 2).toUpperCase();
  };

  const isUserOnline = (dateString: string | null) => {
    if (!dateString) return false;
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    return diffMins < 5;
  };

  const formatLastOnline = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 5) {
      return "Online";
    } else if (diffMins < 60) {
      return `${diffMins} menit lalu`;
    } else if (diffHours < 24) {
      return `${diffHours} jam lalu`;
    } else if (diffDays < 7) {
      return `${diffDays} hari lalu`;
    } else {
      return date.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
      });
    }
  };

  const toggleSort = (field: "online" | "role" | "approval") => {
    if (sortField !== field) {
      setSortField(field);
      setSortOrder("desc");
    } else if (sortOrder === null) {
      setSortOrder("desc");
    } else if (sortOrder === "desc") {
      setSortOrder("asc");
    } else {
      setSortOrder(null);
    }
  };

  const roleOrder = { admin: 0, superior: 1, noc: 2, reviewer: 3, cs: 4, intern: 5 };

  // Filter users by search query
  const filteredUsers = users.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (u.display_name?.toLowerCase().includes(q)) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const sortedUsers = [...filteredUsers].sort((a, b) => {
    if (sortOrder === null) return 0;

    if (sortField === "online") {
      const aTime = a.last_online ? new Date(a.last_online).getTime() : 0;
      const bTime = b.last_online ? new Date(b.last_online).getTime() : 0;
      return sortOrder === "desc" ? bTime - aTime : aTime - bTime;
    }

    if (sortField === "role") {
      const diff = roleOrder[a.role] - roleOrder[b.role];
      return sortOrder === "desc" ? -diff : diff;
    }

    if (sortField === "approval") {
      const aVal = a.is_approved ? 1 : 0;
      const bVal = b.is_approved ? 1 : 0;
      return sortOrder === "desc" ? bVal - aVal : aVal - bVal;
    }

    return 0;
  });

  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="text-center text-muted-foreground">
            <Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium">Akses Ditolak</p>
            <p className="text-sm">Hanya admin yang dapat mengakses halaman ini</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              💻 User Management
            </CardTitle>
            <CardDescription>
              Kelola user dan role akses sistem ({users.length} user terdaftar)
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchUsers}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {/* Search Bar */}
        {!isLoading && users.length > 0 && (
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari nama, email, atau role..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-sm"
            />
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Tidak ada user terdaftar</p>
          </div>
        ) : (
          <>
          {/* Mobile Card Layout */}
          <div className="sm:hidden space-y-3 max-h-[60vh] overflow-auto">
            {sortedUsers.map((user) => (
              <div key={user.id} className="border rounded-lg p-3 space-y-2.5 bg-card">
                {/* Header: Avatar + Name + Edit */}
                <div className="flex items-start gap-2.5">
                  <div className="relative flex-shrink-0">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={user.avatar_url || undefined} />
                      <AvatarFallback className="text-xs">
                        {getInitials(user.display_name, user.email)}
                      </AvatarFallback>
                    </Avatar>
                    {isUserOnline(user.last_online) && (
                      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-green-500 border-2 border-card" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="font-medium text-sm truncate">
                        {user.display_name || "—"}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5 flex-shrink-0"
                        onClick={() => handleEditUser(user)}
                      >
                        <Pencil className="h-2.5 w-2.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5 flex-shrink-0 text-primary"
                        onClick={() => openAccessDialog(user)}
                        title="Atur akses menu"
                      >
                        <ListChecks className="h-3 w-3" />
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  </div>
                  {/* Online status */}
                  <div className="flex-shrink-0">
                    {user.last_online ? (
                      isUserOnline(user.last_online) ? (
                        <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30 text-[10px] px-1.5 py-0">
                          <span className="h-1.5 w-1.5 rounded-full bg-green-500 mr-1 animate-pulse" />
                          Online
                        </Badge>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          {formatLastOnline(user.last_online)}
                        </span>
                      )
                    ) : null}
                  </div>
                </div>

                {/* Controls: Role + Status + Joined */}
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs gap-1"
                    onClick={() => openAccessDialog(user)}
                    disabled={updatingUserId === user.user_id}
                    title="Atur role & akses menu"
                  >
                    {updatingUserId === user.user_id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <>
                        <span>{ROLE_META[user.role].emoji}</span>
                        <span>{ROLE_META[user.role].label}</span>
                        <ListChecks className="h-3 w-3 text-primary" />
                      </>
                    )}
                  </Button>

                  <Button
                    variant="ghost"
                    size="sm"
                    className={`h-7 px-2 text-xs gap-1 ${
                      user.is_approved
                        ? "text-green-600 hover:text-red-600"
                        : "text-red-600 hover:text-green-600"
                    }`}
                    onClick={() => handleToggleApproval(user.user_id, user.is_approved)}
                  >
                    {user.is_approved ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    {user.is_approved ? "Approved" : "Not Approved"}
                  </Button>

                  {user.user_id !== currentAuthUser?.id && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:bg-destructive/10"
                      onClick={() => setDeletingUser(user)}
                      title="Hapus user"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}

                  <span className="text-[10px] text-muted-foreground ml-auto">
                    {new Date(user.created_at).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                      year: "2-digit",
                    })}
                  </span>
                </div>

                {/* Last Action */}
                {user.lastAction && (
                  <div className="text-[11px] text-muted-foreground border-t pt-2 flex items-center gap-1.5">
                    <Activity className="h-3 w-3 flex-shrink-0" />
                    <span className="truncate">
                      {getActionLabel(user.lastAction.action)}
                      {user.lastAction.detail && ` · ${user.lastAction.detail}`}
                    </span>
                    <span className="text-[10px] text-muted-foreground/70 flex-shrink-0 ml-auto">
                      {formatLastOnline(user.lastAction.created_at)}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table Layout */}
          <div className="hidden sm:block overflow-auto max-h-[60vh]">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-background shadow-sm">
                <TableRow>
                  <TableHead className="w-10 p-2"></TableHead>
                  <TableHead className="p-2">User</TableHead>
                  <TableHead className="p-2 w-[80px]">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-auto p-0 font-medium hover:bg-transparent text-xs"
                      onClick={() => toggleSort("approval")}
                    >
                      Status
                      {sortField === "approval" && sortOrder === "desc" && <ArrowDown className="ml-1 h-3 w-3" />}
                      {sortField === "approval" && sortOrder === "asc" && <ArrowUp className="ml-1 h-3 w-3" />}
                      {(sortField !== "approval" || sortOrder === null) && <ArrowUpDown className="ml-1 h-3 w-3" />}
                    </Button>
                  </TableHead>
                  <TableHead className="p-2 w-[100px]">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-auto p-0 font-medium hover:bg-transparent text-xs"
                      onClick={() => toggleSort("role")}
                    >
                      Role
                      {sortField === "role" && sortOrder === "desc" && <ArrowDown className="ml-1 h-3 w-3" />}
                      {sortField === "role" && sortOrder === "asc" && <ArrowUp className="ml-1 h-3 w-3" />}
                      {(sortField !== "role" || sortOrder === null) && <ArrowUpDown className="ml-1 h-3 w-3" />}
                    </Button>
                  </TableHead>
                  <TableHead className="p-2 w-[110px]">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-auto p-0 font-medium hover:bg-transparent text-xs"
                      onClick={() => toggleSort("online")}
                    >
                      Online
                      {sortField === "online" && sortOrder === "desc" && <ArrowDown className="ml-1 h-3 w-3" />}
                      {sortField === "online" && sortOrder === "asc" && <ArrowUp className="ml-1 h-3 w-3" />}
                      {(sortField !== "online" || sortOrder === null) && <ArrowUpDown className="ml-1 h-3 w-3" />}
                    </Button>
                  </TableHead>
                  <TableHead className="p-2 hidden lg:table-cell">
                    <div className="flex items-center gap-1 text-xs">
                      <Activity className="h-3 w-3" />
                      Last Action
                    </div>
                  </TableHead>
                  <TableHead className="p-2 hidden xl:table-cell w-[90px] text-xs">Bergabung</TableHead>
                  <TableHead className="p-2 w-[50px] text-xs text-center">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="p-2">
                      <div className="relative">
                        <Avatar className="h-7 w-7">
                          <AvatarImage src={user.avatar_url || undefined} />
                          <AvatarFallback className="text-[10px]">
                            {getInitials(user.display_name, user.email)}
                          </AvatarFallback>
                        </Avatar>
                        {isUserOnline(user.last_online) && (
                          <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-green-500 border-2 border-background" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="p-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="font-medium text-xs truncate">
                            {user.display_name || "—"}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 flex-shrink-0"
                            onClick={() => handleEditUser(user)}
                            title="Edit username"
                          >
                            <Pencil className="h-2.5 w-2.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 flex-shrink-0 text-primary"
                            onClick={() => openAccessDialog(user)}
                            title="Atur akses menu"
                          >
                            <ListChecks className="h-3 w-3" />
                          </Button>
                        </div>
                        <p className="text-[11px] text-muted-foreground truncate">{user.email}</p>
                        <div className="lg:hidden mt-0.5">
                          {user.lastAction ? (
                            <p className="text-[10px] text-muted-foreground truncate">
                              {getActionLabel(user.lastAction.action)}
                              {user.lastAction.detail && ` · ${user.lastAction.detail}`}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="p-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className={`h-6 px-1.5 text-[11px] gap-0.5 ${
                          user.is_approved
                            ? "text-green-600 hover:text-red-600"
                            : "text-red-600 hover:text-green-600"
                        }`}
                        onClick={() => handleToggleApproval(user.user_id, user.is_approved)}
                        title={user.is_approved ? "Cabut akses" : "Setujui user"}
                      >
                        {user.is_approved ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        <span>{user.is_approved ? "OK" : "No"}</span>
                      </Button>
                    </TableCell>
                    <TableCell className="p-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-xs gap-1"
                        onClick={() => openAccessDialog(user)}
                        disabled={updatingUserId === user.user_id}
                        title="Atur role & akses menu"
                      >
                        {updatingUserId === user.user_id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <>
                            <span>{ROLE_META[user.role].emoji}</span>
                            <span>{ROLE_META[user.role].label}</span>
                            <ListChecks className="h-3 w-3 text-primary" />
                          </>
                        )}
                      </Button>

                    </TableCell>
                    <TableCell className="p-2 text-xs text-muted-foreground">
                      {user.last_online ? (
                        isUserOnline(user.last_online) ? (
                          <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30 text-[10px] px-1.5 py-0">
                            <span className="h-1.5 w-1.5 rounded-full bg-green-500 mr-1 animate-pulse" />
                            Online
                          </Badge>
                        ) : (
                          <span className="text-[11px]">
                            {formatLastOnline(user.last_online)}
                          </span>
                        )
                      ) : (
                        <span className="text-muted-foreground/50">—</span>
                      )}
                    </TableCell>
                    <TableCell className="p-2 text-xs hidden lg:table-cell">
                      {user.lastAction ? (
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-medium text-foreground text-[11px]">
                            {getActionLabel(user.lastAction.action)}
                          </div>
                          {user.lastAction.detail && (
                            <div className="text-muted-foreground truncate max-w-[150px] text-[10px]" title={user.lastAction.detail}>
                              {user.lastAction.detail}
                            </div>
                          )}
                          <div className="text-muted-foreground/70 text-[10px]">
                            {formatLastOnline(user.lastAction.created_at)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground/50">—</span>
                      )}
                    </TableCell>
                    <TableCell className="p-2 text-[11px] text-muted-foreground hidden xl:table-cell">
                      {new Date(user.created_at).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "2-digit",
                      })}
                    </TableCell>
                    <TableCell className="p-2 text-center">
                      {user.user_id !== currentAuthUser?.id ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:bg-destructive/10"
                          onClick={() => setDeletingUser(user)}
                          title="Hapus user"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      ) : (
                        <span className="text-muted-foreground/40 text-[10px]">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          </>
        )}

        {/* Role Legend */}
        <div className="mt-6 p-3 sm:p-4 bg-muted/40 rounded-xl border space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-sm font-bold">🔐 Keterangan Role & Akses</p>
            <p className="text-[10px] text-muted-foreground">Akses default per role · dapat dikustom per user</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {ROLE_LEGEND.map((r) => (
              <div key={r.role} className="rounded-lg border bg-card p-3 space-y-2 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                    <span>{ROLE_META[r.role].emoji}</span>{ROLE_META[r.role].label}
                  </span>
                  <span className="text-[10px] font-semibold rounded-full bg-primary/10 text-primary px-2 py-0.5">
                    {r.items.length} menu
                  </span>
                </div>
                <p className="text-[10px] text-muted-foreground leading-snug">{r.desc}</p>
                <ul className="divide-y divide-border/60">
                  {r.items.map(([menu, access]) => (
                    <li key={menu} className="flex items-start justify-between gap-2 py-1 text-[11px]">
                      <span className="font-semibold whitespace-nowrap">{menu}</span>
                      <span className={`text-right ${access === "Full Akses" ? "text-primary font-semibold" : "text-muted-foreground"}`}>
                        {access}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Role & Akses Menu Dialog */}
        <Dialog open={!!accessUser} onOpenChange={(open) => !open && !isSavingAccess && setAccessUser(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ListChecks className="h-4 w-4" /> Role & Akses Menu
              </DialogTitle>
              <DialogDescription>
                Atur role dan checklist menu untuk {accessUser?.display_name || accessUser?.email}
                <span className="ml-1">({accessIsCustom ? "akses kustom" : "akses default role"})</span>
              </DialogDescription>
            </DialogHeader>

            {isLoadingAccess ? (
              <div className="py-8 flex justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-muted-foreground">Role</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(Object.keys(ROLE_META) as AppRoleValue[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setAccessRole(r);
                          if (!accessIsCustom) setAccessPaths(getDefaultPaths(r));
                        }}
                        className={`flex items-center justify-center gap-1 rounded-md border p-2 text-xs transition-colors ${
                          accessRole === r
                            ? "border-primary bg-primary/10 text-primary font-semibold"
                            : "hover:bg-muted/50"
                        }`}
                      >
                        <span>{ROLE_META[r].emoji}</span> {ROLE_META[r].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setAccessPaths(ALL_MENUS.map((m) => m.path))}
                  >
                    Pilih Semua
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setAccessPaths([])}
                  >
                    Kosongkan
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setAccessPaths(getDefaultPaths(accessRole))}
                  >
                    Default Role
                  </Button>
                  <span className="ml-auto text-[11px] text-muted-foreground">
                    {accessPaths.length}/{ALL_MENUS.length} menu
                  </span>
                </div>


                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[45vh] overflow-y-auto py-2">
                  {ALL_MENUS.map((menu) => (
                    <label
                      key={menu.path}
                      className="flex items-center gap-2 rounded-md border p-2 cursor-pointer hover:bg-muted/50"
                    >
                      <Checkbox
                        checked={accessPaths.includes(menu.path)}
                        onCheckedChange={() => toggleAccessPath(menu.path)}
                      />
                      <span className="text-xs">
                        {menu.emoji} {menu.title}
                      </span>
                    </label>
                  ))}
                </div>
              </>
            )}

            <DialogFooter className="gap-2">
              {accessIsCustom && (
                <Button variant="ghost" onClick={handleResetAccess} disabled={isSavingAccess} className="mr-auto">
                  Reset ke Default
                </Button>
              )}
              <Button variant="outline" onClick={() => setAccessUser(null)} disabled={isSavingAccess}>
                Batal
              </Button>
              <Button onClick={handleSaveAccess} disabled={isSavingAccess || isLoadingAccess}>
                {isSavingAccess && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Simpan Role & Akses
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Username Dialog */}
        <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Username</DialogTitle>
              <DialogDescription>
                Ubah nama tampilan untuk {editingUser?.email}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="displayName">Username</Label>
                <Input
                  id="displayName"
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  placeholder="Masukkan nama tampilan"
                  maxLength={100}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setEditingUser(null)}
                disabled={isSavingName}
              >
                Batal
              </Button>
              <Button onClick={handleSaveDisplayName} disabled={isSavingName}>
                {isSavingName && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Simpan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete User Confirmation */}
        <AlertDialog open={!!deletingUser} onOpenChange={(open) => !open && !isDeleting && setDeletingUser(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <Trash2 className="h-5 w-5 text-destructive" />
                Hapus User
              </AlertDialogTitle>
              <AlertDialogDescription>
                Apakah Anda yakin ingin menghapus user{" "}
                <span className="font-semibold text-foreground">
                  {deletingUser?.display_name || deletingUser?.email}
                </span>
                ? Tindakan ini akan menghapus akun secara permanen termasuk profil dan role-nya. Tindakan ini tidak dapat dibatalkan.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  handleDeleteUser();
                }}
                disabled={isDeleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {isDeleting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Hapus Permanen
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
