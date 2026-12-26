import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Download,
  MapPin,
  Minus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import type { IpiDistrictRecord, IpiPillarKey, IpiPillars } from '../../types';
import {
  aggregateByCity,
  computeAveragePillars,
  computeIpiScore,
  getDistrictDelta,
  getIpiTier,
  getPreviousDistrictPillars,
  IPI_PILLARS_META,
} from '../../utils/islamicityIndex';
import { downloadIslamicityIndexPDF } from '../../utils/pdfReport';
import { AIPanel } from '../AIPanel';

interface IslamicityIndexViewProps {
  districts: IpiDistrictRecord[];
  onSaveDistrict: (record: IpiDistrictRecord) => void;
  onAddDistrict: (record: Omit<IpiDistrictRecord, 'id'>) => void;
  onDeleteDistrict: (id: string) => void;
  isOnline: boolean;
}

const IpiPentagonChart: React.FC<{
  current: IpiPillars;
  average: IpiPillars;
  previous?: IpiPillars;
}> = ({ current, average, previous }) => {
  const width = 300;
  const height = 250;
  const cx = width / 2;
  const cy = height / 2 + 4;
  const radius = 72;

  // 5 axes evenly spaced starting at -90deg (top)
  const axes: Array<{ key: IpiPillarKey; label: string; angleDeg: number; align: 'middle' | 'start' | 'end'; dx: number; dy: number }> = [
    { key: 'ekonomi', label: 'Ekonomi', angleDeg: -90, align: 'middle', dx: 0, dy: -16 },
    { key: 'hukum', label: 'Hukum', angleDeg: -18, align: 'start', dx: 10, dy: -4 },
    { key: 'sdm', label: 'SDM', angleDeg: 54, align: 'start', dx: 8, dy: 14 },
    { key: 'sosial', label: 'Sosial', angleDeg: 126, align: 'end', dx: -8, dy: 14 },
    { key: 'lingkungan', label: 'Lingk.', angleDeg: 198, align: 'end', dx: -10, dy: -4 },
  ];

  const pointFor = (value: number, angleDeg: number) => {
    const ratio = Math.max(0, Math.min(100, value)) / 100;
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: cx + Math.cos(rad) * radius * ratio,
      y: cy + Math.sin(rad) * radius * ratio,
    };
  };

  const toPoly = (pillars: IpiPillars) =>
    axes
      .map((a) => {
        const pt = pointFor(pillars[a.key], a.angleDeg);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-56 w-full max-w-[300px]"
        role="img"
        aria-label="Grafik radar 5 pilar Islamicity Performance Index"
      >
        {[40, 60, 80, 100].map((lvl) => (
          <polygon
            key={lvl}
            points={axes
              .map((a) => {
                const pt = pointFor(lvl, a.angleDeg);
                return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
              })
              .join(' ')}
            fill="none"
            className="stroke-slate-200 dark:stroke-slate-700"
            strokeWidth={1}
          />
        ))}

        {axes.map((a) => {
          const outer = pointFor(100, a.angleDeg);
          return (
            <line
              key={a.key}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              className="stroke-slate-200 dark:stroke-slate-700"
              strokeWidth={1}
            />
          );
        })}

        <polygon
          points={toPoly(average)}
          fill="none"
          className="stroke-slate-400 dark:stroke-slate-500"
          strokeWidth={1.2}
          strokeDasharray="4 3"
        />

        {previous && (
          <polygon
            points={toPoly(previous)}
            fill="rgba(56, 189, 248, 0.1)"
            className="stroke-sky-500 dark:stroke-sky-400"
            strokeWidth={1.4}
            strokeDasharray="3 3"
          />
        )}

        <polygon
          points={toPoly(current)}
          fill="rgba(5, 150, 105, 0.22)"
          className="stroke-emerald-600 dark:stroke-emerald-400"
          strokeWidth={2}
        />

        {axes.map((a) => {
          const pt = pointFor(current[a.key], a.angleDeg);
          return (
            <circle
              key={`pt-${a.key}`}
              cx={pt.x}
              cy={pt.y}
              r={3.2}
              className="fill-emerald-700 stroke-white dark:fill-emerald-400 dark:stroke-slate-900"
              strokeWidth={1.4}
            />
          );
        })}

        {axes.map((a) => {
          const outer = pointFor(100, a.angleDeg);
          return (
            <text
              key={`lbl-${a.key}`}
              x={outer.x + a.dx}
              y={outer.y + a.dy}
              textAnchor={a.align}
              className="fill-slate-700 text-[10.5px] font-semibold dark:fill-slate-200"
            >
              {a.label} ({current[a.key]})
            </text>
          );
        })}
      </svg>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          Wilayah Terpilih
        </span>
        {previous && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-500 dark:bg-sky-400" />
            Q3 2026
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 border-t border-dashed border-slate-500" />
          Rata-Rata
        </span>
      </div>
    </div>
  );
};

export const IslamicityIndexView: React.FC<IslamicityIndexViewProps> = ({
  districts,
  onSaveDistrict,
  onAddDistrict,
  onDeleteDistrict,
  isOnline,
}) => {
  const [viewMode, setViewMode] = useState<'city' | 'district'>('city');
  const [search, setSearch] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('Semua');
  const [cityFilter, setCityFilter] = useState('Semua');
  const [sortBy, setSortBy] = useState<'overall' | IpiPillarKey>('overall');
  const [selectedId, setSelectedId] = useState<string>(districts[0]?.id ?? '');
  const [showAddModal, setShowAddModal] = useState(false);

  const [draftPillars, setDraftPillars] = useState<IpiPillars>({
    ekonomi: 80,
    hukum: 80,
    sdm: 80,
    sosial: 80,
    lingkungan: 80,
  });
  const [draftNote, setDraftNote] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  // Add modal form states
  const [newProvince, setNewProvince] = useState('Jawa Barat');
  const [newCity, setNewCity] = useState('');
  const [newDistrict, setNewDistrict] = useState('');
  const [newPop, setNewPop] = useState(85);
  const [newUnits, setNewUnits] = useState(4);
  const [newNote, setNewNote] = useState('');
  const [newPillars, setNewPillars] = useState<IpiPillars>({
    ekonomi: 78,
    hukum: 78,
    sdm: 80,
    sosial: 80,
    lingkungan: 76,
  });

  const provinces = useMemo(() => {
    const uniq = Array.from(new Set(districts.map((d) => d.province))).sort();
    return ['Semua', ...uniq];
  }, [districts]);

  const cities = useMemo(() => {
    const source =
      provinceFilter === 'Semua'
        ? districts
        : districts.filter((d) => d.province === provinceFilter);
    const uniq = Array.from(new Set(source.map((d) => d.city))).sort();
    return ['Semua', ...uniq];
  }, [districts, provinceFilter]);

  useEffect(() => {
    if (cityFilter !== 'Semua' && !cities.includes(cityFilter)) {
      setCityFilter('Semua');
    }
  }, [cities, cityFilter]);

  const filteredDistricts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = districts.filter((d) => {
      const matchProv = provinceFilter === 'Semua' || d.province === provinceFilter;
      const matchCity = cityFilter === 'Semua' || d.city === cityFilter;
      const matchSearch =
        !q ||
        d.district.toLowerCase().includes(q) ||
        d.city.toLowerCase().includes(q) ||
        d.province.toLowerCase().includes(q);
      return matchProv && matchCity && matchSearch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'overall') {
        return computeIpiScore(b.pillars) - computeIpiScore(a.pillars);
      }
      return b.pillars[sortBy] - a.pillars[sortBy];
    });
  }, [districts, provinceFilter, cityFilter, search, sortBy]);

  const cityAggregates = useMemo(() => {
    const aggs = aggregateByCity(filteredDistricts);
    if (sortBy === 'overall') return aggs;
    return [...aggs].sort((a, b) => b.pillars[sortBy] - a.pillars[sortBy]);
  }, [filteredDistricts, sortBy]);

  const allAveragePillars = useMemo(() => computeAveragePillars(districts), [districts]);
  const filteredAveragePillars = useMemo(
    () => computeAveragePillars(filteredDistricts),
    [filteredDistricts]
  );

  const scopeOverallScore = useMemo(() => {
    if (filteredDistricts.length === 0) return 0;
    const sum = filteredDistricts.reduce((s, d) => s + computeIpiScore(d.pillars), 0);
    return Number((sum / filteredDistricts.length).toFixed(1));
  }, [filteredDistricts]);

  const scopeAvgDelta = useMemo(() => {
    const deltas = filteredDistricts
      .map((d) => getDistrictDelta(d))
      .filter((v): v is number => v !== null);
    if (deltas.length === 0) return null;
    return Number((deltas.reduce((s, v) => s + v, 0) / deltas.length).toFixed(1));
  }, [filteredDistricts]);

  const topCity = cityAggregates[0] ?? null;
  const topDistrict = useMemo(() => {
    if (filteredDistricts.length === 0) return null;
    return [...filteredDistricts].sort(
      (a, b) => computeIpiScore(b.pillars) - computeIpiScore(a.pillars)
    )[0];
  }, [filteredDistricts]);

  const selectedDistrict =
    districts.find((d) => d.id === selectedId) ?? filteredDistricts[0] ?? districts[0] ?? null;

  useEffect(() => {
    if (!selectedDistrict) return;
    setDraftPillars({ ...selectedDistrict.pillars });
    setDraftNote(selectedDistrict.priorityNote);
    setJustSaved(false);
  }, [selectedDistrict?.id]);

  const draftOverall = computeIpiScore(draftPillars);
  const draftTier = getIpiTier(draftOverall);

  const handleCityDrilldown = (cityName: string, provinceName: string) => {
    setProvinceFilter(provinceName);
    setCityFilter(cityName);
    setViewMode('district');
    const firstInCity = districts.find((d) => d.city === cityName && d.province === provinceName);
    if (firstInCity) {
      setSelectedId(firstInCity.id);
    }
  };

  const handleSaveChanges = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDistrict) return;
    const newOverall = computeIpiScore(draftPillars);
    const prevHistory = selectedDistrict.history.filter((h) => h.period !== 'Q4 2026');
    const updated: IpiDistrictRecord = {
      ...selectedDistrict,
      pillars: { ...draftPillars },
      priorityNote: draftNote.trim(),
      lastUpdatedPeriod: 'Q4 2026',
      history: [
        {
          period: 'Q4 2026',
          overallScore: newOverall,
          pillars: { ...draftPillars },
          notes: draftNote.trim(),
        },
        ...prevHistory,
      ],
    };
    onSaveDistrict(updated);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 3000);
  };

  const handleCreateDistrict = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCity.trim() || !newDistrict.trim() || !newProvince.trim()) return;
    const initialScore = computeIpiScore(newPillars);
    onAddDistrict({
      province: newProvince.trim(),
      city: newCity.trim(),
      district: newDistrict.trim(),
      populationThousands: Math.max(1, Number(newPop) || 50),
      branchUnits: Math.max(0, Number(newUnits) || 1),
      pillars: { ...newPillars },
      lastUpdatedPeriod: 'Q4 2026',
      priorityNote:
        newNote.trim() || 'Pemetaan awal Islamicity Performance Index wilayah baru.',
      history: [
        {
          period: 'Q4 2026',
          overallScore: initialScore,
          pillars: { ...newPillars },
          notes: 'Baseline awal wilayah.',
        },
      ],
    });
    setNewCity('');
    setNewDistrict('');
    setNewNote('');
    setShowAddModal(false);
    setViewMode('district');
  };

  const handleExportPdf = () => {
    const scopeLabel =
      cityFilter !== 'Semua'
        ? cityFilter
        : provinceFilter !== 'Semua'
          ? provinceFilter
          : 'Seluruh Wilayah';
    downloadIslamicityIndexPDF({
      scopeLabel,
      cityAggregates,
      districts: filteredDistricts,
    });
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Rata-Rata Skor IPI
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {scopeOverallScore.toFixed(1)}
            </p>
            {scopeAvgDelta !== null && (
              <span
                className={`inline-flex items-center gap-0.5 font-mono text-xs font-semibold tabular-nums ${
                  scopeAvgDelta > 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : scopeAvgDelta < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-500'
                }`}
              >
                {scopeAvgDelta > 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : scopeAvgDelta < 0 ? (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                ) : (
                  <Minus className="h-3 w-3" />
                )}
                {scopeAvgDelta > 0 ? `+${scopeAvgDelta}` : scopeAvgDelta}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Predikat: {getIpiTier(scopeOverallScore).label}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Kota / Kabupaten Tertinggi
          </p>
          <p className="mt-2 truncate font-display text-lg font-bold text-slate-900 dark:text-white">
            {topCity ? topCity.city : '-'}
          </p>
          <p className="mt-1 font-mono text-xs font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
            {topCity ? `Skor ${topCity.overallScore.toFixed(1)} · ${topCity.districtCount} kec.` : '-'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Kecamatan Tertinggi
          </p>
          <p className="mt-2 truncate font-display text-lg font-bold text-slate-900 dark:text-white">
            {topDistrict ? `Kec. ${topDistrict.district}` : '-'}
          </p>
          <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            {topDistrict
              ? `${topDistrict.city} · Skor ${computeIpiScore(topDistrict.pillars).toFixed(1)}`
              : '-'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Cakupan Wilayah Terukur
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {cityAggregates.length} <span className="text-sm font-normal text-slate-500">kota</span>{' '}
            · {filteredDistricts.length}{' '}
            <span className="text-sm font-normal text-slate-500">kec.</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Data referensi baseline Q4 2026 (dapat diedit)
          </p>
        </div>
      </div>

      {/* 5-Pillar Regional Benchmark Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Komposisi 5 Pilar Islamicity Performance Index
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Skor tertimbang wilayah terfilter (0–100)
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {IPI_PILLARS_META.map((meta) => {
            const val = filteredAveragePillars[meta.key];
            return (
              <div key={meta.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {meta.shortLabel}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                    {val.toFixed(1)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all dark:bg-emerald-500"
                    style={{ width: `${Math.min(100, val)}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Bobot {meta.weightPercent}%
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-col gap-3 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
            <div
              role="tablist"
              aria-label="Tingkat wilayah Islamicity Performance Index"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'city'}
                onClick={() => setViewMode('city')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                  viewMode === 'city'
                    ? 'bg-emerald-700 text-white dark:bg-emerald-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Ringkasan Kota ({cityAggregates.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'district'}
                onClick={() => setViewMode('district')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                  viewMode === 'district'
                    ? 'bg-emerald-700 text-white dark:bg-emerald-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                Detail Kecamatan ({filteredDistricts.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Wilayah
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                Unduh PDF
              </button>
            </div>
          </div>

          <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kota/kecamatan..."
                className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <select
              aria-label="Filter provinsi"
              value={provinceFilter}
              onChange={(e) => setProvinceFilter(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              {provinces.map((p) => (
                <option key={p} value={p}>
                  {p === 'Semua' ? 'Semua Provinsi' : p}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter kota atau kabupaten"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c === 'Semua' ? 'Semua Kota/Kab.' : c}
                </option>
              ))}
            </select>

            <select
              aria-label="Urutkan berdasarkan pilar"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'overall' | IpiPillarKey)}
              className="min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="overall">Urut: Skor IPI Tertinggi</option>
              {IPI_PILLARS_META.map((m) => (
                <option key={m.key} value={m.key}>
                  Urut: {m.shortLabel}
                </option>
              ))}
            </select>
          </div>

          {viewMode === 'city' ? (
            cityAggregates.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                Tidak ada data kota yang sesuai dengan filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-separate border-spacing-y-1 text-left text-xs">
                  <thead>
                    <tr className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <th className="px-2 py-2 text-center">#</th>
                      <th className="px-2 py-2">Kota / Kabupaten</th>
                      <th className="px-1 py-2 text-center">Eko</th>
                      <th className="px-1 py-2 text-center">Hkm</th>
                      <th className="px-1 py-2 text-center">SDM</th>
                      <th className="px-1 py-2 text-center">Sos</th>
                      <th className="px-1 py-2 text-center">Ling</th>
                      <th className="px-2 py-2 text-right">IPI</th>
                      <th className="px-2 py-2 text-center">Tren</th>
                      <th className="px-2 py-2 text-right">Predikat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cityAggregates.map((city, idx) => {
                      const tier = getIpiTier(city.overallScore);
                      return (
                        <tr
                          key={`${city.province}-${city.city}`}
                          onClick={() => handleCityDrilldown(city.city, city.province)}
                          title="Klik untuk melihat seluruh kecamatan di kota ini"
                          className="cursor-pointer transition-colors hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30"
                        >
                          <td className="rounded-l-lg px-2 py-2.5 text-center font-mono font-bold text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="px-2 py-2.5">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {city.city}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {city.province} · {city.districtCount} kecamatan · Unggul: {city.topDistrict}
                            </p>
                          </td>
                          {IPI_PILLARS_META.map((m) => {
                            const val = city.pillars[m.key];
                            return (
                              <td key={m.key} className="px-1 py-2 text-center">
                                <span
                                  className={`inline-flex min-w-[40px] items-center justify-center rounded-md px-1.5 py-1 font-mono text-[11px] font-semibold tabular-nums ${getIpiTier(val).cellClass}`}
                                >
                                  {val.toFixed(0)}
                                </span>
                              </td>
                            );
                          })}
                          <td className="px-2 py-2.5 text-right font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                            {city.overallScore.toFixed(1)}
                          </td>
                          <td className="px-2 py-2.5 text-center font-mono text-xs tabular-nums">
                            {city.delta === null ? (
                              <span className="text-slate-400">–</span>
                            ) : (
                              <span
                                className={
                                  city.delta > 0
                                    ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                    : city.delta < 0
                                      ? 'font-semibold text-rose-600 dark:text-rose-400'
                                      : 'text-slate-500'
                                }
                              >
                                {city.delta > 0 ? `+${city.delta}` : city.delta}
                              </span>
                            )}
                          </td>
                          <td className="rounded-r-lg px-2 py-2.5 text-right">
                            <span
                              className={`inline-flex whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-medium ${tier.badgeClass}`}
                            >
                              {tier.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                  Klik baris kota/kabupaten untuk menelusuri rincian skor setiap kecamatan di dalamnya.
                </p>
              </div>
            )
          ) : filteredDistricts.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Tidak ada kecamatan yang sesuai dengan filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-separate border-spacing-y-1 text-left text-xs">
                <thead>
                  <tr className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="px-2 py-2 text-center">#</th>
                    <th className="px-2 py-2">Kecamatan & Kota</th>
                    <th className="px-1 py-2 text-center">Eko</th>
                    <th className="px-1 py-2 text-center">Hkm</th>
                    <th className="px-1 py-2 text-center">SDM</th>
                    <th className="px-1 py-2 text-center">Sos</th>
                    <th className="px-1 py-2 text-center">Ling</th>
                    <th className="px-2 py-2 text-right">IPI</th>
                    <th className="px-2 py-2 text-center">Tren</th>
                    <th className="px-2 py-2 text-right">Predikat</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDistricts.map((dist, idx) => {
                    const score = computeIpiScore(dist.pillars);
                    const tier = getIpiTier(score);
                    const delta = getDistrictDelta(dist);
                    const isSelected = selectedDistrict?.id === dist.id;
                    return (
                      <tr
                        key={dist.id}
                        onClick={() => setSelectedId(dist.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="rounded-l-lg px-2 py-2 text-center font-mono font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="px-2 py-2">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            Kec. {dist.district}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {dist.city} · {dist.populationThousands} rb jiwa · {dist.branchUnits} unit
                          </p>
                        </td>
                        {IPI_PILLARS_META.map((m) => {
                          const val = dist.pillars[m.key];
                          return (
                            <td key={m.key} className="px-1 py-2 text-center">
                              <span
                                className={`inline-flex min-w-[38px] items-center justify-center rounded-md px-1.5 py-1 font-mono text-[11px] font-semibold tabular-nums ${getIpiTier(val).cellClass}`}
                              >
                                {val}
                              </span>
                            </td>
                          );
                        })}
                        <td className="px-2 py-2 text-right font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                          {score.toFixed(1)}
                        </td>
                        <td className="px-2 py-2 text-center font-mono text-xs tabular-nums">
                          {delta === null ? (
                            <span className="text-slate-400">–</span>
                          ) : (
                            <span
                              className={
                                delta > 0
                                  ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                  : delta < 0
                                    ? 'font-semibold text-rose-600 dark:text-rose-400'
                                    : 'text-slate-500'
                              }
                            >
                              {delta > 0 ? `+${delta}` : delta}
                            </span>
                          )}
                        </td>
                        <td className="rounded-r-lg px-2 py-2 text-right">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-medium ${tier.badgeClass}`}
                          >
                            {tier.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Legend */}
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-[11px] dark:border-slate-800">
            <span className="mr-1 font-medium text-slate-500 dark:text-slate-400">Kategori:</span>
            {[
              { label: 'Kaffah Unggul (≥85)', cls: getIpiTier(90).cellClass },
              { label: 'Maju & Seimbang (75–84)', cls: getIpiTier(80).cellClass },
              { label: 'Berkembang (65–74)', cls: getIpiTier(70).cellClass },
              { label: 'Perlu Penguatan (<65)', cls: getIpiTier(60).cellClass },
            ].map((item) => (
              <span key={item.label} className={`rounded-md px-2 py-0.5 font-medium ${item.cls}`}>
                {item.label}
              </span>
            ))}
          </div>
        </div>

        {/* Right Inspector & Evaluator Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          {selectedDistrict ? (
            <form onSubmit={handleSaveChanges} className="space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3.5 dark:border-slate-800">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {selectedDistrict.province}
                  </p>
                  <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                    Kec. {selectedDistrict.district}
                  </h3>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {selectedDistrict.city} · {selectedDistrict.populationThousands} rb jiwa
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {draftOverall.toFixed(1)}
                  </p>
                  <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {draftTier.label}
                  </p>
                </div>
              </div>

              <IpiPentagonChart
                current={draftPillars}
                average={allAveragePillars}
                previous={getPreviousDistrictPillars(selectedDistrict)}
              />

              <div className="space-y-3 border-t border-slate-200 pt-3.5 dark:border-slate-800">
                {IPI_PILLARS_META.map((meta) => (
                  <div key={meta.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {meta.label}{' '}
                        <span className="text-[10px] text-slate-400">({meta.weightPercent}%)</span>
                      </span>
                      <span className="font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {draftPillars[meta.key]}
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label={`Skor ${meta.label} Kecamatan ${selectedDistrict.district}`}
                      min={40}
                      max={100}
                      value={draftPillars[meta.key]}
                      onChange={(e) => {
                        setDraftPillars((prev) => ({
                          ...prev,
                          [meta.key]: Number(e.target.value),
                        }));
                        setJustSaved(false);
                      }}
                      className="w-full accent-emerald-700"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 border-t border-slate-200 pt-3 dark:border-slate-800">
                <label
                  htmlFor="ipi-priority-note"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Catatan Prioritas Wilayah
                </label>
                <textarea
                  id="ipi-priority-note"
                  rows={2}
                  value={draftNote}
                  onChange={(e) => {
                    setDraftNote(e.target.value);
                    setJustSaved(false);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Simpan Pembaruan IPI
                </button>

                {districts.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Hapus Kecamatan ${selectedDistrict.district}`}
                    onClick={() => onDeleteDistrict(selectedDistrict.id)}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              {justSaved && (
                <p className="text-center text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Skor IPI Kec. {selectedDistrict.district} berhasil diperbarui.
                </p>
              )}
            </form>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Pilih kecamatan untuk melihat profil 5 pilar IPI.
            </p>
          )}
        </div>
      </div>

      {/* AI Regional Advisory */}
      <AIPanel
        mode="culture_change"
        title="Rekomendasi Strategis Penguatan IPI Wilayah (AI)"
        subtitle="Analisis berbasis data kota dan kecamatan aktif untuk memprioritaskan program ekonomi halal, tata kelola, SDM, sosial, dan lingkungan."
        defaultPrompt={`Berikan 3 rekomendasi prioritas untuk meningkatkan Islamicity Performance Index di wilayah dengan skor terendah${selectedDistrict ? `, serta evaluasi untuk Kec. ${selectedDistrict.district} (${selectedDistrict.city})` : ''}.`}
        isOnline={isOnline}
        quickPrompts={[
          'Susun rencana peningkatan pilar Lingkungan & Hukum di kecamatan skor terendah',
          'Bagaimana menyelaraskan program SDM & zakat produktif antar kecamatan?',
        ]}
        contextData={{
          cityRankings: cityAggregates.slice(0, 8),
          selectedDistrict,
          averagePillars: filteredAveragePillars,
        }}
      />

      {/* Add District Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Tambah Wilayah Kota & Kecamatan
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Tutup formulir tambah wilayah"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDistrict} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Provinsi
                  </label>
                  <input
                    type="text"
                    required
                    value={newProvince}
                    onChange={(e) => setNewProvince(e.target.value)}
                    placeholder="Contoh: Jawa Tengah"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Kota / Kabupaten
                  </label>
                  <input
                    type="text"
                    required
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    placeholder="Contoh: Kota Semarang"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Kecamatan
                  </label>
                  <input
                    type="text"
                    required
                    value={newDistrict}
                    onChange={(e) => setNewDistrict(e.target.value)}
                    placeholder="Tembalang"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Penduduk (rb jiwa)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={newPop}
                    onChange={(e) => setNewPop(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Unit Layanan
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newUnits}
                    onChange={(e) => setNewUnits(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-2.5 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    Skor Awal 5 Pilar IPI
                  </span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    Total: {computeIpiScore(newPillars).toFixed(1)}
                  </span>
                </div>
                {IPI_PILLARS_META.map((m) => (
                  <div key={m.key} className="flex items-center gap-3">
                    <span className="w-24 text-xs text-slate-600 dark:text-slate-400">
                      {m.shortLabel}
                    </span>
                    <input
                      type="range"
                      min={40}
                      max={100}
                      value={newPillars[m.key]}
                      onChange={(e) =>
                        setNewPillars((prev) => ({
                          ...prev,
                          [m.key]: Number(e.target.value),
                        }))
                      }
                      className="flex-1 accent-emerald-700"
                    />
                    <span className="w-8 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                      {newPillars[m.key]}
                    </span>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Catatan Prioritas Awal
                </label>
                <textarea
                  rows={2}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Fokus pengembangan utama di kecamatan ini..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  Simpan Wilayah
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
