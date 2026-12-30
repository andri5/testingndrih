/**
 * Role-aware UI tips for page concepts (?) and actions (hover).
 * resolveTip(id, role) → string | ''
 *
 * Shape: { default, ADMIN?, LEAD?, USER?, VIEWER? }
 * Role key wins over default when present.
 */

const writer = (text) => ({
  default: text,
  VIEWER: `${text} (Anda Viewer — read-only.)`,
})

const adminOnly = (text) => ({
  default: text,
  ADMIN: text,
  LEAD: 'Menu Admin Tools — biasanya hanya Admin.',
  USER: 'Menu Admin Tools — biasanya hanya Admin.',
  VIEWER: 'Tidak tersedia untuk Viewer.',
})

const PAGE_TIPS = {
  // ── Nav ─────────────────────────────────────────────────────────────
  'nav.dashboard': {
    default: 'Ringkasan aktivitas QA dan status terkini.',
    VIEWER: 'Ringkasan read-only — ikuti progress tanpa mengubah data.',
  },
  'nav.scenarios': {
    default: 'Test Repository: kelola case per project / fitur folder.',
    VIEWER: 'Lihat case dan detail — tanpa create / edit / hapus.',
  },
  'nav.test-runs': {
    default: 'Siklus multi-case: Pass/Fail, Retest, lalu Close/Seal.',
    VIEWER: 'Lihat Test Run tim (read-only) — tanpa Pass/Fail/Retest.',
  },
  'nav.execution': {
    default: 'Riwayat eksekusi otomatis / manual per case.',
    VIEWER: 'Execution biasanya tidak di menu Viewer.',
  },
  'nav.reports': {
    default: 'Laporan hasil eksekusi dan filter histori.',
    VIEWER: 'Lihat laporan tanpa menjalankan ulang.',
  },
  'nav.analytics': {
    default: 'Tren dan metrik QA dari data eksekusi.',
  },
  'nav.issues': {
    default: 'Bug terkait case / step — severity & status.',
    VIEWER: 'Lihat bug — tanpa create / edit / share.',
  },
  'nav.projects': {
    default: 'Papan task per proyek — track skenario & bug dalam satu board.',
    VIEWER: 'Lihat proyek & papan task — tanpa create / edit / pindah kartu.',
  },
  'nav.environments': {
    default: 'Variabel {{env}} untuk step dan URL.',
    USER: 'Environments biasanya untuk Admin / QA Lead.',
    VIEWER: 'Tidak tersedia untuk Viewer.',
  },
  'nav.visual-regression': adminOnly('Bandingkan screenshot baseline vs aktual.'),
  'nav.chains': adminOnly('Rangkai beberapa scenario jadi alur berantai.'),
  'nav.api-testing': adminOnly('Uji endpoint API (request / assert).'),
  'nav.scheduler': adminOnly('Jadwalkan eksekusi otomatis.'),
  'nav.parallel': adminOnly('Jalankan beberapa case secara paralel.'),
  'nav.smoke-test': adminOnly('Smoke suite cepat untuk health check.'),
  'nav.stress-test': adminOnly('Beban / stress terhadap target URL.'),
  'nav.security-test': adminOnly('Cek keamanan dasar (OWASP-style).'),
  'nav.browser-matrix': adminOnly('Jalankan di beberapa browser / viewport.'),
  'nav.admin': {
    default: 'Kelola user, role, menu, dan integrasi.',
    ADMIN: 'Kelola user, role, menu permissions, dan integrasi.',
    LEAD: 'Hanya Admin.',
    USER: 'Hanya Admin.',
    VIEWER: 'Hanya Admin.',
  },
  'nav.settings': {
    default: 'Profil, preferensi, dan info versi aplikasi.',
  },
  'nav.tools': {
    default: 'Advanced Tools (Admin): smoke, stress, API, scheduler, dll.',
    ADMIN: 'Advanced Tools: smoke, stress, security, API, visual, scheduler, parallel, browser.',
    LEAD: 'Sebagian Tools (mis. Environments) sesuai role Lead.',
    USER: 'Tools terbatas sesuai menu yang diizinkan.',
    VIEWER: 'Tools tidak tersedia untuk Viewer.',
  },

  // ── Page concepts ───────────────────────────────────────────────────
  'dashboard.page': {
    default: 'Overview case, run, bug, dan aktivitas terbaru.',
    VIEWER: 'Overview read-only untuk memantau progress tim.',
  },
  'cases.page': {
    default:
      '1 folder = 1 fitur. Buat / pindah / favorit case. Klik baris untuk panel detail.',
    VIEWER: 'Browse repository case. Panel detail read-only — tanpa Save / hapus step.',
  },
  'cases.create': writer('Buat case baru: blank, template, import Excel, atau Quick Record.'),
  'cases.move': writer('Pindahkan case ke folder fitur / project lain.'),
  'cases.favorite': writer('Tandai favorit agar cepat difilter.'),
  'cases.pagination': {
    default: '15 case per halaman. Gunakan Prev / Next jika total lebih banyak.',
  },

  'test-runs.page': {
    default:
      'Buat run dari case per fitur, catat hasil, Retest bila perlu, lalu Close/Seal.',
    VIEWER: 'Buka run milik siapa pun (read-only). Tidak bisa Create / Pass / Retest.',
  },
  'test-runs.create': writer('Pilih case (Select fitur) lalu Create — masuk siklus OPEN.'),
  'test-runs.edit': writer('Ubah title / description run (hanya owner).'),
  'test-runs.delete': writer('Hapus seluruh test run beserta result-nya (hanya owner).'),
  'test-runs.filter': {
    default: 'Saring All / Open / Closed. Closed = sudah di-seal.',
  },
  'test-runs.pagination': {
    default: '15 run per halaman. Prev / Next jika lebih dari 15.',
  },
  'test-runs.open': {
    default: 'Buka detail run: set hasil per case, checklist, share, export.',
    VIEWER: 'Buka detail run read-only (hasil & progress).',
  },

  'test-run-detail.page': {
    default:
      'Panel kanan: Pass/Fail/Blocked/Skip. Diuji Nx = attempt. Retest reset ke NOT_RUN.',
    VIEWER: 'Lihat hasil & steps. Aksi Pass/Fail/Retest/Close hanya untuk owner writer.',
  },
  'test-run-detail.retest': writer(
    'Reset case yang sudah ada result → NOT_RUN dan +1 attempt (run tetap sama).'
  ),
  'test-run-detail.retest-failed': writer(
    'Retest semua Failed/Blocked sekaligus di run OPEN ini.'
  ),
  'test-run-detail.edit': writer(
    'Ubah title & description. Boleh meski run sudah CLOSED (hanya owner).'
  ),
  'test-run-detail.delete': writer(
    'Hapus run ini permanen beserta semua result (hanya owner).'
  ),
  'test-run-detail.remove-case': writer(
    'Keluarkan case dari run OPEN. Result case itu ikut hilang dari run.'
  ),
  'test-run-detail.share': writer('Buat link publik read-only (berlaku OPEN maupun CLOSED).'),
  'test-run-detail.export': {
    default: 'Unduh PDF atau Excel (ringkasan + cases + related bugs).',
  },
  'test-run-detail.close': writer('Seal run — result terkunci, tidak bisa diubah / retest.'),
  'test-run-detail.checklist': writer(
    'Mulai Manual Run per step. Nonaktif jika case belum punya step.'
  ),

  'execution.page': {
    default: 'Histori eksekusi Playwright / manual. Buka detail untuk log & screenshot.',
    VIEWER: 'Halaman ini biasanya di luar menu Viewer.',
  },
  'reports.page': {
    default: 'Filter & unduh ringkasan hasil eksekusi.',
    VIEWER: 'Lihat laporan tanpa mengubah data.',
  },
  'analytics.page': {
    default: 'Grafik tren pass/fail dan volume aktivitas QA.',
  },
  'bugs.page': {
    default: 'Daftar bug dari Fail/Blocked atau input manual — severity & status.',
    VIEWER: 'Lihat bug saja — create / edit / share dinonaktifkan.',
  },
  'bugs.create': writer('Buat bug baru dan tautkan ke case bila perlu.'),
  'bugs.share': writer('Bagikan link publik read-only untuk satu bug.'),

  'projects.page': {
    default: 'Satu proyek = satu papan Kanban. Kartu task bisa di-link ke Case & Bug.',
    VIEWER: 'Lihat daftar proyek dan ringkasan task — tanpa create / edit / hapus.',
  },
  'projects.create': writer('Buat proyek baru dengan key pendek (mis. APP) dan nama.'),

  'project-board.page': {
    default: 'Geser kartu antar kolom, klik untuk detail, atau + untuk tambah task.',
    VIEWER: 'Papan read-only — lihat task tanpa memindah / mengubahnya.',
  },
  'project-board.create': writer('Tambah task, opsional di-link ke Case / Bug.'),
  'project-board.move': writer('Geser kartu untuk ubah status / urutan.'),

  'environments.page': {
    default: 'Kelola variabel environment untuk substitusi {{nama}} di step/URL.',
    USER: 'Akses Environments biasanya Admin / Lead.',
    VIEWER: 'Tidak tersedia untuk Viewer.',
  },

  'visual-regression.page': adminOnly('Kelola baseline visual dan bandingkan diff.'),
  'chains.page': adminOnly('Daftar test chain — build atau jalankan alur multi-scenario.'),
  'api-testing.page': adminOnly('Kirim request HTTP dan assert response.'),
  'scheduler.page': adminOnly('Jadwal cron / interval untuk suite otomatis.'),
  'parallel.page': adminOnly('Batch eksekusi paralel dengan batasan concurrency.'),
  'smoke-test.page': adminOnly('Jalankan smoke suite dan lihat ringkasan cepat.'),
  'stress-test.page': adminOnly('Konfigurasi beban dan pantau metrik stress.'),
  'security-test.page': adminOnly('Jalankan pemeriksaan keamanan dasar pada target.'),
  'browser-matrix.page': adminOnly('Matriks browser / device untuk regresi UI.'),

  'admin.page': {
    default: 'Manajemen user, role, menu, dan pengaturan platform.',
    ADMIN: 'User & role, menu permissions, integrasi, maintenance.',
    LEAD: 'Hanya Admin yang membuka halaman ini.',
    USER: 'Hanya Admin yang membuka halaman ini.',
    VIEWER: 'Hanya Admin yang membuka halaman ini.',
  },
  'settings.page': {
    default: 'Akun, preferensi UI, dan nomor versi produk (rilis fitur).',
  },
}

/**
 * @param {string} tipId
 * @param {string|undefined|null} role
 * @returns {string}
 */
export function resolveTip(tipId, role) {
  const entry = PAGE_TIPS[tipId]
  if (!entry) return ''
  const r = String(role || '').toUpperCase()
  if (r && entry[r]) return entry[r]
  return entry.default || ''
}
