import { useEffect, useState } from 'react'
import { getMyClaims } from '../api/donationApi'

/** The signed-in receiver's claims from the server, newest first. */
export default function useMyClaims() {
  const [state, setState] = useState({ claims: [], loading: true, error: '' })

  useEffect(() => {
    let active = true
    getMyClaims()
      .then((res) => {
        if (active) setState({ claims: Array.isArray(res.data) ? res.data : [], loading: false, error: '' })
      })
      .catch((err) => {
        if (active) {
          setState({
            claims: [],
            loading: false,
            error: err.response?.data?.error || 'We couldn’t load your claims. Try again in a moment.',
          })
        }
      })
    return () => {
      active = false
    }
  }, [])

  /** Update one claim in place after a change. */
  function patch(claimId, fields) {
    setState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) => (c._id === claimId ? { ...c, ...fields } : c)),
    }))
  }

  return { ...state, patch }
}
