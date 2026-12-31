import { Brand, Modal } from '../components/Interface.jsx'
import { TriangleAlert } from 'lucide-react'
import { webOrigin } from '../services/webOrigin.js';
import { useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient.js';
import * as Sentry from "@sentry/react"; // IMPORTAMOS SENTRY

const CINEMA_QUOTES = [
  "Francamente, querida, eso me importa un bledo. (Lo que el viento se llevó)",
  "Le haré una oferta que no podrá rezar. (El Padrino)",
  "No tienes ni idea de lo que me pasa. (La ley del silencio)",
  "Toto, tengo el presentimiento de que ya no estamos en Kansas. (El mago de Oz)",
  "Aquí me tienes mirándote, chica. (Casablanca)",
  "Anda, alégrame el día. (Harry el Sucio)",
  "Muy bien, Sr. DeMille, estoy lista para mi primer plano. (El crepúsculo de los dioses)",
  "Que la Fuerza te acompañe. (Star Wars)",
  "A todo el mundo le gusta un buen puro. (Con faldas y a lo loco)",
  "¡Aquí está Johnny! (El resplandor)",
  "Pueda que no sea muy listo, pero sé lo que es el amor. (Forrest Gump)",
  "El mejor amigo de un chico es su madre. (Psicosis)",
  "¡Estoy hasta los mismos pelos y no voy a seguir soportándolo! (Network, un mundo implacable)",
  "Olvídalo, Jake, esto es Chinatown. (Chinatown)",
  "Tengo miedo, Dave. (2001: Una odisea del espacio)",
  "¡Qué mundo tan maravilloso! (El mago de Oz)",
  "Te lo digo ahora, lo he pensado mucho. (El graduado)",
  "Si no puedes soportar el calor, sal de la cocina. (Truman)",
  "Soy el rey del mundo. (Titanic)",
  "Me encanta el olor del napalm por la mañana. (Apocalypse Now)",
  "La vida es una caja de bombones. (Forrest Gump)",
  "¡Hola, guapo! (Casablanca)",
  "A Dios pongo por testigo que jamás volveré a pasar hambre. (Lo que el viento se llevó)",
  "Eres tú, ¿quién más podría ser? (Casablanca)",
  "¡Y tú, que te creías que eras listo! (El puente sobre el río Kwai)",
  "La verdad es que no me importa. (El tercer hombre)",
  "¡Sacad las manos de ahí, malditos simios! (El planeta de los simios)",
  "He venido aquí a mascar chicle y dar patadas en el culo, y se me ha acabado el chicle. (Están vivos)",
  "Elemental, mi querido Watson. (Sherlock Holmes)",
  "Acompáñame a ver si esto funciona. (Casablanca)",
  "Lo importante no es ganar, sino participar. (Carros de fuego)",
  "¡Atrápame si puedes! (Atrápame si puedes)",
  "No hay lugar como el hogar. (El mago de Oz)",
  "Mantén a tus amigos cerca, pero a tus enemigos más cerca. (El Padrino II)",
  "La vida se abre camino. (Parque Jurásico)",
  "Si no hubiera sido por ti... (Casablanca)",
  "Bond. James Bond. (007 contra el Doctor No)",
  "Hay dos tipos de personas en el mundo: las que tienen el revólver cargado y las que cavan. (El bueno, el feo y el malo)",
  "Tú me completas. (Jerry Maguire)",
  "Se acabó la fiesta. (La jungla de cristal)",
  "¡Es una trampa! (Star Wars: El retorno del Jedi)",
  "Houston, tenemos un problema. (Apollo 13)",
  "Mañana será otro día. (Lo que el viento se llevó)",
  "Hasta la vista, baby. (Terminator 2)",
  "Podría haber sido alguien. (La ley del silencio)",
  "La codicia, a falta de una palabra mejor, is buena. (Wall Street)",
  "No hay llanto en el béisbol. (Ellas dan el golpe)",
  "Si tú lo construyes, él vendrá. (Campo de sueños)",
  "¡Dadme la libertad o dadme la muerte! (Braveheart)",
  "Una vez, un hombre del censo intentó hacerme una encuesta. Me comí su hígado acompañado de habas y un buen Chianti. (El silencio de los corderos)",
  "¡Necesitamos un barco más grande! (Tiburón)",
  "Tú no eres el jefe de nadie. (El club de la lucha)",
  "Lo que tenemos aquí es un fallo en la comunicación. (La leyenda del indomable)",
  "Creo que este es el comienzo de una gran amistad. (Casablanca)",
  "Solo tienes que silbar. (Tener y no tener)",
  "¡Abrid la puerta! (El resplandor)",
  "La beauty mató a la bestia. (King Kong)",
  "El amor significa nunca tener que pedir perdón. (Love Story)",
  "Lo siento, Dave. (2001: Una odisea del espacio)",
  "¡Eso es, eso es todo, amigos! (Looney Tunes)",
  "El futuro no está escrito. (Terminator)",
  "La libertad no tiene precio. (Braveheart)",
  "¡Esto es la guerra! (Los hermanos Marx)",
  "La esperanza es lo último que se pierde. (Cadena perpetua)",
  "Estoy cansado, jefe. (La milla verde)",
  "¡Aléjate de ella, puerca! (Aliens: El regreso)",
  "En el espacio nadie puede oírte gritar. (Alien, el octavo pasajero)",
  "Aún no habéis comprendido a qué os enfrentáis. Un perfecto organismo. Su perfección estructural solo está igualada por su hostilidad. (Alien, el octavo pasajero)",
  "Yo admiro su pureza, es un superviviente al que no afecta la conciencia, los remordimientos ni las fantasías de moralidad. (Alien, el octavo pasajero)",
  "No tenéis ninguna posibilidad, pero... contáis con mi simpatía. (Alien, el octavo pasajero)"
];

export default function Auth({ onClose }) {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [view, setView] = useState('login'); 
  const [message, setMessage] = useState('');
  const [mailNotice, setMailNotice] = useState(null);
  const [quote, setQuote] = useState(CINEMA_QUOTES[0]);

  useEffect(() => {
    // El aviso de confirmación debe permanecer completamente estático.
    if (mailNotice) return;
    const interval = setInterval(() => {
      const randomIndex = Math.floor(Math.random() * CINEMA_QUOTES.length);
      setQuote(CINEMA_QUOTES[randomIndex]);
    }, 6000);
    return () => clearInterval(interval);
  }, [mailNotice]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setMailNotice(null);
    
    try {
      if (view === 'signup') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { username } },
        });
        if (error) {
          setMessage(error.message);
          Sentry.captureException(error); // Monitorizar fallos en el registro de cuentas
        } else {
          setMessage('¡Tu cuenta ha sido creada!');
          setMailNotice('signup');
        }
      } else if (view === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          if (error.message === 'Email not confirmed') {
            setMessage('Tu correo electrónico aún no ha sido verificado.');
            setMailNotice('unconfirmed');
          } else if (error.message === 'Invalid login credentials') {
            setMessage('❌ Acceso denegado. El correo electrónico o la contraseña son incorrectos.');
          } else {
            setMessage(error.message);
          }
          Sentry.captureException(error); // Monitorizar credenciales incorrectas o problemas de login
        }
      } else if (view === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: webOrigin || window.location.origin,
        });
        if (error) {
          setMessage(error.message);
          Sentry.captureException(error); // Monitorizar problemas con la recuperación de contraseñas
        } else {
          setMessage('Solicitud de recuperación recibida.');
          setMailNotice('forgot');
        }
      }
    } catch (err) {
      console.error("Error inesperado en el flujo de autenticación:", err);
      Sentry.captureException(err);
      setMessage("Ocurrió un error inesperado al procesar la autenticación.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="Acceso a HAL9000" onClose={onClose}>
      <section className="access">
        <div data-testid="auth-eye-pulse"><Brand/></div>
        <h1>{view === 'signup' ? 'Crea tu cuenta' : view === 'forgot' ? 'Recuperar contraseña' : 'Iniciar sesión'}</h1>
        {message ? (
          <div className="access-message">
            <p className="text-sm leading-relaxed font-bold" role="status">{message}</p>
            {mailNotice && (
              <>
                <p className="mt-2 text-sm leading-relaxed access-note">
                  {mailNotice === 'signup'
                    ? 'Te hemos enviado un correo para activar tu cuenta.'
                    : mailNotice === 'forgot'
                      ? 'Si existe una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.'
                      : 'Confirma tu correo con el enlace que te enviamos antes de iniciar sesión.'}
                </p>
                <div role="alert" className="mt-4 flex gap-2 rounded-lg border-2 border-[#facc15] bg-[#fef3c7] p-3 text-left text-[#713f12]">
                  <TriangleAlert className="shrink-0"/>
                  <div>
                    <p className="text-sm font-extrabold leading-snug">IMPORTANTE: REVISA TU CARPETA DE SPAM</p>
                    <p className="mt-2 text-xs leading-relaxed">Si no encuentras el correo de HAL9000 en tu bandeja de entrada, revisa «Spam» o «Correo no deseado» y márcalo como «No es spam».</p>
                  </div>
                </div>
                {mailNotice === 'signup' && (
                  <p className="mt-3 text-xs leading-relaxed access-note">Una vez confirmado tu correo, podrás iniciar sesión.</p>
                )}
              </>
            )}
            <button onClick={() => { setMessage(''); setMailNotice(null); setView('login'); }} className="hal-button secondary w-full mt-5">Volver al inicio</button>
          </div>
        ) : (
          <form onSubmit={handleAuth} className="flex flex-col gap-4 md:gap-4">
            {view === 'signup' && <p className="text-sm access-note">Usa al menos 12 caracteres en tu contraseña.</p>}
            {view === 'signup' && (
              <input type="text" aria-label="Usuario" placeholder="Usuario" className="hal-input" value={username} onChange={(e) => setUsername(e.target.value)} required />
            )}
            
            {(view === 'login' || view === 'signup' || view === 'forgot') && (
              <input type="email" aria-label="Correo electrónico" placeholder="Correo electrónico" className="hal-input" value={email} onChange={(e) => setEmail(e.target.value)} required />
            )}
            
            {(view === 'login' || view === 'signup') && (
              <input type="password" minLength={view === 'signup' ? 12 : undefined} autoComplete={view === 'signup' ? 'new-password' : 'current-password'} aria-label="Contraseña" placeholder="Contraseña" className="hal-input" value={password} onChange={(e) => setPassword(e.target.value)} required />
            )}
            
            <button disabled={loading} className="hal-button primary">
              {loading ? 'Procesando...' : view === 'signup' ? 'Crear cuenta' : view === 'forgot' ? 'Enviar enlace' : 'Acceder al Sistema'}
            </button>
            
            <div className="flex flex-col gap-2">
              <button type="button" className="text-xs md:text-sm text-gray-500 hover:text-red-400 text-center" onClick={() => setView(view === 'login' ? 'signup' : 'login')}>
                {view === 'login' ? '¿Nueva conexión? Regístrate' : '¿Ya estás registrado? Inicia sesión'}
              </button>
              {view === 'login' && (
                <button type="button" className="text-xs text-gray-600 hover:text-red-400 text-center" onClick={() => setView('forgot')}>
                  ¿Olvidaste tu contraseña?
                </button>
              )}
            </div>
          </form>
        )}

        {!mailNotice && <blockquote data-testid="auth-quote" key={quote}>“{quote}”</blockquote>}
      </section>
    </Modal>
  )
}
