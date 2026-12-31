import { Send } from 'lucide-react'
import { SectionTitle } from '../components/Interface.jsx'
import { useState } from 'react';
import { supabase } from '../services/supabaseClient.js';

export default function ContactAdminPage({ session, onBack }) {
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  // --- CONTROL DE ACCESO CON PERSONALIDAD HAL 9000 ---
  if (!session || !session.user || session?.isGuest) {
    return (
      <div className="max-w-2xl mx-auto p-8 bg-zinc-950 rounded-3xl border border-red-900/40 text-center my-6 mx-4 sm:mx-auto shadow-2xl relative overflow-hidden">
        <img src="/favicon.svg" width="56" alt="HAL9000" className="mx-auto mb-4"/>
        <h2 className="text-xl sm:text-2xl font-black text-zinc-100 tracking-wider uppercase font-mono">
          Anomalía de Autenticación
        </h2>
        
        <p className="text-red-400 text-xs sm:text-sm mt-4 font-mono leading-relaxed max-w-md mx-auto">
          "Lo siento, Dave. Me temo que no puedo hacer eso. Esta misión es demasiado importante como para permitir que un agente no autenticado altere los registros del administrador."
        </p>
        
        <p className="text-zinc-500 text-[10px] sm:text-xs mt-2 font-mono italic">
          Tu ID actual está clasificado como: ENTIDAD_NO_REGISTRADA.
        </p>

        <button 
          onClick={onBack} 
          className="mt-6 px-6 py-2.5 bg-red-950 text-red-400 font-bold font-mono rounded-xl text-xs hover:bg-red-900 hover:text-red-200 border border-red-800/60 transition-all shadow-md uppercase tracking-widest"
        >
          Regresar a la Biblioteca
        </button>
      </div>
    );
  }

  const handleSend = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;

    setSending(true);
    try {
      const finalUserId = session.user.id;
      const { error } = await supabase
        .from('admin_suggestions')
        .insert([
          {
            user_id: finalUserId,
            message: message.trim()
          }
        ]);

      if (error) throw error;

      alert('¡Tu sugerencia ha sido enviada con éxito al administrador!');
      setMessage('');
      onBack();
    } catch (err) {
      console.error('Error al enviar la sugerencia:', err);
      alert('Ocurrió un error al intentar registrar tu sugerencia: ' + (err.message || 'Inténtalo de nuevo.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <SectionTitle>Contactar con el Administrador</SectionTitle>
      <p className="text-xs sm:text-sm text-gray-500 font-medium mb-6">
        ¿Has visto un error o tienes alguna idea para mejorar HAL9000? El administrador recibirá tu mensaje.
      </p>

      <form onSubmit={handleSend} className="account-form space-y-4">
        <label htmlFor="contact" className="block font-bold">Mensaje</label>
        <textarea id="contact"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Escribe aquí de forma detallada tu mensaje..."
          rows={6}
          maxLength={1000}
          required
          className="hal-input"
        />
        
        <div className="text-right text-[11px] text-gray-400 font-medium">
          {message.length} / 1000 caracteres
        </div>

        <div className="flex flex-wrap gap-3 justify-end pt-2">
          <button
            type="button"
            onClick={onBack}
            className="hal-button secondary"
            disabled={sending}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="hal-button primary"
            disabled={sending || !message.trim()}
          >
            <Send size={16}/>{sending ? 'Enviando...' : 'Enviar Mensaje'}
          </button>
        </div>
      </form>
    </div>
  );
}
