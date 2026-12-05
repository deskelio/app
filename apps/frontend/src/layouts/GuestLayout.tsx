import { Navigate, Outlet } from 'react-router'
import { useAuth } from '@/contexts/AuthContext'

const GuestLayout = () => {
    const { user } = useAuth();

    if (user) {
        return <Navigate to='/' replace />;
    }

    return <Outlet />;
};

export default GuestLayout;
