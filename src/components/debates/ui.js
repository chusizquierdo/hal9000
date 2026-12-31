export const panel = 'rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5'
export const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 font-bold text-white shadow-sm transition-colors hover:bg-blue-800 disabled:opacity-50'
export const secondary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-blue-50 px-3 py-2.5 font-bold text-blue-700 transition-colors hover:bg-blue-100 disabled:opacity-50'
export const field = 'w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-base font-normal text-gray-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100'
export const date = value => new Date(value).toLocaleString('es-ES',{dateStyle:'medium',timeStyle:'short'})

export const catalogs = {
  movie: {label:'Películas', search:'Busca una película en TMDB', placeholder:'Título de la película'},
  tv: {label:'Series', search:'Busca una serie en TMDB', placeholder:'Título de la serie'},
  person: {label:'Personas', search:'Busca una persona en TMDB', placeholder:'Nombre y apellidos'},
}
