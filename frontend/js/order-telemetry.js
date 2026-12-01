const OrderTelemetry = (() => {
  const finite = Number.isFinite;
  const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });
  const measurement = (value, unit) => finite(value) ? number.format(value) + ' ' + unit : '—';
  const date = time => Number.isFinite(Date.parse(time)) ? new Date(time).toLocaleString('pt-BR') : 'Horário não informado';
  const timeOf = reading => reading?.timestamp || reading?.medidaEm || reading?.recebidaEm;
  function isNewReading(reference, candidate, since) {
    if (!candidate || (reference && String(reference.id) === String(candidate.id))) return false;
    const time = Date.parse(timeOf(candidate));
    return time > Date.parse(since) && (!reference || time > Date.parse(timeOf(reference)));
  }
  const relatedTerms = {
    ar_c: /temperatura (?:do ar|ambiente)/,
    processo_c: /temperatura (?:do processo|da maquina)|superaquec/,
    rpm: /\brotacao\b|\brpm\b/,
    torque: /\btorque\b/,
    desgaste: /desgaste (?:da|de) ferramenta/
  };
  const percentage = new Intl.NumberFormat('pt-BR', {style:'percent', maximumFractionDigits:1, signDisplay:'exceptZero'});
  const hasRange = range => !!range && (finite(range.minimo) || finite(range.maximo));
  function status(value, range) {
    if (!finite(value)) return 'missing';
    if ((finite(range?.criticoMin) && value <= range.criticoMin) ||
        (finite(range?.criticoMax) && value >= range.criticoMax)) return 'critical';
    if (!hasRange(range)) return 'unknown';
    if (finite(range.minimo) && value < range.minimo) return 'low';
    if (finite(range.maximo) && value > range.maximo) return 'high';
    return 'normal';
  }
  function normalRange(range, unit) {
    if (!hasRange(range)) return 'Sem faixa configurada';
    if (!finite(range.minimo)) return 'Até ' + measurement(range.maximo, unit);
    if (!finite(range.maximo)) return 'A partir de ' + measurement(range.minimo, unit);
    return number.format(range.minimo) + ' a ' + measurement(range.maximo, unit);
  }
  function criticalLimits(range, unit) {
    if (!range) return '';
    const limits = [];
    if (finite(range.criticoMin)) limits.push('≤ ' + measurement(range.criticoMin, unit));
    if (finite(range.criticoMax)) limits.push('≥ ' + measurement(range.criticoMax, unit));
    return limits.join(' ou ');
  }
  function deviation(value, range, unit) {
    if (!finite(value)) return 'Não há medição disponível para avaliar este sensor.';
    if (!hasRange(range)) return 'Limite crítico atingido';
    const messages = [];
    if (finite(range.minimo) && value < range.minimo) messages.push(measurement(range.minimo - value, unit) + ' abaixo do mínimo normal');
    if (finite(range.maximo) && value > range.maximo) messages.push(measurement(value - range.maximo, unit) + ' acima do máximo normal');

    return messages.join(' · ') || 'Leitura dentro dos limites normais, inclusive nas bordas.';
  }
  return {
    template: '#order-telemetry',
    props: { order: {type:Object, required:true}, machine: Object },
    data() { return { refreshMessage:'',
      snapshot:null, snapshotAt:0, snapshotLoading:false, snapshotError:'', snapshotRequest:0, poll:null, clock:Date.now() }; },
    mounted() { this.loadSnapshot(); this.poll = setInterval(() => { this.clock = Date.now(); this.loadSnapshot(); }, 10000); },
    beforeUnmount() { clearInterval(this.poll); ++this.snapshotRequest; },
    computed: {
      sourceOrder() { return this.snapshot ? AgroOperacao.orderRow(this.snapshot.ordem) : this.order; },
      sourceMachine() {
        if (!this.snapshot) return null;
        return { reading:this.snapshot.leitura, ranges:this.snapshot.maquina.faixas || [], receptionStatus:this.snapshot.maquina.statusAtualizacao };
      },
      reference() { return this.sourceOrder.openingReading; },
      latest() { return this.sourceMachine?.reading; },
      comparison() { return !!this.reference && isNewReading(this.reference, this.latest, this.sourceOrder.createdAt); },
      noNew() { return !!this.reference && !this.comparison; },
      displayed() { return this.noNew ? this.reference : this.latest; },
      openingAge() {
        const seconds = Math.floor((Date.parse(this.sourceOrder.createdAt) - Date.parse(timeOf(this.reference))) / 1000);
        if (!finite(seconds) || seconds < 0) return '';
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor(seconds / 60) % 60;
        return [hours ? hours + ' h' : '', minutes ? minutes + ' min' : '', seconds % 60 + ' s'].filter(Boolean).join(' e ');
      },
      stale() {
        const m = this.sourceMachine;
        if (!this.displayed) return false;
        // O estado autoritativo é do servidor; o relógio continua envelhecendo a consulta na falha de rede.
        const elapsed = this.clock - this.snapshotAt;
        return m.receptionStatus === 'SEM_ATUALIZACAO' ||
          (this.snapshot.maquina.segundosSemAtualizacao ?? 0) * 1000 + elapsed >= 30000 ||
          this.clock - Date.parse(timeOf(this.displayed)) >= 30000;
      },
      rows() {
        return AgroMachinesApi.sensors.map(sensor => {
          const before = AgroMachinesApi.sensorValue(sensor, this.sourceOrder.openingReading);
          const latest = AgroMachinesApi.sensorValue(sensor, 'displayed' in this ? this.displayed : this.sourceMachine?.reading);
          const beforeRange = this.sourceOrder.openingRanges?.find(f => f.sensor === sensor.key);
          const range = this.sourceMachine?.ranges?.find(f => f.sensor === sensor.key);
          const delta = finite(latest) && finite(before) ? latest - before : null;
          const changed = ['minimo','maximo','criticoMin','criticoMax'].some(k => beforeRange?.[k] !== range?.[k]);
          return { ...sensor, before, latest, beforeRange, range, changed,
            percent: delta != null && before !== 0 && sensor.unit !== '°C' ? percentage.format(delta / Math.abs(before)) : '',
            trend: delta == null ? '' : delta === 0 ? 'Sem variação' : delta > 0 ? 'Aumento' : 'Redução',
            delta: delta == null ? '—' : (delta < 0 ? '−' : delta > 0 ? '+' : '') + measurement(Math.abs(delta), sensor.unit),
            readings: [
              { label:'Na abertura da OS', value:before, range:beforeRange, time:this.sourceOrder.openingReading?.recebidaEm, status:status(before,beforeRange) },
              { label:'Última leitura recebida', value:latest, range, time:this.sourceMachine?.reading?.recebidaEm, status:status(latest,range) }
            ] };
        }).filter(r => r.key !== 'desgaste' || finite(r.before) || finite(r.latest) || r.range || r.beforeRange);
      },
      rankedRows() {
        const text = [this.order.system, this.order.description, this.order.symptoms].filter(Boolean).join(' ')
          .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        return this.rows.map(row => {
          const related = relatedTerms[row.key]?.test(text);
          const statuses = row.readings.map(reading => reading.status);
          const rank = statuses.includes('critical') ? 0 : related ? 1 :
            statuses.some(state => ['high','low'].includes(state)) ? 2 : statuses.includes('normal') ? 3 : 4;
          return {...row, related, rank};
        }).sort((a,b) => a.rank - b.rank);
      },
      primaryRows() { return this.rankedRows.filter(row => row.rank < 3); },
      secondaryRows() { return this.rankedRows.filter(row => row.rank >= 3); },
      missingRanges() { return this.secondaryRows.filter(row => !row.range).length; }
    },
    methods: {
      date, measurement, normalRange, criticalLimits, deviation, timeOf,
      classification(reading, unit) {
        if (reading.status === 'normal') return 'Dentro da faixa na medição';
        if (reading.status === 'critical') return 'Crítico · ' + deviation(reading.value,reading.range,unit);
        if (['low','high'].includes(reading.status)) return deviation(reading.value,reading.range,unit);
        return '';
      },
      async loadSnapshot(manual = false) {
        if (this.snapshotLoading) return;
        const request = ++this.snapshotRequest;
        this.snapshotLoading = true;
        this.snapshotError = '';
        if (manual) this.refreshMessage = '';
        try {
          const data = await AgroSenseAuth.get('/api/ordens-servico/' + this.order.apiId + '/telemetria');
          if (request !== this.snapshotRequest) return;
          if (data.ordem?.id !== this.order.apiId || data.maquina?.id !== this.order.machineId ||
              (data.leitura && data.leitura.machineId !== this.order.machineId)) throw new Error('Resposta de telemetria inconsistente.');
          const previous = this.latest;
          if (manual) this.refreshMessage = isNewReading(previous || this.reference, data.leitura, previous ? timeOf(previous) : this.order.createdAt)
            ? 'Novas leituras encontradas.' : 'Nenhuma leitura nova disponível.';
          this.snapshot = data;
          this.snapshotAt = this.clock = Date.now();
        } catch (err) {
          if (request === this.snapshotRequest) this.snapshotError = 'Não foi possível atualizar as leituras. ' + err.message;
        } finally { if (request === this.snapshotRequest) this.snapshotLoading = false; }
      }
    }
  };
})();
