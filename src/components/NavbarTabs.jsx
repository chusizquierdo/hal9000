import { useState } from 'react';
import { useLocation } from 'react-router-dom';

export default function NavbarTabs({ activeTab, onTabChange, isAdmin = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMobileGamesOpen, setIsMobileGamesOpen] = useState(false);
  const [isDesktopGamesOpen, setIsDesktopGamesOpen] = useState(false);
  
  const location = useLocation();

  // Determinamos la pestaña activa leyendo la URL para enlaces directos
  let currentActive = activeTab;
  const path = location.pathname.substring(1); // Quita la barra inicial (ej. '/quiz' -> 'quiz')
  
  const routeToTabMap = {
    'contact': 'contact',
    'quiz': 'quiz',
    'pixel': 'pixel',
    'timeline': 'timeline',
    'wordle': 'wordle',
    'soup': 'soup',
    'match': 'match',
    'polls': 'polls',
    'oscars': 'porras',
    'blu_ray_library': 'blu_ray_library'
  };

  if (path === 'donde-esta' || path.startsWith('donde-esta/')) {
    currentActive = 'donde-esta';
  } else if (routeToTabMap[path]) {
    currentActive = routeToTabMap[path];
  } else if (path === '' || path.startsWith('movie/')) {
    // En la página principal o detalles de película, usamos el estado interno del Dashboard
    currentActive = activeTab;
  }

  const baseTabs = [
    { id: 'feed', label: 'Biblioteca' },
    { id: 'rankings', label: 'Tops' },
    { id: 'leaderboard', label: 'Ranking de Críticos' },
    { id: 'upcoming', label: 'Próximos Estrenos' },
    { id: 'trailers', label: 'Próximos Trailers' },
    { id: 'suggestions', label: '¿Qué ver?' },
    { id: 'donde-esta', label: '¿Dónde está?' },
    { id: 'blu_ray_library', label: 'Mi Videoteca' }, 
  ];

  const mainTabs = [
    ...baseTabs,
    { id: 'news', label: 'Noticias' },
    { id: 'polls', label: 'Encuestas' },
    ...(isAdmin ? [{ id: 'porras', label: 'Premios' }] : []),
  ];

  const gameTabs = [
    { id: 'quiz', label: 'Quiz' },
    { id: 'pixel', label: 'Pixelado' },
    { id: 'timeline', label: 'Cronología' },
    { id: 'wordle', label: 'Wordle' },
    { id: 'soup', label: 'Sopa de Letras' },
    { id: 'match', label: 'CineMatch' }
  ];

  let currentLabel = 'Biblioteca';
  const foundMain = mainTabs.find(t => t.id === currentActive);
  const foundGame = gameTabs.find(t => t.id === currentActive);
  
  if (foundMain) currentLabel = foundMain.label;
  if (foundGame) currentLabel = `Juegos: ${foundGame.label}`;
  if (currentActive === 'contact') currentLabel = 'Contactar Admin';

  const isGameActive = ['quiz', 'pixel', 'timeline', 'wordle', 'soup', 'match'].includes(currentActive);

  return (
    <div className="max-w-7xl mx-auto px-4 mt-4 relative">
      
      {/* VISTA MÓVIL Y TABLET */}
      <div className="md:hidden relative w-full z-30">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center justify-between bg-white border-2 border-gray-900 rounded-xl px-4 py-3 font-black text-gray-900 hover:bg-gray-50 transition-all shadow-md active:scale-[0.99]"
        >
          <span>Sección: {currentLabel}</span>
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" className={`w-4 h-4 text-gray-900 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
          </svg>
        </button>

        {isOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setIsOpen(false)}></div>
            <div className="absolute left-0 right-0 mt-2 bg-white border-2 border-gray-900 rounded-xl shadow-xl z-40 py-1.5 overflow-y-auto max-h-96">
              {mainTabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => { onTabChange(tab.id); setIsOpen(false); }}
                  className={`w-full text-left px-4 py-2.5 text-sm font-bold transition-colors flex items-center justify-between ${currentActive === tab.id ? 'bg-blue-50 text-blue-600' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                  <span>{tab.label}</span>
                  {currentActive === tab.id && <span className="text-blue-600 text-xs">●</span>}
                </button>
              ))}
              <div className="border-t border-b border-gray-100 my-1">
                <button
                  onClick={() => setIsMobileGamesOpen(!isMobileGamesOpen)}
                  className={`w-full text-left px-4 py-2.5 text-sm font-bold transition-colors flex items-center justify-between ${isGameActive ? 'text-blue-600 bg-blue-50/40' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                  <span className="flex items-center gap-2">🎮 Juegos</span>
                  <svg className={`w-3.5 h-3.5 transition-transform ${isMobileGamesOpen || isGameActive ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                  </svg>
                </button>
                {(isMobileGamesOpen || isGameActive) && (
                  <div className="bg-gray-50/90 pl-4">
                    {gameTabs.map((subTab) => (
                      <button
                        key={subTab.id}
                        onClick={() => { onTabChange(subTab.id); setIsOpen(false); }}
                        className={`w-full text-left px-4 py-2 text-sm font-bold transition-colors flex items-center justify-between ${currentActive === subTab.id ? 'text-blue-600 font-black' : 'text-gray-500 hover:text-gray-800'}`}
                      >
                        <span>• {subTab.label}</span>
                        {currentActive === subTab.id && <span className="text-blue-600 mr-4">●</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={() => { onTabChange('contact'); setIsOpen(false); }}
                className={`w-full text-left px-4 py-2.5 text-sm font-bold transition-colors flex items-center justify-between ${currentActive === 'contact' ? 'bg-blue-50 text-blue-600' : 'text-gray-600 hover:bg-gray-50'}`}
              >
                <span>Contactar Admin</span>
                {currentActive === 'contact' && <span className="text-blue-600 text-xs">●</span>}
              </button>
            </div>
          </>
        )}
      </div>

      {/* VISTA ESCRITORIO */}
      <div className="hidden md:flex flex-wrap gap-x-6 gap-y-2 border-b border-gray-200 pb-2 items-center">
        {mainTabs.map((tab) => (
          <button 
            key={tab.id}
            onClick={() => onTabChange(tab.id)} 
            className={`font-bold whitespace-nowrap transition-colors border-b-2 ${
              currentActive === tab.id ? 'text-blue-600 border-blue-600' : 'text-gray-500 border-transparent hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}

        {/* CONTENEDOR RELATIVO PARA EL DESPLEGABLE */}
        <div 
          className="relative"
          onMouseEnter={() => setIsDesktopGamesOpen(true)}
          onMouseLeave={() => setIsDesktopGamesOpen(false)}
        >
          <button
            onClick={() => setIsDesktopGamesOpen(!isDesktopGamesOpen)}
            className={`font-bold whitespace-nowrap transition-colors flex items-center gap-1 border-b-2 outline-none ${
              isGameActive ? 'text-blue-600 border-blue-600' : 'text-gray-500 border-transparent hover:text-gray-700'
            }`}
          >
            <span>🎮 Juegos</span>
            <svg className={`w-3 h-3 transition-transform duration-200 ${isDesktopGamesOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
            </svg>
          </button>

          {/* SOLUCIÓN DEL PUENTE DE HOVER */}
          {isDesktopGamesOpen && (
            <div className="absolute left-0 top-full pt-2 w-48 z-50 animate-fade-in">
              <div className="bg-white border border-gray-200 rounded-xl shadow-lg py-1.5">
                {gameTabs.map((subTab) => (
                  <button
                    key={subTab.id}
                    onClick={() => { onTabChange(subTab.id); setIsDesktopGamesOpen(false); }}
                    className={`w-full text-left px-4 py-2.5 text-sm font-bold transition-colors ${
                      currentActive === subTab.id ? 'bg-blue-50 text-blue-600' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    {subTab.id === 'quiz' ? '🏆 Trivial Quiz' : 
                     subTab.id === 'pixel' ? '🎬 Pixelado' : 
                     subTab.id === 'timeline' ? '⏱️ Cronología' : 
                     subTab.id === 'wordle' ? '🧩 Wordle' : 
                     subTab.id === 'soup' ? '🔤 Sopa de Letras' : 
                     '🔗 CineMatch'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button 
          onClick={() => onTabChange('contact')} 
          className={`font-bold whitespace-nowrap transition-colors border-b-2 ${
            currentActive === 'contact' ? 'text-blue-600 border-blue-600' : 'text-gray-500 border-transparent hover:text-gray-700'
          }`}
        >
          Contactar Admin
        </button>
      </div>

    </div>
  );
}