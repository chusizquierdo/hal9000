import { Brand } from '../components/Interface.jsx'
import { useState, useEffect } from 'react';
import { supabase } from "../services/supabaseClient.js";
import * as Sentry from "@sentry/react"; // IMPORTAMOS SENTRY

export default function UpdatePassword() {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Verificamos que haya una sesión activa al cargar el componente
    const checkSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        
        if (data.session) {
          setIsReady(true);
        } else {
          setMessage('Enlace no válido o expirado.');
        }
      } catch (err) {
        console.error("Error al comprobar la sesión:", err);
        Sentry.captureException(err); // Capturamos fallos al verificar la sesión de recuperación
        setMessage('Error al validar el acceso de recuperación.');
      }
    };
    checkSession();
  }, []);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const { error } = await supabase.auth.updateUser({
        password: password
      });

      if (error) {
        throw error;
      } else {
        setMessage('Contraseña actualizada correctamente. Ya puedes iniciar sesión.');
      }
    } catch (error) {
      console.error("Error al actualizar la contraseña:", error);
      Sentry.captureException(error); // Capturamos fallos en la llamada de actualización a Supabase Auth
      setMessage('Error: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center p-4">
      <div className="access bg-white w-full max-w-md p-6 rounded-2xl">
        <Brand/>
        <h1>Nueva Contraseña</h1>
        
        {!isReady && !message ? (
          <p className="text-center text-gray-400">Validando acceso...</p>
        ) : message ? (
          <div className="text-center text-gray-700">
            <p>{message}</p>
            <a href="/" className="block mt-4 underline text-blue-700">Volver al inicio</a>
          </div>
        ) : (
          <form onSubmit={handleUpdate} className="flex flex-col gap-4">
            <input 
              type="password" minLength={12} autoComplete="new-password" title="Mínimo 12 caracteres"
              placeholder="Nueva contraseña" 
              aria-label="Nueva contraseña" className="hal-input"
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              required 
            />
            <button 
              disabled={loading} 
              className="hal-button primary"
            >
              {loading ? 'Actualizando...' : 'Actualizar contraseña'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
