import { BrowserRouter } from 'react-router-dom'
import { QueryProvider } from './providers/QueryProvider'
import { AppRoutes } from './router/AppRoutes'
import { SiteMaintenanceProvider } from '../shared/hooks/useSiteMaintenance'

export function App() {
  return (
    <QueryProvider>
      <BrowserRouter>
        <SiteMaintenanceProvider>
          <AppRoutes />
        </SiteMaintenanceProvider>
      </BrowserRouter>
    </QueryProvider>
  )
}
