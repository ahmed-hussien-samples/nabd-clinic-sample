export interface Patient {
  id: number;
  code: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  gender: 'male' | 'female' | 'other' | null;
  dob: string | null;
  address: string | null;
  blood_type: string | null;
  allergies: string | null;
  notes: string | null;
  created_at: string;
}

export interface Appointment {
  id: number;
  patient_id: number;
  doctor_id: number;
  service_id: number | null;
  start_at: string;
  end_at: string;
  status: 'scheduled' | 'confirmed' | 'arrived' | 'completed' | 'cancelled' | 'no_show';
  notes: string | null;
  first_name: string;
  last_name: string;
  patient_code: string;
  phone: string;
  doctor_name: string;
  specialty: string | null;
  service_en: string | null;
  service_ar: string | null;
  service_color: string | null;
  duration_min?: number | null;
}

export interface Service {
  id: number;
  name_en: string;
  name_ar: string;
  duration_min: number;
  price: number;
  color: string;
  active: number;
}

export interface StaffMember {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'doctor' | 'receptionist';
  specialty: string | null;
  phone: string | null;
  active: number;
}

export interface Invoice {
  id: number;
  number: string;
  patient_id: number;
  appointment_id: number | null;
  status: 'draft' | 'unpaid' | 'partial' | 'paid' | 'void';
  issue_date: string;
  due_date: string | null;
  subtotal: number;
  discount: number;
  tax_rate: number;
  total: number;
  notes: string | null;
  first_name: string;
  last_name: string;
  patient_code: string;
  phone?: string;
  address?: string | null;
  paid: number;
  items?: { id: number; description: string; qty: number; unit_price: number }[];
  payments?: { id: number; amount: number; method: string; paid_at: string; note: string | null }[];
}

export interface MedicalRecord {
  id: number;
  patient_id: number;
  doctor_id: number;
  appointment_id: number | null;
  visit_date: string;
  chief_complaint: string | null;
  diagnosis: string | null;
  treatment: string | null;
  bp: string | null;
  pulse: number | null;
  temperature: number | null;
  weight: number | null;
  notes: string | null;
  doctor_name?: string;
}
