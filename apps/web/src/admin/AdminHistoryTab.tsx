import type { AdminDecisionAudit } from './api';

export function AdminHistoryTab({ audits }: { audits: AdminDecisionAudit[] }) {
  return (
    <section className="admin-card" role="tabpanel" aria-label="Audit History">
      <div className="admin-card-toolbar">
        <h2>Audit History</h2>
      </div>
      {audits.length === 0 ? (
        <p className="admin-empty">No decisions have been recorded in this session yet.</p>
      ) : (
        <ul className="admin-audit-list">
          {audits.map((entry) => (
            <li key={entry.id} className="admin-audit-item">
              <div className="admin-item-top">
                <strong>
                  {entry.action} · {entry.targetType}
                </strong>
                <span className="admin-item-meta">
                  {new Date(entry.decidedAt).toLocaleString()}
                </span>
              </div>
              <span>
                Transition: {entry.previousState} → {entry.resultingState}
              </span>
              {entry.reason && <span>Reason: {entry.reason}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
