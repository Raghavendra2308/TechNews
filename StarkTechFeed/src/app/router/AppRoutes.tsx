import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminLogin } from '../../features/auth/components/AdminLogin'
import { RequireAdminRoute } from '../../features/auth/components/RequireAdminRoute'
import { AdminLayout } from '../layouts/AdminLayout'
import { AdminOverview } from '../../features/admin/components/AdminOverview'
import { AdminEvents } from '../../features/office-events/components/admin/AdminEvents'
import { AdminBirthdays } from '../../features/birthdays/components/admin/AdminBirthdays'
import { AdminImports } from '../../features/admin/components/AdminImports'
import { AdminData } from '../../features/admin/components/AdminData'
import { AdminSettings } from '../../features/admin/components/AdminSettings'
import { PublicDashboardRoute } from '../PublicDashboardRoute'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PublicDashboardRoute />} />
      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route element={<RequireAdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/dashboard" element={<AdminOverview />} />
          <Route path="/admin/events" element={<AdminEvents />} />
          <Route path="/admin/birthdays" element={<AdminBirthdays />} />
          <Route path="/admin/imports" element={<AdminImports />} />
          <Route path="/admin/data" element={<AdminData />} />
          <Route path="/admin/settings" element={<AdminSettings />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
