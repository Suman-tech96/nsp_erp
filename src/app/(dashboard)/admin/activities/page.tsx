"use client";

import { useEffect, useMemo, useState } from "react";
import { filterStaffByTerms } from "@/lib/utils/filter-helpers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface ActivityItem {
  _id: string;
  name: string;
  category: string;
  description?: string;
  capacity: number;
  activeCount?: number;
  instructorId?: { _id: string; name: string; employeeCode: string };
  status: string;
}

interface StaffItem {
  _id: string;
  name: string;
  employeeCode: string;
  specialisations?: string[];
  status: string;
}

interface StudentItem {
  _id: string;
  name: string;
  studentIdCode?: string;
  studentTypes: string[];
  admissionStatus: string;
}

interface ScheduleItem {
  _id: string;
  activityId?: { _id: string; name: string; category: string };
  daysOfWeek: string[];
  startTime: string;
  endTime: string;
  place: string;
  status: string;
  changeNote?: string;
}

interface AllocationItem {
  _id: string;
  studentId?: { _id: string; name: string; studentIdCode?: string };
  activityId?: { _id: string; name: string; category: string };
  startDate: string;
  endDate?: string;
  status: string;
}

interface AssignmentItem {
  _id: string;
  staffId?: { _id: string; name: string; employeeCode: string };
  activityId?: { _id: string; name: string; category: string };
  startDate: string;
  status: string;
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const CATEGORIES = ["Yoga", "Drama", "Dance", "Music", "Art", "Sports", "Other"] as const;

export default function AdminActivitiesPage() {
  const [tab, setTab] = useState<"activities" | "schedules" | "allocations" | "instructors">("activities");
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [staff, setStaff] = useState<StaffItem[]>([]);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [allocations, setAllocations] = useState<AllocationItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Activity form
  const [actName, setActName] = useState("");
  const [actCategory, setActCategory] = useState<string>("Yoga");
  const [actCapacity, setActCapacity] = useState(20);
  const [actDesc, setActDesc] = useState("");
  const [editingAct, setEditingAct] = useState<ActivityItem | null>(null);

  // Schedule form
  const [schActivityId, setSchActivityId] = useState("");
  const [schDays, setSchDays] = useState<string[]>(["Mon", "Wed"]);
  const [schStart, setSchStart] = useState("16:00");
  const [schEnd, setSchEnd] = useState("17:00");
  const [schPlace, setSchPlace] = useState("");

  // Allocation form
  const [allocStudentId, setAllocStudentId] = useState("");
  const [allocActivityId, setAllocActivityId] = useState("");
  const [allocStartDate, setAllocStartDate] = useState(new Date().toISOString().slice(0, 10));

  // Instructor assignment form
  const [assignStaffId, setAssignStaffId] = useState("");
  const [assignActivityId, setAssignActivityId] = useState("");
  const [assignStartDate, setAssignStartDate] = useState(new Date().toISOString().slice(0, 10));

  const normalStudents = useMemo(
    () => students.filter((s) => s.studentTypes.includes("normal")),
    [students]
  );

  const selectedAssignActivity = useMemo(
    () => activities.find((a) => a._id === assignActivityId) || null,
    [activities, assignActivityId]
  );

  const filteredInstructors = useMemo(
    () =>
      filterStaffByTerms(staff, [
        selectedAssignActivity?.name,
        selectedAssignActivity?.category,
      ]),
    [staff, selectedAssignActivity]
  );

  async function loadAll() {
    const [aRes, sRes, stuRes, schRes, alRes, asRes] = await Promise.all([
      fetch("/api/v1/activities"),
      fetch("/api/v1/staff"),
      fetch("/api/v1/students?limit=100"),
      fetch("/api/v1/schedules?targetType=activity"),
      fetch("/api/v1/activity-allocations"),
      fetch("/api/v1/teacher-assignments"),
    ]);
    const [a, s, stu, sch, al, asg] = await Promise.all([
      aRes.json(),
      sRes.json(),
      stuRes.json(),
      schRes.json(),
      alRes.json(),
      asRes.json(),
    ]);
    if (a.success) setActivities(a.data);
    if (s.success) setStaff(s.data.filter((x: StaffItem) => x.status === "active"));
    if (stu.success) setStudents(stu.data.filter((x: StudentItem) => x.admissionStatus === "approved"));
    if (sch.success) setSchedules(sch.data);
    if (al.success) setAllocations(al.data);
    if (asg.success) setAssignments(asg.data);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleSaveActivity(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const url = "/api/v1/activities";
    const res = await fetch(url, {
      method: editingAct ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        editingAct
          ? { id: editingAct._id, name: actName, category: actCategory, capacity: Number(actCapacity), description: actDesc }
          : { name: actName, category: actCategory, capacity: Number(actCapacity), description: actDesc }
      ),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to save activity.");
      return;
    }
    setEditingAct(null);
    setActName("");
    setActDesc("");
    setActCapacity(20);
    setNotice(editingAct ? "Activity updated." : "Activity created.");
    await loadAll();
  }

  async function handleDeleteActivity(id: string) {
    if (!window.confirm("Delete this activity?")) return;
    const res = await fetch(`/api/v1/activities?id=${id}`, { method: "DELETE" });
    if ((await res.json()).success) {
      setNotice("Activity deleted.");
      await loadAll();
    }
  }

  async function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/v1/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "activity",
        activityId: schActivityId,
        daysOfWeek: schDays,
        startTime: schStart,
        endTime: schEnd,
        place: schPlace,
      }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to create schedule.");
      return;
    }
    setSchPlace("");
    setNotice("Schedule added.");
    await loadAll();
  }

  async function handleScheduleStatus(id: string, status: "changed" | "cancelled") {
    const note = window.prompt(`Enter note for ${status} schedule (notifies allocated students):`) || "";
    const res = await fetch("/api/v1/schedules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, changeNote: note }),
    });
    if ((await res.json()).success) {
      setNotice(`Schedule marked ${status} and notifications queued.`);
      await loadAll();
    }
  }

  async function handleAllocate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/v1/activity-allocations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId: allocStudentId,
        activityId: allocActivityId,
        startDate: allocStartDate,
      }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Allocation failed.");
      return;
    }
    setNotice("Student allocated to activity.");
    await loadAll();
  }

  async function handleEndAllocation(id: string) {
    const res = await fetch("/api/v1/activity-allocations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "end" }),
    });
    if ((await res.json()).success) {
      setNotice("Allocation ended (history preserved).");
      await loadAll();
    }
  }

  async function handleAssignInstructor(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/v1/teacher-assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        staffId: assignStaffId,
        targetType: "activity",
        activityId: assignActivityId,
        startDate: assignStartDate,
      }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Assignment failed.");
      return;
    }
    setNotice("Instructor assigned to activity.");
    await loadAll();
  }

  function toggleDay(d: string) {
    setSchDays((prev) =>
      prev.includes(d) ? (prev.length > 1 ? prev.filter((x) => x !== d) : prev) : [...prev, d]
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Activities Management (Normal Students)</h1>

      <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1 w-fit">
        {(["activities", "schedules", "allocations", "instructors"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
              tab === t ? "bg-white shadow-sm" : "text-muted-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      {tab === "activities" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{editingAct ? `Edit: ${editingAct.name}` : "Create Activity"}</CardTitle>
              <CardDescription>FR-012: Categories, capacity, and descriptions</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveActivity} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Input placeholder="Activity Name *" value={actName} onChange={(e) => setActName(e.target.value)} required />
                <select
                  value={actCategory}
                  onChange={(e) => setActCategory(e.target.value)}
                  className="h-10 rounded-md border border-border bg-white px-3 text-sm"
                >
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <Input type="number" min={1} placeholder="Capacity *" value={actCapacity} onChange={(e) => setActCapacity(Number(e.target.value))} required />
                <Input placeholder="Description" value={actDesc} onChange={(e) => setActDesc(e.target.value)} />
                <div className="flex gap-2">
                  <Button type="submit">{editingAct ? "Update" : "Create Activity"}</Button>
                  {editingAct && (
                    <Button type="button" variant="ghost" onClick={() => { setEditingAct(null); setActName(""); }}>Cancel</Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>All Activities</CardTitle></CardHeader>
            <CardContent>
              {activities.length === 0 ? <EmptyState title="No activities created" /> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3">Name</th>
                        <th className="py-2 pr-3">Category</th>
                        <th className="py-2 pr-3">Capacity</th>
                        <th className="py-2 pr-3">Instructor</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {activities.map((a) => (
                        <tr key={a._id} className="align-middle">
                          <td className="py-2 pr-3 font-medium">{a.name}</td>
                          <td className="py-2 pr-3"><Badge>{a.category}</Badge></td>
                          <td className="py-2 pr-3">{a.activeCount ?? 0} / {a.capacity}</td>
                          <td className="py-2 pr-3 text-xs">{a.instructorId?.name || "Unassigned"}</td>
                          <td className="py-2 pr-3"><StatusBadge status={a.status} /></td>
                          <td className="py-2 text-right">
                            <div className="flex justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setEditingAct(a);
                                  setActName(a.name);
                                  setActCategory(a.category);
                                  setActCapacity(a.capacity);
                                  setActDesc(a.description || "");
                                }}
                              >
                                Edit
                              </Button>
                              <Button size="sm" variant="destructive" onClick={() => handleDeleteActivity(a._id)}>
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "schedules" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Add Activity Schedule</CardTitle>
              <CardDescription>FR-014: Days, time, and place</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateSchedule} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-4">
                  <select
                    value={schActivityId}
                    onChange={(e) => setSchActivityId(e.target.value)}
                    required
                    className="h-10 rounded-md border border-border bg-white px-3 text-sm"
                  >
                    <option value="">Select Activity *</option>
                    {activities.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
                  </select>
                  <Input type="time" value={schStart} onChange={(e) => setSchStart(e.target.value)} required />
                  <Input type="time" value={schEnd} onChange={(e) => setSchEnd(e.target.value)} required />
                  <Input placeholder="Place / Room *" value={schPlace} onChange={(e) => setSchPlace(e.target.value)} required />
                </div>
                <div className="flex flex-wrap gap-3 text-xs">
                  {DAYS.map((d) => (
                    <label key={d} className="flex items-center gap-1.5">
                      <input type="checkbox" checked={schDays.includes(d)} onChange={() => toggleDay(d)} />
                      {d}
                    </label>
                  ))}
                </div>
                <Button type="submit">Add Schedule</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Activity Schedules</CardTitle></CardHeader>
            <CardContent>
              {schedules.length === 0 ? <EmptyState title="No schedules yet" /> : (
                <div className="space-y-2">
                  {schedules.map((s) => (
                    <div key={s._id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-3 text-sm">
                      <div>
                        <p className="font-medium">{s.activityId?.name} — {s.place}</p>
                        <p className="text-xs text-muted-foreground">
                          {s.daysOfWeek.join(", ")} | {s.startTime} – {s.endTime} {s.changeNote ? `(${s.changeNote})` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={s.status} />
                        <Button size="sm" variant="outline" onClick={() => handleScheduleStatus(s._id, "changed")}>Mark Changed</Button>
                        <Button size="sm" variant="destructive" onClick={() => handleScheduleStatus(s._id, "cancelled")}>Cancel</Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "allocations" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Allocate Normal Student to Activity</CardTitle>
              <CardDescription>Enforces capacity, student type, and schedule clash blocking (FR-013)</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAllocate} className="grid gap-3 sm:grid-cols-4">
                <select
                  value={allocStudentId}
                  onChange={(e) => setAllocStudentId(e.target.value)}
                  required
                  className="h-10 rounded-md border border-border bg-white px-3 text-sm"
                >
                  <option value="">Select Approved Normal Student *</option>
                  {normalStudents.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.studentIdCode}) [{s.studentTypes.join(",")}]
                    </option>
                  ))}
                </select>
                <select
                  value={allocActivityId}
                  onChange={(e) => setAllocActivityId(e.target.value)}
                  required
                  className="h-10 rounded-md border border-border bg-white px-3 text-sm"
                >
                  <option value="">Select Activity *</option>
                  {activities.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name} ({a.activeCount ?? 0}/{a.capacity})
                    </option>
                  ))}
                </select>
                <Input type="date" value={allocStartDate} onChange={(e) => setAllocStartDate(e.target.value)} required />
                <Button type="submit">Allocate Student</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Active &amp; Historical Allocations</CardTitle></CardHeader>
            <CardContent>
              {allocations.length === 0 ? <EmptyState title="No allocations yet" /> : (
                <div className="space-y-2">
                  {allocations.map((al) => (
                    <div key={al._id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-3 text-sm">
                      <div>
                        <p className="font-medium">{al.studentId?.name} ({al.studentId?.studentIdCode}) → {al.activityId?.name}</p>
                        <p className="text-xs text-muted-foreground">
                          Start: {new Date(al.startDate).toLocaleDateString("en-GB")} {al.endDate ? `| End: ${new Date(al.endDate).toLocaleDateString("en-GB")}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={al.status} />
                        {al.status === "active" && (
                          <Button size="sm" variant="outline" onClick={() => handleEndAllocation(al._id)}>End Enrolment</Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "instructors" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Assign Instructor to Activity</CardTitle>
              <CardDescription>Workflow 7: Blocks instructor time clashes</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAssignInstructor} className="grid gap-3 sm:grid-cols-4">
                <select
                  value={assignActivityId}
                  onChange={(e) => {
                    setAssignActivityId(e.target.value);
                    setAssignStaffId("");
                  }}
                  required
                  className="h-10 rounded-md border border-border bg-white px-3 text-sm"
                >
                  <option value="">Select Activity *</option>
                  {activities.map((a) => <option key={a._id} value={a._id}>{a.name} ({a.category})</option>)}
                </select>
                <select
                  value={assignStaffId}
                  onChange={(e) => setAssignStaffId(e.target.value)}
                  required
                  className="h-10 rounded-md border border-border bg-white px-3 text-sm"
                >
                  <option value="">
                    {filteredInstructors.filteredByMatch ? "Select Matching Instructor *" : "Select Instructor *"}
                  </option>
                  {filteredInstructors.items.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.employeeCode})</option>)}
                </select>
                <Input type="date" value={assignStartDate} onChange={(e) => setAssignStartDate(e.target.value)} required />
                <Button type="submit">Assign Instructor</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Instructor Assignments</CardTitle></CardHeader>
            <CardContent>
              {assignments.length === 0 ? <EmptyState title="No instructor assignments" /> : (
                <div className="space-y-2">
                  {assignments.map((asg) => (
                    <div key={asg._id} className="flex flex-wrap items-center justify-between rounded border border-border p-3 text-sm">
                      <div>
                        <p className="font-medium">{asg.staffId?.name} ({asg.staffId?.employeeCode}) → {asg.activityId?.name || "Academic"}</p>
                        <p className="text-xs text-muted-foreground">Since {new Date(asg.startDate).toLocaleDateString("en-GB")}</p>
                      </div>
                      <StatusBadge status={asg.status} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
