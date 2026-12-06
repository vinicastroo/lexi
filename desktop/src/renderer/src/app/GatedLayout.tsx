import { Outlet } from 'react-router'
import { AppearanceSync } from './appearance'
import { EngineGate } from './EngineGate'

export function GatedLayout() {
  return (
    <EngineGate>
      <AppearanceSync />
      <Outlet />
    </EngineGate>
  )
}
