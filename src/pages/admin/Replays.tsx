import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { AdminPageHeader } from "@/components/redesign/admin/primitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { deleteSeraphmediaReplay } from "@/lib/live-control";
import { deleteReplay, fetchAllReplays, renameReplay } from "@/lib/live-replays";
import type { LiveReplay } from "@/lib/seraphmedia";

const KEY = ["seraphmedia", "replays"];

const formatDate = (date: string | null) =>
  date
    ? new Date(date).toLocaleString("en-GB", {
        day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
      })
    : null;

/** The replays students see on their Live page, with a way to rename or delete them. */
const AdminReplays = () => {
  const client = useQueryClient();
  const [target, setTarget] = useState<LiveReplay | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [renaming, setRenaming] = useState<LiveReplay | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: replays = [], isPending, isError, isFetching, refetch } = useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => fetchAllReplays(signal),
    retry: 1,
  });

  const remove = async () => {
    if (!target) return;
    setDeleting(true);
    try {
      await deleteReplay(target);
      client.setQueryData<LiveReplay[]>(KEY, (list) => list?.filter((r) => r.id !== target.id));
      setTarget(null);
      // Already gone for students, so a refusal here is a note, not a failure.
      try {
        await deleteSeraphmediaReplay(target.id);
        toast.success("Replay deleted from the portal and Seraphmedia");
      } catch (error) {
        console.error("Delete replay on Seraphmedia error:", error);
        toast.warning("Deleted from the portal, but not from Seraphmedia. Delete it there too, or it goes by itself 3 days after the broadcast.");
      }
    } catch (error) {
      console.error("Delete replay error:", error);
      toast.error("Could not delete the replay. Try again.");
    } finally {
      setDeleting(false);
    }
  };

  const rename = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!renaming || saving) return;
    setSaving(true);
    try {
      await renameReplay(renaming, name.trim());
      await client.invalidateQueries({ queryKey: KEY });
      toast.success("Name saved");
      setRenaming(null);
    } catch (error) {
      console.error("Rename replay error:", error);
      toast.error("Could not save the name. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        section="Reach"
        title="Live Replays"
        description="Recordings of live broadcasts, as students see them on their Live page."
      />
      {isPending ? (
        <Skeleton className="h-28 rounded-xl" />
      ) : isError ? (
        <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          <p>Replays couldn't load.</p>
          <Button variant="outline" className="mt-3" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? "Trying…" : "Try again"}
          </Button>
        </div>
      ) : replays.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          No replays. They appear here after a broadcast.
        </p>
      ) : (
        <ul className="grid gap-3" aria-label="Replays">
          {replays.map((r) => (
            <li key={r.id} className="space-y-3 rounded-xl border border-border bg-card p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-foreground [overflow-wrap:anywhere]">{r.title}</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {[formatDate(r.started_at), r.duration].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="outline"
                    className="h-11 gap-2"
                    onClick={() => {
                      setName(r.title);
                      setRenaming(r);
                    }}
                    aria-label={`Rename replay: ${r.title}`}
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" /> Rename
                  </Button>
                  <Button
                    variant="outline"
                    className="h-11 gap-2 text-destructive hover:text-destructive dark:text-red-300 dark:hover:text-red-300"
                    onClick={() => setTarget(r)}
                    aria-label={`Delete replay: ${r.title}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
                  </Button>
                </div>
              </div>
              <audio src={r.audio_url ?? undefined} controls preload="none" aria-label={`Replay: ${r.title}`} className="h-10 w-full" />
            </li>
          ))}
        </ul>
      )}
      <Dialog open={renaming !== null} onOpenChange={(open) => !open && !saving && setRenaming(null)}>
        <DialogContent>
          <form onSubmit={rename} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Rename replay</DialogTitle>
              <DialogDescription>Students see this name. Leave it empty to go back to the broadcast's own title.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="replay-name">Name</Label>
              <Input id="replay-name" value={name} maxLength={150} autoComplete="off" onChange={(e) => setName(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenaming(null)} disabled={saving}>Cancel</Button>
              <Button type="submit" disabled={saving} className="gap-2">
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Save name
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        title="Delete this replay?"
        description={
          <>
            <p className="font-semibold text-foreground">{target?.title}</p>
            <p>It is deleted for good from the portal and from Seraphmedia, with that broadcast's chat. You can't undo this.</p>
            <p>Someone with a direct link to the file may still hear it for up to 6 hours.</p>
          </>
        }
        confirmLabel="Delete replay"
        variant="destructive"
        loading={deleting}
        onConfirm={remove}
      />
    </div>
  );
};

export default AdminReplays;
