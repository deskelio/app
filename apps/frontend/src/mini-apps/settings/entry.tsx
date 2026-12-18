import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import SettingsPage from './pages/SettingsPage'
import AccountPage from './pages/AccountPage'
import AppearancePage from './pages/AppearancePage'
import LanguagePage from './pages/LanguagePage'
import DevicesPage from './pages/DevicesPage'
import ProfilePage from './pages/ProfilePage'

const DeveloperPage = import.meta.env.DEV ? lazy(() => import('./pages/DeveloperPage')) : null;

const SettingsApp = () => {
    return (
        <Routes>
            <Route element={<SettingsPage />}>
                <Route index element={<Navigate to='account' replace />} />
                <Route path='profile' element={<ProfilePage />} />
                <Route path='account' element={<AccountPage />} />
                <Route path='appearance' element={<AppearancePage />} />
                <Route path='language' element={<LanguagePage />} />
                <Route path='devices' element={<DevicesPage />} />
                {DeveloperPage && <Route path='developer' element={<DeveloperPage />} />}
                <Route path='*' element={<Navigate to='/apps/settings/account' replace />} />
            </Route>
        </Routes>
    );
};

export default SettingsApp;
