import {
  AccountCircle,
  Dashboard,
  Logout,
  Menu,
  Settings,
  Description,
  Work,
  Analytics,
  People,
  Email,
  Campaign,
  AutoAwesome,
  History,
  Notifications,
  NotificationsActive,
  CheckCircle,
  Error,
  Warning,
  Info,
  Dns,
} from '@mui/icons-material';
import {
  AppBar,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu as MuiMenu,
  MenuItem,
  Toolbar,
  Typography,
  Badge,
  Popover,
  ListItem,
  ListItemAvatar,
  Avatar,
} from '@mui/material';
import { useState, useEffect } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth-store';
import { apiFetch } from '../lib/http-client';

const drawerWidth = 248;

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notificationsAnchor, setNotificationsAnchor] = useState<HTMLElement | null>(null);
  const [systemHealth, setSystemHealth] = useState<'healthy' | 'warning' | 'error' | 'loading'>('loading');
  
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  const loadNotifications = async () => {
    if (!accessToken) return;
    try {
      const data = await apiFetch<any[]>('/notifications', { accessToken });
      setNotifications(data);
    } catch (err) {
      console.error('Failed to load notifications', err);
    }
  };

  const loadSystemHealth = async () => {
    if (!accessToken) return;
    try {
      const res = await apiFetch<any>('/ready', { accessToken });
      if (res.status === 'ok') {
        setSystemHealth('healthy');
      } else {
        setSystemHealth('warning');
      }
    } catch (err) {
      setSystemHealth('error');
    }
  };

  useEffect(() => {
    void loadNotifications();
    void loadSystemHealth();
    const interval = setInterval(() => {
      void loadNotifications();
      void loadSystemHealth();
    }, 15000); // Poll every 15 seconds
    return () => clearInterval(interval);
  }, [accessToken]);

  const handleMarkAsRead = async (id: string) => {
    try {
      await apiFetch(`/notifications/${id}/read`, { method: 'POST', accessToken });
      await loadNotifications();
    } catch (err) {
      console.error('Failed to mark notification read', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await apiFetch('/notifications/read-all', { method: 'POST', accessToken });
      await loadNotifications();
    } catch (err) {
      console.error('Failed to mark all notifications read', err);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navigation = (
    <Box>
      <Toolbar>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          Prayatn
        </Typography>
      </Toolbar>
      <Divider />
      <List>
        <ListItemButton component={Link} to="/app">
          <ListItemIcon>
            <Dashboard />
          </ListItemIcon>
          <ListItemText primary="Dashboard" />
        </ListItemButton>
      </List>
      <Divider />
      <List
        subheader={
          <ListSubheader component="div" sx={{ fontWeight: 700, lineHeight: '32px' }}>
            Resume Workspace
          </ListSubheader>
        }
      >
        <ListItemButton component={Link} to="/resumes">
          <ListItemIcon>
            <Description />
          </ListItemIcon>
          <ListItemText primary="Library" />
        </ListItemButton>
        <ListItemButton component={Link} to="/job-descriptions">
          <ListItemIcon>
            <Work />
          </ListItemIcon>
          <ListItemText primary="Job Descriptions" />
        </ListItemButton>
        <ListItemButton component={Link} to="/analyses">
          <ListItemIcon>
            <Analytics />
          </ListItemIcon>
          <ListItemText primary="Analyses" />
        </ListItemButton>
      </List>
      <Divider />
      <List
        subheader={
          <ListSubheader component="div" sx={{ fontWeight: 700, lineHeight: '32px' }}>
            Outreach Workspace
          </ListSubheader>
        }
      >
        <ListItemButton component={Link} to="/outreach">
          <ListItemIcon>
            <Dashboard />
          </ListItemIcon>
          <ListItemText primary="Dashboard" />
        </ListItemButton>
        <ListItemButton component={Link} to="/outreach/contacts">
          <ListItemIcon>
            <People />
          </ListItemIcon>
          <ListItemText primary="Contacts" />
        </ListItemButton>
        <ListItemButton component={Link} to="/outreach/templates">
          <ListItemIcon>
            <Email />
          </ListItemIcon>
          <ListItemText primary="Email Templates" />
        </ListItemButton>
        <ListItemButton component={Link} to="/outreach/campaigns">
          <ListItemIcon>
            <Campaign />
          </ListItemIcon>
          <ListItemText primary="Campaigns" />
        </ListItemButton>
        <ListItemButton component={Link} to="/outreach/sequences">
          <ListItemIcon>
            <AutoAwesome />
          </ListItemIcon>
          <ListItemText primary="Sequences" />
        </ListItemButton>
        <ListItemButton component={Link} to="/outreach/analytics">
          <ListItemIcon>
            <Analytics />
          </ListItemIcon>
          <ListItemText primary="Analytics" />
        </ListItemButton>
      </List>
      <Divider />
      <List
        subheader={
          <ListSubheader component="div" sx={{ fontWeight: 700, lineHeight: '32px' }}>
            AI Workspace
          </ListSubheader>
        }
      >
        <ListItemButton component={Link} to="/ai/activity">
          <ListItemIcon>
            <History />
          </ListItemIcon>
          <ListItemText primary="AI Activity" />
        </ListItemButton>
        <ListItemButton component={Link} to="/settings/ai-preferences">
          <ListItemIcon>
            <AutoAwesome />
          </ListItemIcon>
          <ListItemText primary="AI Settings" />
        </ListItemButton>
      </List>
      <Divider />
      <List>
        <ListItemButton component={Link} to="/profile">
          <ListItemIcon>
            <AccountCircle />
          </ListItemIcon>
          <ListItemText primary="Profile" />
        </ListItemButton>
        <ListItemButton component={Link} to="/settings">
          <ListItemIcon>
            <Settings />
          </ListItemIcon>
          <ListItemText primary="Settings" />
        </ListItemButton>
        <ListItemButton component={Link} to="/settings/system-health">
          <ListItemIcon>
            <Dns />
          </ListItemIcon>
          <ListItemText primary="System Diagnostics" />
          <Box
            sx={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              bgcolor: systemHealth === 'healthy' 
                ? '#2e7d32' 
                : systemHealth === 'warning' 
                ? '#ed6c02' 
                : systemHealth === 'error' 
                ? '#d32f2f' 
                : '#757575',
              ml: 1,
            }}
          />
        </ListItemButton>
      </List>
      <Box sx={{ p: 2, textAlign: 'center', mt: 'auto' }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 600 }}>
          Prayatn v0.1.0
        </Typography>
        <Typography variant="caption" color="text.disabled">
          Build: dev-main
        </Typography>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{
          borderBottom: '1px solid #d8dee8',
          ml: { md: `${drawerWidth}px` },
          width: { md: `calc(100% - ${drawerWidth}px)` },
        }}
      >
        <Toolbar>
          <IconButton
            edge="start"
            onClick={() => setMobileOpen(true)}
            sx={{ mr: 2, display: { md: 'none' } }}
          >
            <Menu />
          </IconButton>
          <Typography sx={{ flexGrow: 1, fontWeight: 700 }}>
            Dashboard
          </Typography>
          {/* Notification Bell */}
          <IconButton
            color="inherit"
            onClick={(e) => setNotificationsAnchor(e.currentTarget)}
            sx={{ mr: 2 }}
          >
            <Badge badgeContent={unreadCount} color="error">
              {unreadCount > 0 ? <NotificationsActive /> : <Notifications />}
            </Badge>
          </IconButton>

          {/* Notifications Popover */}
          <Popover
            open={Boolean(notificationsAnchor)}
            anchorEl={notificationsAnchor}
            onClose={() => setNotificationsAnchor(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            PaperProps={{ sx: { width: 360, maxHeight: 400, borderRadius: 2 } }}
          >
            <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Notifications
              </Typography>
              {unreadCount > 0 && (
                <Button size="small" onClick={handleMarkAllAsRead}>
                  Mark all read
                </Button>
              )}
            </Box>
            <Divider />
            <List sx={{ p: 0, overflowY: 'auto', maxHeight: 320 }}>
              {notifications.length === 0 ? (
                <Box sx={{ p: 4, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    No notifications yet.
                  </Typography>
                </Box>
              ) : (
                notifications.map((n) => {
                  let icon = <Info color="info" />;
                  if (n.type === 'success') icon = <CheckCircle color="success" />;
                  if (n.type === 'error') icon = <Error color="error" />;
                  if (n.type === 'warning') icon = <Warning color="warning" />;
                  return (
                    <ListItem
                      key={n.id}
                      onClick={() => handleMarkAsRead(n.id)}
                      sx={{
                        cursor: 'pointer',
                        bgcolor: n.is_read ? 'transparent' : 'rgba(63, 81, 181, 0.04)',
                        borderBottom: '1px solid #f0f0f0',
                        '&:hover': { bgcolor: 'action.hover' },
                      }}
                    >
                      <ListItemAvatar sx={{ minWidth: 40 }}>
                        <Avatar sx={{ bgcolor: 'transparent' }}>{icon}</Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={
                          <Typography variant="body2" sx={{ fontWeight: n.is_read ? 500 : 700 }}>
                            {n.title}
                          </Typography>
                        }
                        secondary={
                          <Box>
                            <Typography variant="caption" color="text.secondary">
                              {n.message}
                            </Typography>
                            <Typography variant="caption" display="block" color="text.disabled" sx={{ mt: 0.5 }}>
                              {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </Typography>
                          </Box>
                        }
                      />
                    </ListItem>
                  );
                })
              )}
            </List>
          </Popover>

          <Button
            color="inherit"
            startIcon={<AccountCircle />}
            onClick={(event) => setMenuAnchor(event.currentTarget)}
          >
            {user?.fullName}
          </Button>
          <MuiMenu
            anchorEl={menuAnchor}
            open={Boolean(menuAnchor)}
            onClose={() => setMenuAnchor(null)}
          >
            <MenuItem
              component={Link}
              to="/profile"
              onClick={() => setMenuAnchor(null)}
            >
              Profile
            </MenuItem>
            <MenuItem onClick={handleLogout}>
              <ListItemIcon>
                <Logout fontSize="small" />
              </ListItemIcon>
              Logout
            </MenuItem>
          </MuiMenu>
        </Toolbar>
      </AppBar>
      <Box
        component="nav"
        sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { width: drawerWidth },
          }}
        >
          {navigation}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { width: drawerWidth },
          }}
          open
        >
          {navigation}
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{ flexGrow: 1, p: 3, pt: 10, bgcolor: '#f7f8fb' }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}
