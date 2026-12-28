export const panel = 'rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5'
export const primary = 'rounded-xl bg-blue-700 px-4 py-2.5 font-bold text-white hover:bg-blue-800 disabled:opacity-50'
export const secondary = 'rounded-xl bg-blue-50 px-3 py-2.5 font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50'
export const field = 'w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-base font-normal text-gray-900 focus:border-blue-600'
export const date = value => new Date(value).toLocaleString('es-ES',{dateStyle:'medium',timeStyle:'short'})
