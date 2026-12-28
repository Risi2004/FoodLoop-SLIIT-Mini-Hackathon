import { useEffect, useState } from 'react'
import axios from '../api/axiosInstance'

/** The signed-in donor's donations, newest first. `loadedAt` is when they arrived. */
export default function useMyDonations() {
  const [state, setState] = useState({ donations: [], loading: true, error: '', loadedAt: 0 })

  useEffect(() => {
    let active = true
    axios
      .get('/donations/mine')
      .then((res) => {
        if (!active) return
        setState({
          donations: Array.isArray(res.data) ? res.data : [],
          loading: false,
          error: '',
          loadedAt: Date.now(),
        })
      })
      .catch((err) => {
        if (!active) return
        setState({
          donations: [],
          loading: false,
          error: err.response?.data?.error || 'We couldn’t load your donations. Try again in a moment.',
          loadedAt: Date.now(),
        })
      })
    return () => {
      active = false
    }
  }, [])

  /** Swap in a donation the server sent back after a change. */
  function replace(donation) {
    setState((prev) => ({
      ...prev,
      donations: prev.donations.map((d) => (d._id === donation._id ? { ...d, ...donation } : d)),
    }))
  }

  return { ...state, replace }
}
