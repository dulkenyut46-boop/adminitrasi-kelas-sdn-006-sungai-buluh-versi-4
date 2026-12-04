import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { ConfirmDialog } from '../common/ConfirmDialog';
import {
  CloudBackupMetadata,
  checkCloudConnection,
  createCloudBackup,
  listCloudBackups,
  fetchCloudBackupJson,
  deleteCloudBackup,
  isFirestoreQuotaPaused,
  isQuotaExceededError
} from '../../services/firestoreSync';
import {
  Cloud,
  CloudUpload,
  CloudDownload,
  RefreshCw,
  Trash2,
  Download,
  CheckCircle2,
  AlertCircle,
  Clock,
  Users,
  GraduationCap,
  HardDrive,
  ShieldCheck,
  Search
} from 'lucide-react';

interface OnlineBackupSectionProps {
  onRestoreSuccess?: () => void;
}

export const OnlineBackupSection: React.FC<OnlineBackupSectionProps> = ({ onRestoreSuccess }) => {
  const {
    schoolInfo,
    currentUser,
    getBackupPayload,
    importDatabaseFromJson,
    addToast,
    students,
    teachers,
    grades
  } = useApp();

  const defaultLabel = `Backup ${schoolInfo.className} - TA ${schoolInfo.academicYear}`;
  const [backupLabel, setBackupLabel] = useState<string>(defaultLabel);
  const [backups, setBackups] = useState<CloudBackupMetadata[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const [isLoadingList, setIsLoadingList] = useState<boolean>(false);
  const [isBackingUp, setIsBackingUp] = useState<boolean>(false);
  const [activeActionId, setActiveActionId] = useState<string | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<CloudBackupMetadata | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CloudBackupMetadata | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setBackupLabel(`Backup ${schoolInfo.className} - TA ${schoolInfo.academicYear}`);
  }, [schoolInfo.className, schoolInfo.academicYear]);

  const loadCloudData = useCallback(async (showSpinner: boolean = true) => {
    if (showSpinner) setIsLoadingList(true);
    setErrorMessage(null);
    try {
      const connected = await checkCloudConnection();
      setIsOnline(connected);
      const list = await listCloudBackups();
      setBackups(list);
    } catch (err: any) {
      setIsOnline(false);
      setErrorMessage('Gagal memuat daftar backup online. Periksa koneksi internet Anda.');
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadCloudData(true);
  }, [loadCloudData]);

  const handleCreateBackup = async () => {
    if (isBackingUp) return;
    if (isFirestoreQuotaPaused()) {
      const msg = 'Kuota penulisan harian gratis Firestore sedang penuh hingga reset besok. Gunakan unduh JSON lokal sementara.';
      setErrorMessage(msg);
      addToast('warning', 'Kuota Cloud Penuh', msg);
      return;
    }
    setIsBackingUp(true);
    setErrorMessage(null);

    try {
      const payload = getBackupPayload();
      const created = await createCloudBackup(payload, {
        label: backupLabel.trim() || `Backup ${schoolInfo.className} - TA ${schoolInfo.academicYear}`,
        createdBy: currentUser?.name || schoolInfo.homeroomTeacherName || 'Wali Kelas'
      });

      setBackups(prev => [created, ...prev]);
      setIsOnline(true);
      addToast(
        'success',
        'Backup Online Berhasil',
        `Cadangan "${created.label}" berhasil disimpan aman ke Cloud Server.`
      );
    } catch (err: any) {
      if (isQuotaExceededError(err)) {
        const msg = 'Kuota penulisan harian gratis Firestore telah tercapai dan akan direset keesokan harinya.';
        setErrorMessage(msg);
        addToast('warning', 'Kuota Cloud Penuh', msg);
      } else {
        setErrorMessage('Gagal menyimpan cadangan online ke server. Pastikan koneksi internet aktif.');
        addToast(
          'error',
          'Backup Online Gagal',
          'Tidak dapat mengunggah data ke server cloud saat ini.'
        );
      }
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget) return;
    const target = restoreTarget;
    setRestoreTarget(null);
    setActiveActionId(target.id);
    setErrorMessage(null);

    try {
      const jsonStr = await fetchCloudBackupJson(target.id);
      const ok = importDatabaseFromJson(jsonStr);
      if (ok) {
        addToast(
          'success',
          'Pemulihan Online Sukses',
          `Data berhasil dipulihkan dari cadangan "${target.label}".`
        );
        onRestoreSuccess?.();
      }
    } catch (err: any) {
      setErrorMessage('Gagal memulihkan data dari cadangan online.');
      addToast(
        'error',
        'Gagal Memulihkan Data',
        'Terjadi kendala saat mengunduh atau membaca data cadangan online.'
      );
    } finally {
      setActiveActionId(null);
    }
  };

  const handleDownloadCloudJson = async (backup: CloudBackupMetadata) => {
    setActiveActionId(backup.id);
    try {
      const jsonStr = await fetchCloudBackupJson(backup.id);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      const safeName = backup.label.replace(/[^a-zA-Z0-9_-]/g, '_');
      anchor.download = `${safeName}_${backup.createdAt.split('T')[0]}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      addToast('success', 'File Diunduh', `Salinan JSON "${backup.label}" berhasil diunduh.`);
    } catch (err: any) {
      addToast('error', 'Gagal Mengunduh', 'Tidak dapat mengunduh file cadangan dari cloud.');
    } finally {
      setActiveActionId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setActiveActionId(target.id);

    try {
      await deleteCloudBackup(target.id);
      setBackups(prev => prev.filter(item => item.id !== target.id));
      addToast('info', 'Cadangan Dihapus', `Cadangan online "${target.label}" telah dihapus.`);
    } catch (err: any) {
      addToast('error', 'Gagal Menghapus', 'Tidak dapat menghapus cadangan online saat ini.');
    } finally {
      setActiveActionId(null);
    }
  };

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes < 1024) return `${bytes || 0} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatTimestamp = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return iso;
    }
  };

  const filteredBackups = backups.filter(item => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.label.toLowerCase().includes(q) ||
      item.schoolName.toLowerCase().includes(q) ||
      item.className.toLowerCase().includes(q) ||
      item.academicYear.toLowerCase().includes(q) ||
      (item.npsn || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="rounded-2xl border border-indigo-200/90 dark:border-indigo-900/60 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-600/20">
            <Cloud className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Backup & Restore Online (Cloud)</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                Cloud Firestore
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Simpan cadangan seluruh data kelas ke server cloud agar aman lintas perangkat dan mudah dipulihkan kapan saja
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
              isOnline === true
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                : isOnline === false
                ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isOnline === true
                  ? 'bg-emerald-500 animate-pulse'
                  : isOnline === false
                  ? 'bg-rose-500'
                  : 'bg-amber-400 animate-pulse'
              }`}
            />
            <span>
              {isOnline === true
                ? 'Server Cloud Terhubung'
                : isOnline === false
                ? 'Offline / Terputus'
                : 'Memeriksa Koneksi...'}
            </span>
          </span>

          <button
            type="button"
            onClick={() => loadCloudData(true)}
            disabled={isLoadingList}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50"
            title="Muat ulang daftar cadangan online"
          >
            <RefreshCw className={`h-4 w-4 ${isLoadingList ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Create Cloud Backup Box */}
      <div className="rounded-2xl border border-indigo-100 dark:border-indigo-900/50 bg-gradient-to-r from-indigo-50/70 via-blue-50/50 to-slate-50 dark:from-indigo-950/30 dark:via-slate-900 dark:to-slate-900 p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-end gap-3">
          <div className="flex-1">
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
              Nama / Label Cadangan Online
            </label>
            <input
              type="text"
              value={backupLabel}
              onChange={e => setBackupLabel(e.target.value)}
              placeholder="Contoh: Backup Akhir Semester 2 - Kelas 4A"
              maxLength={180}
              className="w-full rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            type="button"
            onClick={handleCreateBackup}
            disabled={isBackingUp}
            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white text-xs font-extrabold shadow-md shadow-indigo-600/20 active:scale-95 transition-all cursor-pointer disabled:opacity-60 shrink-0"
          >
            {isBackingUp ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                <span>Mengunggah ke Cloud...</span>
              </>
            ) : (
              <>
                <CloudUpload className="h-4 w-4" />
                <span>Backup Online Sekarang</span>
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Data mencakup:
          </span>
          <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold">
            {students.length} Siswa
          </span>
          <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold">
            {teachers.length} Guru
          </span>
          <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold">
            {grades.length} Nilai
          </span>
          <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold">
            Rapor, Absensi, Kas, Modul, & Profil
          </span>
        </div>
      </div>

      {/* Error Box */}
      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Cloud Backup History List */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-indigo-500" />
            <span>Riwayat Cadangan Online ({backups.length})</span>
          </h4>

          {backups.length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Cari label, kelas, atau TA..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}
        </div>

        {isLoadingList && backups.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            <RefreshCw className="h-6 w-6 mx-auto mb-2 text-indigo-500 animate-spin" />
            <p>Memuat daftar cadangan dari server cloud...</p>
          </div>
        ) : filteredBackups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/30 p-8 text-center">
            <Cloud className="h-9 w-9 mx-auto text-slate-400 mb-2" />
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {backups.length === 0
                ? 'Belum ada cadangan online tersimpan'
                : 'Tidak ada cadangan yang sesuai pencarian'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Klik tombol "Backup Online Sekarang" di atas untuk menyimpan salinan database kelas ke cloud.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredBackups.map((item) => {
              const isBusy = activeActionId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-900 dark:text-white">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                        {item.className} • TA {item.academicYear}
                      </span>
                      {item.semester && item.semester !== '-' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-200/80 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                          Smt {item.semester}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {item.schoolName}
                        {item.npsn ? ` (NPSN: ${item.npsn})` : ''}
                      </span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatTimestamp(item.createdAt)}
                      </span>
                      <span>•</span>
                      <span>Oleh: {item.createdBy}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 pt-0.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                        <Users className="h-3 w-3 text-blue-500" />
                        {item.studentCount} Siswa
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                        <GraduationCap className="h-3 w-3 text-purple-500" />
                        {item.teacherCount} Guru • {item.gradeCount} Nilai
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono">
                        <HardDrive className="h-3 w-3 text-emerald-500" />
                        {formatBytes(item.totalSizeBytes)}
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setRestoreTarget(item)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                      title="Pulihkan seluruh data aplikasi dari cadangan online ini"
                    >
                      {isBusy ? (
                        <span className="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      ) : (
                        <CloudDownload className="h-3.5 w-3.5" />
                      )}
                      <span>Pulihkan</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDownloadCloudJson(item)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                      title="Unduh cadangan online ini sebagai file .json"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Unduh JSON</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDeleteTarget(item)}
                      className="p-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer disabled:opacity-50"
                      title="Hapus cadangan online ini"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirm Restore Dialog */}
      {restoreTarget && (
        <ConfirmDialog
          isOpen={true}
          onClose={() => setRestoreTarget(null)}
          onConfirm={handleConfirmRestore}
          title="Pulihkan Data dari Cadangan Online?"
          message={`Data aplikasi saat ini akan digantikan oleh cadangan "${restoreTarget.label}" (${restoreTarget.studentCount} siswa, ${restoreTarget.gradeCount} nilai, disimpan ${formatTimestamp(restoreTarget.createdAt)}). Lanjutkan pemulihan?`}
          confirmText="Ya, Pulihkan Data"
          type="warning"
        />
      )}

      {/* Confirm Delete Dialog */}
      {deleteTarget && (
        <ConfirmDialog
          isOpen={true}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
          title="Hapus Cadangan Online?"
          message={`Cadangan "${deleteTarget.label}" akan dihapus permanen dari server cloud. Data lokal Anda saat ini tidak akan terpengaruh.`}
          confirmText="Ya, Hapus"
          type="danger"
        />
      )}
    </div>
  );
};
