import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { ArsipSuratGuruPage } from "../modules/arsip-surat/ArsipSuratGuruPage";
import { ArsipSuratFormPage } from "../modules/arsip-surat/ArsipSuratFormPage";
import { ArsipSuratManagePage } from "../modules/arsip-surat/ArsipSuratManagePage";
import { FormatPenomoranFormPage } from "../modules/format-penomoran/FormatPenomoranFormPage";
import { FormatPenomoranPage } from "../modules/format-penomoran/FormatPenomoranPage";
import { JenjangFormatFormPage } from "../modules/format-penomoran/JenjangFormatFormPage";
import { AttendancePage } from "../modules/attendance/AttendancePage";
import { AuthProvider, UserRole, useAuth } from "../modules/auth/AuthContext";
import { OfflineSyncProvider } from "../lib/offlineSync";
import { LoginPage } from "../modules/auth/LoginPage";
import { HomePage } from "../modules/home/HomePage";
import { GradesPage } from "../modules/grades/GradesPage";
import { ReportsPage } from "../modules/reports/ReportsPage";
import { PublicArsipSuratPage } from "../modules/arsip-surat/PublicArsipSuratPage";
import { EntryPage } from "../modules/sarpras/EntryPage";
import { SarprasAdminPage } from "../modules/sarpras/SarprasAdminPage";
import { SarprasSubmissionPage } from "../modules/sarpras/SarprasSubmissionPage";
import { SettingsPage } from "../modules/settings/SettingsPage";
import { StudentsPage } from "../modules/students/StudentsPage";
import { TeachingManagementPage } from "../modules/teaching/TeachingManagementPage";
import { TuDashboardPage } from "../modules/tu/TuDashboardPage";

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Memuat sesi...
      </div>
    );
  }
  if (!user) return <Navigate to="/mulai" replace />;
  return <>{children}</>;
}

function RequireRole({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  if (!user || !allowedRoles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <OfflineSyncProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/mulai" element={<EntryPage />} />
          <Route path="/pengajuan-sarana" element={<SarprasSubmissionPage />} />
          <Route path="/informasi-nomor-surat" element={<PublicArsipSuratPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route path="/" element={<HomePage />} />
            <Route path="/absensi" element={<RequireRole allowedRoles={["admin", "petugas", "pengguna"]}><AttendancePage /></RequireRole>} />
            <Route path="/nilai" element={<RequireRole allowedRoles={["admin", "petugas", "pengguna"]}><GradesPage /></RequireRole>} />
            <Route path="/siswa" element={<RequireRole allowedRoles={["admin", "petugas", "pengguna"]}><StudentsPage /></RequireRole>} />
            <Route path="/rekap" element={<RequireRole allowedRoles={["admin", "petugas", "pengguna"]}><ReportsPage /></RequireRole>} />
            <Route
              path="/akademik"
              element={
                <RequireRole allowedRoles={["admin"]}>
                  <TeachingManagementPage />
                </RequireRole>
              }
            />
            <Route
              path="/arsip-surat"
              element={
                <RequireRole allowedRoles={["pengguna"]}>
                  <ArsipSuratGuruPage />
                </RequireRole>
              }
            />
            <Route
              path="/tu"
              element={
                <RequireRole allowedRoles={["tu"]}>
                  <TuDashboardPage />
                </RequireRole>
              }
            />
            <Route
              path="/tu/arsip-surat"
              element={
                <RequireRole allowedRoles={["tu"]}>
                  <ArsipSuratManagePage />
                </RequireRole>
              }
            />
            <Route
              path="/tu/arsip-surat/baru"
              element={
                <RequireRole allowedRoles={["tu"]}>
                  <ArsipSuratFormPage />
                </RequireRole>
              }
            />
            <Route
              path="/tu/arsip-surat/:id/ubah"
              element={
                <RequireRole allowedRoles={["tu"]}>
                  <ArsipSuratFormPage />
                </RequireRole>
              }
            />
            <Route
              path="/tu/format-penomoran"
              element={
                <RequireRole allowedRoles={["tu"]}>
                  <FormatPenomoranPage />
                </RequireRole>
              }
            />
            <Route
              path="/tu/format-penomoran/baru"
              element={
                <RequireRole allowedRoles={["tu"]}>
                  <FormatPenomoranFormPage />
                </RequireRole>
              }
            />
            <Route
              path="/tu/format-penomoran/jenjang/:jenjang"
              element={
                <RequireRole allowedRoles={["tu"]}>
                  <JenjangFormatFormPage />
                </RequireRole>
              }
            />
            <Route
              path="/tu/format-penomoran/:id/ubah"
              element={
                <RequireRole allowedRoles={["tu"]}>
                  <FormatPenomoranFormPage />
                </RequireRole>
              }
            />
            <Route
              path="/tu/pengajuan-sarana"
              element={
                <RequireRole allowedRoles={["tu"]}>
                  <SarprasAdminPage />
                </RequireRole>
              }
            />
            <Route
              path="/admin/pengajuan-sarana"
              element={
                <RequireRole allowedRoles={["admin"]}>
                  <SarprasAdminPage />
                </RequireRole>
              }
            />
            <Route
              path="/pengaturan"
              element={
                <RequireRole allowedRoles={["admin"]}>
                  <SettingsPage />
                </RequireRole>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      </OfflineSyncProvider>
    </AuthProvider>
  );
}
