import test from 'node:test';
import assert from 'node:assert/strict';
import {identidadUsuario} from '../src/modules/mantenimientoOficina/identidad.js';
test('obtiene solo la identidad vinculada a la cuenta',async()=>{
 let params;const pool={query:async(_q,p)=>{params=p;return {rows:[{persona_id:4,nombre_completo:' Ana Prueba ',dni:'12345678'}]};}};
 const result=await identidadUsuario(pool,6);assert.deepEqual(params,[6]);assert.deepEqual(result,{disponible:true,persona_id:4,nombre:'Ana Prueba',dni:'12345678'});
});
test('avisa si la cuenta carece de persona o DNI',async()=>{
 const pool={query:async()=>({rows:[{persona_id:null,nombre_completo:null,dni:null}]})};assert.equal((await identidadUsuario(pool,1)).disponible,false);
});
