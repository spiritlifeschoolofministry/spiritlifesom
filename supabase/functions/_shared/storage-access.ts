/**
 * Who may list, download and upload which files in the R2 bucket.
 *
 * Until December 2026 r2-storage checked only that the caller was signed in.
 * Any student could list every file, fetch a signed link to any of them — other
 * students' webcam snapshots and audio, receipts, assignments — and upload to
 * any path, which overwrote course materials or their own proctoring snapshots
 * as easily as it created a new file. Delete and byte reads were already
 * staff-only.
 *
 * This is the rule, kept pure so it is tested (`src/test/storage-access.test.ts`).
 * Two checks need the database, so they come back as a `check` for the edge
 * function to settle: whether an exam attempt is the student's own and still in
 * progress, and whether the student belongs to a project.
 */

export type StorageAction = "list" | "download" | "upload";

export interface Caller {
  /** 'service' for a server-to-server call with the service role key. */
  role: "service" | "admin" | "teacher" | string | null;
  userId: string;
  /** The caller's students.id, where they are a student. */
  studentId: string | null;
}

export type Decision =
  | { allow: true; noOverwrite?: boolean }
  | { allow: false; reason: string }
  | { check: "attempt_in_progress"; attemptId: string; noOverwrite: true }
  | { check: "project_member"; projectId: string };

const STAFF = new Set(["service", "admin", "teacher"]);

/** A key no legitimate caller sends: traversal, absolute, empty segments. */
export const badPath = (path: string): boolean =>
  !path || path.startsWith("/") || path.includes("..") || path.includes("//") || path.includes("\\");

const deny = (reason: string): Decision => ({ allow: false, reason });

export const decide = (action: StorageAction, path: string, caller: Caller): Decision => {
  if (STAFF.has(String(caller.role))) return { allow: true };
  if (action === "list") return deny("Only staff may list files.");
  if (badPath(path)) return deny("That is not a valid file path.");

  const [top, owner, sub] = path.split("/");

  // Proctoring: a student may add snapshots and audio to their own sitting
  // while it is in progress, never read any back, and never replace one.
  if (top === "proctoring" || top === "proctoring-audio") {
    if (action !== "upload") return deny("Only staff may open proctoring recordings.");
    if (!owner || !sub) return deny("That is not a valid recording path.");
    return { check: "attempt_in_progress", attemptId: owner, noOverwrite: true };
  }

  // Course materials, profile pictures and faculty photos are public anyway
  // (served from the public media domain); students may read, not write them,
  // apart from their own picture.
  if (top === "materials" || top === "faculty") {
    return action === "download" ? { allow: true } : deny("Only staff may upload here.");
  }
  if (top === "avatars") {
    if (action === "download") return { allow: true };
    // `avatars/<userId>/<file>` from the profile page, `avatars/<userId>.<ext>` at registration.
    const own = owner === caller.userId || (path.split("/").length === 2 && owner?.startsWith(`${caller.userId}.`));
    return own ? { allow: true } : deny("You may only upload your own picture.");
  }

  // Keyed by the signed-in user's own id.
  if (top === "receipts") {
    return owner === caller.userId ? { allow: true } : deny("That receipt is not yours.");
  }

  // Keyed by the caller's student id.
  if (top === "assignments") {
    return caller.studentId && owner === caller.studentId ? { allow: true } : deny("That submission is not yours.");
  }

  if (top === "projects") {
    if (owner === "archive") {
      return action === "download" ? { allow: true } : deny("Only staff may add to the project archive.");
    }
    if (!caller.studentId) return deny("Only students have project files.");
    // Their own folder; or, to read a group member's draft, membership of that project.
    if (owner === caller.studentId) return { allow: true };
    if (action === "download" && sub) return { check: "project_member", projectId: sub };
    return deny("That project file is not yours.");
  }

  return deny("Only staff may use that location.");
};
