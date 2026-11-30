
(function (global) {
  'use strict';

  const CATEGORIES = [
    { key: 'colheitadeira', label: 'Colheitadeiras', singular: 'Colheitadeira' },
    { key: 'trator', label: 'Tratores', singular: 'Trator' },
    { key: 'semeadora', label: 'Semeadeiras', singular: 'Semeadora' },
    { key: 'plantadeira', label: 'Plantadeiras', singular: 'Plantadeira' }
  ];

  const LIMITS = {
    colheitadeira: {
      temp:    { warn: 98, crit: 105 },
      rpm:     { lo: 1700, hi: 2300, critLo: 1400, critHi: 2500 },
      pressao: { warn: 3.2, crit: 2.5 }
    },
    trator: {
      temp:    { warn: 95, crit: 102 },
      rpm:     { lo: 1500, hi: 2200, critLo: 1300, critHi: 2400 },
      pressao: { warn: 3.2, crit: 2.5 }
    }
  };

  const STORAGE_KEY = 'agrosense.cadastro.v1';
  const PREFIX = { colheitadeira: 'CH', trator: 'TR', semeadora: 'SEM', plantadeira: 'PLA' };
  const DEFAULT_NAME = { colheitadeira: 'Colheitadeira de grãos', trator: 'Trator 4x4', semeadora: 'Semeadora', plantadeira: 'Plantadeira' };
  const NORMAL_BASE = {
    colheitadeira: { temp: 87, rpm: 2050, pressao: 4.3 },
    trator: { temp: 85, rpm: 1800, pressao: 4.5 }
  };
  const BEHAVIORS = [
    { key: 'normal', label: 'Funcionando normal' },
    { key: 'temp', label: 'Temperatura alta' },
    { key: 'pressao', label: 'Pressão do óleo baixa' },
    { key: 'rpm', label: 'Rotação baixa' }
  ];

  function fmt(n, d) {
    return Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function toConfig(m) {
    return {
      id: m.id, category: m.category, name: m.name, modelo: m.modelo, setor: m.setor,
      ano: m.ano, horas: m.horas, ultima: m.ultima, proxima: m.proxima,
      behavior: m.behavior || 'normal', base: m.base
    };
  }

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (d && Array.isArray(d.machines) && Array.isArray(d.sectors)) return d;
    } catch (e) {   }
    return null;
  }

  function save(machines, sectors) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        machines: machines.map(toConfig),
        sectors: sectors
      }));
    } catch (e) {   }
  }

  function clearSaved() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {   }
  }

  function nextId(machines, category) {
    const prefix = PREFIX[category] || 'MQ';
    let max = 0;
    machines.forEach(m => {
      if (m.id.indexOf(prefix + '-') === 0) {
        const n = parseInt(m.id.slice(prefix.length + 1), 10);
        if (!isNaN(n) && n > max) max = n;
      }
    });
    return prefix + '-' + String(max + 1).padStart(2, '0');
  }

  function isoToBr(iso) {
    if (!iso) return 'Não informada';
    const p = String(iso).split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso;
  }

  function baseFor(category, behavior) {
    if (!Object.hasOwn(NORMAL_BASE, category)) return {};
    const b = { ...NORMAL_BASE[category] };
    const lim = LIMITS[category];
    if (behavior === 'temp') b.temp = lim.temp.warn + 3;
    if (behavior === 'pressao') b.pressao = 2.9;
    if (behavior === 'rpm') b.rpm = lim.rpm.lo - 120;
    return b;
  }

  function buildConfig(form, machines, sectors) {
    if (!sectors.length) return { error: 'Cadastre um setor antes de adicionar máquinas.' };
    if (!form.setor) return { error: 'Escolha o setor da máquina.' };
    const category = form.category;
    let id = String(form.id || '').trim().toUpperCase();
    if (!id) id = nextId(machines, category);
    if (!/^[A-Z0-9-]{2,12}$/.test(id)) return { error: 'O número deve ter de 2 a 12 caracteres: letras, números e hífen.' };
    if (machines.some(m => m.id === id)) return { error: 'Já existe uma máquina com o número ' + id + '.' };

    const ano = form.ano === '' || form.ano == null ? null : Number(form.ano);
    if (ano !== null && (!Number.isInteger(ano) || ano < 1980 || ano > 2027)) return { error: 'Informe um ano entre 1980 e 2027.' };
    const horas = form.horas === '' || form.horas == null ? 0 : Number(form.horas);
    if (!isFinite(horas) || horas < 0) return { error: 'As horas de uso não podem ser negativas.' };

    const behavior = form.behavior || 'normal';
    return {
      config: {
        id: id,
        category: category,
        name: String(form.name || '').trim() || DEFAULT_NAME[category] || id,
        modelo: String(form.modelo || '').trim() || 'Não informado',
        setor: form.setor,
        ano: ano,
        horas: Math.round(horas),
        ultima: isoToBr(form.ultima),
        proxima: isoToBr(form.proxima),
        behavior: behavior,
        base: baseFor(category, behavior)
      }
    };
  }

  function spark(list, minSpan) {
    const w = 120, h = 38, pad = 5;
    if (list.length < 2) return '';
    const min = Math.min.apply(null, list);
    const max = Math.max.apply(null, list);
    const span = Math.max(max - min, minSpan);
    const mid = (max + min) / 2;
    return list.map((v, i) => {
      const x = (i / (list.length - 1)) * w;
      const y = h / 2 - ((v - mid) / span) * (h - pad * 2);
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
  }

  global.AgroData = { CATEGORIES, BEHAVIORS, DEFAULT_NAME, fmt, load, save, clearSaved, nextId, buildConfig, spark };
})(window);
