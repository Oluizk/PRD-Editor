import type { PrdApi } from '../../electron/preload'

declare global {
  interface Window {
    prd: PrdApi
  }
}

export {}
