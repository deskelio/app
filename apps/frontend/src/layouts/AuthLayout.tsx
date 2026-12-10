import { Navigate, Outlet, useLocation, useNavigate, useNavigation, useNavigationType } from 'react-router'
import { LuChevronLeft, LuMenu } from 'react-icons/lu'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useMiniApp } from '@/contexts/MiniAppContext'
import { Modal } from '@/components/Modal'
import ScrambleText from '@/components/ScrambleText'
import { useAuth } from '@/contexts/AuthContext'
import { useUnsavedChangesGuard } from '@/contexts/UnsavedChangesContext'
import { AppNavigationProvider, useAppNavigation } from '@/contexts/AppNavigationContext'
import Button from '@/components/common/Button'

export interface HomeEditingOutlet {
    homeEditing: boolean;
    setHomeEditing: (editing: boolean) => void;
}

const AuthWorkspace = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { requestLeave } = useUnsavedChangesGuard();
    const navigation = useNavigation();
    const { apps, miniAppState, openMiniApp, closeMiniApp, clearMiniApp } = useMiniApp();
    const navigationType = useNavigationType();

    const previousLocation = useRef(location.key);
    const homeViewport = useRef<HTMLDivElement>(null);

    const reduceMotion = useReducedMotion();
    const { user } = useAuth();
    const { menu, open: navigationOpen, toggle: toggleNavigation } = useAppNavigation();

    const [isExpanded, setIsExpanded] = useState(false);
    const [showContent, setShowContent] = useState(false);
    const [homeEditing, setHomeEditing] = useState(false);

    const isHome = location.pathname === '/';

    useLayoutEffect(() => {
        const changed = previousLocation.current !== location.key;
        previousLocation.current = location.key;
        if (!changed || !miniAppState) return;

        const matchesApp = location.pathname === miniAppState.path || location.pathname.startsWith(`${miniAppState.path}/`);
        if ((navigationType === 'POP' && (isHome || !miniAppState.isOpen)) || (!isHome && !matchesApp)) {
            clearMiniApp();
        }
    }, [location.key, location.pathname, navigationType, isHome, miniAppState, clearMiniApp]);

    useEffect(() => {
        if (miniAppState || navigation.state !== 'idle') return;

        const app = apps.find((app) => app.path === location.pathname || location.pathname.startsWith(`${app.path}/`));
        if (!app) return;

        openMiniApp(app);
    }, [location.pathname, navigation.state, apps, miniAppState, openMiniApp]);

    const handleCloseApp = useCallback(() => {
        requestLeave(() => {
            navigate('/');
            closeMiniApp();
        });
    }, [navigate, closeMiniApp, requestLeave]);

    useEffect(() => {
        if (!miniAppState?.isOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || event.defaultPrevented || event.repeat || document.querySelector('dialog[open]')) return;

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
                <motion.div ref={homeViewport} data-home-viewport className='h-full w-full' initial={false}
                    animate={{ scale: isHome && homeEditing && !reduceMotion ? 0.93 : 1 }}
                    transition={{ duration: reduceMotion ? 0 : 0.2, ease: 'easeInOut' }}
                    onUpdate={(latest) => {
                        if (homeViewport.current) {
                            homeViewport.current.dataset.homeScale = String(latest.scale ?? 1);
                        }
                    }}>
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
                                                    text={isHome ? user.username : (apps.find((app) => app.path === miniAppState?.path)?.name ?? '??')}
                                                    duration={850}
                                                />
                                            </span>
                                        </div>

                                        {menu && (
                                            <Button
                                                type='button'
                                                onClick={toggleNavigation}
                                                aria-label={menu.label}
                                                title={menu.label}
                                                aria-controls={`${menu.id}-drawer`}
                                                aria-expanded={navigationOpen}
                                                aria-haspopup='dialog'
                                                className='size-8 w-8 shrink-0 border border-theme-border/30 bg-transparent p-0 text-theme-muted hover:border-theme-accent md:hidden'
                                            >
                                                <LuMenu aria-hidden size={18} />
                                            </Button>
                                        )}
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

export default function AuthLayout() {
    return (
        <AppNavigationProvider>
            <AuthWorkspace />
        </AppNavigationProvider>
    );
}
