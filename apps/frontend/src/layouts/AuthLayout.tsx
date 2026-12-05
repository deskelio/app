import { Navigate, Outlet, useLocation, useNavigate, useNavigation } from 'react-router'
import { LuChevronLeft } from 'react-icons/lu'
import { useCallback, useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useMiniApp } from '@/contexts/MiniAppContext'
import { Modal } from '@/components/Modal'
import ScrambleText from '@/components/ScrambleText'
import { useAuth } from '@/contexts/AuthContext'

export type HomeEditingOutlet = { homeEditing: boolean; setHomeEditing: (editing: boolean) => void };

const AuthLayout = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const navigation = useNavigation();
    const { apps, miniAppState, openMiniApp, closeMiniApp } = useMiniApp();
    const { user } = useAuth();
    
    const [isExpanded, setIsExpanded] = useState(false);
    const [showContent, setShowContent] = useState(false);
    const [homeEditing, setHomeEditing] = useState(false);
    const reduceMotion = useReducedMotion();

    const isHome = location.pathname === '/';

    useEffect(() => {
        if (miniAppState || navigation.state !== 'idle') return;

        const app = apps.find((app) => app.path === location.pathname || location.pathname.startsWith(`${app.path}/`));
        if (!app) return;

        openMiniApp(app);
    }, [location.pathname, navigation.state, apps, miniAppState, openMiniApp]);

    const handleCloseApp = useCallback(() => {
        navigate('/');
        closeMiniApp();
    }, [navigate, closeMiniApp]);

    useEffect(() => {
        if (!miniAppState?.isOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || event.defaultPrevented || event.repeat) return;

            event.preventDefault();
            handleCloseApp();
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [miniAppState?.isOpen, handleCloseApp]);

    if (!user) {
        return <Navigate to='/auth/login' replace />;
    }

    return (
        <main className='fixed inset-0 flex items-center justify-center overflow-hidden'>
            <motion.div
                initial={{ width: 100, height: 100 }}
                animate={{
                    width: isExpanded ? '100%' : 100,
                    height: isExpanded ? '100%' : 100
                }}
                transition={{ duration: 0.5, ease: 'easeInOut' }}
                onAnimationComplete={() => setShowContent(isExpanded)}
                className='flex items-center justify-center overflow-hidden'
            >
                <motion.div data-home-viewport className='h-full w-full' initial={false}
                    animate={{ scale: isHome && homeEditing && !reduceMotion ? 0.93 : 1 }}
                    transition={{ duration: reduceMotion ? 0 : 0.24, ease: 'easeInOut' }}>
                <Modal
                    className='flex h-full w-full flex-col overflow-hidden'
                    onAnimationComplete={() => setIsExpanded(true)}
                >
                    {showContent && (
                        <>
                            {!isHome && (
                                <Modal.Header className='shrink-0 items-center justify-between'>
                                    <div className='flex items-center gap-3'>
                                        <button
                                            onClick={handleCloseApp}
                                            className='cursor-pointer flex size-8 items-center justify-center border border-theme-border/30 text-theme-muted hover:border-theme-accent hover:text-theme-text'
                                        >
                                            <LuChevronLeft />
                                        </button>
                                        <span className='text-2xs uppercase tracking-[0.2em] text-theme-muted'>
                                            <ScrambleText
                                                text={isHome ? user. username: (apps.find((app) => app.path === miniAppState?.path)?.name ?? '??')}
                                                duration={850}
                                            />
                                        </span>
                                    </div>
                                </Modal.Header>
                            )}

                            <Modal.Content className='min-h-0 flex-1 overflow-hidden p-0 sm:p-0'>
                                <Outlet context={{ homeEditing, setHomeEditing } satisfies HomeEditingOutlet} />
                            </Modal.Content>
                        </>
                    )}
                </Modal>
                </motion.div>
            </motion.div>
        </main>
    );
};

export default AuthLayout;
