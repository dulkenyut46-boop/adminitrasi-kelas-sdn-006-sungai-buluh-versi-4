import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { firebaseProjectInfo } from '../../firebase';
import { checkCloudConnection } from '../../services/firestoreSync';
import {
  Cloud,
  CloudUpload,
  CloudOff,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  Copy,
  Check,
  Database,
  LogIn,
  LogOut,
  Mail,
  UserCheck,
  KeyRound,
  ExternalLink,
  Clock,
  Globe,
  Server,
  HardDrive,
  AlertTriangle
} from 'lucide-react';

interface FirebaseAccountSectionProps {
  onSyncedReload?: () => void;
}

export const FirebaseAccountSection: React.FC<FirebaseAccountSectionProps> = ({ onSyncedReload }) => {
  const {
    firebaseUser,
    firebaseAuthLoading,
    signInWithFirebaseGoogle,
    signOutFirebaseGoogle,
    firebaseStatus,
    lastCloudSyncAt,
    syncNowToFirebase,
    reloadFromFirebase,
    schoolInfo,
    addToast
  } = useApp();

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionCheckResult, setConnectionCheckResult] = useState<'ok' | 'fail' | null>(null);
  const [isActionRunning, setIsActionRunning] = useState(false);

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 2000);
      addToast('info', 'Disalin ke Clipboard', `${label} berhasil disalin.`);
    } catch {
      addToast('warning', 'Gagal Menyalin', 'Silakan salin teks secara manual.');
    }
  };

  const handleTestConnection = async () => {
    setIsTestingConnection(true);
    setConnectionCheckResult(null);
    const ok = await checkCloudConnection();
    setConnectionCheckResult(ok ? 'ok' : 'fail');
    setIsTestingConnection(false);
    if (ok) {
      addToast('success', 'Koneksi Firebase Aktif', 'Server Cloud Firestore merespons dengan baik.');
    } else {
      addToast('error', 'Koneksi Bermasalah', 'Tidak dapat menghubungi server Firebase Firestore.');
    }
  };

  const handleManualSync = async () => {
    setIsActionRunning(true);
    await syncNowToFirebase(false, false);
    setIsActionRunning(false);
  };

  const handleManualReload = async () => {
    setIsActionRunning(true);
    const ok = await reloadFromFirebase();
    if (ok && onSyncedReload) {
      onSyncedReload();
    }
    setIsActionRunning(false);
  };

  const firebaseConsoleUrl = `https://console.firebase.google.com/project/${firebaseProjectInfo.projectId}/overview`;
  const firestoreDataUrl = `https://console.firebase.google.com/project/${firebaseProjectInfo.projectId}/firestore/databases/${firebaseProjectInfo.firestoreDatabaseId}/data`;
  const firestoreUpgradeUrl = `https://console.firebase.google.com/project/${firebaseProjectInfo.projectId}/firestore/databases/${firebaseProjectInfo.firestoreDatabaseId}/data?openUpgradeDialog=true`;
  const firestorePricingUrl = 'https://firebase.google.com/pricing#cloud-firestore';

  const projectFields = [
    { key: 'projectId', label: 'Project ID Firebase', value: firebaseProjectInfo.projectId, icon: Server },
    { key: 'firestoreDatabaseId', label: 'Firestore Database ID', value: firebaseProjectInfo.firestoreDatabaseId, icon: Database },
    { key: 'authDomain', label: 'Auth Domain', value: firebaseProjectInfo.authDomain, icon: Globe },
    { key: 'storageBucket', label: 'Storage Bucket', value: firebaseProjectInfo.storageBucket, icon: HardDrive },
    { key: 'appId', label: 'Firebase App ID', value: firebaseProjectInfo.appId, icon: KeyRound }
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-blue-200 dark:border-blue-900/50 bg-gradient-to-r from-blue-50 via-indigo-50/60 to-sky-50/40 dark:from-blue-950/30 dark:via-slate-900 dark:to-indigo-950/20 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-600/20">
              <Cloud className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Pengaturan Akun &amp; Proyek Firebase
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    firebaseUser
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700'
                      : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      firebaseUser ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                    }`}
                  />
                  <span>{firebaseUser ? 'Akun Google Terhubung' : 'Belum Login Akun Google'}</span>
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Kelola autentikasi akun Google Firebase, detail proyek cloud, serta status sinkronisasi database Cloud Firestore untuk <strong>{schoolInfo.schoolName}</strong>.
              </p>
            </div>
          </div>

          <a
            href={firebaseConsoleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-xs transition-all shrink-0 self-start sm:self-auto"
          >
            <ExternalLink className="h-3.5 w-3.5 text-blue-600" />
            <span>Buka Firebase Console</span>
          </a>
        </div>
      </div>

      {/* Card 1: Autentikasi Akun Google Firebase */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Akun Autentikasi Google (Firebase Auth)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Hubungkan akun Google Anda untuk identitas pengelola cloud &amp; sinkronisasi proyek Firebase
              </p>
            </div>
          </div>

          {firebaseUser && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Terautentikasi</span>
            </span>
          )}
        </div>

        {firebaseUser ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center gap-3.5 min-w-0">
                {firebaseUser.photoURL ? (
                  <img
                    src={firebaseUser.photoURL}
                    alt={firebaseUser.displayName || 'Akun Google'}
                    className="h-14 w-14 rounded-2xl object-cover ring-2 ring-blue-500/30 shrink-0"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-lg font-black shrink-0">
                    {(firebaseUser.displayName || firebaseUser.email || 'G')[0].toUpperCase()}
                  </div>
                )}

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h5 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {firebaseUser.displayName || 'Pengguna Google Firebase'}
                    </h5>
                    {firebaseUser.emailVerified && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                        <ShieldCheck className="h-3 w-3" />
                        Terverifikasi
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5 truncate">
                    <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{firebaseUser.email || '-'}</span>
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    UID: {firebaseUser.uid}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={firebaseAuthLoading}
                  onClick={signInWithFirebaseGoogle}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${firebaseAuthLoading ? 'animate-spin' : ''}`} />
                  <span>Ganti Akun Google</span>
                </button>
                <button
                  type="button"
                  disabled={firebaseAuthLoading}
                  onClick={signOutFirebaseGoogle}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar Akun Firebase</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Penyedia Login</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {firebaseUser.providerData?.[0]?.providerId || 'google.com'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Terakhir Masuk</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {firebaseUser.metadata?.lastSignInTime
                    ? new Date(firebaseUser.metadata.lastSignInTime).toLocaleString('id-ID')
                    : 'Sesi Aktif'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50">
            <div className="space-y-1">
              <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                Akun Google Firebase Belum Dihubungkan
              </h5>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Saat ini database Firestore tetap berjalan aktif. Hubungkan akun Google Anda untuk mencatat identitas pengelola di Firebase Authentication tanpa mengganggu sesi login kelas saat ini.
              </p>
            </div>
            <button
              type="button"
              disabled={firebaseAuthLoading}
              onClick={signInWithFirebaseGoogle}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all cursor-pointer shrink-0 disabled:opacity-60"
            >
              {firebaseAuthLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              <span>Masuk dengan Akun Google</span>
            </button>
          </div>
        )}
      </div>

      {/* Card 2: Identitas Proyek & Database Firebase */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Identitas Proyek &amp; Instance Database Firebase
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Konfigurasi proyek Firebase Cloud Firestore yang terpasang pada aplikasi ini
              </p>
            </div>
          </div>

          <a
            href={firestoreDataUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
          >
            <span>Lihat Data di Console</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {projectFields.map((field) => {
            const Icon = field.icon;
            const isCopied = copiedField === field.label;
            return (
              <div
                key={field.key}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-8 w-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                      {field.label}
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200 truncate block">
                      {field.value || '-'}
                    </span>
                  </div>
                </div>

                {field.value && (
                  <button
                    type="button"
                    onClick={() => handleCopy(field.label, field.value)}
                    className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                    title={`Salin ${field.label}`}
                  >
                    {isCopied ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Card 3: Kontrol Koneksi & Sinkronisasi */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              {firebaseStatus === 'synced' ? (
                <Cloud className="h-5 w-5" />
              ) : firebaseStatus === 'syncing' || firebaseStatus === 'connecting' ? (
                <RefreshCw className="h-5 w-5 animate-spin" />
              ) : (
                <CloudOff className="h-5 w-5 text-amber-600" />
              )}
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Status Koneksi &amp; Sinkronisasi Firestore
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                <Clock className="h-3.5 w-3.5" />
                <span>Terakhir sinkron: {lastCloudSyncAt || 'Otomatis saat data berubah'}</span>
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${
              firebaseStatus === 'synced'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : firebaseStatus === 'syncing' || firebaseStatus === 'connecting'
                ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-current animate-pulse" />
            <span>
              {firebaseStatus === 'synced'
                ? 'Terhubung & Tersinkron'
                : firebaseStatus === 'syncing'
                ? 'Menyinkronkan ke Cloud...'
                : firebaseStatus === 'connecting'
                ? 'Menghubungkan ke Server...'
                : firebaseStatus === 'quota_exceeded'
                ? 'Kuota Harian Penuh (Lokal Aktif)'
                : firebaseStatus === 'offline'
                ? 'Mode Lokal Offline'
                : 'Sinkronisasi Tertunda'}
            </span>
          </span>
        </div>

        {firebaseStatus === 'quota_exceeded' && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/70 p-4 text-xs text-amber-950 dark:text-amber-200 space-y-2">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="font-bold">
                  Kuota Penulisan Harian Gratis Firestore Tercapai
                </p>
                <p className="leading-relaxed text-amber-900 dark:text-amber-300">
                  Batas harian gratis (<em>Free daily write units per project</em>) untuk database Cloud Firestore saat ini telah tercapai dan akan direset otomatis keesokan harinya. Seluruh perubahan tetap tersimpan aman di penyimpanan lokal perangkat dan sinkronisasi otomatis ke cloud dijeda sementara untuk mencegah penumpukan antrean.
                </p>
                <p className="leading-relaxed text-amber-900 dark:text-amber-300">
                  Untuk kapasitas lebih tinggi tanpa batas kuota harian gratis, Anda dapat meninjau paket <strong>Spark</strong> di bawah <strong>Enterprise edition</strong> atau melakukan upgrade database di Firebase Console.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={firestoreUpgradeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Upgrade Database di Firebase Console</span>
                  </a>
                  <a
                    href={firestorePricingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-amber-100/60 dark:hover:bg-amber-900/40 text-[11px] font-bold transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Info Paket Spark &amp; Enterprise Edition</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isTestingConnection}
            onClick={handleTestConnection}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isTestingConnection ? 'animate-spin' : ''}`} />
            <span>Uji Koneksi Server</span>
          </button>

          <button
            type="button"
            disabled={isActionRunning || firebaseStatus === 'syncing' || firebaseStatus === 'quota_exceeded'}
            onClick={handleManualSync}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <CloudUpload className="h-3.5 w-3.5" />
            <span>{firebaseStatus === 'quota_exceeded' ? 'Sinkronisasi Dijeda (Kuota Penuh)' : 'Sinkronkan Sekarang'}</span>
          </button>

          <button
            type="button"
            disabled={isActionRunning || firebaseStatus === 'connecting'}
            onClick={handleManualReload}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isActionRunning ? 'animate-spin' : ''}`} />
            <span>Muat Ulang dari Firebase</span>
          </button>

          {connectionCheckResult === 'ok' && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              Server Firestore merespons normal
            </span>
          )}
          {connectionCheckResult === 'fail' && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" />
              Gagal menghubungi server
            </span>
          )}
        </div>

        {/* Security Note */}
        <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 p-3.5 text-xs text-amber-900 dark:text-amber-300 flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Keamanan Aturan Firestore:</strong> Pastikan aturan keamanan (<em>Firestore Security Rules</em>) pada proyek Firebase Anda ditinjau dan diperketat dengan autentikasi sebelum aplikasi dibagikan ke publik secara luas.
          </p>
        </div>
      </div>
    </div>
  );
};
