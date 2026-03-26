'use client';

import { Users, GraduationCap, School, CalendarCheck } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { StatCard } from '@/components/molecules/StatCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl font-bold text-es-neutral-900">
          Welcome back, {user?.name?.split(' ')[0] ?? 'User'}
        </h1>
        <p className="mt-1 text-sm text-es-neutral-500">
          Here&apos;s what&apos;s happening at your school today
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Students"
          value="--"
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Total Teachers"
          value="--"
          icon={<GraduationCap className="h-5 w-5" />}
        />
        <StatCard
          label="Classrooms"
          value="--"
          icon={<School className="h-5 w-5" />}
        />
        <StatCard
          label="Today's Attendance"
          value="--"
          icon={<CalendarCheck className="h-5 w-5" />}
        />
      </div>

      {/* Quick Info Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Notices</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-es-neutral-500">No recent notices</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upcoming Events</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-es-neutral-500">No upcoming events</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
