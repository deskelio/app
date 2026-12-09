import { Navigate, Route, Routes } from 'react-router'
import AdminPage from './pages/AdminPage'
import UsersPage from './pages/UsersPage'
import MaintenancePage from './pages/MaintenancePage'
import NotificationsPage from './pages/NotificationsPage'

export default function AdminApp() {
    return <Routes>
        <Route element={<AdminPage />}>
            <Route index element={<Navigate to='users' replace />} />
            <Route path='users' element={<UsersPage />} />
            <Route path='notifications' element={<NotificationsPage />} />
            <Route path='maintenance' element={<MaintenancePage />} />
            <Route path='site' element={<Navigate to='../maintenance' replace />} />
            <Route path='*' element={<Navigate to='/apps/admin/users' replace />} />
        </Route>
    </Routes>;
}
