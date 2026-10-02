import { apiClient } from './api-client';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface TrainingInstructor {
  id: number;
  name: string;
  avatar: string | null;
  position: string | null;
  department: string | null;
}

export interface TrainingLookupClient {
  id: number;
  company_name: string;
  contact_name: string | null;
  email: string | null;
}

export interface TrainingProgram {
  id: number;
  title: string;
  type: 'course' | 'workshop' | 'bootcamp' | 'masterclass' | 'clinic' | null;
  delivery_mode: 'live' | 'hybrid' | 'recorded' | 'onsite' | null;
  level: 'beginner' | 'intermediate' | 'advanced' | null;
  status: 'draft' | 'upcoming' | 'active' | 'completed' | 'cancelled' | null;
  summary: string | null;
  objectives: string | null;
  audience: string | null;
  instructor_id: number | null;
  instructor: TrainingInstructor | null;
  capacity: number;
  enrolled_count: number;
  modules_count: number;
  sessions_count: number;
  completion_rate: number;
  rating: number | null;
  price: number;
  currency: string;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  next_session_at: string | null;
  tags: string[];
  occupancy_rate: number;
  estimated_revenue: number;
  created_at: string;
  updated_at: string;
}

export interface ProgramStats {
  total_programs: number;
  active_programs: number;
  upcoming_programs: number;
  total_students: number;
  total_revenue: number;
  avg_completion: number;
  capacity_utilization: number;
}

export interface InstructorSummary {
  id: number;
  name: string;
  position: string | null;
  programs: number;
  students: number;
  completion_rate: number;
  revenue: number;
}

export interface UpcomingSession {
  id: number;
  title: string;
  next_session_at: string;
  instructor_name: string | null;
  enrolled_count: number;
}

export interface ProgramListResponse {
  stats: ProgramStats;
  instructors: InstructorSummary[];
  upcoming_sessions: UpcomingSession[];
  programs: TrainingProgram[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

// ── Consulting ─────────────────────────────────────────────────────────────────

export interface ConsultingClient {
  id: number;
  company_name: string;
  contact_name: string | null;
}

export interface ConsultingSession {
  id: number;
  title: string;
  service: string;
  session_type: 'strategy' | 'seo' | 'social' | 'content' | 'email' | 'audit' | 'workshop' | null;
  status: 'scheduled' | 'completed' | 'cancelled' | null;
  crm_client_id: number | null;
  client_name: string;
  client: ConsultingClient | null;
  consultant_id: number | null;
  consultant: TrainingInstructor | null;
  scheduled_at: string;
  duration_minutes: number;
  rate: number;
  currency: string;
  location: string | null;
  meeting_link: string | null;
  notes: string | null;
  outcomes: string | null;
  follow_up_actions: string | null;
  satisfaction_rating: number | null;
  hourly_rate: number;
  created_at: string;
  updated_at: string;
}

export interface ConsultingStats {
  total_sessions: number;
  scheduled_sessions: number;
  completed_sessions: number;
  cancelled_sessions: number;
  total_revenue: number;
  billable_hours: number;
  avg_rate: number;
}

export interface ConsultantSummary {
  id: number;
  name: string;
  position: string | null;
  sessions: number;
  completed_sessions: number;
  revenue: number;
  avg_rating: number;
}

export interface UpcomingConsulting {
  id: number;
  title: string;
  client_name: string;
  scheduled_at: string;
  consultant_name: string | null;
}

export interface ConsultingListResponse {
  stats: ConsultingStats;
  consultants: ConsultantSummary[];
  upcoming: UpcomingConsulting[];
  sessions: ConsultingSession[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

// ── Programs API ──────────────────────────────────────────────────────────────

export const trainingProgramsApi = {
  instructors: async (search?: string): Promise<TrainingInstructor[]> => {
    const q = new URLSearchParams();
    if (search) q.append('search', search);
    return apiClient.request(`/training/instructors${q.toString() ? `?${q}` : ''}`);
  },

  list: async (params?: {
    search?: string;
    status?: string;
    type?: string;
    delivery_mode?: string;
    level?: string;
    instructor_id?: number;
    start_from?: string;
    start_to?: string;
    page?: number;
    per_page?: number;
  }): Promise<ProgramListResponse> => {
    const q = new URLSearchParams();
    if (params?.search)        q.append('search', params.search);
    if (params?.status && params.status !== 'all')         q.append('status', params.status);
    if (params?.type && params.type !== 'all')            q.append('type', params.type);
    if (params?.delivery_mode && params.delivery_mode !== 'all') q.append('delivery_mode', params.delivery_mode);
    if (params?.level && params.level !== 'all')          q.append('level', params.level);
    if (params?.instructor_id)  q.append('instructor_id', String(params.instructor_id));
    if (params?.start_from)     q.append('start_from', params.start_from);
    if (params?.start_to)       q.append('start_to', params.start_to);
    if (params?.page)           q.append('page', String(params.page));
    if (params?.per_page)       q.append('per_page', String(params.per_page));
    return apiClient.request(`/training/programs?${q}`);
  },

  get: (id: number): Promise<TrainingProgram> =>
    apiClient.request(`/training/programs/${id}`),

  create: (data: Partial<TrainingProgram>): Promise<{ message: string; data: TrainingProgram }> =>
    apiClient.request('/training/programs', { method: 'POST', body: JSON.stringify(data) }),

  update: (id: number, data: Partial<TrainingProgram>): Promise<{ message: string; data: TrainingProgram }> =>
    apiClient.request(`/training/programs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  remove: (id: number): Promise<{ message: string }> =>
    apiClient.request(`/training/programs/${id}`, { method: 'DELETE' }),
};

// ── Consulting API ────────────────────────────────────────────────────────────

export const trainingConsultingApi = {
  consultants: async (search?: string): Promise<TrainingInstructor[]> => {
    const q = new URLSearchParams();
    if (search) q.append('search', search);
    return apiClient.request(`/training/consultants${q.toString() ? `?${q}` : ''}`);
  },

  clients: async (search?: string): Promise<TrainingLookupClient[]> => {
    const q = new URLSearchParams();
    if (search) q.append('search', search);
    return apiClient.request(`/training/clients${q.toString() ? `?${q}` : ''}`);
  },

  list: async (params?: {
    search?: string;
    status?: string;
    session_type?: string;
    consultant_id?: number;
    scheduled_from?: string;
    scheduled_to?: string;
    page?: number;
    per_page?: number;
  }): Promise<ConsultingListResponse> => {
    const q = new URLSearchParams();
    if (params?.search)          q.append('search', params.search);
    if (params?.status && params.status !== 'all')            q.append('status', params.status);
    if (params?.session_type && params.session_type !== 'all') q.append('session_type', params.session_type);
    if (params?.consultant_id)    q.append('consultant_id', String(params.consultant_id));
    if (params?.scheduled_from)   q.append('scheduled_from', params.scheduled_from);
    if (params?.scheduled_to)     q.append('scheduled_to', params.scheduled_to);
    if (params?.page)             q.append('page', String(params.page));
    if (params?.per_page)         q.append('per_page', String(params.per_page));
    return apiClient.request(`/training/consulting-sessions?${q}`);
  },

  get: (id: number): Promise<ConsultingSession> =>
    apiClient.request(`/training/consulting-sessions/${id}`),

  create: (data: Partial<ConsultingSession>): Promise<{ message: string; data: ConsultingSession }> =>
    apiClient.request('/training/consulting-sessions', { method: 'POST', body: JSON.stringify(data) }),

  update: (id: number, data: Partial<ConsultingSession>): Promise<{ message: string; data: ConsultingSession }> =>
    apiClient.request(`/training/consulting-sessions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  remove: (id: number): Promise<{ message: string }> =>
    apiClient.request(`/training/consulting-sessions/${id}`, { method: 'DELETE' }),
};

// ── Lesson & Enrollment Types ─────────────────────────────────────────────────

export interface TrainingLesson {
  id: number;
  training_program_id: number;
  title: string;
  content: string | null;
  video_url: string | null;
  resource_url: string | null;
  duration_minutes: number;
  sort_order: number;
  is_published: boolean;
  created_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface TrainingEnrollment {
  id: number;
  training_program_id: number;
  user_id: number;
  status: 'enrolled' | 'in_progress' | 'completed' | 'dropped';
  progress_pct: number;
  enrolled_at: string;
  completed_at: string | null;
}

export interface LessonWithCompletion extends TrainingLesson {
  completed: boolean;
}

export interface MyProgressResponse {
  enrollment: TrainingEnrollment | null;
  lessons: LessonWithCompletion[];
}

// ── Lessons API ───────────────────────────────────────────────────────────────

export const trainingLessonsApi = {
  list: (programId: number): Promise<TrainingLesson[]> =>
    apiClient.request(`/training/programs/${programId}/lessons`),

  create: (programId: number, data: Partial<TrainingLesson>): Promise<{ message: string; data: TrainingLesson }> =>
    apiClient.request(`/training/programs/${programId}/lessons`, { method: 'POST', body: JSON.stringify(data) }),

  update: (programId: number, lessonId: number, data: Partial<TrainingLesson>): Promise<{ message: string; data: TrainingLesson }> =>
    apiClient.request(`/training/programs/${programId}/lessons/${lessonId}`, { method: 'PUT', body: JSON.stringify(data) }),

  remove: (programId: number, lessonId: number): Promise<{ message: string }> =>
    apiClient.request(`/training/programs/${programId}/lessons/${lessonId}`, { method: 'DELETE' }),

  reorder: (programId: number, ids: number[]): Promise<{ message: string }> =>
    apiClient.request(`/training/programs/${programId}/lessons/reorder`, { method: 'POST', body: JSON.stringify({ ids }) }),
};

// ── Enrollment API ────────────────────────────────────────────────────────────

export const trainingEnrollmentApi = {
  myEnrollments: (): Promise<TrainingEnrollment[]> =>
    apiClient.request('/training/my-enrollments'),

  enroll: (programId: number): Promise<{ message: string; data: TrainingEnrollment }> =>
    apiClient.request(`/training/programs/${programId}/enroll`, { method: 'POST' }),

  unenroll: (programId: number): Promise<{ message: string }> =>
    apiClient.request(`/training/programs/${programId}/enroll`, { method: 'DELETE' }),

  myProgress: (programId: number): Promise<MyProgressResponse> =>
    apiClient.request(`/training/programs/${programId}/my-progress`),

  completeLesson: (programId: number, lessonId: number): Promise<{ message: string }> =>
    apiClient.request(`/training/programs/${programId}/lessons/${lessonId}/complete`, { method: 'POST' }),

  uncompleteLesson: (programId: number, lessonId: number): Promise<{ message: string }> =>
    apiClient.request(`/training/programs/${programId}/lessons/${lessonId}/complete`, { method: 'DELETE' }),
};
