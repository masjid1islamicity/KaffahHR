import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Download,
  History,
  Mic,
  MicOff,
  Minus,
  Search,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import type {
  IslamicValueKey,
  SatfEvaluationRecord,
  SatfScores,
  TalentMember,
} from '../types';
import { downloadSatfMatrixPDF } from '../utils/pdfReport';
import {
  computeSatfComposite,
  ensureTalentSatf,
  EVALUATION_PERIODS,
  getPeriodDelta,
  getSatfForPeriod,
  getScoreBand,
  SATF_DIMENSIONS,
  SATF_RUBRIC_LEVELS,
  sortHistoryByDate,
} from '../utils/satfCompetency';
import { AvatarWithFallback } from './AvatarWithFallback';

interface SatfCompetencyMatrixProps {
  talents: TalentMember[];
  selectedTalentId: string;
  onSelectTalent: (id: string) => void;
  onSaveEvaluation: (talentId: string, record: SatfEvaluationRecord) => void;
}

const TARGET_BENCHMARK = 90;

const SatfRadarChart: React.FC<{
  current: SatfScores;
  previous?: SatfScores;
}> = ({ current, previous }) => {
  const width = 280;
  const height = 236;
  const cx = width / 2;
  const cy = height / 2;
  const radius = 72;

  // Top: Sidiq, Right: Amanah, Bottom: Tabligh, Left: Fathonah
  const axes: Array<{ key: IslamicValueKey; label: string; angleDeg: number }> = [
    { key: 'sidiq', label: 'Sidiq', angleDeg: -90 },
    { key: 'amanah', label: 'Amanah', angleDeg: 0 },
    { key: 'tabligh', label: 'Tabligh', angleDeg: 90 },
    { key: 'fathonah', label: 'Fathonah', angleDeg: 180 },
  ];

  const pointFor = (value: number, angleDeg: number) => {
    const clamped = Math.max(0, Math.min(100, value)) / 100;
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: cx + Math.cos(rad) * radius * clamped,
      y: cy + Math.sin(rad) * radius * clamped,
    };
  };

  const toPolygon = (scores: SatfScores) =>
    axes
      .map((a) => {
        const pt = pointFor(scores[a.key], a.angleDeg);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const gridLevels = [50, 75, 100];
  const benchmarkScores: SatfScores = {
    sidiq: TARGET_BENCHMARK,
    amanah: TARGET_BENCHMARK,
    tabligh: TARGET_BENCHMARK,
    fathonah: TARGET_BENCHMARK,
  };

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-56 w-full max-w-[280px]"
        role="img"
        aria-label="Grafik radar kompetensi Sidiq, Amanah, Tabligh, dan Fathonah"
      >
        {gridLevels.map((lvl) => (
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
          points={toPolygon(benchmarkScores)}
          fill="none"
          className="stroke-slate-400 dark:stroke-slate-500"
          strokeWidth={1.2}
          strokeDasharray="4 3"
        />

        {previous && (
          <polygon
            points={toPolygon(previous)}
            fill="rgba(56, 189, 248, 0.12)"
            className="stroke-sky-500 dark:stroke-sky-400"
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />
        )}

        <polygon
          points={toPolygon(current)}
          fill="rgba(5, 150, 105, 0.22)"
          className="stroke-emerald-600 dark:stroke-emerald-400"
          strokeWidth={2}
        />

        {axes.map((a) => {
          const pt = pointFor(current[a.key], a.angleDeg);
          return (
            <circle
              key={`dot-${a.key}`}
              cx={pt.x}
              cy={pt.y}
              r={3.5}
              className="fill-emerald-700 stroke-white dark:fill-emerald-400 dark:stroke-slate-900"
              strokeWidth={1.5}
            />
          );
        })}

        <text
          x={cx}
          y={22}
          textAnchor="middle"
          className="fill-slate-800 text-[11px] font-semibold dark:fill-slate-100"
        >
          Sidiq ({current.sidiq})
        </text>
        <text
          x={width - 6}
          y={cy - 2}
          textAnchor="end"
          className="fill-slate-800 text-[11px] font-semibold dark:fill-slate-100"
        >
          Amanah
        </text>
        <text
          x={width - 6}
          y={cy + 12}
          textAnchor="end"
          className="fill-emerald-700 font-mono text-[10px] font-semibold dark:fill-emerald-400"
        >
          {current.amanah}
        </text>
        <text
          x={cx}
          y={height - 14}
          textAnchor="middle"
          className="fill-slate-800 text-[11px] font-semibold dark:fill-slate-100"
        >
          Tabligh ({current.tabligh})
        </text>
        <text
          x={6}
          y={cy - 2}
          textAnchor="start"
          className="fill-slate-800 text-[11px] font-semibold dark:fill-slate-100"
        >
          Fathonah
        </text>
        <text
          x={6}
          y={cy + 12}
          textAnchor="start"
          className="fill-emerald-700 font-mono text-[10px] font-semibold dark:fill-emerald-400"
        >
          {current.fathonah}
        </text>
      </svg>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          Skor Evaluasi
        </span>
        {previous && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-500 dark:bg-sky-400" />
            Periode Sebelumnya
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 border-t border-dashed border-slate-500" />
          Target ({TARGET_BENCHMARK})
        </span>
      </div>
    </div>
  );
};

export const SatfCompetencyMatrix: React.FC<SatfCompetencyMatrixProps> = ({
  talents,
  selectedTalentId,
  onSelectTalent,
  onSaveEvaluation,
}) => {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('Semua');
  const [viewPeriod, setViewPeriod] = useState<string>('latest');
  const [bottomTab, setBottomTab] = useState<'history' | 'rubric'>('history');

  const [evalPeriod, setEvalPeriod] = useState<string>('Q4 2026');
  const [evaluatorName, setEvaluatorName] = useState('Rahmawati Hidayah');
  const [draftScores, setDraftScores] = useState<SatfScores>({
    sidiq: 85,
    amanah: 85,
    tabligh: 85,
    fathonah: 85,
  });
  const [draftNotes, setDraftNotes] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  const departments = useMemo(() => {
    const unique = Array.from(new Set(talents.map((t) => t.department)));
    return ['Semua', ...unique];
  }, [talents]);

  const filteredTalents = useMemo(() => {
    return talents.filter((t) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q || t.name.toLowerCase().includes(q) || t.role.toLowerCase().includes(q);
      const matchDept = deptFilter === 'Semua' || t.department === deptFilter;
      return matchSearch && matchDept;
    });
  }, [talents, search, deptFilter]);

  const selectedTalent = useMemo(
    () => talents.find((t) => t.id === selectedTalentId) ?? filteredTalents[0] ?? talents[0] ?? null,
    [talents, selectedTalentId, filteredTalents]
  );

  // Sync draft form whenever selected talent changes
  useEffect(() => {
    if (!selectedTalent) return;
    const baseScores = ensureTalentSatf(selectedTalent);
    setDraftScores({ ...baseScores });
    setEvalPeriod(selectedTalent.lastEvaluationPeriod || 'Q4 2026');
    const latestHistory = sortHistoryByDate(selectedTalent.satfHistory)[0];
    setDraftNotes(latestHistory?.notes ?? '');
    setJustSaved(false);
  }, [selectedTalent?.id]);

  // Also load notes/scores if user switches evaluation period manually
  const handleEvalPeriodChange = (nextPeriod: string) => {
    setEvalPeriod(nextPeriod);
    if (!selectedTalent) return;
    const existing = (selectedTalent.satfHistory ?? []).find((h) => h.period === nextPeriod);
    if (existing) {
      setDraftScores({ ...existing.scores });
      setDraftNotes(existing.notes);
    }
    setJustSaved(false);
  };

  const handleFinalTranscript = useCallback((transcript: string) => {
    setDraftNotes((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
  }, []);

  const {
    isSupported: speechSupported,
    isListening,
    interimTranscript,
    error: speechError,
    startListening,
    stopListening,
    clearError: clearSpeechError,
  } = useSpeechRecognition({
    lang: 'id-ID',
    onFinalTranscript: handleFinalTranscript,
  });

  const toggleVoice = () => {
    if (isListening) {
      stopListening();
      return;
    }
    clearSpeechError();
    startListening();
  };

  const matrixRows = useMemo(() => {
    return filteredTalents.map((t) => {
      const { scores, record } = getSatfForPeriod(t, viewPeriod);
      const composite = computeSatfComposite(scores);
      const band = getScoreBand(composite);
      const delta = getPeriodDelta(t, viewPeriod);
      return {
        talent: t,
        scores,
        record,
        composite,
        band,
        delta,
      };
    });
  }, [filteredTalents, viewPeriod]);

  const orgAverages = useMemo(() => {
    const count = Math.max(1, matrixRows.length);
    const sums: SatfScores = { sidiq: 0, amanah: 0, tabligh: 0, fathonah: 0 };
    let prevSum: SatfScores = { sidiq: 0, amanah: 0, tabligh: 0, fathonah: 0 };
    let prevCount = 0;

    matrixRows.forEach((row) => {
      sums.sidiq += row.scores.sidiq;
      sums.amanah += row.scores.amanah;
      sums.tabligh += row.scores.tabligh;
      sums.fathonah += row.scores.fathonah;

      const sorted = sortHistoryByDate(row.talent.satfHistory);
      if (sorted.length >= 2) {
        prevSum.sidiq += sorted[1].scores.sidiq;
        prevSum.amanah += sorted[1].scores.amanah;
        prevSum.tabligh += sorted[1].scores.tabligh;
        prevSum.fathonah += sorted[1].scores.fathonah;
        prevCount += 1;
      }
    });

    return SATF_DIMENSIONS.map((dim) => {
      const avg = sums[dim.key] / count;
      const prevAvg = prevCount > 0 ? prevSum[dim.key] / prevCount : null;
      const delta = prevAvg !== null ? Number((avg - prevAvg).toFixed(1)) : null;
      return {
        ...dim,
        avg: Number(avg.toFixed(1)),
        band: getScoreBand(avg),
        delta,
      };
    });
  }, [matrixRows]);

  const selectedHistory = useMemo(
    () => sortHistoryByDate(selectedTalent?.satfHistory),
    [selectedTalent]
  );

  const previousScoresForSelected = useMemo(() => {
    if (selectedHistory.length === 0) return undefined;
    const other = selectedHistory.find((h) => h.period !== evalPeriod);
    return other?.scores;
  }, [selectedHistory, evalPeriod]);

  const draftComposite = computeSatfComposite(draftScores);
  const draftBand = getScoreBand(draftComposite);

  const handleScoreChange = (key: IslamicValueKey, value: number) => {
    const clamped = Math.max(50, Math.min(100, Math.round(value)));
    setDraftScores((prev) => ({ ...prev, [key]: clamped }));
    setJustSaved(false);
  };

  const handleSubmitEvaluation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTalent) return;
    if (isListening) stopListening();

    const record: SatfEvaluationRecord = {
      id: `eval-${selectedTalent.id}-${evalPeriod.replace(/\s+/g, '').toLowerCase()}`,
      period: evalPeriod,
      evaluatedAt: new Date().toISOString().slice(0, 10),
      evaluator: evaluatorName.trim() || 'Manajer SDM',
      scores: { ...draftScores },
      compositeScore: draftComposite,
      notes:
        draftNotes.trim() ||
        `Evaluasi berkala ${evalPeriod} selesai dengan predikat ${draftBand.label}.`,
    };

    onSaveEvaluation(selectedTalent.id, record);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 3500);
  };

  const handleDownloadPdf = () => {
    const periodLabel = viewPeriod === 'latest' ? 'Evaluasi Terbaru' : viewPeriod;
    downloadSatfMatrixPDF({
      talents: filteredTalents,
      periodLabel,
      getRowScores: (talent) => {
        const { scores } = getSatfForPeriod(talent, viewPeriod);
        const composite = computeSatfComposite(scores);
        const band = getScoreBand(composite);
        const delta = getPeriodDelta(talent, viewPeriod);
        return {
          ...scores,
          composite,
          bandLabel: band.label,
          deltaLabel: delta === null ? '-' : delta > 0 ? `+${delta}` : `${delta}`,
        };
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* 4 Summary Cards: Sidiq, Amanah, Tabligh, Fathonah */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {orgAverages.map((dim) => (
          <div
            key={dim.key}
            className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {dim.label}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Bobot {dim.weightPercent}%
                </p>
              </div>
              <span className="font-serif text-base text-slate-400 dark:text-slate-500" lang="ar">
                {dim.arabic}
              </span>
            </div>

            <div className="mt-3 flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {dim.avg.toFixed(1)}
              </p>
              {dim.delta !== null && (
                <span
                  className={`inline-flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums ${
                    dim.delta > 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : dim.delta < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {dim.delta > 0 ? (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  ) : dim.delta < 0 ? (
                    <ArrowDownRight className="h-3.5 w-3.5" />
                  ) : (
                    <Minus className="h-3 w-3" />
                  )}
                  {dim.delta > 0 ? `+${dim.delta}` : dim.delta}
                </span>
              )}
            </div>

            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all dark:bg-emerald-500"
                style={{ width: `${Math.min(100, dim.avg)}%` }}
              />
            </div>

            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              Level {dim.band.level} · {dim.band.label}
            </p>
          </div>
        ))}
      </div>

      {/* Main Matrix Table + Interactive Periodic Evaluator */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-col gap-3 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Matriks Kompetensi Etika Kerja Islami (S-A-T-F)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Klik baris talenta untuk menilai skor berkala Sidiq, Amanah, Tabligh, dan Fathonah.
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex min-h-[38px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              Unduh PDF Matriks
            </button>
          </div>

          <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari talenta atau peran..."
                className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <select
              aria-label="Filter departemen matriks"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d === 'Semua' ? 'Semua Departemen' : d}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter periode evaluasi"
              value={viewPeriod}
              onChange={(e) => setViewPeriod(e.target.value)}
              className="min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="latest">Periode Terbaru</option>
              {EVALUATION_PERIODS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {matrixRows.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Tidak ada talenta yang cocok dengan pencarian Anda.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-separate border-spacing-y-1 text-left text-xs">
                <thead>
                  <tr className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="px-2 py-2">Talenta</th>
                    <th className="px-1.5 py-2 text-center">Sidiq</th>
                    <th className="px-1.5 py-2 text-center">Amanah</th>
                    <th className="px-1.5 py-2 text-center">Tabligh</th>
                    <th className="px-1.5 py-2 text-center">Fathonah</th>
                    <th className="px-2 py-2 text-right">Rata-Rata</th>
                    <th className="px-2 py-2 text-center">Tren</th>
                    <th className="px-2 py-2 text-right">Predikat</th>
                  </tr>
                </thead>
                <tbody>
                  {matrixRows.map(({ talent, scores, composite, band, delta }) => {
                    const isSelected = selectedTalent?.id === talent.id;
                    return (
                      <tr
                        key={talent.id}
                        onClick={() => onSelectTalent(talent.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="rounded-l-lg px-2 py-2">
                          <div className="flex items-center gap-2.5">
                            <AvatarWithFallback
                              src={talent.avatarUrl}
                              name={talent.name}
                              sizeClass="h-8 w-8"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                {talent.name}
                              </p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {talent.department}
                                {talent.evaluationPending ? ' · Perlu evaluasi' : ''}
                              </p>
                            </div>
                          </div>
                        </td>

                        {SATF_DIMENSIONS.map((dim) => {
                          const val = scores[dim.key];
                          const cellBand = getScoreBand(val);
                          return (
                            <td key={dim.key} className="px-1 py-2 text-center">
                              <span
                                title={`${dim.label}: ${val} (Level ${cellBand.level} - ${cellBand.label})`}
                                className={`inline-flex min-w-[44px] items-center justify-center rounded-md px-2 py-1.5 font-mono text-xs font-semibold tabular-nums ${cellBand.cellClass}`}
                              >
                                {val}
                              </span>
                            </td>
                          );
                        })}

                        <td className="px-2 py-2 text-right font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                          {composite}
                        </td>

                        <td className="px-2 py-2 text-center font-mono text-xs tabular-nums">
                          {delta === null ? (
                            <span className="text-slate-400 dark:text-slate-500">–</span>
                          ) : delta > 0 ? (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 dark:text-emerald-400">
                              +{delta}
                            </span>
                          ) : delta < 0 ? (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-rose-600 dark:text-rose-400">
                              {delta}
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400">0</span>
                          )}
                        </td>

                        <td className="rounded-r-lg px-2 py-2 text-right">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-medium ${band.badgeClass}`}
                          >
                            {band.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Legend Strip */}
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-[11px] dark:border-slate-800">
            <span className="mr-1 font-medium text-slate-500 dark:text-slate-400">
              Skala Rubrik:
            </span>
            {SATF_RUBRIC_LEVELS.map((lvl) => (
              <span
                key={lvl.level}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${lvl.cellClass}`}
              >
                <span className="font-mono font-bold">L{lvl.level}</span>
                <span>{lvl.label}</span>
                <span className="opacity-75">({lvl.rangeLabel})</span>
              </span>
            ))}
          </div>
        </div>

        {/* Right Evaluator Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          {selectedTalent ? (
            <form onSubmit={handleSubmitEvaluation} className="space-y-4">
              <div className="flex items-center gap-3 border-b border-slate-200 pb-3.5 dark:border-slate-800">
                <AvatarWithFallback
                  src={selectedTalent.avatarUrl}
                  name={selectedTalent.name}
                  sizeClass="h-11 w-11"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {selectedTalent.name}
                  </h3>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {selectedTalent.role}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {draftComposite}
                  </p>
                  <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    L{draftBand.level} · {draftBand.label}
                  </p>
                </div>
              </div>

              <SatfRadarChart current={draftScores} previous={previousScoresForSelected} />

              <div className="grid grid-cols-2 gap-2.5 border-t border-slate-200 pt-3.5 dark:border-slate-800">
                <div>
                  <label
                    htmlFor="satf-eval-period"
                    className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                  >
                    Periode Evaluasi
                  </label>
                  <select
                    id="satf-eval-period"
                    value={evalPeriod}
                    onChange={(e) => handleEvalPeriodChange(e.target.value)}
                    className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {EVALUATION_PERIODS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="satf-evaluator-name"
                    className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                  >
                    Evaluator
                  </label>
                  <input
                    id="satf-evaluator-name"
                    type="text"
                    value={evaluatorName}
                    onChange={(e) => setEvaluatorName(e.target.value)}
                    className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-1">
                {SATF_DIMENSIONS.map((dim) => {
                  const score = draftScores[dim.key];
                  const band = getScoreBand(score);
                  return (
                    <div key={dim.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {dim.label}{' '}
                          <span className="font-serif text-[11px] font-normal text-slate-400 dark:text-slate-500">
                            {dim.arabic}
                          </span>
                        </span>
                        <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {score}{' '}
                          <span className="font-sans text-[10px] font-normal text-slate-500 dark:text-slate-400">
                            · {band.label}
                          </span>
                        </span>
                      </div>

                      <input
                        type="range"
                        aria-label={`Skor ${dim.label}`}
                        min={50}
                        max={100}
                        value={score}
                        onChange={(e) => handleScoreChange(dim.key, Number(e.target.value))}
                        className="w-full accent-emerald-700"
                      />

                      <div className="flex items-center justify-between gap-1">
                        {SATF_RUBRIC_LEVELS.map((lvl) => {
                          const active = band.level === lvl.level;
                          return (
                            <button
                              key={lvl.level}
                              type="button"
                              title={`Level ${lvl.level}: ${lvl.label} (${lvl.representativeScore})`}
                              onClick={() => handleScoreChange(dim.key, lvl.representativeScore)}
                              className={`flex-1 rounded py-1 text-[10px] font-semibold transition-colors ${
                                active
                                  ? 'bg-emerald-700 text-white dark:bg-emerald-600'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                              }`}
                            >
                              L{lvl.level}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1.5 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="satf-eval-notes"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Catatan Bukti Perilaku & Arahan
                  </label>
                  <button
                    type="button"
                    onClick={toggleVoice}
                    disabled={!speechSupported}
                    className={`inline-flex min-h-[28px] items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      isListening
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {isListening ? (
                      <>
                        <MicOff className="h-3 w-3" />
                        Stop
                      </>
                    ) : (
                      <>
                        <Mic className="h-3 w-3 text-emerald-700 dark:text-emerald-400" />
                        Dikte
                      </>
                    )}
                  </button>
                </div>

                <textarea
                  id="satf-eval-notes"
                  rows={2}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Tuliskan contoh nyata perilaku Sidiq, Amanah, Tabligh, dan Fathonah..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />

                {isListening && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    Mendengarkan: <span className="italic">{interimTranscript || '...'}</span>
                  </p>
                )}
                {speechError && (
                  <p className="text-[11px] text-red-600 dark:text-red-400">{speechError}</p>
                )}
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <CheckCircle2 className="h-4 w-4" />
                Simpan Evaluasi Berkala ({evalPeriod})
              </button>

              {justSaved && (
                <p className="text-center text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Evaluasi {evalPeriod} berhasil tersimpan & indeks Kaffah diperbarui.
                </p>
              )}
            </form>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Pilih talenta pada matriks untuk memulai evaluasi.
            </p>
          )}
        </div>
      </div>

      {/* Bottom Panel: Periodic History & Behavioral Rubric Guide */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBottomTab('history')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                bottomTab === 'history'
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Riwayat Evaluasi {selectedTalent ? `· ${selectedTalent.name}` : ''}
            </button>

            <button
              type="button"
              onClick={() => setBottomTab('rubric')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                bottomTab === 'rubric'
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Indikator & Rubrik Penilaian
            </button>
          </div>
        </div>

        {bottomTab === 'history' ? (
          selectedHistory.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada riwayat evaluasi berkala untuk talenta ini. Simpan penilaian pertama di panel evaluasi.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2 pr-3">Periode & Tanggal</th>
                    <th className="py-2 pr-3">Evaluator</th>
                    <th className="py-2 px-2 text-right">Sidiq</th>
                    <th className="py-2 px-2 text-right">Amanah</th>
                    <th className="py-2 px-2 text-right">Tabligh</th>
                    <th className="py-2 px-2 text-right">Fathonah</th>
                    <th className="py-2 px-2 text-right">Total</th>
                    <th className="py-2 pl-3">Catatan Evaluasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {selectedHistory.map((item, idx) => {
                    const prev = selectedHistory[idx + 1];
                    const delta = prev ? item.compositeScore - prev.compositeScore : null;
                    return (
                      <tr key={item.id}>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {item.period}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {new Date(item.evaluatedAt).toLocaleDateString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        </td>
                        <td className="py-3 pr-3 text-slate-600 dark:text-slate-400">
                          {item.evaluator}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {item.scores.sidiq}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {item.scores.amanah}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {item.scores.tabligh}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {item.scores.fathonah}
                        </td>
                        <td className="py-3 px-2 text-right whitespace-nowrap">
                          <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {item.compositeScore}
                          </span>
                          {delta !== null && (
                            <span
                              className={`ml-1.5 font-mono text-[10px] ${
                                delta > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : delta < 0
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-slate-400'
                              }`}
                            >
                              ({delta > 0 ? `+${delta}` : delta})
                            </span>
                          )}
                        </td>
                        <td className="py-3 pl-3 max-w-xs text-slate-600 dark:text-slate-300">
                          {item.notes}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {SATF_DIMENSIONS.map((dim) => (
              <div
                key={dim.key}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {dim.label}{' '}
                    <span className="font-serif text-sm font-normal text-slate-400" lang="ar">
                      ({dim.arabic})
                    </span>
                  </h4>
                  <span className="font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    Bobot {dim.weightPercent}%
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{dim.shortDesc}</p>
                <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {dim.indicators.map((ind, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                      <span>{ind}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
