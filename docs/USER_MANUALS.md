# Role User Manuals — Nitya Sundaram ERP

## 1. Super Admin
- **Console**: `/super-admin`
- **Capabilities**: Full access to all Admin & Management features plus exclusive system controls:
  - **Admins (`/super-admin/admins`)**: Create, edit, activate/deactivate Admin accounts.
  - **Roles & Settings (`/super-admin/roles`, `/admin/settings`)**: Manage institution settings and role permissions.
  - **Security, Integrations & Backups (`/super-admin/security`, `/super-admin/integrations`, `/super-admin/backups`)**: Monitor SMTP, Cloudinary, SMS DLT, Razorpay, and backup readiness.
  - **Audit Logs (`/super-admin/audit`)**: View and export immutable system audit trails.

## 2. Admin
- **Console**: `/admin`
- **Core Workflows**:
  - **Students (`/admin/students`)**: Approve/reject admissions, assign `Normal` / `Course` / dual types, bulk CSV/Excel import, deactivate accounts preserving history.
  - **Parents (`/admin/parents`)** & **Teachers (`/admin/teachers`)**: Verify parent-child links & DPDP guardian consent; manage teacher profiles.
  - **Activities (`/admin/activities`)** & **Academics (`/admin/academics`)**: Configure activities, sessions, courses, batches, subjects, timetables, and promotions/transfers.
  - **Attendance (`/admin/attendance`)**: Manage holidays, review `24h+` attendance edit requests, monitor `<75%` low attendance, and approve parent leave requests.
  - **Exams & Approvals (`/admin/exams`, `/admin/approvals`)**: Schedule exams, upload Cloudinary question papers with release dates, approve/return marks, and publish versioned results.
  - **Notices, Documents, Reports & Fees (`/admin/notices`, `/admin/documents`, `/admin/reports`, `/admin/fees`)**: Approve/publish notices & Cloudinary study materials, export `.xlsx`/PDF reports, and record fee payments.

## 3. Teacher
- **Console**: `/teacher`
- **Core Workflows**:
  - **Attendance (`/teacher/attendance`)**: 1-click Present/Absent/Late/Excused marking for assigned Activity groups and Academic batches (24h edit window).
  - **Marks (`/teacher/marks`)**: Grid entry + CSV import with max-mark validation and Submit for Admin approval.
  - **Uploads, Remarks, Notices & Queries (`/teacher/uploads`, `/teacher/remarks`, `/teacher/notices`, `/teacher/queries`)**: Upload PDF/image study materials to Cloudinary, record activity participation remarks, draft notices, and reply to parent queries.

## 4. Student (Normal, Course, or Dual-Type)
- **Console**: `/student`
- **Dual-Mode Switcher**: Dual-type students can toggle between **Normal** and **Course** views in the top bar.
- **Core Pages**: Activities, Course & Batch, Attendance (`<75%` indicator), Schedule/Timetable, Exams, Question Bank (hidden until release time), Study Materials (Cloudinary signed downloads), Results & PDF Report Cards, Notices, Notifications, Fees, Profile Photo upload, and Support.

## 5. Parent
- **Console**: `/parent`
- **Core Workflows**: Link children & record DPDP guardian consent (`/parent/consent`), submit leave requests (`/parent/leave`), and send structured queries to Teachers or Admin (`/parent/queries`).

## 6. Management
- **Console**: `/management`
- **Capabilities**: Strictly view-only executive dashboards for Overview, Attendance, Performance, Reports (`.xlsx`/PDF export), and Finance.
