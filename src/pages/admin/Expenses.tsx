import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PageSkeleton } from '@/components/portal/PageSkeleton';
import { AdminPageHeader, KpiTile, Panel } from '@/components/redesign/admin/primitives';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

type Expense = Tables<'expenses'>;
type Cohort = Tables<'cohorts'>;

/** Sentinel for expenses tied to no cohort (rent, utilities, repairs). */
const GENERAL = 'general';

const CATEGORIES = [
  'Facilitators / honorarium',
  'Venue / rent',
  'Materials & printing',
  'Feeding / refreshments',
  'Transport',
  'Utilities & data',
  'Equipment',
  'Graduation',
  'Other',
];

const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`;

interface FormState {
  id?: string;
  cohort_id: string;
  category: string;
  amount: string;
  spent_on: string;
  description: string;
}

const emptyForm = (cohort: string): FormState => ({
  cohort_id: cohort === 'all' ? '' : cohort,
  category: '',
  amount: '',
  spent_on: new Date().toISOString().slice(0, 10),
  description: '',
});

const AdminExpenses = () => {
  const [loading, setLoading] = useState(true);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  // Income per cohort id (GENERAL for fees with no cohort), from fees.amount_paid —
  // the same source as "Collected" on the Fees page.
  const [income, setIncome] = useState<Record<string, number>>({});
  const [filterCohort, setFilterCohort] = useState('all');
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  const load = async () => {
    const [{ data: c }, { data: e, error: eErr }, { data: f }] = await Promise.all([
      supabase.from('cohorts').select('*').order('start_date', { ascending: false }),
      supabase.from('expenses').select('*').order('spent_on', { ascending: false }),
      supabase.from('fees').select('cohort_id, amount_paid, waived'),
    ]);
    if (eErr) toast.error('Could not load expenses');
    setCohorts(c ?? []);
    setExpenses(e ?? []);
    const totals: Record<string, number> = {};
    for (const row of f ?? []) {
      if (row.waived) continue;
      const key = row.cohort_id ?? GENERAL;
      totals[key] = (totals[key] ?? 0) + Number(row.amount_paid || 0);
    }
    setIncome(totals);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const cohortName = (id: string | null) =>
    id ? cohorts.find((c) => c.id === id)?.name ?? 'Unknown cohort' : 'General (no cohort)';

  const visible = useMemo(
    () => expenses.filter((e) => filterCohort === 'all' || (e.cohort_id ?? GENERAL) === filterCohort),
    [expenses, filterCohort],
  );

  const kpis = useMemo(() => {
    const spent = visible.reduce((s, e) => s + Number(e.amount), 0);
    const collected = filterCohort === 'all'
      ? Object.values(income).reduce((s, n) => s + n, 0)
      : income[filterCohort] ?? 0;
    return { spent, collected, net: collected - spent };
  }, [visible, income, filterCohort]);

  /** One row per cohort (plus General when used): collected, spent, net. */
  const perCohort = useMemo(() => {
    const spentBy: Record<string, number> = {};
    for (const e of expenses) {
      const k = e.cohort_id ?? GENERAL;
      spentBy[k] = (spentBy[k] ?? 0) + Number(e.amount);
    }
    const rows = cohorts.map((c) => ({ id: c.id, name: c.name, collected: income[c.id] ?? 0, spent: spentBy[c.id] ?? 0 }));
    if (spentBy[GENERAL] || income[GENERAL]) {
      rows.push({ id: GENERAL, name: 'General (no cohort)', collected: income[GENERAL] ?? 0, spent: spentBy[GENERAL] ?? 0 });
    }
    return rows.filter((r) => r.collected || r.spent);
  }, [cohorts, expenses, income]);

  const byCategory = useMemo(() => {
    const m: Record<string, number> = {};
    for (const e of visible) m[e.category] = (m[e.category] ?? 0) + Number(e.amount);
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [visible]);

  const save = async () => {
    if (!form) return;
    const amount = Number(form.amount);
    if (!form.cohort_id) return toast.error('Choose a cohort, or General');
    if (!form.category) return toast.error('Choose a category');
    if (!(amount > 0)) return toast.error('Enter an amount above zero');
    setSaving(true);
    const payload = {
      cohort_id: form.cohort_id === GENERAL ? null : form.cohort_id,
      category: form.category,
      amount,
      spent_on: form.spent_on,
      description: form.description.trim() || null,
    };
    const { error } = form.id
      ? await supabase.from('expenses').update(payload).eq('id', form.id)
      : await supabase.from('expenses').insert(payload);
    setSaving(false);
    if (error) return toast.error(`Could not save: ${error.message}`);
    toast.success(form.id ? 'Expense updated' : 'Expense recorded');
    setForm(null);
    load();
  };

  const remove = async () => {
    if (!deleteTarget) return;
    const { error } = await supabase.from('expenses').delete().eq('id', deleteTarget.id);
    setDeleteTarget(null);
    if (error) {
      toast.error(`Could not delete: ${error.message}`);
      return;
    }
    toast.success('Expense deleted');
    load();
  };

  if (loading) return <PageSkeleton />;

  const scope = filterCohort === 'all' ? undefined : `in ${cohortName(filterCohort === GENERAL ? null : filterCohort)}`;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        section="Money"
        title="Expenses"
        description="What the school spends, per cohort, set against fees collected."
        actions={
          <Button onClick={() => setForm(emptyForm(filterCohort))} className="gap-2">
            <Plus className="h-4 w-4" /> Record expense
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <Select value={filterCohort} onValueChange={setFilterCohort}>
          <SelectTrigger aria-label="Filter by cohort" className="h-10 w-full sm:w-[240px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All cohorts</SelectItem>
            {cohorts.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            <SelectItem value={GENERAL}>General (no cohort)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <KpiTile label="Collected" value={naira(kpis.collected)} note={scope ?? 'All cohorts'} />
        <KpiTile label="Spent" value={naira(kpis.spent)} note={`${visible.length} expense${visible.length === 1 ? '' : 's'}${scope ? ` ${scope}` : ''}`} />
        <KpiTile
          label={kpis.net >= 0 ? 'Surplus' : 'Deficit'}
          value={naira(Math.abs(kpis.net))}
          tone={kpis.net >= 0 ? 'good' : 'bad'}
          note={kpis.collected > 0 ? `Spent ${Math.round((kpis.spent / kpis.collected) * 100)}% of income` : 'No income recorded'}
        />
      </div>

      {filterCohort === 'all' && perCohort.length > 0 && (
        <Panel title="By cohort">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cohort</TableHead>
                  <TableHead className="text-right">Collected</TableHead>
                  <TableHead className="text-right">Spent</TableHead>
                  <TableHead className="text-right">Net</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {perCohort.map((r) => {
                  const net = r.collected - r.spent;
                  return (
                    <TableRow key={r.id} className="cursor-pointer" onClick={() => setFilterCohort(r.id)}>
                      <TableCell className="font-medium">{r.name}</TableCell>
                      <TableCell className="text-right tabular-nums">{naira(r.collected)}</TableCell>
                      <TableCell className="text-right tabular-nums">{naira(r.spent)}</TableCell>
                      <TableCell className={`text-right tabular-nums font-semibold ${net < 0 ? 'text-destructive' : ''}`}>
                        {net < 0 ? '−' : ''}{naira(Math.abs(net))}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </Panel>
      )}

      {byCategory.length > 0 && (
        <Panel title="By category">
          <ul className="space-y-2">
            {byCategory.map(([cat, amt]) => (
              <li key={cat} className="flex items-center gap-3 text-sm">
                <span className="w-44 shrink-0 truncate">{cat}</span>
                <div className="h-2 flex-1 rounded bg-muted">
                  <div className="h-2 rounded bg-primary" style={{ width: `${(amt / kpis.spent) * 100}%` }} />
                </div>
                <span className="w-28 text-right tabular-nums">{naira(amt)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Expenses">
        {visible.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No expenses recorded{scope ? ` ${scope}` : ''} yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="hidden md:table-cell">Cohort</TableHead>
                  <TableHead className="hidden lg:table-cell">Note</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="w-20" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="whitespace-nowrap">{new Date(e.spent_on).toLocaleDateString()}</TableCell>
                    <TableCell>{e.category}</TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">{cohortName(e.cohort_id)}</TableCell>
                    <TableCell className="hidden lg:table-cell max-w-xs truncate text-muted-foreground">{e.description}</TableCell>
                    <TableCell className="text-right tabular-nums">{naira(Number(e.amount))}</TableCell>
                    <TableCell className="text-right">
                      <Button size="icon" variant="ghost" aria-label="Edit expense" onClick={() => setForm({
                        id: e.id,
                        cohort_id: e.cohort_id ?? GENERAL,
                        category: e.category,
                        amount: String(e.amount),
                        spent_on: e.spent_on,
                        description: e.description ?? '',
                      })}><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" aria-label="Delete expense" onClick={() => setDeleteTarget(e)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Panel>

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{form?.id ? 'Edit expense' : 'Record expense'}</DialogTitle>
            <DialogDescription>Charge it to the cohort it was spent on, or General if it served the whole school.</DialogDescription>
          </DialogHeader>
          {form && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Cohort</Label>
                <Select value={form.cohort_id} onValueChange={(v) => setForm({ ...form, cohort_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Select cohort" /></SelectTrigger>
                  <SelectContent>
                    {cohorts.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    <SelectItem value={GENERAL}>General (no cohort)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                  <SelectContent>
                    {[...new Set([...CATEGORIES, form.category].filter(Boolean))].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="exp-amount">Amount (₦)</Label>
                  <Input id="exp-amount" type="number" min="0" step="0.01" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exp-date">Date</Label>
                  <Input id="exp-date" type="date" value={form.spent_on} onChange={(e) => setForm({ ...form, spent_on: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="exp-note">Note (optional)</Label>
                <Textarea id="exp-note" rows={2} placeholder="e.g. Lecturer honorarium, week 3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setForm(null)}>Cancel</Button>
                <Button onClick={save} disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete this expense?"
        description={deleteTarget ? `${deleteTarget.category} — ${naira(Number(deleteTarget.amount))}. This cannot be undone.` : ''}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={remove}
      />
    </div>
  );
};

export default AdminExpenses;
