import { useEffect } from 'react'
import authService from '../services/auth.service'

/** Re-read the signed-in account from the server once when a profile screen opens. */
export default function useFreshProfile() {
  useEffect(() => {
    authService.refreshProfile()
  }, [])
}
