import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildGrid, lineBetween } from '../../src/games/soupGrid.js'
import { matchTitle } from '../../src/games/gameUtils.js'

test('la búsqueda da prioridad al título exacto y al título original sin acentos',()=>{
  const results = [{id:1,title:'Otra película'},{id:2,title:'Testigo',original_title:'Metrópolis'}]
  assert.equal(matchTitle(results,'METROPOLIS').id,2)
  assert.equal(matchTitle(results,'Testigo').id,2)
  assert.equal(matchTitle([],'Testigo'),undefined)
})

test('una selección en diagonal funciona en ambos sentidos y rechaza líneas torcidas',()=>{
  const a={r:4,c:5},b={r:2,c:3}
  assert.deepEqual(lineBetween(a,b),[a,{r:3,c:4},b])
  assert.deepEqual(lineBetween(b,a),[b,{r:3,c:4},a])
  assert.deepEqual(lineBetween({r:0,c:0},b),[])
})

for (const [level,size] of [['easy',12],['normal',15],['hard',18]]) {
  test('sopa de letras '+level+' contiene diez títulos distintos, localizables y nuevos',()=>{
    let previous=[]
    for(let i=0;i<30;i++){
      const {grid,words}=buildGrid(level,previous)
      assert.equal(grid.length,size)
      assert.equal(words.length,10)
      assert.equal(new Set(words).size,10)
      assert.ok(words.every(w=>!previous.includes(w)))
      const axes=[[1,0],[0,1],[1,1]]
      if(level==='hard') axes.push([-1,0],[0,-1],[-1,-1])
      for(const word of words){
        assert.ok(grid.some((row,r)=>row.some((_,c)=>axes.some(([dr,dc])=>
          [...word].every((letter,n)=>grid[r+dr*n]?.[c+dc*n]===letter)
        ))),word)
      }
      previous=words
    }
  })
}
