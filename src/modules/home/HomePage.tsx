import { useEffect, useRef } from "react";
import { Link, Navigate } from "react-router-dom";
import { Archive, Award, BarChart3, BookOpen, ClipboardCheck, ClipboardList, Settings, Star, Users } from "lucide-react";
import { animateStaggerIn } from "../../lib/motion";
import { useAuth } from "../auth/AuthContext";

interface PortalCardItem {
  to: string;
  tag: string;
  title: string;
  subtitle: string;
  cta: string;
  bgClass: string;
  iconColorClass: string;
  icon: typeof ClipboardCheck;
}

export function HomePage() {
  const { user } = useAuth();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      animateStaggerIn(containerRef.current.querySelectorAll(".portal-card"));
    }
  }, []);

  if (user?.role === "tu") {
    return <Navigate to="/tu" replace />;
  }

  const cards: PortalCardItem[] = [
    {
      to: "/absensi",
      tag: "Utama",
      title: "Absensi\nSiswa",
      subtitle: "Catat kehadiran harian",
      cta: "Buka Absensi",
      bgClass: "bg-[#F43F5E]",
      iconColorClass: "text-[#F43F5E]",
      icon: ClipboardCheck,
    },
    {
      to: "/nilai",
      tag: "Penilaian",
      title: "Rekap Nilai\nUH 1–6",
      subtitle: "Input nilai & rata-rata",
      cta: "Input Nilai",
      bgClass: "bg-[#FB923C]",
      iconColorClass: "text-[#EA580C]",
      icon: Award,
    },
    {
      to: "/rekap",
      tag: "Laporan",
      title: "Rekap &\nEkspor CSV",
      subtitle: "Bulanan & semester",
      cta: "Lihat Rekap",
      bgClass: "bg-[#84CC16]",
      iconColorClass: "text-[#65A30D]",
      icon: BarChart3,
    },
    {
      to: "/siswa",
      tag: "Database",
      title: "Data Siswa\n& Kelas",
      subtitle: user?.role === "admin" ? "Kelola & impor Excel" : "Cari daftar siswa",
      cta: "Lihat Siswa",
      bgClass: "bg-[#6366F1]",
      iconColorClass: "text-[#4F46E5]",
      icon: Users,
    },
    ...(user?.role === "admin"
      ? [
          {
            to: "/admin/pengajuan-sarana",
            tag: "Admin",
            title: "Pengajuan\nSarana & Prasarana",
            subtitle: "Lihat detail & ekspor DOCX",
            cta: "Kelola Pengajuan",
            bgClass: "bg-[#14B8A6]",
            iconColorClass: "text-[#0D9488]",
            icon: ClipboardList,
          },
          {
            to: "/akademik",
            tag: "Admin",
            title: "Akademik &\nPenugasan Guru",
            subtitle: "Jenjang, mapel & guru",
            cta: "Kelola Akademik",
            bgClass: "bg-[#0EA5E9]",
            iconColorClass: "text-[#0284C7]",
            icon: BookOpen,
          },
          {
            to: "/pengaturan",
            tag: "Admin",
            title: "Pengaturan\nAkun",
            subtitle: "Kelola akun admin, TU & petugas",
            cta: "Kelola Akun",
            bgClass: "bg-[#8B5CF6]",
            iconColorClass: "text-[#7C3AED]",
            icon: Settings,
          },
        ]
      : []),
    ...(user?.role === "pengguna"
      ? [
          {
            to: "/arsip-surat",
            tag: "Dokumen",
            title: "Arsip\nSurat",
            subtitle: "Nomor terakhir & surat terbit",
            cta: "Buka Arsip",
            bgClass: "bg-[#0D9488]",
            iconColorClass: "text-[#0F766E]",
            icon: Archive,
          },
        ]
      : []),
  ];

  return (
    <div className="max-w-md md:max-w-4xl mx-auto pb-6" ref={containerRef}>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">Halo, {user?.name}</p>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Menu Utama</h1>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 capitalize">
          {user?.role}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.to}
              to={card.to}
              className={`portal-card group relative overflow-hidden rounded-[28px] ${card.bgClass} text-white p-5 min-h-[168px] flex items-center justify-between shadow-sm hover:shadow-md transition-all active:scale-[0.99]`}
            >
              <div className="relative z-10 flex flex-col justify-between h-full max-w-[60%]">
                <div>
                  <div className="inline-flex items-center gap-1 text-xs font-semibold text-white/95 mb-1.5">
                    <Star className="w-3.5 h-3.5 fill-white text-white" />
                    <span>{card.tag}</span>
                  </div>
                  <h2 className="text-xl font-extrabold leading-tight whitespace-pre-line">
                    {card.title}
                  </h2>
                  <p className="text-xs text-white/85 mt-1">{card.subtitle}</p>
                </div>

                <div className="mt-4">
                  <span className="inline-flex items-center justify-center rounded-full bg-white text-slate-900 font-bold text-xs sm:text-sm px-5 py-2 shadow-sm group-hover:scale-[1.03] transition-transform">
                    {card.cta}
                  </span>
                </div>
              </div>

              {/* Decorative white circular badge on the right, matching mobile card style */}
              <div className="relative z-10 -mr-1 sm:-mr-2 w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-white/95 shadow-lg flex items-center justify-center shrink-0 ring-8 ring-white/20 group-hover:scale-105 transition-transform">
                <Icon className={`w-10 h-10 sm:w-14 sm:h-14 ${card.iconColorClass}`} strokeWidth={2.2} />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
