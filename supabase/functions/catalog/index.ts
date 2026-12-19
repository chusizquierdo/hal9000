import { handleCatalog } from './handler.mjs'

Deno.serve((request: Request) => handleCatalog(request, Deno.env))
