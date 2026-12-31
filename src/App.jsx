import { purgeDrafts } from './services/privacy.js';
import { scheduleLoad } from './services/scheduleLoad.js';
import { lazy, Suspense, useCallback, useState, useEffect } from 'react';
import { supabase } from "./services/supabaseClient.js";
import * as Sentry from "@sentry/react";
import { Routes, Route, Outlet, Navigate, useNavigate, useLocation, useParams } from 'react-router-dom';

import Dashboard from './pages/Dashboard.jsx';
import NavbarTabs from './components/NavbarTabs';
import ChristmasBanner from './components/ChristmasBanner.jsx';
import AwardsLayout from './components/AwardsLayout.jsx';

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
const CinemaDebates = import.meta.env.DEBATES_ENABLED && lazy(() => import('./pages/CinemaDebates.jsx'));
const AwardPredictions = lazy(() => import('./pages/AwardPredictions.jsx'));
const OscarArchive = lazy(() => import('./pages/OscarArchive.jsx'));
const MovieLibraryPage = lazy(() => import('./pages/MovieLibraryPage.jsx'));
const ActorDetailsPage = lazy(() => import('./pages/ActorDetailsPage.jsx'));

function LoadingSection() {
  return <p role="status" className="py-8 text-center text-gray-600">Cargando sección…</p>;
}

// INICIALIZACIÓN DE SENTRY EN EL ÁMBITO GLOBAL
Sentry.init({
  dsn: "https://c4511de854ac9238e7c5aa5b8336b7b1@o4511678809047040.ingest.de.sentry.io/4511678820778064",
  sendDefaultPii: false,
  enableLogs: false,
  beforeSend(event) {
    delete event.user;
    delete event.request;
    delete event.breadcrumbs;
    delete event.extra;
    return event;
  }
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
  
  const [profile, setProfile] = useState({ username: 'Usuario', avatar_url: '', dismissed_reviews: [] });

  const [profileRole, setProfileRole] = useState(null);
  const userId = session?.isGuest ? null : session?.user?.id;
  const isAdmin = Boolean(userId && profileRole?.userId === userId && profileRole.role === 'admin');
  const [suggestionCount, setSuggestionCount] = useState(0);
  const [newReviews, setNewReviews] = useState([]);

  const path = location.pathname.split('/')[1];
  const activeTab = !path || path === 'my-reviews' ? 'feed' : path;

  const goBack = () => {
    navigate(-1);
  };

  useEffect(() => {
    try { purgeDrafts(localStorage); } catch { /* Almacenamiento deshabilitado. */ }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        setSession(session);
        setShowAuthModal(false);
      } else {
        setSession(null);
        setProfileRole(null);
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

  const fetchUserProfile = useCallback(async (signal) => {
    if (!session?.user) return;

    const { data } = await supabase
      .from('profiles')
      .select('username, avatar_url, role, last_viewed_reviews_at, dismissed_reviews')
      .eq('id', session.user.id)
      .maybeSingle();

    if (signal?.aborted) return;
    setProfileRole({ userId: session.user.id, role: data?.role });
    if (data) {
      const dismissedArray = data.dismissed_reviews || [];
      
      setProfile({
        username: data.username || session.user.email.split('@')[0],
        avatar_url: data.avatar_url || '',
        dismissed_reviews: dismissedArray
      });
      
      if (data.last_viewed_reviews_at) {
        fetchNewReviews(data.last_viewed_reviews_at, dismissedArray);
      }
    } else {
      setProfile({
        username: session.user.email.split('@')[0],
        avatar_url: '',
        dismissed_reviews: []
      });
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
    setProfileRole(null);
    navigate('/');
    setShowAuthModal(false);
  };

  const handleLogout = async () => {
    setProfileRole(null);
    setSuggestionCount(0);
    setNewReviews([]);
    if (session?.isGuest) {
      setSession(null);
    } else {
      if (session?.user?.id) {
        try { purgeDrafts(localStorage, session.user.id); } catch { /* Almacenamiento deshabilitado. */ }
      }
      await supabase.auth.signOut();
      setSession(null);
    }
    navigate('/');
  };

  const navigateToDashboard = () => {
    navigate('/');
    setRefreshKey(prev => prev + 1);
  };

  // Función centralizada para navegar a los detalles asegurando el tipo correcto
  const handleNavigateToMedia = (id, type = 'movie') => {
    navigate(`/media/${type}/${id}`);
  };

  if (location.pathname === '/update-password') {
    return <Suspense fallback={<LoadingSection />}><UpdatePassword /></Suspense>;
  }

  return (
    <div className="hal-shell" data-page={activeTab}>
      <NavbarTabs key={location.pathname} {...{session,profile,isAdmin}}
        unread={newReviews.length} suggestions={suggestionCount} home={navigateToDashboard}
        logout={handleLogout} signIn={() => setShowAuthModal(true)} />
      <main className="hal-main" id="contenido" tabIndex={-1}>
        {(location.pathname === '/' || location.pathname === '/feed') && <ChristmasBanner />}
        <Suspense fallback={<LoadingSection />}>
        <Routes>
          <Route path="/donde-esta" element={<WhereToWatch />} />
          <Route path="/donde-esta/:type/:id" element={<WhereToWatchDetails />} />
          <Route path="/" element={<Dashboard userId={userId} key={refreshKey} isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />
          <Route path="/feed" element={<Dashboard userId={userId} key="feed" isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />
          <Route path="/rankings" element={<Dashboard userId={userId} key="rankings" isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />
          <Route path="/upcoming" element={<Dashboard userId={userId} key="upcoming" isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />
          <Route path="/trailers" element={<Dashboard userId={userId} key="trailers" isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />
          <Route path="/suggestions" element={<Dashboard userId={userId} key="suggestions" isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />
          <Route path="/news" element={<Dashboard userId={userId} key={session?.user?.id || 'news'} isAdmin={isAdmin} activeTab={activeTab} onViewMovie={handleNavigateToMedia} />} />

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
              <Dashboard userId={userId} key="my-library" isAdmin={isAdmin} activeTab={activeTab} userIdFilter={session?.user.id} onViewMovie={handleNavigateToMedia} onBack={goBack} />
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
          {import.meta.env.DEBATES_ENABLED && <Route path="/debates" element={<CinemaDebates userId={session?.user?.is_anonymous ? null : userId} isAdmin={isAdmin} onSignIn={() => setShowAuthModal(true)} />} />}
          <Route path="/polls" element={<Navigate to="/" replace />} />
          <Route element={<AwardsLayout />}>
            <Route path="/porras/:award?" element={<AwardPredictions session={session} isAdmin={isAdmin} onSignIn={() => setShowAuthModal(true)} />} />
            <Route path="/oscars" element={<OscarArchive />} />
          </Route>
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
