import { ArrowLeft, Camera } from 'lucide-react'
import { SectionTitle } from '../components/Interface.jsx'
import { avatarExtension } from '../services/privacy.js';
import { scheduleLoad } from '../services/scheduleLoad.js';
import { useCallback, useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient.js';
import * as Sentry from "@sentry/react"; // IMPORTAMOS SENTRY

export default function ProfileSettings({ session, onBack, onProfileUpdated }) {
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  const getProfile = useCallback(async () => {
    try {
      setLoading(true);
      const { user } = session;

      const { data, error } = await supabase
        .from('profiles')
        .select('username, avatar_url')
        .eq('id', user.id)
        .maybeSingle();

      if (error) {
        throw error; // Forzamos el salto al catch si Supabase responde con un error de consulta
      }

      if (data) {
        setUsername(data.username || '');
        setAvatarUrl(data.avatar_url || '');
      }
    } catch (error) {
      console.error('Error cargando datos del perfil:', error);
      Sentry.captureException(error); // Capturamos fallos de red o de base de datos al leer el perfil
      alert('Error cargando datos del perfil');
    } finally {
      setLoading(false);
    }
  }, [session]);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!username.trim()) return alert('El nombre de usuario no puede estar vacío');

    try {
      setLoading(true);
      const { user } = session;

      const updates = {
        id: user.id,
        username: username.trim(),
        avatar_url: avatarUrl,
        updated_at: new Date(),
      };

      const { error } = await supabase.from('profiles').upsert(updates);

      if (error) throw error;
      
      alert('¡Perfil actualizado con éxito!');
      onProfileUpdated(); // Avisa a App.jsx para refrescar la barra superior
    } catch (error) {
      console.error('Error al actualizar el perfil:', error);
      Sentry.captureException(error); // Capturamos fallos en la actualización de datos (ej. nombre duplicado si es único)
      alert('Error al actualizar el perfil: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadAvatar = async (e) => {
    try {
      setUploading(true);
      if (!e.target.files || e.target.files.length === 0) {
        throw new Error('Debes seleccionar una imagen para subir.');
      }

      const file = e.target.files[0];
      const ext = await avatarExtension(file);
      const filePath = `${session.user.id}/avatar.${ext}`;

      // 1. Subir la imagen al bucket 'avatars' de Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      // 2. Obtener la URL pública del archivo que acabamos de subir
      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      setAvatarUrl(publicUrl + '?v=' + Date.now());
    } catch (error) {
      console.error('Error subiendo la imagen:', error);
      Sentry.captureException(error); // Capturamos fallos críticos de almacenamiento, cuotas expiradas o pérdidas de red
      alert('Error subiendo la imagen: ' + error.message);
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    return scheduleLoad(getProfile);
  }, [getProfile]);

  return (
    <div className="max-w-lg mx-auto">
      <button onClick={onBack} className="back-link"><ArrowLeft size={17}/>Volver al inicio</button>
      <SectionTitle>Configurar Perfil</SectionTitle>

      {loading ? (
        <p className="text-gray-500 font-medium">Cargando datos...</p>
      ) : (
        <form onSubmit={handleUpdateProfile} className="account-form space-y-6">
          {/* Zona de la Foto de Perfil */}
          <div className="flex flex-col items-center gap-4 p-4 bg-gray-50 rounded-2xl border border-gray-100">
            <div className="relative w-24 h-24 bg-gray-200 rounded-full overflow-hidden border-2 border-white shadow-md flex items-center justify-center text-gray-400">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <span className="text-3xl font-bold uppercase">{username ? username[0] : '?'}</span>
              )}
            </div>
            
            <label className={`has-[:focus-visible]:outline cursor-pointer px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
              uploading ? 'bg-gray-100 text-gray-400 border-gray-200' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
            }`}>
              <Camera size={17} className="inline mr-2"/>{uploading ? 'Subiendo...' : 'Cambiar foto de perfil (JPG, PNG o WebP, 2 MB)'}
              <input 
                type="file" 
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUploadAvatar} 
                disabled={uploading} 
                className="sr-only"
              />
            </label>
          </div>

          {/* Input de Nombre de Usuario */}
          <div className="flex flex-col gap-2">
            <label htmlFor="nickname" className="text-sm font-bold text-gray-700">Nombre de usuario</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              id="nickname" className="hal-input"
              placeholder="Tu apodo en la plataforma"
              required
            />
          </div>

          {/* Botón de Guardar */}
          <button
            type="submit"
            disabled={loading || uploading}
            className="hal-button primary w-full"
          >
            {loading ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </form>
      )}
    </div>
  );
}
