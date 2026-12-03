import { describe, expect, it } from 'vitest';
import { badPath, decide, type Caller } from '../../supabase/functions/_shared/storage-access';

const student: Caller = { role: 'student', userId: 'u1', studentId: 's1' };
const admin: Caller = { role: 'admin', userId: 'a1', studentId: null };
const service: Caller = { role: 'service', userId: 'service', studentId: null };
const allowed = (d: ReturnType<typeof decide>) => 'allow' in d && d.allow;

describe('storage access', () => {
  it('lets staff and the server do anything', () => {
    for (const c of [admin, service]) {
      expect(allowed(decide('list', '', c))).toBe(true);
      expect(allowed(decide('download', 'proctoring/x/1.jpg', c))).toBe(true);
      expect(allowed(decide('upload', 'materials/c/notes.pdf', c))).toBe(true);
    }
  });

  it('never lets a student list the bucket or open recordings', () => {
    expect(allowed(decide('list', '', student))).toBe(false);
    expect(allowed(decide('download', 'proctoring/att/1.jpg', student))).toBe(false);
    expect(allowed(decide('download', 'proctoring-audio/att/1.webm', student))).toBe(false);
  });

  it('sends a recording upload to the attempt check, never overwriting', () => {
    expect(decide('upload', 'proctoring/att1/123.jpg', student)).toEqual({ check: 'attempt_in_progress', attemptId: 'att1', noOverwrite: true });
    expect(decide('upload', 'proctoring-audio/att1/123.webm', student)).toMatchObject({ check: 'attempt_in_progress', noOverwrite: true });
    expect(allowed(decide('upload', 'proctoring/att1', student))).toBe(false);
  });

  it('keeps students to their own receipts, pictures, assignments and projects', () => {
    expect(allowed(decide('upload', 'receipts/u1/1-r.jpg', student))).toBe(true);
    expect(allowed(decide('download', 'receipts/u2/1-r.jpg', student))).toBe(false);
    expect(allowed(decide('upload', 'avatars/u1/1_me.jpg', student))).toBe(true);
    expect(allowed(decide('upload', 'avatars/u1.png', student))).toBe(true);
    expect(allowed(decide('upload', 'avatars/u2/1_me.jpg', student))).toBe(false);
    expect(allowed(decide('upload', 'assignments/s1/a/1_x.pdf', student))).toBe(true);
    expect(allowed(decide('download', 'assignments/s2/a/1_x.pdf', student))).toBe(false);
    expect(allowed(decide('upload', 'projects/s1/p1/1_d.pdf', student))).toBe(true);
    expect(allowed(decide('upload', 'projects/s2/p1/1_d.pdf', student))).toBe(false);
    expect(decide('download', 'projects/s2/p1/1_d.pdf', student)).toEqual({ check: 'project_member', projectId: 'p1' });
  });

  it('lets students read but not write materials, the archive and faculty photos', () => {
    expect(allowed(decide('download', 'materials/c/notes.pdf', student))).toBe(true);
    expect(allowed(decide('upload', 'materials/c/notes.pdf', student))).toBe(false);
    expect(allowed(decide('download', 'projects/archive/1_old.pdf', student))).toBe(true);
    expect(allowed(decide('upload', 'projects/archive/1_old.pdf', student))).toBe(false);
    expect(allowed(decide('upload', 'faculty/1.jpg', student))).toBe(false);
  });

  it('refuses traversal and unknown locations', () => {
    expect(badPath('receipts/u1/../u2/x.jpg')).toBe(true);
    expect(allowed(decide('download', 'receipts/u1/../../proctoring/a/1.jpg', student))).toBe(false);
    expect(allowed(decide('upload', 'anything/else.txt', student))).toBe(false);
  });
});
