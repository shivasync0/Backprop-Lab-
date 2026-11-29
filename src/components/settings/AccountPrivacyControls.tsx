'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { Button, Tag } from '@/components/ui'
import { Input } from '@/components/ui/Input'
import { eventTracker } from '@/lib/client/eventTracker'
import { getSupabaseBrowserClient } from '@/lib/client/supabaseBrowser'
import { DELETE_ACCOUNT_CONFIRMATION } from '@/lib/profile'

function downloadJsonFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Provides portable JSON export ("Export my data") and permanent cascading account
 * deletion ("Delete my account") guarded by exact typed confirmation.
 */
export function AccountPrivacyControls() {
  const [exporting, setExporting] = useState(false)
  const [exportStatus, setExportStatus] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)

  const [confirmationText, setConfirmationText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deletedDone, setDeletedDone] = useState(false)

  const canDelete = confirmationText.trim() === DELETE_ACCOUNT_CONFIRMATION && !deleting

  async function handleExportData() {
    setExporting(true)
    setExportStatus(null)
    setExportError(null)

    try {
      const res = await fetch('/api/profile/export', {
        method: 'GET',
        cache: 'no-store',
      })
      const json = (await res.json()) as Record<string, unknown> & { error?: string }

      if (!res.ok) {
        setExportError(
          json.error ??
            `EXPORT FAILED (HTTP ${res.status}). WAIT A MOMENT AND CLICK EXPORT MY DATA AGAIN.`
        )
        setExporting(false)
        return
      }

      downloadJsonFile('backprop-lab-data-export.json', JSON.stringify(json, null, 2))
      setExportStatus('JSON EXPORT DOWNLOADED.')
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'EXPORT FAILED. CHECK YOUR CONNECTION AND CLICK EXPORT MY DATA AGAIN.'
      )
    } finally {
      setExporting(false)
    }
  }

  async function handleDeleteAccount(event: FormEvent) {
    event.preventDefault()
    if (!canDelete) return

    setDeleting(true)
    setDeleteError(null)

    try {
      const res = await fetch('/api/profile', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: confirmationText.trim() }),
      })

      const json = (await res.json()) as { deleted?: boolean; error?: string }
      if (!res.ok || !json.deleted) {
        setDeleteError(
          json.error ??
            `ACCOUNT NOT DELETED (HTTP ${res.status}). CHECK CONFIRMATION TEXT AND RETRY.`
        )
        setDeleting(false)
        return
      }

      eventTracker.clear()
      try {
        window.sessionStorage.setItem('backprop_explicit_signout', '1')
      } catch {
        // Ignore storage errors
      }
      const client = getSupabaseBrowserClient()
      await client?.auth.signOut({ scope: 'local' })

      setDeletedDone(true)
      setConfirmationText('')
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'DELETION FAILED. CHECK YOUR CONNECTION AND SUBMIT AGAIN.'
      )
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-8">
      {/* Export my data */}
      <section
        data-testid="export-data-section"
        aria-labelledby="export-data-heading"
        className="space-y-4 rounded-none border-3 border-border bg-paper p-5 shadow-hard-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="export-data-heading"
            className="font-heading text-h3 font-bold uppercase tracking-heading text-ink"
          >
            EXPORT MY DATA
          </h3>
          <Tag variant="default">PORTABLE JSON</Tag>
        </div>

        <p className="max-w-prose font-serif text-prose text-ink">
          Download a single JSON file containing your <code>profile</code>, <code>progress</code>,{' '}
          <code>events</code>, and <code>quiz_attempts</code> (plus streaks and badges). Read how we
          store and retain telemetry on{' '}
          <Link href="/privacy" className="focus-ring font-bold underline underline-offset-4">
            /privacy
          </Link>
          .
        </p>

        {exportError && (
          <div
            role="alert"
            data-testid="export-data-error"
            className="rounded-none border-3 border-border bg-red p-3 font-mono text-label font-bold uppercase text-on-red"
          >
            {exportError}
          </div>
        )}

        {exportStatus && (
          <div
            role="status"
            data-testid="export-data-success"
            className="rounded-none border-3 border-border bg-green p-3 font-mono text-label font-bold uppercase text-on-green"
          >
            {exportStatus}
          </div>
        )}

        <div>
          <Button
            type="button"
            variant="secondary"
            data-testid="export-my-data-button"
            disabled={exporting}
            onClick={() => void handleExportData()}
          >
            {exporting ? 'EXPORTING…' : 'EXPORT MY DATA'}
          </Button>
        </div>
      </section>

      {/* Delete my account */}
      <section
        data-testid="delete-account-section"
        aria-labelledby="delete-account-heading"
        className="space-y-4 rounded-none border-3 border-red bg-paper p-5 shadow-hard-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="delete-account-heading"
            className="font-heading text-h3 font-bold uppercase tracking-heading text-ink"
          >
            DELETE MY ACCOUNT
          </h3>
          <Tag variant="overdue">IRREVERSIBLE</Tag>
        </div>

        <p className="max-w-prose font-serif text-prose text-ink">
          Permanently deletes your Supabase Auth user and cascades every associated row in{' '}
          <code>profiles</code>, <code>progress</code>, <code>events</code>,{' '}
          <code>quiz_attempts</code>, <code>streaks</code>, <code>user_badges</code>, and{' '}
          <code>formula_votes</code>. This cannot be undone.
        </p>

        {deletedDone ? (
          <div
            role="status"
            data-testid="account-deleted-confirmation"
            className="space-y-3 rounded-none border-3 border-border bg-green p-4 font-mono text-label font-bold uppercase text-on-green"
          >
            <p>ACCOUNT AND ALL CASCADE DATA PERMANENTLY DELETED.</p>
            <Link href="/" className="focus-ring inline-block underline underline-offset-4">
              RETURN TO HOME →
            </Link>
          </div>
        ) : (
          <form onSubmit={(e) => void handleDeleteAccount(e)} className="space-y-4">
            <Input
              label={`TYPE "${DELETE_ACCOUNT_CONFIRMATION}" TO CONFIRM`}
              name="delete_confirmation"
              data-testid="delete-confirmation-input"
              aria-label="Typed account deletion confirmation"
              placeholder={DELETE_ACCOUNT_CONFIRMATION}
              value={confirmationText}
              onChange={(e) => setConfirmationText(e.target.value)}
            />

            {deleteError && (
              <div
                role="alert"
                data-testid="delete-account-error"
                className="rounded-none border-3 border-border bg-red p-3 font-mono text-label font-bold uppercase text-on-red"
              >
                {deleteError}
              </div>
            )}

            <Button
              type="submit"
              variant="danger"
              data-testid="delete-account-button"
              disabled={!canDelete}
            >
              {deleting ? 'DELETING ACCOUNT…' : 'DELETE MY ACCOUNT'}
            </Button>
          </form>
        )}
      </section>
    </div>
  )
}
