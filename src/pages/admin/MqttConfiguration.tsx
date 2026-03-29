import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  ArrowLeft, 
  Wifi, 
  WifiOff,
  Server,
  Hash,
  RefreshCw,
  Save,
  Clock,
  AlertTriangle,
  CheckCircle,
  Activity,
  Shield,
  Zap,
  Plus,
  Trash2,
  Send,
  Download,
  Info
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import MainLayout from "@/components/layout/MainLayout";
import { useSessionStore } from "@/stores/sessionStore";
import { 
  fetchMqttConfig, 
  updateMqttConfig, 
  fetchConnectionLogs,
  getConnectionStats,
  clearConnectionLogs,
  MqttDbConfig,
  ConnectionLog 
} from "@/services/mqttConfigService";
import {
  fetchMqttTopics,
  addMqttTopic,
  updateMqttTopic,
  deleteMqttTopic,
  MqttTopic
} from "@/services/mqttTopicService";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

const MqttConfiguration = () => {
  const navigate = useNavigate();
  const { isConnected } = useSessionStore();
  
  const [config, setConfig] = useState<MqttDbConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [logs, setLogs] = useState<ConnectionLog[]>([]);
  const [stats, setStats] = useState({
    totalConnections: 0,
    totalErrors: 0,
    totalFailovers: 0,
    recentErrors: [] as ConnectionLog[],
  });

  // Topics state
  const [topics, setTopics] = useState<MqttTopic[]>([]);
  const [isAddTopicOpen, setIsAddTopicOpen] = useState(false);
  const [deleteTopicId, setDeleteTopicId] = useState<string | null>(null);
  const [isClearLogsOpen, setIsClearLogsOpen] = useState(false);
  const [isClearingLogs, setIsClearingLogs] = useState(false);
  const [newTopic, setNewTopic] = useState({
    topic_name: '',
    topic_type: 'subscribe' as 'publish' | 'subscribe',
    description: '',
  });
  const [isAddingTopic, setIsAddingTopic] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    broker_url: '',
    backup_broker_url: '',
    username: '',
    password: '',
    topic_prefix: '',
    keep_alive_seconds: 60,
    reconnect_interval_ms: 5000,
    max_reconnect_attempts: 10,
    qos_level: 1,
    is_active: true,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [configData, logsData, statsData, topicsData] = await Promise.all([
        fetchMqttConfig(),
        fetchConnectionLogs(20),
        getConnectionStats(),
        fetchMqttTopics(),
      ]);
      
      if (configData) {
        setConfig(configData);
        setFormData({
          broker_url: configData.broker_url,
          backup_broker_url: configData.backup_broker_url || '',
          username: configData.username || '',
          password: '', // Don't show existing password, only allow setting new one
          topic_prefix: configData.topic_prefix,
          keep_alive_seconds: configData.keep_alive_seconds,
          reconnect_interval_ms: configData.reconnect_interval_ms,
          max_reconnect_attempts: configData.max_reconnect_attempts,
          qos_level: configData.qos_level,
          is_active: configData.is_active,
        });
      }
      setLogs(logsData);
      setStats(statsData);
      setTopics(topicsData);
    } catch (error) {
      console.error('Error loading MQTT data:', error);
      toast.error('Failed to load configuration');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!config) return;
    
    setIsSaving(true);
    try {
      // Only include password if a new one was entered
      const updateData: Record<string, unknown> = {
        broker_url: formData.broker_url,
        backup_broker_url: formData.backup_broker_url || null,
        username: formData.username || null,
        topic_prefix: formData.topic_prefix,
        keep_alive_seconds: formData.keep_alive_seconds,
        reconnect_interval_ms: formData.reconnect_interval_ms,
        max_reconnect_attempts: formData.max_reconnect_attempts,
        qos_level: formData.qos_level,
        is_active: formData.is_active,
      };
      
      if (formData.password) {
        updateData.password_encrypted = formData.password;
      }
      
      const result = await updateMqttConfig(config.id, updateData);
      if (result.success) {
        toast.success('Configuration saved');
        setFormData(prev => ({ ...prev, password: '' })); // Clear password field
        loadData();
      } else {
        toast.error('Failed to save', { description: result.error });
      }
    } catch (error) {
      toast.error('Failed to save configuration');
    } finally {
      setIsSaving(false);
    }
  };

  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case 'connect':
        return <CheckCircle className="h-4 w-4 text-success" />;
      case 'disconnect':
        return <WifiOff className="h-4 w-4 text-muted-foreground" />;
      case 'error':
        return <AlertTriangle className="h-4 w-4 text-destructive" />;
      case 'failover':
        return <Zap className="h-4 w-4 text-warning" />;
      case 'reconnect':
        return <RefreshCw className="h-4 w-4 text-primary" />;
      default:
        return <Activity className="h-4 w-4" />;
    }
  };

  const handleAddTopic = async () => {
    if (!newTopic.topic_name.trim()) {
      toast.error('Topic name is required');
      return;
    }

    setIsAddingTopic(true);
    try {
      const result = await addMqttTopic(
        newTopic.topic_name,
        newTopic.topic_type,
        newTopic.description
      );
      if (result.success) {
        toast.success('Topic added');
        setNewTopic({ topic_name: '', topic_type: 'subscribe', description: '' });
        setIsAddTopicOpen(false);
        loadData();
      } else {
        toast.error('Failed to add topic', { description: result.error });
      }
    } catch (error) {
      toast.error('Failed to add topic');
    } finally {
      setIsAddingTopic(false);
    }
  };

  const handleDeleteTopic = async () => {
    if (!deleteTopicId) return;

    try {
      const result = await deleteMqttTopic(deleteTopicId);
      if (result.success) {
        toast.success('Topic deleted');
        loadData();
      } else {
        toast.error('Failed to delete topic', { description: result.error });
      }
    } catch (error) {
      toast.error('Failed to delete topic');
    } finally {
      setDeleteTopicId(null);
    }
  };

  const handleToggleTopic = async (topic: MqttTopic) => {
    try {
      const result = await updateMqttTopic(topic.id, { is_active: !topic.is_active });
      if (result.success) {
        toast.success(topic.is_active ? 'Topic disabled' : 'Topic enabled');
        loadData();
      } else {
        toast.error('Failed to update topic');
      }
    } catch (error) {
      toast.error('Failed to update topic');
    }
  };

  const handleClearLogs = async () => {
    setIsClearingLogs(true);
    try {
      const result = await clearConnectionLogs();
      if (result.success) {
        toast.success('Connection logs cleared');
        setLogs([]);
        setStats({ totalConnections: 0, totalErrors: 0, totalFailovers: 0, recentErrors: [] });
      } else {
        toast.error('Failed to clear logs', { description: result.error });
      }
    } catch (error) {
      toast.error('Failed to clear logs');
    } finally {
      setIsClearingLogs(false);
      setIsClearLogsOpen(false);
    }
  };

  const publishTopics = topics.filter(t => t.topic_type === 'publish');
  const subscribeTopics = topics.filter(t => t.topic_type === 'subscribe');

  if (isLoading) {
    return (
      <MainLayout>
        <div className="container px-4 py-6 flex items-center justify-center min-h-[50vh]">
          <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </MainLayout>
    );
  }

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
          <div className="flex-1">
            <h1 className="text-2xl font-display font-bold text-foreground">
              MQTT Configuration
            </h1>
            <p className="text-muted-foreground">
              Manage broker settings and monitor connections
            </p>
          </div>
          <Badge 
            variant={isConnected ? "default" : "secondary"}
            className={isConnected ? "bg-success" : ""}
          >
            {isConnected ? (
              <>
                <Wifi className="h-3 w-3 mr-1" />
                Connected
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3 mr-1" />
                Disconnected
              </>
            )}
          </Badge>
        </div>

        {/* Configuration Status Warning */}
        {config && !config.is_active && (
          <Card className="border-warning bg-warning/10">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-6 w-6 text-warning" />
                <div className="flex-1">
                  <p className="font-medium text-warning">MQTT Configuration is Disabled</p>
                  <p className="text-sm text-muted-foreground">
                    Users cannot connect to MQTT until you enable the configuration and save.
                  </p>
                </div>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setFormData(prev => ({ ...prev, is_active: true }))}
                >
                  Enable Now
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <CheckCircle className="h-8 w-8 text-success" />
                <div>
                  <p className="text-2xl font-bold">{stats.totalConnections}</p>
                  <p className="text-xs text-muted-foreground">Connections</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-8 w-8 text-destructive" />
                <div>
                  <p className="text-2xl font-bold">{stats.totalErrors}</p>
                  <p className="text-xs text-muted-foreground">Errors</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <Zap className="h-8 w-8 text-warning" />
                <div>
                  <p className="text-2xl font-bold">{stats.totalFailovers}</p>
                  <p className="text-xs text-muted-foreground">Failovers</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <Shield className="h-8 w-8 text-primary" />
                <div>
                  <p className="text-2xl font-bold">
                    {stats.totalErrors === 0 ? '100%' : 
                      `${Math.round((1 - stats.totalErrors / Math.max(stats.totalConnections, 1)) * 100)}%`}
                  </p>
                  <p className="text-xs text-muted-foreground">Uptime</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Broker Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Server className="h-5 w-5" />
              Broker Configuration
            </CardTitle>
            <CardDescription>
              Configure primary and backup MQTT broker settings
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="broker_url">Primary Broker URL</Label>
                <Input
                  id="broker_url"
                  value={formData.broker_url}
                  onChange={(e) => setFormData({ ...formData, broker_url: e.target.value })}
                  placeholder="wss://broker.example.com:8883/mqtt"
                />
                <p className="text-xs text-muted-foreground">
                  WebSocket Secure (WSS) connection URL
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="backup_broker_url">Backup Broker URL</Label>
                <Input
                  id="backup_broker_url"
                  value={formData.backup_broker_url}
                  onChange={(e) => setFormData({ ...formData, backup_broker_url: e.target.value })}
                  placeholder="wss://backup.example.com:8883/mqtt"
                />
                <p className="text-xs text-muted-foreground">
                  Failover broker for high availability
                </p>
              </div>
            </div>

            <Separator />

            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="mqtt_user"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="••••••••"
                />
                <p className="text-xs text-muted-foreground">
                  Leave empty to keep existing password
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="topic_prefix">Topic Prefix</Label>
              <Input
                id="topic_prefix"
                value={formData.topic_prefix}
                onChange={(e) => setFormData({ ...formData, topic_prefix: e.target.value })}
                placeholder="greenark"
              />
            </div>

            <Separator />

            <div className="grid md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label htmlFor="keep_alive">Keep Alive (seconds)</Label>
                <Input
                  id="keep_alive"
                  type="number"
                  value={formData.keep_alive_seconds}
                  onChange={(e) => setFormData({ ...formData, keep_alive_seconds: parseInt(e.target.value) || 60 })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reconnect_interval">Reconnect Interval (ms)</Label>
                <Input
                  id="reconnect_interval"
                  type="number"
                  value={formData.reconnect_interval_ms}
                  onChange={(e) => setFormData({ ...formData, reconnect_interval_ms: parseInt(e.target.value) || 5000 })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="max_reconnect">Max Reconnect Attempts</Label>
                <Input
                  id="max_reconnect"
                  type="number"
                  value={formData.max_reconnect_attempts}
                  onChange={(e) => setFormData({ ...formData, max_reconnect_attempts: parseInt(e.target.value) || 10 })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="qos">QoS Level</Label>
                <Select
                  value={formData.qos_level.toString()}
                  onValueChange={(value) => setFormData({ ...formData, qos_level: parseInt(value) })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">0 - At most once</SelectItem>
                    <SelectItem value="1">1 - At least once</SelectItem>
                    <SelectItem value="2">2 - Exactly once</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Switch
                  id="is_active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
                <Label htmlFor="is_active">Configuration Active</Label>
              </div>
              <Button onClick={handleSave} disabled={isSaving}>
                <Save className="h-4 w-4 mr-2" />
                {isSaving ? 'Saving...' : 'Save Configuration'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Topic Management */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Hash className="h-5 w-5" />
                  Topic Management
                </CardTitle>
                <CardDescription>
                  Add, remove, and manage MQTT publish/subscribe topics
                </CardDescription>
              </div>
              <Button onClick={() => setIsAddTopicOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Topic
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Subscribe Topics */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Download className="h-4 w-4 text-primary" />
                <h3 className="font-medium">Subscribe Topics</h3>
                <Badge variant="secondary" className="ml-auto">{subscribeTopics.length}</Badge>
              </div>
              {subscribeTopics.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No subscribe topics configured</p>
              ) : (
                <div className="space-y-2">
                  {subscribeTopics.map((topic) => (
                    <div 
                      key={topic.id} 
                      className={`flex items-center gap-3 p-3 rounded-lg border ${
                        topic.is_active ? 'bg-background' : 'bg-muted/50 opacity-60'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-mono text-sm truncate">{topic.topic_name}</p>
                        {topic.description && (
                          <p className="text-xs text-muted-foreground mt-0.5">{topic.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={topic.is_active}
                          onCheckedChange={() => handleToggleTopic(topic)}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTopicId(topic.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Separator />

            {/* Publish Topics */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Send className="h-4 w-4 text-primary" />
                <h3 className="font-medium">Publish Topics</h3>
                <Badge variant="secondary" className="ml-auto">{publishTopics.length}</Badge>
              </div>
              {publishTopics.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No publish topics configured</p>
              ) : (
                <div className="space-y-2">
                  {publishTopics.map((topic) => (
                    <div 
                      key={topic.id} 
                      className={`flex items-center gap-3 p-3 rounded-lg border ${
                        topic.is_active ? 'bg-background' : 'bg-muted/50 opacity-60'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-mono text-sm truncate">{topic.topic_name}</p>
                        {topic.description && (
                          <p className="text-xs text-muted-foreground mt-0.5">{topic.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={topic.is_active}
                          onCheckedChange={() => handleToggleTopic(topic)}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTopicId(topic.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Connection Logs */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Activity className="h-5 w-5" />
                  Connection Logs
                </CardTitle>
                <CardDescription>
                  Recent connection events and errors
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {logs.length > 0 && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setIsClearLogsOpen(true)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Clear All
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={loadData}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refresh
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {logs.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No connection logs yet
              </p>
            ) : (
              <div className="space-y-3">
                {logs.map((log) => (
                  <div 
                    key={log.id} 
                    className="flex items-start gap-3 p-3 rounded-lg bg-muted/50"
                  >
                    {getEventIcon(log.event_type)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs capitalize">
                          {log.event_type}
                        </Badge>
                        {log.machine_name && (
                          <span className="text-xs text-muted-foreground">
                            {log.machine_name}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-muted-foreground mt-1 truncate">
                        {log.broker_url}
                      </p>
                      {log.error_message && (
                        <p className="text-xs text-destructive mt-1">
                          {log.error_message}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Info Card */}
        <Card className="bg-muted/50">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div className="text-sm text-muted-foreground">
                <p className="font-medium text-foreground mb-1">
                  Production MQTT Features
                </p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Automatic failover to backup broker when primary fails</li>
                  <li>Message queue for offline message delivery</li>
                  <li>Configurable QoS levels for message reliability</li>
                  <li>Connection logging for monitoring and debugging</li>
                  <li>Heartbeat monitoring for connection health</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Add Topic Dialog */}
      <Dialog open={isAddTopicOpen} onOpenChange={setIsAddTopicOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add MQTT Topic</DialogTitle>
            <DialogDescription>
              Add a new publish or subscribe topic for MQTT communication.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="topic_name">Topic Name</Label>
              <Input
                id="topic_name"
                value={newTopic.topic_name}
                onChange={(e) => setNewTopic({ ...newTopic, topic_name: e.target.value })}
                placeholder="greenark/+/status"
              />
              <p className="text-xs text-muted-foreground">
                Use + for single-level wildcard, # for multi-level wildcard
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="topic_type">Topic Type</Label>
              <Select
                value={newTopic.topic_type}
                onValueChange={(value: 'publish' | 'subscribe') => 
                  setNewTopic({ ...newTopic, topic_type: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="subscribe">
                    <div className="flex items-center gap-2">
                      <Download className="h-4 w-4" />
                      Subscribe (receive messages)
                    </div>
                  </SelectItem>
                  <SelectItem value="publish">
                    <div className="flex items-center gap-2">
                      <Send className="h-4 w-4" />
                      Publish (send messages)
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Input
                id="description"
                value={newTopic.description}
                onChange={(e) => setNewTopic({ ...newTopic, description: e.target.value })}
                placeholder="What this topic is used for"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddTopicOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddTopic} disabled={isAddingTopic}>
              {isAddingTopic ? 'Adding...' : 'Add Topic'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Topic Confirmation */}
      <AlertDialog open={!!deleteTopicId} onOpenChange={() => setDeleteTopicId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Topic</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this topic? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteTopic} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Clear Logs Confirmation */}
      <AlertDialog open={isClearLogsOpen} onOpenChange={setIsClearLogsOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear Connection Logs</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to clear all connection logs? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isClearingLogs}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleClearLogs} 
              disabled={isClearingLogs}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isClearingLogs ? 'Clearing...' : 'Clear All'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
};

export default MqttConfiguration;