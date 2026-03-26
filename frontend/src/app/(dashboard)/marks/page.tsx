'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Save, Users } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormSelect } from '@/components/molecules/FormSelect';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAllExams } from '@/hooks/useExams';
import { useBulkMarks } from '@/hooks/useMarks';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { useStudents } from '@/hooks/useStudents';
import { useSubjects } from '@/hooks/useSubjects';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { Student } from '@/types/models';

// ─── Types ────────────────────────────────────────────────────────────────────

interface MarksEntry {
  total_marks: string;
  marks_obtained: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function calcPercentage(marks_obtained: string, total_marks: string): string {
  const obt = parseFloat(marks_obtained);
  const tot = parseFloat(total_marks);
  if (!tot || isNaN(obt) || isNaN(tot) || tot === 0) return '—';
  return `${((obt / tot) * 100).toFixed(1)}%`;
}

function getPercentageColor(pct: string): string {
  if (pct === '—') return 'text-muted-foreground';
  const val = parseFloat(pct);
  if (val >= 75) return 'text-green-600 font-semibold';
  if (val >= 50) return 'text-yellow-600 font-semibold';
  return 'text-red-600 font-semibold';
}

// ─── Student row ──────────────────────────────────────────────────────────────

interface StudentMarksRowProps {
  index: number;
  student: Student;
  entry: MarksEntry;
  onChange: (studentId: number, field: 'total_marks' | 'marks_obtained', value: string) => void;
}

function StudentMarksRow({ index, student, entry, onChange }: StudentMarksRowProps) {
  const pct = calcPercentage(entry.marks_obtained, entry.total_marks);
  const pctColor = getPercentageColor(pct);

  return (
    <tr className="border-b transition-colors hover:bg-muted/20">
      <td className="w-10 px-4 py-2.5 text-center text-sm text-muted-foreground">{index + 1}</td>

      <td className="px-4 py-2.5">
        <span className="font-medium text-sm">
          {student.first_name} {student.last_name}
        </span>
        {student.admission_number && (
          <span className="ml-2 font-mono text-xs text-muted-foreground">
            #{student.admission_number}
          </span>
        )}
      </td>

      <td className="px-4 py-2.5">
        <input
          type="number"
          min={0}
          value={entry.total_marks}
          onChange={(e) => onChange(student.id, 'total_marks', e.target.value)}
          placeholder="100"
          className="w-24 rounded border border-input bg-transparent px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        />
      </td>

      <td className="px-4 py-2.5">
        <input
          type="number"
          min={0}
          value={entry.marks_obtained}
          onChange={(e) => onChange(student.id, 'marks_obtained', e.target.value)}
          placeholder="0"
          className="w-24 rounded border border-input bg-transparent px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        />
      </td>

      <td className={`px-4 py-2.5 text-sm ${pctColor}`}>{pct}</td>
    </tr>
  );
}

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function MarksGridSkeleton() {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="w-10 px-4 py-2.5 text-left font-medium text-muted-foreground">#</th>
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Student</th>
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Total Marks</th>
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Marks Obtained</th>
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Percentage</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 8 }).map((_, i) => (
            <tr key={i} className="border-b">
              <td className="px-4 py-3"><Skeleton className="h-4 w-6" /></td>
              <td className="px-4 py-3"><Skeleton className="h-4 w-40" /></td>
              <td className="px-4 py-3"><Skeleton className="h-7 w-24" /></td>
              <td className="px-4 py-3"><Skeleton className="h-7 w-24" /></td>
              <td className="px-4 py-3"><Skeleton className="h-4 w-16" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MarksEntryPage() {
  const { can } = usePermission();
  const canEnter = can(PERMISSIONS.MARKS_CREATE);

  // Control state
  const [examId, setExamId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [bulkTotal, setBulkTotal] = useState('');

  // Marks state: Record<studentId, MarksEntry>
  const [entries, setEntries] = useState<Record<number, MarksEntry>>({});

  // Data fetching
  const { data: examsData } = useAllExams();
  const { data: classroomsData } = useAllClassrooms();
  const { data: subjectsData } = useSubjects(
    classroomId ? { class_id: Number(classroomId), limit: 200 } : {},
  );
  const { data: studentsData, isLoading: studentsLoading } = useStudents(
    classroomId ? { classroom_id: Number(classroomId), limit: 200 } : {},
  );
  const bulkMarks = useBulkMarks();

  // Derived options
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const examsRaw = examsData as any;
  const examsList = Array.isArray(examsData) ? examsData : examsRaw?.data ?? [];
  const examOptions = examsList.map((e: { id: number; name: string; exam_type: string }) => ({
    value: String(e.id),
    label: `${e.name} (${e.exam_type.replace('_', ' ')})`,
  }));

  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  const subjectOptions = (subjectsData?.data ?? []).map(
    (s: { id: number; subject_catalog?: { name: string; code?: string } }) => ({
      value: String(s.id),
      label: s.subject_catalog?.name ?? `Subject #${s.id}`,
    }),
  );

  const students: Student[] = studentsData?.data ?? [];

  // Reset entries when students load
  useEffect(() => {
    if (students.length === 0) {
      setEntries({});
      return;
    }
    const initial: Record<number, MarksEntry> = {};
    students.forEach((s) => {
      initial[s.id] = { total_marks: '', marks_obtained: '' };
    });
    setEntries(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentsData, classroomId]);

  // Reset subject when classroom changes
  useEffect(() => {
    setSubjectId('');
  }, [classroomId]);

  const handleEntryChange = useCallback(
    (studentId: number, field: 'total_marks' | 'marks_obtained', value: string) => {
      setEntries((prev) => ({
        ...prev,
        [studentId]: { ...prev[studentId], [field]: value },
      }));
    },
    [],
  );

  function applyBulkTotal() {
    if (!bulkTotal) return;
    setEntries((prev) => {
      const updated = { ...prev };
      Object.keys(updated).forEach((key) => {
        const id = Number(key);
        updated[id] = { ...updated[id], total_marks: bulkTotal };
      });
      return updated;
    });
  }

  function handleSave() {
    if (!examId || !subjectId || students.length === 0) return;

    const validEntries = students
      .filter((s) => {
        const e = entries[s.id];
        return e && e.total_marks && e.marks_obtained;
      })
      .map((s) => ({
        student_id: s.id,
        total_marks: parseFloat(entries[s.id].total_marks),
        marks_obtained: parseFloat(entries[s.id].marks_obtained),
      }));

    if (validEntries.length === 0) return;

    bulkMarks.mutate({
      exam_id: Number(examId),
      subject_id: Number(subjectId),
      entries: validEntries,
    });
  }

  const filledCount = useMemo(
    () =>
      Object.values(entries).filter((e) => e.total_marks !== '' && e.marks_obtained !== '')
        .length,
    [entries],
  );

  const allSelected = !!examId && !!subjectId && !!classroomId;
  const showGrid = allSelected && !studentsLoading && students.length > 0;
  const showEmpty = allSelected && !studentsLoading && students.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enter Marks"
        description="Record student marks by exam, subject and classroom."
        breadcrumbs={[{ label: 'Marks', href: '/marks/records' }, { label: 'Enter Marks' }]}
      />

      {/* Controls bar */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[200px]">
              <FormSelect
                label="Exam"
                name="exam"
                value={examId}
                onChange={setExamId}
                options={examOptions}
                placeholder="Select exam..."
              />
            </div>
            <div className="min-w-[200px]">
              <FormSelect
                label="Classroom"
                name="classroom"
                value={classroomId}
                onChange={setClassroomId}
                options={classroomOptions}
                placeholder="Select classroom..."
              />
            </div>
            <div className="min-w-[200px]">
              <FormSelect
                label="Subject"
                name="subject"
                value={subjectId}
                onChange={setSubjectId}
                options={subjectOptions}
                placeholder={classroomId ? 'Select subject...' : 'Select classroom first'}
                disabled={!classroomId}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Permission guard */}
      {!canEnter && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            You do not have permission to enter marks.
          </CardContent>
        </Card>
      )}

      {/* Marks grid */}
      {canEnter && allSelected && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Marks Entry</CardTitle>
                {showGrid && (
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {filledCount} of {students.length} students filled
                  </p>
                )}
              </div>

              {/* Bulk total control */}
              {showGrid && (
                <div className="flex items-end gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">
                      Set Total Marks for All
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={0}
                        value={bulkTotal}
                        onChange={(e) => setBulkTotal(e.target.value)}
                        placeholder="e.g. 100"
                        className="w-24 rounded border border-input bg-transparent px-2 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      />
                      <Button variant="outline" size="sm" onClick={applyBulkTotal}>
                        Apply
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </CardHeader>

          <CardContent className="pt-0">
            {studentsLoading ? (
              <MarksGridSkeleton />
            ) : showEmpty ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                <Users className="mx-auto mb-3 size-8 opacity-40" />
                No students found in this classroom.
              </div>
            ) : showGrid ? (
              <>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="w-10 px-4 py-2.5 text-center font-medium text-muted-foreground">
                          #
                        </th>
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                          Student
                        </th>
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                          Total Marks
                        </th>
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                          Marks Obtained
                        </th>
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                          Percentage
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((student, i) => (
                        <StudentMarksRow
                          key={student.id}
                          index={i}
                          student={student}
                          entry={
                            entries[student.id] ?? { total_marks: '', marks_obtained: '' }
                          }
                          onChange={handleEntryChange}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Save footer */}
                <div className="mt-4 flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    Only rows with both Total and Obtained filled will be saved.
                  </p>
                  <Button
                    onClick={handleSave}
                    disabled={bulkMarks.isPending || filledCount === 0}
                  >
                    <Save className="mr-1.5 size-4" />
                    {bulkMarks.isPending
                      ? 'Saving...'
                      : `Save ${filledCount > 0 ? `(${filledCount})` : ''}`}
                  </Button>
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>
      )}

      {/* Prompt when controls not selected */}
      {canEnter && !allSelected && (
        <div className="rounded-lg border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          Select an exam, classroom, and subject above to begin entering marks.
        </div>
      )}
    </div>
  );
}
