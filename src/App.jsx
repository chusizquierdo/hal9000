import { scheduleLoad } from './services/scheduleLoad.js';
import { lazy, Suspense, useCallback, useState, useEffect } from 'react';
import { supabase } from "./services/supabaseClient.js";
import * as Sentry from "@sentry/react";
import { Routes, Route, Outlet, useNavigate, useLocation, useParams } from 'react-router-dom';

import Dashboard from './pages/Dashboard.jsx';
import NavbarTabs from './components/NavbarTabs';
import ChristmasBanner from './components/ChristmasBanner.jsx';
import { downloadAndroid } from './services/downloadAndroid.js';
import ThemeToggle from './components/ThemeToggle.jsx';

// Keep the feed and navigation available on the initial load.
const WhereToWatch = lazy(() => import('./pages/WhereToWatch.jsx'));
const WhereToWatchDetails = lazy(() => import('./pages/WhereToWatchDetails.jsx'));
const MovieDetailsPage = lazy(() => import('./pages/MovieDetailsPage.jsx'));
const CreateReviewPage = lazy(() => import('./pages/CreateReviewPage.jsx'));
const Watchlist = lazy(() => import('./pages/Watchlist.jsx'));
const ProfileSettings = lazy(() => import('./pages/ProfileSettings.jsx'));
const Auth = lazy(() => import('./pages/Auth.jsx'));
const UpdatePassword = lazy(() => import('./pages/UpdatePassword.jsx'));
const AdminUserPanel = lazy(() => import('./pages/AdminUserPanel.jsx'));
const UserLeaderboard = lazy(() => import('./components/UserLeaderboard.jsx'));
const ContactAdminPage = lazy(() => import('./pages/ContactAdminPage.jsx'));
const QuizGame = lazy(() => import('./games/QuizGame.jsx'));
const PixelGame = lazy(() => import('./games/PixelGame.jsx'));
const TimelineGame = lazy(() => import('./games/TimelineGame.jsx'));
const Wordle = lazy(() => import('./games/Wordle.jsx'));
const SopaLetras = lazy(() => import('./games/SopaLetras.jsx'));
const MatchGame = lazy(() => import('./games/MatchGame.jsx'));
const PollsView = lazy(() => import('./pages/PollsView.jsx'));
const MovieLibraryPage = lazy(() => import('./pages/MovieLibraryPage.jsx'));
const ActorDetailsPage = lazy(() => import('./pages/ActorDetailsPage.jsx'));

function LoadingSection() {
  return <p role="status" className="py-8 text-center text-gray-600">Cargando sección…</p>;
}

// INICIALIZACIÓN DE SENTRY EN EL ÁMBITO GLOBAL
Sentry.init({
  dsn: "https://c4511de854ac9238e7c5aa5b8336b7b1@o4511678809047040.ingest.de.sentry.io/4511678820778064",
  dataCollection: {},
  integrations: [
    Sentry.browserTracingIntegration(),
    Sentry.replayIntegration()
  ],
  tracesSampleRate: 1.0,
  tracePropagationTargets: ["localhost", /^https:\/\/yourserver\.io\/api/],
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
  enableLogs: true
});

// COMPONENTE WRAPPER PARA RECIBIR EL ID DE LA PELÍCULA DESDE LA URL (Ruta Legacy)
function MovieDetailsWrapper({ isAdmin, onBack, newReviews, markReviewAsSeen }) {
  const { id } = useParams();
  return (
    <MovieDetailsPage 
      mediaId={id} 
      mediaType="movie" // FIJADO: Previene fallos en enlaces legacy
      isAdmin={isAdmin} 
      onBack={onBack} 
      newReviews={newReviews}
      markReviewAsSeen={markReviewAsSeen}
    />
  );
}

// NUEVO: Wrapper para leer el ID y tipo de Media desde las recomendaciones
function MediaDetailsWrapper({ isAdmin, onBack, newReviews, markReviewAsSeen }) {
  const { type, id } = useParams();
  return (
    <MovieDetailsPage 
      mediaId={id}
      mediaType={type} 
      isAdmin={isAdmin} 
      onBack={onBack} 
      newReviews={newReviews}
      markReviewAsSeen={markReviewAsSeen}
    />
  );
}

// NUEVO: Wrapper para leer el ID del actor y poder navegar desde dentro de su ficha
function ActorDetailsWrapper({ onBack }) {
  const { id } = useParams();
  const navigate = useNavigate();
  return (
    <ActorDetailsPage 
      actorId={id} 
      onBack={onBack} 
      onMediaClick={(tmdbId, mediaType) => {
        navigate(`/media/${mediaType || 'movie'}/${tmdbId}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
    />
  );
}

// COMPONENTE DE NOTIFICACIONES OPTIMIZADO
function NotificationsPage({ newReviews, onClearNotifications, onViewReviews, onViewMovie, onBack }) {
  return (
    <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between border-b border-gray-100 pb-4">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-gray-400 hover:text-gray-600 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" /></svg>
          </button>
          <h2 className="text-xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            🔔 Notificaciones
          </h2>
        </div>
        {newReviews.length > 0 && (
          <button 
            onClick={onClearNotifications}
            className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold px-3 py-1.5 rounded-xl transition-all"
          >
            Descartar todas ✕
          </button>
        )}
      </div>

      {newReviews.length > 0 ? (
        <div className="space-y-4">
          <div className="bg-blue-50/60 border border-blue-100 p-4 rounded-xl text-sm text-blue-800 font-medium leading-relaxed">
            Se han añadido {newReviews.length} {newReviews.length === 1 ? 'nueva reseña' : 'nuevas reseñas'} desde tu última visita. Haz clic en cualquiera para explorarla (se quitará de la lista al verla).
          </div>
          
          <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl overflow-hidden bg-white shadow-inner">
            {newReviews.map((review) => {
              const movieTitle = review.media_items?.title || "Película en la comunidad";
              const mediaType = review.media_items?.media_type || 'movie';

              return (
                <div 
                  key={review.id} 
                  onClick={() => onViewMovie(review.media_id, review.id, mediaType)}
                  className="p-4 hover:bg-blue-50/30 cursor-pointer transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                >
                  <div className="space-y-1 overflow-hidden max-w-xl">
                    <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
                      <span className="truncate">🎬 Nueva crítica de: <span className="text-blue-600 font-black">{movieTitle}</span></span>
                      {review.rating && (
                        <span className="bg-amber-50 text-amber-600 text-xs px-2 py-0.5 rounded-md font-black flex items-center gap-0.5 shrink-0">
                          ⭐ {review.rating}
                        </span>
                      )}
                      {review.is_spoiler && (
                        <span className="bg-red-50 text-red-600 text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded-md tracking-wider shrink-0">
                          Spoiler
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 italic truncate max-w-md">
                      {review.is_spoiler 
                        ? "Esta reseña contiene spoilers. Haz clic para abrir la película bajo tu responsabilidad." 
                        : (review.comment || "Sin comentario escrito, solo puntuación.")
                      }
                    </p>
                  </div>
                  <button className="text-xs text-blue-600 font-bold group-hover:translate-x-1 transition-transform shrink-0 self-start sm:self-center flex items-center gap-1">
                    Ver título <span>→</span>
                  </button>
                </div>
              );
            })}
          </div>
          
          <div className="pt-2">
            <button 
              onClick={onViewReviews}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm py-3 px-4 rounded-xl transition-all shadow-md text-center block"
            >
              Marcar todo como leído y volver al inicio
            </button>
          </div>
        </div>
      ) : (
        <div className="text-center py-12 text-gray-400 font-medium space-y-2">
          <div className="text-4xl">🎉</div>
          <p className="text-sm">¡Estás al día! No hay reseñas nuevas de otros usuarios.</p>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();

  const [session, setSession] = useState(undefined);
  const [showAuthModal, setShowAuthModal] = useState(false);
  

  const [refreshKey, setRefreshKey] = useState(0);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);
  
  const [profile, setProfile] = useState({ username: 'Usuario', avatar_url: '', dismissed_reviews: [] });

  const [downloading, setDownloading] = useState(false);
  const [adminUserId, setAdminUserId] = useState(null);
  const isAdmin = Boolean(adminUserId && session?.user?.id === adminUserId && !session.isGuest);
  const [suggestionCount, setSuggestionCount] = useState(0);
  const [newReviews, setNewReviews] = useState([]);

  const path = location.pathname.split('/')[1];
  const activeTab = !path || path === 'my-reviews' ? 'feed' : path;

  const goBack = () => {
    navigate(-1);
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        setSession(session);
        setShowAuthModal(false);
      } else {
        setSession(null);
        setAdminUserId(null);
        setSuggestionCount(0);
        setNewReviews([]);
      }
      if (event === 'PASSWORD_RECOVERY') {
        navigate('/update-password');
      }
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  const fetchNewReviews = useCallback(async (lastViewedAt, dismissedReviews = []) => {
    if (!session?.user || session.isGuest) return;
    try {
      const { data, error } = await supabase
        .from('reviews')
        .select(`
          *,
          media_items ( title, media_type )
        `)
        .gt('created_at', lastViewedAt);

      if (!error && data) {
        const filteredReviews = data.filter((review) => {
          const isMine = review.user_id === session.user.id;
          const isDismissed = dismissedReviews.some(id => String(id) === String(review.id));
          return !isMine && !isDismissed;
        });

        setNewReviews(filteredReviews);
      }
    } catch (err) {
      console.error("Error consultando nuevas reseñas:", err);
    }
  }, [session]);

  const fetchUserProfile = useCallback(async () => {
    if (!session?.user) return;

    const { data } = await supabase
      .from('profiles')
      .select('username, avatar_url, role, last_viewed_reviews_at, dismissed_reviews')
      .eq('id', session.user.id)
      .maybeSingle();

    if (data) {
      const dismissedArray = data.dismissed_reviews || [];
      
      setProfile({
        username: data.username || session.user.email.split('@')[0],
        avatar_url: data.avatar_url || '',
        dismissed_reviews: dismissedArray
      });
      setAdminUserId(data.role === 'admin' ? session.user.id : null);
      
      if (data.last_viewed_reviews_at) {
        fetchNewReviews(data.last_viewed_reviews_at, dismissedArray);
      }
    } else {
      setProfile({
        username: session.user.email.split('@')[0],
        avatar_url: '',
        dismissed_reviews: []
      });
      setAdminUserId(null);
    }
  }, [session, fetchNewReviews]);

  const markReviewAsSeen = async (reviewId) => {
    setNewReviews(prev => prev.filter(r => r.id !== reviewId));

    if (session?.user && !session.isGuest) {
      const currentDismissed = profile.dismissed_reviews || [];
      const reviewIdString = String(reviewId);
      
      if (!currentDismissed.includes(reviewIdString)) {
        const newDismissed = [...currentDismissed, reviewIdString];
        setProfile(prev => ({ ...prev, dismissed_reviews: newDismissed }));
        
        await supabase
          .from('profiles')
          .update({ dismissed_reviews: newDismissed })
          .eq('id', session.user.id);
      }
    }
  };

  const handleViewReviewFromNotification = (mediaId, reviewId, mediaType = 'movie') => {
    markReviewAsSeen(reviewId);
    navigate(`/media/${mediaType}/${mediaId}`);
  };

  const fetchSuggestionCount = async () => {
    try {
      const { count, error } = await supabase
        .from('admin_suggestions')
        .select('*', { count: 'exact', head: true });

      if (!error && count !== null) {
        setSuggestionCount(count);
      }
    } catch (err) {
      console.error("Error consultando notificaciones:", err);
    }
  };

  const markReviewsAsRead = async () => {
    if (!session?.user || session.isGuest) return;
    const nowTimestamp = new Date().toISOString();
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          last_viewed_reviews_at: nowTimestamp,
          dismissed_reviews: [] 
        })
        .eq('id', session.user.id);

      if (!error) {
        setNewReviews([]);
        setProfile(prev => ({ ...prev, dismissed_reviews: [] }));
      }
    } catch (err) {
      console.error("Error actualizando marca de lectura:", err);
    }
  };

  const handleClearNotifications = async () => {
    await markReviewsAsRead();
    navigateToDashboard();
  };

  const handleViewReviews = async () => {
    await markReviewsAsRead();
    navigateToDashboard();
  };

  useEffect(() => {
    if (session?.user && !session.isGuest) {
      return scheduleLoad(fetchUserProfile);
    }
  }, [session, fetchUserProfile]);

  useEffect(() => {
    if (isAdmin) {
      return scheduleLoad(fetchSuggestionCount);
    }
  }, [isAdmin, location.pathname]);

  const handleGuestLogin = () => {
    setSession({
      isGuest: true,
      user: { id: 'guest-user', email: 'invitado@hal9000.com' }
    });
    setProfile({ username: 'Invitado', avatar_url: '', dismissed_reviews: [] });
    setAdminUserId(null);
    navigate('/');
    setShowAuthModal(false);
  };

  const handleLogout = async () => {
    setIsDropdownOpen(false);
    setAdminUserId(null);
    setSuggestionCount(0);
    setNewReviews([]);
    if (session?.isGuest) {
      setSession(null);
    } else {
      await supabase.auth.signOut();
      setSession(null);
    }
    navigate('/');
  };

  const navigateToDashboard = () => {
    navigate('/');
    setRefreshKey(prev => prev + 1);
  };

  const navigateToNotifications = () => {
    if (session?.isGuest || !session) return;
    navigate('/notifications');
    setIsDropdownOpen(false);
  };

  const navigateToMyReviews = () => {
    if (session?.isGuest || !session) return;
    navigate('/my-reviews');
    setIsDropdownOpen(false);
  };

  const navigateToWatchlist = () => {
    if (session?.isGuest || !session) return;
    navigate('/watchlist');
    setIsDropdownOpen(false);
  };

  const navigateToSettings = () => {
    if (session?.isGuest || !session) return;
    navigate('/settings');
    setIsDropdownOpen(false);
  };

  const navigateToAdminPanel = () => {
    if (!isAdmin) return;
    navigate('/admin-panel');
    setIsDropdownOpen(false);
  };

  const handleTabChange = (tabName) => {
    if (tabName === 'feed') {
      navigate('/');
    } else {
      navigate(`/${tabName}`);
    }
  };
  
  // Función centralizada para navegar a los detalles asegurando el tipo correcto
  const handleNavigateToMedia = (id, type = 'movie') => {
    navigate(`/media/${type}/${id}`);
  };

  if (location.pathname === '/update-password') {
    return <Suspense fallback={<LoadingSection />}><UpdatePassword /></Suspense>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-50 bg-white shadow-sm border-b border-gray-100">
        <nav className="bg-white">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 flex justify-between items-center gap-2 flex-wrap">

            <div className="relative group flex items-center shrink-0">
              <h1
                className="text-lg sm:text-2xl font-black text-gray-900 tracking-tighter hover:text-blue-600 transition-colors flex items-center gap-2 sm:gap-4 cursor-pointer"
                onClick={() => {
                  navigateToDashboard();
                  setIsTooltipOpen(!isTooltipOpen);
                }}
              >
                <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-red-600 animate-pulse shadow-lg shadow-red-500/50 shrink-0"></div>
                <span>HAL<span className="text-blue-600">9000</span></span>
                {isAdmin && <span className="hidden xs:inline-block sm:inline text-[9px] sm:text-[10px] bg-red-100 text-red-600 font-extrabold px-1.5 py-0.5 rounded-md uppercase tracking-wide">Admin</span>}
              </h1>
            </div>

            <div className="ml-auto flex gap-1 min-[400px]:gap-2 lg:gap-4 items-center shrink-0">
              <ThemeToggle />
              {isAdmin && import.meta.env.MODE !== 'mobile' && (
                <button
                  type="button"
                  disabled={downloading}
                  onClick={async () => {
                    setDownloading(true);
                    try {
                      await downloadAndroid();
                    } catch {
                      alert('No se pudo descargar la app. Comprueba tu sesión de administrador y vuelve a intentarlo.');
                    } finally {
                      setDownloading(false);
                    }
                  }}
                  aria-label="Descargar app para Android (APK de prueba)"
                  title="Descargar app para Android (APK de prueba)"
                  className="inline-flex h-10 w-10 items-center justify-center gap-2 rounded-full border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100 md:w-auto md:px-3 text-xs font-bold"
                >
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
                  </svg>
                  <span className="hidden md:inline">{downloading ? 'Descargando…' : 'Descargar Android · Prueba'}</span>
                </button>
              )}
              {session && !session.isGuest && (
                <button
                  onClick={() => { navigate('/create'); setIsDropdownOpen(false); }}
                  className="inline-flex items-center gap-1 sm:gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-2.5 sm:px-5 py-2 rounded-xl font-bold hover:from-blue-700 hover:to-indigo-700 active:scale-95 transition-all shadow-md hover:shadow-lg text-[11px] sm:text-sm tracking-tight border border-blue-500/10 shrink-0"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-3.5 h-3.5 sm:w-4 sm:h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
                  <span><span className="hidden min-[375px]:inline">Nueva </span>Reseña</span>
                </button>
              )}

              {session ? (
                <div className="relative shrink-0">
                  <button onClick={() => setIsDropdownOpen(!isDropdownOpen)} className="relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full focus:outline-none transition-all duration-200 border-2 border-transparent hover:border-blue-500 hover:shadow-md">
                    {profile.avatar_url ? <img src={profile.avatar_url} alt="User Avatar" className="w-full h-full rounded-full object-cover" /> : <div className="w-full h-full rounded-full bg-blue-600 text-white flex items-center justify-center text-xs sm:text-sm font-black uppercase tracking-wider shadow-inner">{profile.username[0]}</div>}
                    {((isAdmin && suggestionCount > 0) || newReviews.length > 0) && (
                      <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-red-500 rounded-full border-2 border-white animate-pulse"></span>
                    )}
                  </button>
                  {isDropdownOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setIsDropdownOpen(false)}></div>
                      <div className="absolute right-0 mt-2 w-64 bg-white border border-gray-100 rounded-2xl shadow-xl z-50 py-2 origin-top-right transition-all">
                        <div className="px-4 py-3 border-b border-gray-100 bg-gray-50/50 rounded-t-2xl flex items-center gap-3">
                          {profile.avatar_url ? <img src={profile.avatar_url} alt="User Avatar Large" className="w-11 h-11 rounded-full object-cover border border-gray-200 shadow-sm" /> : <div className="w-11 h-11 rounded-full bg-blue-600 text-white flex items-center justify-center text-base font-black uppercase">{profile.username[0]}</div>}
                          <div className="overflow-hidden">
                            <p className="text-sm font-black text-gray-900 truncate">{profile.username}</p>
                            <p className="text-xs text-gray-400 truncate font-medium">{session.isGuest ? 'Modo de lectura' : session.user.email}</p>
                          </div>
                        </div>
                        {!session.isGuest ? (
                          <>
                            <button onClick={navigateToNotifications} className="w-full text-left px-4 py-2.5 text-sm text-gray-600 hover:bg-blue-50 hover:text-blue-600 font-bold flex items-center justify-between transition-colors mt-1">
                              <span className="flex items-center gap-2">🔔 Notificaciones</span>
                              {newReviews.length > 0 && (
                                <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm animate-pulse">
                                  {newReviews.length}
                                </span>
                              )}
                            </button>

                            <button onClick={navigateToSettings} className="w-full text-left px-4 py-2.5 text-sm text-gray-600 hover:bg-blue-50 hover:text-blue-600 font-medium flex items-center gap-2 transition-colors">⚙️ Configurar Perfil</button>
                            <button onClick={navigateToMyReviews} className="w-full text-left px-4 py-2.5 text-sm text-gray-600 hover:bg-blue-50 hover:text-blue-600 font-medium flex items-center gap-2 transition-colors">📂 Mis reseñas (Biblioteca)</button>
                            <button onClick={navigateToWatchlist} className="w-full text-left px-4 py-2.5 text-sm text-gray-600 hover:bg-blue-50 hover:text-blue-600 font-medium flex items-center gap-2 transition-colors">⏳ Películas pendientes</button>

                            {isAdmin && (
                              <button onClick={navigateToAdminPanel} className="w-full text-left px-4 py-2.5 text-sm text-purple-600 hover:bg-purple-50 font-black flex items-center justify-between transition-colors border-t border-gray-100 pt-2">
                                <span className="flex items-center gap-2">👑 Panel de Admin</span>
                                {suggestionCount > 0 && (
                                  <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm animate-bounce">
                                    {suggestionCount}
                                  </span>
                                )}
                              </button>
                            )}

                            <div className="border-t border-gray-100 mt-2 pt-1.5"><button onClick={handleLogout} className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 font-bold flex items-center gap-2 transition-colors">🚪 Cerrar sesión</button></div>
                          </>
                        ) : (
                          <div className="p-1 mt-1 flex flex-col gap-1"><button onClick={handleLogout} className="w-full text-left px-4 py-2.5 text-sm text-blue-600 bg-blue-50/50 hover:bg-blue-600 hover:text-white font-bold flex items-center gap-2 transition-colors rounded-xl">🚪 Salir / Iniciar Sesión</button></div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <button
                  onClick={() => setShowAuthModal(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-3 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md hover:shadow-lg active:scale-95 shrink-0"
                >
                  Iniciar Sesión
                </button>
              )}
            </div>
          </div>
        </nav>
        <NavbarTabs activeTab={activeTab} onTabChange={handleTabChange} />
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {(location.pathname === '/' || location.pathname === '/feed') && <ChristmasBanner />}
        <Suspense fallback={<LoadingSection />}>
        <Routes>
          <Route path="/donde-esta" element={<WhereToWatch />} />
          <Route path="/donde-esta/:type/:id" element={<WhereToWatchDetails />} />
          <Route path="/" element={<Dashboard key={refreshKey} isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />
          <Route path="/feed" element={<Dashboard key="feed" isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />
          <Route path="/rankings" element={<Dashboard key="rankings" isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />
          <Route path="/upcoming" element={<Dashboard key="upcoming" isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />
          <Route path="/trailers" element={<Dashboard key="trailers" isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />
          <Route path="/suggestions" element={<Dashboard key="suggestions" isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />
          <Route path="/news" element={<Dashboard key="news" isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />

          {/* Rutas para Usuarios Logueados */}
          <Route element={
            session === undefined ? <p>Comprobando sesión…</p> :
            session && !session.isGuest ? <Outlet /> : (
              <section className="text-center space-y-3">
                <p>Inicia sesión para consultar esta sección.</p>
                <button className="font-bold text-blue-600" onClick={() => setShowAuthModal(true)}>
                  Iniciar sesión
                </button>
              </section>
            )
          }>
            <Route path="/notifications" element={
              <NotificationsPage
                newReviews={newReviews}
                onClearNotifications={handleClearNotifications}
                onViewReviews={handleViewReviews}
                onViewMovie={handleViewReviewFromNotification}
                onBack={goBack}
              />
            } />
            <Route path="/my-reviews" element={
              <Dashboard key="my-library" isAdmin={isAdmin} activeTab={activeTab} userIdFilter={session?.user.id} onViewMovie={handleNavigateToMedia} onBack={goBack} />
            } />
            <Route path="/watchlist" element={
              <Watchlist onViewMovie={handleNavigateToMedia} userId={session?.user.id} onBack={goBack} />
            } />
            <Route path="/create" element={<CreateReviewPage key={session?.user.id} userId={session?.user.id} onReviewCreated={navigateToDashboard} />} />
            <Route path="/settings" element={<ProfileSettings session={session} onBack={goBack} onProfileUpdated={fetchUserProfile} />} />
          </Route>

          {/* Detalles de Película (ruta legacy por si hay links guardados) */}
          <Route path="/movie/:id" element={
            <MovieDetailsWrapper 
              isAdmin={isAdmin} 
              onBack={goBack} 
              newReviews={newReviews}
              markReviewAsSeen={markReviewAsSeen}
            />
          } />

          {/* NUEVAS RUTAS DE MEDIA Y ACTORES */}
          <Route path="/media/:type/:id" element={
            <MediaDetailsWrapper 
              isAdmin={isAdmin} 
              onBack={goBack} 
              newReviews={newReviews}
              markReviewAsSeen={markReviewAsSeen}
            />
          } />
          
          <Route path="/actor/:id" element={
            <ActorDetailsWrapper 
              onBack={goBack} 
            />
          } />
          
          {/* Resto de Secciones, Juegos y Herramientas */}
          <Route path="/leaderboard" element={<UserLeaderboard onViewMovie={handleNavigateToMedia} />} />
          <Route path="/admin-panel" element={<AdminUserPanel isAdmin={isAdmin} />} />
          <Route path="/contact" element={<ContactAdminPage session={session} onBack={navigateToDashboard} />} />
          <Route path="/quiz" element={<QuizGame onBack={navigateToDashboard} />} />
          <Route path="/pixel" element={<PixelGame onBack={navigateToDashboard} />} />
          <Route path="/timeline" element={<TimelineGame onBack={navigateToDashboard} />} />
          <Route path="/wordle" element={<Wordle user={session && !session.isGuest ? session.user : null} />} />
          <Route path="/soup" element={<SopaLetras user={session && !session.isGuest ? session.user : null} />} />
          <Route path="/match" element={<MatchGame />} />
          <Route path="/polls" element={<PollsView isAdmin={isAdmin} />} />
          <Route path="/blu_ray_library" element={<MovieLibraryPage />} />
        </Routes>
        </Suspense>
      </main>

      {showAuthModal && (
        <Suspense fallback={<LoadingSection />}>
          <Auth onGuestLogin={handleGuestLogin} onClose={() => setShowAuthModal(false)} />
        </Suspense>
      )}
    </div>
  );
}