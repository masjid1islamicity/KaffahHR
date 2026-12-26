import type { IpiDistrictRecord, IpiPillarKey, IpiPillars } from '../types';

export interface IpiPillarMeta {
  key: IpiPillarKey;
  label: string;
  shortLabel: string;
  weightPercent: number;
  description: string;
}

export const IPI_PILLARS_META: IpiPillarMeta[] = [
  {
    key: 'ekonomi',
    label: 'Ekonomi & Kesejahteraan',
    shortLabel: 'Ekonomi',
    weightPercent: 25,
    description: 'Aktivitas usaha halal, inklusi keuangan syariah, daya beli, dan penguatan UMKM lokal.',
  },
  {
    key: 'hukum',
    label: 'Hukum & Tata Kelola',
    shortLabel: 'Hukum',
    weightPercent: 25,
    description: 'Transparansi layanan publik, integritas anggaran, kepastian aturan, dan akuntabilitas.',
  },
  {
    key: 'sdm',
    label: 'SDM & Pendidikan',
    shortLabel: 'SDM',
    weightPercent: 20,
    description: 'Akses pendidikan berkualitas, literasi digital, produktivitas kerja, dan kesehatan warga.',
  },
  {
    key: 'sosial',
    label: 'Sosial & Kepedulian',
    shortLabel: 'Sosial',
    weightPercent: 15,
    description: 'Gotong royong, penyaluran zakat/infak produktif, keamanan sosial, dan kerukunan warga.',
  },
  {
    key: 'lingkungan',
    label: 'Keberlanjutan & Infrastruktur',
    shortLabel: 'Lingkungan',
    weightPercent: 15,
    description: 'Kebersihan lingkungan, ruang publik ramah keluarga, sanitasi, dan energi efisien.',
  },
];

export interface IpiTierInfo {
  label: string;
  badgeClass: string;
  cellClass: string;
}

export function computeIpiScore(pillars: IpiPillars): number {
  const weighted =
    pillars.ekonomi * 0.25 +
    pillars.hukum * 0.25 +
    pillars.sdm * 0.2 +
    pillars.sosial * 0.15 +
    pillars.lingkungan * 0.15;
  return Number(weighted.toFixed(1));
}

export function getIpiTier(score: number): IpiTierInfo {
  if (score >= 85) {
    return {
      label: 'Kaffah Unggul',
      badgeClass:
        'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300',
      cellClass: 'bg-emerald-100/90 text-emerald-950 dark:bg-emerald-900/55 dark:text-emerald-100',
    };
  }
  if (score >= 75) {
    return {
      label: 'Maju & Seimbang',
      badgeClass:
        'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300',
      cellClass: 'bg-teal-100/80 text-teal-900 dark:bg-teal-950/55 dark:text-teal-200',
    };
  }
  if (score >= 65) {
    return {
      label: 'Berkembang',
      badgeClass:
        'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
      cellClass: 'bg-amber-100/75 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200',
    };
  }
  return {
    label: 'Perlu Penguatan',
    badgeClass:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
    cellClass: 'bg-rose-100/80 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200',
  };
}

export function getDistrictDelta(record: IpiDistrictRecord): number | null {
  if (!record.history || record.history.length < 2) return null;
  return Number((record.history[0].overallScore - record.history[1].overallScore).toFixed(1));
}

export function getPreviousDistrictPillars(record: IpiDistrictRecord): IpiPillars | undefined {
  if (!record.history || record.history.length < 2) return undefined;
  return record.history[1].pillars;
}

export interface CityIpiAggregate {
  city: string;
  province: string;
  districtCount: number;
  totalPopulationThousands: number;
  totalBranches: number;
  pillars: IpiPillars;
  overallScore: number;
  delta: number | null;
  topDistrict: string;
  lowestDistrict: string;
}

export function aggregateByCity(districts: IpiDistrictRecord[]): CityIpiAggregate[] {
  const groups = new Map<string, IpiDistrictRecord[]>();
  districts.forEach((d) => {
    const key = `${d.province}__${d.city}`;
    const list = groups.get(key) ?? [];
    list.push(d);
    groups.set(key, list);
  });

  const aggregates: CityIpiAggregate[] = [];
  groups.forEach((items) => {
    const count = items.length;
    const sumPillars: IpiPillars = {
      ekonomi: 0,
      hukum: 0,
      sdm: 0,
      sosial: 0,
      lingkungan: 0,
    };
    let totalPop = 0;
    let totalBranches = 0;
    let deltaSum = 0;
    let deltaCount = 0;

    let top = items[0];
    let low = items[0];
    let topScore = computeIpiScore(top.pillars);
    let lowScore = topScore;

    items.forEach((d) => {
      sumPillars.ekonomi += d.pillars.ekonomi;
      sumPillars.hukum += d.pillars.hukum;
      sumPillars.sdm += d.pillars.sdm;
      sumPillars.sosial += d.pillars.sosial;
      sumPillars.lingkungan += d.pillars.lingkungan;
      totalPop += d.populationThousands;
      totalBranches += d.branchUnits;

      const delta = getDistrictDelta(d);
      if (delta !== null) {
        deltaSum += delta;
        deltaCount += 1;
      }

      const sc = computeIpiScore(d.pillars);
      if (sc > topScore) {
        topScore = sc;
        top = d;
      }
      if (sc < lowScore) {
        lowScore = sc;
        low = d;
      }
    });

    const avgPillars: IpiPillars = {
      ekonomi: Number((sumPillars.ekonomi / count).toFixed(1)),
      hukum: Number((sumPillars.hukum / count).toFixed(1)),
      sdm: Number((sumPillars.sdm / count).toFixed(1)),
      sosial: Number((sumPillars.sosial / count).toFixed(1)),
      lingkungan: Number((sumPillars.lingkungan / count).toFixed(1)),
    };

    aggregates.push({
      city: items[0].city,
      province: items[0].province,
      districtCount: count,
      totalPopulationThousands: Math.round(totalPop),
      totalBranches,
      pillars: avgPillars,
      overallScore: computeIpiScore(avgPillars),
      delta: deltaCount > 0 ? Number((deltaSum / deltaCount).toFixed(1)) : null,
      topDistrict: top.district,
      lowestDistrict: low.district,
    });
  });

  return aggregates.sort((a, b) => b.overallScore - a.overallScore);
}

export function computeAveragePillars(districts: IpiDistrictRecord[]): IpiPillars {
  if (districts.length === 0) {
    return { ekonomi: 0, hukum: 0, sdm: 0, sosial: 0, lingkungan: 0 };
  }
  const sums = districts.reduce(
    (acc, d) => ({
      ekonomi: acc.ekonomi + d.pillars.ekonomi,
      hukum: acc.hukum + d.pillars.hukum,
      sdm: acc.sdm + d.pillars.sdm,
      sosial: acc.sosial + d.pillars.sosial,
      lingkungan: acc.lingkungan + d.pillars.lingkungan,
    }),
    { ekonomi: 0, hukum: 0, sdm: 0, sosial: 0, lingkungan: 0 }
  );
  const n = districts.length;
  return {
    ekonomi: Number((sums.ekonomi / n).toFixed(1)),
    hukum: Number((sums.hukum / n).toFixed(1)),
    sdm: Number((sums.sdm / n).toFixed(1)),
    sosial: Number((sums.sosial / n).toFixed(1)),
    lingkungan: Number((sums.lingkungan / n).toFixed(1)),
  };
}
