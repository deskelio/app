import { Navigate, Route, Routes } from 'react-router'
import SettingsPage from './pages/SettingsPage'
import AccountPage from './pages/AccountPage'
import AppearancePage from './pages/AppearancePage'
import LanguagePage from './pages/LanguagePage'
import DevicesPage from './pages/DevicesPage'

// Settings and all its sections are downloaded together, on first opening only.
const SettingsApp = () => {
    return (
        <Routes>
            <Route element={<SettingsPage />}>
                <Route index element={<Navigate to='account' replace />} />
                <Route path='account' element={<AccountPage />} />
                <Route path='home' element={<Navigate to='../account' replace />} />
                <Route path='appearance' element={<AppearancePage />} />
                <Route path='language' element={<LanguagePage />} />
                <Route path='devices' element={<DevicesPage />} />
                <Route path='*' element={<Navigate to='/apps/settings/account' replace />} />
            </Route>
        </Routes>
    );
};

export default SettingsApp;
