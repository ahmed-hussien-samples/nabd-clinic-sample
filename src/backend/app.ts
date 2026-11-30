import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { db } from './db.js';
import { authenticate, findUserByEmail, hashPassword, requireRole, signToken, verifyPassword } from './auth.js';

const app = express();
app.use(cors());
app.use(express.json());

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Email and password are required' });
  const user = findUserByEmail(parsed.data.email.trim().toLowerCase());
  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  const payload = { id: user.id, name: user.name, email: user.email, role: user.role, specialty: user.specialty };
  res.json({ token: signToken(payload), user: payload });
});

app.get('/api/auth/me', authenticate, (req, res) => res.json({ user: req.user }));

// ---------- Dashboard ----------
app.get('/api/dashboard', authenticate, (req, res) => {
  const today = String(req.query.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const month = today.slice(0, 7);

  const totalPatients = db.prepare('SELECT count(*) AS n FROM patients').get() as { n: number };
  const todayAppointments = db.prepare('SELECT count(*) AS n FROM appointments WHERE substr(start_at,1,10) = ? AND status NOT IN (\'cancelled\')').get(today) as { n: number };
  const waiting = db.prepare('SELECT count(*) AS n FROM appointments WHERE substr(start_at,1,10) = ? AND status IN (\'scheduled\',\'confirmed\',\'arrived\')').get(today) as { n: number };
  const monthRevenue = db.prepare(`SELECT coalesce(sum(p.amount),0) AS v FROM payments p WHERE substr(p.paid_at,1,7) = ?`).get(month) as { v: number };
  const outstanding = db.prepare(`
    SELECT coalesce(sum(i.total - coalesce((SELECT sum(amount) FROM payments WHERE invoice_id = i.id), 0)), 0) AS v
    FROM invoices i WHERE i.status IN ('unpaid','partial')`).get() as { v: number };

  const schedule = db.prepare(`
    SELECT a.id, a.start_at, a.end_at, a.status, a.notes,
           p.id AS patient_id, p.first_name, p.last_name, p.code AS patient_code, p.phone,
           u.name AS doctor_name, u.specialty,
           s.name_en AS service_en, s.name_ar AS service_ar, s.color AS service_color
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    JOIN users u ON u.id = a.doctor_id
    LEFT JOIN services s ON s.id = a.service_id
    WHERE substr(a.start_at,1,10) = ?
    ORDER BY a.start_at`).all(today);

  const week = db.prepare(`
    SELECT substr(start_at,1,10) AS day, count(*) AS n
    FROM appointments
    WHERE substr(start_at,1,10) BETWEEN date(?, '-6 days') AND ?
    GROUP BY day ORDER BY day`).all(today, today) as { day: string; n: number }[];

  const recentInvoices = db.prepare(`
    SELECT i.id, i.number, i.total, i.status, i.issue_date, p.first_name, p.last_name,
           coalesce((SELECT sum(amount) FROM payments WHERE invoice_id = i.id), 0) AS paid
    FROM invoices i JOIN patients p ON p.id = i.patient_id
    ORDER BY i.issue_date DESC, i.id DESC LIMIT 5`).all();

  res.json({
    date: today,
    stats: {
      totalPatients: totalPatients.n,
      todayAppointments: todayAppointments.n,
      waiting: waiting.n,
      monthRevenue: monthRevenue.v,
      outstanding: outstanding.v,
    },
    schedule,
    week,
    recentInvoices,
  });
});

// ---------- Patients ----------
const patientSchema = z.object({
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  phone: z.string().min(4),
  email: z.string().email().optional().or(z.literal('')),
  gender: z.enum(['male', 'female', 'other']).optional(),
  dob: z.string().optional(),
  address: z.string().optional(),
  blood_type: z.string().optional(),
  allergies: z.string().optional(),
  notes: z.string().optional(),
});

function nextPatientCode() {
  const row = db.prepare(`SELECT count(*) AS n FROM patients`).get() as { n: number };
  return `P-${String(row.n + 1).padStart(4, '0')}`;
}

app.get('/api/patients', authenticate, (req, res) => {
  const q = String(req.query.q || '').trim();
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const rows = q
    ? db.prepare(`SELECT * FROM patients WHERE first_name LIKE ? OR last_name LIKE ? OR phone LIKE ? OR code LIKE ?
        ORDER BY created_at DESC LIMIT ?`).all(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, limit)
    : db.prepare(`SELECT * FROM patients ORDER BY created_at DESC LIMIT ?`).all(limit);
  const count = db.prepare('SELECT count(*) AS n FROM patients').get() as { n: number };
  res.json({ patients: rows, total: count.n });
});

app.post('/api/patients', authenticate, requireRole('admin', 'receptionist'), (req, res) => {
  const parsed = patientSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please fill the required patient fields', issues: parsed.error.issues });
  const d = parsed.data;
  const info = db.prepare(`INSERT INTO patients (code, first_name, last_name, phone, email, gender, dob, address, blood_type, allergies, notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(nextPatientCode(), d.first_name, d.last_name, d.phone, d.email || null, d.gender || null,
    d.dob || null, d.address || null, d.blood_type || null, d.allergies || null, d.notes || null);
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ patient });
});

app.get('/api/patients/:id', authenticate, (req, res) => {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });
  const records = db.prepare(`SELECT r.*, u.name AS doctor_name FROM medical_records r JOIN users u ON u.id = r.doctor_id
    WHERE r.patient_id = ? ORDER BY r.visit_date DESC, r.id DESC`).all(req.params.id);
  const appointments = db.prepare(`SELECT a.*, u.name AS doctor_name, s.name_en AS service_en, s.name_ar AS service_ar
    FROM appointments a JOIN users u ON u.id = a.doctor_id LEFT JOIN services s ON s.id = a.service_id
    WHERE a.patient_id = ? ORDER BY a.start_at DESC LIMIT 20`).all(req.params.id);
  const invoices = db.prepare(`SELECT i.*, coalesce((SELECT sum(amount) FROM payments WHERE invoice_id = i.id),0) AS paid
    FROM invoices i WHERE i.patient_id = ? ORDER BY i.issue_date DESC`).all(req.params.id);
  res.json({ patient, records, appointments, invoices });
});

app.patch('/api/patients/:id', authenticate, requireRole('admin', 'receptionist'), (req, res) => {
  const parsed = patientSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid patient data' });
  const fields = Object.entries(parsed.data).filter(([, v]) => v !== undefined);
  if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
  const set = fields.map(([k]) => `${k} = ?`).join(', ');
  db.prepare(`UPDATE patients SET ${set} WHERE id = ?`).run(...fields.map(([, v]) => (v === '' ? null : v)), req.params.id);
  res.json({ patient: db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id) });
});

const recordSchema = z.object({
  visit_date: z.string().min(4),
  chief_complaint: z.string().optional(),
  diagnosis: z.string().optional(),
  treatment: z.string().optional(),
  bp: z.string().optional(),
  pulse: z.number().int().optional().nullable(),
  temperature: z.number().optional().nullable(),
  weight: z.number().optional().nullable(),
  notes: z.string().optional(),
  appointment_id: z.number().int().optional().nullable(),
});

app.post('/api/patients/:id/records', authenticate, requireRole('admin', 'doctor'), (req, res) => {
  const parsed = recordSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Visit date is required' });
  const d = parsed.data;
  const info = db.prepare(`INSERT INTO medical_records (patient_id, doctor_id, appointment_id, visit_date, chief_complaint, diagnosis, treatment, bp, pulse, temperature, weight, notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(req.params.id, req.user!.id, d.appointment_id ?? null, d.visit_date, d.chief_complaint ?? null,
    d.diagnosis ?? null, d.treatment ?? null, d.bp ?? null, d.pulse ?? null, d.temperature ?? null, d.weight ?? null, d.notes ?? null);
  res.status(201).json({ record: db.prepare('SELECT * FROM medical_records WHERE id = ?').get(info.lastInsertRowid) });
});

// ---------- Appointments ----------
const apptSchema = z.object({
  patient_id: z.number().int(),
  doctor_id: z.number().int(),
  service_id: z.number().int().nullable().optional(),
  start_at: z.string().min(10),
  notes: z.string().optional(),
});

const SLOT_MIN = 15;

function addMinutes(local: string, minutes: number) {
  const [d, t] = local.split('T');
  const [y, mo, da] = d.split('-').map(Number);
  const [h, mi] = t.split(':').map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, da, h, mi + minutes));
  return `${dt.toISOString().slice(0, 10)}T${dt.toISOString().slice(11, 16)}`;
}

app.get('/api/appointments', authenticate, (req, res) => {
  const date = String(req.query.date || '').slice(0, 10);
  const from = String(req.query.from || date || '').slice(0, 10);
  const to = String(req.query.to || date || '').slice(0, 10);
  const status = String(req.query.status || '');
  const rows = db.prepare(`
    SELECT a.*, p.first_name, p.last_name, p.code AS patient_code, p.phone,
           u.name AS doctor_name, u.specialty,
           s.name_en AS service_en, s.name_ar AS service_ar, s.color AS service_color, s.duration_min
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    JOIN users u ON u.id = a.doctor_id
    LEFT JOIN services s ON s.id = a.service_id
    WHERE substr(a.start_at,1,10) BETWEEN ? AND ?
      ${status ? 'AND a.status = ?' : ''}
    ORDER BY a.start_at`).all(...(status ? [from, to, status] : [from, to]));
  res.json({ appointments: rows });
});

app.post('/api/appointments', authenticate, requireRole('admin', 'receptionist'), (req, res) => {
  const parsed = apptSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Patient, doctor and time are required' });
  const d = parsed.data;
  const service = d.service_id ? (db.prepare('SELECT * FROM services WHERE id = ?').get(d.service_id) as { duration_min: number } | undefined) : undefined;
  const end = addMinutes(d.start_at, service?.duration_min || SLOT_MIN);
  const clash = db.prepare(`SELECT id FROM appointments WHERE doctor_id = ? AND status != 'cancelled'
    AND start_at < ? AND end_at > ?`).get(d.doctor_id, end, d.start_at);
  if (clash) return res.status(409).json({ error: 'That doctor already has an appointment in this slot' });
  const info = db.prepare(`INSERT INTO appointments (patient_id, doctor_id, service_id, start_at, end_at, notes)
    VALUES (?,?,?,?,?,?)`).run(d.patient_id, d.doctor_id, d.service_id ?? null, d.start_at, end, d.notes ?? null);
  res.status(201).json({ appointment: db.prepare('SELECT * FROM appointments WHERE id = ?').get(info.lastInsertRowid) });
});

app.patch('/api/appointments/:id', authenticate, requireRole('admin', 'receptionist', 'doctor'), (req, res) => {
  const schema = z.object({
    status: z.enum(['scheduled', 'confirmed', 'arrived', 'completed', 'cancelled', 'no_show']).optional(),
    start_at: z.string().optional(),
    notes: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid appointment update' });
  const current = db.prepare('SELECT * FROM appointments WHERE id = ?').get(req.params.id) as any;
  if (!current) return res.status(404).json({ error: 'Appointment not found' });
  const start = parsed.data.start_at || current.start_at;
  let end = current.end_at;
  if (parsed.data.start_at) {
    const duration = Math.max(5, Math.round((new Date(current.end_at).getTime() - new Date(current.start_at).getTime()) / 60000));
    end = addMinutes(start, duration);
    const clash = db.prepare(`SELECT id FROM appointments WHERE doctor_id = ? AND id != ? AND status != 'cancelled'
      AND start_at < ? AND end_at > ?`).get(current.doctor_id, current.id, end, start);
    if (clash) return res.status(409).json({ error: 'That doctor already has an appointment in this slot' });
  }
  db.prepare('UPDATE appointments SET status = ?, start_at = ?, end_at = ?, notes = ? WHERE id = ?')
    .run(parsed.data.status || current.status, start, end, parsed.data.notes ?? current.notes, current.id);
  res.json({ appointment: db.prepare('SELECT * FROM appointments WHERE id = ?').get(current.id) });
});

// ---------- Staff & services ----------
app.get('/api/staff', authenticate, requireRole('admin'), (_req, res) => {
  const staff = db.prepare(`SELECT id, name, email, role, specialty, phone, active FROM users ORDER BY role, name`).all();
  res.json({ staff });
});

const staffSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  role: z.enum(['admin', 'doctor', 'receptionist']),
  specialty: z.string().optional(),
  phone: z.string().optional(),
  password: z.string().min(6).optional(),
});

app.post('/api/staff', authenticate, requireRole('admin'), (req, res) => {
  const parsed = staffSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Name, email and role are required' });
  const d = parsed.data;
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(d.email.toLowerCase());
  if (exists) return res.status(409).json({ error: 'That email is already used' });
  const info = db.prepare('INSERT INTO users (name, email, password_hash, role, specialty, phone) VALUES (?,?,?,?,?,?)')
    .run(d.name, d.email.toLowerCase(), hashPassword(d.password || 'clinic1234'), d.role, d.specialty || null, d.phone || null);
  res.status(201).json({ staff: db.prepare('SELECT id, name, email, role, specialty, phone, active FROM users WHERE id = ?').get(info.lastInsertRowid) });
});

app.patch('/api/staff/:id', authenticate, requireRole('admin'), (req, res) => {
  const schema = z.object({ name: z.string().optional(), specialty: z.string().optional(), phone: z.string().optional(), active: z.boolean().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid staff update' });
  const cur = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as any;
  if (!cur) return res.status(404).json({ error: 'Staff member not found' });
  const d = parsed.data;
  db.prepare('UPDATE users SET name = ?, specialty = ?, phone = ?, active = ? WHERE id = ?')
    .run(d.name ?? cur.name, d.specialty ?? cur.specialty, d.phone ?? cur.phone, d.active === undefined ? cur.active : Number(d.active), cur.id);
  res.json({ staff: db.prepare('SELECT id, name, email, role, specialty, phone, active FROM users WHERE id = ?').get(cur.id) });
});

app.get('/api/doctors', authenticate, (_req, res) => {
  const doctors = db.prepare("SELECT id, name, specialty FROM users WHERE role = 'doctor' AND active = 1 ORDER BY name").all();
  res.json({ doctors });
});

app.get('/api/services', authenticate, (_req, res) => {
  res.json({ services: db.prepare('SELECT * FROM services ORDER BY name_en').all() });
});

app.post('/api/services', authenticate, requireRole('admin'), (req, res) => {
  const schema = z.object({ name_en: z.string().min(2), name_ar: z.string().min(1), duration_min: z.number().int().min(5).max(240), price: z.number().min(0) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Service name, duration and price are required' });
  const d = parsed.data;
  const info = db.prepare('INSERT INTO services (name_en, name_ar, duration_min, price) VALUES (?,?,?,?)').run(d.name_en, d.name_ar, d.duration_min, d.price);
  res.status(201).json({ service: db.prepare('SELECT * FROM services WHERE id = ?').get(info.lastInsertRowid) });
});

app.patch('/api/services/:id', authenticate, requireRole('admin'), (req, res) => {
  const schema = z.object({ name_en: z.string().optional(), name_ar: z.string().optional(), duration_min: z.number().int().optional(), price: z.number().optional(), active: z.boolean().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid service update' });
  const cur = db.prepare('SELECT * FROM services WHERE id = ?').get(req.params.id) as any;
  if (!cur) return res.status(404).json({ error: 'Service not found' });
  const d = parsed.data;
  db.prepare('UPDATE services SET name_en=?, name_ar=?, duration_min=?, price=?, active=? WHERE id=?')
    .run(d.name_en ?? cur.name_en, d.name_ar ?? cur.name_ar, d.duration_min ?? cur.duration_min, d.price ?? cur.price, d.active === undefined ? cur.active : Number(d.active), cur.id);
  res.json({ service: db.prepare('SELECT * FROM services WHERE id = ?').get(cur.id) });
});

// ---------- Billing ----------
function recalcInvoice(invoiceId: number) {
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId) as any;
  if (!inv) return null;
  const items = db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ?').all(invoiceId) as any[];
  const subtotal = items.reduce((sum, it) => sum + it.qty * it.unit_price, 0);
  const total = Math.max(0, subtotal - inv.discount) * (1 + inv.tax_rate / 100);
  const paid = (db.prepare('SELECT coalesce(sum(amount),0) AS v FROM payments WHERE invoice_id = ?').get(invoiceId) as { v: number }).v;
  let status = inv.status;
  if (status !== 'void' && status !== 'draft') {
    status = paid <= 0 ? 'unpaid' : paid + 0.005 >= total ? 'paid' : 'partial';
  }
  db.prepare('UPDATE invoices SET subtotal = ?, total = ?, status = ? WHERE id = ?').run(subtotal, Number(total.toFixed(2)), status, invoiceId);
  return { ...inv, subtotal, total: Number(total.toFixed(2)), status, paid };
}

app.get('/api/invoices', authenticate, requireRole('admin', 'receptionist'), (req, res) => {
  const status = String(req.query.status || '');
  const rows = db.prepare(`SELECT i.*, p.first_name, p.last_name, p.code AS patient_code,
      coalesce((SELECT sum(amount) FROM payments WHERE invoice_id = i.id), 0) AS paid
    FROM invoices i JOIN patients p ON p.id = i.patient_id
    ${status ? 'WHERE i.status = ?' : ''}
    ORDER BY i.issue_date DESC, i.id DESC LIMIT 200`).all(...(status ? [status] : []));
  res.json({ invoices: rows });
});

app.post('/api/invoices', authenticate, requireRole('admin', 'receptionist'), (req, res) => {
  const schema = z.object({
    patient_id: z.number().int(),
    appointment_id: z.number().int().nullable().optional(),
    issue_date: z.string().min(10),
    due_date: z.string().optional(),
    discount: z.number().min(0).default(0),
    tax_rate: z.number().min(0).max(100).default(0),
    notes: z.string().optional(),
    items: z.array(z.object({ description: z.string().min(1), qty: z.number().positive(), unit_price: z.number().min(0) })).min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Patient and at least one line item are required' });
  const d = parsed.data;
  const count = (db.prepare('SELECT count(*) AS n FROM invoices').get() as { n: number }).n;
  const number = `INV-${new Date(d.issue_date).getFullYear()}-${String(count + 1).padStart(4, '0')}`;
  const create = db.transaction(() => {
    const info = db.prepare(`INSERT INTO invoices (number, patient_id, appointment_id, status, issue_date, due_date, discount, tax_rate, notes)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(number, d.patient_id, d.appointment_id ?? null, 'unpaid', d.issue_date, d.due_date ?? null, d.discount, d.tax_rate, d.notes ?? null);
    const id = Number(info.lastInsertRowid);
    const insItem = db.prepare('INSERT INTO invoice_items (invoice_id, description, qty, unit_price) VALUES (?,?,?,?)');
    for (const it of d.items) insItem.run(id, it.description, it.qty, it.unit_price);
    recalcInvoice(id);
    return id;
  });
  const id = create();
  res.status(201).json({ invoice: getInvoice(id) });
});

function getInvoice(id: number | string) {
  const invoice = db.prepare(`SELECT i.*, p.first_name, p.last_name, p.code AS patient_code, p.phone, p.address,
      coalesce((SELECT sum(amount) FROM payments WHERE invoice_id = i.id), 0) AS paid
    FROM invoices i JOIN patients p ON p.id = i.patient_id WHERE i.id = ?`).get(id) as any;
  if (!invoice) return null;
  invoice.items = db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ?').all(id);
  invoice.payments = db.prepare('SELECT * FROM payments WHERE invoice_id = ? ORDER BY paid_at').all(id);
  return invoice;
}

app.get('/api/invoices/:id', authenticate, requireRole('admin', 'receptionist'), (req, res) => {
  const invoice = getInvoice(req.params.id);
  if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
  res.json({ invoice });
});

app.post('/api/invoices/:id/payments', authenticate, requireRole('admin', 'receptionist'), (req, res) => {
  const schema = z.object({ amount: z.number().positive(), method: z.enum(['cash', 'card', 'transfer']).default('cash'), paid_at: z.string(), note: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'A payment amount is required' });
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id) as any;
  if (!inv) return res.status(404).json({ error: 'Invoice not found' });
  if (inv.status === 'void') return res.status(400).json({ error: 'This invoice is void' });
  db.prepare('INSERT INTO payments (invoice_id, amount, method, paid_at, note) VALUES (?,?,?,?,?)')
    .run(inv.id, parsed.data.amount, parsed.data.method, parsed.data.paid_at, parsed.data.note ?? null);
  recalcInvoice(inv.id);
  res.status(201).json({ invoice: getInvoice(inv.id) });
});

app.patch('/api/invoices/:id', authenticate, requireRole('admin'), (req, res) => {
  const schema = z.object({ status: z.enum(['draft', 'unpaid', 'void']).optional(), discount: z.number().min(0).optional(), notes: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid invoice update' });
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id) as any;
  if (!inv) return res.status(404).json({ error: 'Invoice not found' });
  db.prepare('UPDATE invoices SET discount = ?, notes = ? WHERE id = ?').run(parsed.data.discount ?? inv.discount, parsed.data.notes ?? inv.notes, inv.id);
  if (parsed.data.status) db.prepare('UPDATE invoices SET status = ? WHERE id = ?').run(parsed.data.status, inv.id);
  else recalcInvoice(inv.id);
  res.json({ invoice: getInvoice(inv.id) });
});

// ---------- Settings ----------
app.get('/api/settings', authenticate, (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  res.json({ settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
});

app.patch('/api/settings', authenticate, requireRole('admin'), (req, res) => {
  const schema = z.record(z.string());
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid settings payload' });
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  const tx = db.transaction(() => { for (const [k, v] of Object.entries(parsed.data)) upsert.run(k, v); });
  tx();
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  res.json({ settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));

export { app };
