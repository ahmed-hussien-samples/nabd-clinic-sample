import { db, openDb } from './db.js';
import { hashPassword } from './auth.js';

// Sample data for the demo clinic. Everything here is fictional.
function iso(d: Date) {
  return d.toISOString();
}
function day(offset: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d;
}
function at(offset: number, hour: number, minute = 0) {
  const d = day(offset);
  d.setHours(hour, minute, 0, 0); // normalises minute overflow (e.g. 10:75 -> 11:15)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function dateStr(offset: number) {
  return at(offset, 12).slice(0, 10);
}

export function seed(target = db) {
  target.exec(`
    DELETE FROM payments; DELETE FROM invoice_items; DELETE FROM invoices;
    DELETE FROM medical_records; DELETE FROM appointments; DELETE FROM patients;
    DELETE FROM services; DELETE FROM users; DELETE FROM settings;
    DELETE FROM sqlite_sequence;
  `);

  const users = [
    ['Dr. Nadia Farouk', 'admin@clinic.demo', 'admin1234', 'admin', 'Dermatology', '+20 100 111 2233'],
    ['Dr. Sherif Kamal', 'sherif@clinic.demo', 'doctor1234', 'doctor', 'Cardiology', '+20 100 222 3344'],
    ['Dr. Laila Hassan', 'laila@clinic.demo', 'doctor1234', 'doctor', 'Pediatrics', '+20 100 333 4455'],
    ['Mariam Adel', 'reception@clinic.demo', 'reception1234', 'receptionist', null, '+20 100 444 5566'],
  ];
  const insUser = target.prepare('INSERT INTO users (name, email, password_hash, role, specialty, phone) VALUES (?,?,?,?,?,?)');
  const userIds: number[] = [];
  for (const [name, email, pass, role, specialty, phone] of users) {
    const info = insUser.run(name, email, hashPassword(pass), role, specialty, phone);
    userIds.push(Number(info.lastInsertRowid));
  }
  const [admin, doc1, doc2, reception] = userIds;

  const services: [string, string, number, number][] = [
    ['New consultation', 'استشارة جديدة', 30, 350],
    ['Follow-up visit', 'زيارة متابعة', 20, 200],
    ['Skin screening', 'فحص الجلد', 45, 500],
    ['ECG', 'رسم قلب', 15, 250],
    ['Dressing change', 'تغيير ضمادة', 15, 150],
    ['Child vaccination', 'تطعيم أطفال', 20, 300],
    ['Lab panel', 'تحاليل شاملة', 10, 400],
  ];
  const insService = target.prepare('INSERT INTO services (name_en, name_ar, duration_min, price, color) VALUES (?,?,?,?,?)');
  const serviceIds: number[] = [];
  const colors = ['teal', 'blue', 'violet', 'amber', 'rose', 'green', 'slate'];
  services.forEach((s, i) => {
    serviceIds.push(Number(insService.run(s[0], s[1], s[2], s[3], colors[i % colors.length]).lastInsertRowid));
  });

  const patients: [string, string, string, string, string, string, string, string][] = [
    ['Ahmed', 'El-Sayed', '+20 101 234 5678', 'male', '1988-04-12', 'Smouha, Alexandria', 'O+', 'Penicillin'],
    ['Mona', 'Ibrahim', '+20 102 345 6789', 'female', '1992-09-30', 'Sidi Gaber, Alexandria', 'A+', ''],
    ['Youssef', 'Hassan', '+20 103 456 7890', 'male', '1975-01-08', 'Miami, Alexandria', 'B+', 'Dust'],
    ['Salma', 'Adel', '+20 104 567 8901', 'female', '2001-06-21', 'Smouha, Alexandria', 'AB+', ''],
    ['Omar', 'Khaled', '+20 105 678 9012', 'male', '1969-11-02', 'Sporting, Alexandria', 'O-', 'Aspirin'],
    ['Nour', 'Mostafa', '+20 106 789 0123', 'female', '1997-03-17', 'Roushdy, Alexandria', 'A-', ''],
    ['Karim', 'Fahmy', '+20 107 890 1234', 'male', '1983-07-25', 'Glim, Alexandria', 'B-', ''],
    ['Hana', 'Samir', '+20 108 901 2345', 'female', '2015-12-09', 'Smouha, Alexandria', 'O+', 'Peanuts'],
    ['Mostafa', 'Ali', '+20 109 012 3456', 'male', '1990-02-14', 'Sidi Gaber, Alexandria', 'A+', ''],
    ['Dina', 'Fouad', '+20 110 123 4567', 'female', '1986-08-05', 'Kafr Abdo, Alexandria', 'AB-', ''],
    ['Tarek', 'Nabil', '+20 111 234 5678', 'male', '1958-05-19', 'Miami, Alexandria', 'O+', 'Ibuprofen'],
    ['Aya', 'Mahmoud', '+20 112 345 6789', 'female', '1999-10-27', 'Roushdy, Alexandria', 'A+', ''],
    ['Hassan', 'Gamal', '+20 113 456 7890', 'male', '1979-03-03', 'Sporting, Alexandria', 'B+', ''],
    ['Farida', 'Ashraf', '+20 114 567 8901', 'female', '2012-01-15', 'Glim, Alexandria', 'O+', ''],
    ['Mahmoud', 'Rashad', '+20 115 678 9012', 'male', '1994-09-08', 'Smouha, Alexandria', 'A-', ''],
    ['Layla', 'Hany', '+20 116 789 0123', 'female', '1981-06-30', 'Kafr Abdo, Alexandria', 'B-', 'Latex'],
    ['Ibrahim', 'Saad', '+20 117 890 1234', 'male', '1965-12-22', 'Sidi Gaber, Alexandria', 'O+', ''],
    ['Mariam', 'Tarek', '+20 118 901 2345', 'female', '2003-04-11', 'Miami, Alexandria', 'A+', ''],
    ['Sherif', 'Lotfy', '+20 119 012 3456', 'male', '1972-08-18', 'Sporting, Alexandria', 'B+', ''],
    ['Rania', 'Youssef', '+20 120 123 4567', 'female', '1995-11-06', 'Smouha, Alexandria', 'AB+', ''],
    ['Amr', 'Zaki', '+20 121 234 5678', 'male', '1987-02-28', 'Glim, Alexandria', 'O-', ''],
    ['Yasmin', 'Hany', '+20 122 345 6789', 'female', '1993-07-07', 'Roushdy, Alexandria', 'A+', ''],
    ['Khaled', 'Omar', '+20 123 456 7890', 'male', '1962-10-01', 'Sidi Gaber, Alexandria', 'B+', 'Sulfa drugs'],
    ['Dalia', 'Nasser', '+20 124 567 8901', 'female', '1989-05-23', 'Smouha, Alexandria', 'O+', ''],
  ];
  const insPatient = target.prepare(`INSERT INTO patients (code, first_name, last_name, phone, gender, dob, address, blood_type, allergies, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);
  const patientIds: number[] = [];
  patients.forEach((p, i) => {
    const created = iso(day(-120 + i * 4));
    patientIds.push(Number(insPatient.run(`P-${String(i + 1).padStart(4, '0')}`, p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7] || null, created).lastInsertRowid));
  });

  // Appointments: past two weeks, today, and the coming week.
  const doctors = [doc1, doc2, doc1, doc2];
  const insAppt = target.prepare('INSERT INTO appointments (patient_id, doctor_id, service_id, start_at, end_at, status, notes) VALUES (?,?,?,?,?,?,?)');
  const apptIds: { id: number; patient: number; doctor: number; start: string; status: string }[] = [];
  const todayTimes = [[9, 0], [9, 30], [10, 0], [10, 30], [11, 15], [12, 0], [12, 30], [13, 30], [14, 0], [15, 0], [16, 0], [16, 30]];
  for (let i = 0; i < todayTimes.length; i++) {
    const [h, m] = todayTimes[i];
    const svc = serviceIds[i % serviceIds.length];
    const dur = services[i % services.length][2];
    const doctor = doctors[i % doctors.length];
    const status = h < 12 ? 'completed' : h < 13 ? 'arrived' : 'scheduled';
    const start = at(0, h, m);
    const info = insAppt.run(patientIds[i % patientIds.length], doctor, svc, start, at(0, h, m + dur), status, i === 3 ? 'Prefers morning slots' : null);
    apptIds.push({ id: Number(info.lastInsertRowid), patient: patientIds[i % patientIds.length], doctor, start, status });
  }
  const statuses = ['completed', 'completed', 'completed', 'no_show', 'cancelled'];
  for (let d = -14; d <= 7; d++) {
    if (d === 0) continue;
    if (d > 0 && d > 4) continue;
    const perDay = 4 + ((d + 20) % 3);
    for (let k = 0; k < perDay; k++) {
      const h = 9 + k * 2;
      const patient = patientIds[(Math.abs(d) * 3 + k * 5) % patientIds.length];
      const doctor = doctors[(k + Math.abs(d)) % doctors.length];
      const svc = serviceIds[(k + Math.abs(d) * 2) % serviceIds.length];
      const status = d < 0 ? statuses[(k + Math.abs(d)) % statuses.length] : 'scheduled';
      const start = at(d, h, k % 2 === 0 ? 0 : 30);
      const info = insAppt.run(patient, doctor, svc, start, at(d, h, (k % 2 === 0 ? 0 : 30) + 30), status, null);
      if (d < 0) apptIds.push({ id: Number(info.lastInsertRowid), patient, doctor, start, status });
    }
  }

  // Medical records for completed visits.
  const insRecord = target.prepare(`INSERT INTO medical_records (patient_id, doctor_id, appointment_id, visit_date, chief_complaint, diagnosis, treatment, bp, pulse, temperature, weight, notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  const complaints = ['Persistent dry cough', 'Skin rash on forearms', 'Routine blood pressure review', 'Headache for three days', 'Child fever and sore throat', 'Lower back pain'];
  const diagnoses = ['Seasonal allergy', 'Contact dermatitis', 'Hypertension, stable', 'Tension headache', 'Viral pharyngitis', 'Muscle strain'];
  const treatments = ['Antihistamine for 10 days', 'Topical hydrocortisone 1%', 'Continue current medication', 'Rest and hydration', 'Paracetamol as needed', 'Physiotherapy referral'];
  const completed = apptIds.filter((a) => a.status === 'completed').slice(0, 18);
  completed.forEach((a, i) => {
    insRecord.run(a.patient, a.doctor, a.id, a.start, complaints[i % complaints.length], diagnoses[i % diagnoses.length],
      treatments[i % treatments.length], `${115 + (i % 12)}/${75 + (i % 9)}`, 68 + (i % 20), 36.5 + (i % 5) / 10, 62 + (i % 25), i % 4 === 0 ? 'Follow up in two weeks.' : null);
  });

  // Invoices with line items and payments.
  const insInvoice = target.prepare(`INSERT INTO invoices (number, patient_id, appointment_id, status, issue_date, due_date, subtotal, discount, tax_rate, total, notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  const insItem = target.prepare('INSERT INTO invoice_items (invoice_id, description, qty, unit_price) VALUES (?,?,?,?)');
  const insPay = target.prepare('INSERT INTO payments (invoice_id, amount, method, paid_at, note) VALUES (?,?,?,?,?)');
  const year = new Date().getFullYear();
  const invStatuses = ['paid', 'paid', 'partial', 'unpaid', 'paid', 'partial', 'unpaid', 'paid'];
  for (let i = 0; i < 14; i++) {
    const appt = apptIds[i % apptIds.length];
    const issue = at(-1 - (i % 20), 11).slice(0, 10);
    const svc = services[i % services.length];
    const subtotal = svc[3];
    const discount = i % 5 === 0 ? 50 : 0;
    const total = Number((subtotal - discount).toFixed(2));
    const status = invStatuses[i % invStatuses.length];
    const info = insInvoice.run(`INV-${year}-${String(i + 1).padStart(4, '0')}`, appt.patient, appt.id, status, issue, issue, subtotal, discount, 0, total, null);
    const id = Number(info.lastInsertRowid);
    insItem.run(id, svc[0], 1, svc[3]);
    if (i % 3 === 0) insItem.run(id, 'Lab panel', 1, 400);
    if (status === 'paid') insPay.run(id, subtotal - discount + (i % 3 === 0 ? 400 : 0), i % 2 ? 'card' : 'cash', `${issue}T12:30`, null);
    if (status === 'partial') insPay.run(id, Math.round(total / 2), 'cash', `${issue}T13:00`, 'Part payment at reception');
  }

  const settings: [string, string][] = [
    ['clinic_name', 'Nabd Clinic'],
    ['clinic_phone', '+20 3 555 0180'],
    ['clinic_address', '12 El-Geish Road, Smouha, Alexandria'],
    ['currency', 'EGP'],
    ['slot_minutes', '15'],
    ['tax_rate', '0'],
  ];
  const insSetting = target.prepare('INSERT INTO settings (key, value) VALUES (?,?)');
  settings.forEach(([k, v]) => insSetting.run(k, v));

  return { users: userIds, patients: patientIds.length, appointments: apptIds.length };
}

if (process.argv[1] && process.argv[1].endsWith('seed.ts')) {
  const result = seed(openDb());
  console.log('Seeded demo clinic:', result);
}
