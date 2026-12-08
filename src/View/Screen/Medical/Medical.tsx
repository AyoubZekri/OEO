import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCan } from '../../../core/functions/useCan';
import { Plus, Activity, User, Calendar, Stethoscope, AlertCircle, Edit2, Trash2, CheckCircle, FileText, Clock, Check } from 'lucide-react';
import { useMedicalController } from './MedicalController';
import { AddMedicalRecordDialog } from './AddMedicalRecordDialog';
import { ViewInitialExamDialog } from './ViewInitialExamDialog';
import { ViewFinalDecisionDialog } from './ViewFinalDecisionDialog';
import { ViewTreatmentPhaseDialog } from './ViewTreatmentPhaseDialog';
import { CustomDropdown } from '../../widget/CustomDropdown';
import '../Members/Members.css';
import { useIsMobile } from '../../../core/functions/useIsMobile';
import { MobileMedical } from '../../Mobile/MobileMedical/MobileMedical';
import { initialDone, finalDone, recovered, toneOf, personName, personPhoto, daysSince, daysText } from '../../Mobile/MobileMedical/medicalUtils';
import './Medical.css';
import { StateIcon } from '../../widget/StateIcon';
import { MobileMedicalDetails } from '../../Mobile/MobileMedical/MobileMedicalDetails';

/** personal: the personal space's page (my medical files, read only: wrapped in ReadOnlyContext by MyMedical) */
export const Medical: React.FC<{ personal?: boolean }> = ({ personal = false }) => {
  const controller = useMedicalController({ personal });
  const {
    records,
    members,
    loading,
    fetchRecords,
    isAddDialogOpen,
    isViewInitialExamDialogOpen,
    isViewFinalDecisionDialogOpen,
    isViewTreatmentPhaseDialogOpen,
    selectedRecord,
    dialogMode,
    openAddDialog,
    openEditDialog,
    openViewInitialExamDialog,
    openViewFinalDecisionDialog,
    openViewTreatmentPhaseDialog,
    closeDialogs,
    handleDelete,
    handleDeleteInitialExam,
    handleDeleteFinalDecision,
    handleDeleteTreatmentPhase
  } = controller;

  const [memberFilter, setMemberFilter] = useState<string>('');
  // The file whose details are open (a click on its card): the phone's details page, in a window
  const [detailsId, setDetailsId] = useState<string | number | null>(null);
  const isMobile = useIsMobile();
  const can = useCan();
  const [params, setParams] = useSearchParams();
  const focusId = isMobile ? null : params.get('record');

  // An alert opens a file (?record=id): show its card, highlighted for a moment
  useEffect(() => {
    if (!focusId || loading) return;
    const card = document.querySelector(`[data-record-id="${focusId}"]`);
    card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card?.classList.add('is-focused');
    window.setTimeout(() => card?.classList.remove('is-focused'), 2500);
    setParams(p => { p.delete('record'); return p; }, { replace: true });
  }, [focusId, loading, setParams]);

  if (isMobile) return <MobileMedical c={controller} />;

  const filteredRecords = memberFilter
    ? records.filter(r => r.player?.id?.toString() === memberFilter || r.doctor?.id?.toString() === memberFilter)
    : records;

  return (
    <div className="members-container" style={{ margin: '0', animation: 'fadeIn 0.4s ease-out' }}>
      {/* On the right (the page is right to left): the add button, then the member filter */}
      <div className="members-header sticky-top" style={{ marginBottom: '24px', justifyContent: 'flex-start' }}>
        <div className="header-actions" style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          {can('medical', 'add') && (
            <button className="add-btn" onClick={openAddDialog} style={{
              display: 'flex', alignItems: 'center', gap: '10px',
              background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-secondary) 100%)',
              color: 'white', border: 'none', padding: '0 24px', height: '44px', borderRadius: '12px',
              fontSize: '1rem', fontWeight: 700, cursor: 'pointer',
              boxShadow: '0 8px 16px -4px var(--accent-bg)', transition: 'all 0.3s ease'
            }}
              onMouseOver={e => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <Plus size={20} /> إضافة ملف إصابة
            </button>
          )}
          {!personal && <div style={{ minWidth: '200px' }}>
            <CustomDropdown
              options={[
                { value: '', label: 'كل الأعضاء' },
                ...members.map(m => ({ value: m.id.toString(), label: m.name || `${m.first_name} ${m.last_name}` }))
              ]}
              value={memberFilter}
              onChange={setMemberFilter}
              placeholder="تصفية حسب العضو"
            />
          </div>}
        </div>
      </div>


      {loading ? (
        <div className="loading-container" style={{ gridColumn: '1 / -1', marginTop: '40px' }}>
          <div className="premium-loader">
            <div className="loader-ring"></div>
            <div className="loader-ring"></div>
            <div className="loader-ring"></div>
            <div className="loader-dot"></div>
          </div>
          <p className="loading-text">جاري تحميل السجلات الطبية...</p>
        </div>
      ) : filteredRecords.length === 0 ? (
        <StateIcon />
      ) : (
        <div className="mc-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '24px', padding: '0 0 24px 0' }}>
          {filteredRecords.map((record) => {
            const tone = toneOf(record);
            const photo = personPhoto(record.player);
            const since = daysSince(record.injury_date);
            // Recovery path: view a completed stage, or fill the next one (same actions as before)
            const steps = [
              {
                key: 'initial', icon: Stethoscope, title: 'التشخيص الأولي', done: initialDone(record),
                todo: 'بانتظار الفحص',
                onClick: () => initialDone(record) ? openViewInitialExamDialog(record) : openEditDialog(record, 'initial_exam'),
              },
              {
                key: 'final', icon: FileText, title: 'القرار النهائي', done: finalDone(record),
                todo: 'بانتظار القرار',
                onClick: () => finalDone(record) ? openViewFinalDecisionDialog(record) : openEditDialog(record, 'final_exam'),
              },
              {
                key: 'return', icon: CheckCircle, title: 'مراحل العلاج', done: recovered(record),
                todo: 'قيد العلاج',
                onClick: () => recovered(record) ? openViewTreatmentPhaseDialog(record) : openEditDialog(record, 'return_decision'),
              },
            ];
            return (
              <div
                className={`med-card tone-${tone} card-opens`}
                key={record.id}
                data-record-id={record.id}
                // A click on the card opens its details, unless it was on one of its own buttons
                onClick={e => { if (!(e.target as HTMLElement).closest('button, a, input, select, label, [role="menu"]')) setDetailsId(record.id); }}
              >
                <div className="med-card-glow" aria-hidden="true" />

                {/* Status + actions */}
                <div className="med-card-top">
                  <span className={`med-status tone-${tone}`}><i /> {record.record_status}</span>
                  <div className="med-card-actions">
                    {can('medical', 'edit') && (
                      <button type="button" onClick={() => openEditDialog(record, 'injury')} title="تعديل الإصابة"><Edit2 size={16} /></button>
                    )}
                    {can('medical', 'delete') && (
                      <button type="button" className="danger" onClick={() => handleDelete(record.id)} title="حذف"><Trash2 size={16} /></button>
                    )}
                  </div>
                </div>

                {/* Player */}
                <div className="med-player">
                  <div className="med-avatar">
                    {photo ? <img src={photo} alt="" /> : <User size={26} />}
                  </div>
                  <div className="med-player-text">
                    <h3>{personName(record.player, 'لاعب غير معروف')}</h3>
                    <div className="med-tags">
                      <span className="med-tag injury"><Activity size={13} /> {record.injury_nature || 'إصابة غير محددة'}</span>
                      <span className="med-tag"><Stethoscope size={13} /> {personName(record.doctor)}</span>
                    </div>
                  </div>
                </div>

                {/* Facts */}
                <div className="med-facts">
                  <div>
                    <Calendar size={16} />
                    <span><small>تاريخ الإصابة</small><strong>{record.injury_date ? new Date(record.injury_date).toLocaleDateString('en-CA').replace(/-/g, '/') : '-'}</strong></span>
                  </div>
                  <div>
                    <Clock size={16} />
                    <span>
                      <small>{recovered(record) ? 'الحالة' : 'مدة الإصابة'}</small>
                      <strong>{recovered(record) ? 'تعافى' : since !== null ? (since ? `${daysText(since)}` : 'اليوم') : '-'}</strong>
                    </span>
                  </div>
                  {record.incident_location && (
                    <div className="wide">
                      <AlertCircle size={16} />
                      <span><small>مكان الحدوث</small><strong>{record.incident_location}</strong></span>
                    </div>
                  )}
                </div>

                {/* Recovery path */}
                <div className="med-path">
                  <div className="med-steps">
                    {steps.map(st => (
                      <button key={st.key} type="button" className={`med-step ${st.done ? 'done' : ''}`} onClick={st.onClick} disabled={!st.done && !can('medical', 'edit')}>
                        <span className="med-step-icon">{st.done ? <Check size={15} strokeWidth={3} /> : <st.icon size={15} />}</span>
                        <strong>{st.title}</strong>
                        <small>{st.done ? 'مكتمل' : st.todo}</small>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* A file's details: the phone's page, in a window in the middle */}
      {detailsId !== null && records.find(r => r.id === detailsId) && (() => {
        const record = records.find(r => r.id === detailsId)!;
        return (
          <div className="med-desk-modal" onMouseDown={e => { if (e.target === e.currentTarget) setDetailsId(null); }}>
            <MobileMedicalDetails
              record={record}
              onEdit={mode => { setDetailsId(null); openEditDialog(record, mode); }}
              onDeleteInitial={() => handleDeleteInitialExam(record)}
              onDeleteFinal={() => handleDeleteFinalDecision(record)}
              onDeleteTreatment={() => handleDeleteTreatmentPhase(record)}
              onClose={() => setDetailsId(null)}
            />
          </div>
        );
      })()}

      {isAddDialogOpen && (
        <AddMedicalRecordDialog
          isOpen={isAddDialogOpen}
          onClose={closeDialogs}
          recordData={selectedRecord}
          mode={dialogMode}
          onSave={fetchRecords}
        />
      )}

      {isViewInitialExamDialogOpen && (
        <ViewInitialExamDialog
          isOpen={isViewInitialExamDialogOpen}
          onClose={closeDialogs}
          recordData={selectedRecord}
          onEdit={(record) => openEditDialog(record, 'initial_exam')}
          onDelete={handleDeleteInitialExam}
        />
      )}

      {isViewFinalDecisionDialogOpen && (
        <ViewFinalDecisionDialog
          isOpen={isViewFinalDecisionDialogOpen}
          onClose={closeDialogs}
          recordData={selectedRecord}
          onEdit={(record) => openEditDialog(record, 'final_exam')}
          onDelete={(record) => handleDeleteFinalDecision(record)}
        />
      )}

      {isViewTreatmentPhaseDialogOpen && (
        <ViewTreatmentPhaseDialog
          isOpen={isViewTreatmentPhaseDialogOpen}
          onClose={closeDialogs}
          recordData={selectedRecord}
          onEdit={(record) => openEditDialog(record, 'return_decision')}
          onDelete={(record) => handleDeleteTreatmentPhase(record)}
        />
      )}

    </div>
  );
};
