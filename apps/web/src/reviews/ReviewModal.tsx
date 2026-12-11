import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { ApiFailure } from '../api';
import {
  createIdempotencyKey,
  isPictureFile,
  submitPlaceReview,
  uploadReviewEvidence,
} from './api';
import type { SubmitReviewResponse } from './api';
import './reviews.css';

export type ReviewModalTab = 'review' | 'report';

type UploadedPhotoChip = {
  evidenceId: string;
  name: string;
  previewUrl?: string;
};

const RATING_LABELS: Record<number, string> = {
  1: '1.0 · Poor',
  2: '2.0 · Fair',
  3: '3.0 · Good',
  4: '4.0 · Very Good',
  5: '5.0 · Outstanding',
};

const DEFAULT_HIGHLIGHTS = [
  'Great night view',
  'Family friendly',
  'Free entry',
  'Easy parking',
];

const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;
const MAX_EVIDENCE_ITEMS = 5;

function createObjectPreview(file: File): string | undefined {
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    try {
      return URL.createObjectURL(file);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function revokeObjectPreview(url?: string) {
  if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revoke errors in test environments.
    }
  }
}

export function ReviewModal({
  recordId,
  placeName,
  initialTab = 'review',
  onClose,
  onSubmitted,
  onExpired,
}: {
  recordId: string;
  placeName: string;
  initialTab?: ReviewModalTab;
  onClose: () => void;
  onSubmitted: (result: SubmitReviewResponse, hadPhoto: boolean) => void;
  onExpired?: () => void;
}) {
  const [activeTab, setActiveTab] = useState<ReviewModalTab>(initialTab);
  const [rating, setRating] = useState<number>(5);
  const [selectedHighlights, setSelectedHighlights] = useState<string[]>([]);
  const [content, setContent] = useState('');
  const [photoList, setPhotoList] = useState<UploadedPhotoChip[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());
  const submittingRef = useRef(false);
  const previewsRef = useRef<string[]>([]);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submittingRef.current) {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      for (const url of previewsRef.current) {
        revokeObjectPreview(url);
      }
      previewsRef.current = [];
      previousFocus?.focus();
    };
  }, [onClose]);

  const resetSubmissionKey = () => {
    idempotencyKeyRef.current = createIdempotencyKey();
  };

  const toggleHighlight = (label: string) => {
    setSelectedHighlights((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    );
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadError('');

    if (photoList.length >= MAX_EVIDENCE_ITEMS) {
      setUploadError(
        `You can attach up to ${MAX_EVIDENCE_ITEMS} optional pictures. You can still submit your review as is.`,
      );
      return;
    }

    if (file.size === 0) {
      setUploadError('The selected file is empty. Valid text submits even if upload fails.');
      return;
    }

    if (!isPictureFile(file)) {
      setUploadError(
        'Only picture files (JPG, PNG, or WebP) are allowed. Valid text submits even if upload fails.',
      );
      return;
    }

    if (file.size > MAX_EVIDENCE_BYTES) {
      setUploadError(
        'Picture exceeds the 5 MB limit. Valid text submits even if upload fails.',
      );
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadReviewEvidence(recordId, file);
      const previewUrl = createObjectPreview(file);
      if (previewUrl) previewsRef.current.push(previewUrl);
      setPhotoList((current) => [
        ...current,
        { evidenceId: uploaded.evidenceId, name: file.name, previewUrl },
      ]);
      resetSubmissionKey();
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        onClose();
        return;
      }
      setUploadError(
        error instanceof Error
          ? `${error.message} Valid text submits even if upload fails.`
          : 'Upload failed. Valid text submits even if upload fails.',
      );
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = (evidenceId: string) => {
    setPhotoList((current) => {
      const target = current.find((item) => item.evidenceId === evidenceId);
      if (target?.previewUrl) {
        revokeObjectPreview(target.previewUrl);
        previewsRef.current = previewsRef.current.filter((u) => u !== target.previewUrl);
      }
      return current.filter((item) => item.evidenceId !== evidenceId);
    });
    resetSubmissionKey();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submittingRef.current) return;

    const trimmed = content.trim();
    if (!trimmed) {
      setSubmitError('Please write a short review before submitting.');
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setSubmitError('Please select a rating between 1 and 5.');
      return;
    }

    setSubmitError('');
    submittingRef.current = true;
    setSubmitting(true);

    try {
      const evidenceIds = photoList.map((item) => item.evidenceId);
      const payload =
        evidenceIds.length > 0
          ? { rating, content: trimmed, evidenceIds }
          : { rating, content: trimmed };

      const result = await submitPlaceReview(recordId, payload, idempotencyKeyRef.current);
      onSubmitted(result, evidenceIds.length > 0);
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        onClose();
        return;
      }
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Could not submit your review right now. Please try again.',
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className="review-modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="review-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-modal-title"
      >
        <div className="review-modal-header">
          <div>
            <h2 id="review-modal-title">{placeName}</h2>
            <p className="review-modal-subtitle">
              Optional — submit a rating &amp; text review anytime with or without photos.
            </p>
          </div>
          <button
            type="button"
            className="review-modal-close"
            aria-label="Close review modal"
            disabled={submitting}
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="review-modal-tabs" role="tablist" aria-label="Review or report options">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'review'}
            className={activeTab === 'review' ? 'active' : ''}
            onClick={() => setActiveTab('review')}
          >
            <span className="review-tab-star" aria-hidden="true">
              ★
            </span>{' '}
            Write a Review
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'report'}
            className={activeTab === 'report' ? 'active' : ''}
            onClick={() => setActiveTab('report')}
          >
            <span className="review-tab-report" aria-hidden="true">
              ⊘
            </span>{' '}
            Report Issue / Bug
          </button>
        </div>

        {activeTab === 'review' ? (
          <form className="review-modal-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
            <div className="review-field">
              <span className="review-label" id="review-rating-label">
                Your rating
              </span>
              <div className="review-rating-row" role="group" aria-labelledby="review-rating-label">
                {[1, 2, 3, 4, 5].map((value) => {
                  const active = value <= rating;
                  return (
                    <button
                      key={value}
                      type="button"
                      className={`review-star-box${active ? ' selected' : ''}`}
                      aria-label={`Rate ${value} out of 5`}
                      aria-pressed={rating === value}
                      disabled={submitting}
                      onClick={() => {
                        setRating(value);
                        setSubmitError('');
                        resetSubmissionKey();
                      }}
                    >
                      ★
                    </button>
                  );
                })}
                <span className="review-rating-caption">{RATING_LABELS[rating]}</span>
              </div>
            </div>

            <div className="review-field">
              <span className="review-label">Highlights (optional)</span>
              <div className="review-highlights">
                {DEFAULT_HIGHLIGHTS.map((label) => {
                  const selected = selectedHighlights.includes(label);
                  return (
                    <button
                      key={label}
                      type="button"
                      className={`review-highlight-chip${selected ? ' selected' : ''}`}
                      aria-pressed={selected}
                      disabled={submitting}
                      onClick={() => toggleHighlight(label)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="review-field">
              <label className="review-label" htmlFor="review-body-input">
                Your review
              </label>
              <textarea
                id="review-body-input"
                className="review-textarea"
                rows={4}
                maxLength={2000}
                placeholder={`Share your experience at ${placeName}…`}
                value={content}
                disabled={submitting}
                aria-invalid={Boolean(submitError)}
                onChange={(event) => {
                  setContent(event.target.value);
                  setSubmitError('');
                  resetSubmissionKey();
                }}
              />
            </div>

            <div className="review-evidence-card">
              <div className="review-evidence-top">
                <div>
                  <strong>Attach optional photo</strong>
                  <small>Optional · JPG, PNG, or WebP up to 5MB · Shown publicly with your review</small>
                </div>
                <div className="review-evidence-controls">
                  <button
                    type="button"
                    className="review-choose-file"
                    disabled={uploading || submitting}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploading ? 'Uploading…' : '+ Choose Photo'}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="review-file-input"
                    aria-label="Upload optional review photo"
                    accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                    onChange={(event) => void handleFileChange(event)}
                  />
                </div>
              </div>

              {photoList.length > 0 && (
                <ul className="review-evidence-list" aria-label="Attached review photos">
                  {photoList.map((item) => (
                    <li key={item.evidenceId}>
                      <div className="review-upload-preview">
                        {item.previewUrl && (
                          <img
                            src={item.previewUrl}
                            alt={`Preview of ${item.name}`}
                            className="review-upload-thumb"
                          />
                        )}
                        <span>{item.name}</span>
                      </div>
                      <button
                        type="button"
                        className="review-evidence-remove"
                        disabled={submitting}
                        onClick={() => removePhoto(item.evidenceId)}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {uploadError && (
                <p className="review-inline-error" role="alert">
                  {uploadError}
                </p>
              )}
            </div>

            <p className="review-privacy-note">
              Only picture files (JPG, PNG, WebP) are accepted. Uploaded photos appear on your
              published review for everyone to see and never grant a Verified badge. Valid text
              submits even if an upload fails.
            </p>

            {submitError && (
              <p className="review-inline-error" role="alert">
                {submitError}
              </p>
            )}

            <div className="review-modal-actions">
              <button
                type="button"
                className="review-cancel-button"
                disabled={submitting}
                onClick={onClose}
              >
                Cancel
              </button>
              <button type="submit" className="review-submit-button" disabled={submitting || uploading}>
                {submitting ? 'Submitting…' : 'Submit Review'}
              </button>
            </div>
          </form>
        ) : (
          <div className="review-report-panel">
            <h3>Report an issue or content concern</h3>
            <p>
              Content moderation and issue reporting are coordinated with Sprint 3 moderation
              workflows (WBS 3.9). Hidden reviews and their photos are excluded from public listings
              and rating averages until restored by an administrator.
            </p>
            <div className="review-modal-actions">
              <button type="button" className="review-cancel-button" onClick={onClose}>
                Close
              </button>
              <button
                type="button"
                className="review-submit-button"
                onClick={() => setActiveTab('review')}
              >
                Back to Write a Review
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
