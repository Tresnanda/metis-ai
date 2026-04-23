import { useEffect } from 'react'
import { useBeforeUnload, useBlocker } from 'react-router-dom'

export interface UnsavedChangesGuardOptions {
  when: boolean
  message?: string
}

export function useUnsavedChangesGuard({
  when,
  message = 'You have unsaved changes. Leave this page?',
}: UnsavedChangesGuardOptions) {
  const blocker = useBlocker(when)

  useBeforeUnload(
    (event) => {
      if (!when) {
        return
      }

      event.preventDefault()
      event.returnValue = ''
    },
    { capture: true },
  )

  useEffect(() => {
    if (blocker.state !== 'blocked') {
      return
    }

    if (window.confirm(message)) {
      blocker.proceed()
      return
    }

    blocker.reset()
  }, [blocker, message])
}
