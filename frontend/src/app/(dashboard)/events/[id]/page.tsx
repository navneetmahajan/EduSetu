'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Pencil, Trash2, CalendarDays } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useEvent, useDeleteEvent } from '@/hooks/useEvents';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { EventAudience } from '@/lib/api/events';

// ─── Constants ────────────────────────────────────────────────────────────────

const AUDIENCE_LABELS: Record<EventAudience, string> = {
  EVERYONE: 'Everyone',
  ALL_STUDENTS: 'All Students',
  ALL_TEACHERS: 'All Teachers',
  ALL_PARENTS: 'All Parents',
  SPECIFIC_CLASS: 'Specific Class',
  SPECIFIC_SECTION: 'Specific Section',
};

const AUDIENCE_COLORS: Record<EventAudience, string> = {
  EVERYONE: 'bg-green-100 text-green-700',
  ALL_STUDENTS: 'bg-blue-100 text-blue-700',
  ALL_TEACHERS: 'bg-purple-100 text-purple-700',
  ALL_PARENTS: 'bg-orange-100 text-orange-700',
  SPECIFIC_CLASS: 'bg-teal-100 text-teal-700',
  SPECIFIC_SECTION: 'bg-cyan-100 text-cyan-700',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr?: string) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="text-sm text-foreground">
        {value ?? <span className="text-muted-foreground">—</span>}
      </dd>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function EventDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { can } = usePermission();

  const eventId = Number(params.id);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const { data: event, isLoading } = useEvent(eventId);
  const deleteEvent = useDeleteEvent();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <CalendarDays className="mb-4 size-12 text-muted-foreground/40" />
        <h2 className="text-lg font-semibold">Event not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This event may have been deleted or does not exist.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/events')}>
          Back to Events
        </Button>
      </div>
    );
  }

  const audienceLabel = AUDIENCE_LABELS[event.audience] ?? event.audience;
  const audienceColor = AUDIENCE_COLORS[event.audience] ?? 'bg-muted text-muted-foreground';

  const timeDisplay = event.is_all_day
    ? 'All Day'
    : event.start_time && event.end_time
      ? `${event.start_time} – ${event.end_time}`
      : event.start_time ?? '—';

  const creatorName = event.creator
    ? `${event.creator.first_name} ${event.creator.last_name}`
    : '—';

  return (
    <div className="space-y-6">
      <PageHeader
        title={event.title}
        breadcrumbs={[
          { label: 'Events', href: '/events' },
          { label: event.title },
        ]}
      />

      {/* Event Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Event Details</CardTitle>
            <div className="flex items-center gap-2">
              {can(PERMISSIONS.EVENT_UPDATE) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/events?edit=${eventId}`)}
                >
                  <Pencil className="mr-1.5 size-3.5" />
                  Edit
                </Button>
              )}
              {can(PERMISSIONS.EVENT_DELETE) && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowDeleteDialog(true)}
                >
                  <Trash2 className="mr-1.5 size-3.5" />
                  Delete
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <dl className="grid grid-cols-2 gap-6 sm:grid-cols-3">
            <InfoRow label="Title" value={event.title} />
            <InfoRow label="Date" value={formatDate(event.event_date)} />
            <InfoRow
              label="Time"
              value={
                event.is_all_day ? (
                  <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                    All Day
                  </span>
                ) : (
                  timeDisplay
                )
              }
            />
            <InfoRow
              label="Audience"
              value={
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${audienceColor}`}
                >
                  {audienceLabel}
                </span>
              }
            />
            {event.classroom && (
              <InfoRow
                label="Classroom"
                value={
                  <Badge variant="outline" className="font-mono text-xs">
                    {event.classroom.name} – {event.classroom.section}
                  </Badge>
                }
              />
            )}
            <InfoRow label="Created By" value={creatorName} />
            <InfoRow label="Created On" value={formatDate(event.created_at)} />
          </dl>

          {event.description && (
            <div className="mt-6 border-t pt-4">
              <dt className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Description
              </dt>
              <dd className="text-sm text-foreground whitespace-pre-line">{event.description}</dd>
            </div>
          )}

          {event.is_deleted && (
            <div className="mt-4 rounded-lg bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
              This event has been deleted and is no longer active.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Event"
        description={`Are you sure you want to delete "${event.title}"? This action cannot be undone.`}
        confirmLabel="Delete Event"
        variant="destructive"
        isLoading={deleteEvent.isPending}
        onConfirm={() => {
          deleteEvent.mutate(eventId, {
            onSuccess: () => router.push('/events'),
          });
        }}
      />
    </div>
  );
}
