// src/app/psq/page.tsx
'use client';

import { useState, Suspense, useRef } from 'react';
import { Users, MessageSquare, Plus, GraduationCap, ClipboardList } from 'lucide-react';
import { useUserEmail } from "@/hooks/useUserEmail";
import PsqTab from '@/components/psq/PsqTab';
import MsfTab from '@/components/psq/MsfTab';
import TeachingFeedbackTab from '@/components/teaching/TeachingFeedbackTab';
import { QiaDashboard } from '@/components/qia/QiaDashboard';
import { useSearchParams } from 'next/navigation';

type HubTab = 'psq' | 'msf' | 'tf' | 'qia';

function AppraisalsHubContent() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const initialTab: HubTab = tabParam === 'msf' || tabParam === 'tf' || tabParam === 'psq' || tabParam === 'qia' ? tabParam : 'tf';

  const [activeTab, setActiveTab] = useState<HubTab>(initialTab);
  const { loading: userLoading } = useUserEmail();

  const psqTabRef = useRef<{ openModal: () => void } | null>(null);
  const msfTabRef = useRef<{ openModal: () => void } | null>(null);
  const teachingTabRef = useRef<{ openModal: () => void } | null>(null);
  const qiaTabRef = useRef<{ openModal: () => void } | null>(null);

  if (userLoading) return null;

  const headerCopy =
    activeTab === 'psq'
      ? "Manage your patient (PSQ) feedback cycles for revalidation."
      : activeTab === 'msf'
        ? "Gather anonymous feedback from colleagues (MSF) for your appraisal."
        : activeTab === 'qia'
          ? "Plan, run, and export a two-cycle Quality Improvement Activity for appraisal."
          : "Collect anonymous teaching feedback from learners for your appraisal.";

  const createLabel =
    activeTab === 'psq' ? 'PSQ Cycle' : activeTab === 'msf' ? 'MSF Cycle' : activeTab === 'qia' ? 'QIA' : 'Teaching Feedback';

  const openCreateModal = () => {
    if (activeTab === 'qia') qiaTabRef.current?.openModal();
    else if (activeTab === 'psq') psqTabRef.current?.openModal();
    else if (activeTab === 'msf') msfTabRef.current?.openModal();
    else teachingTabRef.current?.openModal();
  };

  return (
    <div className="container mx-auto max-w-[1000px] px-5 py-8 pb-20">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-[var(--umbil-text)] mb-2">Appraisals Hub</h1>
          <p className="text-[var(--umbil-muted)] text-lg">{headerCopy}</p>
        </div>
        <button
          onClick={openCreateModal}
          className="btn btn--primary inline-flex items-center gap-2 px-6 py-3 shadow-lg shadow-teal-500/20 whitespace-nowrap"
        >
          <Plus size={20} /> New {createLabel}
        </button>
      </div>

      <div className="flex bg-[var(--umbil-surface)] border border-[var(--umbil-divider)] rounded-xl p-1 mb-8 w-full overflow-x-auto">
        <button
          onClick={() => setActiveTab('tf')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-semibold whitespace-nowrap transition-all duration-200 ${activeTab === 'tf' ? 'bg-[var(--umbil-hover-bg)] text-[var(--umbil-brand-teal)] shadow-sm' : 'text-[var(--umbil-muted)] hover:text-[var(--umbil-text)] hover:bg-gray-50/50'}`}
        >
          <GraduationCap size={18} />
          My Teaching
        </button>
        <button
          onClick={() => setActiveTab('psq')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-semibold whitespace-nowrap transition-all duration-200 ${activeTab === 'psq' ? 'bg-[var(--umbil-hover-bg)] text-[var(--umbil-brand-teal)] shadow-sm' : 'text-[var(--umbil-muted)] hover:text-[var(--umbil-text)] hover:bg-gray-50/50'}`}
        >
          <Users size={18} />
          My PSQ
        </button>
        <button
          onClick={() => setActiveTab('msf')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-semibold whitespace-nowrap transition-all duration-200 ${activeTab === 'msf' ? 'bg-[var(--umbil-hover-bg)] text-[var(--umbil-brand-teal)] shadow-sm' : 'text-[var(--umbil-muted)] hover:text-[var(--umbil-text)] hover:bg-gray-50/50'}`}
        >
          <MessageSquare size={18} />
          My MSF
        </button>
        <button
          onClick={() => setActiveTab('qia')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-semibold whitespace-nowrap transition-all duration-200 ${activeTab === 'qia' ? 'bg-[var(--umbil-hover-bg)] text-[var(--umbil-brand-teal)] shadow-sm' : 'text-[var(--umbil-muted)] hover:text-[var(--umbil-text)] hover:bg-gray-50/50'}`}
        >
          <ClipboardList size={18} />
          My QIA
        </button>
      </div>

      {activeTab === 'psq' && <PsqTab onRef={(ref) => (psqTabRef.current = ref)} />}
      {activeTab === 'msf' && <MsfTab onRef={(ref) => (msfTabRef.current = ref)} />}
      {activeTab === 'tf' && <TeachingFeedbackTab onRef={(ref) => (teachingTabRef.current = ref)} />}
      {activeTab === 'qia' && <QiaDashboard embedded onRef={(ref) => (qiaTabRef.current = ref)} />}
    </div>
  );
}

export default function AppraisalsHub() {
  return (
    <section className="bg-[var(--umbil-bg)] min-h-screen">
      <Suspense fallback={<div className="p-10 flex justify-center"><div className="animate-spin w-8 h-8 border-4 border-teal-500 rounded-full border-t-transparent"></div></div>}>
        <AppraisalsHubContent />
      </Suspense>
    </section>
  );
}
