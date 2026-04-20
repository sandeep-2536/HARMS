# 🏥 HARMS — Hospital Appointment & Resource Management System

A full-stack **Node.js + Express + MongoDB + EJS** web application with strict MVC architecture, role-based access control, and automatic nurse assignment logic.

---

## 📁 Project Structure

```
harms/
├── app.js                        # Express entry point
├── package.json
├── .env                          # Environment variables
│
├── config/
│   ├── db.js                     # MongoDB connection
│   └── seed.js                   # Sample data seeder
│
├── models/                       # Mongoose schemas
│   ├── User.js                   # All roles (patient/doctor/nurse/admin)
│   ├── Doctor.js                 # Doctor profile + availability slots
│   ├── Nurse.js                  # Nurse profile + assignments
│   └── Appointment.js            # Appointment lifecycle
│
├── controllers/                  # Business logic
│   ├── authController.js
│   ├── patientController.js
│   ├── doctorController.js
│   ├── nurseController.js
│   └── adminController.js
│
├── routes/                       # RESTful routes
│   ├── auth.js                   # /auth/*
│   ├── patient.js                # /patient/*
│   ├── doctor.js                 # /doctor/*
│   ├── nurse.js                  # /nurse/*
│   ├── admin.js                  # /admin/*
│   └── appointments.js           # /appointments/:id
│
├── middlewares/
│   └── auth.js                   # ensureAuthenticated, ensureRole()
│
├── views/
│   ├── layouts/                  # Role-specific EJS layouts
│   │   ├── main.ejs
│   │   ├── auth.ejs
│   │   ├── patient.ejs           # Blue sidebar
│   │   ├── doctor.ejs            # Green sidebar
│   │   ├── nurse.ejs             # Purple sidebar
│   │   └── admin.ejs             # Dark sidebar
│   ├── auth/                     # login.ejs, register.ejs
│   ├── patient/                  # dashboard, doctors, book-appointment, appointments, profile
│   ├── doctor/                   # dashboard, appointments, availability, schedule, profile
│   ├── nurse/                    # dashboard, appointments, schedule, profile
│   ├── admin/                    # dashboard, users, add-user, edit-user, appointments, doctors, nurses
│   ├── home.ejs
│   ├── appointment-detail.ejs
│   ├── 404.ejs
│   └── error.ejs
│
└── public/                       # Static assets (css/js/images)
```

---

## ⚙️ Setup Instructions

### Prerequisites
- **Node.js** v16+ ([download](https://nodejs.org))
- **MongoDB** v5+ running locally on `localhost:27017` ([download](https://www.mongodb.com/try/download/community))

### 1. Clone / Extract
```bash
# Extract the archive
tar -xzf harms.tar.gz
cd harms
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment
Edit `.env` (already created):
```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/harms
SESSION_SECRET=harms_super_secret_key_2024
NODE_ENV=development
```

### 4. Seed the Database
```bash
npm run seed
```
This creates all demo users, doctor profiles, nurse profiles, and sample appointments.

### 5. Start the Server
```bash
# Development (auto-reload)
npm run dev

# Production
npm start
```

Open: **http://localhost:3000**

---

## 🔐 Demo Login Credentials

| Role    | Email                  | Password   |
|---------|------------------------|------------|
| Admin   | admin@harms.com        | admin123   |
| Doctor  | doctor@harms.com       | doctor123  |
| Doctor  | doctor2@harms.com      | doctor123  |
| Doctor  | doctor3@harms.com      | doctor123  |
| Nurse   | nurse@harms.com        | nurse123   |
| Nurse   | nurse2@harms.com       | nurse123   |
| Patient | patient@harms.com      | patient123 |
| Patient | patient2@harms.com     | patient123 |

---

## 🔄 Appointment Flow (Critical Logic)

```
1. Patient searches doctors by specialization
2. Patient selects an available time slot
3. System checks slot availability (not booked)
4. If available → Appointment created (status: pending)
         → Slot marked as booked
5. Doctor reviews pending requests
6. Doctor accepts:
         → Status: approved
         → System scans all nurses for conflict-free availability
         → First available nurse auto-assigned
         → nurse.assignedAppointments updated
7. Doctor rejects:
         → Status: rejected
         → Slot freed up (isBooked = false)
8. Patient can cancel pending/approved appointments
         → Slot freed, nurse unassigned
9. Doctor marks appointment complete
         → Status: completed
```

---

## 👥 Role Capabilities

### Patient
- Register / Login
- Search doctors (by name, specialization)
- View available time slots
- Book appointment with reason
- View appointment history (with filters + pagination)
- Cancel pending or approved appointments
- View nurse assignment after approval
- Update profile

### Doctor
- Login
- Set availability (add/remove time slots by date + time)
- View pending appointment requests
- Approve appointments (with optional notes) — triggers auto nurse assignment
- Reject appointments (with reason) — frees slot
- Mark appointments as completed
- View weekly schedule (7-day calendar view)
- Filter appointments by status/date
- Update professional profile

### Nurse
- Login
- View auto-assigned appointments (read-only)
- Weekly schedule view
- Filter assignments by date
- Update profile

### Admin
- Full user management (CRUD for all roles)
- Add doctors/nurses with role-specific profiles
- Activate/deactivate accounts (soft delete)
- View all appointments system-wide (with filters + pagination)
- Doctor and Nurse directory views
- Dashboard with weekly bar chart stats

---

## 🗄️ Database Models

### User
```js
{ name, email, password (bcrypt), role, phone, isActive, createdAt }
```

### Doctor
```js
{ userId (ref User), specialization, department, qualification,
  experience, consultationFee, rating,
  availability: [{ date, time, isBooked }] }
```

### Nurse
```js
{ userId (ref User), department, qualification, shift,
  availability: [{ date, time, isAssigned }],
  assignedAppointments: [ref Appointment] }
```

### Appointment
```js
{ patientId, doctorId, nurseId,
  date, time, status, reason,
  notes, doctorNotes, rejectionReason,
  createdAt, updatedAt }
```

---

## 🛣️ RESTful Routes

| Method | Route | Description |
|--------|-------|-------------|
| GET    | `/` | Home / redirect to dashboard |
| GET    | `/auth/login` | Login page |
| POST   | `/auth/login` | Process login |
| GET    | `/auth/register` | Register page |
| POST   | `/auth/register` | Process registration |
| GET    | `/auth/logout` | Logout |
| GET    | `/patient/dashboard` | Patient dashboard |
| GET    | `/patient/doctors` | Browse doctors (search/filter) |
| GET    | `/patient/doctors/:id/slots` | View doctor slots |
| POST   | `/patient/appointments/book` | Book appointment |
| GET    | `/patient/appointments` | Appointment history (paginated) |
| POST   | `/patient/appointments/:id/cancel` | Cancel appointment |
| GET    | `/doctor/dashboard` | Doctor dashboard |
| GET    | `/doctor/availability` | Manage availability |
| POST   | `/doctor/availability/add` | Add time slots |
| DELETE | `/doctor/availability/:slotId` | Remove a slot |
| GET    | `/doctor/appointments` | View appointments |
| POST   | `/doctor/appointments/:id/approve` | Approve + assign nurse |
| POST   | `/doctor/appointments/:id/reject` | Reject appointment |
| POST   | `/doctor/appointments/:id/complete` | Mark complete |
| GET    | `/doctor/schedule` | Weekly schedule |
| GET    | `/nurse/dashboard` | Nurse dashboard |
| GET    | `/nurse/appointments` | Assigned appointments |
| GET    | `/nurse/schedule` | Weekly schedule |
| GET    | `/admin/dashboard` | Admin dashboard |
| GET    | `/admin/users` | All users (search/filter/paginate) |
| GET    | `/admin/users/add` | Add user form |
| POST   | `/admin/users/add` | Create user |
| GET    | `/admin/users/:id/edit` | Edit user form |
| POST   | `/admin/users/:id/edit` | Update user |
| DELETE | `/admin/users/:id` | Deactivate user |
| GET    | `/admin/appointments` | All appointments |
| GET    | `/admin/doctors` | Doctors overview |
| GET    | `/admin/nurses` | Nurses overview |
| GET    | `/appointments/:id` | Detail view (role-aware) |

---

## 🎨 UI Design

Each role has a **distinct color-coded portal**:
- **Patient** — Sky Blue (`#0c4a6e` sidebar)
- **Doctor** — Forest Green (`#14532d` sidebar)
- **Nurse** — Deep Purple (`#581c87` sidebar)
- **Admin** — Charcoal/Dark (`#1c1917` sidebar)

All using **Tailwind CSS CDN** with **DM Serif Display** + **DM Sans** typography.

---

## 🔐 Security Features

- **bcryptjs** password hashing (salt rounds: 10)
- **express-session** with configurable secret
- **Role-based middleware** — each route group protected by `ensureRole()`
- **Soft delete** for users (deactivate, not hard delete)
- **Input validation** in controllers
- **Ownership checks** — patients/doctors can only access their own data

---

## 💡 Extra Features Implemented

- ✅ Flash messages (success / error) on every action
- ✅ Pagination on all list views (10-15 per page)
- ✅ Date + status filtering on appointment lists
- ✅ Doctor search by name + specialization
- ✅ Weekly schedule calendar (7-day grid) for doctors and nurses
- ✅ Auto nurse assignment with conflict detection
- ✅ Role-aware appointment detail page
- ✅ Admin weekly bar chart dashboard
- ✅ Responsive layout with sticky header + scrollable sidebar
- ✅ Method override for PUT/DELETE in HTML forms
- ✅ Available slot count displayed on doctor cards
- ✅ Demo credentials shown on login page

---

## 🔧 Troubleshooting

**MongoDB connection refused**
```bash
# Start MongoDB service
sudo systemctl start mongod       # Linux
brew services start mongodb-community  # macOS
```

**Port already in use**
```bash
# Change PORT in .env
PORT=4000
```

**Session not persisting**
- Ensure `SESSION_SECRET` is set in `.env`
- Check that cookies are enabled in your browser

**Seed fails with duplicate key error**
```bash
# The seeder deletes all data before re-seeding — safe to re-run
npm run seed
```
