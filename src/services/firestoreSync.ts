import {
  collection,
  doc,
  getDoc,
  setDoc,
  getDocs,
  deleteDoc,
  onSnapshot,
  writeBatch
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, testConnection } from '../firebase';
import {
  Student,
  Teacher,
  Subject,
  TujuanPembelajaran,
  GradeRecord,
  AttendanceRecord,
  TeachingJournal,
  ScheduleItem,
  CashTransaction,
  StudentWeeklyDues,
  InventoryItem,
  CounselingRecord,
  SchoolEvent,
  CleaningDuty,
  SchoolInfo,
  UserProfile,
  RolePermissions,
  ModulAjar,
  StudentReportData,
  ProjekKokurikuler,
  SiswaDPLCapaianRecord,
  JurnalAktivitasKokurikuler,
  ArtefakKaryaKokurikuler
} from '../types';

export interface FirebaseSyncStatus {
  isConnected: boolean;
  isSyncing: boolean;
  lastSyncedAt: Date | null;
  error: string | null;
}

// Collections Names constants
export const COLLECTIONS = {
  SETTINGS: 'settings',
  STUDENTS: 'students',
  TEACHERS: 'teachers',
  SUBJECTS: 'subjects',
  TP: 'tujuanPembelajaran',
  GRADES: 'grades',
  ATTENDANCE: 'attendance',
  SCHEDULE: 'schedule',
  DUTIES: 'cleaningDuties',
  EVENTS: 'events',
  JOURNALS: 'journals',
  TRANSACTIONS: 'transactions',
  DUES: 'weeklyDues',
  INVENTORY: 'inventory',
  NOTES: 'studentNotes',
  CLOUD_BACKUPS: 'cloudBackups',
  WORKSPACE: 'workspaceState'
};

// Recursively strip undefined values so Firestore setDoc/batch.set never fail on optional fields
function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(item => sanitizeForFirestore(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const cleaned: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        cleaned[k] = sanitizeForFirestore(v);
      }
    }
    return cleaned as T;
  }
  return value;
}

const QUOTA_PAUSE_KEY = 'admin_kelas_sd_v1_firebase_quota_paused_until';
const QUOTA_COOLDOWN_MS = 60 * 60 * 1000; // 60 minutes cooldown on auto-writes after quota exhaustion

export function isQuotaExceededError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error || '');
  const code = (error as any)?.code || '';
  return (
    code === 'resource-exhausted' ||
    raw.includes('resource-exhausted') ||
    raw.includes('Quota limit exceeded') ||
    raw.includes('Quota exceeded') ||
    raw.includes('FIREBASE_QUOTA_PAUSED')
  );
}

export function isFirestoreQuotaPaused(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const raw = localStorage.getItem(QUOTA_PAUSE_KEY);
    if (!raw) return false;
    const until = Number(raw);
    if (!Number.isFinite(until) || Date.now() >= until) {
      localStorage.removeItem(QUOTA_PAUSE_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function markFirestoreQuotaPaused(): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(QUOTA_PAUSE_KEY, String(Date.now() + QUOTA_COOLDOWN_MS));
    }
  } catch {}
}

export function clearFirestoreQuotaPause(): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(QUOTA_PAUSE_KEY);
    }
  } catch {}
}

// Generic single document save with error handling
export async function saveDocument<T extends Record<string, any>>(collectionName: string, docId: string, data: T) {
  if (isFirestoreQuotaPaused()) return;
  try {
    if (!docId || typeof docId !== 'string') return;
    const docRef = doc(db, collectionName, docId);
    await setDoc(docRef, sanitizeForFirestore(data), { merge: true });
  } catch (error) {
    if (isQuotaExceededError(error)) markFirestoreQuotaPaused();
    handleFirestoreError(error, OperationType.WRITE, `${collectionName}/${docId}`);
  }
}

// Generic single document delete with error handling
export async function removeDocument(collectionName: string, docId: string) {
  if (isFirestoreQuotaPaused()) return;
  try {
    if (!docId || typeof docId !== 'string') return;
    const docRef = doc(db, collectionName, docId);
    await deleteDoc(docRef);
  } catch (error) {
    if (isQuotaExceededError(error)) markFirestoreQuotaPaused();
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${docId}`);
  }
}

// Bulk seed if collection is empty
export async function seedCollectionIfEmpty<T extends { id?: string }>(
  collectionName: string,
  initialItems: T[],
  getId: (item: T) => string
) {
  if (isFirestoreQuotaPaused()) return;
  try {
    const colRef = collection(db, collectionName);
    const snapshot = await getDocs(colRef);
    if (snapshot.empty && initialItems.length > 0) {
      const batch = writeBatch(db);
      for (const item of initialItems) {
        const id = getId(item);
        const docRef = doc(db, collectionName, id);
        batch.set(docRef, sanitizeForFirestore(item));
      }
      await batch.commit();
      console.log(`[Firebase] Initialized collection ${collectionName} with ${initialItems.length} records.`);
    }
  } catch (error) {
    if (isQuotaExceededError(error)) markFirestoreQuotaPaused();
    handleFirestoreError(error, OperationType.WRITE, collectionName);
  }
}

// Sync School Info
export async function syncSchoolInfo(info: SchoolInfo) {
  await saveDocument(COLLECTIONS.SETTINGS, 'schoolInfo', info);
}

// Sync Student
export async function syncStudent(student: Student) {
  await saveDocument(COLLECTIONS.STUDENTS, student.id, student);
}
export async function deleteStudentDoc(studentId: string) {
  await removeDocument(COLLECTIONS.STUDENTS, studentId);
}

// Sync Teacher
export async function syncTeacher(teacher: Teacher) {
  await saveDocument(COLLECTIONS.TEACHERS, teacher.id, teacher);
}
export async function deleteTeacherDoc(teacherId: string) {
  await removeDocument(COLLECTIONS.TEACHERS, teacherId);
}

// Sync Subject
export async function syncSubject(subject: Subject) {
  await saveDocument(COLLECTIONS.SUBJECTS, subject.id, subject);
}
export async function deleteSubjectDoc(subjectId: string) {
  await removeDocument(COLLECTIONS.SUBJECTS, subjectId);
}

// Sync TP
export async function syncTP(tp: TujuanPembelajaran) {
  await saveDocument(COLLECTIONS.TP, tp.id, tp);
}
export async function deleteTPDoc(tpId: string) {
  await removeDocument(COLLECTIONS.TP, tpId);
}

// Sync Grade
export async function syncGrade(grade: GradeRecord) {
  await saveDocument(COLLECTIONS.GRADES, grade.id, grade);
}

// Sync Attendance
export async function syncAttendance(record: AttendanceRecord) {
  await saveDocument(COLLECTIONS.ATTENDANCE, record.id, record);
}
export async function deleteAttendanceDoc(recordId: string) {
  await removeDocument(COLLECTIONS.ATTENDANCE, recordId);
}

// Sync Schedule
export async function syncScheduleItem(item: ScheduleItem) {
  await saveDocument(COLLECTIONS.SCHEDULE, item.id, item);
}
export async function deleteScheduleItemDoc(itemId: string) {
  await removeDocument(COLLECTIONS.SCHEDULE, itemId);
}

// Sync Cleaning Duty
export async function syncDuty(duty: CleaningDuty) {
  await saveDocument(COLLECTIONS.DUTIES, duty.hari, duty);
}
export async function deleteDutyDoc(hari: string) {
  await removeDocument(COLLECTIONS.DUTIES, hari);
}

// Sync Event
export async function syncEvent(event: SchoolEvent) {
  await saveDocument(COLLECTIONS.EVENTS, event.id, event);
}
export async function deleteEventDoc(eventId: string) {
  await removeDocument(COLLECTIONS.EVENTS, eventId);
}

// Sync Journal
export async function syncJournal(journal: TeachingJournal) {
  await saveDocument(COLLECTIONS.JOURNALS, journal.id, journal);
}
export async function deleteJournalDoc(journalId: string) {
  await removeDocument(COLLECTIONS.JOURNALS, journalId);
}

// Sync Transaction
export async function syncTransaction(tx: CashTransaction) {
  await saveDocument(COLLECTIONS.TRANSACTIONS, tx.id, tx);
}
export async function deleteTransactionDoc(txId: string) {
  await removeDocument(COLLECTIONS.TRANSACTIONS, txId);
}

// Sync Weekly Dues
export async function syncWeeklyDues(dues: StudentWeeklyDues) {
  await saveDocument(COLLECTIONS.DUES, `${dues.siswaId}_${dues.bulan}`, dues);
}

// Sync Inventory Item
export async function syncInventoryItem(item: InventoryItem) {
  await saveDocument(COLLECTIONS.INVENTORY, item.id, item);
}
export async function deleteInventoryDoc(itemId: string) {
  await removeDocument(COLLECTIONS.INVENTORY, itemId);
}

// Sync Counseling / Student Note
export async function syncStudentNote(note: CounselingRecord) {
  await saveDocument(COLLECTIONS.NOTES, note.id, note);
}
export async function deleteStudentNoteDoc(noteId: string) {
  await removeDocument(COLLECTIONS.NOTES, noteId);
}

// ============================================================
// Online Cloud Backup & Restore (Chunked for 1MB Firestore limit)
// ============================================================

export interface CloudBackupMetadata {
  id: string;
  label: string;
  schoolName: string;
  npsn: string;
  className: string;
  academicYear: string;
  semester: string;
  createdAt: string;
  createdBy: string;
  studentCount: number;
  teacherCount: number;
  gradeCount: number;
  chunkCount: number;
  totalSizeBytes: number;
}

const BACKUP_CHUNK_SIZE = 350000; // ~350KB chars, safely below Firestore 1MB limit

export async function checkCloudConnection(): Promise<boolean> {
  return await testConnection();
}

export async function createCloudBackup(
  payload: Record<string, any>,
  options: { label: string; createdBy: string }
): Promise<CloudBackupMetadata> {
  const backupId = `bkp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `${COLLECTIONS.CLOUD_BACKUPS}/${backupId}`;

  try {
    const jsonString = JSON.stringify(payload);
    const totalSizeBytes = new Blob([jsonString]).size;

    const chunks: string[] = [];
    for (let i = 0; i < jsonString.length; i += BACKUP_CHUNK_SIZE) {
      chunks.push(jsonString.slice(i, i + BACKUP_CHUNK_SIZE));
    }
    if (chunks.length === 0) {
      chunks.push('{}');
    }
    if (chunks.length > 100) {
      throw new Error('Ukuran data cadangan melebihi batas maksimal cloud backup (100 bagian).');
    }

    const school = payload.schoolInfo || {};
    const metadata: CloudBackupMetadata = {
      id: backupId,
      label: (options.label || `Backup ${school.className || 'Kelas'} - ${school.academicYear || ''}`).trim().slice(0, 200),
      schoolName: String(school.schoolName || 'Sekolah Dasar').slice(0, 200),
      npsn: String(school.npsn || '').slice(0, 50),
      className: String(school.className || '-').slice(0, 100),
      academicYear: String(school.academicYear || '-').slice(0, 50),
      semester: String(school.semester || '-').slice(0, 50),
      createdAt: new Date().toISOString(),
      createdBy: String(options.createdBy || 'Guru / Admin').slice(0, 150),
      studentCount: Array.isArray(payload.students) ? payload.students.length : 0,
      teacherCount: Array.isArray(payload.teachers) ? payload.teachers.length : 0,
      gradeCount: Array.isArray(payload.grades) ? payload.grades.length : 0,
      chunkCount: chunks.length,
      totalSizeBytes
    };

    const batch = writeBatch(db);
    const parentRef = doc(db, COLLECTIONS.CLOUD_BACKUPS, backupId);
    batch.set(parentRef, metadata);

    chunks.forEach((content, index) => {
      const chunkRef = doc(db, COLLECTIONS.CLOUD_BACKUPS, backupId, 'chunks', `chunk_${index}`);
      batch.set(chunkRef, { index, content });
    });

    await batch.commit();
    return metadata;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listCloudBackups(): Promise<CloudBackupMetadata[]> {
  try {
    const colRef = collection(db, COLLECTIONS.CLOUD_BACKUPS);
    const snapshot = await getDocs(colRef);
    const items: CloudBackupMetadata[] = [];
    snapshot.forEach(docSnap => {
      const data = docSnap.data() as CloudBackupMetadata;
      if (data && data.id) {
        items.push(data);
      }
    });
    return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTIONS.CLOUD_BACKUPS);
  }
}

export async function fetchCloudBackupJson(backupId: string): Promise<string> {
  const path = `${COLLECTIONS.CLOUD_BACKUPS}/${backupId}/chunks`;
  try {
    const chunksCol = collection(db, COLLECTIONS.CLOUD_BACKUPS, backupId, 'chunks');
    const snapshot = await getDocs(chunksCol);
    const chunks: Array<{ index: number; content: string }> = [];
    snapshot.forEach(docSnap => {
      const data = docSnap.data() as { index: number; content: string };
      if (data && typeof data.index === 'number' && typeof data.content === 'string') {
        chunks.push(data);
      }
    });

    if (chunks.length === 0) {
      throw new Error('Data isi cadangan online tidak ditemukan.');
    }

    chunks.sort((a, b) => a.index - b.index);
    return chunks.map(c => c.content).join('');
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function deleteCloudBackup(backupId: string): Promise<void> {
  const path = `${COLLECTIONS.CLOUD_BACKUPS}/${backupId}`;
  try {
    const chunksCol = collection(db, COLLECTIONS.CLOUD_BACKUPS, backupId, 'chunks');
    const snapshot = await getDocs(chunksCol);
    const batch = writeBatch(db);
    snapshot.forEach(docSnap => {
      batch.delete(docSnap.ref);
    });
    batch.delete(doc(db, COLLECTIONS.CLOUD_BACKUPS, backupId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================
// Live Firebase Workspace Database Sync (All App Collections)
// ============================================================

export const TAB_CLIENT_ID = `client-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export interface WorkspaceGlobalState {
  users: UserProfile[];
  rolePermissions: RolePermissions;
  availableAcademicYears: string[];
  teachers: Teacher[];
  subjects: Subject[];
  tujuanPembelajaran?: TujuanPembelajaran[];
  inventory: InventoryItem[];
  extracurriculars: any[];
  activeAcademicYear?: string;
}

export interface WorkspaceYearState {
  academicYear: string;
  schoolInfo: SchoolInfo;
  students: Student[];
  tujuanPembelajaran?: TujuanPembelajaran[];
  grades: GradeRecord[];
  studentReports: Record<string, StudentReportData>;
  attendanceRecords: AttendanceRecord[];
  journals: TeachingJournal[];
  modulAjar: ModulAjar[];
  schedule: ScheduleItem[];
  transactions: CashTransaction[];
  weeklyDues: StudentWeeklyDues[];
  counseling: CounselingRecord[];
  cleaningDuties: CleaningDuty[];
  events: SchoolEvent[];
  projekKokurikuler: ProjekKokurikuler[];
  dplAssessments: SiswaDPLCapaianRecord[];
  jurnalKokurikuler: JurnalAktivitasKokurikuler[];
  artefakKokurikuler: ArtefakKaryaKokurikuler[];
}

export interface WorkspaceManifest {
  kind: 'manifest';
  updatedAt: string;
  clientId: string;
  updatedBy: string;
  activeYear: string;
  globalChunkCount: number;
  yearChunkCounts: Record<string, number>;
}

const WORKSPACE_CHUNK_SIZE = 350000;
let cachedYearChunkCounts: Record<string, number> = {};
let cachedGlobalChunkCount = 0;
let lastSyncedGlobalJson: string | null = null;
const lastSyncedYearJsonMap: Record<string, string> = {};
let lastKnownManifest: WorkspaceManifest | null = null;

function splitJsonIntoChunks(jsonString: string): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < jsonString.length; i += WORKSPACE_CHUNK_SIZE) {
    chunks.push(jsonString.slice(i, i + WORKSPACE_CHUNK_SIZE));
  }
  return chunks.length > 0 ? chunks : ['{}'];
}

export function normalizeYearKey(year?: string): string {
  return (year || '2025/2026').replace(/[^a-zA-Z0-9]/g, '_');
}

export async function saveWorkspaceToFirestore(
  globalState: WorkspaceGlobalState,
  yearState: WorkspaceYearState,
  options: { updatedBy: string; force?: boolean }
): Promise<WorkspaceManifest> {
  const path = `${COLLECTIONS.WORKSPACE}/manifest`;

  if (options.force) {
    clearFirestoreQuotaPause();
  } else if (isFirestoreQuotaPaused()) {
    throw new Error('FIREBASE_QUOTA_PAUSED: Quota limit exceeded cooldown active.');
  }

  try {
    const yk = normalizeYearKey(yearState.academicYear);
    const globalJson = JSON.stringify(sanitizeForFirestore(globalState));
    const yearJson = JSON.stringify(sanitizeForFirestore(yearState));

    const globalChanged = options.force || globalJson !== lastSyncedGlobalJson;
    const yearChanged = options.force || yearJson !== lastSyncedYearJsonMap[yk];
    const activeYearChanged = !lastKnownManifest || lastKnownManifest.activeYear !== yearState.academicYear;

    if (!globalChanged && !yearChanged && !activeYearChanged && lastKnownManifest) {
      return lastKnownManifest;
    }

    const globalChunks = splitJsonIntoChunks(globalJson);
    const yearChunks = splitJsonIntoChunks(yearJson);

    if (globalChunks.length >= 100 || yearChunks.length >= 100) {
      throw new Error('Ukuran data melebihi kapasitas maksimal sinkronisasi.');
    }

    const nextYearCounts: Record<string, number> = {
      ...cachedYearChunkCounts,
      [yk]: yearChunks.length
    };

    const manifest: WorkspaceManifest = {
      kind: 'manifest',
      updatedAt: new Date().toISOString(),
      clientId: TAB_CLIENT_ID,
      updatedBy: String(options.updatedBy || 'Wali Kelas').slice(0, 150),
      activeYear: String(yearState.academicYear || '2025/2026').slice(0, 50),
      globalChunkCount: globalChunks.length,
      yearChunkCounts: nextYearCounts
    };

    const batch = writeBatch(db);

    if (globalChanged) {
      globalChunks.forEach((content, index) => {
        const ref = doc(db, COLLECTIONS.WORKSPACE, `global_chunk_${index}`);
        batch.set(ref, {
          kind: 'chunk',
          section: 'global',
          index,
          content
        });
      });

      // Clean up any stale extra global chunks
      for (let i = globalChunks.length; i < cachedGlobalChunkCount; i++) {
        batch.delete(doc(db, COLLECTIONS.WORKSPACE, `global_chunk_${i}`));
      }
    }

    if (yearChanged) {
      yearChunks.forEach((content, index) => {
        const ref = doc(db, COLLECTIONS.WORKSPACE, `year_${yk}_chunk_${index}`);
        batch.set(ref, {
          kind: 'chunk',
          section: `year_${yk}`,
          index,
          content
        });
      });

      const prevYearCount = cachedYearChunkCounts[yk] || 0;
      for (let i = yearChunks.length; i < prevYearCount; i++) {
        batch.delete(doc(db, COLLECTIONS.WORKSPACE, `year_${yk}_chunk_${i}`));
      }
    }

    batch.set(doc(db, COLLECTIONS.WORKSPACE, 'manifest'), manifest);
    await batch.commit();

    cachedGlobalChunkCount = globalChunks.length;
    cachedYearChunkCounts = nextYearCounts;
    lastSyncedGlobalJson = globalJson;
    lastSyncedYearJsonMap[yk] = yearJson;
    lastKnownManifest = manifest;
    clearFirestoreQuotaPause();

    return manifest;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markFirestoreQuotaPaused();
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadYearStateFromFirestore(
  academicYear: string,
  manifestInput?: WorkspaceManifest | null
): Promise<WorkspaceYearState | null> {
  const yk = normalizeYearKey(academicYear);
  const path = `${COLLECTIONS.WORKSPACE}/year_${yk}_chunk_0`;
  try {
    let manifest = manifestInput;
    if (!manifest) {
      const mSnap = await getDoc(doc(db, COLLECTIONS.WORKSPACE, 'manifest'));
      if (!mSnap.exists()) return null;
      manifest = mSnap.data() as WorkspaceManifest;
    }

    const count = manifest.yearChunkCounts?.[yk] || 0;
    if (count <= 0) return null;

    const chunkPromises = Array.from({ length: count }, (_, idx) =>
      getDoc(doc(db, COLLECTIONS.WORKSPACE, `year_${yk}_chunk_${idx}`))
    );
    const snaps = await Promise.all(chunkPromises);
    const parts: string[] = [];
    for (const snap of snaps) {
      if (!snap.exists()) return null;
      const d = snap.data() as { content?: string };
      parts.push(d.content || '');
    }
    const parsed = JSON.parse(parts.join('')) as WorkspaceYearState;
    lastSyncedYearJsonMap[yk] = JSON.stringify(sanitizeForFirestore(parsed));
    return parsed;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markFirestoreQuotaPaused();
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadWorkspaceFromFirestore(requestedYear?: string): Promise<{
  manifest: WorkspaceManifest;
  globalState: WorkspaceGlobalState;
  yearState: WorkspaceYearState | null;
} | null> {
  const path = `${COLLECTIONS.WORKSPACE}/manifest`;
  try {
    const manifestSnap = await getDoc(doc(db, COLLECTIONS.WORKSPACE, 'manifest'));
    if (!manifestSnap.exists()) {
      return null;
    }

    const manifest = manifestSnap.data() as WorkspaceManifest;
    lastKnownManifest = manifest;
    cachedGlobalChunkCount = manifest.globalChunkCount || 1;
    cachedYearChunkCounts = manifest.yearChunkCounts || {};

    const globalCount = manifest.globalChunkCount || 1;
    const globalPromises = Array.from({ length: globalCount }, (_, idx) =>
      getDoc(doc(db, COLLECTIONS.WORKSPACE, `global_chunk_${idx}`))
    );
    const globalSnaps = await Promise.all(globalPromises);
    const globalParts: string[] = [];
    for (const snap of globalSnaps) {
      if (!snap.exists()) return null;
      const d = snap.data() as { content?: string };
      globalParts.push(d.content || '');
    }
    const globalState = JSON.parse(globalParts.join('')) as WorkspaceGlobalState;
    lastSyncedGlobalJson = JSON.stringify(sanitizeForFirestore(globalState));

    const targetYear = requestedYear || manifest.activeYear || globalState.activeAcademicYear || '2025/2026';
    const yearState = await loadYearStateFromFirestore(targetYear, manifest);

    return { manifest, globalState, yearState };
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markFirestoreQuotaPaused();
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function seedCoreCollectionsIfEmpty(data: {
  schoolInfo: SchoolInfo;
  students: Student[];
  teachers: Teacher[];
  subjects: Subject[];
  inventory: InventoryItem[];
  events: SchoolEvent[];
}): Promise<void> {
  if (isFirestoreQuotaPaused()) return;
  try {
    const schoolRef = doc(db, COLLECTIONS.SETTINGS, 'schoolInfo');
    const schoolSnap = await getDoc(schoolRef);
    if (!schoolSnap.exists()) {
      await setDoc(schoolRef, sanitizeForFirestore(data.schoolInfo), { merge: true });
    }
    await seedCollectionIfEmpty(COLLECTIONS.STUDENTS, data.students, s => s.id);
    await seedCollectionIfEmpty(COLLECTIONS.TEACHERS, data.teachers, t => t.id);
    await seedCollectionIfEmpty(COLLECTIONS.SUBJECTS, data.subjects, s => s.id);
    await seedCollectionIfEmpty(COLLECTIONS.INVENTORY, data.inventory, i => i.id);
    await seedCollectionIfEmpty(COLLECTIONS.EVENTS, data.events, e => e.id);
  } catch (error) {
    if (isQuotaExceededError(error)) markFirestoreQuotaPaused();
    handleFirestoreError(error, OperationType.WRITE, 'core_collections_seed');
  }
}

export function subscribeWorkspaceManifest(
  onRemoteChange: (manifest: WorkspaceManifest) => void,
  onError?: (error: unknown) => void
): () => void {
  const manifestRef = doc(db, COLLECTIONS.WORKSPACE, 'manifest');
  return onSnapshot(
    manifestRef,
    (snapshot) => {
      if (!snapshot.exists()) return;
      const data = snapshot.data() as WorkspaceManifest;
      if (data && data.kind === 'manifest' && data.clientId !== TAB_CLIENT_ID) {
        onRemoteChange(data);
      }
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        markFirestoreQuotaPaused();
      }
      if (onError) {
        onError(error);
      }
      try {
        handleFirestoreError(error, OperationType.GET, `${COLLECTIONS.WORKSPACE}/manifest`);
      } catch {
        // Already logged cleanly via handleFirestoreError; prevent uncaught async listener crash
      }
    }
  );
}


