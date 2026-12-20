import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { normalizeUserPreferences } from '@deskelio/shared'
import type { User } from '@/types/user'
import { useGateway } from '@/hooks/useGateway'

interface AuthContextValue {
    user: User | null;
    logout: () => void;
    getUser: () => User | null;
}

const normalizeUser = (user: User | null) => {
    if (!user) {
        return null
    }

    return {
        ...user,
        preferences: normalizeUserPreferences(user.preferences)
    };
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode; }) => {
    const source = useGateway((state) => state.user);

    const [session, setSession] = useState(() => ({
        source,
        user: normalizeUser(source)
    }));

    const userRef = useRef(session.user);

    if (session.source !== source) {
        setSession({ source, user: normalizeUser(source) });
    }

    useLayoutEffect(() => {
        userRef.current = session.user;
    }, [session.user]);

    const setUser = useCallback((user: User | null) => {
        const normalized = normalizeUser(user);

        userRef.current = normalized;

        setSession((current) => ({
            ...current,
            user: normalized
        }));
    }, []);

    const logout = useCallback(() => setUser(null), [setUser]);
    const getUser = useCallback(() => userRef.current, []);

    const value = useMemo(() => ({
        user: session.user,
        logout,
        getUser
    }), [session.user, logout, getUser]);

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }

    return context;
};
