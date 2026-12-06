"use client";

import * as React from "react";
import {
  AlertTriangle,
  Ban,
  CalendarPlus,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ClearanceStatus,
  CollegeRecord,
  createClearanceEventApi,
  deleteClearanceEventApi,
  DirectoryUser,
  EventClearanceStatus,
  EventRosterItem,
  EventRosterResponse,
  fetchEventClearanceRosterApi,
  HubClearance,
  HubClearanceEvent,
  HubOrganization,
  resolveEffectiveClearance,
  setStudentEventClearanceApi,
  upsertClearanceApi,
} from "@/lib/auth-api";

interface ClearancesTabProps {
  currentUserId: string;
  clearances: HubClearance[];
  clearanceEvents: HubClearanceEvent[];
  organizations: HubOrganization[];
  colleges: CollegeRecord[];
  directoryUsers: DirectoryUser[];
  isStaff: boolean;
  realtimeTick?: number;
  onRefresh: () => Promise<void>;
}

export function ClearancesTab({
  currentUserId,
  clearances,
  clearanceEvents,
  organizations,
  colleges,
  directoryUsers,
  isStaff,
  realtimeTick = 0,
  onRefresh,
}: ClearancesTabProps) {
  // Event Creation State (Admin/Officer)
  const [eventOrgId, setEventOrgId] = React.useState(
    organizations[0]?.id || ""
  );
  const [eventTitle, setEventTitle] = React.useState("");
  const [eventDate, setEventDate] = React.useState("");
  const [eventSemester, setEventSemester] = React.useState(
    "1st Semester AY 2026-2027"
  );
  const [eventDefaultStatus, setEventDefaultStatus] =
    React.useState<EventClearanceStatus>("CLEARED");
  const [eventDescription, setEventDescription] = React.useState("");
  const [creatingEvent, setCreatingEvent] = React.useState(false);
  const [deletingEventId, setDeletingEventId] = React.useState<string | null>(
    null
  );

  // Per-Event Student Roster State (Admin/Officer)
  const [selectedEventId, setSelectedEventId] = React.useState<string>(
    clearanceEvents[0]?.id || ""
  );
  const [rosterProgram, setRosterProgram] = React.useState<string>("ALL");
  const [rosterYear, setRosterYear] = React.useState<string>("ALL");
  const [rosterStatus, setRosterStatus] = React.useState<string>("ALL");
  const [rosterSearchInput, setRosterSearchInput] = React.useState<string>("");
  const [debouncedRosterSearch, setDebouncedRosterSearch] =
    React.useState<string>("");
  const [rosterPage, setRosterPage] = React.useState<number>(1);
  const [rosterData, setRosterData] =
    React.useState<EventRosterResponse | null>(null);
  const [rosterLoading, setRosterLoading] = React.useState<boolean>(false);
  const [rosterRefreshTick, setRosterRefreshTick] = React.useState<number>(0);
  const [actionRemarks, setActionRemarks] = React.useState<string>("");
  const [updatingStudentNo, setUpdatingStudentNo] = React.useState<
    string | null
  >(null);

  // Overall College Clearance State (Admin/Officer)
  const [userId, setUserId] = React.useState(directoryUsers[0]?.id || "");
  const [semester, setSemester] = React.useState("1st Semester AY 2026-2027");
  const [status, setStatus] = React.useState<ClearanceStatus>("CLEARED");
  const [saving, setSaving] = React.useState(false);
  const [updatingId, setUpdatingId] = React.useState<string | null>(null);

  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!eventOrgId && organizations[0]?.id) {
      setEventOrgId(organizations[0].id);
    }
  }, [organizations, eventOrgId]);

  React.useEffect(() => {
    if (
      clearanceEvents.length > 0 &&
      (!selectedEventId ||
        !clearanceEvents.some((ev) => ev.id === selectedEventId))
    ) {
      setSelectedEventId(clearanceEvents[0].id);
      setRosterPage(1);
    } else if (clearanceEvents.length === 0) {
      setSelectedEventId("");
    }
  }, [clearanceEvents, selectedEventId]);

  React.useEffect(() => {
    if (!userId && directoryUsers[0]?.id) {
      setUserId(directoryUsers[0].id);
    }
  }, [directoryUsers, userId]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedRosterSearch(rosterSearchInput);
      setRosterPage(1);
    }, 220);
    return () => clearTimeout(timer);
  }, [rosterSearchInput]);

  React.useEffect(() => {
    if (!isStaff || !selectedEventId) {
      setRosterData(null);
      return;
    }
    let mounted = true;
    setRosterLoading(true);
    fetchEventClearanceRosterApi(selectedEventId, {
      program: rosterProgram,
      year: rosterYear,
      status: rosterStatus,
      search: debouncedRosterSearch,
      page: rosterPage,
      limit: 20,
    })
      .then((res) => {
        if (mounted) setRosterData(res);
      })
      .catch(() => {
        if (mounted) setRosterData(null);
      })
      .finally(() => {
        if (mounted) setRosterLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [
    isStaff,
    selectedEventId,
    rosterProgram,
    rosterYear,
    rosterStatus,
    debouncedRosterSearch,
    rosterPage,
    rosterRefreshTick,
    realtimeTick,
  ]);

  const myLatestClearance = clearances.find((c) => c.user_id === currentUserId);
  const myBlockedEvents = clearanceEvents.filter(
    (ev) => ev.myStatus === "BLOCKED"
  );
  const myClearedEvents = clearanceEvents.filter(
    (ev) => ev.myStatus === "CLEARED"
  );
  const myStanding = resolveEffectiveClearance({
    recordStatus: myLatestClearance?.status,
    blockedEventsCount: myBlockedEvents.length,
    totalEventsCount: clearanceEvents.length,
  });
  const isOverallBlocked = myStanding === "BLOCKED";
  const isOverallCleared = myStanding === "CLEARED";

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!eventTitle.trim() || !eventOrgId) return;
    setError(null);
    setFeedback(null);
    setCreatingEvent(true);
    try {
      const created = (await createClearanceEventApi({
        organizationId: eventOrgId,
        title: eventTitle.trim(),
        description: eventDescription.trim() || undefined,
        eventDate: eventDate || undefined,
        semester: eventSemester.trim(),
        defaultStatus: eventDefaultStatus,
      })) as { id?: string };
      setEventTitle("");
      setEventDescription("");
      setEventDate("");
      setFeedback("New clearance event added. You can now mark students as CLEARED or BLOCKED.");
      await onRefresh();
      if (created?.id) {
        setSelectedEventId(created.id);
        setRosterPage(1);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create clearance event."
      );
    } finally {
      setCreatingEvent(false);
    }
  }

  async function handleDeleteEvent(ev: HubClearanceEvent) {
    setError(null);
    setFeedback(null);
    setDeletingEventId(ev.id);
    try {
      await deleteClearanceEventApi(ev.id);
      setFeedback(`Removed event "${ev.title}" from active clearance checks.`);
      await onRefresh();
      setRosterRefreshTick((t) => t + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to remove clearance event."
      );
    } finally {
      setDeletingEventId(null);
    }
  }

  async function handleSetStudentEventStatus(
    student: EventRosterItem,
    nextStatus: EventClearanceStatus
  ) {
    if (!selectedEventId) return;
    setError(null);
    setFeedback(null);
    setUpdatingStudentNo(student.studentNo);
    try {
      await setStudentEventClearanceApi(selectedEventId, {
        userId: student.userId || undefined,
        studentNo: student.studentNo,
        status: nextStatus,
        remarks:
          actionRemarks.trim() ||
          (nextStatus === "CLEARED"
            ? "Cleared by council officer."
            : student.remarks || "Blocked — incomplete event requirement."),
      });
      setFeedback(
        `${student.fullName} (${student.studentNo}) marked as ${nextStatus} for "${
          rosterData?.event.title || "selected event"
        }".`
      );
      setRosterRefreshTick((t) => t + 1);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to update student event status."
      );
    } finally {
      setUpdatingStudentNo(null);
    }
  }

  async function handleIssueClearance(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      await upsertClearanceApi({
        userId,
        collegeId: colleges[0]?.id,
        semester,
        status,
      });
      setFeedback("College clearance record updated in clearances table.");
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update clearance."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatus(
    record: HubClearance,
    nextStatus: ClearanceStatus
  ) {
    setError(null);
    setFeedback(null);
    setUpdatingId(record.id);
    try {
      await upsertClearanceApi({
        userId: record.user_id,
        collegeId: record.college_id,
        semester: record.semester,
        status: nextStatus,
      });
      setFeedback(
        `Updated ${record.student?.fullName || "student"} clearance to ${nextStatus}.`
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setUpdatingId(null);
    }
  }

  const selectedEvent = clearanceEvents.find(
    (ev) => ev.id === selectedEventId
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl text-ccis-ink">
            Event &amp; College Clearances
          </h2>
          <p className="font-headline text-sm text-ccis-espresso/85">
            Track whether students are <span className="font-semibold">CLEARED</span> or{" "}
            <span className="font-semibold">BLOCKED</span> across admin-designated CCIS events and semesterly clearances.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/30 bg-emerald-500/10 px-2.5 py-0.5 font-subtext text-[10px] font-medium uppercase tracking-wider text-emerald-900">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600" />
            Live Sync
          </span>
          <Badge variant="default">{clearanceEvents.length} Active Events</Badge>
          <Badge variant="cream">{clearances.length} Signed Records</Badge>
        </div>
      </div>

      {(feedback || error) && (
        <div
          className={`rounded-lg border px-4 py-2.5 font-subtext text-xs ${
            error
              ? "border-red-500/50 bg-red-500/10 text-red-900"
              : "border-ccis-ink/20 bg-ccis-primary/40 text-ccis-ink"
          }`}
        >
          {error || feedback}
        </div>
      )}

      {/* Personal Clearance Summary Banner */}
      <Card
        className={`border-ccis-ink/20 ${
          isOverallBlocked
            ? "bg-gradient-to-r from-red-500/15 via-ccis-orange/15 to-ccis-paper"
            : "bg-gradient-to-r from-ccis-primary/65 via-ccis-cream/75 to-ccis-paper"
        }`}
      >
        <CardHeader className="pb-2">
          <CardDescription>YOUR CURRENT CLEARANCE STANDING</CardDescription>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <CardTitle className="font-display text-3xl">
              {myLatestClearance
                ? `${myLatestClearance.college?.code || "CCIS"} • ${myLatestClearance.semester}`
                : "CCIS • 1st Semester AY 2026-2027"}
            </CardTitle>

            {isOverallBlocked ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-600/40 bg-red-600 px-3.5 py-1 font-subtext text-xs font-semibold uppercase tracking-wider text-white shadow-sm">
                <Ban className="h-3.5 w-3.5" />
                {myBlockedEvents.length > 0
                  ? `BLOCKED (${myBlockedEvents.length} Event${
                      myBlockedEvents.length > 1 ? "s" : ""
                    })`
                  : "BLOCKED / HOLD"}
              </span>
            ) : isOverallCleared ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700/30 bg-emerald-600 px-3.5 py-1 font-subtext text-xs font-semibold uppercase tracking-wider text-white shadow-sm">
                <CheckCircle2 className="h-3.5 w-3.5" />
                CLEARED
              </span>
            ) : (
              <Badge variant="cream" className="px-3 py-1 text-xs">
                <Clock className="mr-1.5 h-3.5 w-3.5" />
                PENDING
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 font-subtext text-xs text-ccis-espresso">
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-600/25 bg-emerald-500/10 px-2.5 py-1 text-emerald-900">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              {myClearedEvents.length} Cleared Event
              {myClearedEvents.length === 1 ? "" : "s"}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 ${
                myBlockedEvents.length > 0
                  ? "border-red-600/30 bg-red-500/10 font-medium text-red-900"
                  : "border-ccis-ink/15 bg-white/70 text-ccis-espresso"
              }`}
            >
              <Ban
                className={`h-3.5 w-3.5 ${
                  myBlockedEvents.length > 0
                    ? "text-red-600"
                    : "text-ccis-espresso/60"
                }`}
              />
              {myBlockedEvents.length} Blocked Event
              {myBlockedEvents.length === 1 ? "" : "s"}
            </span>
            {myLatestClearance && (
              <span className="text-ccis-espresso/80">
                • Last updated by {myLatestClearance.issuedByName} on{" "}
                {new Date(myLatestClearance.issued_at).toLocaleDateString()}
              </span>
            )}
          </div>

          {myBlockedEvents.length > 0 && (
            <p className="font-subtext text-xs font-medium text-red-800">
              Action Required: Your clearance is currently blocked due to{" "}
              {myBlockedEvents.map((e) => `"${e.title}"`).join(", ")}. Review
              the event details below to settle requirements with your council
              officer.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Specific Events Clearance Breakdown (Visible to Students & Officers) */}
      <Card className="bg-ccis-paper">
        <CardHeader className="pb-3">
          <CardDescription>SPECIFIC EVENT CLEARANCE BREAKDOWN</CardDescription>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarRange className="h-4 w-4 text-ccis-orange" />
            Your Status by Official Event
          </CardTitle>
        </CardHeader>
        <CardContent>
          {clearanceEvents.length === 0 ? (
            <p className="rounded-lg border border-dashed border-ccis-ink/20 bg-ccis-cream/30 p-6 text-center font-headline text-xs text-ccis-espresso/80">
              No specific clearance events have been posted by the admin for
              this term yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {clearanceEvents.map((ev) => {
                const isBlocked = ev.myStatus === "BLOCKED";
                return (
                  <div
                    key={ev.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                      isBlocked
                        ? "border-red-500/45 bg-red-500/5"
                        : "border-emerald-600/30 bg-emerald-500/5"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="cream" className="text-[10px]">
                              {ev.organization?.name || "CCISLSG"}
                            </Badge>
                            {ev.event_date && (
                              <span className="font-subtext text-[11px] text-ccis-espresso/75">
                                {new Date(ev.event_date).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                          <h3 className="font-headline text-sm font-semibold text-ccis-ink">
                            {ev.title}
                          </h3>
                        </div>

                        {isBlocked ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 font-subtext text-[11px] font-semibold uppercase tracking-wider text-white">
                            <Ban className="h-3 w-3" />
                            BLOCKED
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 font-subtext text-[11px] font-semibold uppercase tracking-wider text-white">
                            <CheckCircle2 className="h-3 w-3" />
                            CLEARED
                          </span>
                        )}
                      </div>

                      {ev.description && (
                        <p className="font-headline text-xs text-ccis-espresso/85">
                          {ev.description}
                        </p>
                      )}

                      {ev.myRemarks && (
                        <div
                          className={`rounded-md border px-3 py-2 font-subtext text-xs ${
                            isBlocked
                              ? "border-red-500/35 bg-red-500/10 text-red-900"
                              : "border-emerald-600/25 bg-emerald-500/10 text-emerald-950"
                          }`}
                        >
                          <span className="font-semibold">
                            {isBlocked ? "Block Reason: " : "Officer Note: "}
                          </span>
                          {ev.myRemarks}
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ccis-ink/10 pt-2 font-subtext text-[11px] text-ccis-espresso/75">
                      <span>{ev.semester}</span>
                      <span>
                        {ev.myUpdatedByName
                          ? `Verified by ${ev.myUpdatedByName}`
                          : `Default Rule: ${ev.default_status}`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Admin / Officer Event Management & Per-Event Student Blocking */}
      {isStaff && (
        <>
          <Card className="bg-ccis-paper">
            <CardHeader className="pb-3">
              <CardDescription>ADMIN CLEARANCE EVENT SETUP</CardDescription>
              <CardTitle className="flex items-center gap-2 text-lg">
                <CalendarPlus className="h-4 w-4 text-ccis-orange" />
                Add Event for Student Clearance Tracking
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleCreateEvent}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
              >
                <div className="space-y-1 lg:col-span-2">
                  <Label htmlFor="ev-title">Event Name / Activity</Label>
                  <Input
                    id="ev-title"
                    placeholder="e.g. CCIS 2nd General Assembly"
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1 lg:col-span-2">
                  <Label htmlFor="ev-org">Scope / Organization</Label>
                  <select
                    id="ev-org"
                    value={eventOrgId}
                    onChange={(e) => setEventOrgId(e.target.value)}
                    className="flex h-11 w-full rounded-md border border-ccis-ink/20 bg-white/90 px-3 text-sm text-ccis-ink"
                  >
                    {organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} (
                        {org.type === "LSG" || org.type === "COUNCIL"
                          ? "All CCIS Students"
                          : "Program Members"}
                        )
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="ev-date">Event Date</Label>
                  <Input
                    id="ev-date"
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="ev-default">Initial Student Status</Label>
                  <select
                    id="ev-default"
                    value={eventDefaultStatus}
                    onChange={(e) =>
                      setEventDefaultStatus(
                        e.target.value as EventClearanceStatus
                      )
                    }
                    className="flex h-11 w-full rounded-md border border-ccis-ink/20 bg-white/90 px-3 text-sm text-ccis-ink"
                  >
                    <option value="CLEARED">CLEARED (Block absentees)</option>
                    <option value="BLOCKED">BLOCKED (Clear attendees)</option>
                  </select>
                </div>

                <div className="space-y-1 lg:col-span-2">
                  <Label htmlFor="ev-sem">Semester</Label>
                  <Input
                    id="ev-sem"
                    value={eventSemester}
                    onChange={(e) => setEventSemester(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1 lg:col-span-3">
                  <Label htmlFor="ev-desc">
                    Description / Sanction Policy (Optional)
                  </Label>
                  <Input
                    id="ev-desc"
                    placeholder="e.g. Attendance signature required; absentees must submit excuse slip."
                    value={eventDescription}
                    onChange={(e) => setEventDescription(e.target.value)}
                  />
                </div>

                <div className="flex items-end">
                  <Button
                    type="submit"
                    variant="brand"
                    className="h-11 w-full"
                    disabled={creatingEvent}
                  >
                    {creatingEvent ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CalendarPlus className="h-4 w-4" />
                    )}
                    Add Event
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Admin Per-Event Student Blocking / Clearing Roster */}
          <Card className="bg-ccis-paper">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardDescription>
                    IDENTIFY BLOCKED OR CLEARED STUDENTS PER EVENT
                  </CardDescription>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <ShieldAlert className="h-4 w-4 text-ccis-orange" />
                    Event Student Clearance Roster
                  </CardTitle>
                </div>
                {rosterData && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/15 px-3 py-1 font-subtext text-xs font-semibold text-emerald-900">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                      {rosterData.counts.clearedCount.toLocaleString()} Cleared
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-600/15 px-3 py-1 font-subtext text-xs font-semibold text-red-900">
                      <Ban className="h-3.5 w-3.5 text-red-700" />
                      {rosterData.counts.blockedCount.toLocaleString()} Blocked
                    </span>
                  </div>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {clearanceEvents.length === 0 ? (
                <p className="py-4 text-center font-headline text-xs text-ccis-espresso/75">
                  Add an event above to start marking students as CLEARED or
                  BLOCKED.
                </p>
              ) : (
                <>
                  {/* Event Selector Tabs */}
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                    {clearanceEvents.map((ev) => {
                      const active = ev.id === selectedEventId;
                      return (
                        <div
                          key={ev.id}
                          onClick={() => {
                            setSelectedEventId(ev.id);
                            setRosterPage(1);
                          }}
                          className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
                            active
                              ? "border-ccis-orange bg-ccis-primary/40 shadow-sm"
                              : "border-ccis-ink/15 bg-white/80 hover:border-ccis-orange/60"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate font-headline text-sm font-semibold text-ccis-ink">
                                {ev.title}
                              </p>
                              <p className="font-subtext text-[11px] text-ccis-espresso/80">
                                {ev.organization?.name || "CCISLSG"}
                                {ev.event_date
                                  ? ` • ${new Date(
                                      ev.event_date
                                    ).toLocaleDateString()}`
                                  : ""}
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 shrink-0 text-ccis-espresso/70 hover:text-red-700"
                              disabled={deletingEventId === ev.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDeleteEvent(ev);
                              }}
                              title="Remove clearance event"
                            >
                              {deletingEventId === ev.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center gap-2 font-subtext text-[11px]">
                            <span className="rounded bg-emerald-600/15 px-2 py-0.5 font-medium text-emerald-900">
                              {(ev.clearedCount ?? 0).toLocaleString()} Cleared
                            </span>
                            <span className="rounded bg-red-600/15 px-2 py-0.5 font-medium text-red-900">
                              {(ev.blockedCount ?? 0).toLocaleString()} Blocked
                            </span>
                            <span className="ml-auto text-ccis-espresso/70">
                              Default: {ev.default_status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Search, Status Filter, Program Filter, and Quick Remarks */}
                  {selectedEvent && (
                    <div className="space-y-3 rounded-xl border border-ccis-ink/15 bg-ccis-cream/35 p-4">
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ccis-espresso/60" />
                          <Input
                            value={rosterSearchInput}
                            onChange={(e) =>
                              setRosterSearchInput(e.target.value)
                            }
                            placeholder="Search student ID (e.g. 261-01458) or name..."
                            className="bg-white pl-9"
                          />
                        </div>

                        <div>
                          <Input
                            value={actionRemarks}
                            onChange={(e) => setActionRemarks(e.target.value)}
                            placeholder="Optional reason/remarks applied when clicking Block or Clear (e.g. Absent in afternoon roll call)"
                            className="bg-white"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {/* Status Filter */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              { key: "ALL", label: "All Students" },
                              { key: "BLOCKED", label: "Blocked Only" },
                              { key: "CLEARED", label: "Cleared Only" },
                            ] as const
                          ).map((st) => (
                            <Button
                              key={st.key}
                              type="button"
                              size="sm"
                              variant={
                                rosterStatus === st.key ? "brand" : "outline"
                              }
                              onClick={() => {
                                setRosterStatus(st.key);
                                setRosterPage(1);
                              }}
                            >
                              {st.label}
                            </Button>
                          ))}
                        </div>

                        {/* Program Filter */}
                        <div className="flex flex-wrap items-center gap-1">
                          {(["ALL", "BSIT", "BSIS", "BSCS"] as const).map(
                            (p) => (
                              <Button
                                key={p}
                                type="button"
                                size="sm"
                                variant={
                                  rosterProgram === p ? "secondary" : "outline"
                                }
                                className="h-8 px-2.5 text-xs"
                                onClick={() => {
                                  setRosterProgram(p);
                                  setRosterPage(1);
                                }}
                              >
                                {p === "ALL" ? "All Programs" : p}
                              </Button>
                            )
                          )}
                        </div>

                        {/* Year Filter */}
                        <div className="flex items-center gap-1">
                          {(["ALL", "1st", "2nd", "3rd", "4th"] as const).map(
                            (yr) => (
                              <Button
                                key={yr}
                                type="button"
                                size="sm"
                                variant={
                                  rosterYear === yr ? "secondary" : "ghost"
                                }
                                className="h-8 px-2.5 text-xs"
                                onClick={() => {
                                  setRosterYear(yr);
                                  setRosterPage(1);
                                }}
                              >
                                {yr === "ALL" ? "All Yrs" : `${yr} Yr`}
                              </Button>
                            )
                          )}
                        </div>
                      </div>

                      {/* Roster Table */}
                      <div className="overflow-x-auto rounded-lg border border-ccis-ink/15 bg-white">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-ccis-ink/15 bg-ccis-cream/65 font-subtext text-[11px] uppercase tracking-wider text-ccis-espresso">
                            <tr>
                              <th className="px-4 py-2.5">ID Number</th>
                              <th className="px-4 py-2.5">Student Name</th>
                              <th className="px-4 py-2.5">Program &amp; Year</th>
                              <th className="px-4 py-2.5">
                                Status for &ldquo;{selectedEvent.title}&rdquo;
                              </th>
                              <th className="px-4 py-2.5 text-right">
                                Mark Clearance
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-ccis-ink/10">
                            {rosterLoading ? (
                              <tr>
                                <td colSpan={5} className="py-10 text-center">
                                  <Loader2 className="mx-auto h-5 w-5 animate-spin text-ccis-orange" />
                                </td>
                              </tr>
                            ) : !rosterData || rosterData.items.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={5}
                                  className="py-8 text-center font-headline text-xs text-ccis-espresso/75"
                                >
                                  No students match the selected event filters.
                                </td>
                              </tr>
                            ) : (
                              rosterData.items.map((row) => {
                                const isBlocked = row.status === "BLOCKED";
                                const isUpdating =
                                  updatingStudentNo === row.studentNo;
                                return (
                                  <tr
                                    key={row.studentId}
                                    className={`transition-colors ${
                                      isBlocked
                                        ? "bg-red-500/5 hover:bg-red-500/10"
                                        : "hover:bg-ccis-cream/30"
                                    }`}
                                  >
                                    <td className="whitespace-nowrap px-4 py-2.5 font-subtext text-xs font-medium text-ccis-ink">
                                      {row.studentNo}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <p className="font-headline font-medium text-ccis-ink">
                                        {row.fullName}
                                      </p>
                                      {row.remarks && (
                                        <p className="mt-0.5 font-subtext text-[11px] text-ccis-espresso/80">
                                          Note: {row.remarks}
                                        </p>
                                      )}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5 font-subtext text-xs text-ccis-espresso">
                                      <Badge variant="cream" className="mr-1.5">
                                        {row.program}
                                      </Badge>
                                      {row.yearLevel} Yr
                                    </td>
                                    <td className="px-4 py-2.5">
                                      {isBlocked ? (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 font-subtext text-[11px] font-semibold uppercase tracking-wider text-white">
                                          <Ban className="h-3 w-3" />
                                          BLOCKED
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 font-subtext text-[11px] font-semibold uppercase tracking-wider text-white">
                                          <CheckCircle2 className="h-3 w-3" />
                                          CLEARED
                                        </span>
                                      )}
                                      {row.updatedByName && (
                                        <span className="ml-2 font-subtext text-[11px] text-ccis-espresso/70">
                                          by {row.updatedByName}
                                        </span>
                                      )}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                                      <div className="inline-flex items-center gap-1.5">
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant={
                                            !isBlocked ? "secondary" : "outline"
                                          }
                                          className={
                                            !isBlocked
                                              ? "border-emerald-600/30 bg-emerald-600/15 text-emerald-950"
                                              : "hover:border-emerald-600 hover:text-emerald-800"
                                          }
                                          disabled={isUpdating || !isBlocked}
                                          onClick={() =>
                                            handleSetStudentEventStatus(
                                              row,
                                              "CLEARED"
                                            )
                                          }
                                        >
                                          {isUpdating ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                          ) : (
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                          )}
                                          Clear
                                        </Button>

                                        <Button
                                          type="button"
                                          size="sm"
                                          variant={
                                            isBlocked ? "secondary" : "outline"
                                          }
                                          className={
                                            isBlocked
                                              ? "border-red-600/40 bg-red-600/15 text-red-950"
                                              : "hover:border-red-600 hover:text-red-700"
                                          }
                                          disabled={isUpdating || isBlocked}
                                          onClick={() =>
                                            handleSetStudentEventStatus(
                                              row,
                                              "BLOCKED"
                                            )
                                          }
                                        >
                                          {isUpdating ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                          ) : (
                                            <Ban className="h-3.5 w-3.5" />
                                          )}
                                          Block
                                        </Button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>

                      {/* Roster Pagination */}
                      {rosterData && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <p className="font-subtext text-xs text-ccis-espresso/80">
                            Showing {rosterData.items.length} of{" "}
                            {rosterData.totalFiltered.toLocaleString()} students
                            (Page {rosterData.page} of {rosterData.totalPages})
                          </p>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={rosterPage <= 1 || rosterLoading}
                              onClick={() =>
                                setRosterPage((p) => Math.max(1, p - 1))
                              }
                            >
                              <ChevronLeft className="h-4 w-4" />
                              Prev
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={
                                rosterPage >= rosterData.totalPages ||
                                rosterLoading
                              }
                              onClick={() =>
                                setRosterPage((p) =>
                                  Math.min(rosterData.totalPages, p + 1)
                                )
                              }
                            >
                              Next
                              <ChevronRight className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* Manual Semesterly Clearance Sign-off */}
          <Card className="bg-ccis-paper">
            <CardHeader className="pb-3">
              <CardDescription>OVERALL SEMESTER CLEARANCE SIGN-OFF</CardDescription>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ShieldCheck className="h-4 w-4 text-ccis-orange" />
                Sign Constituent Semester Clearance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleIssueClearance}
                className="grid grid-cols-1 gap-3 sm:grid-cols-4"
              >
                <div className="space-y-1">
                  <Label htmlFor="clr-user">Student / Constituent</Label>
                  <select
                    id="clr-user"
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    className="flex h-11 w-full rounded-md border border-ccis-ink/20 bg-white/90 px-3 text-sm text-ccis-ink"
                  >
                    {directoryUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} ({u.studentNo || u.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="clr-sem">Semester</Label>
                  <Input
                    id="clr-sem"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="clr-status">Status (ClearanceStatus)</Label>
                  <select
                    id="clr-status"
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as ClearanceStatus)
                    }
                    className="flex h-11 w-full rounded-md border border-ccis-ink/20 bg-white/90 px-3 text-sm text-ccis-ink"
                  >
                    <option value="CLEARED">CLEARED</option>
                    <option value="PENDING">PENDING</option>
                    <option value="HOLD">HOLD</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <Button
                    type="submit"
                    variant="brand"
                    className="h-11 w-full"
                    disabled={saving}
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    Save Clearance
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </>
      )}

      {/* Signed Semester Clearances Log */}
      <div className="space-y-2.5">
        {clearances.map((c) => {
          const blockedList = c.eventSummary?.blockedEvents || [];
          const rowStanding = resolveEffectiveClearance({
            recordStatus: c.status,
            blockedEventsCount: blockedList.length,
            totalEventsCount:
              c.eventSummary?.totalEvents ?? clearanceEvents.length,
          });
          return (
            <Card key={c.id} className="bg-ccis-paper">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="space-y-1">
                  <p className="font-headline text-sm font-semibold text-ccis-ink">
                    {c.student?.fullName || "CCIS Student"}{" "}
                    <span className="font-subtext text-xs font-normal text-ccis-espresso/75">
                      ({c.student?.studentNo || c.student?.email})
                    </span>
                  </p>
                  <p className="font-subtext text-xs text-ccis-espresso/80">
                    {c.college?.code || "CCIS"} • {c.semester} • Signed by{" "}
                    {c.issuedByName}
                  </p>
                  {c.eventSummary && c.eventSummary.totalEvents > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 font-subtext text-[11px]">
                      {blockedList.length > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded bg-red-600/10 px-2 py-0.5 font-medium text-red-900">
                          <AlertTriangle className="h-3 w-3 text-red-600" />
                          BLOCKED in:{" "}
                          {blockedList.map((b) => b.title).join(", ")}
                        </span>
                      ) : rowStanding === "CLEARED" ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-600/10 px-2 py-0.5 font-medium text-emerald-900">
                          <CheckCircle2 className="h-3 w-3 text-emerald-700" />
                          Cleared across all {c.eventSummary.totalEvents} event
                          {c.eventSummary.totalEvents === 1 ? "" : "s"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-ccis-cream px-2 py-0.5 font-medium text-ccis-espresso">
                          <Clock className="h-3 w-3 text-ccis-orange" />
                          Pending final sign-off ({c.eventSummary.clearedEventsCount}/
                          {c.eventSummary.totalEvents} events cleared)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {rowStanding === "BLOCKED" ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 font-subtext text-[11px] font-semibold uppercase tracking-wider text-white shadow-sm">
                      <Ban className="h-3 w-3" />
                      {blockedList.length > 0 ? "BLOCKED" : "BLOCKED / HOLD"}
                    </span>
                  ) : rowStanding === "CLEARED" ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 font-subtext text-[11px] font-semibold uppercase tracking-wider text-white shadow-sm">
                      <CheckCircle2 className="h-3 w-3" />
                      CLEARED
                    </span>
                  ) : (
                    <Badge variant="cream" className="px-3 py-1 text-[11px]">
                      <Clock className="mr-1 h-3 w-3" />
                      PENDING
                    </Badge>
                  )}

                  {isStaff && (
                    <div className="flex items-center gap-1">
                      {(["CLEARED", "PENDING", "HOLD"] as ClearanceStatus[]).map(
                        (st) => (
                          <Button
                            key={st}
                            type="button"
                            size="sm"
                            variant={c.status === st ? "secondary" : "outline"}
                            disabled={updatingId === c.id || c.status === st}
                            onClick={() => handleQuickStatus(c, st)}
                          >
                            {st}
                          </Button>
                        )
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
