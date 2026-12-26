import type { IslamicValueKey, SatfEvaluationRecord, SatfScores, TalentMember } from '../types';

export interface SatfDimensionMeta {
  key: IslamicValueKey;
  label: string;
  arabic: string;
  shortDesc: string;
  weightPercent: number;
  indicators: string[];
}

export const SATF_DIMENSIONS: SatfDimensionMeta[] = [
  {
    key: 'sidiq',
    label: 'Sidiq',
    arabic: 'الصدق',
    shortDesc: 'Kejujuran, transparansi data, dan keselarasan ucapan dengan tindakan nyata.',
    weightPercent: 25,
    indicators: [
      'Menyajikan laporan kinerja dan metrik operasional secara akurat tanpa manipulasi.',
      'Terbuka mengakui kendala kerja serta aktif mengusulkan perbaikan objektif.',
      'Konsisten menjaga integritas dalam pengambilan keputusan dan audit internal.',
    ],
  },
  {
    key: 'amanah',
    label: 'Amanah',
    arabic: 'الأمانة',
    shortDesc: 'Tanggung jawab tuntas, dapat dipercaya, dan menjaga rahasia serta aset perusahaan.',
    weightPercent: 25,
    indicators: [
      'Menyelesaikan target dan SLA lintas departemen tepat waktu dan sesuai standar mutu.',
      'Menjaga kerahasiaan data organisasi, mitra, dan keamanan akses sistem.',
      'Memegang komitmen etis terhadap pelanggan, tim, dan tata kelola perusahaan.',
    ],
  },
  {
    key: 'tabligh',
    label: 'Tabligh',
    arabic: 'التبليغ',
    shortDesc: 'Komunikasi jelas, kolaborasi inklusif, serta kepemimpinan yang menginspirasi.',
    weightPercent: 25,
    indicators: [
      'Menyampaikan visi, arahan kerja, dan umpan balik dengan santun serta konstruktif.',
      'Aktif berbagi pengetahuan, mendampingi rekan, dan membangun sinergi tim.',
      'Menjadi jembatan komunikasi efektif antara manajemen dan operasional lapangan.',
    ],
  },
  {
    key: 'fathonah',
    label: 'Fathonah',
    arabic: 'الفطانة',
    shortDesc: 'Kecerdasan analitis, inovasi berkelanjutan, dan adaptif terhadap disrupsi teknologi.',
    weightPercent: 25,
    indicators: [
      'Menggunakan data dan analitik untuk merumuskan keputusan bisnis yang presisi.',
      'Proaktif menciptakan solusi kreatif dan meningkatkan efisiensi proses kerja.',
      'Cepat belajar dan beradaptasi terhadap perubahan teknologi maupun dinamika pasar.',
    ],
  },
];

export const EVALUATION_PERIODS = ['Q1 2027', 'Q4 2026', 'Q3 2026', 'Q2 2026'] as const;

export interface SatfRubricBand {
  level: 1 | 2 | 3 | 4 | 5;
  label: string;
  rangeLabel: string;
  representativeScore: number;
  summary: string;
  cellClass: string;
  badgeClass: string;
}

export const SATF_RUBRIC_LEVELS: SatfRubricBand[] = [
  {
    level: 1,
    label: 'Perlu Pembinaan',
    rangeLabel: '< 60',
    representativeScore: 55,
    summary: 'Perilaku nilai belum konsisten; membutuhkan pendampingan intensif.',
    cellClass:
      'bg-rose-100/80 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/60',
  },
  {
    level: 2,
    label: 'Berkembang',
    rangeLabel: '60 – 69',
    representativeScore: 65,
    summary: 'Mulai menerapkan nilai dalam tugas rutin namun belum merata di situasi sulit.',
    cellClass:
      'bg-orange-100/80 text-orange-900 dark:bg-orange-950/50 dark:text-orange-200',
    badgeClass:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900/60',
  },
  {
    level: 3,
    label: 'Kompeten',
    rangeLabel: '70 – 79',
    representativeScore: 76,
    summary: 'Memenuhi standar etika kerja Islami secara stabil dalam kolaborasi harian.',
    cellClass:
      'bg-amber-100/75 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/60',
  },
  {
    level: 4,
    label: 'Sangat Baik',
    rangeLabel: '80 – 89',
    representativeScore: 86,
    summary: 'Konsisten melampaui standar serta memberi dampak positif bagi unit kerja.',
    cellClass:
      'bg-teal-100/80 text-teal-900 dark:bg-teal-950/55 dark:text-teal-200',
    badgeClass:
      'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-900/60',
  },
  {
    level: 5,
    label: 'Teladan (Uswah)',
    rangeLabel: '90 – 100',
    representativeScore: 94,
    summary: 'Menjadi rujukan dan penggerak budaya kerja Kaffah di seluruh organisasi.',
    cellClass:
      'bg-emerald-100/90 text-emerald-950 dark:bg-emerald-900/55 dark:text-emerald-100',
    badgeClass:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60',
  },
];

export function computeSatfComposite(scores: SatfScores): number {
  return Math.round((scores.sidiq + scores.amanah + scores.tabligh + scores.fathonah) / 4);
}

export function getScoreBand(score: number): SatfRubricBand {
  if (score >= 90) return SATF_RUBRIC_LEVELS[4];
  if (score >= 80) return SATF_RUBRIC_LEVELS[3];
  if (score >= 70) return SATF_RUBRIC_LEVELS[2];
  if (score >= 60) return SATF_RUBRIC_LEVELS[1];
  return SATF_RUBRIC_LEVELS[0];
}

export function ensureTalentSatf(talent: TalentMember): SatfScores {
  if (talent.satfScores) {
    return talent.satfScores;
  }
  const base = Math.max(50, Math.min(100, Math.round(talent.kaffahScore)));
  return {
    sidiq: Math.min(100, base + 1),
    amanah: base,
    tabligh: Math.max(50, base - 2),
    fathonah: Math.min(100, base + 1),
  };
}

export function getSatfForPeriod(
  talent: TalentMember,
  period: string
): { scores: SatfScores; record?: SatfEvaluationRecord } {
  const history = talent.satfHistory ?? [];
  const exact = history.find((item) => item.period === period);
  if (exact) {
    return { scores: exact.scores, record: exact };
  }
  if (period === 'latest' || !period || period === talent.lastEvaluationPeriod) {
    return { scores: ensureTalentSatf(talent), record: history[0] };
  }
  return { scores: ensureTalentSatf(talent) };
}

export function getPeriodDelta(talent: TalentMember, activePeriod?: string): number | null {
  const history = [...(talent.satfHistory ?? [])].sort(
    (a, b) => new Date(b.evaluatedAt).getTime() - new Date(a.evaluatedAt).getTime()
  );
  if (history.length < 2) return null;

  if (activePeriod && activePeriod !== 'latest') {
    const idx = history.findIndex((item) => item.period === activePeriod);
    if (idx === -1 || idx + 1 >= history.length) return null;
    return history[idx].compositeScore - history[idx + 1].compositeScore;
  }

  return history[0].compositeScore - history[1].compositeScore;
}

export function sortHistoryByDate(history: SatfEvaluationRecord[] = []): SatfEvaluationRecord[] {
  return [...history].sort(
    (a, b) => new Date(b.evaluatedAt).getTime() - new Date(a.evaluatedAt).getTime()
  );
}
