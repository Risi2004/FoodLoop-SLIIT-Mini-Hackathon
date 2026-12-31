import { useSyncExternalStore } from 'react'
import { installState, onInstallChange } from '../utils/install'

/** Whether FoodLoop can be installed on this device right now, and how. */
export default function useInstallApp() {
  return useSyncExternalStore(onInstallChange, installState, () => 'unavailable')
}
