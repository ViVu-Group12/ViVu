import { useState, type ReactNode } from 'react';
import { AdminApproval } from './AdminApproval';
import './admin.css';

type AdminSection = 'approvals' | 'moderation';

type Props = {
  isAdmin: boolean;
  onExpired?: () => void;
  moderationPanel?: ReactNode;
  renderModerationPanel?: (active: boolean) => ReactNode;
};

export function AdminWorkspace({
  isAdmin,
  onExpired,
  moderationPanel,
  renderModerationPanel,
}: Props) {
  const [section, setSection] = useState<AdminSection>('approvals');
  const hasModeration = Boolean(moderationPanel || renderModerationPanel);

  if (!isAdmin) {
    return (
      <main className="planner-page admin-page" aria-label="Administrator access required">
        <section className="admin-card">
          <h1>Administrator access required</h1>
          <p className="admin-error" role="alert">
            Only administrators can access Admin Management queues. Non-admin API requests are
            rejected by the server (403).
          </p>
        </section>
      </main>
    );
  }

  const approvalsActive = !hasModeration || section === 'approvals';
  const moderationActive = hasModeration && section === 'moderation';

  return (
    <main className="planner-page admin-page" aria-label="Admin Management">
      <div className="admin-header">
        <div>
          <h1>Admin Management</h1>
          <p className="admin-subtitle">
            Manage Provider applications, service listing approvals, and content moderation queues.
          </p>
        </div>
      </div>

      {hasModeration && (
        <div className="admin-workspace-tabs" role="tablist" aria-label="Admin workspace sections">
          <button
            type="button"
            role="tab"
            className="admin-workspace-tab"
            aria-selected={section === 'approvals'}
            onClick={() => setSection('approvals')}
          >
            Approvals
          </button>
          <button
            type="button"
            role="tab"
            className="admin-workspace-tab"
            aria-selected={section === 'moderation'}
            onClick={() => setSection('moderation')}
          >
            Content moderation
          </button>
        </div>
      )}

      <div className="admin-tabpanel" role="tabpanel" hidden={!approvalsActive}>
        <AdminApproval isAdmin={isAdmin} onExpired={onExpired} embedded active={approvalsActive} />
      </div>
      {hasModeration && (
        <div className="admin-tabpanel" role="tabpanel" hidden={!moderationActive}>
          {renderModerationPanel ? renderModerationPanel(moderationActive) : moderationPanel}
        </div>
      )}
    </main>
  );
}
