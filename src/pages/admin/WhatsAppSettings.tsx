import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertTriangle, Loader2, MessageCircle, MessageSquare, Save, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';

/**
 * The switches for the WhatsApp alerts.
 *
 * Every one of these used to be an Edge Function environment variable, which
 * meant silencing a noisy alert, or changing who receives them, needed a
 * developer. They belong to whoever runs the school.
 */

type Settings = {
  enabled: boolean;
  admin_jids: string[];
  official_group_jid: string | null;
  alert_payment_receipt: boolean;
  alert_admissions_digest: boolean;
  alert_exam_integrity: boolean;
  alert_device_conflict: boolean;
  alert_exam_close_digest: boolean;
  alert_grading_backlog: boolean;
  alert_revenue_digest: boolean;
  alert_ops_check: boolean;
  mirror_announcements: boolean;
  alert_exam_published: boolean;
  alert_exam_starting_soon: boolean;
  alert_material_uploaded: boolean;
  notify_payment_verified: boolean;
  notify_payment_rejected: boolean;
  notify_assignment_graded: boolean;
  notify_results_released: boolean;
  notify_admission_decision: boolean;
  notify_certificate_issued: boolean;
  notify_number_fix: boolean;
  alert_event_reminder: boolean;
  alert_live_started: boolean;
  alert_assignment_published: boolean;
  alert_exam_missed: boolean;
  alert_certificate_revoked: boolean;
  notify_profile_incomplete: boolean;
  alert_email_failures: boolean;
  alert_audit_retention: boolean;
  audit_retention_months: number;
  inbound_enabled: boolean;
  inbound_replies_per_hour: number;
  handover_enabled: boolean;
  handover_hours: number;
  handover_streak_trigger: number;
  grading_backlog_days: number;
  quota_warn_percent: number;
  exam_reminder_minutes: number;
  message_signature: string;
};

/** Grouped by who receives them, because that is the distinction that matters:
 *  the first list goes to a handful of named admins and may name a student, the
 *  second goes to a group of seventy-seven and never may. */
const DIRECT_ALERTS: { key: keyof Settings; label: string; help: string }[] = [
  { key: 'alert_payment_receipt', label: 'New payment receipt', help: 'When a student submits a receipt awaiting review.' },
  { key: 'alert_admissions_digest', label: 'Admissions digest', help: 'Daily, 07:00 — applications, name changes and learning-mode changes waiting on a decision.' },
  { key: 'alert_exam_integrity', label: 'Exam stopped for proctoring', help: 'When a sitting is auto-submitted for tab switching or leaving fullscreen.' },
  { key: 'alert_device_conflict', label: 'Exam blocked — another device', help: 'When a student is locked out of a paper already open elsewhere.' },
  { key: 'alert_exam_close_digest', label: 'Exam close digest', help: 'Daily, 20:00 — how the papers that closed today ended.' },
  { key: 'alert_grading_backlog', label: 'Results not released', help: 'Mondays, 07:30 — papers sat but never given back to students.' },
  { key: 'alert_revenue_digest', label: 'Fees digest', help: 'Mondays, 08:00 — collected, outstanding and anything that does not reconcile.' },
  { key: 'alert_ops_check', label: 'Storage and system check', help: 'Daily, 06:00 — only when a quota is filling up or AI calls are failing.' },
  { key: 'alert_exam_missed', label: 'Did not sit', help: 'After an exam closes, who has no attempt on record — worth checking whether they were blocked rather than absent.' },
  { key: 'alert_certificate_revoked', label: 'Certificate revoked', help: 'When a certificate already in circulation is marked invalid.' },
  { key: 'alert_email_failures', label: 'Email failures', help: 'Daily. Emails that did not send — the student simply never hears otherwise.' },
  { key: 'alert_audit_retention', label: 'Audit log retention', help: 'Monthly. Counts rows past the retention age. Never deletes anything.' },
];

const GROUP_ALERTS: { key: keyof Settings; label: string; help: string }[] = [
  { key: 'mirror_announcements', label: 'Mirror announcements', help: 'Post announcements ticked for WhatsApp to the official group.' },
  { key: 'alert_exam_published', label: 'Exam published', help: 'Tell the group when a new exam opens.' },
  { key: 'alert_exam_starting_soon', label: 'Exam starting soon', help: 'Remind the group before an exam begins.' },
  { key: 'alert_material_uploaded', label: 'New course material', help: 'A batch upload is announced once, not once per file.' },
  { key: 'alert_assignment_published', label: 'New assignment', help: 'Announced with its due date. Batched like materials.' },
  { key: 'alert_event_reminder', label: 'Event reminder', help: 'The evening before, so there is still an evening left to plan around it.' },
  { key: 'alert_live_started', label: 'We\'re live', help: 'When the school goes on air on Seraphmedia. Broadcasts titled "Test" are never announced.' },
];

const STUDENT_ALERTS: { key: keyof Settings; label: string; help: string }[] = [
  { key: 'notify_payment_rejected', label: 'Payment not accepted', help: 'Tells the student why, so they can resubmit. Without it the reason sits in the portal unread and the money stays stuck.' },
  { key: 'notify_payment_verified', label: 'Payment confirmed', help: 'Confirms the amount and what is still outstanding on that fee.' },
  { key: 'notify_assignment_graded', label: 'Assignment graded', help: 'Score and feedback. A regrade sends again.' },
  { key: 'notify_results_released', label: 'Exam result released', help: 'Only when results are released, not when they are scored.' },
  { key: 'notify_admission_decision', label: 'Admission decision', help: 'Approved or not. A rejection is kept brief and carries no reason.' },
  { key: 'notify_certificate_issued', label: 'Certificate issued', help: 'Serial number and the verification link.' },
  { key: 'notify_profile_incomplete', label: 'Unfinished profile', help: 'Weekly. Students who never finished signing up, asked at most once a fortnight.' },
  { key: 'notify_number_fix', label: 'Ask about unusable numbers', help: 'Weekly. Where a profile lists two numbers, asks the student which to use; where none can be read, tells the admins instead.' },
];

type Coverage = { total: number; reachable: number; optedOut: number };

export default function WhatsAppSettings() {
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [jidText, setJidText] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('whatsapp_settings')
      .select('*')
      .eq('id', true)
      .maybeSingle();
    if (error) {
      toast.error('Could not load WhatsApp settings');
    } else if (data) {
      setSettings(data as unknown as Settings);
      setJidText((data.admin_jids ?? []).join('\n'));
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  // How many students can actually be reached, counted live. A switch that
  // claims to message students is worth little without the number of students
  // it would reach -- and an unreadable phone number fails silently, so this is
  // the only place it becomes visible.
  useEffect(() => {
    void (async () => {
      const { data } = await supabase
        .from('students')
        .select('profile:profiles!inner(whatsapp_jid, whatsapp_opted_out_at)')
        .eq('is_staff_preview', false);
      if (!data) return;
      const rows = data as unknown as {
        profile: { whatsapp_jid: string | null; whatsapp_opted_out_at: string | null } | null;
      }[];
      setCoverage({
        total: rows.length,
        reachable: rows.filter((r) => r.profile?.whatsapp_jid && !r.profile.whatsapp_opted_out_at).length,
        optedOut: rows.filter((r) => r.profile?.whatsapp_opted_out_at).length,
      });
    })();
  }, []);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setSettings((s) => (s ? { ...s, [key]: value } : s));

  const onSave = async () => {
    if (!settings) return;
    // One number per line, pasted however the person had them. A missing
    // @s.whatsapp.net is the most likely mistake, so it is added rather than
    // rejected -- and a plain 0803... is turned into its international form,
    // because WhatsApp will not match the local one.
    const jids = jidText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((raw) => {
        if (raw.includes('@')) return raw;
        const digits = raw.replace(/[^\d]/g, '');
        const international = digits.startsWith('0') ? `234${digits.slice(1)}` : digits;
        return `${international}@s.whatsapp.net`;
      });

    setSaving(true);
    const { error } = await supabase
      .from('whatsapp_settings')
      .update({ ...settings, admin_jids: jids } as never)
      .eq('id', true);
    setSaving(false);

    if (error) {
      toast.error(`Could not save: ${error.message}`);
      return;
    }
    toast.success('WhatsApp settings saved');
    setJidText(jids.join('\n'));
    set('admin_jids', jids);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!settings) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>No settings row</AlertTitle>
        <AlertDescription>The whatsapp_settings row is missing. Re-run the migration.</AlertDescription>
      </Alert>
    );
  }

  const rowFor = (item: { key: keyof Settings; label: string; help: string }) => (
    <div key={String(item.key)} className="flex items-start justify-between gap-4 py-3 border-b last:border-0">
      <div className="space-y-0.5">
        <Label htmlFor={String(item.key)} className="cursor-pointer">{item.label}</Label>
        <p className="text-xs text-muted-foreground">{item.help}</p>
      </div>
      <Switch
        id={String(item.key)}
        checked={Boolean(settings[item.key])}
        onCheckedChange={(v) => set(item.key, v as never)}
        disabled={!settings.enabled}
      />
    </div>
  );

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold flex items-center gap-2">
          <MessageCircle className="h-6 w-6" /> WhatsApp Alerts
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          What the school sends over WhatsApp, and who receives it.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Master switch</CardTitle>
          <CardDescription>
            Off means nothing is sent at all, whatever the individual switches say.
            The one way to stop everything without unpicking eleven toggles.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Label htmlFor="enabled" className="cursor-pointer">WhatsApp alerts enabled</Label>
              <Badge variant={settings.enabled ? 'default' : 'secondary'}>
                {settings.enabled ? 'On' : 'Off'}
              </Badge>
            </div>
            <Switch id="enabled" checked={settings.enabled} onCheckedChange={(v) => set('enabled', v)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Who receives admin alerts</CardTitle>
          <CardDescription>
            One number per line. A local number like 08066317437 is converted to its
            international form automatically. These alerts can name a student, so keep
            this list to people who should see that.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <textarea
            value={jidText}
            onChange={(e) => setJidText(e.target.value)}
            rows={3}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono"
            placeholder="08066317437"
          />
          <div className="space-y-1">
            <Label htmlFor="group">Official group</Label>
            <Input
              id="group"
              value={settings.official_group_jid ?? ''}
              onChange={(e) => set('official_group_jid', e.target.value)}
              className="font-mono text-sm"
              placeholder="1203634...@g.us"
            />
            <p className="text-xs text-muted-foreground flex items-start gap-1.5 pt-1">
              <Users className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              Group messages never carry one student&rsquo;s details &mdash; a balance, a
              score or a rejected receipt is refused if addressed to a group.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Alerts to admins</CardTitle>
          <CardDescription>Sent privately to the numbers above.</CardDescription>
        </CardHeader>
        <CardContent className="py-0">{DIRECT_ALERTS.map(rowFor)}</CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Posts to the group</CardTitle>
          <CardDescription>Seen by everyone in the official group.</CardDescription>
        </CardHeader>
        <CardContent className="py-0">{GROUP_ALERTS.map(rowFor)}</CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Messages to students</CardTitle>
          <CardDescription>
            Sent privately to each student&rsquo;s own number.
            {coverage && (
              <span className="block mt-1.5 text-foreground">
                {coverage.reachable} of {coverage.total} students reachable
                {coverage.optedOut > 0 && ` · ${coverage.optedOut} opted out`}
                {coverage.total - coverage.reachable - coverage.optedOut > 0 &&
                  ` · ${coverage.total - coverage.reachable - coverage.optedOut} with an unusable number`}
              </span>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="py-0">{STUDENT_ALERTS.map(rowFor)}</CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Replying to messages</CardTitle>
          <CardDescription>
            Whether the number answers people who write to it. It can explain what
            it is, verify a certificate, and stop or resume updates &mdash; nothing
            about anyone&rsquo;s results or fees. Incoming messages are recorded either
            way, so turning this off does not make the school deaf.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="inbound" className="cursor-pointer">Answer incoming messages</Label>
            <Switch
              id="inbound"
              checked={settings.inbound_enabled}
              onCheckedChange={(v) => set('inbound_enabled', v)}
              disabled={!settings.enabled}
            />
          </div>
          <div className="space-y-1 max-w-xs">
            <Label htmlFor="rate">Replies per number, per hour</Label>
            <Input id="rate" type="number" min={1} max={200}
              value={settings.inbound_replies_per_hour}
              onChange={(e) => set('inbound_replies_per_hour', Number(e.target.value))} />
          </div>
          <div className="flex items-center justify-between border-t pt-4">
            <div className="space-y-0.5 pr-4">
              <Label htmlFor="handover" className="cursor-pointer">Hand over to a person</Label>
              <p className="text-xs text-muted-foreground">
                When someone asks for a person &mdash; or the assistant fails to answer
                several times running &mdash; it stops replying to that number and tells
                the admins, so nobody is answered by a machine and a colleague at once.
              </p>
            </div>
            <Switch
              id="handover"
              checked={settings.handover_enabled}
              onCheckedChange={(v) => set('handover_enabled', v)}
              disabled={!settings.enabled || !settings.inbound_enabled}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="hohours">Stay quiet for (hours)</Label>
              <Input id="hohours" type="number" min={1} max={168}
                value={settings.handover_hours}
                onChange={(e) => set('handover_hours', Number(e.target.value))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="hostreak">Hand over after N failed answers</Label>
              <Input id="hostreak" type="number" min={2} max={10}
                value={settings.handover_streak_trigger}
                onChange={(e) => set('handover_streak_trigger', Number(e.target.value))} />
            </div>
          </div>
          <div className="pt-1">
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/whatsapp/log">
                <MessageSquare className="h-4 w-4 mr-2" /> See what people have asked
              </Link>
            </Button>
            <p className="text-xs text-muted-foreground mt-2">
              Both halves of every conversation, including the replies an AI wrote.
              Worth reading for the first few weeks.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Signature</CardTitle>
          <CardDescription>
            Added to the end of every message the system sends. A message from the
            school&rsquo;s number looks the same whether a person or the system wrote
            it, and nobody reads the replies.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <textarea
            value={settings.message_signature ?? ''}
            onChange={(e) => set('message_signature', e.target.value)}
            rows={2}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <p className="text-xs text-muted-foreground mt-2">
            Underscores make text italic in WhatsApp. Leave blank to send nothing.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Thresholds</CardTitle>
          <CardDescription>When a digest decides something is worth saying.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="backlog">Unreleased after (days)</Label>
            <Input id="backlog" type="number" min={1} max={60}
              value={settings.grading_backlog_days}
              onChange={(e) => set('grading_backlog_days', Number(e.target.value))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="quota">Warn at quota (%)</Label>
            <Input id="quota" type="number" min={10} max={99}
              value={settings.quota_warn_percent}
              onChange={(e) => set('quota_warn_percent', Number(e.target.value))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="audit">Audit retention (months)</Label>
            <Input id="audit" type="number" min={1} max={120}
              value={settings.audit_retention_months}
              onChange={(e) => set('audit_retention_months', Number(e.target.value))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="reminder">Exam reminder (minutes)</Label>
            <Input id="reminder" type="number" min={5} max={1440}
              value={settings.exam_reminder_minutes}
              onChange={(e) => set('exam_reminder_minutes', Number(e.target.value))} />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={onSave} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          {saving ? 'Saving...' : 'Save settings'}
        </Button>
      </div>
    </div>
  );
}
