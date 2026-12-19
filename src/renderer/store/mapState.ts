import { mapState as vuexMapState } from 'vuex'
import type { RootState } from './index'

// Keep Vuex's runtime mapping while preserving each selector's return type.
export const mapState = <T extends Record<string, (state: RootState) => unknown>>(selectors: T) =>
  vuexMapState<RootState, T>(selectors)
