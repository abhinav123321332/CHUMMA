import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { 
  ArrowLeft, 
  Search, 
  Edit2, 
  MoreVertical,
  User,
  Shield,
  Coins,
  RefreshCw
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import MainLayout from "@/components/layout/MainLayout";
import { fetchAllUsers, updateUserPoints, updateUserDeposits, type AdminUser } from "@/services/adminService";
import { useRealtimeProfiles } from "@/hooks/useRealtimeProfiles";
import { toast } from "sonner";

const UserManagement = () => {
  const navigate = useNavigate();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<AdminUser[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  
  // Edit dialog state
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [editPoints, setEditPoints] = useState("");
  const [editPlastic, setEditPlastic] = useState("");
  const [editMetal, setEditMetal] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    const data = await fetchAllUsers();
    setUsers(data);
    setFilteredUsers(data);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (searchQuery.trim() === "") {
      setFilteredUsers(users);
    } else {
      const query = searchQuery.toLowerCase();
      setFilteredUsers(
        users.filter(
          (user) =>
            user.email.toLowerCase().includes(query) ||
            user.name?.toLowerCase().includes(query)
        )
      );
    }
  }, [searchQuery, users]);

  // Real-time subscription for profile changes
  useRealtimeProfiles({
    onChange: () => {
      loadUsers();
      toast.info("User data updated in real-time", { duration: 2000 });
    },
  });

  const handleEditUser = (user: AdminUser) => {
    setEditUser(user);
    setEditPoints(user.total_points.toString());
    setEditPlastic(user.plastic_deposits.toString());
    setEditMetal(user.metal_deposits.toString());
  };

  const handleSaveEdit = async () => {
    if (!editUser) return;
    
    setIsSaving(true);
    
    const pointsResult = await updateUserPoints(editUser.id, parseInt(editPoints) || 0);
    const depositsResult = await updateUserDeposits(
      editUser.id, 
      parseInt(editPlastic) || 0, 
      parseInt(editMetal) || 0
    );

    if (pointsResult.success && depositsResult.success) {
      toast.success("User updated successfully");
      setEditUser(null);
      loadUsers();
    } else {
      toast.error("Failed to update user");
    }
    
    setIsSaving(false);
  };

  return (
    <MainLayout>
      <div className="container px-4 py-6 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => navigate("/admin")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground">
              User Management
            </h1>
            <p className="text-muted-foreground">
              Manage users, view status, and edit points
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Users List */}
        <Card>
          <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center justify-between">
              <span>All Users ({filteredUsers.length})</span>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs font-normal text-success">
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Live
                </Badge>
                <Button variant="outline" size="sm" onClick={loadUsers}>
                  Refresh
                </Button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">
                Loading users...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No users found
              </div>
            ) : (
              <div className="space-y-3">
                {filteredUsers.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        {user.role === 'admin' ? (
                          <Shield className="h-5 w-5 text-primary" />
                        ) : (
                          <User className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-foreground">
                            {user.name || "Unnamed User"}
                          </p>
                          {user.role === 'admin' && (
                            <Badge variant="secondary" className="text-xs">
                              Admin
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {user.email}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-4">
                      <div className="text-right hidden sm:block">
                        <p className="text-sm font-medium text-foreground flex items-center gap-1">
                          <Coins className="h-3.5 w-3.5 text-accent" />
                          {user.total_points} pts
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {user.plastic_deposits + user.metal_deposits} deposits
                        </p>
                      </div>
                      
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEditUser(user)}>
                            <Edit2 className="h-4 w-4 mr-2" />
                            Edit Points
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit User Dialog */}
      <Dialog open={!!editUser} onOpenChange={() => setEditUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update points and deposits for {editUser?.name || editUser?.email}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="points">Total Points</Label>
              <Input
                id="points"
                type="number"
                value={editPoints}
                onChange={(e) => setEditPoints(e.target.value)}
                min="0"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="plastic">Plastic Deposits</Label>
                <Input
                  id="plastic"
                  type="number"
                  value={editPlastic}
                  onChange={(e) => setEditPlastic(e.target.value)}
                  min="0"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="metal">Metal Deposits</Label>
                <Input
                  id="metal"
                  type="number"
                  value={editMetal}
                  onChange={(e) => setEditMetal(e.target.value)}
                  min="0"
                />
              </div>
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUser(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} disabled={isSaving}>
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default UserManagement;
