const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const context = vm.createContext({window:{}, URLSearchParams, console});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../frontend/js/machines-api.js'),'utf8'), context);
context.AgroMachinesApi = context.window.AgroMachinesApi;
const component = vm.runInContext(fs.readFileSync(path.join(__dirname,'../frontend/js/order-telemetry.js'),'utf8')+'\nOrderTelemetry;',context);
const range = {sensor:'rpm',minimo:1500,maximo:2200,criticoMin:1300,criticoMax:2400,origem:'Máquina de teste'};
function row(value,limits=range,oldValue=1600,oldRange=range) {
  return component.computed.rows.call({sourceOrder:{openingReading:{rotationalSpeed:oldValue},openingRanges:oldRange?[oldRange]:[]},sourceMachine:{reading:{rotationalSpeed:value},ranges:limits?[limits]:[]}}).find(r=>r.key==='rpm');
}
for (const [value,state] of [[1500,'normal'],[2200,'normal'],[1499,'low'],[2201,'high'],[1300,'critical'],[2400,'critical'],[1200,'critical'],[2500,'critical'],[null,'missing'],[NaN,'missing']]) {
  test(`Rotação ${value}: ${state}`,()=>assert.equal(row(value).readings[1].status,state));
}
test('Valor sem faixa não é declarado normal',()=>assert.equal(row(1700,null).readings[1].status,'unknown'));
test('Objeto sem limites não é declarado normal',()=>assert.equal(row(1700,{sensor:'rpm'}).readings[1].status,'unknown'));
test('Faixa unilateral aceita leituras abaixo do teto',()=>assert.equal(row(1000,{sensor:'rpm',maximo:2000}).readings[1].status,'normal'));
test('Faixa unilateral aceita leituras acima do piso',()=>assert.equal(row(3000,{sensor:'rpm',minimo:2000}).readings[1].status,'normal'));
test('Mudança de faixa preserva avaliações históricas',()=>{
  const r=row(2300,{...range,maximo:2350},2300,range);
  assert.equal(r.readings[0].status,'high');assert.equal(r.readings[1].status,'normal');assert.equal(r.changed,true);
});
test('Variação indisponível se faltar uma leitura',()=>assert.equal(row(null).delta,'—'));
test('Desvio descreve quantidade, unidade e direção',()=>{
  assert.match(component.methods.deviation(2250,range,'rpm'),/50 rpm acima/);
  assert.match(component.methods.deviation(1450,range,'rpm'),/50 rpm abaixo/);
});
test('Limites críticos não configurados continuam ausentes',()=>assert.equal(component.methods.criticalLimits({minimo:10,maximo:20},'rpm'),''));
test('Leitura envelhece mesmo quando a próxima consulta falha',()=>{
  assert.equal(component.computed.stale.call({displayed:{},sourceMachine:{reading:{},receptionStatus:'ATUALIZADA'},clock:21000,snapshotAt:0,snapshot:{maquina:{segundosSemAtualizacao:10}}}),true);
});

test('Comparação distingue identidade, ordem de medição e igualdade de valores',()=>{
  const compare=component.computed.comparison;
  const check=(id,timestamp)=>compare.call({reference:{id:1,medidaEm:'2026-12-01T12:00:00Z'},latest:{id,timestamp},sourceOrder:{createdAt:'2026-12-01T12:01:00Z'}});
  assert.equal(check(1,'2026-12-01T12:02:00Z'),false);
  assert.equal(check(2,'2026-12-01T11:59:00Z'),false);
  assert.equal(check(2,'2026-12-01T12:00:30Z'),false);
  assert.equal(check(2,'2026-12-01T12:02:00Z'),true);
  assert.equal(row(1600).delta,'0 rpm');
  assert.equal(row(1600).trend,'Sem variação');
});
