import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  Checkbox,
  FormControlLabel,
  CircularProgress,
} from '@mui/material';
import { Add, Delete, Edit, Group, GroupAdd, Timeline, UploadFile } from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';
import { CommonTable } from '../components/common-table';

interface Contact {
  id: string;
  name: string;
  email: string;
  organization: string | null;
  role: string | null;
  linkedin: string | null;
  phone: string | null;
  tags: string[];
}

interface ContactGroup {
  id: string;
  name: string;
  description: string | null;
}

export function ContactsPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [groups, setGroups] = useState<ContactGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [groupMemberIds, setGroupMemberIds] = useState<string[]>([]);

  // Alert message
  const [message, setMessage] = useState<string | null>(null);
  const [severity, setSeverity] = useState<'success' | 'error'>('success');

  // Modal Dialogs
  const [openContactDialog, setOpenContactDialog] = useState(false);
  const [activeContact, setActiveContact] = useState<Partial<Contact> | null>(null);
  const [tagsString, setTagsString] = useState('');

  const [openGroupsDialog, setOpenGroupsDialog] = useState(false);
  const [groupsContact, setGroupsContact] = useState<Contact | null>(null);
  const [contactGroupMemberships, setContactGroupMemberships] = useState<string[]>([]);
  const [loadingMemberships, setLoadingMemberships] = useState(false);

  // Timeline dialog
  const [openTimeline, setOpenTimeline] = useState(false);
  const [timelineContact, setTimelineContact] = useState<Contact | null>(null);
  const [timelineData, setTimelineData] = useState<{ emailId: string; campaignName: string; subject: string; status: string; sentAt: string | null; createdAt: string }[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  const [openGroupDialog, setOpenGroupDialog] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');

  const [openImportDialog, setOpenImportDialog] = useState(false);
  const [csvPaste, setCsvPaste] = useState('');

  const loadData = async () => {
    try {
      const fetchedContacts = await apiFetch<Contact[]>('/outreach/contacts', { accessToken });
      setContacts(fetchedContacts);

      const fetchedGroups = await apiFetch<ContactGroup[]>('/outreach/groups', { accessToken });
      setGroups(fetchedGroups);
    } catch (err) {
      console.error('Failed to load contacts or groups', err);
    }
  };

  useEffect(() => {
    void loadData();
  }, [accessToken]);

  useEffect(() => {
    const loadGroupMembers = async () => {
      if (!selectedGroupId) {
        setGroupMemberIds([]);
        return;
      }
      try {
        const members = await apiFetch<Contact[]>(`/outreach/groups/${selectedGroupId}/members`, { accessToken });
        setGroupMemberIds(members.map((m) => m.id));
      } catch (err) {
        console.error('Failed to load group members', err);
      }
    };
    void loadGroupMembers();
  }, [selectedGroupId, accessToken]);

  const handleSaveContact = async () => {
    if (!activeContact?.name || !activeContact?.email) {
      setSeverity('error');
      setMessage('Name and Email are required.');
      return;
    }
    const tagsArray = tagsString
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const contactPayload = {
      ...activeContact,
      tags: tagsArray,
    };
    try {
      if (activeContact.id) {
        await apiFetch(`/outreach/contacts/${activeContact.id}`, {
          method: 'PATCH',
          accessToken,
          body: JSON.stringify(contactPayload),
        });
        setMessage('Contact updated successfully.');
      } else {
        await apiFetch('/outreach/contacts', {
          method: 'POST',
          accessToken,
          body: JSON.stringify(contactPayload),
        });
        setMessage('Contact created successfully.');
      }
      setSeverity('success');
      setOpenContactDialog(false);
      await loadData();
    } catch (err: any) {
      setSeverity('error');
      setMessage(err.message || 'Operation failed');
    }
  };

  const handleDeleteContact = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this contact?')) return;
    try {
      await apiFetch(`/outreach/contacts/${id}`, { method: 'DELETE', accessToken });
      setSeverity('success');
      setMessage('Contact deleted successfully.');
      await loadData();
    } catch (err: any) {
      setSeverity('error');
      setMessage(err.message || 'Delete failed');
    }
  };

  const handleCreateGroup = async () => {
    if (!groupName) return;
    try {
      await apiFetch('/outreach/groups', {
        method: 'POST',
        accessToken,
        body: JSON.stringify({ name: groupName, description: groupDesc }),
      });
      setSeverity('success');
      setMessage('Group created successfully.');
      setOpenGroupDialog(false);
      setGroupName('');
      setGroupDesc('');
      await loadData();
    } catch (err: any) {
      setSeverity('error');
      setMessage(err.message || 'Failed to create group');
    }
  };

  const handleImportCsv = async () => {
    if (!csvPaste) return;
    try {
      const result = await apiFetch<{ imported: number }>('/outreach/contacts/import', {
        method: 'POST',
        accessToken,
        body: JSON.stringify({ csv: csvPaste }),
      });
      setSeverity('success');
      setMessage(`Successfully imported ${result.imported} contacts.`);
      setOpenImportDialog(false);
      setCsvPaste('');
      await loadData();
    } catch (err: any) {
      setSeverity('error');
      setMessage(err.message || 'Import failed');
    }
  };

  const handleOpenGroupsDialog = async (contact: Contact) => {
    setGroupsContact(contact);
    setOpenGroupsDialog(true);
    setLoadingMemberships(true);
    const memberOf: string[] = [];
    for (const group of groups) {
      try {
        const members = await apiFetch<Contact[]>(`/outreach/groups/${group.id}/members`, { accessToken });
        if (members.some((m) => m.id === contact.id)) {
          memberOf.push(group.id);
        }
      } catch (err) {
        console.error('Failed to fetch group members for ' + group.name, err);
      }
    }
    setContactGroupMemberships(memberOf);
    setLoadingMemberships(false);
  };

  const handleToggleGroupMembership = (groupId: string) => {
    setContactGroupMemberships((prev) =>
      prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId],
    );
  };

  const handleSaveGroupMemberships = async () => {
    if (!groupsContact) return;
    try {
      for (const group of groups) {
        const isChecked = contactGroupMemberships.includes(group.id);
        const members = await apiFetch<Contact[]>(`/outreach/groups/${group.id}/members`, { accessToken });
        const isCurrentlyMember = members.some((m) => m.id === groupsContact.id);

        if (isChecked && !isCurrentlyMember) {
          await apiFetch(`/outreach/groups/${group.id}/members`, {
            method: 'POST',
            accessToken,
            body: JSON.stringify({ contactId: groupsContact.id }),
          });
        } else if (!isChecked && isCurrentlyMember) {
          await apiFetch(`/outreach/groups/${group.id}/members/${groupsContact.id}`, {
            method: 'DELETE',
            accessToken,
          });
        }
      }
      setOpenGroupsDialog(false);
      setSeverity('success');
      setMessage('Group memberships updated successfully.');
      if (selectedGroupId) {
        const members = await apiFetch<Contact[]>(`/outreach/groups/${selectedGroupId}/members`, { accessToken });
        setGroupMemberIds(members.map((m) => m.id));
      }
    } catch (err: any) {
      setSeverity('error');
      setMessage(err.message || 'Failed to update group memberships');
    }
  };

  const filteredContacts = selectedGroupId
    ? contacts.filter((c) => groupMemberIds.includes(c.id))
    : contacts;

  const columns = [
    {
      id: 'name',
      label: 'Name',
      render: (row: Contact) => (
        <Stack>
          <Typography sx={{ fontWeight: 700 }}>{row.name}</Typography>
          <Typography variant="caption" color="text.secondary">
            {row.email} {row.phone ? `• ${row.phone}` : ''}
          </Typography>
        </Stack>
      ),
    },
    {
      id: 'organization',
      label: 'Organization & Role',
      render: (row: Contact) => (
        <Typography variant="body2">
          {row.role ? `${row.role}` : ''}
          {row.organization ? ` at ${row.organization}` : ''}
          {!row.role && !row.organization ? '—' : ''}
        </Typography>
      ),
    },
    {
      id: 'tags',
      label: 'Tags',
      render: (row: Contact) => (
        <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap' }}>
          {row.tags.map((t) => (
            <Chip key={t} label={t} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
          ))}
          {row.tags.length === 0 ? '—' : null}
        </Stack>
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      align: 'right' as const,
      render: (row: Contact) => (
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
          <IconButton
            size="small"
            onClick={() => {
              setActiveContact(row);
              setTagsString(row.tags?.join(', ') || '');
              setOpenContactDialog(true);
            }}
          >
            <Edit fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            color="info"
            title="View Outreach Timeline"
            onClick={async () => {
              setTimelineContact(row);
              setOpenTimeline(true);
              setLoadingTimeline(true);
              try {
                const data = await apiFetch<any>(
                  `/outreach/contacts/${row.id}/insights`, { accessToken },
                );
                setTimelineData(data);
              } catch (err) {
                console.error('Failed to load insights', err);
                setTimelineData([] as any);
              } finally {
                setLoadingTimeline(false);
              }
            }}
          >
            <Timeline fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            color="primary"
            onClick={() => handleOpenGroupsDialog(row)}
            title="Manage Groups"
          >
            <Group fontSize="small" />
          </IconButton>
          <IconButton size="small" color="error" onClick={() => handleDeleteContact(row.id)}>
            <Delete fontSize="small" />
          </IconButton>
        </Stack>
      ),
    },
  ];

  return (
    <Stack spacing={3}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Stack>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Contacts
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage your network, candidates, recruiters, and customize lists for campaign targeting.
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<UploadFile />}
            onClick={() => setOpenImportDialog(true)}
          >
            Import CSV
          </Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => {
              setActiveContact({ name: '', email: '', organization: '', role: '', tags: [], linkedin: '', phone: '' });
              setTagsString('');
              setOpenContactDialog(true);
            }}
          >
            Add Contact
          </Button>
        </Stack>
      </Stack>

      {message && (
        <Alert severity={severity} onClose={() => setMessage(null)}>
          {message}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* Left sidebar: Groups list */}
        <Grid size={{ xs: 12, md: 3 }}>
          <Paper variant="outlined" sx={{ borderRadius: 3, p: 2 }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Groups
              </Typography>
              <IconButton size="small" onClick={() => setOpenGroupDialog(true)}>
                <GroupAdd fontSize="small" />
              </IconButton>
            </Stack>
            <List>
              <ListItemButton
                selected={selectedGroupId === null}
                onClick={() => setSelectedGroupId(null)}
                sx={{ borderRadius: 2 }}
              >
                <ListItemText primary="All Contacts" />
              </ListItemButton>
              {groups.map((group) => (
                <ListItemButton
                  key={group.id}
                  selected={selectedGroupId === group.id}
                  onClick={() => setSelectedGroupId(group.id)}
                  sx={{ borderRadius: 2 }}
                >
                  <ListItemText primary={group.name} secondary={group.description} />
                </ListItemButton>
              ))}
            </List>
          </Paper>
        </Grid>

        {/* Right Area: Contacts list Table */}
        <Grid size={{ xs: 12, md: 9 }}>
          <CommonTable columns={columns} rows={filteredContacts} />
        </Grid>
      </Grid>

      {/* Contact Form Dialog */}
      <Dialog open={openContactDialog} onClose={() => setOpenContactDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {activeContact?.id ? 'Edit Contact' : 'Create Contact'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Full Name"
              fullWidth
              value={activeContact?.name || ''}
              onChange={(e) => setActiveContact({ ...activeContact, name: e.target.value })}
            />
            <TextField
              label="Email Address"
              fullWidth
              value={activeContact?.email || ''}
              onChange={(e) => setActiveContact({ ...activeContact, email: e.target.value })}
            />
            <TextField
              label="Organization / Company"
              fullWidth
              value={activeContact?.organization || ''}
              onChange={(e) => setActiveContact({ ...activeContact, organization: e.target.value })}
            />
            <TextField
              label="Role / Title"
              fullWidth
              value={activeContact?.role || ''}
              onChange={(e) => setActiveContact({ ...activeContact, role: e.target.value })}
            />
            <TextField
              label="LinkedIn URL"
              fullWidth
              value={activeContact?.linkedin || ''}
              onChange={(e) => setActiveContact({ ...activeContact, linkedin: e.target.value })}
            />
            <TextField
              label="Phone Number"
              fullWidth
              value={activeContact?.phone || ''}
              onChange={(e) => setActiveContact({ ...activeContact, phone: e.target.value })}
            />
            <TextField
              label="Tags (Comma separated)"
              fullWidth
              value={tagsString}
              onChange={(e) => setTagsString(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setOpenContactDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveContact}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Group Create Dialog */}
      <Dialog open={openGroupDialog} onClose={() => setOpenGroupDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Create Contact Group</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Group Name" fullWidth value={groupName} onChange={(e) => setGroupName(e.target.value)} />
            <TextField
              label="Description (Optional)"
              fullWidth
              multiline
              rows={2}
              value={groupDesc}
              onChange={(e) => setGroupDesc(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setOpenGroupDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreateGroup}>
            Create
          </Button>
        </DialogActions>
      </Dialog>

      {/* Import CSV Dialog */}
      <Dialog open={openImportDialog} onClose={() => setOpenImportDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Import Contacts from CSV</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Paste comma-separated values (CSV) below. The first row must contain headers (e.g. <code>name,email,role,company,tags</code>).
            </Typography>
            <TextField
              placeholder="name,email,role,company&#10;John Doe,john@example.com,Recruiter,Google"
              fullWidth
              multiline
              rows={8}
              value={csvPaste}
              onChange={(e) => setCsvPaste(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setOpenImportDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleImportCsv} disabled={!csvPaste}>
            Import
          </Button>
        </DialogActions>
      </Dialog>
      {/* Manage Groups Dialog */}
      <Dialog open={openGroupsDialog} onClose={() => setOpenGroupsDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          Manage Groups for {groupsContact?.name}
        </DialogTitle>
        <DialogContent>
          {loadingMemberships ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
              Loading group memberships...
            </Typography>
          ) : (
            <Stack spacing={1} sx={{ mt: 1 }}>
              {groups.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No contact groups created yet. Go back and create a group first.
                </Typography>
              ) : (
                groups.map((group) => (
                  <FormControlLabel
                    key={group.id}
                    control={
                      <Checkbox
                        checked={contactGroupMemberships.includes(group.id)}
                        onChange={() => handleToggleGroupMembership(group.id)}
                      />
                    }
                    label={group.name}
                  />
                ))
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setOpenGroupsDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveGroupMemberships} disabled={loadingMemberships}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Contact Insights Dialog */}
      <Dialog
        open={openTimeline}
        onClose={() => setOpenTimeline(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 4, overflow: 'hidden' } }}
      >
        <DialogTitle sx={{ bgcolor: '#311b92', color: '#ffffff', fontWeight: 800, px: 3, py: 2.5 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
              Candidate Insights
            </Typography>
            <Timeline />
          </Stack>
        </DialogTitle>
        <DialogContent sx={{ p: 3, bgcolor: '#f7f8fb' }}>
          {loadingTimeline ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 8 }}>
              <CircularProgress color="secondary" />
            </Box>
          ) : (
            <Stack spacing={3}>
              {/* Profile Card */}
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: '#ffffff' }}>
                <Stack spacing={1}>
                  <Typography variant="h5" sx={{ fontWeight: 850, color: '#311b92' }}>
                    {timelineContact?.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {timelineContact?.role ? `${timelineContact.role} at ` : ''}
                    {timelineContact?.organization || 'Independent'}
                  </Typography>
                  <Divider sx={{ my: 1 }} />
                  <Grid container spacing={1}>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary" display="block">Email</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{timelineContact?.email}</Typography>
                    </Grid>
                    {timelineContact?.phone && (
                      <Grid item xs={12} sm={6}>
                        <Typography variant="caption" color="text.secondary" display="block">Phone</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{timelineContact.phone}</Typography>
                      </Grid>
                    )}
                    {timelineContact?.linkedin && (
                      <Grid item xs={12}>
                        <Typography variant="caption" color="text.secondary" display="block">LinkedIn Profile</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: '#0077b5', wordBreak: 'break-all' }}>
                          {timelineContact.linkedin}
                        </Typography>
                      </Grid>
                    )}
                  </Grid>
                </Stack>
              </Paper>

              {/* Suggestions */}
              {timelineData && (timelineData as any).suggestedNextActions && (timelineData as any).suggestedNextActions.length > 0 && (
                <Stack spacing={1}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#311b92' }}>
                    Suggested Actions
                  </Typography>
                  <Stack spacing={1}>
                    {(timelineData as any).suggestedNextActions.map((act: string, idx: number) => (
                      <Paper
                        key={idx}
                        variant="outlined"
                        sx={{
                          p: 1.5,
                          borderRadius: 2,
                          bgcolor: '#ede7f6',
                          borderLeft: '4px solid #673ab7',
                          display: 'flex',
                          alignItems: 'center',
                        }}
                      >
                        <Typography variant="body2" sx={{ fontWeight: 700, color: '#311b92' }}>
                          • {act}
                        </Typography>
                      </Paper>
                    ))}
                  </Stack>
                </Stack>
              )}

              {/* Interaction Timeline */}
              <Stack spacing={1.5}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#311b92' }}>
                  Outreach Activity Timeline
                </Typography>
                
                {!(timelineData && (timelineData as any).timeline && (timelineData as any).timeline.length > 0) ? (
                  <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', borderRadius: 3, bgcolor: '#ffffff' }}>
                    <Typography variant="body2" color="text.secondary">
                      No outreach campaigns or follow-ups sent to this contact yet.
                    </Typography>
                  </Paper>
                ) : (
                  <Stack spacing={2}>
                    {(timelineData as any).timeline.map((event: any, idx: number) => {
                      let color = 'primary.main';
                      if (event.type === 'reply') color = 'success.main';
                      if (event.type === 'fail') color = 'error.main';

                      return (
                        <Paper
                          key={event.id || idx}
                          variant="outlined"
                          sx={{
                            p: 2,
                            borderRadius: 3,
                            bgcolor: '#ffffff',
                            position: 'relative',
                            borderLeft: `5px solid ${color}`,
                          }}
                        >
                          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <Stack spacing={0.5}>
                              <Typography variant="subtitle2" sx={{ fontWeight: 800, color }}>
                                {event.title}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Subject: {event.description}
                              </Typography>
                            </Stack>
                            <Typography variant="caption" color="text.disabled">
                              {new Date(event.timestamp).toLocaleDateString()}
                            </Typography>
                          </Stack>
                        </Paper>
                      );
                    })}
                  </Stack>
                )}
              </Stack>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, bgcolor: '#f7f8fb' }}>
          <Button variant="contained" onClick={() => setOpenTimeline(false)} sx={{ bgcolor: '#311b92', '&:hover': { bgcolor: '#1a237e' } }}>
            Close Insights
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
