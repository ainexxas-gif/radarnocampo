import type { CategoriaProduto } from './db'

export const CATEGORIAS: { id: CategoriaProduto; nome: string; um: string }[] = [
  { id: 'herbicida', nome: 'Herbicidas', um: 'Herbicida' },
  { id: 'inseticida', nome: 'Inseticidas', um: 'Inseticida' },
  { id: 'fungicida', nome: 'Fungicidas', um: 'Fungicida' },
  { id: 'foliar', nome: 'Foliares', um: 'Foliar' },
  { id: 'adubo', nome: 'Adubos', um: 'Adubo' },
  { id: 'variedade', nome: 'Variedades', um: 'Variedade' },
]
export const nomeCategoria = (c: string) => CATEGORIAS.find((x) => x.id === c)?.um ?? c
