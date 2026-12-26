import {
  ArrowRight,
  Bot,
  Check,
  Copy,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  WifiOff,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import type {
  AssistantMessage,
  ChangeInitiative,
  CulturePillar,
  DepartmentSyncRecord,
  InAppNotification,
  InnovationIdea,
  ModuleKey,
  TalentMember,
  TrainingProgram,
} from '../types';

interface VirtualAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  activeModule: ModuleKey;
  onNavigateModule: (mod: ModuleKey) => void;
  talents: TalentMember[];
  trainings: TrainingProgram[];
  departments: DepartmentSyncRecord[];
  changes: ChangeInitiative[];
  innovations: InnovationIdea[];
  pillars: CulturePillar[];
  notifications: InAppNotification[];
  messages: AssistantMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<AssistantMessage[]>>;
  isOnline: boolean;
}

const MODULE_LABELS: Record<ModuleKey, string> = {
  overview: 'Dasbor Prediktif',
  training: 'Diklat & ROI SDM',
  talent: 'Operasional & Talenta',
  culture: 'Budaya & Kepemimpinan',
  regional: 'Indeks Wilayah (IPI)',
  business: 'Bisnis & Kewirausahaan',
  platform: 'API, Keamanan & Paket',
};

const MODULE_PROMPTS: Record<ModuleKey, string[]> = {
  overview: [
    'Ringkas kesehatan organisasi dan risiko prioritas hari ini',
    'Apa langkah strategis 90 hari untuk menekan attrition?',
    'Siapa talenta yang perlu evaluasi segera?',
  ],
  training: [
    'Program pelatihan mana yang ROI-nya paling tinggi?',
    'Bagaimana membuktikan pelatihan sebagai investasi bukan biaya?',
    'Rekomendasikan kurikulum untuk menutup gap kompetensi bisnis',
  ],
  talent: [
    'Siapa saja kandidat siap suksesi beserta kekuatannya?',
    'Susun agenda coaching singkat untuk talenta berisiko tinggi',
    'Evaluasi kesesuaian indeks Kaffah dengan kompensasi tim',
  ],
  culture: [
    'Bagaimana memperkuat etos Cerdas, Keras, Tuntas, Ikhlas di tim?',
    'Inisiatif perubahan mana yang paling butuh dukungan pemimpin?',
    'Berikan panduan komunikasi perubahan untuk tim lapangan',
  ],
  regional: [
    'Wilayah kota atau kecamatan mana yang butuh intervensi IPI segera?',
    'Bagaimana meningkatkan pilar Ekonomi & Tata Kelola di kecamatan?',
    'Bandingkan profil Islamicity Performance Index antar kota aktif',
  ],
  business: [
    'Ide inovasi mana yang paling layak diprioritaskan kuartal ini?',
    'Bagaimana mengoptimalkan kemitraan ekosistem digital yang aktif?',
    'Susun kerangka validasi pasar untuk produk intrapreneurship baru',
  ],
  platform: [
    'Jelaskan status sinkronisasi API lintas departemen saat ini',
    'Bagaimana menjaga produktivitas tim saat mode offline aktif?',
    'Bandingkan paket langganan untuk tim 250 karyawan',
  ],
};

function detectSuggestedModule(text: string): ModuleKey | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('diklat & roi') || lower.includes('pelatihan') || lower.includes('roi')) {
    return 'training';
  }
  if (lower.includes('operasional & talenta') || lower.includes('suksesi') || lower.includes('coaching')) {
    return 'talent';
  }
  if (lower.includes('budaya & kepemimpinan') || lower.includes('kaffah') || lower.includes('perubahan')) {
    return 'culture';
  }
  if (lower.includes('kecamatan') || lower.includes('wilayah') || lower.includes('ipi')) {
    return 'regional';
  }
  if (lower.includes('bisnis & kewirausahaan') || lower.includes('inovasi') || lower.includes('kemitraan')) {
    return 'business';
  }
  if (lower.includes('api, keamanan') || lower.includes('sinkronisasi') || lower.includes('paket')) {
    return 'platform';
  }
  return undefined;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function SafeMessageContent({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" />;
        }
        const bulletMatch = line.match(/^[-*]\s+(.+)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" />
              <span className="flex-1">{renderInlineFormatting(bulletMatch[1])}</span>
            </div>
          );
        }
        const numberedMatch = line.match(/^(\d+)\.\s+(.+)$/);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {numberedMatch[1]}.
              </span>
              <span className="flex-1">{renderInlineFormatting(numberedMatch[2])}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}

export const VirtualAssistantDrawer: React.FC<VirtualAssistantDrawerProps> = ({
  open,
  onClose,
  activeModule,
  onNavigateModule,
  talents,
  trainings,
  departments,
  changes,
  innovations,
  pillars,
  notifications,
  messages,
  onMessagesChange,
  isOnline,
}) => {
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speechLang, setSpeechLang] = useState<'id-ID' | 'en-US'>('id-ID');

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleVoiceTranscript = useCallback((transcript: string) => {
    setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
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
    lang: speechLang,
    onFinalTranscript: handleVoiceTranscript,
  });

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages, isStreaming]);

  useEffect(() => {
    if (!open && isListening) {
      stopListening();
    }
  }, [open, isListening, stopListening]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const contextSummary = useMemo(() => {
    const avgPerf =
      talents.length > 0
        ? Number((talents.reduce((s, t) => s + t.performanceScore, 0) / talents.length).toFixed(1))
        : 0;
    const avgKaffah =
      talents.length > 0
        ? Number((talents.reduce((s, t) => s + t.kaffahScore, 0) / talents.length).toFixed(1))
        : 0;
    const activeAlerts = notifications.filter((n) => !n.dismissed);

    return {
      totalTalents: talents.length,
      avgPerformanceScore: avgPerf,
      avgIslamicityKaffahScore: avgKaffah,
      successionReady: talents
        .filter((t) => t.potentialTier === 'Siap Suksesi')
        .map((t) => ({ name: t.name, role: t.role, perf: t.performanceScore, kaffah: t.kaffahScore })),
      attritionRiskTalents: talents
        .filter((t) => t.attritionRisk !== 'Rendah')
        .map((t) => ({
          name: t.name,
          dept: t.department,
          risk: t.attritionRisk,
          perf: t.performanceScore,
          pendingEval: Boolean(t.evaluationPending),
        })),
      trainings: trainings.map((tr) => ({
        title: tr.title,
        category: tr.category,
        status: tr.status,
        participants: tr.participants,
        completionRate: tr.completionRate,
        investmentMillion: tr.investmentMillion,
        projectedRoiPercent: tr.projectedRoiPercent,
        gainPoints: tr.postTestAvg - tr.preTestAvg,
        deadlineDate: tr.deadlineDate,
      })),
      culturePillars: pillars.map((p) => ({ name: p.name, adoptionScore: p.adoptionScore })),
      changeInitiatives: changes.map((c) => ({
        title: c.title,
        phase: c.phase,
        readinessPercent: c.readinessPercent,
        leaderAlignment: c.leaderAlignment,
      })),
      innovations: innovations.map((i) => ({
        title: i.title,
        stage: i.stage,
        marketImpactScore: i.marketImpactScore,
        efficiencyGainPercent: i.efficiencyGainPercent,
      })),
      departmentsSynced: `${departments.filter((d) => d.status === 'Tersinkron').length}/${departments.length}`,
      pendingDepartments: departments.filter((d) => d.status !== 'Tersinkron').map((d) => d.name),
      activeRemindersCount: activeAlerts.length,
      urgentReminders: activeAlerts
        .filter((a) => a.severity === 'urgent')
        .map((a) => `${a.title} (${a.dueLabel})`),
    };
  }, [talents, trainings, departments, changes, innovations, pillars, notifications]);

  const buildOfflineSnapshotReply = (): string => {
    const activeAlerts = notifications.filter((n) => !n.dismissed);
    const highRisk = talents.filter((t) => t.attritionRisk === 'Tinggi').map((t) => t.name);
    const pendingDepts = departments.filter((d) => d.status !== 'Tersinkron').map((d) => d.name);

    return [
      '**Ringkasan Data Lokal (Mode Offline)**',
      `- Total talenta aktif: **${talents.length} orang** (rata-rata kinerja **${contextSummary.avgPerformanceScore}%**, indeks Kaffah **${contextSummary.avgIslamicityKaffahScore}%**).`,
      `- Kandidat siap suksesi: **${contextSummary.successionReady.length} talenta**.`,
      highRisk.length > 0
        ? `- Talenta risiko attrition tinggi: **${highRisk.join(', ')}**.`
        : '- Tidak ada talenta dengan risiko attrition tinggi saat ini.',
      `- Pengingat harian aktif: **${activeAlerts.length} item**.`,
      pendingDepts.length > 0
        ? `- Konektor API menunggu sinkronisasi: **${pendingDepts.join(', ')}**.`
        : `- Seluruh **${departments.length} konektor API** departemen berstatus tersinkron.`,
      '',
      'Sambungkan kembali ke internet untuk analisis mendalam dari Asisten Virtual KaffahHR.',
    ].join('\n');
  };

  const handleSend = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text || isStreaming) return;

    if (isListening) {
      stopListening();
    }

    setInput('');
    setStreamError(null);

    const userMsg: AssistantMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };

    const historySnapshot = messages
      .filter((m) => !m.isOfflineLocal)
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    onMessagesChange((prev) => [...prev, userMsg]);

    if (!isOnline) {
      const offlineMsg: AssistantMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: buildOfflineSnapshotReply(),
        createdAt: new Date().toISOString(),
        isOfflineLocal: true,
        suggestedModule: detectSuggestedModule(text),
      };
      onMessagesChange((prev) => [...prev, offlineMsg]);
      return;
    }

    const assistantMsgId = `msg-a-${Date.now() + 1}`;
    onMessagesChange((prev) => [
      ...prev,
      {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString(),
      },
    ]);

    setIsStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: historySnapshot,
          contextData: contextSummary,
          activeModule: MODULE_LABELS[activeModule],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errPayload.error || 'Gagal menghubungi Asisten KaffahHR.');
      }

      if (!response.body) {
        throw new Error('Aliran respons tidak tersedia.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? '';

        for (const block of blocks) {
          const eventMatch = block.match(/^event:\s*(.+)$/m);
          const dataMatch = block.match(/^data:\s*(.+)$/m);
          if (!dataMatch) continue;

          const eventName = eventMatch?.[1]?.trim() ?? 'message';
          const parsed = JSON.parse(dataMatch[1]) as { text?: string; error?: string };

          if (eventName === 'error') {
            throw new Error(parsed.error || 'Terjadi gangguan pada layanan AI.');
          }

          if (eventName === 'chunk' && parsed.text) {
            accumulated += parsed.text;
            const currentText = accumulated;
            onMessagesChange((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: currentText } : m
              )
            );
          }
        }
      }

      if (accumulated.trim().length > 0) {
        const suggested = detectSuggestedModule(accumulated);
        onMessagesChange((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: accumulated, suggestedModule: suggested }
              : m
          )
        );
      } else {
        onMessagesChange((prev) => prev.filter((m) => m.id !== assistantMsgId));
        setStreamError('Respons dari asisten kosong. Silakan ulangi pertanyaan Anda.');
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      onMessagesChange((prev) => prev.filter((m) => m.id !== assistantMsgId || m.content.trim().length > 0));
      setStreamError(
        err instanceof Error ? err.message : 'Gagal memproses pertanyaan di server AI.'
      );
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleReset = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setStreamError(null);
    onMessagesChange([]);
  };

  const handleCopy = async (msg: AssistantMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  if (!open) return null;

  const quickPrompts = MODULE_PROMPTS[activeModule] ?? MODULE_PROMPTS.overview;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label="Asisten Virtual KaffahHR"
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white dark:bg-emerald-600">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Asisten KaffahHR
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Konteks aktif: {MODULE_LABELS[activeModule]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                title="Mulai percakapan baru"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Baru
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup asisten virtual"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {!isOnline && (
          <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>Mode Offline: asisten menyajikan ringkasan cepat dari data lokal tersimpan.</span>
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {messages.length === 0 ? (
            <div className="space-y-5 pt-2">
              <div className="space-y-1.5">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Konsultasi Strategis SDM & Budaya Kaffah
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Tanyakan analisis performa talenta, kalkulasi ROI pelatihan, penyelarasan budaya Islamicity Kaffah, manajemen perubahan, atau status integrasi API lintas departemen.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Saran pertanyaan untuk {MODULE_LABELS[activeModule]}:
                </p>
                <div className="flex flex-col gap-2">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-medium text-slate-800 transition-colors hover:border-emerald-600 hover:bg-emerald-50/60 hover:text-emerald-900 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/40"
                    >
                      <span>{prompt}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Data aktif terhubung: <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{talents.length}</span> talenta ·{' '}
                <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{trainings.length}</span> program diklat ·{' '}
                <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{contextSummary.activeRemindersCount}</span> pengingat aktif
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-1.5 ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[92%] rounded-xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-emerald-700 text-white dark:bg-emerald-600'
                      : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  ) : msg.content ? (
                    <SafeMessageContent content={msg.content} />
                  ) : (
                    <div className="flex items-center gap-2 py-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-600 [animation-delay:0ms]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-600 [animation-delay:150ms]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-600 [animation-delay:300ms]" />
                      <span className="ml-1">Menyusun jawaban...</span>
                    </div>
                  )}
                </div>

                {msg.role === 'assistant' && msg.content && (
                  <div className="flex flex-wrap items-center gap-3 px-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {msg.isOfflineLocal ? 'Ringkasan Lokal' : 'Asisten KaffahHR'} ·{' '}
                      <span className="font-mono tabular-nums">
                        {new Date(msg.createdAt).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </span>

                    <button
                      type="button"
                      onClick={() => handleCopy(msg)}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          Disalin
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Salin
                        </>
                      )}
                    </button>

                    {msg.suggestedModule && msg.suggestedModule !== activeModule && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateModule(msg.suggestedModule!);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                      >
                        Buka {MODULE_LABELS[msg.suggestedModule]}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {streamError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
              {streamError}
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        <div className="border-t border-slate-200 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          {isListening && (
            <div className="mb-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
              <span className="font-semibold">Mendengarkan ({speechLang === 'id-ID' ? 'ID' : 'EN'}): </span>
              <span className="italic">{interimTranscript || 'Ucapkan pertanyaan Anda...'}</span>
            </div>
          )}

          {speechError && (
            <p className="mb-2 text-xs text-red-600 dark:text-red-400">{speechError}</p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-end gap-2"
          >
            <div className="flex flex-1 items-end gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1.5 focus-within:border-emerald-600 dark:border-slate-700 dark:bg-slate-950">
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Tanyakan soal talenta, ROI diklat, atau budaya Kaffah..."
                className="max-h-28 min-h-[36px] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
              />

              {speechSupported && (
                <div className="flex items-center gap-1 pb-0.5">
                  <select
                    aria-label="Bahasa dikte asisten"
                    value={speechLang}
                    onChange={(e) => setSpeechLang(e.target.value as 'id-ID' | 'en-US')}
                    disabled={isListening}
                    className="h-8 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <option value="id-ID">ID</option>
                    <option value="en-US">EN</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (isListening) {
                        stopListening();
                      } else {
                        clearSpeechError();
                        startListening();
                      }
                    }}
                    aria-label={isListening ? 'Hentikan rekaman suara' : 'Tanya dengan suara'}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      isListening
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={!input.trim() || isStreaming}
              aria-label="Kirim pesan"
              className="inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
};
