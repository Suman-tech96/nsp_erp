"use client";

import { useEffect, useMemo, useState } from "react";
import { filterStaffByTerms } from "@/lib/utils/filter-helpers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { TimetableGrid, type TimetableSlot } from "@/components/academic/timetable-grid";

interface SessionItem { _id: string; name: string; startDate: string; endDate: string; status: string }
interface CourseItem { _id: string; name: string; code: string; usesClassesAndSections: boolean; status: string }
interface BatchItem { _id: string; name: string; status: string; courseId?: { _id: string; name: string }; sessionId?: { _id: string; name: string } }
interface ClassItem { _id: string; name: string; section?: string; status: string; batchId?: { _id: string; name: string } }
interface SubjectItem { _id: string; name: string; code: string; status: string; courseId?: { _id: string; name: string }; maxMarks: number; passingMarks: number }
interface StudentItem { _id: string; name: string; studentIdCode?: string; studentTypes: string[]; admissionStatus: string }
interface StaffItem { _id: string; name: string; employeeCode: string; specialisations?: string[]; status: string }
interface EnrollmentItem {
  _id: string;
  rollNumber: string;
  status: string;
  studentId?: { _id: string; name: string; studentIdCode?: string };
  courseId?: { _id: string; name: string };
  batchId?: { _id: string; name: string };
  sessionId?: { _id: string; name: string };
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export default function AdminAcademicsPage() {
  const [tab, setTab] = useState<"setup" | "structure" | "enrollments" | "timetable" | "promotions">("setup");
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [staff, setStaff] = useState<StaffItem[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentItem[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Session form + edit
  const [sessEditId, setSessEditId] = useState<string | null>(null);
  const [sessName, setSessName] = useState("");
  const [sessStart, setSessStart] = useState("");
  const [sessEnd, setSessEnd] = useState("");

  // Course form + edit
  const [courseEditId, setCourseEditId] = useState<string | null>(null);
  const [courseName, setCourseName] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [usesClasses, setUsesClasses] = useState(false);

  // Batch form + edit
  const [batchEditId, setBatchEditId] = useState<string | null>(null);
  const [batchName, setBatchName] = useState("");
  const [batchCourseId, setBatchCourseId] = useState("");
  const [batchSessionId, setBatchSessionId] = useState("");

  // Class/Section form + edit
  const [classEditId, setClassEditId] = useState<string | null>(null);
  const [className, setClassName] = useState("");
  const [classSection, setClassSection] = useState("");
  const [classBatchId, setClassBatchId] = useState("");

  // Subject form + edit
  const [subEditId, setSubEditId] = useState<string | null>(null);
  const [subName, setSubName] = useState("");
  const [subCode, setSubCode] = useState("");
  const [subCourseId, setSubCourseId] = useState("");
  const [subMax, setSubMax] = useState(100);
  const [subPass, setSubPass] = useState(35);

  // Enrolment form + edit
  const [enrStudentId, setEnrStudentId] = useState("");
  const [enrSessionId, setEnrSessionId] = useState("");
  const [enrCourseId, setEnrCourseId] = useState("");
  const [enrBatchId, setEnrBatchId] = useState("");
  const [enrClassId, setEnrClassId] = useState("");
  const [enrRoll, setEnrRoll] = useState("");

  // Timetable form
  const [ttBatchId, setTtBatchId] = useState("");
  const [ttSubjectId, setTtSubjectId] = useState("");
  const [ttStaffId, setTtStaffId] = useState("");
  const [ttDays, setTtDays] = useState<string[]>(["Mon", "Wed", "Fri"]);
  const [ttStart, setTtStart] = useState("09:00");
  const [ttEnd, setTtEnd] = useState("10:00");
  const [ttPlace, setTtPlace] = useState("");

  // Promotion
  const [promEnrollmentId, setPromEnrollmentId] = useState("");
  const [promMode, setPromMode] = useState<"promoted" | "transferred">("promoted");
  const [promSessionId, setPromSessionId] = useState("");
  const [promCourseId, setPromCourseId] = useState("");
  const [promBatchId, setPromBatchId] = useState("");
  const [promRoll, setPromRoll] = useState("");

  const courseStudents = useMemo(
    () => students.filter((s) => s.studentTypes.includes("course")),
    [students]
  );

  const enrFilteredBatches = useMemo(() => {
    return batches.filter((b) => {
      if (enrCourseId && b.courseId?._id !== enrCourseId) return false;
      if (enrSessionId && b.sessionId?._id && b.sessionId._id !== enrSessionId) return false;
      return true;
    });
  }, [batches, enrCourseId, enrSessionId]);

  const enrFilteredClasses = useMemo(() => {
    if (!enrBatchId) return classes;
    return classes.filter((c) => c.batchId?._id === enrBatchId);
  }, [classes, enrBatchId]);

  const ttSelectedBatch = useMemo(
    () => batches.find((b) => b._id === ttBatchId) || null,
    [batches, ttBatchId]
  );

  const ttFilteredSubjects = useMemo(() => {
    const cid = ttSelectedBatch?.courseId?._id;
    if (!cid) return subjects;
    return subjects.filter((s) => s.courseId?._id === cid);
  }, [subjects, ttSelectedBatch]);

  const ttSelectedSubject = useMemo(
    () => subjects.find((s) => s._id === ttSubjectId) || null,
    [subjects, ttSubjectId]
  );

  const ttSelectedCourse = useMemo(
    () => courses.find((c) => c._id === ttSelectedBatch?.courseId?._id) || null,
    [courses, ttSelectedBatch]
  );

  const ttFilteredTeachers = useMemo(
    () =>
      filterStaffByTerms(staff, [
        ttSelectedSubject?.name,
        ttSelectedSubject?.code,
        ttSelectedCourse?.name,
        ttSelectedCourse?.code,
      ]),
    [staff, ttSelectedSubject, ttSelectedCourse]
  );

  const promFilteredBatches = useMemo(() => {
    return batches.filter((b) => {
      if (promCourseId && b.courseId?._id !== promCourseId) return false;
      if (promSessionId && b.sessionId?._id && b.sessionId._id !== promSessionId) return false;
      return true;
    });
  }, [batches, promCourseId, promSessionId]);

  async function loadAll() {
    const [se, co, ba, cl, su, st, sf, en, tt] = await Promise.all([
      fetch("/api/v1/academic-sessions").then((r) => r.json()),
      fetch("/api/v1/courses").then((r) => r.json()),
      fetch("/api/v1/batches").then((r) => r.json()),
      fetch("/api/v1/classes").then((r) => r.json()),
      fetch("/api/v1/subjects").then((r) => r.json()),
      fetch("/api/v1/students?limit=100").then((r) => r.json()),
      fetch("/api/v1/staff").then((r) => r.json()),
      fetch("/api/v1/course-enrollments").then((r) => r.json()),
      fetch("/api/v1/schedules?targetType=academic").then((r) => r.json()),
    ]);
    if (se.success) setSessions(se.data);
    if (co.success) setCourses(co.data);
    if (ba.success) setBatches(ba.data);
    if (cl.success) setClasses(cl.data);
    if (su.success) setSubjects(su.data);
    if (st.success) setStudents(st.data.filter((x: StudentItem) => x.admissionStatus === "approved"));
    if (sf.success) setStaff(sf.data.filter((x: StaffItem) => x.status === "active"));
    if (en.success) setEnrollments(en.data);
    if (tt.success) setTimetable(tt.data);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function apiMutate(url: string, method: "POST" | "PATCH" | "DELETE", body: unknown, msg: string) {
    setError(null);
    setNotice(null);
    const res = await fetch(url, {
      method,
      headers: method === "DELETE" ? undefined : { "Content-Type": "application/json" },
      body: method === "DELETE" ? undefined : JSON.stringify(body),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Action failed.");
      return false;
    }
    setNotice(msg);
    await loadAll();
    return true;
  }

  async function handlePromote(e: React.FormEvent) {
    e.preventDefault();
    if (
      await apiMutate(
        "/api/v1/course-enrollments",
        "PATCH",
        {
          items: [{ enrollmentId: promEnrollmentId, newRollNumber: promRoll }],
          mode: promMode,
          targetSessionId: promSessionId,
          targetCourseId: promCourseId,
          targetBatchId: promBatchId,
          targetSubjectIds: [],
        },
        `Student ${promMode} successfully (old enrolment closed with history preserved).`
      )
    ) {
      setPromRoll("");
    }
  }

  function toggleDay(d: string) {
    setTtDays((prev) =>
      prev.includes(d) ? (prev.length > 1 ? prev.filter((x) => x !== d) : prev) : [...prev, d]
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Academics Management (Course Students)</h1>

      <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1 w-fit">
        {(["setup", "structure", "enrollments", "timetable", "promotions"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
              tab === t ? "bg-white shadow-sm" : "text-muted-foreground"
            }`}
          >
            {t === "setup" ? "Sessions & Courses" : t === "structure" ? "Batches, Classes & Subjects" : t}
          </button>
        ))}
      </div>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      {/* TAB 1: Sessions & Courses */}
      {tab === "setup" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>{sessEditId ? "Edit Academic Session" : "Academic Sessions"}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = sessEditId
                    ? await apiMutate("/api/v1/academic-sessions", "PATCH", { id: sessEditId, name: sessName, startDate: sessStart, endDate: sessEnd }, "Session updated.")
                    : await apiMutate("/api/v1/academic-sessions", "POST", { name: sessName, startDate: sessStart, endDate: sessEnd }, "Session created.");
                  if (ok) {
                    setSessEditId(null);
                    setSessName("");
                    setSessStart("");
                    setSessEnd("");
                  }
                }}
                className="grid gap-2 sm:grid-cols-3"
              >
                <Input placeholder="Session (e.g. 2026-27)" value={sessName} onChange={(e) => setSessName(e.target.value)} required />
                <Input type="date" value={sessStart} onChange={(e) => setSessStart(e.target.value)} required />
                <Input type="date" value={sessEnd} onChange={(e) => setSessEnd(e.target.value)} required />
                <div className="sm:col-span-3 flex gap-2">
                  <Button type="submit">{sessEditId ? "Update Session" : "Add Session"}</Button>
                  {sessEditId && (
                    <Button type="button" variant="ghost" onClick={() => { setSessEditId(null); setSessName(""); }}>Cancel</Button>
                  )}
                </div>
              </form>
              {sessions.map((s) => (
                <div key={s._id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-2.5 text-sm">
                  <div>
                    <span className="font-medium">{s.name}</span>
                    <p className="text-xs text-muted-foreground">
                      {new Date(s.startDate).toLocaleDateString("en-GB")} – {new Date(s.endDate).toLocaleDateString("en-GB")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={s.status} />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSessEditId(s._id);
                        setSessName(s.name);
                        setSessStart(s.startDate.slice(0, 10));
                        setSessEnd(s.endDate.slice(0, 10));
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        apiMutate(
                          "/api/v1/academic-sessions",
                          "PATCH",
                          { id: s._id, status: s.status === "active" ? "closed" : "active" },
                          "Session status updated."
                        )
                      }
                    >
                      {s.status === "active" ? "Close" : "Activate"}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => window.confirm(`Delete session ${s.name}?`) && apiMutate(`/api/v1/academic-sessions?id=${s._id}`, "DELETE", null, "Session deleted.")}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{courseEditId ? "Edit Course" : "Courses"}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = courseEditId
                    ? await apiMutate("/api/v1/courses", "PATCH", { id: courseEditId, name: courseName, code: courseCode, usesClassesAndSections: usesClasses }, "Course updated.")
                    : await apiMutate("/api/v1/courses", "POST", { name: courseName, code: courseCode, usesClassesAndSections: usesClasses }, "Course created.");
                  if (ok) {
                    setCourseEditId(null);
                    setCourseName("");
                    setCourseCode("");
                    setUsesClasses(false);
                  }
                }}
                className="space-y-2"
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input placeholder="Course Name *" value={courseName} onChange={(e) => setCourseName(e.target.value)} required />
                  <Input placeholder="Code (e.g. SCI-10) *" value={courseCode} onChange={(e) => setCourseCode(e.target.value)} required />
                </div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" checked={usesClasses} onChange={(e) => setUsesClasses(e.target.checked)} />
                  Enable optional Classes &amp; Sections for this course
                </label>
                <div className="flex gap-2">
                  <Button type="submit">{courseEditId ? "Update Course" : "Add Course"}</Button>
                  {courseEditId && (
                    <Button type="button" variant="ghost" onClick={() => { setCourseEditId(null); setCourseName(""); setCourseCode(""); }}>Cancel</Button>
                  )}
                </div>
              </form>
              {courses.map((c) => (
                <div key={c._id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-2.5 text-sm">
                  <span>{c.name} <Badge variant="outline">{c.code}</Badge></span>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={c.status} />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setCourseEditId(c._id);
                        setCourseName(c.name);
                        setCourseCode(c.code);
                        setUsesClasses(c.usesClassesAndSections);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        apiMutate(
                          "/api/v1/courses",
                          "PATCH",
                          { id: c._id, status: c.status === "active" ? "archived" : "active" },
                          "Course status updated."
                        )
                      }
                    >
                      {c.status === "active" ? "Deactivate" : "Activate"}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => window.confirm(`Delete course ${c.name}?`) && apiMutate(`/api/v1/courses?id=${c._id}`, "DELETE", null, "Course deleted.")}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: Batches, Classes & Subjects */}
      {tab === "structure" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader><CardTitle>{batchEditId ? "Edit Batch" : "Batches"}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = batchEditId
                    ? await apiMutate("/api/v1/batches", "PATCH", { id: batchEditId, name: batchName }, "Batch updated.")
                    : await apiMutate("/api/v1/batches", "POST", { name: batchName, courseId: batchCourseId, sessionId: batchSessionId }, "Batch created.");
                  if (ok) {
                    setBatchEditId(null);
                    setBatchName("");
                  }
                }}
                className="space-y-2"
              >
                <Input placeholder="Batch Name (e.g. Morning-A) *" value={batchName} onChange={(e) => setBatchName(e.target.value)} required />
                {!batchEditId && (
                  <>
                    <select value={batchCourseId} onChange={(e) => setBatchCourseId(e.target.value)} required className="h-10 w-full rounded-md border border-border bg-white px-2 text-sm">
                      <option value="">Select Course *</option>
                      {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                    </select>
                    <select value={batchSessionId} onChange={(e) => setBatchSessionId(e.target.value)} required className="h-10 w-full rounded-md border border-border bg-white px-2 text-sm">
                      <option value="">Select Session *</option>
                      {sessions.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                    </select>
                  </>
                )}
                <div className="flex gap-2">
                  <Button type="submit">{batchEditId ? "Update Batch" : "Add Batch"}</Button>
                  {batchEditId && <Button type="button" variant="ghost" onClick={() => { setBatchEditId(null); setBatchName(""); }}>Cancel</Button>}
                </div>
              </form>
              {batches.map((b) => (
                <div key={b._id} className="space-y-1.5 rounded border p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{b.name}</span>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-muted-foreground">{b.courseId?.name} • {b.sessionId?.name}</p>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => { setBatchEditId(b._id); setBatchName(b.name); }}>Edit</Button>
                    <Button size="sm" variant="outline" onClick={() => apiMutate("/api/v1/batches", "PATCH", { id: b._id, status: b.status === "active" ? "archived" : "active" }, "Batch status updated.")}>
                      {b.status === "active" ? "Deactivate" : "Activate"}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => window.confirm(`Delete batch ${b.name}?`) && apiMutate(`/api/v1/batches?id=${b._id}`, "DELETE", null, "Batch deleted.")}>Delete</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{classEditId ? "Edit Class / Section" : "Classes & Sections (Optional)"}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = classEditId
                    ? await apiMutate("/api/v1/classes", "PATCH", { id: classEditId, name: className, section: classSection }, "Class updated.")
                    : await apiMutate("/api/v1/classes", "POST", { name: className, section: classSection, batchId: classBatchId }, "Class added.");
                  if (ok) {
                    setClassEditId(null);
                    setClassName("");
                    setClassSection("");
                  }
                }}
                className="space-y-2"
              >
                <Input placeholder="Class (e.g. Class 10) *" value={className} onChange={(e) => setClassName(e.target.value)} required />
                <Input placeholder="Section (e.g. A)" value={classSection} onChange={(e) => setClassSection(e.target.value)} />
                {!classEditId && (
                  <select value={classBatchId} onChange={(e) => setClassBatchId(e.target.value)} required className="h-10 w-full rounded-md border border-border bg-white px-2 text-sm">
                    <option value="">Select Batch *</option>
                    {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                  </select>
                )}
                <div className="flex gap-2">
                  <Button type="submit">{classEditId ? "Update Class" : "Add Class/Section"}</Button>
                  {classEditId && <Button type="button" variant="ghost" onClick={() => { setClassEditId(null); setClassName(""); setClassSection(""); }}>Cancel</Button>}
                </div>
              </form>
              {classes.map((cl) => (
                <div key={cl._id} className="space-y-1.5 rounded border p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{cl.name} {cl.section}</span>
                    <StatusBadge status={cl.status} />
                  </div>
                  <p className="text-muted-foreground">Batch: {cl.batchId?.name}</p>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => { setClassEditId(cl._id); setClassName(cl.name); setClassSection(cl.section || ""); }}>Edit</Button>
                    <Button size="sm" variant="outline" onClick={() => apiMutate("/api/v1/classes", "PATCH", { id: cl._id, status: cl.status === "active" ? "archived" : "active" }, "Class status updated.")}>
                      {cl.status === "active" ? "Deactivate" : "Activate"}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => window.confirm(`Delete ${cl.name}?`) && apiMutate(`/api/v1/classes?id=${cl._id}`, "DELETE", null, "Class deleted.")}>Delete</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{subEditId ? "Edit Subject" : "Subjects"}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = subEditId
                    ? await apiMutate("/api/v1/subjects", "PATCH", { id: subEditId, name: subName, code: subCode, maxMarks: Number(subMax), passingMarks: Number(subPass) }, "Subject updated.")
                    : await apiMutate("/api/v1/subjects", "POST", { name: subName, code: subCode, courseId: subCourseId, maxMarks: Number(subMax), passingMarks: Number(subPass) }, "Subject added.");
                  if (ok) {
                    setSubEditId(null);
                    setSubName("");
                    setSubCode("");
                  }
                }}
                className="space-y-2"
              >
                <Input placeholder="Subject Name *" value={subName} onChange={(e) => setSubName(e.target.value)} required />
                <Input placeholder="Code (e.g. MATH101) *" value={subCode} onChange={(e) => setSubCode(e.target.value)} required />
                {!subEditId && (
                  <select value={subCourseId} onChange={(e) => setSubCourseId(e.target.value)} required className="h-10 w-full rounded-md border border-border bg-white px-2 text-sm">
                    <option value="">Select Course *</option>
                    {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </select>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Input type="number" placeholder="Max" value={subMax} onChange={(e) => setSubMax(Number(e.target.value))} />
                  <Input type="number" placeholder="Pass" value={subPass} onChange={(e) => setSubPass(Number(e.target.value))} />
                </div>
                <div className="flex gap-2">
                  <Button type="submit">{subEditId ? "Update Subject" : "Add Subject"}</Button>
                  {subEditId && <Button type="button" variant="ghost" onClick={() => { setSubEditId(null); setSubName(""); setSubCode(""); }}>Cancel</Button>}
                </div>
              </form>
              {subjects.map((su) => (
                <div key={su._id} className="space-y-1.5 rounded border p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{su.name} ({su.code})</span>
                    <StatusBadge status={su.status} />
                  </div>
                  <p className="text-muted-foreground">Pass {su.passingMarks}/{su.maxMarks}</p>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => { setSubEditId(su._id); setSubName(su.name); setSubCode(su.code); setSubMax(su.maxMarks); setSubPass(su.passingMarks); }}>Edit</Button>
                    <Button size="sm" variant="outline" onClick={() => apiMutate("/api/v1/subjects", "PATCH", { id: su._id, status: su.status === "active" ? "archived" : "active" }, "Subject status updated.")}>
                      {su.status === "active" ? "Deactivate" : "Activate"}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => window.confirm(`Delete subject ${su.name}?`) && apiMutate(`/api/v1/subjects?id=${su._id}`, "DELETE", null, "Subject deleted.")}>Delete</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: Enrolments */}
      {tab === "enrollments" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Enrol Course Student</CardTitle>
              <CardDescription>FR-017: Unique roll number per batch; blocks activity-only students</CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await apiMutate("/api/v1/course-enrollments", "POST", {
                    studentId: enrStudentId,
                    sessionId: enrSessionId,
                    courseId: enrCourseId,
                    batchId: enrBatchId,
                    ...(enrClassId ? { classId: enrClassId } : {}),
                    rollNumber: enrRoll,
                    subjectIds: subjects.filter((s) => s.courseId?._id === enrCourseId).map((s) => s._id),
                  }, "Student enrolled.")) {
                    setEnrRoll("");
                  }
                }}
                className="grid gap-3 sm:grid-cols-3"
              >
                <select value={enrStudentId} onChange={(e) => setEnrStudentId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                  <option value="">Select Course Student *</option>
                  {courseStudents.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.studentIdCode}) [{s.studentTypes.join(",")}]</option>)}
                </select>
                <select value={enrSessionId} onChange={(e) => { setEnrSessionId(e.target.value); setEnrBatchId(""); setEnrClassId(""); }} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                  <option value="">Select Session *</option>
                  {sessions.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                </select>
                <select value={enrCourseId} onChange={(e) => { setEnrCourseId(e.target.value); setEnrBatchId(""); setEnrClassId(""); }} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                  <option value="">Select Course *</option>
                  {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
                <select value={enrBatchId} onChange={(e) => { setEnrBatchId(e.target.value); setEnrClassId(""); }} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                  <option value="">Select Batch *</option>
                  {enrFilteredBatches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                </select>
                <select value={enrClassId} onChange={(e) => setEnrClassId(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                  <option value="">Class/Section (Optional)</option>
                  {enrFilteredClasses.map((c) => <option key={c._id} value={c._id}>{c.name} {c.section}</option>)}
                </select>
                <Input placeholder="Unique Roll Number *" value={enrRoll} onChange={(e) => setEnrRoll(e.target.value)} required />
                <Button type="submit">Enrol Student</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Course Enrolments</CardTitle></CardHeader>
            <CardContent>
              {enrollments.length === 0 ? <EmptyState title="No enrolments yet" /> : (
                <div className="space-y-2">
                  {enrollments.map((en) => (
                    <div key={en._id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm">
                      <div>
                        <p className="font-medium">{en.studentId?.name} ({en.studentId?.studentIdCode}) — Roll: {en.rollNumber}</p>
                        <p className="text-xs text-muted-foreground">{en.courseId?.name} • {en.batchId?.name} • {en.sessionId?.name}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={en.status} />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const nextRoll = window.prompt("New Roll Number:", en.rollNumber);
                            if (nextRoll) apiMutate("/api/v1/course-enrollments", "PATCH", { action: "edit", id: en._id, rollNumber: nextRoll }, "Roll number updated.");
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            apiMutate(
                              "/api/v1/course-enrollments",
                              "PATCH",
                              { action: "edit", id: en._id, status: en.status === "active" ? "ended" : "active" },
                              "Enrolment status updated."
                            )
                          }
                        >
                          {en.status === "active" ? "Deactivate" : "Activate"}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => window.confirm("Delete this enrolment?") && apiMutate(`/api/v1/course-enrollments?id=${en._id}`, "DELETE", null, "Enrolment deleted.")}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 4: Timetable */}
      {tab === "timetable" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Timetable Builder</CardTitle>
              <CardDescription>FR-018: Blocks Room and Teacher clashes</CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await apiMutate("/api/v1/schedules", "POST", {
                    targetType: "academic",
                    batchId: ttBatchId,
                    subjectId: ttSubjectId,
                    ...(ttStaffId ? { staffId: ttStaffId } : {}),
                    daysOfWeek: ttDays,
                    startTime: ttStart,
                    endTime: ttEnd,
                    place: ttPlace,
                  }, "Timetable slot added.")) {
                    setTtPlace("");
                  }
                }}
                className="space-y-3"
              >
                <div className="grid gap-3 sm:grid-cols-3">
                  <select value={ttBatchId} onChange={(e) => { setTtBatchId(e.target.value); setTtSubjectId(""); setTtStaffId(""); }} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                    <option value="">Select Batch *</option>
                    {batches.map((b) => <option key={b._id} value={b._id}>{b.name}{b.courseId?.name ? ` (${b.courseId.name})` : ""}</option>)}
                  </select>
                  <select value={ttSubjectId} onChange={(e) => { setTtSubjectId(e.target.value); setTtStaffId(""); }} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                    <option value="">Select Subject *</option>
                    {ttFilteredSubjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
                  </select>
                  <select value={ttStaffId} onChange={(e) => setTtStaffId(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                    <option value="">
                      {ttFilteredTeachers.filteredByMatch ? "Select Matching Teacher (optional)" : "Select Teacher (optional)"}
                    </option>
                    {ttFilteredTeachers.items.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>
                  <Input type="time" value={ttStart} onChange={(e) => setTtStart(e.target.value)} required />
                  <Input type="time" value={ttEnd} onChange={(e) => setTtEnd(e.target.value)} required />
                  <Input placeholder="Room / Lab *" value={ttPlace} onChange={(e) => setTtPlace(e.target.value)} required />
                </div>
                <div className="flex flex-wrap gap-3 text-xs">
                  {DAYS.map((d) => (
                    <label key={d} className="flex items-center gap-1.5">
                      <input type="checkbox" checked={ttDays.includes(d)} onChange={() => toggleDay(d)} />
                      {d}
                    </label>
                  ))}
                </div>
                <Button type="submit">Add Timetable Slot</Button>
              </form>
            </CardContent>
          </Card>

          <TimetableGrid slots={timetable} />

          {timetable.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Manage Timetable Slots</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {timetable.map((slot) => (
                  <div key={slot._id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-2.5 text-xs">
                    <div>
                      <span className="font-medium">{slot.subjectId?.name} ({slot.batchId?.name})</span> — {slot.daysOfWeek.join(", ")} {slot.startTime}-{slot.endTime} • {slot.place}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={slot.status} />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const nextPlace = window.prompt("New Room / Place:", slot.place);
                          if (nextPlace) apiMutate("/api/v1/schedules", "PATCH", { id: slot._id, place: nextPlace, status: "changed" }, "Slot updated.");
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => window.confirm("Delete this timetable slot?") && apiMutate(`/api/v1/schedules?id=${slot._id}`, "DELETE", null, "Timetable slot deleted.")}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* TAB 5: Promotions */}
      {tab === "promotions" && (
        <Card>
          <CardHeader>
            <CardTitle>Promote / Transfer Student</CardTitle>
            <CardDescription>Workflow 19: Closes old enrolment with endDate and creates new enrolment keeping history</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePromote} className="grid gap-3 sm:grid-cols-3">
              <select value={promEnrollmentId} onChange={(e) => setPromEnrollmentId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                <option value="">Select Active Enrolment *</option>
                {enrollments.filter((e) => e.status === "active").map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.studentId?.name} (Roll: {e.rollNumber}) — {e.batchId?.name}
                  </option>
                ))}
              </select>
              <select value={promMode} onChange={(e) => setPromMode(e.target.value as "promoted" | "transferred")} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                <option value="promoted">Promote</option>
                <option value="transferred">Transfer</option>
              </select>
              <select value={promSessionId} onChange={(e) => { setPromSessionId(e.target.value); setPromBatchId(""); }} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                <option value="">Target Session *</option>
                {sessions.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
              <select value={promCourseId} onChange={(e) => { setPromCourseId(e.target.value); setPromBatchId(""); }} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                <option value="">Target Course *</option>
                {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
              <select value={promBatchId} onChange={(e) => setPromBatchId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                <option value="">Target Batch *</option>
                {promFilteredBatches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
              </select>
              <Input placeholder="New Roll Number *" value={promRoll} onChange={(e) => setPromRoll(e.target.value)} required />
              <Button type="submit">Confirm {promMode === "promoted" ? "Promotion" : "Transfer"}</Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
